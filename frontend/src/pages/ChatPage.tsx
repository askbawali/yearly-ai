import { useState } from 'react';
import {
  FileText,
  Loader2,
  MessageSquare,
  RefreshCw,
  Send,
  ShieldQuestion,
} from 'lucide-react';
import { ApiClientError, apiClient } from '../api/client';
import { ConfidenceBadge } from '../components/InsightCard';
import { EmptyState } from '../components/EmptyState';
import { ErrorBanner } from '../components/ErrorBanner';
import { useYearly } from '../context/YearlyContext';
import type { ApiErrorPayload, ChatMessage } from '../types';

const SUGGESTED_QUESTIONS = [
  'Which months were most difficult?',
  'What were my biggest achievements?',
  'Which activities consumed most of my time?',
  'What patterns keep repeating?',
  'What should I stop doing?',
  'What should I prioritise next year?',
];

export function ChatPage() {
  const { workspace, loading, chatMessages, setChatMessages } = useYearly();
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [chatError, setChatError] = useState<ApiErrorPayload | null>(null);

  if (loading || !workspace) {
    return (
      <div className="flex items-center justify-center py-24 text-sm text-[#64748B] gap-2">
        <Loader2 className="w-4 h-4 animate-spin text-[#2563EB]" />
        <span>Loading AI analyst chat...</span>
      </div>
    );
  }

  if (workspace.dashboard.uploaded_files_count === 0) {
    return <EmptyState />;
  }

  const sendQuestion = async (
    questionText: string,
    opts?: { challengeMode?: boolean; targetClaim?: string }
  ) => {
    const trimmed = questionText.trim();
    if (!trimmed || sending) return;

    setChatError(null);
    const userMsg: ChatMessage = {
      id: `u_${Date.now()}`,
      role: 'user',
      content: trimmed,
      timestamp: new Date().toISOString(),
    };

    const historyPayload = chatMessages.map((m) => ({
      role: m.role,
      content: m.role === 'assistant' && m.response ? m.response.answer : m.content,
    }));

    setChatMessages((prev) => [...prev, userMsg]);
    setInput('');
    setSending(true);

    try {
      const response = await apiClient.sendChatMessage({
        question: trimmed,
        year: workspace.selected_year,
        history: historyPayload,
        challenge_mode: opts?.challengeMode ?? false,
        target_claim: opts?.targetClaim,
      });

      const assistantMsg: ChatMessage = {
        id: `a_${Date.now()}`,
        role: 'assistant',
        content: response.answer,
        timestamp: new Date().toISOString(),
        response,
      };
      setChatMessages((prev) => [...prev, assistantMsg]);
    } catch (err) {
      if (err instanceof ApiClientError) {
        setChatError(err.payload);
      } else {
        setChatError({
          code: 'CHAT_ERROR',
          message: err instanceof Error ? err.message : 'Failed to reach AI analyst.',
        });
      }
    } finally {
      setSending(false);
    }
  };

  const regenerateLast = () => {
    const lastUser = [...chatMessages].reverse().find((m) => m.role === 'user');
    if (lastUser) {
      sendQuestion(lastUser.content);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#111827]">AI Analyst Chat</h1>
          <p className="text-sm text-[#64748B] mt-1">
            Ask evidence-backed questions about {workspace.selected_year}. Challenge any conclusion
            to force critical re-evaluation.
          </p>
        </div>
        {chatMessages.length > 0 && (
          <button
            type="button"
            disabled={sending}
            onClick={regenerateLast}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#E2E8F0] bg-white text-xs sm:text-sm font-medium text-[#111827] hover:bg-slate-50"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Regenerate Last Answer
          </button>
        )}
      </div>

      {/* Suggested Questions */}
      <div className="card-surface p-4 space-y-2.5">
        <p className="text-xs font-semibold text-[#64748B] uppercase tracking-wide">
          Suggested Questions
        </p>
        <div className="flex flex-wrap gap-2">
          {SUGGESTED_QUESTIONS.map((q) => (
            <button
              key={q}
              type="button"
              disabled={sending}
              onClick={() => sendQuestion(q)}
              className="text-xs font-medium px-3 py-1.5 rounded-full bg-[#F8FAFC] border border-[#E2E8F0] text-[#111827] hover:border-[#2563EB] hover:text-[#2563EB] transition-colors disabled:opacity-50"
            >
              {q}
            </button>
          ))}
        </div>
      </div>

      {chatError && (
        <ErrorBanner
          error={chatError}
          onDismiss={() => setChatError(null)}
          onRetry={regenerateLast}
        />
      )}

      {/* Messages */}
      <div className="card-surface p-5 space-y-4 min-h-[360px]">
        {chatMessages.length === 0 ? (
          <div className="py-16 text-center space-y-2">
            <MessageSquare className="w-8 h-8 text-[#2563EB] mx-auto" />
            <p className="text-sm font-semibold text-[#111827]">
              Start a conversation with your {workspace.selected_year} data
            </p>
            <p className="text-xs text-[#64748B]">
              Click any suggested prompt above or type your own question below.
            </p>
          </div>
        ) : (
          <div className="space-y-5">
            {chatMessages.map((msg) => (
              <div
                key={msg.id}
                className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                {msg.role === 'user' ? (
                  <div className="max-w-xl rounded-2xl rounded-br-xs bg-[#2563EB] text-white px-4 py-3 text-sm">
                    {msg.content}
                  </div>
                ) : (
                  <div className="max-w-3xl w-full rounded-2xl rounded-bl-xs bg-[#F8FAFC] border border-[#E2E8F0] p-4 space-y-3">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <span className="text-xs font-semibold text-[#2563EB]">YEARLY Analyst</span>
                      {msg.response && <ConfidenceBadge level={msg.response.confidence} />}
                    </div>

                    <p className="text-sm text-[#111827] leading-relaxed whitespace-pre-line">
                      {msg.response?.answer || msg.content}
                    </p>

                    {msg.response && (
                      <div className="space-y-2.5 pt-2 border-t border-[#E2E8F0] text-xs">
                        {msg.response.supporting_excerpts_or_calculations.length > 0 && (
                          <div>
                            <p className="font-semibold text-[#111827] mb-1">
                              Evidence Excerpts & Calculations
                            </p>
                            <ul className="list-disc list-inside text-[#475569] space-y-0.5">
                              {msg.response.supporting_excerpts_or_calculations.map((ex, i) => (
                                <li key={i}>{ex}</li>
                              ))}
                            </ul>
                          </div>
                        )}

                        {msg.response.supporting_sources.length > 0 && (
                          <div className="flex flex-wrap gap-1.5">
                            {msg.response.supporting_sources.map((src, i) => (
                              <span
                                key={i}
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white border border-[#E2E8F0] text-[#475569]"
                              >
                                <FileText className="w-3 h-3 text-[#2563EB]" />
                                <span className="font-medium text-[#111827]">{src.file_name}</span>
                                {src.location && <span>({src.location})</span>}
                              </span>
                            ))}
                          </div>
                        )}

                        {msg.response.evidence_limitations && (
                          <p className="text-[#92400E] bg-amber-50/70 border border-amber-200/70 rounded-lg px-2.5 py-1.5">
                            <strong>Limitations:</strong> {msg.response.evidence_limitations}
                          </p>
                        )}

                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          <button
                            type="button"
                            disabled={sending}
                            onClick={() =>
                              sendQuestion(
                                `Challenge this conclusion: Is there counter-evidence or missing context for "${msg.response!.answer.slice(0, 120)}..."?`,
                                {
                                  challengeMode: true,
                                  targetClaim: msg.response!.answer,
                                }
                              )
                            }
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white border border-[#E2E8F0] text-[#111827] hover:border-[#F59E0B] font-medium"
                          >
                            <ShieldQuestion className="w-3.5 h-3.5 text-[#F59E0B]" />
                            Challenge this conclusion
                          </button>

                          {msg.response.suggested_followups.slice(0, 2).map((fu) => (
                            <button
                              key={fu}
                              type="button"
                              disabled={sending}
                              onClick={() => sendQuestion(fu)}
                              className="px-2.5 py-1 rounded-lg bg-white border border-[#E2E8F0] text-[#2563EB] hover:bg-blue-50"
                            >
                              {fu}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))}

            {sending && (
              <div className="flex items-center gap-2 text-xs text-[#64748B]">
                <Loader2 className="w-4 h-4 animate-spin text-[#2563EB]" />
                <span>Analyzing records and verifying citations...</span>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Input Bar */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          sendQuestion(input);
        }}
        className="flex gap-2.5"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={`Ask a question about your ${workspace.selected_year} data...`}
          className="flex-1 px-4 py-3 rounded-xl bg-white border border-[#E2E8F0] text-sm text-[#111827] focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
        />
        <button
          type="submit"
          disabled={sending || !input.trim()}
          className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#2563EB] text-white text-sm font-semibold hover:bg-blue-700 disabled:opacity-50"
        >
          <Send className="w-4 h-4" />
          <span className="hidden sm:inline">Ask</span>
        </button>
      </form>
    </div>
  );
}
