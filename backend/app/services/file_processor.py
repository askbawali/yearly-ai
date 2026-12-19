"""Pandas-based file validation, parsing, date extraction, and deterministic analytics."""

from __future__ import annotations

import calendar
import io
import json
import re
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Optional

import pandas as pd

from app.config import settings
from app.models import (
    DashboardOverview,
    MonthlyMetricsSummary,
    ParsingLimitation,
    RecordItem,
    UploadedFileMeta,
)

DATE_COLUMN_CANDIDATES = [
    "date",
    "timestamp",
    "datetime",
    "created_at",
    "logged_at",
    "entry_date",
    "day",
    "time",
    "start_date",
    "occurred_at",
]

MONTH_COLUMN_CANDIDATES = ["month", "month_num", "month_number", "month_name"]
YEAR_COLUMN_CANDIDATES = ["year", "yr"]
TITLE_COLUMN_CANDIDATES = ["title", "event", "activity", "milestone", "task", "name", "subject", "summary"]
CATEGORY_COLUMN_CANDIDATES = ["category", "type", "tag", "area", "domain", "group", "status"]
CONTENT_COLUMN_CANDIDATES = [
    "description",
    "notes",
    "note",
    "content",
    "details",
    "journal",
    "entry",
    "reflection",
    "text",
    "body",
    "outcome",
]
PRIVATE_COLUMN_CANDIDATES = ["is_private", "private", "confidential", "visibility"]

NUMERIC_EXCLUDE_COLS = {"year", "yr", "month", "month_num", "month_number", "day", "id"}

MONTH_NAME_MAP = {name.lower(): idx for idx, name in enumerate(calendar.month_name) if name}
MONTH_ABBR_MAP = {name.lower(): idx for idx, name in enumerate(calendar.month_abbr) if name}
ALL_MONTH_MAP = {**MONTH_NAME_MAP, **MONTH_ABBR_MAP}

ISO_DATE_RE = re.compile(r"\b((?:19|20)\d{2})[-/](\d{1,2})[-/](\d{1,2})\b")
TEXT_DATE_RE = re.compile(
    r"\b(Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s+(\d{1,2})(?:st|nd|rd|th)?,?\s*((?:19|20)\d{2})\b",
    re.IGNORECASE,
)
MONTH_YEAR_RE = re.compile(
    r"\b(Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s+((?:19|20)\d{2})\b",
    re.IGNORECASE,
)
MONTH_ONLY_HEADING_RE = re.compile(
    r"^#{1,4}\s*(Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\b(?:\s+((?:19|20)\d{2}))?",
    re.IGNORECASE,
)


class FileValidationError(ValueError):
    """Raised when an uploaded file fails validation rules."""

    def __init__(self, code: str, message: str):
        super().__init__(message)
        self.code = code
        self.message = message


def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def _find_column(columns: list[str], candidates: list[str]) -> Optional[str]:
    lower_map = {c.lower().strip(): c for c in columns}
    for cand in candidates:
        if cand in lower_map:
            return lower_map[cand]
    for col in columns:
        cl = col.lower().strip()
        for cand in candidates:
            if cand in cl:
                return col
    return None


def _parse_bool(val: Any) -> bool:
    if isinstance(val, bool):
        return val
    if val is None or (isinstance(val, float) and pd.isna(val)):
        return False
    s = str(val).strip().lower()
    return s in {"true", "1", "yes", "private", "confidential", "y"}


def _parse_month_value(val: Any) -> Optional[int]:
    if val is None or (isinstance(val, float) and pd.isna(val)):
        return None
    if isinstance(val, (int, float)):
        m = int(val)
        return m if 1 <= m <= 12 else None
    s = str(val).strip().lower()
    if s.isdigit():
        m = int(s)
        return m if 1 <= m <= 12 else None
    return ALL_MONTH_MAP.get(s[:3]) or ALL_MONTH_MAP.get(s)


def _extract_date_from_text(text: str, default_year: Optional[int] = None) -> tuple[Optional[str], Optional[int], Optional[int]]:
    """Extract (iso_date, year, month) from natural text where possible."""
    iso_m = ISO_DATE_RE.search(text)
    if iso_m:
        y, m, d = int(iso_m.group(1)), int(iso_m.group(2)), int(iso_m.group(3))
        if 1 <= m <= 12 and 1 <= d <= 31:
            try:
                dt = datetime(y, m, d)
                return dt.strftime("%Y-%m-%d"), y, m
            except ValueError:
                return None, y, m

    txt_m = TEXT_DATE_RE.search(text)
    if txt_m:
        m_name, d_str, y_str = txt_m.group(1).lower(), txt_m.group(2), txt_m.group(3)
        m = ALL_MONTH_MAP.get(m_name) or ALL_MONTH_MAP.get(m_name[:3])
        y = int(y_str)
        d = int(d_str)
        if m and 1 <= d <= 31:
            try:
                dt = datetime(y, m, d)
                return dt.strftime("%Y-%m-%d"), y, m
            except ValueError:
                return None, y, m

    my_m = MONTH_YEAR_RE.search(text)
    if my_m:
        m_name, y_str = my_m.group(1).lower(), my_m.group(2)
        m = ALL_MONTH_MAP.get(m_name) or ALL_MONTH_MAP.get(m_name[:3])
        return None, int(y_str), m

    if default_year:
        for m_name, m_idx in ALL_MONTH_MAP.items():
            if len(m_name) >= 3 and re.search(rf"\b{re.escape(m_name)}\b", text, re.IGNORECASE):
                return None, default_year, m_idx

    return None, default_year, None


def validate_and_decode_file(file_name: str, raw_bytes: bytes) -> tuple[str, str]:
    """Validate extension, size, non-emptiness, and decode text content."""
    if not file_name or not file_name.strip():
        raise FileValidationError("INVALID_FILENAME", "Uploaded file has an empty filename.")

    ext = Path(file_name).suffix.lower()
    if ext not in settings.allowed_extensions:
        raise FileValidationError(
            "UNSUPPORTED_FORMAT",
            f"Unsupported file format '{ext or 'none'}'. Supported formats: CSV, TXT, JSON, Markdown (.md).",
        )

    if len(raw_bytes) == 0:
        raise FileValidationError("EMPTY_FILE", f"File '{file_name}' is empty (0 bytes).")

    if len(raw_bytes) > settings.max_file_size_bytes:
        max_mb = settings.max_file_size_bytes / (1024 * 1024)
        raise FileValidationError(
            "FILE_TOO_LARGE",
            f"File '{file_name}' exceeds the {max_mb:.0f} MB upload limit.",
        )

    try:
        text = raw_bytes.decode("utf-8-sig")
    except UnicodeDecodeError:
        try:
            text = raw_bytes.decode("latin-1")
        except UnicodeDecodeError as exc:
            raise FileValidationError(
                "ENCODING_ERROR",
                f"Could not decode '{file_name}' as UTF-8 or Latin-1 text.",
            ) from exc

    if not text.strip():
        raise FileValidationError("EMPTY_CONTENT", f"File '{file_name}' contains only whitespace.")

    return ext.lstrip("."), text


def _dataframe_to_records(
    df: pd.DataFrame,
    file_id: str,
    file_name: str,
    is_sample: bool,
    default_private: bool,
) -> tuple[list[RecordItem], list[ParsingLimitation], list[str], list[dict[str, Any]]]:
    """Convert a Pandas DataFrame into structured RecordItems with full traceability."""
    limitations: list[ParsingLimitation] = []
    records: list[RecordItem] = []

    df = df.dropna(how="all")
    columns = [str(c) for c in df.columns.tolist()]

    if df.empty:
        limitations.append(
            ParsingLimitation(
                file_id=file_id,
                file_name=file_name,
                location="file",
                issue="Structured table contained headers but zero non-empty data rows.",
            )
        )
        return records, limitations, columns, []

    date_col = _find_column(columns, DATE_COLUMN_CANDIDATES)
    month_col = _find_column(columns, MONTH_COLUMN_CANDIDATES)
    year_col = _find_column(columns, YEAR_COLUMN_CANDIDATES)
    title_col = _find_column(columns, TITLE_COLUMN_CANDIDATES)
    cat_col = _find_column(columns, CATEGORY_COLUMN_CANDIDATES)
    content_col = _find_column(columns, CONTENT_COLUMN_CANDIDATES)
    priv_col = _find_column(columns, PRIVATE_COLUMN_CANDIDATES)

    parsed_dates: Optional[pd.Series] = None
    if date_col:
        parsed_dates = pd.to_datetime(df[date_col], errors="coerce", format="mixed")

    preview_rows: list[dict[str, Any]] = []
    for pos, (idx, row) in enumerate(df.iterrows()):
        row_num = int(idx) + 2 if isinstance(idx, int) else pos + 2
        location = f"row {row_num}"
        raw_dict = {str(k): (None if pd.isna(v) else (v.item() if hasattr(v, "item") else v)) for k, v in row.items()}
        if len(preview_rows) < 8:
            preview_rows.append(raw_dict)

        iso_date: Optional[str] = None
        year_val: Optional[int] = None
        month_val: Optional[int] = None
        parse_status = "parsed"
        parse_notes: list[str] = []

        if date_col and parsed_dates is not None:
            dt_val = parsed_dates.loc[idx]
            raw_date_str = raw_dict.get(date_col)
            if pd.notna(dt_val):
                iso_date = dt_val.strftime("%Y-%m-%d")
                year_val = int(dt_val.year)
                month_val = int(dt_val.month)
            elif raw_date_str is not None and str(raw_date_str).strip() != "":
                parse_status = "partial"
                parse_notes.append(f"Unparseable date value '{raw_date_str}' in column '{date_col}'")
                limitations.append(
                    ParsingLimitation(
                        file_id=file_id,
                        file_name=file_name,
                        location=location,
                        issue=f"Could not parse date '{raw_date_str}' in column '{date_col}'. Record kept without calendar date.",
                        raw_snippet=str(raw_dict)[:180],
                    )
                )

        if month_val is None and month_col and raw_dict.get(month_col) is not None:
            m_parsed = _parse_month_value(raw_dict.get(month_col))
            if m_parsed:
                month_val = m_parsed
            else:
                parse_status = "partial"
                parse_notes.append(f"Unrecognized month '{raw_dict.get(month_col)}'")
                limitations.append(
                    ParsingLimitation(
                        file_id=file_id,
                        file_name=file_name,
                        location=location,
                        issue=f"Could not interpret month value '{raw_dict.get(month_col)}'.",
                        raw_snippet=str(raw_dict)[:180],
                    )
                )

        if year_val is None and year_col and raw_dict.get(year_col) is not None:
            try:
                year_val = int(float(raw_dict[year_col]))
            except (ValueError, TypeError):
                parse_status = "partial"
                parse_notes.append(f"Unrecognized year '{raw_dict.get(year_col)}'")

        if date_col is None and month_val is None:
            parse_status = "partial"
            parse_notes.append("No date or month column detected for this record")

        title = str(raw_dict.get(title_col) or "").strip() if title_col else ""
        category = str(raw_dict.get(cat_col) or "general").strip() if cat_col else "general"
        if not category:
            category = "general"

        content = str(raw_dict.get(content_col) or "").strip() if content_col else ""
        if not content and not title:
            non_empty_parts = [f"{k}: {v}" for k, v in raw_dict.items() if v is not None and str(v).strip() != ""]
            content = "; ".join(non_empty_parts)
            if not content:
                parse_status = "unparsed"
                parse_notes.append("Row had no readable text or numeric content")
                limitations.append(
                    ParsingLimitation(
                        file_id=file_id,
                        file_name=file_name,
                        location=location,
                        issue="Row contained no interpretable text or numeric metrics.",
                        raw_snippet=str(raw_dict)[:180],
                    )
                )
        elif not content:
            content = title

        metrics: dict[str, float] = {}
        for col, val in raw_dict.items():
            if val is None or col.lower().strip() in NUMERIC_EXCLUDE_COLS:
                continue
            if col in {date_col, month_col, year_col, priv_col}:
                continue
            if isinstance(val, bool):
                continue
            if isinstance(val, (int, float)):
                metrics[col] = float(val)
            else:
                try:
                    num = float(str(val).strip())
                    metrics[col] = num
                except (ValueError, TypeError):
                    pass

        is_priv = default_private or (priv_col is not None and _parse_bool(raw_dict.get(priv_col)))
        if "[private]" in content.lower() or "[private]" in title.lower():
            is_priv = True

        records.append(
            RecordItem(
                record_id=f"{file_id}_r{pos + 1}",
                source_file_id=file_id,
                source_file_name=file_name,
                location=location,
                date=iso_date,
                year=year_val,
                month=month_val,
                category=category,
                title=title or content[:80],
                content=content,
                metrics=metrics,
                raw_data=raw_dict,
                parse_status=parse_status,  # type: ignore[arg-type]
                parse_note="; ".join(parse_notes) if parse_notes else None,
                is_private=is_priv,
                is_sample=is_sample,
            )
        )

    if date_col is None and month_col is None:
        limitations.append(
            ParsingLimitation(
                file_id=file_id,
                file_name=file_name,
                location="columns",
                issue="No date or month column was detected. Records cannot be assigned to calendar months automatically.",
            )
        )

    return records, limitations, columns, preview_rows


def _parse_csv(
    text: str,
    file_id: str,
    file_name: str,
    is_sample: bool,
    default_private: bool,
) -> tuple[list[RecordItem], list[ParsingLimitation], list[str], list[dict[str, Any]]]:
    try:
        df = pd.read_csv(io.StringIO(text))
    except Exception as exc:
        raise FileValidationError("CSV_PARSE_ERROR", f"Invalid CSV structure in '{file_name}': {exc}") from exc

    return _dataframe_to_records(df, file_id, file_name, is_sample, default_private)


def _parse_json(
    text: str,
    file_id: str,
    file_name: str,
    is_sample: bool,
    default_private: bool,
) -> tuple[list[RecordItem], list[ParsingLimitation], list[str], list[dict[str, Any]]]:
    try:
        data = json.loads(text)
    except json.JSONDecodeError as exc:
        raise FileValidationError("JSON_PARSE_ERROR", f"Invalid JSON syntax in '{file_name}': {exc}") from exc

    limitations: list[ParsingLimitation] = []
    items: list[Any] = []
    default_year: Optional[int] = None

    if isinstance(data, list):
        items = data
    elif isinstance(data, dict):
        if "year" in data and isinstance(data["year"], int):
            default_year = data["year"]
        extracted = False
        for key in ["records", "entries", "milestones", "events", "activities", "items", "data"]:
            if key in data and isinstance(data[key], list):
                items = data[key]
                extracted = True
                break
        if not extracted:
            items = [data]
    else:
        raise FileValidationError(
            "JSON_STRUCTURE_ERROR",
            f"JSON in '{file_name}' must be an array of records or an object containing records.",
        )

    dict_items: list[dict[str, Any]] = []
    for idx, item in enumerate(items):
        if isinstance(item, dict):
            row_copy = dict(item)
            if default_year and "year" not in row_copy and "date" not in row_copy:
                row_copy["year"] = default_year
            dict_items.append(row_copy)
        else:
            limitations.append(
                ParsingLimitation(
                    file_id=file_id,
                    file_name=file_name,
                    location=f"item {idx + 1}",
                    issue="Non-object element inside JSON array could not be mapped to structured columns.",
                    raw_snippet=str(item)[:180],
                )
            )

    if not dict_items:
        raise FileValidationError(
            "EMPTY_DATASET",
            f"No structured object records were found in '{file_name}'.",
        )

    df = pd.json_normalize(dict_items)
    records, df_limitations, columns, preview_rows = _dataframe_to_records(
        df, file_id, file_name, is_sample, default_private
    )
    return records, limitations + df_limitations, columns, preview_rows


def _parse_text_or_markdown(
    text: str,
    file_id: str,
    file_name: str,
    is_sample: bool,
    default_private: bool,
) -> tuple[list[RecordItem], list[ParsingLimitation], list[str], list[dict[str, Any]]]:
    lines = text.splitlines()
    records: list[RecordItem] = []
    limitations: list[ParsingLimitation] = []
    columns = ["date", "month", "category", "title", "content", "is_private"]

    current_year: Optional[int] = None
    current_month: Optional[int] = None

    year_match = re.search(r"\b(20\d{2})\b", file_name)
    if year_match:
        current_year = int(year_match.group(1))
    else:
        for line in lines[:10]:
            ym = re.search(r"\b(20\d{2})\b", line)
            if ym:
                current_year = int(ym.group(1))
                break

    blocks: list[tuple[int, str, Optional[int], Optional[int]]] = []
    buffer: list[str] = []
    buffer_start_line = 1

    def flush_buffer():
        nonlocal buffer, buffer_start_line
        joined = "\n".join(buffer).strip()
        if joined:
            blocks.append((buffer_start_line, joined, current_year, current_month))
        buffer = []

    for i, raw_line in enumerate(lines, start=1):
        stripped = raw_line.strip()
        if not stripped:
            flush_buffer()
            buffer_start_line = i + 1
            continue

        mh = MONTH_ONLY_HEADING_RE.match(stripped)
        if mh:
            flush_buffer()
            m_name = mh.group(1).lower()
            current_month = ALL_MONTH_MAP.get(m_name) or ALL_MONTH_MAP.get(m_name[:3])
            if mh.group(2):
                current_year = int(mh.group(2))
            buffer_start_line = i + 1
            continue

        if stripped.startswith("#"):
            flush_buffer()
            # Top-level/section headings without an explicit date act as structural headers, not activity records
            iso_h, _, m_h = _extract_date_from_text(stripped)
            if iso_h or m_h:
                buffer_start_line = i
                buffer.append(stripped.lstrip("# ").strip())
            else:
                buffer_start_line = i + 1
            continue

        if stripped.startswith("> Notice:"):
            flush_buffer()
            buffer_start_line = i + 1
            continue

        if stripped.startswith("- ") or stripped.startswith("* ") or ISO_DATE_RE.match(stripped):
            flush_buffer()
            buffer_start_line = i
            buffer.append(stripped.lstrip("-* ").strip())
        else:
            if not buffer:
                buffer_start_line = i
            buffer.append(stripped)

    flush_buffer()

    if not blocks:
        limitations.append(
            ParsingLimitation(
                file_id=file_id,
                file_name=file_name,
                location="file",
                issue="No readable entries or paragraphs found in text/markdown document.",
            )
        )
        return records, limitations, columns, []

    preview_rows: list[dict[str, Any]] = []
    for idx, (line_no, block_text, ctx_year, ctx_month) in enumerate(blocks):
        if len(block_text) < 3:
            limitations.append(
                ParsingLimitation(
                    file_id=file_id,
                    file_name=file_name,
                    location=f"line {line_no}",
                    issue="Entry too short to interpret meaningfully.",
                    raw_snippet=block_text,
                )
            )
            continue

        iso_date, y_val, m_val = _extract_date_from_text(block_text, default_year=ctx_year)
        if m_val is None and ctx_month is not None:
            m_val = ctx_month

        is_priv = default_private or ("[private]" in block_text.lower()) or ("#private" in block_text.lower())
        cleaned_text = re.sub(r"\[private\]|#private", "", block_text, flags=re.IGNORECASE)
        cleaned_text = re.sub(r"\s{2,}", " ", cleaned_text).strip()

        category = "journal"
        lower_t = cleaned_text.lower()
        if any(w in lower_t for w in ["milestone", "shipped", "launched", "promoted", "award", "completed", "finished"]):
            category = "milestone"
        elif any(w in lower_t for w in ["burnout", "stress", "missed", "failed", "struggled", "illness", "setback"]):
            category = "challenge"
        elif any(w in lower_t for w in ["workout", "run", "marathon", "gym", "sleep", "health"]):
            category = "health"

        parse_status = "parsed"
        parse_note = None
        if m_val is None:
            parse_status = "partial"
            parse_note = "No date or month reference detected in entry."
            limitations.append(
                ParsingLimitation(
                    file_id=file_id,
                    file_name=file_name,
                    location=f"line {line_no}",
                    issue="Entry has no explicit date or month heading; preserved for qualitative context only.",
                    raw_snippet=cleaned_text[:160],
                )
            )

        title = cleaned_text.split(".")[0][:90].strip()
        rec = RecordItem(
            record_id=f"{file_id}_r{idx + 1}",
            source_file_id=file_id,
            source_file_name=file_name,
            location=f"line {line_no}",
            date=iso_date,
            year=y_val,
            month=m_val,
            category=category,
            title=title or cleaned_text[:80],
            content=cleaned_text,
            metrics={},
            raw_data={
                "date": iso_date,
                "month": m_val,
                "category": category,
                "title": title,
                "content": cleaned_text,
                "is_private": is_priv,
            },
            parse_status=parse_status,  # type: ignore[arg-type]
            parse_note=parse_note,
            is_private=is_priv,
            is_sample=is_sample,
        )
        records.append(rec)
        if len(preview_rows) < 8:
            preview_rows.append(rec.raw_data)

    return records, limitations, columns, preview_rows


def process_uploaded_file(
    file_name: str,
    raw_bytes: bytes,
    *,
    is_sample: bool = False,
    is_private: bool = False,
    file_id: Optional[str] = None,
) -> tuple[UploadedFileMeta, list[RecordItem]]:
    """Validate, parse with Pandas/structured parser, and return file metadata + traced records."""
    file_type, text = validate_and_decode_file(file_name, raw_bytes)
    fid = file_id or f"file_{uuid.uuid4().hex[:10]}"

    if file_type == "csv":
        records, limitations, columns, preview_rows = _parse_csv(text, fid, file_name, is_sample, is_private)
    elif file_type == "json":
        records, limitations, columns, preview_rows = _parse_json(text, fid, file_name, is_sample, is_private)
    else:
        records, limitations, columns, preview_rows = _parse_text_or_markdown(text, fid, file_name, is_sample, is_private)

    months_covered = sorted({r.month for r in records if r.month is not None})
    years_covered = sorted({r.year for r in records if r.year is not None})

    parsed_cnt = sum(1 for r in records if r.parse_status == "parsed")
    partial_cnt = sum(1 for r in records if r.parse_status == "partial")
    unparsed_cnt = sum(1 for r in records if r.parse_status == "unparsed")

    meta = UploadedFileMeta(
        file_id=fid,
        file_name=file_name,
        file_type=file_type,  # type: ignore[arg-type]
        size_bytes=len(raw_bytes),
        uploaded_at=_now_iso(),
        is_private=is_private,
        is_sample=is_sample,
        detected_columns=columns,
        total_records=len(records),
        parsed_records=parsed_cnt,
        partial_records=partial_cnt,
        unparsed_records=unparsed_cnt,
        months_covered=months_covered,
        years_covered=years_covered,
        preview_rows=preview_rows,
        parsing_limitations=limitations,
    )
    return meta, records


def compute_dashboard_metrics(
    files: list[UploadedFileMeta],
    records: list[RecordItem],
    selected_year: int,
    *,
    is_sample_mode: bool,
    has_cached_analysis: bool,
    gemini_configured: bool,
) -> DashboardOverview:
    """Compute deterministic Pandas metrics across 12 months without fabricating data."""
    private_file_ids = {f.file_id for f in files if f.is_private}
    active_files = [f for f in files if not f.is_private]

    # Year matching: include records matching selected_year OR undated records when no year exists on record
    year_records = [r for r in records if r.year == selected_year or r.year is None]
    non_private_records = [
        r for r in year_records if not r.is_private and r.source_file_id not in private_file_ids
    ]
    private_records_count = len(year_records) - len(non_private_records)

    available_years = sorted({r.year for r in records if r.year is not None}, reverse=True)
    if selected_year not in available_years and available_years:
        pass

    # Build Pandas DataFrame of non-private records for exact aggregation
    monthly_metrics: list[MonthlyMetricsSummary] = []
    months_with_data: list[int] = []
    category_breakdown: dict[str, int] = {}
    measurable_totals: dict[str, float] = {}

    if non_private_records:
        df = pd.DataFrame(
            [
                {
                    "record_id": r.record_id,
                    "month": r.month,
                    "category": r.category,
                    "parse_status": r.parse_status,
                }
                for r in non_private_records
            ]
        )
        cat_counts = df["category"].value_counts().to_dict()
        category_breakdown = {str(k): int(v) for k, v in cat_counts.items()}

        # Aggregate numeric metrics across non-private records
        metric_rows = [r.metrics for r in non_private_records if r.metrics]
        if metric_rows:
            mdf = pd.DataFrame(metric_rows)
            for col in mdf.columns:
                col_sum = mdf[col].dropna().sum()
                if pd.notna(col_sum):
                    measurable_totals[str(col)] = round(float(col_sum), 2)
    else:
        df = pd.DataFrame()

    # Single-pass grouping by month avoids scanning records 12 times
    from collections import defaultdict

    records_by_month: dict[int, list[RecordItem]] = defaultdict(list)
    undated_count = 0
    for rec in non_private_records:
        if rec.month is not None and 1 <= rec.month <= 12:
            records_by_month[rec.month].append(rec)
        elif rec.month is None:
            undated_count += 1

    for m in range(1, 13):
        m_name = calendar.month_name[m]
        m_records = records_by_month.get(m, [])

        if not m_records:
            # Missing data is strictly represented as has_data=False and record_count=None (not 0)
            monthly_metrics.append(
                MonthlyMetricsSummary(
                    month=m,
                    month_name=m_name,
                    has_data=False,
                    record_count=None,
                )
            )
            continue

        months_with_data.append(m)
        m_df = pd.DataFrame([{"category": r.category, "parse_status": r.parse_status} for r in m_records])
        m_cats = {str(k): int(v) for k, v in m_df["category"].value_counts().to_dict().items()}

        # Check if records explicitly report an activity count metric vs discrete activity records
        m_metric_rows = [r.metrics for r in m_records if r.metrics]
        num_totals: dict[str, float] = {}
        num_avgs: dict[str, float] = {}
        if m_metric_rows:
            m_mdf = pd.DataFrame(m_metric_rows)
            for col in m_mdf.columns:
                series = m_mdf[col].dropna()
                if not series.empty:
                    num_totals[str(col)] = round(float(series.sum()), 2)
                    num_avgs[str(col)] = round(float(series.mean()), 2)

        # If a monthly summary row explicitly sets activities_count = 0 and there is only 1 summary row
        explicit_zero = (
            len(m_records) == 1
            and any(k.lower() in {"activities", "activity_count", "recorded_activities"} and v == 0 for k, v in m_records[0].metrics.items())
        )
        rec_count = 0 if explicit_zero else len(m_records)
        issues_count = sum(1 for r in m_records if r.parse_status != "parsed")

        monthly_metrics.append(
            MonthlyMetricsSummary(
                month=m,
                month_name=m_name,
                has_data=True,
                record_count=rec_count,
                category_counts=m_cats,
                numeric_totals=num_totals,
                numeric_averages=num_avgs,
                sample_records=m_records[:12],
                parsing_issues_count=issues_count,
            )
        )

    total_activities: Optional[int] = None
    if non_private_records:
        total_activities = sum(
            m.record_count for m in monthly_metrics if m.has_data and m.record_count is not None
        )
        total_activities += undated_count

    limitations_count = sum(len(f.parsing_limitations) for f in active_files)

    return DashboardOverview(
        selected_year=selected_year,
        available_years=available_years or [selected_year],
        is_sample_mode=is_sample_mode,
        uploaded_files_count=len(files),
        active_files_count=len(active_files),
        private_files_count=len(private_file_ids),
        private_records_count=private_records_count,
        months_with_data=months_with_data,
        total_recorded_activities=total_activities,
        measurable_totals=measurable_totals,
        category_breakdown=category_breakdown,
        monthly_metrics=monthly_metrics,
        parsing_limitations_count=limitations_count,
        has_cached_analysis=has_cached_analysis,
        gemini_configured=gemini_configured,
    )
