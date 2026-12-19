"""Unit tests for file validation, Pandas CSV/JSON/Markdown parsing, and deterministic metrics."""

from __future__ import annotations

import pytest

from app.services.file_processor import (
    FileValidationError,
    compute_dashboard_metrics,
    process_uploaded_file,
)
from app.services.sample_data import load_fictional_sample_dataset


def test_rejects_unsupported_extension():
    with pytest.raises(FileValidationError) as exc:
        process_uploaded_file("notes.pdf", b"%PDF-1.4 sample")
    assert exc.value.code == "UNSUPPORTED_FORMAT"


def test_rejects_empty_file():
    with pytest.raises(FileValidationError) as exc:
        process_uploaded_file("empty.csv", b"")
    assert exc.value.code == "EMPTY_FILE"


def test_rejects_oversized_file(monkeypatch):
    from app.config import settings

    monkeypatch.setattr(type(settings), "max_file_size_bytes", property(lambda self: 10))
    with pytest.raises(FileValidationError) as exc:
        process_uploaded_file("big.txt", b"0123456789012345")
    assert exc.value.code == "FILE_TOO_LARGE"


def test_csv_preserves_incomplete_dates_and_reports_limitation():
    csv_bytes = (
        b"date,activity,hours,category\n"
        b"2026-03-10,Shipped Feature,5.5,career\n"
        b"not-a-date,Undated Retro,2.0,reflection\n"
    )
    meta, records = process_uploaded_file("work.csv", csv_bytes)
    assert meta.total_records == 2
    assert meta.parsed_records == 1
    assert meta.partial_records == 1
    assert len(meta.parsing_limitations) == 1
    assert "not-a-date" in meta.parsing_limitations[0].issue
    assert records[0].month == 3
    assert records[1].parse_status == "partial"
    assert records[1].record_id.endswith("_r2")


def test_markdown_detects_private_marker_and_undated_limitations():
    md_bytes = (
        b"# 2026 Notes\n"
        b"## January 2026\n"
        b"- 2026-01-12: Shipped milestone one.\n"
        b"- 2026-01-20: [PRIVATE] Confidential health note.\n"
    )
    meta, records = process_uploaded_file("journal.md", md_bytes)
    assert meta.total_records == 2
    assert records[0].is_private is False
    assert records[1].is_private is True
    assert "[private]" not in records[1].content.lower()


def test_distinguishes_missing_month_from_zero_activity():
    csv_bytes = (
        b"year,month,activities,notes\n"
        b"2026,1,0,Quiet January with explicit zero activities\n"
        b"2026,3,4,Active March\n"
    )
    meta, records = process_uploaded_file("monthly.csv", csv_bytes)
    overview = compute_dashboard_metrics(
        files=[meta],
        records=records,
        selected_year=2026,
        is_sample_mode=False,
        has_cached_analysis=False,
        gemini_configured=False,
    )
    jan = overview.monthly_metrics[0]
    feb = overview.monthly_metrics[1]
    mar = overview.monthly_metrics[2]

    assert jan.has_data is True
    assert jan.record_count == 0
    assert feb.has_data is False
    assert feb.record_count is None
    assert mar.has_data is True
    assert mar.record_count == 1


def test_sample_dataset_loads_all_12_months():
    files, records = load_fictional_sample_dataset()
    assert len(files) == 4
    overview = compute_dashboard_metrics(
        files=files,
        records=records,
        selected_year=2026,
        is_sample_mode=True,
        has_cached_analysis=False,
        gemini_configured=False,
    )
    assert overview.months_with_data == list(range(1, 13))
    assert overview.private_records_count >= 2
    assert overview.parsing_limitations_count >= 1
    # Verify vectorized numeric totals & averages are computed accurately
    assert overview.measurable_totals["deep_work_hours"] == 727.0
    aug = overview.monthly_metrics[7]
    assert aug.month == 8
    assert aug.numeric_totals["deep_work_hours"] == 38.0


def test_sanitizes_path_traversal_filename():
    meta, records = process_uploaded_file("../../secrets/my_log.csv", b"date,activity\n2026-01-01,Run\n")
    assert meta.file_name == "my_log.csv"
    assert records[0].source_file_name == "my_log.csv"
