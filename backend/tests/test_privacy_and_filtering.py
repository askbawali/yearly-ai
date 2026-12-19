"""Tests ensuring private files and private notes are strictly excluded from AI/report contexts."""

from __future__ import annotations

from app.services.file_processor import process_uploaded_file
from app.services.privacy_service import filter_private_content


def test_private_file_and_private_record_are_excluded():
    meta_pub, recs_pub = process_uploaded_file(
        "public.md",
        b"## March 2026\n- 2026-03-01: Public milestone.\n- 2026-03-05: [PRIVATE] Secret personal note.\n",
        file_id="pub_1",
    )
    meta_priv, recs_priv = process_uploaded_file(
        "private.txt",
        b"2026-04-01: Entire file is confidential.",
        is_private=True,
        file_id="priv_1",
    )

    filtered = filter_private_content(
        files=[meta_pub, meta_priv],
        records=recs_pub + recs_priv,
        year=2026,
    )

    assert filtered.excluded_private_files_count == 1
    assert filtered.excluded_private_records_count == 2
    assert len(filtered.included_files) == 1
    assert len(filtered.included_records) == 1
    assert "Public milestone" in filtered.included_records[0].content
    for rec in filtered.included_records:
        assert "Secret personal" not in rec.content
        assert "confidential" not in rec.content
