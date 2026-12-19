"""Pydantic data models for the YEARLY API, file processing, privacy, and AI outputs."""

from __future__ import annotations

from typing import Any, Literal, Optional
from pydantic import BaseModel, Field


ConfidenceLevel = Literal["high", "medium", "low", "insufficient"]


class ParsingLimitation(BaseModel):
    """Explicit report of records or fields that could not be fully parsed."""

    file_id: str
    file_name: str
    location: str
    issue: str
    raw_snippet: str = ""


class RecordItem(BaseModel):
    """A single parsed record traced back to its exact source file and row/line."""

    record_id: str
    source_file_id: str
    source_file_name: str
    location: str  # e.g. "row 4", "line 18", "item 3"
    date: Optional[str] = None  # ISO YYYY-MM-DD when available
    year: Optional[int] = None
    month: Optional[int] = None  # 1..12
    category: str = "general"
    title: str = ""
    content: str = ""
    metrics: dict[str, float] = Field(default_factory=dict)
    raw_data: dict[str, Any] = Field(default_factory=dict)
    parse_status: Literal["parsed", "partial", "unparsed"] = "parsed"
    parse_note: Optional[str] = None
    is_private: bool = False
    is_sample: bool = False


class UploadedFileMeta(BaseModel):
    """Metadata and preview for an uploaded or sample file."""

    file_id: str
    file_name: str
    file_type: Literal["csv", "txt", "json", "md"]
    size_bytes: int
    uploaded_at: str
    is_private: bool = False
    is_sample: bool = False
    detected_columns: list[str] = Field(default_factory=list)
    total_records: int = 0
    parsed_records: int = 0
    partial_records: int = 0
    unparsed_records: int = 0
    months_covered: list[int] = Field(default_factory=list)
    years_covered: list[int] = Field(default_factory=list)
    preview_rows: list[dict[str, Any]] = Field(default_factory=list)
    parsing_limitations: list[ParsingLimitation] = Field(default_factory=list)


class SourceReference(BaseModel):
    """Verifiable link to a source file and record IDs."""

    file_id: str = ""
    file_name: str
    record_ids: list[str] = Field(default_factory=list)
    location: str = ""


class EvidenceBackedInsight(BaseModel):
    """Standardized insight structure required across all AI services."""

    title: str
    explanation: str
    supporting_sources: list[SourceReference] = Field(default_factory=list)
    supporting_excerpts_or_calculations: list[str] = Field(default_factory=list)
    confidence: ConfidenceLevel = "medium"
    evidence_limitations: str = "No significant limitations noted."


class YearSummaryResult(BaseModel):
    """AI Service 1: High-level year summary."""

    executive_summary: str
    narrative_arc: str
    key_themes: list[str] = Field(default_factory=list)
    primary_insights: list[EvidenceBackedInsight] = Field(default_factory=list)
    data_sufficiency_note: str = ""


class AchievementsResult(BaseModel):
    """AI Service 2: Achievement identification."""

    overview: str
    achievements: list[EvidenceBackedInsight] = Field(default_factory=list)
    insufficient_evidence_areas: list[str] = Field(default_factory=list)


class MonthlyPatternItem(BaseModel):
    """Per-month pattern synthesis paired with computed statistics."""

    month: int
    month_name: str
    has_data: bool
    summary: str
    dominant_themes: list[str] = Field(default_factory=list)
    notable_shifts: str = ""
    supporting_sources: list[SourceReference] = Field(default_factory=list)
    confidence: ConfidenceLevel = "medium"
    evidence_limitations: str = ""


class MonthlyPatternsResult(BaseModel):
    """AI Service 3: Monthly pattern analysis."""

    cross_month_patterns: list[EvidenceBackedInsight] = Field(default_factory=list)
    monthly_breakdown: list[MonthlyPatternItem] = Field(default_factory=list)


class TurningPointsResult(BaseModel):
    """AI Service 4: Turning-point detection."""

    overview: str
    turning_points: list[EvidenceBackedInsight] = Field(default_factory=list)


class ChallengesResult(BaseModel):
    """AI Service 5: Challenges and blind spots."""

    overview: str
    difficult_periods: list[EvidenceBackedInsight] = Field(default_factory=list)
    blind_spots: list[EvidenceBackedInsight] = Field(default_factory=list)


class FullAnalysisBundle(BaseModel):
    """Combined analysis bundle stored per year and privacy state."""

    year: int
    generated_at: str
    is_sample_mode: bool
    excluded_private_files: int
    excluded_private_records: int
    year_summary: YearSummaryResult
    achievements: AchievementsResult
    monthly_patterns: MonthlyPatternsResult
    turning_points: TurningPointsResult
    challenges: ChallengesResult


class ChatMessageInput(BaseModel):
    """Single message in conversation history."""

    role: Literal["user", "assistant"]
    content: str


class ChatRequest(BaseModel):
    """AI Service 6: Evidence-backed Q&A request."""

    question: str = Field(..., min_length=1, max_length=2000)
    year: int
    history: list[ChatMessageInput] = Field(default_factory=list)
    challenge_mode: bool = False
    target_claim: Optional[str] = None


class ChatResponse(BaseModel):
    """AI Service 6: Evidence-backed Q&A response."""

    answer: str
    insights: list[EvidenceBackedInsight] = Field(default_factory=list)
    supporting_sources: list[SourceReference] = Field(default_factory=list)
    supporting_excerpts_or_calculations: list[str] = Field(default_factory=list)
    confidence: ConfidenceLevel = "medium"
    evidence_limitations: str = ""
    suggested_followups: list[str] = Field(default_factory=list)


class FuturePriority(BaseModel):
    """One of the 5 key next-year priorities grounded in observed evidence."""

    id: str
    rank: int
    title: str
    rationale: str
    observed_pattern_reference: str
    supporting_sources: list[SourceReference] = Field(default_factory=list)
    confidence: ConfidenceLevel = "medium"
    assumptions_and_caveats: str = ""


class MeasurableGoal(BaseModel):
    """Measurable target linked to an observed baseline or pattern."""

    id: str
    title: str
    metric_target: str
    baseline_reference: str
    observed_support: str
    completed: bool = False


class MonthlyMilestone(BaseModel):
    """Milestone for a specific month in the upcoming year."""

    id: str
    month: int
    month_name: str
    milestone: str
    linked_priority: str
    observed_support: str
    completed: bool = False


class HabitRecommendation(BaseModel):
    """Suggested habit or stop-doing item backed by observed evidence."""

    id: str
    action: str
    reason: str
    observed_support: str
    completed: bool = False


class FuturePlanResult(BaseModel):
    """AI Service 7: Personalized next-year action plan."""

    target_year: int
    source_year: int
    generated_at: str
    planning_thesis: str
    five_priorities: list[FuturePriority] = Field(default_factory=list)
    measurable_goals: list[MeasurableGoal] = Field(default_factory=list)
    monthly_milestones: list[MonthlyMilestone] = Field(default_factory=list)
    suggested_habits: list[HabitRecommendation] = Field(default_factory=list)
    stop_doing: list[HabitRecommendation] = Field(default_factory=list)
    evidence_limitations: str = ""


class ReportMonthlyHighlight(BaseModel):
    """Monthly highlight inside the shareable report."""

    month: int
    month_name: str
    has_data: bool
    activity_count: Optional[int] = None
    highlight: str


class ShareableReportResult(BaseModel):
    """AI Service 8: Shareable year report respecting privacy exclusions."""

    year: int
    generated_at: str
    is_sample_mode: bool
    title: str
    subtitle: str
    year_overview: str
    key_achievements: list[EvidenceBackedInsight] = Field(default_factory=list)
    important_turning_points: list[EvidenceBackedInsight] = Field(default_factory=list)
    monthly_highlights: list[ReportMonthlyHighlight] = Field(default_factory=list)
    evidence_backed_insights: list[EvidenceBackedInsight] = Field(default_factory=list)
    lessons_learned: list[str] = Field(default_factory=list)
    next_year_priorities: list[str] = Field(default_factory=list)
    privacy_excluded_files_count: int = 0
    privacy_excluded_records_count: int = 0
    data_disclaimer: str = ""


class MonthlyMetricsSummary(BaseModel):
    """Deterministic Pandas-computed metrics for one calendar month."""

    month: int
    month_name: str
    has_data: bool
    record_count: Optional[int] = None  # None when no data exists for this month vs 0
    category_counts: dict[str, int] = Field(default_factory=dict)
    numeric_totals: dict[str, float] = Field(default_factory=dict)
    numeric_averages: dict[str, float] = Field(default_factory=dict)
    sample_records: list[RecordItem] = Field(default_factory=list)
    parsing_issues_count: int = 0


class DashboardOverview(BaseModel):
    """Deterministic dashboard overview calculated directly from stored records."""

    selected_year: int
    available_years: list[int] = Field(default_factory=list)
    is_sample_mode: bool
    uploaded_files_count: int
    active_files_count: int
    private_files_count: int
    private_records_count: int
    months_with_data: list[int] = Field(default_factory=list)
    total_recorded_activities: Optional[int] = None
    measurable_totals: dict[str, float] = Field(default_factory=dict)
    category_breakdown: dict[str, int] = Field(default_factory=dict)
    monthly_metrics: list[MonthlyMetricsSummary] = Field(default_factory=list)
    parsing_limitations_count: int = 0
    has_cached_analysis: bool = False
    gemini_configured: bool = False


class PrivacyToggleRequest(BaseModel):
    """Request to toggle private status on a file or record."""

    is_private: bool


class PlanProgressToggleRequest(BaseModel):
    """Request to mark a goal, milestone, habit, or stop-doing item complete."""

    item_type: Literal["goal", "milestone", "habit", "stop_doing"]
    item_id: str
    completed: bool
