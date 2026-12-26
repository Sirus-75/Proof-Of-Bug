export type Language = string;

export type DepthLevel = 'Foundational' | 'Intermediate' | 'Advanced';

export type SessionStage = 'mastery_check' | 'questioning' | 'code_choice' | 'approved' | 'clean';

export type FaultStatus = 'pending' | 'active' | 'code_choice' | 'mastered';

export type FaultSeverity = 'high' | 'medium' | 'low';

export type HintTier = 'concept' | 'line' | 'clue';

export type StorageDriver = 'json' | 'supabase';

export type MessageKind =
  | 'normal'
  | 'question'
  | 'evidence'
  | 'hint'
  | 'escalation'
  | 'code_choice'
  | 'choice_wrong'
  | 'fault_mastered'
  | 'approved'
  | 'system';

export type ReviewerAction =
  | 'ask_question'
  | 'probe_deeper'
  | 'challenge_misconception'
  | 'run_tool'
  | 'grant_hint'
  | 'advance_code_choice'
  | 'reopen_questioning'
  | 'master_fault'
  | 'approve_merge';

export interface FaultConcept {
  key: string;
  label: string;
  description: string;
  proven: boolean;
  evidence?: string;
}

export interface FaultMisconception {
  id: string;
  label: string;
  explanation: string;
  resolved: boolean;
}

export interface CodeChallengeOption {
  id: string;
  label: string;
  code: string;
}

export interface PublicCodeChallenge {
  prompt: string;
  options: CodeChallengeOption[];
  attempts: number;
  lastWrongOptionId?: string | null;
}

export type CodeChallenge = PublicCodeChallenge;

export type QuizStageLabel =
  | 'Recall'
  | 'Understanding'
  | 'Application'
  | 'Prediction'
  | 'Diagnosis'
  | 'Reasoning'
  | 'Verification';

export interface QuizOptionPublic {
  id: string;
  label: string;
}

export interface QuizQuestionPublic {
  id: string;
  kind: 'mcq' | 'reasoning';
  stageLabel: QuizStageLabel;
  questionNumber: number;
  prompt: string;
  options?: QuizOptionPublic[];
  canSkip?: boolean;
}

export interface QuizHistoryEntry {
  questionId: string;
  kind: 'mcq' | 'reasoning';
  stageLabel: QuizStageLabel;
  prompt: string;
  correct: boolean;
  skipped?: boolean;
  explanation?: string;
}

export interface QuizFeedback {
  questionId: string;
  correct: boolean;
  selectedOptionId?: string;
  correctOptionId?: string;
  explanation: string;
  misconception?: string | null;
  skipped?: boolean;
  movedToReasoning?: boolean;
  movedToCodeChoice?: boolean;
}

export interface FaultItem {
  id: string;
  title: string;
  topic: string;
  lineStart: number;
  lineEnd: number;
  snippet: string;
  severity: FaultSeverity;
  summary: string;
  concepts: FaultConcept[];
  status: FaultStatus;
  questionCount: number;
  escalationLevel: DepthLevel;
  misconceptions: FaultMisconception[];
  codeChallenge: PublicCodeChallenge;
  currentQuestion?: QuizQuestionPublic | null;
  quizHistory?: QuizHistoryEntry[];
  quizCorrectCount?: number;
  quizWrongCount?: number;
  mcqAllCorrect?: boolean;
  lastQuizFeedback?: QuizFeedback | null;
  masteredAt?: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'reviewer' | 'system';
  content: string;
  kind: MessageKind;
  timestamp: string;
  faultId?: string;
  stage: SessionStage;
  hintTier?: HintTier;
  toolRequestId?: string;
}

export interface ToolRequest {
  id: string;
  tool: 'run_trace';
  language: Language;
  code: string;
  reason: string;
  label: string;
  createdAt: string;
}

export interface ToolResult {
  toolRequestId: string;
  tool: 'run_trace';
  stdout: string;
  stderr?: string;
  traceLines?: string[];
  error?: string;
  durationMs?: number;
  executedAt: string;
}

export interface TraceEntry {
  id: string;
  timestamp: string;
  faultId: string | null;
  faultTitle: string | null;
  observation: string;
  detectedMisconception: string | null;
  action: ReviewerAction;
  toolUsed: string | null;
  objective: string;
  conceptsUnlocked: string[];
  patienceDelta: number;
  depthLevel: DepthLevel;
}

export type TraceStep = TraceEntry;

export interface KnowledgeReceipt {
  id: string;
  sessionId: string;
  title: string;
  filename?: string;
  language: Language;
  approvedAt: string;
  verdict: 'MERGE_APPROVED';
  tagline: string;
  faultsMastered: Array<{
    id: string;
    title: string;
    topic: string;
    severity: FaultSeverity;
    lineStart: number;
    lineEnd: number;
    questionCount: number;
    codeChoiceAttempts: number;
    escalationLevel: DepthLevel;
    misconceptionsResolved: number;
  }>;
  totalQuestions: number;
  totalCodeChoicesVerified: number;
  highestDepthReached: DepthLevel;
  masteryScore: number;
  patienceRemaining: number;
  hintsUsed: HintTier[];
  dataClearedOnServer: boolean;
}

export interface SessionState {
  id: string;
  title: string;
  filename?: string;
  language: Language;
  originalCode: string;
  stage: SessionStage;
  faults: FaultItem[];
  currentFaultIndex: number;
  topicMastery: Record<string, number>;
  depthLevel: DepthLevel;
  patience: number;
  masteryScore: number;
  hintsUsed: HintTier[];
  nextHintTier: HintTier | null;
  activeToolRequest: ToolRequest | null;
  messages: ChatMessage[];
  traceHistory: TraceEntry[];
  receipt: KnowledgeReceipt | null;
  cleanSummary?: string;
  storageDriver: StorageDriver;
  dataClearedOnServer: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CodeChoiceFeedback {
  correct: boolean;
  selectedOptionId: string;
  faultId: string;
  message: string;
  allMastered: boolean;
}

export interface CodeChoiceResponse {
  session: SessionState;
  feedback: CodeChoiceFeedback;
}

export interface HintResponse {
  session: SessionState;
  hint: {
    tier: HintTier;
    cost: number;
    content: string;
    masteryScore: number;
  };
}

export interface HealthResponse {
  ok: true;
  model: string;
  storageDriver: StorageDriver;
  aiReady: boolean;
}

export type HealthStatus = HealthResponse;

export interface AnalyzeCodeRequest {
  code: string;
  language?: Language;
  title?: string;
  filename?: string;
}

export interface MessageRequest {
  message?: string;
  toolResult?: ToolResult;
}

export interface CodeChoiceRequest {
  selectedOptionId: string;
  reasoning?: string;
}

export interface TestCase {
  id: string;
  name: string;
  description: string;
  code: string;
}

export interface TestResult {
  id: string;
  name: string;
  passed: boolean;
  expected: string;
  actual: string;
  error?: string;
}
