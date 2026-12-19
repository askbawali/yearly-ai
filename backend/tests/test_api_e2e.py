"""End-to-end FastAPI tests covering auth, upload, sample data, privacy, missing key, and mocked Gemini flows."""

from __future__ import annotations

import json
from types import SimpleNamespace
from unittest.mock import patch

import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.storage import WorkspaceStore, store


@pytest.fixture(autouse=True)
def isolated_store(tmp_path, monkeypatch):
    """Ensure every test runs against an isolated temporary workspace state file."""
    temp_store = WorkspaceStore(state_file=tmp_path / "test_state.json")
    monkeypatch.setattr("app.main.store", temp_store)
    monkeypatch.setattr("app.storage.store", temp_store)
    store.files = []
    store.records = []
    store.is_sample_mode = False
    store.cached_analyses = {}
    store.cached_plans = {}
    store.cached_reports = {}
    yield temp_store


def _auth_headers(client: TestClient) -> dict[str, str]:
    res = client.post("/api/auth/login", json={"username": "admin", "password": "admin"})
    assert res.status_code == 200
    token = res.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


def test_auth_protection_and_login():
    from app.auth import clear_login_failures

    clear_login_failures("testclient")
    client = TestClient(app)

    # Unauthenticated access is rejected
    assert client.get("/api/workspace").status_code == 401

    # Wrong password rejected & security headers present
    bad = client.post("/api/auth/login", json={"username": "admin", "password": "wrong"})
    assert bad.status_code == 401
    assert bad.headers.get("X-Content-Type-Options") == "nosniff"
    assert bad.headers.get("X-Frame-Options") == "DENY"

    # Valid admin/admin login works
    headers = _auth_headers(client)
    me = client.get("/api/auth/me", headers=headers)
    assert me.status_code == 200
    assert me.json()["username"] == "admin"


def test_health_and_empty_workspace():
    client = TestClient(app)
    res = client.get("/api/health")
    assert res.status_code == 200
    assert res.json()["status"] == "ok"

    headers = _auth_headers(client)
    ws = client.get("/api/workspace", headers=headers)
    assert ws.status_code == 200
    data = ws.json()
    assert data["dashboard"]["uploaded_files_count"] == 0
    assert data["dashboard"]["months_with_data"] == []


def test_sample_data_and_missing_gemini_key_error(monkeypatch):
    monkeypatch.delenv("GEMINI_API_KEY", raising=False)
    client = TestClient(app)
    headers = _auth_headers(client)

    res = client.post("/api/sample/load", headers=headers)
    assert res.status_code == 200
    body = res.json()
    assert body["is_sample_mode"] is True
    assert len(body["dashboard"]["months_with_data"]) == 12

    # Attempting Gemini analysis without API key must return structured 503 error, never fake data
    ai_res = client.post("/api/analysis/run?year=2026", headers=headers)
    assert ai_res.status_code == 503
    err = ai_res.json()
    assert err["code"] == "MISSING_API_KEY"
    assert "GEMINI_API_KEY" in err["recovery_action"]


def test_upload_delete_and_privacy_toggle():
    client = TestClient(app)
    headers = _auth_headers(client)

    files = {"file": ("notes_2026.csv", b"date,activity,hours\n2026-05-01,Shipped MVP,6\n", "text/csv")}
    up = client.post("/api/files/upload", files=files, data={"is_private": "false"}, headers=headers)
    assert up.status_code == 200
    file_id = up.json()["uploaded_file"]["file_id"]
    assert up.json()["workspace"]["dashboard"]["total_recorded_activities"] == 1

    # Toggle private
    priv = client.patch(f"/api/privacy/files/{file_id}", json={"is_private": True}, headers=headers)
    assert priv.status_code == 200
    assert priv.json()["dashboard"]["private_files_count"] == 1
    assert priv.json()["dashboard"]["active_files_count"] == 0

    # Delete file
    dele = client.delete(f"/api/files/{file_id}", headers=headers)
    assert dele.status_code == 200
    assert dele.json()["dashboard"]["uploaded_files_count"] == 0


def test_gemini_full_pipeline_chat_planning_and_report_privacy(monkeypatch):
    monkeypatch.setenv("GEMINI_API_KEY", "test-fake-key-for-mocked-sdk")
    client = TestClient(app)
    headers = _auth_headers(client)
    client.post("/api/sample/load", headers=headers)

    captured_prompts: list[str] = []

    def fake_generate_content(*, model, contents, config):
        captured_prompts.append(contents)
        schema_name = config.response_schema.__name__

        sample_insight = {
            "title": "Northstar GA Launch",
            "explanation": "Launched Northstar GA in May reaching 1,400 active workspaces.",
            "supporting_sources": [
                {
                    "file_id": "sample_2",
                    "file_name": "sample_milestones_2026.json",
                    "record_ids": ["sample_2_r6"],
                    "location": "row 7",
                }
            ],
            "supporting_excerpts_or_calculations": ["Reached 1,400 active workspaces within 10 days"],
            "confidence": "high",
            "evidence_limitations": "Reflects fictional sample dataset.",
        }

        if schema_name == "YearSummaryResult":
            payload = {
                "executive_summary": "Strong engineering delivery with an August burnout reset.",
                "narrative_arc": "Momentum in H1, overload in Aug, sustainable recovery in Q4.",
                "key_themes": ["Deep work", "Reliability", "Sustainable pacing"],
                "primary_insights": [sample_insight],
                "data_sufficiency_note": "12 months covered in fictional sample data.",
            }
        elif schema_name == "AchievementsResult":
            payload = {
                "overview": "Multiple major launches and a promotion.",
                "achievements": [sample_insight],
                "insufficient_evidence_areas": ["Long-term revenue retention"],
            }
        elif schema_name == "MonthlyPatternsResult":
            payload = {
                "cross_month_patterns": [sample_insight],
                "monthly_breakdown": [
                    {
                        "month": m,
                        "month_name": "Month",
                        "has_data": True,
                        "summary": f"Observed records in month {m}.",
                        "dominant_themes": ["execution"],
                        "notable_shifts": "Steady",
                        "supporting_sources": sample_insight["supporting_sources"],
                        "confidence": "high",
                        "evidence_limitations": "Sample data.",
                    }
                    for m in range(1, 13)
                ],
            }
        elif schema_name == "TurningPointsResult":
            payload = {"overview": "Two clear inflection points.", "turning_points": [sample_insight]}
        elif schema_name == "ChallengesResult":
            payload = {
                "overview": "August latency sprint caused burnout signs.",
                "difficult_periods": [sample_insight],
                "blind_spots": [sample_insight],
            }
        elif schema_name == "ChatResponse":
            payload = {
                "answer": "August was the most difficult month due to the 10-day latency incident.",
                "insights": [sample_insight],
                "supporting_sources": sample_insight["supporting_sources"],
                "supporting_excerpts_or_calculations": ["August deep_work_hours dropped to 38; energy_avg 4.5"],
                "confidence": "high",
                "evidence_limitations": "Based on self-reported sample energy scores.",
                "suggested_followups": ["What helped recovery in September?"],
            }
        elif schema_name == "FuturePlanResult":
            payload = {
                "target_year": 2027,
                "source_year": 2026,
                "generated_at": "2026-12-19T00:00:00Z",
                "planning_thesis": "Protect deep work mornings and cap meeting load below 30 hrs/month.",
                "five_priorities": [
                    {
                        "id": f"p{i}",
                        "rank": i,
                        "title": f"Priority {i}",
                        "rationale": "Grounded in April vs August comparison.",
                        "observed_pattern_reference": "April 72h deep work vs August 38h.",
                        "supporting_sources": sample_insight["supporting_sources"],
                        "confidence": "high",
                        "assumptions_and_caveats": "Assumes stable team headcount.",
                    }
                    for i in range(1, 6)
                ],
                "measurable_goals": [
                    {
                        "id": "g1",
                        "title": "Maintain 60+ deep work hours/month",
                        "metric_target": ">= 60 hours/month",
                        "baseline_reference": "2026 median ~62h except Aug (38h)",
                        "observed_support": "sample_monthly_metrics_2026.csv",
                        "completed": False,
                    }
                ],
                "monthly_milestones": [
                    {
                        "id": f"m{m}",
                        "month": m,
                        "month_name": f"Month {m}",
                        "milestone": f"Milestone {m}",
                        "linked_priority": "Priority 1",
                        "observed_support": "sample_monthly_metrics_2026.csv",
                        "completed": False,
                    }
                    for m in range(1, 13)
                ],
                "suggested_habits": [
                    {
                        "id": "h1",
                        "action": "Block 9am-11am for deep work",
                        "reason": "Highest output observed in April.",
                        "observed_support": "sample_journal_2026.md",
                        "completed": False,
                    }
                ],
                "stop_doing": [
                    {
                        "id": "s1",
                        "action": "Checking Slack at midnight during incidents",
                        "reason": "Correlated with August energy drop to 4.5.",
                        "observed_support": "sample_journal_2026.md",
                        "completed": False,
                    }
                ],
                "evidence_limitations": "Sample data baseline.",
            }
        else:
            payload = {
                "year": 2026,
                "generated_at": "2026-12-19T00:00:00Z",
                "is_sample_mode": True,
                "title": "2026 Year in Review",
                "subtitle": "Fictional Sample Report",
                "year_overview": "Overview grounded in non-private records.",
                "key_achievements": [sample_insight],
                "important_turning_points": [sample_insight],
                "monthly_highlights": [
                    {
                        "month": m,
                        "month_name": f"Month {m}",
                        "has_data": True,
                        "activity_count": 3,
                        "highlight": "Highlight",
                    }
                    for m in range(1, 13)
                ],
                "evidence_backed_insights": [sample_insight],
                "lessons_learned": ["Protect morning deep work."],
                "next_year_priorities": ["Priority 1"],
                "privacy_excluded_files_count": 0,
                "privacy_excluded_records_count": 2,
                "data_disclaimer": "DEMONSTRATION REPORT: Generated from fictional sample data for YEARLY.",
            }

        return SimpleNamespace(text=json.dumps(payload))

    with patch("app.services.gemini_client.genai.Client") as mock_client_cls:
        mock_client_cls.return_value.models.generate_content.side_effect = fake_generate_content

        # 1. Run full analysis
        ana = client.post("/api/analysis/run?year=2026", headers=headers)
        assert ana.status_code == 200
        assert ana.json()["excluded_private_records"] >= 2

        # 2. Chat Q&A
        chat = client.post(
            "/api/chat",
            json={"question": "Which months were most difficult?", "year": 2026, "history": []},
            headers=headers,
        )
        assert chat.status_code == 200
        assert "August" in chat.json()["answer"]

        # 3. Future Plan + progress toggle
        plan = client.post("/api/planning/generate?year=2026", headers=headers)
        assert plan.status_code == 200
        assert len(plan.json()["five_priorities"]) == 5

        prog = client.patch(
            "/api/planning/progress?year=2026",
            json={"item_type": "goal", "item_id": "g1", "completed": True},
            headers=headers,
        )
        assert prog.status_code == 200
        assert prog.json()["measurable_goals"][0]["completed"] is True

        # 4. Shareable report
        rep = client.post("/api/report/generate?year=2026", headers=headers)
        assert rep.status_code == 200
        assert rep.json()["privacy_excluded_records_count"] >= 2

        # Verify private content never leaked into ANY Gemini prompt!
        for prompt in captured_prompts:
            assert "Confidential family health checkup" not in prompt
            assert "mortgage refinancing" not in prompt


def test_invalid_ai_json_handled_gracefully(monkeypatch):
    monkeypatch.setenv("GEMINI_API_KEY", "test-fake-key-for-mocked-sdk")
    client = TestClient(app)
    headers = _auth_headers(client)
    client.post("/api/sample/load", headers=headers)

    with patch("app.services.gemini_client.genai.Client") as mock_client_cls:
        mock_client_cls.return_value.models.generate_content.return_value = SimpleNamespace(
            text="{not-valid-json"
        )
        res = client.post("/api/chat", json={"question": "Test?", "year": 2026}, headers=headers)
        assert res.status_code == 502
        assert res.json()["code"] == "INVALID_AI_JSON"


def test_gemini_503_falls_back_to_next_model(monkeypatch):
    from google.genai import errors as genai_errors

    monkeypatch.setenv("GEMINI_API_KEY", "test-fake-key-for-mocked-sdk")
    client = TestClient(app)
    headers = _auth_headers(client)
    client.post("/api/sample/load", headers=headers)

    calls = {"count": 0}

    def flaky_generate(*, model, contents, config):
        calls["count"] += 1
        if calls["count"] == 1:
            raise genai_errors.APIError(503, {"error": {"code": 503, "message": "high demand", "status": "UNAVAILABLE"}})
        return SimpleNamespace(
            text=json.dumps(
                {
                    "answer": "Recovered on fallback model.",
                    "insights": [],
                    "supporting_sources": [],
                    "supporting_excerpts_or_calculations": [],
                    "confidence": "medium",
                    "evidence_limitations": "Sample data.",
                    "suggested_followups": [],
                }
            )
        )

    with patch("app.services.gemini_client.genai.Client") as mock_client_cls, patch(
        "app.services.gemini_client.time.sleep"
    ):
        mock_client_cls.return_value.models.generate_content.side_effect = flaky_generate
        res = client.post("/api/chat", json={"question": "Fallback?", "year": 2026}, headers=headers)
        assert res.status_code == 200
        assert res.json()["answer"] == "Recovered on fallback model."
        assert calls["count"] == 2


def test_login_rate_limiting_and_reset():
    from app.auth import clear_login_failures

    clear_login_failures("testclient")
    client = TestClient(app)

    for _ in range(15):
        res = client.post("/api/auth/login", json={"username": "admin", "password": "bad"})
        assert res.status_code == 401

    blocked = client.post("/api/auth/login", json={"username": "admin", "password": "admin"})
    assert blocked.status_code == 429

    clear_login_failures("testclient")
    ok = client.post("/api/auth/login", json={"username": "admin", "password": "admin"})
    assert ok.status_code == 200


def test_upload_validation_and_404_error_paths(monkeypatch):
    from app.config import settings

    client = TestClient(app)
    headers = _auth_headers(client)

    # Unsupported format
    r1 = client.post(
        "/api/files/upload",
        files={"file": ("doc.pdf", b"%PDF-1.4", "application/pdf")},
        headers=headers,
    )
    assert r1.status_code == 400
    assert r1.json()["code"] == "UNSUPPORTED_FORMAT"

    # Invalid JSON syntax
    r2 = client.post(
        "/api/files/upload",
        files={"file": ("bad.json", b"{not json", "application/json")},
        headers=headers,
    )
    assert r2.status_code == 400
    assert r2.json()["code"] == "JSON_PARSE_ERROR"

    # Streaming chunk size guard rejects oversized file
    monkeypatch.setattr(type(settings), "max_file_size_bytes", property(lambda self: 100))
    r3 = client.post(
        "/api/files/upload",
        files={"file": ("big.txt", b"x" * 256, "text/plain")},
        headers=headers,
    )
    assert r3.status_code == 400
    assert r3.json()["code"] == "FILE_TOO_LARGE"

    # 404 paths
    assert client.delete("/api/files/missing_id", headers=headers).status_code == 404
    assert client.patch("/api/privacy/files/missing_id", json={"is_private": True}, headers=headers).status_code == 404
    assert client.patch("/api/privacy/records/missing_id", json={"is_private": True}, headers=headers).status_code == 404
    assert (
        client.patch(
            "/api/planning/progress?year=2026",
            json={"item_type": "goal", "item_id": "g1", "completed": True},
            headers=headers,
        ).status_code
        == 404
    )


def test_record_level_privacy_toggle_updates_counts():
    client = TestClient(app)
    headers = _auth_headers(client)

    ws = client.post("/api/sample/load", headers=headers).json()
    before_private = ws["dashboard"]["private_records_count"]
    public_rec = next(r for r in ws["records"] if not r["is_private"])

    updated = client.patch(
        f"/api/privacy/records/{public_rec['record_id']}",
        json={"is_private": True},
        headers=headers,
    )
    assert updated.status_code == 200
    assert updated.json()["dashboard"]["private_records_count"] == before_private + 1
