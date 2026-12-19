import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { EmptyState } from '../components/EmptyState';
import { ErrorBanner } from '../components/ErrorBanner';
import { InsightCard } from '../components/InsightCard';
import { LoginForm } from '../components/LoginForm';
import { ChatPage } from '../pages/ChatPage';
import { MonthlyInsightsPage } from '../pages/MonthlyInsightsPage';
import { PrivacyPage } from '../pages/PrivacyPage';
import { UploadPage } from '../pages/UploadPage';
import type { ChatMessage } from '../types';

const mockLogin = vi.fn(async () => true);
const mockClearError = vi.fn();
const mockLoadSampleData = vi.fn(async () => {});
const mockToggleFilePrivacy = vi.fn(async () => {});
const mockToggleRecordPrivacy = vi.fn(async () => {});
const mockDeleteFile = vi.fn(async () => {});
const mockApplyWorkspace = vi.fn();
const mockSendChatMessage = vi.fn();
let chatState: ChatMessage[] = [];
const mockSetChatMessages = vi.fn((updater: ChatMessage[] | ((prev: ChatMessage[]) => ChatMessage[])) => {
  chatState = typeof updater === 'function' ? updater(chatState) : updater;
});

vi.mock('../api/client', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../api/client')>();
  return {
    ...actual,
    apiClient: {
      ...actual.apiClient,
      sendChatMessage: (...args: Parameters<typeof actual.apiClient.sendChatMessage>) =>
        mockSendChatMessage(...args),
    },
  };
});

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
      parsed_records: 1,
      partial_records: 1,
      unparsed_records: 0,
      months_covered: [1, 3],
      years_covered: [2026],
      preview_rows: [{ month: 1, activities: 0 }],
      parsing_limitations: [
        {
          file_id: 'f1',
          file_name: 'metrics.csv',
          location: 'row 3',
          issue: 'Missing date on row 3',
          raw_snippet: '',
        },
      ],
    },
  ],
  records: [
    {
      record_id: 'r1',
      source_file_id: 'f1',
      source_file_name: 'metrics.csv',
      location: 'row 2',
      date: '2026-01-15',
      year: 2026,
      month: 1,
      category: 'career',
      title: 'Public Milestone',
      content: 'Shipped v1 release',
      metrics: {},
      raw_data: {},
      parse_status: 'parsed' as const,
      parse_note: null,
      is_private: false,
      is_sample: false,
    },
    {
      record_id: 'r2',
      source_file_id: 'f1',
      source_file_name: 'metrics.csv',
      location: 'row 3',
      date: '2026-03-10',
      year: 2026,
      month: 3,
      category: 'health',
      title: 'Private Medical Note',
      content: 'Doctor appointment',
      metrics: {},
      raw_data: {},
      parse_status: 'parsed' as const,
      parse_note: null,
      is_private: true,
      is_sample: false,
    },
  ],
  dashboard: {
    selected_year: 2026,
    available_years: [2026],
    is_sample_mode: false,
    uploaded_files_count: 1,
    active_files_count: 1,
    private_files_count: 0,
    private_records_count: 1,
    months_with_data: [1, 3],
    total_recorded_activities: 4,
    measurable_totals: {},
    category_breakdown: { career: 1 },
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
    parsing_limitations_count: 1,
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
    chatMessages: chatState,
    setChatMessages: mockSetChatMessages,
    clearError: mockClearError,
    login: mockLogin,
    loadSampleData: mockLoadSampleData,
    toggleFilePrivacy: mockToggleFilePrivacy,
    toggleRecordPrivacy: mockToggleRecordPrivacy,
    deleteFile: mockDeleteFile,
    applyWorkspace: mockApplyWorkspace,
  }),
}));

describe('YEARLY Frontend Components, Pages & Accessibility', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    chatState = [];
  });

  it('LoginForm fills evaluator credentials and submits admin/admin', async () => {
    const onSuccess = vi.fn();
    render(<LoginForm idPrefix="test" onSuccess={onSuccess} />);

    fireEvent.click(screen.getByRole('button', { name: /fill automatically/i }));
    expect((screen.getByLabelText(/user id/i) as HTMLInputElement).value).toBe('admin');
    expect((screen.getByLabelText(/password/i) as HTMLInputElement).value).toBe('admin');

    fireEvent.click(screen.getByRole('button', { name: /sign in to yearly/i }));
    await waitFor(() => expect(mockLogin).toHaveBeenCalledWith('admin', 'admin'));
    expect(onSuccess).toHaveBeenCalledTimes(1);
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

  it('EmptyState triggers sample dataset loading', () => {
    render(
      <MemoryRouter>
        <EmptyState />
      </MemoryRouter>
    );

    fireEvent.click(screen.getByRole('button', { name: /explore fictional sample data/i }));
    expect(mockLoadSampleData).toHaveBeenCalledTimes(1);
  });

  it('MonthlyInsightsPage distinguishes zero activity (0 rec) from missing months (No data)', () => {
    render(
      <MemoryRouter>
        <MonthlyInsightsPage />
      </MemoryRouter>
    );

    expect(screen.getByText('0 rec')).toBeInTheDocument();
    expect(screen.getByText('4 rec')).toBeInTheDocument();
    expect(screen.getAllByText('No data').length).toBe(10);
  });

  it('UploadPage validates unsupported and empty files and renders parsing limitations', () => {
    const { container } = render(
      <MemoryRouter>
        <UploadPage />
      </MemoryRouter>
    );

    expect(screen.getByText(/parsing limitations \(1\)/i)).toBeInTheDocument();

    const fileInput = container.querySelector('input[type="file"]') as HTMLInputElement;
    const badFile = new File(['%PDF'], 'report.pdf', { type: 'application/pdf' });
    fireEvent.change(fileInput, { target: { files: [badFile] } });
    expect(screen.getByRole('alert')).toHaveTextContent(/unsupported_format/i);

    const emptyFile = new File([], 'empty.csv', { type: 'text/csv' });
    fireEvent.change(fileInput, { target: { files: [emptyFile] } });
    expect(screen.getByRole('alert')).toHaveTextContent(/empty_file/i);
  });

  it('PrivacyPage filters private records and triggers privacy toggles', () => {
    render(
      <MemoryRouter>
        <PrivacyPage />
      </MemoryRouter>
    );

    expect(screen.getByText('Public Milestone')).toBeInTheDocument();
    expect(screen.getByText('Private Medical Note')).toBeInTheDocument();

    fireEvent.click(screen.getByLabelText(/show private only/i));
    expect(screen.queryByText('Public Milestone')).not.toBeInTheDocument();
    expect(screen.getByText('Private Medical Note')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /mark file private/i }));
    expect(mockToggleFilePrivacy).toHaveBeenCalledWith('f1', true);
  });

  it('ChatPage sends suggested question to API and stores assistant response', async () => {
    mockSendChatMessage.mockResolvedValueOnce({
      answer: 'March was your peak month.',
      insights: [],
      supporting_sources: [],
      supporting_excerpts_or_calculations: ['4 activities in March'],
      confidence: 'high',
      evidence_limitations: 'Limited to 2 months.',
      suggested_followups: [],
    });

    render(
      <MemoryRouter>
        <ChatPage />
      </MemoryRouter>
    );

    fireEvent.click(screen.getByRole('button', { name: /what were my biggest achievements\?/i }));
    await waitFor(() =>
      expect(mockSendChatMessage).toHaveBeenCalledWith(
        expect.objectContaining({
          question: 'What were my biggest achievements?',
          year: 2026,
        })
      )
    );
    expect(chatState).toHaveLength(2);
    expect(chatState[1].response?.answer).toBe('March was your peak month.');
  });
});
