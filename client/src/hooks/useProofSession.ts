import { useCallback, useEffect, useRef, useState } from 'react';
import {
  analyzeCode as apiAnalyzeCode,
  cleanupSession as apiCleanupSession,
  cleanupSessionBeacon,
  getHealth,
  requestHint as apiRequestHint,
  sendMessage as apiSendMessage,
  submitCodeChoice as apiSubmitCodeChoice,
  submitMastery as apiSubmitMastery,
  submitQuizAnswer as apiSubmitQuizAnswer,
  type QuizAnswerRequest,
} from '../lib/api';
import { runJsTrace } from '../lib/jsRunner';
import { runPythonTrace } from '../lib/pyodideRunner';
import { downloadKnowledgeReceipt } from '../lib/receipt';
import type {
  AnalyzeCodeRequest,
  CodeChoiceFeedback,
  CodeChoiceRequest,
  HealthResponse,
  HintResponse,
  Language,
  QuizFeedback,
  SessionState,
  ToolResult,
} from '../lib/types';

export interface ProofSessionState {
  health: HealthResponse | null;
  session: SessionState | null;
  loading: boolean;
  analyzing: boolean;
  sending: boolean;
  runningTool: boolean;
  error: string | null;
  traceDrawerOpen: boolean;
  lastCodeChoiceFeedback: CodeChoiceFeedback | null;
  lastQuizFeedback: QuizFeedback | null;
}

export interface ProofSessionActions {
  analyzeCode: (payload: AnalyzeCodeRequest) => Promise<SessionState | null>;
  submitMastery: (topicMastery: Record<string, number>) => Promise<SessionState | null>;
  sendMessage: (message: string) => Promise<SessionState | null>;
  submitQuizAnswer: (payload: QuizAnswerRequest) => Promise<QuizFeedback | null>;
  submitCodeChoice: (payload: CodeChoiceRequest) => Promise<CodeChoiceFeedback | null>;
  requestHint: () => Promise<HintResponse | null>;
  runTraceNow: (codeOverride?: string) => Promise<ToolResult | null>;
  endAndClearSession: () => Promise<void>;
  setTraceDrawerOpen: (open: boolean) => void;
  downloadReceipt: (format?: 'json' | 'md') => void;
  clearError: () => void;
}

export type UseProofSessionReturn = ProofSessionState & ProofSessionActions;

function toErrorMessage(err: unknown): string {
  if (err instanceof Error) {
    return err.message;
  }
  return String(err);
}

export function useProofSession(): UseProofSessionReturn {
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [session, setSession] = useState<SessionState | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [analyzing, setAnalyzing] = useState<boolean>(false);
  const [sending, setSending] = useState<boolean>(false);
  const [runningTool, setRunningTool] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [traceDrawerOpen, setTraceDrawerOpen] = useState<boolean>(false);
  const [lastCodeChoiceFeedback, setLastCodeChoiceFeedback] = useState<CodeChoiceFeedback | null>(null);
  const [lastQuizFeedback, setLastQuizFeedback] = useState<QuizFeedback | null>(null);

  const handledToolIdsRef = useRef<Set<string>>(new Set());
  const sessionRef = useRef<SessionState | null>(null);
  const mountedRef = useRef<boolean>(true);

  useEffect(() => {
    sessionRef.current = session;
  }, [session]);

  useEffect(() => {
    mountedRef.current = true;
    setLoading(true);
    void getHealth()
      .then((res) => {
        if (mountedRef.current) setHealth(res);
      })
      .catch(() => undefined)
      .finally(() => {
        if (mountedRef.current) setLoading(false);
      });

    return () => {
      mountedRef.current = false;
    };
  }, []);

  // Automatically clear active server session data when user leaves or closes the page.
  useEffect(() => {
    const handleLeave = () => {
      const active = sessionRef.current;
      if (active && !active.dataClearedOnServer) {
        cleanupSessionBeacon(active.id);
      }
    };

    window.addEventListener('pagehide', handleLeave);
    window.addEventListener('beforeunload', handleLeave);
    return () => {
      window.removeEventListener('pagehide', handleLeave);
      window.removeEventListener('beforeunload', handleLeave);
    };
  }, []);

  const executeTrace = useCallback(
    async (language: Language, code: string, toolRequestId: string): Promise<ToolResult> => {
      if (language === 'python') {
        return runPythonTrace(code, toolRequestId);
      }
      return runJsTrace(code, toolRequestId, language === 'typescript');
    },
    [],
  );

  // Automatically execute activeToolRequest returned by the backend and post toolResult back once.
  useEffect(() => {
    const activeRequest = session?.activeToolRequest;
    const sessionId = session?.id;
    if (!activeRequest || !sessionId) {
      return;
    }
    if (handledToolIdsRef.current.has(activeRequest.id)) {
      return;
    }

    handledToolIdsRef.current.add(activeRequest.id);
    let cancelled = false;

    const runAndReport = async () => {
      setRunningTool(true);
      setError(null);
      try {
        const toolResult = await executeTrace(
          activeRequest.language,
          activeRequest.code,
          activeRequest.id,
        );
        if (cancelled || !mountedRef.current) return;

        const updatedSession = await apiSendMessage(sessionId, { toolResult });
        if (cancelled || !mountedRef.current) return;
        setSession(updatedSession);
      } catch (err: unknown) {
        if (cancelled || !mountedRef.current) return;
        setError(`Trace execution failed: ${toErrorMessage(err)}`);
      } finally {
        if (mountedRef.current) {
          setRunningTool(false);
        }
      }
    };

    void runAndReport();

    return () => {
      cancelled = true;
    };
  }, [session?.id, session?.activeToolRequest, executeTrace]);

  const analyzeCode = useCallback(async (payload: AnalyzeCodeRequest): Promise<SessionState | null> => {
    setAnalyzing(true);
    setError(null);
    setLastCodeChoiceFeedback(null);
    handledToolIdsRef.current.clear();

    const previous = sessionRef.current;
    if (previous && !previous.dataClearedOnServer) {
      void apiCleanupSession(previous.id).catch(() => undefined);
    }

    try {
      const next = await apiAnalyzeCode(payload);
      if (!mountedRef.current) return null;
      setSession(next);
      return next;
    } catch (err: unknown) {
      if (!mountedRef.current) return null;
      setError(toErrorMessage(err));
      return null;
    } finally {
      if (mountedRef.current) {
        setAnalyzing(false);
      }
    }
  }, []);

  const submitMastery = useCallback(
    async (topicMastery: Record<string, number>): Promise<SessionState | null> => {
      if (!session) return null;
      setSending(true);
      setError(null);
      try {
        const next = await apiSubmitMastery(session.id, topicMastery);
        if (!mountedRef.current) return null;
        setSession(next);
        return next;
      } catch (err: unknown) {
        if (!mountedRef.current) return null;
        setError(toErrorMessage(err));
        return null;
      } finally {
        if (mountedRef.current) {
          setSending(false);
        }
      }
    },
    [session],
  );

  const sendMessage = useCallback(
    async (message: string): Promise<SessionState | null> => {
      if (!session) return null;
      const trimmed = message.trim();
      if (!trimmed) return null;
      setSending(true);
      setError(null);
      setLastCodeChoiceFeedback(null);
      try {
        const next = await apiSendMessage(session.id, { message: trimmed });
        if (!mountedRef.current) return null;
        setSession(next);
        return next;
      } catch (err: unknown) {
        if (!mountedRef.current) return null;
        setError(toErrorMessage(err));
        return null;
      } finally {
        if (mountedRef.current) {
          setSending(false);
        }
      }
    },
    [session],
  );

  const submitQuizAnswer = useCallback(
    async (payload: QuizAnswerRequest): Promise<QuizFeedback | null> => {
      if (!session) return null;
      setSending(true);
      setError(null);
      try {
        const response = await apiSubmitQuizAnswer(session.id, payload);
        if (!mountedRef.current) return null;
        setSession(response.session);
        setLastQuizFeedback(response.feedback);
        return response.feedback;
      } catch (err: unknown) {
        if (!mountedRef.current) return null;
        setError(toErrorMessage(err));
        return null;
      } finally {
        if (mountedRef.current) {
          setSending(false);
        }
      }
    },
    [session],
  );

  const submitCodeChoice = useCallback(
    async (payload: CodeChoiceRequest): Promise<CodeChoiceFeedback | null> => {
      if (!session) return null;
      setSending(true);
      setError(null);
      try {
        const response = await apiSubmitCodeChoice(session.id, payload);
        if (!mountedRef.current) return null;
        setSession(response.session);
        setLastCodeChoiceFeedback(response.feedback);
        return response.feedback;
      } catch (err: unknown) {
        if (!mountedRef.current) return null;
        setError(toErrorMessage(err));
        return null;
      } finally {
        if (mountedRef.current) {
          setSending(false);
        }
      }
    },
    [session],
  );

  const requestHint = useCallback(async (): Promise<HintResponse | null> => {
    if (!session) return null;
    setSending(true);
    setError(null);
    try {
      const response = await apiRequestHint(session.id);
      if (!mountedRef.current) return null;
      setSession(response.session);
      return response;
    } catch (err: unknown) {
      if (!mountedRef.current) return null;
      setError(toErrorMessage(err));
      return null;
    } finally {
      if (mountedRef.current) {
        setSending(false);
      }
    }
  }, [session]);

  const runTraceNow = useCallback(
    async (codeOverride?: string): Promise<ToolResult | null> => {
      if (!session) return null;
      setRunningTool(true);
      setError(null);
      try {
        const currentFault = session.faults[session.currentFaultIndex];
        const codeToRun = codeOverride ?? currentFault?.snippet ?? session.originalCode;
        return await executeTrace(session.language, codeToRun, `manual-${Date.now()}`);
      } catch (err: unknown) {
        if (!mountedRef.current) return null;
        setError(toErrorMessage(err));
        return null;
      } finally {
        if (mountedRef.current) {
          setRunningTool(false);
        }
      }
    },
    [session, executeTrace],
  );

  const endAndClearSession = useCallback(async (): Promise<void> => {
    const active = sessionRef.current;
    handledToolIdsRef.current.clear();
    setSession(null);
    setError(null);
    setLastCodeChoiceFeedback(null);
    setTraceDrawerOpen(false);
    if (active && !active.dataClearedOnServer) {
      await apiCleanupSession(active.id).catch(() => undefined);
    }
  }, []);

  const downloadReceipt = useCallback(
    (format: 'json' | 'md' = 'md') => {
      if (!session?.receipt) return;
      downloadKnowledgeReceipt(session.receipt, format);
    },
    [session?.receipt],
  );

  const clearError = useCallback(() => {
    setError(null);
  }, []);

  return {
    health,
    session,
    loading,
    analyzing,
    sending,
    runningTool,
    error,
    traceDrawerOpen,
    lastCodeChoiceFeedback,
    lastQuizFeedback,
    analyzeCode,
    submitMastery,
    sendMessage,
    submitQuizAnswer,
    submitCodeChoice,
    requestHint,
    runTraceNow,
    endAndClearSession,
    setTraceDrawerOpen,
    downloadReceipt,
    clearError,
  };
}
