import type {
  ApiErrorPayload,
  ChatResponse,
  FullAnalysisBundle,
  FuturePlanResult,
  ShareableReportResult,
  UploadedFileMeta,
  WorkspaceState,
} from '../types';

const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');
const TOKEN_KEY = 'yearly_auth_token';

export function getStoredToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setStoredToken(token: string): void {
  try {
    localStorage.setItem(TOKEN_KEY, token);
  } catch {
    // ignore storage quota failures
  }
}

export function clearStoredToken(): void {
  try {
    localStorage.removeItem(TOKEN_KEY);
  } catch {
    // ignore
  }
}

export class ApiClientError extends Error {
  public readonly payload: ApiErrorPayload;
  public readonly status: number;

  constructor(payload: ApiErrorPayload, status = 500) {
    super(payload.message);
    this.payload = payload;
    this.status = status;
  }
}

let unauthorizedHandler: (() => void) | null = null;
export function setUnauthorizedHandler(fn: (() => void) | null): void {
  unauthorizedHandler = fn;
}

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  const token = getStoredToken();
  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      ...init,
      headers: {
        ...(init?.body instanceof FormData ? {} : { 'Content-Type': 'application/json' }),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...init?.headers,
      },
    });
  } catch {
    throw new ApiClientError(
      {
        code: 'NETWORK_ERROR',
        message: 'Could not connect to the YEARLY backend server.',
        recovery_action:
          'Verify that the FastAPI backend is running on port 8000 and retry.',
      },
      0
    );
  }

  let data: unknown = null;
  const text = await response.text();
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = { code: 'INVALID_SERVER_RESPONSE', message: text };
    }
  }

  if (response.status === 401) {
    clearStoredToken();
    unauthorizedHandler?.();
  }

  if (!response.ok) {
    const errObj = (data && typeof data === 'object' ? data : {}) as Record<string, unknown>;
    throw new ApiClientError(
      {
        code: String(errObj.code || `HTTP_${response.status}`),
        message: String(errObj.message || errObj.detail || `Request failed with status ${response.status}`),
        recovery_action: errObj.recovery_action ? String(errObj.recovery_action) : undefined,
      },
      response.status
    );
  }

  return data as T;
}

export const apiClient = {
  login(username: string, password: string): Promise<{ access_token: string; username: string }> {
    return requestJson<{ access_token: string; username: string }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    });
  },

  getMe(): Promise<{ username: string }> {
    return requestJson<{ username: string }>('/api/auth/me');
  },

  getWorkspace(year?: number): Promise<WorkspaceState> {
    const q = year ? `?year=${year}` : '';
    return requestJson<WorkspaceState>(`/api/workspace${q}`);
  },

  setSelectedYear(year: number): Promise<WorkspaceState> {
    return requestJson<WorkspaceState>(`/api/workspace/year?year=${year}`, {
      method: 'POST',
    });
  },

  loadSampleData(): Promise<WorkspaceState> {
    return requestJson<WorkspaceState>('/api/sample/load', { method: 'POST' });
  },

  clearWorkspace(): Promise<WorkspaceState> {
    return requestJson<WorkspaceState>('/api/workspace/clear', { method: 'POST' });
  },

  uploadFileWithProgress(
    file: File,
    isPrivate: boolean,
    onProgress: (pct: number) => void
  ): Promise<{ uploaded_file: UploadedFileMeta; workspace: WorkspaceState }> {
    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open('POST', `${API_BASE}/api/files/upload`);
      const token = getStoredToken();
      if (token) {
        xhr.setRequestHeader('Authorization', `Bearer ${token}`);
      }

      xhr.upload.onprogress = (event) => {
        if (event.lengthComputable) {
          const pct = Math.round((event.loaded / event.total) * 90);
          onProgress(pct);
        }
      };

      xhr.onload = () => {
        onProgress(100);
        if (xhr.status === 401) {
          clearStoredToken();
          unauthorizedHandler?.();
        }
        try {
          const parsed = JSON.parse(xhr.responseText || '{}');
          if (xhr.status >= 200 && xhr.status < 300) {
            resolve(parsed);
          } else {
            reject(
              new ApiClientError(
                {
                  code: parsed.code || `HTTP_${xhr.status}`,
                  message: parsed.message || parsed.detail || 'Upload failed.',
                  recovery_action: parsed.recovery_action,
                },
                xhr.status
              )
            );
          }
        } catch {
          reject(
            new ApiClientError(
              {
                code: 'UPLOAD_RESPONSE_ERROR',
                message: 'Unexpected response from server while uploading file.',
              },
              xhr.status
            )
          );
        }
      };

      xhr.onerror = () => {
        reject(
          new ApiClientError(
            {
              code: 'NETWORK_ERROR',
              message: 'Network error while uploading file to backend.',
              recovery_action: 'Ensure the backend server is running and retry.',
            },
            0
          )
        );
      };

      const formData = new FormData();
      formData.append('file', file);
      formData.append('is_private', String(isPrivate));
      xhr.send(formData);
    });
  },

  deleteFile(fileId: string): Promise<WorkspaceState> {
    return requestJson<WorkspaceState>(`/api/files/${encodeURIComponent(fileId)}`, {
      method: 'DELETE',
    });
  },

  toggleFilePrivacy(fileId: string, isPrivate: boolean): Promise<WorkspaceState> {
    return requestJson<WorkspaceState>(`/api/privacy/files/${encodeURIComponent(fileId)}`, {
      method: 'PATCH',
      body: JSON.stringify({ is_private: isPrivate }),
    });
  },

  toggleRecordPrivacy(recordId: string, isPrivate: boolean): Promise<WorkspaceState> {
    return requestJson<WorkspaceState>(`/api/privacy/records/${encodeURIComponent(recordId)}`, {
      method: 'PATCH',
      body: JSON.stringify({ is_private: isPrivate }),
    });
  },

  runFullAnalysis(year: number, force = false): Promise<FullAnalysisBundle> {
    return requestJson<FullAnalysisBundle>(`/api/analysis/run?year=${year}&force=${force}`, {
      method: 'POST',
    });
  },

  sendChatMessage(payload: {
    question: string;
    year: number;
    history: Array<{ role: 'user' | 'assistant'; content: string }>;
    challenge_mode?: boolean;
    target_claim?: string;
  }): Promise<ChatResponse> {
    return requestJson<ChatResponse>('/api/chat', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  generateFuturePlan(year: number, force = false): Promise<FuturePlanResult> {
    return requestJson<FuturePlanResult>(`/api/planning/generate?year=${year}&force=${force}`, {
      method: 'POST',
    });
  },

  togglePlanProgress(
    year: number,
    itemType: 'goal' | 'milestone' | 'habit' | 'stop_doing',
    itemId: string,
    completed: boolean
  ): Promise<FuturePlanResult> {
    return requestJson<FuturePlanResult>(`/api/planning/progress?year=${year}`, {
      method: 'PATCH',
      body: JSON.stringify({ item_type: itemType, item_id: itemId, completed }),
    });
  },

  generateReport(year: number, force = false): Promise<ShareableReportResult> {
    return requestJson<ShareableReportResult>(`/api/report/generate?year=${year}&force=${force}`, {
      method: 'POST',
    });
  },
};
