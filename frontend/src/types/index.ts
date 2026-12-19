export type ConfidenceLevel = 'high' | 'medium' | 'low' | 'insufficient';

export interface ApiErrorPayload {
  code: string;
  message: string;
  recovery_action?: string;
}

export interface ParsingLimitation {
  file_id: string;
  file_name: string;
  location: string;
  issue: string;
  raw_snippet: string;
}

export interface RecordItem {
  record_id: string;
  source_file_id: string;
  source_file_name: string;
  location: string;
  date: string | null;
  year: number | null;
  month: number | null;
  category: string;
  title: string;
  content: string;
  metrics: Record<string, number>;
  raw_data: Record<string, unknown>;
  parse_status: 'parsed' | 'partial' | 'unparsed';
  parse_note: string | null;
  is_private: boolean;
  is_sample: boolean;
}

export interface UploadedFileMeta {
  file_id: string;
  file_name: string;
  file_type: 'csv' | 'txt' | 'json' | 'md';
  size_bytes: number;
  uploaded_at: string;
  is_private: boolean;
  is_sample: boolean;
  detected_columns: string[];
  total_records: number;
  parsed_records: number;
  partial_records: number;
  unparsed_records: number;
  months_covered: number[];
  years_covered: number[];
  preview_rows: Record<string, unknown>[];
  parsing_limitations: ParsingLimitation[];
}

export interface SourceReference {
  file_id: string;
  file_name: string;
  record_ids: string[];
  location: string;
}

export interface EvidenceBackedInsight {
  title: string;
  explanation: string;
  supporting_sources: SourceReference[];
  supporting_excerpts_or_calculations: string[];
  confidence: ConfidenceLevel;
  evidence_limitations: string;
}

export interface YearSummaryResult {
  executive_summary: string;
  narrative_arc: string;
  key_themes: string[];
  primary_insights: EvidenceBackedInsight[];
  data_sufficiency_note: string;
}

export interface AchievementsResult {
  overview: string;
  achievements: EvidenceBackedInsight[];
  insufficient_evidence_areas: string[];
}

export interface MonthlyPatternItem {
  month: number;
  month_name: string;
  has_data: boolean;
  summary: string;
  dominant_themes: string[];
  notable_shifts: string;
  supporting_sources: SourceReference[];
  confidence: ConfidenceLevel;
  evidence_limitations: string;
}

export interface MonthlyPatternsResult {
  cross_month_patterns: EvidenceBackedInsight[];
  monthly_breakdown: MonthlyPatternItem[];
}

export interface TurningPointsResult {
  overview: string;
  turning_points: EvidenceBackedInsight[];
}

export interface ChallengesResult {
  overview: string;
  difficult_periods: EvidenceBackedInsight[];
  blind_spots: EvidenceBackedInsight[];
}

export interface FullAnalysisBundle {
  year: number;
  generated_at: string;
  is_sample_mode: boolean;
  excluded_private_files: number;
  excluded_private_records: number;
  year_summary: YearSummaryResult;
  achievements: AchievementsResult;
  monthly_patterns: MonthlyPatternsResult;
  turning_points: TurningPointsResult;
  challenges: ChallengesResult;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  response?: ChatResponse;
  error?: ApiErrorPayload;
}

export interface ChatResponse {
  answer: string;
  insights: EvidenceBackedInsight[];
  supporting_sources: SourceReference[];
  supporting_excerpts_or_calculations: string[];
  confidence: ConfidenceLevel;
  evidence_limitations: string;
  suggested_followups: string[];
}

export interface FuturePriority {
  id: string;
  rank: number;
  title: string;
  rationale: string;
  observed_pattern_reference: string;
  supporting_sources: SourceReference[];
  confidence: ConfidenceLevel;
  assumptions_and_caveats: string;
}

export interface MeasurableGoal {
  id: string;
  title: string;
  metric_target: string;
  baseline_reference: string;
  observed_support: string;
  completed: boolean;
}

export interface MonthlyMilestone {
  id: string;
  month: number;
  month_name: string;
  milestone: string;
  linked_priority: string;
  observed_support: string;
  completed: boolean;
}

export interface HabitRecommendation {
  id: string;
  action: string;
  reason: string;
  observed_support: string;
  completed: boolean;
}

export interface FuturePlanResult {
  target_year: number;
  source_year: number;
  generated_at: string;
  planning_thesis: string;
  five_priorities: FuturePriority[];
  measurable_goals: MeasurableGoal[];
  monthly_milestones: MonthlyMilestone[];
  suggested_habits: HabitRecommendation[];
  stop_doing: HabitRecommendation[];
  evidence_limitations: string;
}

export interface ReportMonthlyHighlight {
  month: number;
  month_name: string;
  has_data: boolean;
  activity_count: number | null;
  highlight: string;
}

export interface ShareableReportResult {
  year: number;
  generated_at: string;
  is_sample_mode: boolean;
  title: string;
  subtitle: string;
  year_overview: string;
  key_achievements: EvidenceBackedInsight[];
  important_turning_points: EvidenceBackedInsight[];
  monthly_highlights: ReportMonthlyHighlight[];
  evidence_backed_insights: EvidenceBackedInsight[];
  lessons_learned: string[];
  next_year_priorities: string[];
  privacy_excluded_files_count: number;
  privacy_excluded_records_count: number;
  data_disclaimer: string;
}

export interface MonthlyMetricsSummary {
  month: number;
  month_name: string;
  has_data: boolean;
  record_count: number | null;
  category_counts: Record<string, number>;
  numeric_totals: Record<string, number>;
  numeric_averages: Record<string, number>;
  sample_records: RecordItem[];
  parsing_issues_count: number;
}

export interface DashboardOverview {
  selected_year: number;
  available_years: number[];
  is_sample_mode: boolean;
  uploaded_files_count: number;
  active_files_count: number;
  private_files_count: number;
  private_records_count: number;
  months_with_data: number[];
  total_recorded_activities: number | null;
  measurable_totals: Record<string, number>;
  category_breakdown: Record<string, number>;
  monthly_metrics: MonthlyMetricsSummary[];
  parsing_limitations_count: number;
  has_cached_analysis: boolean;
  gemini_configured: boolean;
}

export interface WorkspaceState {
  selected_year: number;
  is_sample_mode: boolean;
  files: UploadedFileMeta[];
  records: RecordItem[];
  dashboard: DashboardOverview;
  cached_analysis: FullAnalysisBundle | null;
  cached_plan: FuturePlanResult | null;
  cached_report: ShareableReportResult | null;
}
