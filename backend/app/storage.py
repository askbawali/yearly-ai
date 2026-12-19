"""Persistent workspace storage for uploaded files, parsed records, privacy flags, and cached analyses."""

from __future__ import annotations

import json
import threading
from pathlib import Path
from typing import Optional

from app.config import settings
from app.models import (
    FullAnalysisBundle,
    FuturePlanResult,
    RecordItem,
    ShareableReportResult,
    UploadedFileMeta,
)


class WorkspaceStore:
    """Thread-safe JSON-backed state store for YEARLY."""

    def __init__(self, state_file: Optional[Path] = None):
        self._lock = threading.RLock()
        self._state_file = state_file or (settings.data_dir / "workspace_state.json")
        self.files: list[UploadedFileMeta] = []
        self.records: list[RecordItem] = []
        self.selected_year: int = 2026
        self.is_sample_mode: bool = False
        self.cached_analyses: dict[str, FullAnalysisBundle] = {}
        self.cached_plans: dict[str, FuturePlanResult] = {}
        self.cached_reports: dict[str, ShareableReportResult] = {}
        self._load()

    def _load(self) -> None:
        if not self._state_file.exists():
            return
        try:
            raw = json.loads(self._state_file.read_text(encoding="utf-8"))
            self.files = [UploadedFileMeta(**f) for f in raw.get("files", [])]
            self.records = [RecordItem(**r) for r in raw.get("records", [])]
            self.selected_year = int(raw.get("selected_year", 2026))
            self.is_sample_mode = bool(raw.get("is_sample_mode", False))
            self.cached_analyses = {
                k: FullAnalysisBundle(**v) for k, v in raw.get("cached_analyses", {}).items()
            }
            self.cached_plans = {
                k: FuturePlanResult(**v) for k, v in raw.get("cached_plans", {}).items()
            }
            self.cached_reports = {
                k: ShareableReportResult(**v) for k, v in raw.get("cached_reports", {}).items()
            }
        except Exception:
            # Corrupted state file should not crash startup
            self.files = []
            self.records = []

    def save(self) -> None:
        with self._lock:
            self._state_file.parent.mkdir(parents=True, exist_ok=True)
            payload = {
                "selected_year": self.selected_year,
                "is_sample_mode": self.is_sample_mode,
                "files": [f.model_dump() for f in self.files],
                "records": [r.model_dump() for r in self.records],
                "cached_analyses": {k: v.model_dump() for k, v in self.cached_analyses.items()},
                "cached_plans": {k: v.model_dump() for k, v in self.cached_plans.items()},
                "cached_reports": {k: v.model_dump() for k, v in self.cached_reports.items()},
            }
            self._state_file.write_text(json.dumps(payload, indent=2), encoding="utf-8")

    def invalidate_ai_caches(self) -> None:
        """Clear cached AI outputs whenever underlying data or privacy exclusions change."""
        self.cached_analyses.clear()
        self.cached_plans.clear()
        self.cached_reports.clear()

    def clear_all(self) -> None:
        with self._lock:
            self.files = []
            self.records = []
            self.is_sample_mode = False
            self.invalidate_ai_caches()
            self.save()

    def load_dataset(self, files: list[UploadedFileMeta], records: list[RecordItem], is_sample: bool) -> None:
        with self._lock:
            self.files = files
            self.records = records
            self.is_sample_mode = is_sample
            years = sorted({r.year for r in records if r.year is not None}, reverse=True)
            if years:
                self.selected_year = years[0]
            self.invalidate_ai_caches()
            self.save()

    def add_file(self, meta: UploadedFileMeta, records: list[RecordItem]) -> None:
        with self._lock:
            # If user uploads real data while in sample mode, replace sample data cleanly
            if self.is_sample_mode and not meta.is_sample:
                self.files = []
                self.records = []
                self.is_sample_mode = False
            self.files.append(meta)
            self.records.extend(records)
            if meta.years_covered:
                self.selected_year = meta.years_covered[-1]
            self.invalidate_ai_caches()
            self.save()

    def remove_file(self, file_id: str) -> bool:
        with self._lock:
            before = len(self.files)
            self.files = [f for f in self.files if f.file_id != file_id]
            if len(self.files) == before:
                return False
            self.records = [r for r in self.records if r.source_file_id != file_id]
            if not self.files:
                self.is_sample_mode = False
            self.invalidate_ai_caches()
            self.save()
            return True

    def set_file_privacy(self, file_id: str, is_private: bool) -> Optional[UploadedFileMeta]:
        with self._lock:
            target: Optional[UploadedFileMeta] = None
            for f in self.files:
                if f.file_id == file_id:
                    f.is_private = is_private
                    target = f
                    break
            if target is None:
                return None
            self.invalidate_ai_caches()
            self.save()
            return target

    def set_record_privacy(self, record_id: str, is_private: bool) -> Optional[RecordItem]:
        with self._lock:
            target: Optional[RecordItem] = None
            for r in self.records:
                if r.record_id == record_id:
                    r.is_private = is_private
                    target = r
                    break
            if target is None:
                return None
            self.invalidate_ai_caches()
            self.save()
            return target


store = WorkspaceStore()
