"""FastAPI application entry point for YEARLY — Your Year, Decoded."""

from __future__ import annotations

from typing import Literal, Optional

from fastapi import Depends, FastAPI, File, Form, HTTPException, Query, Request, UploadFile, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.auth import (
    LoginRequest,
    LoginResponse,
    authenticate_user,
    check_login_rate_limit,
    clear_login_failures,
    create_access_token,
    record_failed_login,
    require_auth,
)
from app.config import settings
from app.models import (
    ChatRequest,
    ChatResponse,
    FullAnalysisBundle,
    FuturePlanResult,
    PlanProgressToggleRequest,
    PrivacyToggleRequest,
    ShareableReportResult,
)
from app.services.analysis_engine import (
    answer_chat_question,
    generate_future_plan,
    generate_shareable_report,
    run_full_year_analysis,
)
from app.services.file_processor import (
    FileValidationError,
    compute_dashboard_metrics,
    process_uploaded_file,
)
from app.services.gemini_client import GeminiServiceError, is_gemini_configured
from app.services.sample_data import load_fictional_sample_dataset
from app.storage import store

app = FastAPI(
    title=settings.APP_NAME,
    version=settings.APP_VERSION,
    description="AI-powered Year-in-Review Analyst powered by Pandas and Google Gemini.",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_origin_regex=r"^https://yearlyaiv2(-[a-z0-9-]+)?\.vercel\.app$",
    allow_credentials=True,
    allow_methods=["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type"],
)


@app.middleware("http")
async def add_security_headers(request: Request, call_next):
    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    response.headers["Permissions-Policy"] = "camera=(), microphone=(), geolocation=()"
    return response


@app.exception_handler(FileValidationError)
async def file_validation_exception_handler(_request: Request, exc: FileValidationError):
    return JSONResponse(
        status_code=400,
        content={
            "code": exc.code,
            "message": exc.message,
            "recovery_action": "Ensure the file is a non-empty CSV, TXT, JSON, or Markdown file under the size limit.",
        },
    )


@app.exception_handler(GeminiServiceError)
async def gemini_exception_handler(_request: Request, exc: GeminiServiceError):
    return JSONResponse(
        status_code=exc.status_code,
        content={
            "code": exc.code,
            "message": exc.message,
            "recovery_action": exc.recovery_action,
        },
    )


def _build_workspace_payload(year: Optional[int] = None) -> dict:
    selected_year = year or store.selected_year
    year_key = str(selected_year)
    dashboard = compute_dashboard_metrics(
        files=store.files,
        records=store.records,
        selected_year=selected_year,
        is_sample_mode=store.is_sample_mode,
        has_cached_analysis=year_key in store.cached_analyses,
        gemini_configured=is_gemini_configured(),
    )
    return {
        "selected_year": selected_year,
        "is_sample_mode": store.is_sample_mode,
        "files": [f.model_dump() for f in store.files],
        "records": [r.model_dump() for r in store.records],
        "dashboard": dashboard.model_dump(),
        "cached_analysis": store.cached_analyses[year_key].model_dump()
        if year_key in store.cached_analyses
        else None,
        "cached_plan": store.cached_plans[year_key].model_dump()
        if year_key in store.cached_plans
        else None,
        "cached_report": store.cached_reports[year_key].model_dump()
        if year_key in store.cached_reports
        else None,
    }


@app.get("/api/health")
def health_check():
    return {
        "status": "ok",
        "app": settings.APP_NAME,
        "version": settings.APP_VERSION,
        "gemini_configured": is_gemini_configured(),
        "gemini_model": settings.gemini_model,
    }


@app.post("/api/auth/login", response_model=LoginResponse)
def login(body: LoginRequest, request: Request):
    client_ip = request.client.host if request.client else "unknown"
    check_login_rate_limit(client_ip)
    if not authenticate_user(body.username, body.password):
        record_failed_login(client_ip)
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid username or password. Use demo credentials: admin / admin.",
        )
    clear_login_failures(client_ip)
    token = create_access_token(body.username.strip())
    return LoginResponse(access_token=token, username=body.username.strip())


@app.get("/api/auth/me")
def get_current_user(username: str = Depends(require_auth)):
    return {"username": username}


@app.get("/api/workspace")
def get_workspace(
    year: Optional[int] = Query(default=None),
    _user: str = Depends(require_auth),
):
    if year is not None:
        store.selected_year = year
        store.save()
    return _build_workspace_payload(store.selected_year)


@app.post("/api/workspace/year")
def set_selected_year(
    year: int = Query(..., ge=1990, le=2100),
    _user: str = Depends(require_auth),
):
    store.selected_year = year
    store.save()
    return _build_workspace_payload(year)


@app.post("/api/workspace/clear")
def clear_workspace(_user: str = Depends(require_auth)):
    store.clear_all()
    return _build_workspace_payload()


@app.post("/api/sample/load")
def load_sample_data(_user: str = Depends(require_auth)):
    files, records = load_fictional_sample_dataset()
    store.load_dataset(files=files, records=records, is_sample=True)
    return _build_workspace_payload()


@app.post("/api/files/upload")
async def upload_file(
    file: UploadFile = File(...),
    is_private: bool = Form(default=False),
    _user: str = Depends(require_auth),
):
    # Stream into a single bytearray so oversized files abort immediately without double-copying
    max_bytes = settings.max_file_size_bytes
    buffer = bytearray()
    while True:
        chunk = await file.read(1024 * 1024)
        if not chunk:
            break
        if len(buffer) + len(chunk) > max_bytes:
            max_mb = max_bytes / (1024 * 1024)
            raise FileValidationError(
                "FILE_TOO_LARGE",
                f"File '{file.filename or 'upload'}' exceeds the {max_mb:.0f} MB upload limit.",
            )
        buffer.extend(chunk)

    raw_bytes = bytes(buffer)
    meta, records = process_uploaded_file(
        file_name=file.filename or "",
        raw_bytes=raw_bytes,
        is_sample=False,
        is_private=is_private,
    )
    store.add_file(meta, records)
    return {
        "uploaded_file": meta.model_dump(),
        "workspace": _build_workspace_payload(),
    }


@app.delete("/api/files/{file_id}")
def delete_file(file_id: str, _user: str = Depends(require_auth)):
    removed = store.remove_file(file_id)
    if not removed:
        raise HTTPException(status_code=404, detail=f"File '{file_id}' not found.")
    return _build_workspace_payload()


@app.patch("/api/privacy/files/{file_id}")
def toggle_file_privacy(
    file_id: str,
    body: PrivacyToggleRequest,
    _user: str = Depends(require_auth),
):
    updated = store.set_file_privacy(file_id, body.is_private)
    if not updated:
        raise HTTPException(status_code=404, detail=f"File '{file_id}' not found.")
    return _build_workspace_payload()


@app.patch("/api/privacy/records/{record_id}")
def toggle_record_privacy(
    record_id: str,
    body: PrivacyToggleRequest,
    _user: str = Depends(require_auth),
):
    updated = store.set_record_privacy(record_id, body.is_private)
    if not updated:
        raise HTTPException(status_code=404, detail=f"Record '{record_id}' not found.")
    return _build_workspace_payload()


@app.post("/api/analysis/run", response_model=FullAnalysisBundle)
def run_analysis(
    year: Optional[int] = Query(default=None),
    force: bool = Query(default=False),
    _user: str = Depends(require_auth),
):
    target_year = year or store.selected_year
    year_key = str(target_year)
    if not force and year_key in store.cached_analyses:
        return store.cached_analyses[year_key]

    bundle = run_full_year_analysis(
        files=store.files,
        records=store.records,
        year=target_year,
        is_sample_mode=store.is_sample_mode,
    )
    store.cached_analyses[year_key] = bundle
    store.save()
    return bundle


@app.post("/api/chat", response_model=ChatResponse)
def chat_with_analyst(
    request: ChatRequest,
    _user: str = Depends(require_auth),
):
    return answer_chat_question(
        files=store.files,
        records=store.records,
        request=request,
        is_sample_mode=store.is_sample_mode,
    )


@app.post("/api/planning/generate", response_model=FuturePlanResult)
def create_future_plan(
    year: Optional[int] = Query(default=None),
    force: bool = Query(default=False),
    _user: str = Depends(require_auth),
):
    target_year = year or store.selected_year
    year_key = str(target_year)
    if not force and year_key in store.cached_plans:
        return store.cached_plans[year_key]

    plan = generate_future_plan(
        files=store.files,
        records=store.records,
        source_year=target_year,
        is_sample_mode=store.is_sample_mode,
    )
    store.cached_plans[year_key] = plan
    store.save()
    return plan


@app.patch("/api/planning/progress", response_model=FuturePlanResult)
def update_plan_progress(
    body: PlanProgressToggleRequest,
    year: Optional[int] = Query(default=None),
    _user: str = Depends(require_auth),
):
    target_year = year or store.selected_year
    year_key = str(target_year)
    plan = store.cached_plans.get(year_key)
    if not plan:
        raise HTTPException(status_code=404, detail="No generated plan found for the selected year.")

    collection_map: dict[Literal["goal", "milestone", "habit", "stop_doing"], list] = {
        "goal": plan.measurable_goals,
        "milestone": plan.monthly_milestones,
        "habit": plan.suggested_habits,
        "stop_doing": plan.stop_doing,
    }
    items = collection_map[body.item_type]
    matched = False
    for item in items:
        if item.id == body.item_id:
            item.completed = body.completed
            matched = True
            break

    if not matched:
        raise HTTPException(status_code=404, detail=f"Plan item '{body.item_id}' not found.")

    store.save()
    return plan


@app.post("/api/report/generate", response_model=ShareableReportResult)
def create_shareable_report(
    year: Optional[int] = Query(default=None),
    force: bool = Query(default=False),
    _user: str = Depends(require_auth),
):
    target_year = year or store.selected_year
    year_key = str(target_year)
    if not force and year_key in store.cached_reports:
        return store.cached_reports[year_key]

    report = generate_shareable_report(
        files=store.files,
        records=store.records,
        year=target_year,
        is_sample_mode=store.is_sample_mode,
    )
    store.cached_reports[year_key] = report
    store.save()
    return report
