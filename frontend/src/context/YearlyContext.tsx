import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  ApiClientError,
  apiClient,
  clearStoredToken,
  getStoredToken,
  setStoredToken,
  setUnauthorizedHandler,
} from '../api/client';
import type {
  ApiErrorPayload,
  ChatMessage,
  FullAnalysisBundle,
  FuturePlanResult,
  ShareableReportResult,
  WorkspaceState,
} from '../types';

interface YearlyContextValue {
  authUser: string | null;
  authChecked: boolean;
  workspace: WorkspaceState | null;
  loading: boolean;
  busyAction: string | null;
  error: ApiErrorPayload | null;
  chatMessages: ChatMessage[];
  setChatMessages: React.Dispatch<React.SetStateAction<ChatMessage[]>>;
  clearError: () => void;
  login: (username: string, password: string) => Promise<boolean>;
  logout: () => void;
  refreshWorkspace: (year?: number) => Promise<void>;
  selectYear: (year: number) => Promise<void>;
  loadSampleData: () => Promise<void>;
  clearWorkspace: () => Promise<void>;
  deleteFile: (fileId: string) => Promise<void>;
  toggleFilePrivacy: (fileId: string, isPrivate: boolean) => Promise<void>;
  toggleRecordPrivacy: (recordId: string, isPrivate: boolean) => Promise<void>;
  runAnalysis: (force?: boolean) => Promise<FullAnalysisBundle | null>;
  generatePlan: (force?: boolean) => Promise<FuturePlanResult | null>;
  togglePlanProgress: (
    itemType: 'goal' | 'milestone' | 'habit' | 'stop_doing',
    itemId: string,
    completed: boolean
  ) => Promise<void>;
  generateReport: (force?: boolean) => Promise<ShareableReportResult | null>;
  applyWorkspace: (ws: WorkspaceState) => void;
}

const YearlyContext = createContext<YearlyContextValue | undefined>(undefined);

export function YearlyProvider({ children }: { children: React.ReactNode }) {
  const [authUser, setAuthUser] = useState<string | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [workspace, setWorkspace] = useState<WorkspaceState | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [error, setError] = useState<ApiErrorPayload | null>(null);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);

  const handleErr = useCallback((err: unknown) => {
    if (err instanceof ApiClientError) {
      setError(err.payload);
    } else {
      setError({
        code: 'UNEXPECTED_ERROR',
        message: err instanceof Error ? err.message : 'An unexpected error occurred.',
      });
    }
  }, []);

  const logout = useCallback(() => {
    clearStoredToken();
    setAuthUser(null);
    setWorkspace(null);
    setChatMessages([]);
    setError(null);
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      setAuthUser(null);
      setWorkspace(null);
    });
    return () => setUnauthorizedHandler(null);
  }, []);

  const refreshWorkspace = useCallback(
    async (year?: number) => {
      if (!getStoredToken()) {
        setLoading(false);
        return;
      }
      try {
        setError(null);
        const ws = await apiClient.getWorkspace(year);
        setWorkspace(ws);
      } catch (err) {
        handleErr(err);
      } finally {
        setLoading(false);
      }
    },
    [handleErr]
  );

  useEffect(() => {
    let active = true;
    async function initAuth() {
      const token = getStoredToken();
      if (!token) {
        if (active) {
          setAuthUser(null);
          setAuthChecked(true);
          setLoading(false);
        }
        return;
      }
      try {
        const me = await apiClient.getMe();
        if (active) {
          setAuthUser(me.username);
          setAuthChecked(true);
        }
        await refreshWorkspace();
      } catch {
        clearStoredToken();
        if (active) {
          setAuthUser(null);
          setAuthChecked(true);
          setLoading(false);
        }
      }
    }
    initAuth();
    return () => {
      active = false;
    };
  }, [refreshWorkspace]);

  const login = useCallback(
    async (username: string, password: string): Promise<boolean> => {
      setBusyAction('login');
      try {
        setError(null);
        const res = await apiClient.login(username, password);
        setStoredToken(res.access_token);
        setAuthUser(res.username);
        setAuthChecked(true);
        setLoading(true);
        await refreshWorkspace();
        return true;
      } catch (err) {
        handleErr(err);
        return false;
      } finally {
        setBusyAction(null);
      }
    },
    [handleErr, refreshWorkspace]
  );

  const applyWorkspace = useCallback((ws: WorkspaceState) => {
    setWorkspace(ws);
  }, []);

  const selectYear = useCallback(
    async (year: number) => {
      setBusyAction('year');
      try {
        setError(null);
        const ws = await apiClient.setSelectedYear(year);
        setWorkspace(ws);
      } catch (err) {
        handleErr(err);
      } finally {
        setBusyAction(null);
      }
    },
    [handleErr]
  );

  const loadSampleData = useCallback(async () => {
    setBusyAction('sample');
    try {
      setError(null);
      const ws = await apiClient.loadSampleData();
      setWorkspace(ws);
      setChatMessages([]);
    } catch (err) {
      handleErr(err);
    } finally {
      setBusyAction(null);
    }
  }, [handleErr]);

  const clearWorkspace = useCallback(async () => {
    setBusyAction('clear');
    try {
      setError(null);
      const ws = await apiClient.clearWorkspace();
      setWorkspace(ws);
      setChatMessages([]);
    } catch (err) {
      handleErr(err);
    } finally {
      setBusyAction(null);
    }
  }, [handleErr]);

  const deleteFile = useCallback(
    async (fileId: string) => {
      setBusyAction('delete');
      try {
        setError(null);
        const ws = await apiClient.deleteFile(fileId);
        setWorkspace(ws);
      } catch (err) {
        handleErr(err);
      } finally {
        setBusyAction(null);
      }
    },
    [handleErr]
  );

  const toggleFilePrivacy = useCallback(
    async (fileId: string, isPrivate: boolean) => {
      setBusyAction('privacy');
      try {
        setError(null);
        const ws = await apiClient.toggleFilePrivacy(fileId, isPrivate);
        setWorkspace(ws);
      } catch (err) {
        handleErr(err);
      } finally {
        setBusyAction(null);
      }
    },
    [handleErr]
  );

  const toggleRecordPrivacy = useCallback(
    async (recordId: string, isPrivate: boolean) => {
      setBusyAction('privacy');
      try {
        setError(null);
        const ws = await apiClient.toggleRecordPrivacy(recordId, isPrivate);
        setWorkspace(ws);
      } catch (err) {
        handleErr(err);
      } finally {
        setBusyAction(null);
      }
    },
    [handleErr]
  );

  const runAnalysis = useCallback(
    async (force = false): Promise<FullAnalysisBundle | null> => {
      if (!workspace) return null;
      setBusyAction('analysis');
      try {
        setError(null);
        const bundle = await apiClient.runFullAnalysis(workspace.selected_year, force);
        setWorkspace((prev) => (prev ? { ...prev, cached_analysis: bundle } : prev));
        return bundle;
      } catch (err) {
        handleErr(err);
        return null;
      } finally {
        setBusyAction(null);
      }
    },
    [workspace, handleErr]
  );

  const generatePlan = useCallback(
    async (force = false): Promise<FuturePlanResult | null> => {
      if (!workspace) return null;
      setBusyAction('planning');
      try {
        setError(null);
        const plan = await apiClient.generateFuturePlan(workspace.selected_year, force);
        setWorkspace((prev) => (prev ? { ...prev, cached_plan: plan } : prev));
        return plan;
      } catch (err) {
        handleErr(err);
        return null;
      } finally {
        setBusyAction(null);
      }
    },
    [workspace, handleErr]
  );

  const togglePlanProgress = useCallback(
    async (
      itemType: 'goal' | 'milestone' | 'habit' | 'stop_doing',
      itemId: string,
      completed: boolean
    ) => {
      if (!workspace) return;
      try {
        setError(null);
        const plan = await apiClient.togglePlanProgress(
          workspace.selected_year,
          itemType,
          itemId,
          completed
        );
        setWorkspace((prev) => (prev ? { ...prev, cached_plan: plan } : prev));
      } catch (err) {
        handleErr(err);
      }
    },
    [workspace, handleErr]
  );

  const generateReport = useCallback(
    async (force = false): Promise<ShareableReportResult | null> => {
      if (!workspace) return null;
      setBusyAction('report');
      try {
        setError(null);
        const report = await apiClient.generateReport(workspace.selected_year, force);
        setWorkspace((prev) => (prev ? { ...prev, cached_report: report } : prev));
        return report;
      } catch (err) {
        handleErr(err);
        return null;
      } finally {
        setBusyAction(null);
      }
    },
    [workspace, handleErr]
  );

  const clearError = useCallback(() => setError(null), []);

  const contextValue = useMemo(
    () => ({
      authUser,
      authChecked,
      workspace,
      loading,
      busyAction,
      error,
      chatMessages,
      setChatMessages,
      clearError,
      login,
      logout,
      refreshWorkspace,
      selectYear,
      loadSampleData,
      clearWorkspace,
      deleteFile,
      toggleFilePrivacy,
      toggleRecordPrivacy,
      runAnalysis,
      generatePlan,
      togglePlanProgress,
      generateReport,
      applyWorkspace,
    }),
    [
      authUser,
      authChecked,
      workspace,
      loading,
      busyAction,
      error,
      chatMessages,
      clearError,
      login,
      logout,
      refreshWorkspace,
      selectYear,
      loadSampleData,
      clearWorkspace,
      deleteFile,
      toggleFilePrivacy,
      toggleRecordPrivacy,
      runAnalysis,
      generatePlan,
      togglePlanProgress,
      generateReport,
      applyWorkspace,
    ]
  );

  return (
    <YearlyContext.Provider value={contextValue}>
      {children}
    </YearlyContext.Provider>
  );
}

export function useYearly(): YearlyContextValue {
  const ctx = useContext(YearlyContext);
  if (!ctx) throw new Error('useYearly must be used inside YearlyProvider');
  return ctx;
}
