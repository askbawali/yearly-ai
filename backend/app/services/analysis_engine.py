"""Eight dedicated Gemini AI analysis services grounded in Pandas metrics and source-traced records."""

from __future__ import annotations

from concurrent.futures import ThreadPoolExecutor
import json
from datetime import datetime, timezone

from app.models import (
    AchievementsResult,
    ChallengesResult,
    ChatRequest,
    ChatResponse,
    DashboardOverview,
    FullAnalysisBundle,
    FuturePlanResult,
    MonthlyPatternsResult,
    RecordItem,
    ShareableReportResult,
    TurningPointsResult,
    UploadedFileMeta,
    YearSummaryResult,
)
from app.services.file_processor import compute_dashboard_metrics
from app.services.gemini_client import GeminiServiceError, generate_structured_json, is_gemini_configured
from app.services.privacy_service import filter_private_content

GROUNDED_SYSTEM_PROMPT = """You are YEARLY, a rigorous, evidence-backed AI Year-in-Review Analyst.

STRICT GROUNDING RULES:
1. Base EVERY claim, metric, date, event, and quote ONLY on the provided deterministic Pandas statistics and source-traced records.
2. NEVER fabricate statistics, dates, events, file names, record IDs, or supporting evidence.
3. Every insight MUST include:
   - title
   - explanation
   - supporting_sources (exact file_id, file_name, record_ids, and location from the provided context)
   - supporting_excerpts_or_calculations (verbatim short excerpts or exact arithmetic from the provided metrics)
   - confidence ("high", "medium", "low", or "insufficient")
   - evidence_limitations (explicitly note missing months, partial dates, subjective bias, or small sample sizes)
4. If evidence is insufficient to answer or support an insight, explicitly say so and set confidence to "insufficient" or "low".
5. Distinguish missing data (no uploaded records for a month) from zero activity.
6. If data is marked as sample/demonstration data, keep insights accurate to the sample records without inventing extra details.
"""


def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def _build_evidence_context(
    files: list[UploadedFileMeta],
    records: list[RecordItem],
    year: int,
    is_sample_mode: bool,
) -> tuple[str, DashboardOverview, int, int]:
    """Filter private items, compute deterministic Pandas metrics, and serialize evidence context."""
    filtered = filter_private_content(files, records, year=year)

    if not filtered.included_records:
        raise GeminiServiceError(
            code="NO_ANALYZABLE_DATA",
            message=f"No non-private records are available for analysis in year {year}.",
            recovery_action=(
                "Upload at least one CSV, TXT, JSON, or Markdown file, load the sample dataset, "
                "or unmark private files/notes in Privacy Settings."
            ),
            status_code=400,
        )

    overview = compute_dashboard_metrics(
        files=filtered.included_files,
        records=filtered.included_records,
        selected_year=year,
        is_sample_mode=is_sample_mode,
        has_cached_analysis=False,
        gemini_configured=is_gemini_configured(),
    )

    # Cap serialized records cleanly to keep token budget fast and predictable while preserving all months
    max_records = 220
    serialized_records = [
        {
            "record_id": r.record_id,
            "file_id": r.source_file_id,
            "file_name": r.source_file_name,
            "location": r.location,
            "date": r.date,
            "month": r.month,
            "category": r.category,
            "title": r.title,
            "content": r.content[:500],
            "metrics": r.metrics,
            "parse_status": r.parse_status,
        }
        for r in filtered.included_records[:max_records]
    ]

    context_obj = {
        "analysis_year": year,
        "is_sample_demonstration_data": is_sample_mode,
        "privacy_exclusions_applied": {
            "excluded_private_files": filtered.excluded_private_files_count,
            "excluded_private_records": filtered.excluded_private_records_count,
        },
        "deterministic_pandas_overview": {
            "active_files": [
                {
                    "file_id": f.file_id,
                    "file_name": f.file_name,
                    "file_type": f.file_type,
                    "total_records": f.total_records,
                    "months_covered": f.months_covered,
                    "parsing_limitations_count": len(f.parsing_limitations),
                }
                for f in filtered.included_files
            ],
            "months_with_data": overview.months_with_data,
            "total_recorded_activities": overview.total_recorded_activities,
            "measurable_totals": overview.measurable_totals,
            "category_breakdown": overview.category_breakdown,
            "monthly_statistics": [
                {
                    "month": m.month,
                    "month_name": m.month_name,
                    "has_data": m.has_data,
                    "record_count": m.record_count,
                    "category_counts": m.category_counts,
                    "numeric_totals": m.numeric_totals,
                    "numeric_averages": m.numeric_averages,
                }
                for m in overview.monthly_metrics
            ],
        },
        "records_total_available": len(filtered.included_records),
        "records_included_in_prompt": len(serialized_records),
        "records": serialized_records,
    }

    return (
        json.dumps(context_obj, separators=(",", ":")),
        overview,
        filtered.excluded_private_files_count,
        filtered.excluded_private_records_count,
    )


def generate_year_summary(context_json: str, year: int) -> YearSummaryResult:
    """AI Service 1: Year summary."""
    prompt = f"""Analyze the dataset for year {year} and produce a grounded Year Summary.
Include an executive_summary, narrative_arc, 3-6 key_themes, 3-5 primary_insights (each fully evidence-backed), and an honest data_sufficiency_note.

DATASET CONTEXT:
{context_json}"""
    return generate_structured_json(
        system_instruction=GROUNDED_SYSTEM_PROMPT,
        user_prompt=prompt,
        response_schema=YearSummaryResult,
    )


def identify_achievements(context_json: str, year: int) -> AchievementsResult:
    """AI Service 2: Achievement identification."""
    prompt = f"""Identify the strongest verifiable achievements in year {year} from the dataset.
Only list achievements directly evidenced in the records. Cite exact record_ids, file_name, location, and verbatim excerpts or metric calculations.
If some areas lack measurable outcomes, list them in insufficient_evidence_areas.

DATASET CONTEXT:
{context_json}"""
    return generate_structured_json(
        system_instruction=GROUNDED_SYSTEM_PROMPT,
        user_prompt=prompt,
        response_schema=AchievementsResult,
    )


def analyze_monthly_patterns(context_json: str, year: int) -> MonthlyPatternsResult:
    """AI Service 3: Monthly pattern analysis across all 12 calendar months."""
    prompt = f"""Analyze monthly patterns across all 12 months (1 through 12) for year {year}.
For months where monthly_statistics shows has_data=false, set has_data=false, explain that no records were uploaded for that month, set confidence="insufficient", and DO NOT fabricate activity.
Also provide 3-5 cross_month_patterns highlighting recurring shifts across the year.

DATASET CONTEXT:
{context_json}"""
    return generate_structured_json(
        system_instruction=GROUNDED_SYSTEM_PROMPT,
        user_prompt=prompt,
        response_schema=MonthlyPatternsResult,
    )


def detect_turning_points(context_json: str, year: int) -> TurningPointsResult:
    """AI Service 4: Turning-point detection."""
    prompt = f"""Detect the key turning points, inflection moments, or intentional pivots in year {year}.
Explain what changed before vs after each turning point using concrete evidence from the records.

DATASET CONTEXT:
{context_json}"""
    return generate_structured_json(
        system_instruction=GROUNDED_SYSTEM_PROMPT,
        user_prompt=prompt,
        response_schema=TurningPointsResult,
    )


def analyze_challenges_and_blindspots(context_json: str, year: int) -> ChallengesResult:
    """AI Service 5: Challenges and blind spots."""
    prompt = f"""Identify difficult periods, recurring challenges, and potential blind spots in year {year}.
Separate difficult_periods (directly observed setbacks, stress, or drops in metrics) from blind_spots (recurring patterns, trade-offs, or missing tracking areas).
Stay respectful, analytical, and strictly grounded in evidence.

DATASET CONTEXT:
{context_json}"""
    return generate_structured_json(
        system_instruction=GROUNDED_SYSTEM_PROMPT,
        user_prompt=prompt,
        response_schema=ChallengesResult,
    )


def run_full_year_analysis(
    files: list[UploadedFileMeta],
    records: list[RecordItem],
    year: int,
    is_sample_mode: bool,
) -> FullAnalysisBundle:
    """Execute Services 1-5 concurrently and assemble a complete analysis bundle."""
    context_json, _, excl_files, excl_records = _build_evidence_context(
        files, records, year, is_sample_mode
    )

    with ThreadPoolExecutor(max_workers=2) as pool:
        f_summary = pool.submit(generate_year_summary, context_json, year)
        f_achievements = pool.submit(identify_achievements, context_json, year)
        f_monthly = pool.submit(analyze_monthly_patterns, context_json, year)
        f_turning = pool.submit(detect_turning_points, context_json, year)
        f_challenges = pool.submit(analyze_challenges_and_blindspots, context_json, year)

        year_summary = f_summary.result()
        achievements = f_achievements.result()
        monthly_patterns = f_monthly.result()
        turning_points = f_turning.result()
        challenges = f_challenges.result()

    return FullAnalysisBundle(
        year=year,
        generated_at=_now_iso(),
        is_sample_mode=is_sample_mode,
        excluded_private_files=excl_files,
        excluded_private_records=excl_records,
        year_summary=year_summary,
        achievements=achievements,
        monthly_patterns=monthly_patterns,
        turning_points=turning_points,
        challenges=challenges,
    )


def answer_chat_question(
    files: list[UploadedFileMeta],
    records: list[RecordItem],
    request: ChatRequest,
    is_sample_mode: bool,
) -> ChatResponse:
    """AI Service 6: Evidence-backed Q&A with conversation memory and challenge support."""
    context_json, _, _, _ = _build_evidence_context(
        files, records, request.year, is_sample_mode
    )

    history_text = ""
    if request.history:
        recent = request.history[-10:]
        history_text = "\n".join(f"{m.role.upper()}: {m.content}" for m in recent)

    challenge_clause = ""
    if request.challenge_mode:
        challenge_clause = (
            "\nCRITICAL RE-EVALUATION MODE: The user is challenging a prior conclusion. "
            "Scrutinize counter-evidence, alternative interpretations, and missing data. "
            "Concede uncertainty or revise the conclusion if the evidence is weak or ambiguous."
        )
        if request.target_claim:
            challenge_clause += f"\nChallenged claim: {request.target_claim}"

    prompt = f"""Answer the user's question about year {request.year} using ONLY the dataset context.
{challenge_clause}

CONVERSATION HISTORY:
{history_text or "(no prior messages)"}

CURRENT USER QUESTION:
{request.question}

Provide:
- a direct, clear answer grounded in the records
- supporting_sources with exact file_name, file_id, record_ids, and location
- supporting_excerpts_or_calculations
- confidence level and explicit evidence_limitations
- 2-3 helpful suggested_followups

DATASET CONTEXT:
{context_json}"""

    return generate_structured_json(
        system_instruction=GROUNDED_SYSTEM_PROMPT,
        user_prompt=prompt,
        response_schema=ChatResponse,
        temperature=0.25,
    )


def generate_future_plan(
    files: list[UploadedFileMeta],
    records: list[RecordItem],
    source_year: int,
    is_sample_mode: bool,
) -> FuturePlanResult:
    """AI Service 7: Personalized next-year action plan grounded in observed patterns."""
    context_json, _, _, _ = _build_evidence_context(
        files, records, source_year, is_sample_mode
    )
    target_year = source_year + 1

    prompt = f"""Generate a personalized, realistic action plan for {target_year} based on observed patterns in {source_year}.

Requirements:
- Set source_year={source_year}, target_year={target_year}, generated_at="{_now_iso()}".
- Provide EXACTLY 5 items in five_priorities (ranked 1..5), each with id (e.g. "p1".."p5"), title, rationale, observed_pattern_reference, supporting_sources, confidence, and assumptions_and_caveats.
- Provide 4-6 measurable_goals (with id "g1".., baseline_reference from observed data, observed_support, completed=false).
- Provide 12 monthly_milestones (month 1..12, id "m1".."m12", completed=false) linking to the 5 priorities.
- Provide 4-6 suggested_habits (id "h1".., completed=false) and 3-5 stop_doing items (id "s1".., completed=false).
- Every single recommendation MUST explain which observed pattern or event supports it, and explicitly distinguish observed facts from forward-looking assumptions.

DATASET CONTEXT:
{context_json}"""

    plan = generate_structured_json(
        system_instruction=GROUNDED_SYSTEM_PROMPT,
        user_prompt=prompt,
        response_schema=FuturePlanResult,
        temperature=0.3,
    )
    plan.source_year = source_year
    plan.target_year = target_year
    plan.generated_at = _now_iso()
    return plan


def generate_shareable_report(
    files: list[UploadedFileMeta],
    records: list[RecordItem],
    year: int,
    is_sample_mode: bool,
) -> ShareableReportResult:
    """AI Service 8: Shareable year report strictly excluding private files and notes."""
    context_json, overview, excl_files, excl_records = _build_evidence_context(
        files, records, year, is_sample_mode
    )

    sample_disclaimer = (
        "DEMONSTRATION REPORT: Generated from fictional sample data for YEARLY."
        if is_sample_mode
        else "Generated strictly from user-uploaded non-private records."
    )

    prompt = f"""Create a polished, executive-ready Shareable Year Report for {year}.
Privacy enforcement: {excl_files} private file(s) and {excl_records} private record(s) have ALREADY been excluded. Never mention or guess excluded private topics.

Include:
- title and subtitle
- year_overview
- key_achievements (evidence-backed)
- important_turning_points (evidence-backed)
- monthly_highlights for months 1..12 (for months where has_data=false, set has_data=false, activity_count=null, and highlight="No data recorded for this month.")
- evidence_backed_insights (top patterns)
- lessons_learned (4-6 concise lessons)
- next_year_priorities (5 concise priorities)
- data_disclaimer: "{sample_disclaimer}"

DATASET CONTEXT:
{context_json}"""

    report = generate_structured_json(
        system_instruction=GROUNDED_SYSTEM_PROMPT,
        user_prompt=prompt,
        response_schema=ShareableReportResult,
        temperature=0.25,
    )
    report.year = year
    report.generated_at = _now_iso()
    report.is_sample_mode = is_sample_mode
    report.privacy_excluded_files_count = excl_files
    report.privacy_excluded_records_count = excl_records
    if is_sample_mode and "fictional" not in report.data_disclaimer.lower():
        report.data_disclaimer = sample_disclaimer
    return report
