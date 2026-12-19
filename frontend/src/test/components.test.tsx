import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { ErrorBanner } from '../components/ErrorBanner';
import { InsightCard } from '../components/InsightCard';
import { LoginForm } from '../components/LoginForm';
import { MonthlyInsightsPage } from '../pages/MonthlyInsightsPage';

const mockLogin = vi.fn(async () => true);
const mockClearError = vi.fn();

const mockWorkspace = {
  selected_year: 2026,
  is_sample_mode: false,
  files: [
    {
      file_id: 'f1',
      file_name: 'metrics.csv',
      file_type: 'csv' as const,
      size_bytes: 120,
      uploaded_at: '2026-12-01T00:00:00Z',
      is_private: false,
      is_sample: false,
      detected_columns: ['month', 'activities'],
      total_records: 2,
      parsed_records: 2,
      partial_records: 0,
      unparsed_records: 0,
      months_covered: [1, 3],
      years_covered: [2026],
      preview_rows: [],
      parsing_limitations: [],
    },
  ],
  records: [],
  dashboard: {
    selected_year: 2026,
    available_years: [2026],
    is_sample_mode: false,
    uploaded_files_count: 1,
    active_files_count: 1,
    private_files_count: 0,
    private_records_count: 0,
    months_with_data: [1, 3],
    total_recorded_activities: 4,
    measurable_totals: {},
    category_breakdown: {},
    monthly_metrics: Array.from({ length: 12 }, (_, idx) => {
      const m = idx + 1;
      if (m === 1) {
        return {
          month: 1,
          month_name: 'January',
          has_data: true,
          record_count: 0,
          category_counts: {},
          numeric_totals: {},
          numeric_averages: {},
          sample_records: [],
          parsing_issues_count: 0,
        };
      }
      if (m === 3) {
        return {
          month: 3,
          month_name: 'March',
          has_data: true,
          record_count: 4,
          category_counts: {},
          numeric_totals: {},
          numeric_averages: {},
          sample_records: [],
          parsing_issues_count: 0,
        };
      }
      return {
        month: m,
        month_name: `Month ${m}`,
        has_data: false,
        record_count: null,
        category_counts: {},
        numeric_totals: {},
        numeric_averages: {},
        sample_records: [],
        parsing_issues_count: 0,
      };
    }),
    parsing_limitations_count: 0,
    has_cached_analysis: false,
    gemini_configured: true,
  },
  cached_analysis: null,
  cached_plan: null,
  cached_report: null,
};

vi.mock('../context/YearlyContext', () => ({
  useYearly: () => ({
    authUser: 'admin',
    authChecked: true,
    workspace: mockWorkspace,
    loading: false,
    busyAction: null,
    error: null,
    clearError: mockClearError,
    login: mockLogin,
    loadSampleData: vi.fn(),
  }),
}));

describe('YEARLY Frontend Components & Accessibility', () => {
  it('LoginForm fills evaluator credentials and submits admin/admin', async () => {
    const onSuccess = vi.fn();
    render(<LoginForm idPrefix="test" onSuccess={onSuccess} />);

    fireEvent.click(screen.getByRole('button', { name: /fill automatically/i }));
    const userInput = screen.getByLabelText(/user id/i) as HTMLInputElement;
    const passInput = screen.getByLabelText(/password/i) as HTMLInputElement;
    expect(userInput.value).toBe('admin');
    expect(passInput.value).toBe('admin');

    fireEvent.click(screen.getByRole('button', { name: /sign in to yearly/i }));
    expect(mockLogin).toHaveBeenCalledWith('admin', 'admin');
  });

  it('InsightCard toggles aria-expanded and displays source citations', () => {
    render(
      <InsightCard
        insight={{
          title: 'Deep Work Peak in April',
          explanation: 'Deep work hours reached 72h in April.',
          supporting_sources: [
            {
              file_id: 'f1',
              file_name: 'sample_monthly_metrics_2026.csv',
              record_ids: ['sample_4_r4'],
              location: 'row 5',
            },
          ],
          supporting_excerpts_or_calculations: ['72h deep work vs 22h meetings'],
          confidence: 'high',
          evidence_limitations: 'Self-reported monthly summary.',
        }}
      />
    );

    const toggle = screen.getByRole('button', { name: /view supporting evidence/i });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');

    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText(/72h deep work vs 22h meetings/i)).toBeInTheDocument();
    expect(screen.getByText(/sample_monthly_metrics_2026.csv/i)).toBeInTheDocument();
    expect(screen.getByText(/self-reported monthly summary/i)).toBeInTheDocument();
  });

  it('ErrorBanner renders accessible alert with retry and dismiss actions', () => {
    const onRetry = vi.fn();
    const onDismiss = vi.fn();
    render(
      <ErrorBanner
        error={{
          code: 'MISSING_API_KEY',
          message: 'API key missing',
          recovery_action: 'Set GEMINI_API_KEY in backend/.env',
        }}
        onRetry={onRetry}
        onDismiss={onDismiss}
      />
    );

    expect(screen.getByRole('alert')).toHaveTextContent('API key missing');
    fireEvent.click(screen.getByRole('button', { name: /try again/i }));
    expect(onRetry).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: /dismiss alert/i }));
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it('MonthlyInsightsPage distinguishes zero activity (0 rec) from missing months (No data)', () => {
    // Provide ResizeObserver stub for Recharts ResponsiveContainer in jsdom
    globalThis.ResizeObserver = class {
      observe() {}
      unobserve() {}
      disconnect() {}
    } as unknown as typeof ResizeObserver;

    render(
      <MemoryRouter>
        <MonthlyInsightsPage />
      </MemoryRouter>
    );

    expect(screen.getByText('0 rec')).toBeInTheDocument();
    expect(screen.getByText('4 rec')).toBeInTheDocument();
    expect(screen.getAllByText('No data').length).toBe(10);
  });
});
