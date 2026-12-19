"""Loads the fictional 12-month demonstration dataset through the standard file processor."""

from __future__ import annotations

from pathlib import Path

from app.models import RecordItem, UploadedFileMeta
from app.services.file_processor import process_uploaded_file

REPO_ROOT = Path(__file__).resolve().parent.parent.parent.parent
SAMPLE_DIR = REPO_ROOT / "sample_data"

SAMPLE_FILENAMES = [
    "sample_journal_2026.md",
    "sample_milestones_2026.json",
    "sample_calendar_activities_2026.csv",
    "sample_monthly_metrics_2026.csv",
]


def load_fictional_sample_dataset() -> tuple[list[UploadedFileMeta], list[RecordItem]]:
    """Load and parse all fictional 2026 sample files using the real Pandas pipeline."""
    files: list[UploadedFileMeta] = []
    records: list[RecordItem] = []

    for idx, fname in enumerate(SAMPLE_FILENAMES, start=1):
        fpath = SAMPLE_DIR / fname
        if not fpath.exists():
            raise FileNotFoundError(f"Missing sample dataset file: {fpath}")
        raw_bytes = fpath.read_bytes()
        meta, file_records = process_uploaded_file(
            file_name=fname,
            raw_bytes=raw_bytes,
            is_sample=True,
            is_private=False,
            file_id=f"sample_{idx}",
        )
        files.append(meta)
        records.extend(file_records)

    return files, records
