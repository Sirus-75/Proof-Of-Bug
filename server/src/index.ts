import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express, { Request, Response, NextFunction } from 'express';
import cors from 'cors';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { dbStore } from './store.js';
import {
  GEMINI_MODEL,
  analyzeCodeForFaults,
  depthFromMastery,
  evaluateTurn,
  evaluateWrongCodeChoice,
  isAiReady,
} from './orchestrator.js';
import { formatHistoryEntry, generateNextQuizQuestion } from './quizEngine.js';
import {
  ChatMessage,
  CodeChoiceFeedback,
  DepthLevel,
  FaultItem,
  HealthResponse,
  HintTier,
  KnowledgeReceipt,
  MessageKind,
  QuizFeedback,
  SessionState,
  StoredSessionRecord,
  TraceEntry,
} from './types.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT ?? 3001);
const HINT_ORDER: HintTier[] = ['concept', 'line', 'clue'];
const HINT_COSTS: Record<HintTier, number> = {
  concept: 10,
  line: 15,
  clue: 20,
};

const app = express();
// Trust proxy headers (Vercel / Render / Railway) so rate limiting uses the real visitor IP
app.set('trust proxy', 1);

const analyzeLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 12,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: {
    error: 'Too many code analysis requests from this IP. Please wait a few minutes and try again.',
  },
});

const messageLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 60,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: {
    error: 'Too many review messages from this IP. Please slow down and try again shortly.',
  },
});

// CORS configured via CLIENT_ORIGIN (supports comma-separated origins)
const allowedOrigins = (process.env.CLIENT_ORIGIN ?? '')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

app.use(
  cors({
    origin:
      allowedOrigins.length > 0
        ? allowedOrigins
        : ['http://localhost:5173', 'http://localhost:4173', 'http://127.0.0.1:5173'],
    credentials: true,
  })
);
app.use(express.json({ limit: '1mb' }));
// Support navigator.sendBeacon text/plain payloads on cleanup
app.use(express.text({ type: 'text/plain', limit: '64kb' }));

let dbInitPromise: Promise<void> | null = null;
function ensureDbInit(): Promise<void> {
  if (!dbInitPromise) {
    dbInitPromise = dbStore.init();
  }
  return dbInitPromise;
}

// Lazily initialize storage before handling API routes (serverless safe)
app.use('/api', (_req: Request, _res: Response, next: NextFunction) => {
  ensureDbInit().then(() => next()).catch(next);
});

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function depthRank(level: DepthLevel): number {
  if (level === 'Advanced') return 3;
  if (level === 'Intermediate') return 2;
  return 1;
}

function nextHintForFault(used: HintTier[]): HintTier | null {
  return HINT_ORDER.find((t) => !used.includes(t)) ?? null;
}

function makeMessage(
  role: ChatMessage['role'],
  content: string,
  kind: MessageKind,
  stage: SessionState['stage'],
  extra?: Partial<Pick<ChatMessage, 'faultId' | 'hintTier' | 'toolRequestId'>>
): ChatMessage {
  return {
    id: crypto.randomUUID(),
    role,
    content,
    kind,
    timestamp: new Date().toISOString(),
    stage,
    ...extra,
  };
}

function makeTrace(params: Omit<TraceEntry, 'id' | 'timestamp'>): TraceEntry {
  return {
    id: crypto.randomUUID(),
    timestamp: new Date().toISOString(),
    ...params,
  };
}

function buildReceipt(state: SessionState): KnowledgeReceipt {
  const highestDepth = state.faults.reduce<DepthLevel>(
    (acc, f) => (depthRank(f.escalationLevel) > depthRank(acc) ? f.escalationLevel : acc),
    state.depthLevel
  );
  const totalQuestions = state.faults.reduce((sum, f) => sum + f.questionCount, 0);
  const totalCodeChoicesVerified = state.faults.filter((f) => f.status === 'mastered').length;

  return {
    id: `rcpt_${crypto.randomUUID().slice(0, 8)}`,
    sessionId: state.id,
    title: state.title,
    filename: state.filename,
    language: state.language,
    approvedAt: new Date().toISOString(),
    verdict: 'MERGE_APPROVED',
    tagline: 'No merge without proof of understanding.',
    faultsMastered: state.faults.map((f) => ({
      id: f.id,
      title: f.title,
      topic: f.topic,
      severity: f.severity,
      lineStart: f.lineStart,
      lineEnd: f.lineEnd,
      questionCount: f.questionCount,
      codeChoiceAttempts: f.codeChallenge.attempts,
      escalationLevel: f.escalationLevel,
      misconceptionsResolved: f.misconceptions.length,
    })),
    totalQuestions,
    totalCodeChoicesVerified,
    highestDepthReached: highestDepth,
    masteryScore: state.masteryScore,
    patienceRemaining: state.patience,
    hintsUsed: [...state.hintsUsed],
    dataClearedOnServer: true,
  };
}

function currentFaultOf(state: SessionState): FaultItem | null {
  return state.faults[state.currentFaultIndex] ?? null;
}

function asyncHandler(
  fn: (req: Request, res: Response, next: NextFunction) => Promise<void>
) {
  return (req: Request, res: Response, next: NextFunction) => {
    fn(req, res, next).catch(next);
  };
}

// Schemas
const AnalyzeSchema = z.object({
  code: z.string().min(1).max(40000),
  language: z.string().min(1).max(60).optional(),
  title: z.string().min(1).max(160).optional(),
  filename: z.string().min(1).max(160).optional(),
});

const MasterySchema = z.object({
  topicMastery: z.record(z.string(), z.number().min(1).max(5)),
});

const ToolResultSchema = z.object({
  toolRequestId: z.string().min(1),
  tool: z.enum(['run_trace']),
  stdout: z.string(),
  stderr: z.string().optional(),
  traceLines: z.array(z.string()).optional(),
  error: z.string().optional(),
  durationMs: z.number().optional(),
  executedAt: z.string().optional(),
});

const MessageSchema = z
  .object({
    message: z.string().max(4000).optional(),
    toolResult: ToolResultSchema.optional(),
  })
  .refine((d) => Boolean((d.message && d.message.trim().length > 0) || d.toolResult), {
    message: 'Provide a non-empty message or a toolResult.',
  });

const CodeChoiceSchema = z.object({
  selectedOptionId: z.string().min(1),
  reasoning: z.string().max(2000).optional(),
});

const QuizAnswerSchema = z.object({
  selectedOptionId: z.string().min(1).optional(),
  reasoningText: z.string().max(2000).optional(),
  skip: z.boolean().optional(),
});

// 1. Health endpoint
app.get('/api/health', (_req: Request, res: Response) => {
  const payload: HealthResponse = {
    ok: true,
    model: GEMINI_MODEL,
    storageDriver: dbStore.driver,
    aiReady: isAiReady(),
  };
  res.json(payload);
});

// 2. Analyze code and detect ALL faults
app.post(
  '/api/sessions/analyze',
  analyzeLimiter,
  asyncHandler(async (req: Request, res: Response) => {
    const parsed = AnalyzeSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid code submission', details: parsed.error.flatten() });
      return;
    }

    const { code, language: languageHint, title, filename } = parsed.data;
    const analysis = await analyzeCodeForFaults(code, languageHint, filename);
    const language = analysis.language;
    const now = new Date().toISOString();
    const sessionId = `sess_${crypto.randomUUID().slice(0, 12)}`;

    const faults = analysis.bundles.map((b) => b.fault);
    const secrets: StoredSessionRecord['secrets'] = {};
    const faultHintsUsed: StoredSessionRecord['faultHintsUsed'] = {};
    for (const bundle of analysis.bundles) {
      secrets[bundle.fault.id] = bundle.secret;
      faultHintsUsed[bundle.fault.id] = [];
    }

    const isClean = faults.length === 0;
    const state: SessionState = {
      id: sessionId,
      title: title?.trim() || analysis.title,
      filename: filename?.trim(),
      language,
      originalCode: code,
      stage: isClean ? 'clean' : 'mastery_check',
      faults,
      currentFaultIndex: 0,
      topicMastery: {},
      depthLevel: 'Foundational',
      patience: 100,
      masteryScore: 100,
      hintsUsed: [],
      nextHintTier: isClean ? null : 'concept',
      activeToolRequest: null,
      messages: [],
      traceHistory: [
        makeTrace({
          faultId: null,
          faultTitle: null,
          observation: isClean
            ? `Scanned ${code.split('\n').length} lines (${language}); no genuine faults detected.`
            : `Scanned ${code.split('\n').length} lines (${language}); detected ${faults.length} fault(s).`,
          detectedMisconception: null,
          action: isClean ? 'approve_merge' : 'ask_question',
          toolUsed: 'static_analyzer',
          objective: isClean
            ? 'Report clean code result with zero server retention.'
            : 'Collect self-rated mastery only for detected fault topics.',
          conceptsUnlocked: [],
          patienceDelta: 0,
          depthLevel: 'Foundational',
        }),
      ],
      receipt: null,
      cleanSummary: analysis.cleanSummary,
      storageDriver: dbStore.driver,
      dataClearedOnServer: isClean,
      createdAt: now,
      updatedAt: now,
    };

    if (!isClean) {
      const record: StoredSessionRecord = { state, secrets, faultHintsUsed };
      await dbStore.saveSession(record);
    }
    res.status(isClean ? 200 : 201).json({ session: state });
  })
);

// 3. Submit mastery ratings for faulty topics & begin Fault 0
app.post(
  '/api/sessions/:id/mastery',
  asyncHandler(async (req: Request, res: Response) => {
    const id = String(req.params.id);
    const record = await dbStore.getSession(id);
    if (!record) {
      res.status(404).json({ error: 'Session not found or already cleared.' });
      return;
    }

    const parsed = MasterySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid mastery payload', details: parsed.error.flatten() });
      return;
    }

    const { state } = record;
    const validTopics = new Set(state.faults.map((f) => f.topic));
    const filtered: Record<string, number> = {};
    for (const [topic, score] of Object.entries(parsed.data.topicMastery)) {
      if (validTopics.has(topic)) {
        filtered[topic] = clamp(Math.round(score), 1, 5);
      }
    }

    state.topicMastery = filtered;
    const avgMastery =
      Object.values(filtered).length > 0
        ? Object.values(filtered).reduce((a, b) => a + b, 0) / Object.values(filtered).length
        : 2;
    state.depthLevel = depthFromMastery(avgMastery);

    // Activate Fault 0
    state.currentFaultIndex = 0;
    const firstFault = state.faults[0];
    if (firstFault) {
      const faultScore = filtered[firstFault.topic] ?? avgMastery;
      firstFault.status = 'active';
      firstFault.escalationLevel = depthFromMastery(faultScore);
      firstFault.questionCount = 1;
      firstFault.quizCorrectCount = 0;
      firstFault.quizWrongCount = 0;
      firstFault.mcqAllCorrect = true;
      firstFault.quizHistory = [];
      firstFault.lastQuizFeedback = null;
      state.stage = 'questioning';
      state.nextHintTier = nextHintForFault(record.faultHintsUsed[firstFault.id] ?? []);

      const qBundle = await generateNextQuizQuestion(
        state.originalCode,
        state.language,
        firstFault,
        faultScore
      );
      firstFault.currentQuestion = qBundle.question;
      record.secrets[firstFault.id].activeQuizAnswer = qBundle.secret;

      state.messages.push(
        makeMessage('reviewer', qBundle.question.prompt, 'question', 'questioning', {
          faultId: firstFault.id,
        })
      );
      state.traceHistory.push(
        makeTrace({
          faultId: firstFault.id,
          faultTitle: firstFault.title,
          observation: `Mastery calibrated (${firstFault.topic}: ${faultScore}/5 -> ${firstFault.escalationLevel}).`,
          detectedMisconception: null,
          action: 'ask_question',
          toolUsed: null,
          objective: `Begin adaptive indirect inquiry for fault 1 of ${state.faults.length}.`,
          conceptsUnlocked: [],
          patienceDelta: 0,
          depthLevel: firstFault.escalationLevel,
        })
      );
    }

    await dbStore.saveSession(record);
    res.json({ session: state });
  })
);

// 4. Adaptive questioning turn (no fixed question count)
app.post(
  '/api/sessions/:id/message',
  messageLimiter,
  asyncHandler(async (req: Request, res: Response) => {
    const id = String(req.params.id);
    const record = await dbStore.getSession(id);
    if (!record) {
      res.status(404).json({ error: 'Session not found or already cleared.' });
      return;
    }

    const parsed = MessageSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid message payload', details: parsed.error.flatten() });
      return;
    }

    const { state } = record;
    const fault = currentFaultOf(state);
    if (!fault) {
      res.status(409).json({ error: 'No active fault remaining for this session.' });
      return;
    }

    const secret = record.secrets[fault.id];
    if (!secret) {
      res.status(500).json({ error: 'Missing internal metadata for active fault.' });
      return;
    }

    const userText = parsed.data.message?.trim();
    const toolResult = parsed.data.toolResult
      ? {
          ...parsed.data.toolResult,
          executedAt: parsed.data.toolResult.executedAt ?? new Date().toISOString(),
        }
      : undefined;

    if (userText) {
      state.messages.push(
        makeMessage('user', userText, 'normal', state.stage, { faultId: fault.id })
      );
    }
    if (toolResult) {
      state.activeToolRequest = null;
      const summary = toolResult.error
        ? `Trace error: ${toolResult.error}`
        : toolResult.stdout.trim() || '(no stdout captured)';
      state.messages.push(
        makeMessage('system', `Execution evidence:\n${summary}`, 'evidence', state.stage, {
          faultId: fault.id,
          toolRequestId: toolResult.toolRequestId,
        })
      );
    }

    const decision = await evaluateTurn(state, fault, secret, userText, toolResult);

    // Apply unlocked concepts
    for (const key of decision.conceptsUnlocked) {
      const c = fault.concepts.find((item) => item.key === key);
      if (c && !c.proven) {
        c.proven = true;
        c.evidence = userText?.slice(0, 180) ?? 'Verified via runtime trace';
      }
    }

    if (decision.detectedMisconception) {
      const existing = fault.misconceptions.find((m) => m.label === decision.detectedMisconception);
      if (!existing) {
        fault.misconceptions.push({
          id: crypto.randomUUID().slice(0, 8),
          label: decision.detectedMisconception,
          explanation: decision.observation,
          resolved: false,
        });
      }
    }

    fault.escalationLevel = decision.nextDepth;
    if (depthRank(fault.escalationLevel) > depthRank(state.depthLevel)) {
      state.depthLevel = fault.escalationLevel;
    }
    state.patience = clamp(state.patience + Math.round(decision.patienceDelta), 0, 100);

    if (decision.readyForCodeChoice) {
      fault.status = 'code_choice';
      state.stage = 'code_choice';
      state.activeToolRequest = null;
      for (const m of fault.misconceptions) m.resolved = true;
    } else {
      fault.status = 'active';
      fault.questionCount += 1;
      state.stage = 'questioning';
      state.activeToolRequest = decision.toolRequest;
    }

    state.messages.push(
      makeMessage('reviewer', decision.reply, decision.messageKind, state.stage, {
        faultId: fault.id,
        toolRequestId: decision.toolRequest?.id,
      })
    );

    state.traceHistory.push(
      makeTrace({
        faultId: fault.id,
        faultTitle: fault.title,
        observation: decision.observation,
        detectedMisconception: decision.detectedMisconception,
        action: decision.action,
        toolUsed: toolResult ? 'run_trace (completed)' : decision.toolRequest ? 'run_trace (requested)' : null,
        objective: decision.objective,
        conceptsUnlocked: decision.conceptsUnlocked,
        patienceDelta: Math.round(decision.patienceDelta),
        depthLevel: fault.escalationLevel,
      })
    );

    await dbStore.saveSession(record);
    res.json({ session: state });
  })
);

// 4b. Adaptive Quiz & Reasoning Answer Endpoint (dynamic count, MCQ -> Reasoning -> Code Choice)
app.post(
  '/api/sessions/:id/quiz-answer',
  messageLimiter,
  asyncHandler(async (req: Request, res: Response) => {
    const id = String(req.params.id);
    const record = await dbStore.getSession(id);
    if (!record) {
      res.status(404).json({ error: 'Session not found or already cleared.' });
      return;
    }

    const parsed = QuizAnswerSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid quiz answer payload', details: parsed.error.flatten() });
      return;
    }

    const { state } = record;
    const fault = currentFaultOf(state);
    if (!fault || !fault.currentQuestion) {
      res.status(409).json({ error: 'No active quiz question for this session.' });
      return;
    }

    const secret = record.secrets[fault.id];
    const activeSecret = secret?.activeQuizAnswer;
    const q = fault.currentQuestion;
    if (!secret || !activeSecret || activeSecret.questionId !== q.id) {
      res.status(409).json({ error: 'Quiz state is out of sync. Please refresh.' });
      return;
    }

    const faultMastery = state.topicMastery[fault.topic] ?? 2;
    fault.quizHistory = fault.quizHistory ?? [];

    if (q.kind === 'reasoning') {
      const wantsSkip = Boolean(parsed.data.skip);
      if (wantsSkip && !q.canSkip) {
        res.status(403).json({ error: 'Skip is only available when all prior MCQ questions were answered correctly.' });
        return;
      }

      const text = parsed.data.reasoningText?.trim() ?? '';
      if (!wantsSkip && text.split(/\s+/).filter(Boolean).length < 4) {
        const feedback: QuizFeedback = {
          questionId: q.id,
          correct: false,
          explanation: 'Write one short sentence explaining in your own words what breaks and why.',
          misconception: 'Answer too brief',
        };
        fault.lastQuizFeedback = feedback;
        await dbStore.saveSession(record);
        res.json({ session: state, feedback });
        return;
      }

      // Mark all concepts proven and transition to Code Choice!
      for (const c of fault.concepts) {
        c.proven = true;
        c.evidence = wantsSkip ? 'Skipped (all prior MCQs answered correctly)' : text.slice(0, 180);
      }
      for (const m of fault.misconceptions) m.resolved = true;

      fault.quizHistory.push(
        formatHistoryEntry(
          q,
          true,
          wantsSkip ? 'Skipped after answering every MCQ accurately.' : activeSecret.explanation,
          wantsSkip
        )
      );
      fault.currentQuestion = null;
      secret.activeQuizAnswer = undefined;
      fault.status = 'code_choice';
      state.stage = 'code_choice';

      const feedback: QuizFeedback = {
        questionId: q.id,
        correct: true,
        skipped: wantsSkip,
        explanation: wantsSkip
          ? 'All prior quiz checks passed — moving straight to the faulty-area fix choice.'
          : activeSecret.explanation,
        movedToCodeChoice: true,
      };
      fault.lastQuizFeedback = feedback;
      state.traceHistory.push(
        makeTrace({
          faultId: fault.id,
          faultTitle: fault.title,
          observation: wantsSkip ? 'User skipped optional reasoning (100% MCQ accuracy).' : 'User submitted written reasoning.',
          detectedMisconception: null,
          action: 'advance_code_choice',
          toolUsed: 'quiz_engine',
          objective: 'Unlock faulty-area code choice verification.',
          conceptsUnlocked: fault.concepts.map((c) => c.key),
          patienceDelta: 4,
          depthLevel: fault.escalationLevel,
        })
      );
      state.patience = clamp(state.patience + 4, 0, 100);

      await dbStore.saveSession(record);
      res.json({ session: state, feedback });
      return;
    }

    // MCQ answer check
    const selectedId = parsed.data.selectedOptionId;
    if (!selectedId) {
      res.status(400).json({ error: 'Please select an option before submitting.' });
      return;
    }

    const isCorrect = selectedId === activeSecret.correctOptionId;
    if (isCorrect) {
      fault.quizCorrectCount = (fault.quizCorrectCount ?? 0) + 1;
      const conceptIdx = Math.min(
        fault.concepts.length - 1,
        Math.floor((fault.quizCorrectCount - 1) / 2)
      );
      if (fault.concepts[conceptIdx] && !fault.concepts[conceptIdx].proven) {
        fault.concepts[conceptIdx].proven = true;
        fault.concepts[conceptIdx].evidence = `Verified via ${q.stageLabel} check`;
      }
      if (fault.quizCorrectCount >= 3 && fault.escalationLevel === 'Foundational') {
        fault.escalationLevel = 'Intermediate';
      } else if (fault.quizCorrectCount >= 5 && fault.escalationLevel === 'Intermediate') {
        fault.escalationLevel = 'Advanced';
      }
      state.patience = clamp(state.patience + 2, 0, 100);
    } else {
      fault.mcqAllCorrect = false;
      fault.quizWrongCount = (fault.quizWrongCount ?? 0) + 1;
      state.patience = clamp(state.patience - 4, 0, 100);
      const label = `${q.stageLabel} gap`;
      if (!fault.misconceptions.some((m) => m.label === label)) {
        fault.misconceptions.push({
          id: crypto.randomUUID().slice(0, 8),
          label,
          explanation: activeSecret.wrongExplanations?.[selectedId] ?? activeSecret.explanation,
          resolved: false,
        });
      }
    }

    const explanation = isCorrect
      ? activeSecret.explanation
      : activeSecret.wrongExplanations?.[selectedId] ?? activeSecret.explanation;

    fault.quizHistory.push(formatHistoryEntry(q, isCorrect, explanation));

    // Generate next adaptive question (MCQ or Reasoning when ready!)
    const nextBundle = await generateNextQuizQuestion(
      state.originalCode,
      state.language,
      fault,
      faultMastery,
      isCorrect ? undefined : `Re-check this concept after a wrong answer: ${explanation}`
    );
    fault.currentQuestion = nextBundle.question;
    fault.questionCount += 1;
    secret.activeQuizAnswer = nextBundle.secret;

    const feedback: QuizFeedback = {
      questionId: q.id,
      correct: isCorrect,
      selectedOptionId: selectedId,
      correctOptionId: isCorrect ? activeSecret.correctOptionId : undefined,
      explanation,
      misconception: isCorrect ? null : `${q.stageLabel} gap`,
      movedToReasoning: nextBundle.question.kind === 'reasoning',
    };
    fault.lastQuizFeedback = feedback;

    state.traceHistory.push(
      makeTrace({
        faultId: fault.id,
        faultTitle: fault.title,
        observation: isCorrect
          ? `Answered ${q.stageLabel} MCQ correctly (${fault.quizCorrectCount} right).`
          : `Missed ${q.stageLabel} MCQ (${fault.quizWrongCount} wrong) — adding reinforcing question.`,
        detectedMisconception: isCorrect ? null : `${q.stageLabel} gap`,
        action: isCorrect ? 'probe_deeper' : 'challenge_misconception',
        toolUsed: 'quiz_engine',
        objective:
          nextBundle.question.kind === 'reasoning'
            ? 'Advance to short written reasoning challenge.'
            : `Ask follow-up ${nextBundle.question.stageLabel} MCQ.`,
        conceptsUnlocked: isCorrect ? [] : [],
        patienceDelta: isCorrect ? 2 : -4,
        depthLevel: fault.escalationLevel,
      })
    );

    await dbStore.saveSession(record);
    res.json({ session: state, feedback });
  })
);

// 5. Code choice verification for current fault
app.post(
  '/api/sessions/:id/code-choice',
  asyncHandler(async (req: Request, res: Response) => {
    const id = String(req.params.id);
    const record = await dbStore.getSession(id);
    if (!record) {
      res.status(404).json({ error: 'Session not found or already cleared.' });
      return;
    }

    const parsed = CodeChoiceSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid code choice payload', details: parsed.error.flatten() });
      return;
    }

    const { state } = record;
    const fault = currentFaultOf(state);
    if (!fault || fault.status !== 'code_choice') {
      res.status(409).json({ error: 'Current fault is not ready for code choice yet.' });
      return;
    }

    const secret = record.secrets[fault.id];
    const { selectedOptionId, reasoning } = parsed.data;
    fault.codeChallenge.attempts += 1;

    if (selectedOptionId !== secret.correctOptionId) {
      // Wrong choice: reopen indirect questioning without revealing the answer
      fault.codeChallenge.lastWrongOptionId = selectedOptionId;
      fault.status = 'active';
      fault.questionCount += 1;
      // Re-open the final concept so the user re-proves it before retrying code choice
      const lastConcept = fault.concepts[fault.concepts.length - 1];
      if (lastConcept) {
        lastConcept.proven = false;
      }
      state.stage = 'questioning';
      state.patience = clamp(state.patience - 5, 0, 100);

      const followUp = await evaluateWrongCodeChoice(fault, secret, selectedOptionId, reasoning);
      // Generate a targeted reinforcing MCQ for the chosen wrong snippet
      fault.mcqAllCorrect = false;
      fault.quizWrongCount = (fault.quizWrongCount ?? 0) + 1;
      const followBundle = await generateNextQuizQuestion(
        state.originalCode,
        state.language,
        fault,
        state.topicMastery[fault.topic] ?? 2,
        followUp
      );
      fault.currentQuestion = followBundle.question;
      secret.activeQuizAnswer = followBundle.secret;

      state.messages.push(
        makeMessage('reviewer', followUp, 'choice_wrong', 'questioning', { faultId: fault.id })
      );
      state.traceHistory.push(
        makeTrace({
          faultId: fault.id,
          faultTitle: fault.title,
          observation: `Developer selected wrong fix option "${selectedOptionId}".`,
          detectedMisconception: 'Selected plausible but flawed fix snippet',
          action: 'reopen_questioning',
          toolUsed: 'code_choice',
          objective: 'Return to indirect Socratic questioning without revealing answer.',
          conceptsUnlocked: [],
          patienceDelta: -5,
          depthLevel: fault.escalationLevel,
        })
      );

      await dbStore.saveSession(record);

      const feedback: CodeChoiceFeedback = {
        correct: false,
        selectedOptionId,
        faultId: fault.id,
        message: followUp,
        allMastered: false,
      };
      res.json({ session: state, feedback });
      return;
    }

    // Correct choice! Mark fault mastered.
    fault.status = 'mastered';
    fault.codeChallenge.lastWrongOptionId = null;
    fault.masteredAt = new Date().toISOString();
    for (const m of fault.misconceptions) m.resolved = true;

    const nextIndex = state.faults.findIndex((f) => f.status !== 'mastered');
    if (nextIndex === -1) {
      // All faults mastered -> build receipt, mark cleared, delete stored record!
      state.stage = 'approved';
      state.activeToolRequest = null;
      state.nextHintTier = null;
      state.dataClearedOnServer = true;

      state.messages.push(
        makeMessage(
          'reviewer',
          `Verified! You mastered **${fault.title}** — all ${state.faults.length} fault(s) in this review are now proven. Merge Approved.`,
          'approved',
          'approved',
          { faultId: fault.id }
        )
      );
      state.traceHistory.push(
        makeTrace({
          faultId: fault.id,
          faultTitle: fault.title,
          observation: `Final fault mastered (${state.faults.length}/${state.faults.length}).`,
          detectedMisconception: null,
          action: 'approve_merge',
          toolUsed: 'code_choice',
          objective: 'Issue Knowledge Receipt and purge ephemeral session data.',
          conceptsUnlocked: [],
          patienceDelta: 5,
          depthLevel: fault.escalationLevel,
        })
      );
      state.patience = clamp(state.patience + 5, 0, 100);
      state.receipt = buildReceipt(state);

      // Build response snapshot BEFORE deleting session from store
      const responseSnapshot = structuredClone(state);
      await dbStore.deleteSession(state.id);

      const feedback: CodeChoiceFeedback = {
        correct: true,
        selectedOptionId,
        faultId: fault.id,
        message: secret.rationale,
        allMastered: true,
      };
      res.json({ session: responseSnapshot, feedback });
      return;
    }

    // Advance cleanly to the next fault
    state.currentFaultIndex = nextIndex;
    const nextFault = state.faults[nextIndex];
    const nextScore = state.topicMastery[nextFault.topic] ?? 2;
    nextFault.status = 'active';
    nextFault.escalationLevel = depthFromMastery(nextScore);
    nextFault.questionCount = 1;
    nextFault.quizCorrectCount = 0;
    nextFault.quizWrongCount = 0;
    nextFault.mcqAllCorrect = true;
    nextFault.quizHistory = [];
    nextFault.lastQuizFeedback = null;
    state.stage = 'questioning';
    state.nextHintTier = nextHintForFault(record.faultHintsUsed[nextFault.id] ?? []);
    state.patience = clamp(state.patience + 3, 0, 100);

    const nextQBundle = await generateNextQuizQuestion(
      state.originalCode,
      state.language,
      nextFault,
      nextScore
    );
    nextFault.currentQuestion = nextQBundle.question;
    record.secrets[nextFault.id].activeQuizAnswer = nextQBundle.secret;

    state.messages.push(
      makeMessage(
        'reviewer',
        `Verified! ${fault.title} is mastered. Moving to fault ${nextIndex + 1} of ${state.faults.length}.`,
        'fault_mastered',
        'questioning',
        { faultId: nextFault.id }
      )
    );
    state.traceHistory.push(
      makeTrace({
        faultId: fault.id,
        faultTitle: fault.title,
        observation: `Correct fix selected for "${fault.title}". Advancing to "${nextFault.title}".`,
        detectedMisconception: null,
        action: 'master_fault',
        toolUsed: 'code_choice',
        objective: `Advance to fault ${nextIndex + 1} of ${state.faults.length}.`,
        conceptsUnlocked: [],
        patienceDelta: 3,
        depthLevel: nextFault.escalationLevel,
      })
    );

    await dbStore.saveSession(record);

    const feedback: CodeChoiceFeedback = {
      correct: true,
      selectedOptionId,
      faultId: fault.id,
      message: secret.rationale,
      allMastered: false,
    };
    res.json({ session: state, feedback });
  })
);

// 6. Tiered hint for current fault (Concept -> Line -> Clue)
app.post(
  '/api/sessions/:id/hint',
  asyncHandler(async (req: Request, res: Response) => {
    const id = String(req.params.id);
    const record = await dbStore.getSession(id);
    if (!record) {
      res.status(404).json({ error: 'Session not found or already cleared.' });
      return;
    }

    const { state } = record;
    const fault = currentFaultOf(state);
    if (!fault) {
      res.status(409).json({ error: 'No active fault to hint on.' });
      return;
    }

    const used = record.faultHintsUsed[fault.id] ?? [];
    const tier = nextHintForFault(used);
    if (!tier) {
      res.status(409).json({ error: 'All hint tiers have been used for this fault.' });
      return;
    }

    const cost = HINT_COSTS[tier];
    const content = record.secrets[fault.id]?.hints[tier] ?? 'Trace the highlighted lines carefully.';
    used.push(tier);
    record.faultHintsUsed[fault.id] = used;
    state.hintsUsed.push(tier);
    state.nextHintTier = nextHintForFault(used);
    state.masteryScore = clamp(state.masteryScore - cost, 0, 100);

    const label = tier === 'concept' ? 'Concept Hint' : tier === 'line' ? 'Line Pointer' : 'Concrete Clue';
    state.messages.push(
      makeMessage('reviewer', `${label} (-${cost} mastery): ${content}`, 'hint', state.stage, {
        faultId: fault.id,
        hintTier: tier,
      })
    );
    state.traceHistory.push(
      makeTrace({
        faultId: fault.id,
        faultTitle: fault.title,
        observation: `Hint tier "${tier}" requested.`,
        detectedMisconception: null,
        action: 'grant_hint',
        toolUsed: `hint:${tier}`,
        objective: `Provide progressive ${tier} scaffolding (-${cost} mastery).`,
        conceptsUnlocked: [],
        patienceDelta: 0,
        depthLevel: fault.escalationLevel,
      })
    );

    await dbStore.saveSession(record);
    res.json({
      session: state,
      hint: { tier, cost, content, masteryScore: state.masteryScore },
    });
  })
);

// 7. Immediate cleanup (DELETE and sendBeacon-compatible POST /cleanup)
app.delete(
  '/api/sessions/:id',
  asyncHandler(async (req: Request, res: Response) => {
    const id = String(req.params.id);
    await dbStore.deleteSession(id);
    res.json({ deleted: true });
  })
);

app.post(
  '/api/sessions/:id/cleanup',
  asyncHandler(async (req: Request, res: Response) => {
    const id = String(req.params.id);
    await dbStore.deleteSession(id);
    res.json({ deleted: true });
  })
);

// Serve built frontend static files when present (single-server deploy outside Vercel)
const clientDist = path.resolve(__dirname, '..', '..', 'client', 'dist');
if (!process.env.VERCEL && fs.existsSync(clientDist)) {
  app.use(express.static(clientDist));
  app.get(/^\/(?!api\/).*/, (_req: Request, res: Response) => {
    res.sendFile(path.join(clientDist, 'index.html'));
  });
}

// Global error handler
app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  console.error('[server] Error:', err);
  res.status(500).json({
    error: 'Internal server error',
    message: err instanceof Error ? err.message : 'Unexpected failure',
  });
});

async function start() {
  await ensureDbInit();
  app.listen(PORT, () => {
    console.log(
      `ProofOfBug listening on http://localhost:${PORT} [storage: ${dbStore.driver}, ai: ${isAiReady() ? GEMINI_MODEL : 'heuristic'}]`
    );
  });
}

if (!process.env.VERCEL) {
  start().catch((err) => {
    console.error('[server] Failed to start:', err);
    process.exit(1);
  });
}

export default app;
