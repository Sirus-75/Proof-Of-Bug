import type {
  AnalyzeCodeRequest,
  CodeChoiceRequest,
  CodeChoiceResponse,
  HealthResponse,
  HintResponse,
  MessageRequest,
  QuizFeedback,
  SessionState,
} from './types';

export class ApiError extends Error {
  public readonly status: number;
  public readonly details?: unknown;

  constructor(message: string, status: number, details?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.details = details;
  }
}

const RAW_BASE = (import.meta.env?.VITE_API_BASE_URL as string | undefined) ?? '';
const BASE_URL = RAW_BASE.replace(/\/+$/, '');

function apiUrl(path: string): string {
  return `${BASE_URL}/api${path}`;
}

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(apiUrl(path), {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
  });

  const text = await response.text();
  let payload: unknown = null;
  if (text) {
    try {
      payload = JSON.parse(text) as unknown;
    } catch {
      payload = { error: text };
    }
  }

  if (!response.ok) {
    const message =
      payload &&
      typeof payload === 'object' &&
      'error' in payload &&
      typeof (payload as { error: unknown }).error === 'string'
        ? (payload as { error: string }).error
        : `Request failed with status ${response.status}`;
    throw new ApiError(message, response.status, payload);
  }

  return payload as T;
}

function unwrapSession(payload: SessionState | { session: SessionState }): SessionState {
  if ('session' in payload && payload.session) {
    return payload.session;
  }
  return payload as SessionState;
}

export async function getHealth(): Promise<HealthResponse> {
  return requestJson<HealthResponse>('/health', { method: 'GET' });
}

export async function analyzeCode(payload: AnalyzeCodeRequest): Promise<SessionState> {
  const data = await requestJson<{ session: SessionState } | SessionState>('/sessions/analyze', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return unwrapSession(data);
}

export async function submitMastery(
  sessionId: string,
  topicMastery: Record<string, number>,
): Promise<SessionState> {
  const data = await requestJson<{ session: SessionState } | SessionState>(
    `/sessions/${encodeURIComponent(sessionId)}/mastery`,
    {
      method: 'POST',
      body: JSON.stringify({ topicMastery }),
    },
  );
  return unwrapSession(data);
}

export async function sendMessage(
  sessionId: string,
  payload: MessageRequest,
): Promise<SessionState> {
  const data = await requestJson<{ session: SessionState } | SessionState>(
    `/sessions/${encodeURIComponent(sessionId)}/message`,
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
  );
  return unwrapSession(data);
}

export interface QuizAnswerRequest {
  selectedOptionId?: string;
  reasoningText?: string;
  skip?: boolean;
}

export interface QuizAnswerResponse {
  session: SessionState;
  feedback: QuizFeedback;
}

export async function submitQuizAnswer(
  sessionId: string,
  payload: QuizAnswerRequest,
): Promise<QuizAnswerResponse> {
  return requestJson<QuizAnswerResponse>(
    `/sessions/${encodeURIComponent(sessionId)}/quiz-answer`,
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
  );
}

export async function submitCodeChoice(
  sessionId: string,
  payload: CodeChoiceRequest,
): Promise<CodeChoiceResponse> {
  return requestJson<CodeChoiceResponse>(
    `/sessions/${encodeURIComponent(sessionId)}/code-choice`,
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
  );
}

export async function requestHint(sessionId: string): Promise<HintResponse> {
  return requestJson<HintResponse>(`/sessions/${encodeURIComponent(sessionId)}/hint`, {
    method: 'POST',
    body: JSON.stringify({}),
  });
}

export async function cleanupSession(sessionId: string): Promise<{ deleted: boolean }> {
  return requestJson<{ deleted: boolean }>(`/sessions/${encodeURIComponent(sessionId)}`, {
    method: 'DELETE',
  });
}

export function cleanupSessionBeacon(sessionId: string): boolean {
  const url = apiUrl(`/sessions/${encodeURIComponent(sessionId)}/cleanup`);
  if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
    const blob = new Blob([JSON.stringify({ reason: 'page_leave' })], {
      type: 'text/plain;charset=UTF-8',
    });
    return navigator.sendBeacon(url, blob);
  }
  if (typeof fetch === 'function') {
    void fetch(url, {
      method: 'POST',
      keepalive: true,
      headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
      body: JSON.stringify({ reason: 'page_leave' }),
    }).catch(() => undefined);
    return true;
  }
  return false;
}
