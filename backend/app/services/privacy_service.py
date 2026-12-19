"""Privacy enforcement: excludes private files and private notes from AI and reports."""

from __future__ import annotations

from dataclasses import dataclass

from app.models import RecordItem, UploadedFileMeta


@dataclass
class PrivacyFilteredContext:
    """Filtered dataset guaranteed free of user-marked private files and records."""

    included_files: list[UploadedFileMeta]
    included_records: list[RecordItem]
    excluded_private_files_count: int
    excluded_private_records_count: int
    excluded_file_names: list[str]


def filter_private_content(
    files: list[UploadedFileMeta],
    records: list[RecordItem],
    year: int | None = None,
) -> PrivacyFilteredContext:
    """Exclude all private files and private records before sending data to AI or reports."""
    private_file_ids = {f.file_id for f in files if f.is_private}
    excluded_file_names = [f.file_name for f in files if f.is_private]
    included_files = [f for f in files if not f.is_private]

    relevant_records = [
        r for r in records if year is None or r.year == year or r.year is None
    ]

    included_records: list[RecordItem] = []
    excluded_records_count = 0

    for rec in relevant_records:
        if rec.is_private or rec.source_file_id in private_file_ids:
            excluded_records_count += 1
            continue
        included_records.append(rec)

    return PrivacyFilteredContext(
        included_files=included_files,
        included_records=included_records,
        excluded_private_files_count=len(private_file_ids),
        excluded_private_records_count=excluded_records_count,
        excluded_file_names=excluded_file_names,
    )
