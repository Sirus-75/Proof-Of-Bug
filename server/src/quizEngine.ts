import crypto from 'node:crypto';
import { GoogleGenAI } from '@google/genai';
import { z } from 'zod';
import {
  FaultItem,
  InternalFaultSecrets,
  Language,
  QuizHistoryEntry,
  QuizQuestionPublic,
  QuizStageLabel,
} from './types.js';

const GEMINI_MODEL = 'gemini-3.8-flash';

const MCQ_STAGE_ORDER: QuizStageLabel[] = [
  'Recall',
  'Understanding',
  'Application',
  'Prediction',
  'Diagnosis',
  'Verification',
];

let cachedClient: GoogleGenAI | null = null;
function getClient(): GoogleGenAI {
  if (!cachedClient) {
    cachedClient = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY!.trim() });
  }
  return cachedClient;
}

function isAiReady(): boolean {
  return Boolean(process.env.GEMINI_API_KEY?.trim());
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`Quiz AI timed out after ${ms}ms`)), ms);
    promise.then(
      (v) => {
        clearTimeout(timer);
        resolve(v);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      }
    );
  });
}

function extractJson(raw: string): string {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced?.[1]) return fenced[1].trim();
  const start = trimmed.indexOf('{');
  const end = trimmed.lastIndexOf('}');
  if (start !== -1 && end > start) return trimmed.slice(start, end + 1);
  return trimmed;
}

const GeneratedMcqSchema = z.object({
  prompt: z.string().min(6),
  options: z
    .array(
      z.object({
        id: z.string().min(1),
        label: z.string().min(1),
      })
    )
    .length(4),
  correctOptionId: z.string().min(1),
  explanation: z.string().min(4),
  wrongExplanations: z.record(z.string(), z.string()).optional(),
});

const GeneratedReasoningSchema = z.object({
  prompt: z.string().min(8),
  explanation: z.string().min(4),
  reasoningKeywords: z.array(z.string()).min(2).max(12),
});

interface GeneratedQuizBundle {
  question: QuizQuestionPublic;
  secret: NonNullable<InternalFaultSecrets['activeQuizAnswer']>;
}

/**
 * Dynamic adaptive target for MCQ questions before advancing to the written Reasoning challenge.
 * There is NO rigid fixed count:
 * - High self-rating + all right -> as few as 4 crisp questions.
 * - Low self-rating -> starts around 6 questions.
 * - Every wrong answer dynamically adds +1 reinforcing question (scales up to 15+ if needed).
 */
export function shouldAdvanceToReasoning(fault: FaultItem, masteryLevel: number): boolean {
  const correct = fault.quizCorrectCount ?? 0;
  const wrong = fault.quizWrongCount ?? 0;
  const baseRequired = masteryLevel >= 4 ? 4 : masteryLevel >= 3 ? 5 : 6;
  const requiredCorrect = Math.min(18, baseRequired + wrong);
  return correct >= requiredCorrect;
}

function nextMcqStage(fault: FaultItem): QuizStageLabel {
  const correct = fault.quizCorrectCount ?? 0;
  return MCQ_STAGE_ORDER[Math.min(correct, MCQ_STAGE_ORDER.length - 1)] ?? 'Verification';
}

function buildFallbackMcqBank(fault: FaultItem, code: string, language: Language) {
  const lower = `${fault.title} ${fault.topic} ${fault.snippet}`.toLowerCase();
  const lines = code.split('\n');
  const faultLineText = (lines[fault.lineStart - 1] ?? fault.snippet.split('\n')[0] ?? '').trim();

  // Java / C / JS off-by-one array bounds bank
  if (lower.includes('off-by-one') || lower.includes('<= ') || lower.includes('.length') || lower.includes('bounds')) {
    const arrMatch = code.match(/\{([^}]+)\}/);
    const arrCount = arrMatch ? arrMatch[1].split(',').filter((x) => x.trim().length > 0).length : 3;
    const maxIdx = Math.max(0, arrCount - 1);
    return [
      {
        stageLabel: 'Recall' as QuizStageLabel,
        prompt: `How many elements are stored in the array/collection examined on line ${fault.lineStart}?`,
        options: [
          { id: 'a', label: String(Math.max(1, arrCount - 1)) },
          { id: 'b', label: String(arrCount) },
          { id: 'c', label: String(arrCount + 1) },
          { id: 'd', label: 'It grows dynamically without a fixed size' },
        ],
        correctOptionId: 'b',
        explanation: `Count each comma-separated element in the initializer — there are ${arrCount} elements.`,
      },
      {
        stageLabel: 'Understanding' as QuizStageLabel,
        prompt: `Using zero-based indexing on a collection of size ${arrCount}, what are the valid indices?`,
        options: [
          { id: 'a', label: `1 to ${arrCount}` },
          { id: 'b', label: `0 to ${maxIdx}` },
          { id: 'c', label: `0 to ${arrCount}` },
          { id: 'd', label: `1 to ${maxIdx}` },
        ],
        correctOptionId: 'b',
        explanation: `Zero-based indexing starts at 0 and ends at length - 1 (${maxIdx}).`,
      },
      {
        stageLabel: 'Application' as QuizStageLabel,
        prompt: `Which index does the loop reach on its final iteration with the current condition \`${faultLineText}\`?`,
        options: [
          { id: 'a', label: String(maxIdx) },
          { id: 'b', label: String(arrCount) },
          { id: 'c', label: String(arrCount + 1) },
          { id: 'd', label: '0' },
        ],
        correctOptionId: 'b',
        explanation: `Because the condition uses \`<=\`, it allows the index to equal the full length (${arrCount}).`,
      },
      {
        stageLabel: 'Prediction' as QuizStageLabel,
        prompt: `What happens at runtime when the code tries to access index ${arrCount}?`,
        options: [
          { id: 'a', label: 'The loop exits quietly without an error' },
          { id: 'b', label: 'It prints null or 0 automatically' },
          { id: 'c', label: 'It throws an out-of-bounds runtime error / exception' },
          { id: 'd', label: 'It wraps back around to index 0' },
        ],
        correctOptionId: 'c',
        explanation: `Index ${arrCount} sits outside valid bounds (0..${maxIdx}), so ${language.toUpperCase()} raises an out-of-bounds failure.`,
      },
      {
        stageLabel: 'Diagnosis' as QuizStageLabel,
        prompt: `Which part of line ${fault.lineStart} directly causes the invalid access?`,
        options: [
          { id: 'a', label: 'Starting the counter at 0' },
          { id: 'b', label: 'Using `<=` instead of strict `<` against the length' },
          { id: 'c', label: 'Incrementing the counter by 1 each pass' },
          { id: 'd', label: 'Printing inside the loop body' },
        ],
        correctOptionId: 'b',
        explanation: `Inclusive \`<=\` lets the final iteration overshoot length - 1 by exactly one slot.`,
      },
      {
        stageLabel: 'Verification' as QuizStageLabel,
        prompt: `Which loop invariant prevents this bug for any array size, including an empty array?`,
        options: [
          { id: 'a', label: 'i <= length + 1' },
          { id: 'b', label: 'i < length (strict upper bound)' },
          { id: 'c', label: 'Start i at 1 with i <= length' },
          { id: 'd', label: 'Ignore exceptions inside the loop' },
        ],
        correctOptionId: 'b',
        explanation: `Strict \`i < length\` executes zero times when empty and stops cleanly at length - 1 otherwise.`,
      },
    ];
  }

  // Python list mutation while iterating
  if (lower.includes('mutat') && (lower.includes('iter') || lower.includes('remove'))) {
    return [
      {
        stageLabel: 'Recall' as QuizStageLabel,
        prompt: `When iterating with \`for x in items\`, does Python copy \`items\` first?`,
        options: [
          { id: 'a', label: 'Yes, it always iterates over a hidden snapshot' },
          { id: 'b', label: 'No, it iterates directly over the live list by index' },
          { id: 'c', label: 'Only when the list has more than 10 elements' },
          { id: 'd', label: 'Only inside a function' },
        ],
        correctOptionId: 'b',
        explanation: `Python's list iterator tracks an integer position over the live underlying list.`,
      },
      {
        stageLabel: 'Understanding' as QuizStageLabel,
        prompt: `When an element at index 0 is removed, what happens to the element originally at index 1?`,
        options: [
          { id: 'a', label: 'It stays at index 1 forever' },
          { id: 'b', label: 'It shifts left into index 0' },
          { id: 'c', label: 'It becomes None' },
          { id: 'd', label: 'It is duplicated' },
        ],
        correctOptionId: 'b',
        explanation: `Removing index 0 compacts the list, shifting subsequent items one slot to the left.`,
      },
      {
        stageLabel: 'Prediction' as QuizStageLabel,
        prompt: `After removing index 0, the iterator advances to index 1. Which original item gets skipped?`,
        options: [
          { id: 'a', label: 'The item originally at index 0' },
          { id: 'b', label: 'The item originally at index 1 (now at index 0)' },
          { id: 'c', label: 'The last item only' },
          { id: 'd', label: 'No item is skipped' },
        ],
        correctOptionId: 'b',
        explanation: `Because the shifted item moved into index 0 while the cursor stepped forward to 1, it is never checked.`,
      },
      {
        stageLabel: 'Diagnosis' as QuizStageLabel,
        prompt: `Why do two matching items next to each other trigger the bug most visibly?`,
        options: [
          { id: 'a', label: 'Python ignores duplicate values in loops' },
          { id: 'b', label: 'Removing the first pulls the second into the already-visited slot' },
          { id: 'c', label: 'The loop terminates immediately after one remove()' },
          { id: 'd', label: 'Memory is freed before printing' },
        ],
        correctOptionId: 'b',
        explanation: `Adjacent matches expose the exact cursor-vs-shift desynchronization.`,
      },
      {
        stageLabel: 'Verification' as QuizStageLabel,
        prompt: `Which approach keeps every item safely evaluated?`,
        options: [
          { id: 'a', label: 'Build a new filtered list (list comprehension) or iterate over a copy' },
          { id: 'b', label: 'Call remove() twice inside the loop' },
          { id: 'c', label: 'Add a try/except around remove()' },
          { id: 'd', label: 'Sort the list before removing' },
        ],
        correctOptionId: 'a',
        explanation: `Separating reading from mutation (new list or iterating a copy) eliminates skipped elements.`,
      },
    ];
  }

  // Generic progressive bank for any fault/language
  return [
    {
      stageLabel: 'Recall' as QuizStageLabel,
      prompt: `Which region of your ${language.toUpperCase()} code is flagged for **${fault.title}**?`,
      options: [
        { id: 'a', label: `Lines ${fault.lineStart}–${fault.lineEnd}` },
        { id: 'b', label: 'Import / package declaration only' },
        { id: 'c', label: 'Comments at the end of the file' },
        { id: 'd', label: 'No executable line is involved' },
      ],
      correctOptionId: 'a',
      explanation: `The issue originates around lines ${fault.lineStart}–${fault.lineEnd}.`,
    },
    {
      stageLabel: 'Understanding' as QuizStageLabel,
      prompt: `Which core concept best explains the risk in **${fault.topic}**?`,
      options: [
        { id: 'a', label: fault.concepts[0]?.description ?? fault.summary },
        { id: 'b', label: 'Syntax formatting / indentation style only' },
        { id: 'c', label: 'Variable naming length' },
        { id: 'd', label: 'File encoding mismatch' },
      ],
      correctOptionId: 'a',
      explanation: fault.summary,
    },
    {
      stageLabel: 'Prediction' as QuizStageLabel,
      prompt: `If this code receives a boundary or unexpected input, what is the most likely outcome?`,
      options: [
        { id: 'a', label: 'Runtime error, silent corruption, or incorrect result' },
        { id: 'b', label: 'The compiler automatically rewrites the logic safely' },
        { id: 'c', label: 'Execution speeds up with no side effect' },
        { id: 'd', label: 'Nothing can ever go wrong at runtime' },
      ],
      correctOptionId: 'a',
      explanation: `Unchecked assumptions in **${fault.topic}** surface as wrong results or failures on edge inputs.`,
    },
    {
      stageLabel: 'Diagnosis' as QuizStageLabel,
      prompt: `Why is simply ignoring or catching the symptom NOT a real fix?`,
      options: [
        { id: 'a', label: 'The underlying invariant violation remains and corrupts callers' },
        { id: 'b', label: 'Catch blocks make files too long' },
        { id: 'c', label: 'It prevents syntax highlighting' },
        { id: 'd', label: 'Languages forbid error handling' },
      ],
      correctOptionId: 'a',
      explanation: `Real fixes eliminate the faulty condition itself instead of hiding its symptom.`,
    },
    {
      stageLabel: 'Verification' as QuizStageLabel,
      prompt: `Which principle best prevents **${fault.topic}** from recurring?`,
      options: [
        { id: 'a', label: fault.concepts[fault.concepts.length - 1]?.description ?? 'Enforce the exact invariant explicitly on the faulty lines' },
        { id: 'b', label: 'Rely only on happy-path manual tests' },
        { id: 'c', label: 'Remove edge-case checks for shorter code' },
        { id: 'd', label: 'Duplicate the same logic in another function' },
      ],
      correctOptionId: 'a',
      explanation: `Fixing the root invariant guarantees predictable behavior across edge inputs.`,
    },
  ];
}

export async function generateNextQuizQuestion(
  code: string,
  language: Language,
  fault: FaultItem,
  masteryLevel: number,
  extraHintContext?: string
): Promise<GeneratedQuizBundle> {
  const history = fault.quizHistory ?? [];
  const nextNumber = history.length + 1;
  const moveToReasoning = shouldAdvanceToReasoning(fault, masteryLevel) && !extraHintContext;

  if (moveToReasoning) {
    const canSkip = Boolean(fault.mcqAllCorrect !== false && (fault.quizWrongCount ?? 0) === 0);
    const defaultReasoning: GeneratedQuizBundle = {
      question: {
        id: `q_${crypto.randomUUID().slice(0, 8)}`,
        kind: 'reasoning',
        stageLabel: 'Reasoning',
        questionNumber: nextNumber,
        prompt: `In your own words, why does **${fault.title}** (lines ${fault.lineStart}–${fault.lineEnd}) fail at runtime, and how does the safe pattern prevent it?`,
        canSkip,
      },
      secret: {
        questionId: '',
        kind: 'reasoning',
        stageLabel: 'Reasoning',
        explanation: fault.summary,
        reasoningKeywords: fault.concepts
          .flatMap((c) => `${c.label} ${c.description}`.toLowerCase().split(/[^a-z0-9_]+/))
          .filter((w) => w.length >= 4)
          .slice(0, 12),
      },
    };
    defaultReasoning.secret.questionId = defaultReasoning.question.id;

    if (isAiReady()) {
      try {
        const client = getClient();
        const res = await withTimeout(
          client.models.generateContent({
            model: GEMINI_MODEL,
            contents: [
              {
                role: 'user',
                parts: [
                  {
                    text: `Create ONE short written reasoning question for this ${language} fault.
Match difficulty to user rating ${masteryLevel}/5 (${fault.escalationLevel}). Do NOT reveal the fix code.
Fault: ${fault.title} (${fault.summary}) | Lines ${fault.lineStart}-${fault.lineEnd}
${fault.snippet}
JSON only: { "prompt": string, "explanation": string, "reasoningKeywords": string[] }`,
                  },
                ],
              },
            ],
            config: {
              temperature: 0.25,
              maxOutputTokens: 260,
              responseMimeType: 'application/json',
            },
          }),
          6_000
        );
        const parsed = GeneratedReasoningSchema.parse(JSON.parse(extractJson(res.text ?? '')));
        const id = `q_${crypto.randomUUID().slice(0, 8)}`;
        return {
          question: {
            id,
            kind: 'reasoning',
            stageLabel: 'Reasoning',
            questionNumber: nextNumber,
            prompt: parsed.prompt,
            canSkip,
          },
          secret: {
            questionId: id,
            kind: 'reasoning',
            stageLabel: 'Reasoning',
            explanation: parsed.explanation,
            reasoningKeywords: parsed.reasoningKeywords.map((w) => w.toLowerCase()),
          },
        };
      } catch {
        return defaultReasoning;
      }
    }

    return defaultReasoning;
  }

  // MCQ generation stage
  const stageLabel = extraHintContext ? 'Diagnosis' : nextMcqStage(fault);
  const bank = buildFallbackMcqBank(fault, code, language);
  const pickIdx = (fault.quizCorrectCount ?? 0) % bank.length;
  const fallbackItem = bank[pickIdx];

  if (isAiReady()) {
    try {
      const client = getClient();
      const pastPrompts = history
        .slice(-4)
        .map((h) => `- [${h.stageLabel}] ${h.prompt} (${h.correct ? 'right' : 'wrong'})`)
        .join('\n');

      const depthDirective =
        masteryLevel >= 4
          ? 'User rated 4-5/5 (Advanced): skip trivial recall, test subtle edge cases, invariants, and runtime mechanics.'
          : masteryLevel >= 3
            ? 'User rated 3/5 (Intermediate): connect code behavior directly to runtime state and failure triggers.'
            : 'User rated 1-2/5 (Foundational): start gentle and concrete using exact values from the snippet before stepping deeper.';

      const res = await withTimeout(
        client.models.generateContent({
          model: GEMINI_MODEL,
          contents: [
            {
              role: 'user',
              parts: [
                {
                  text: `Generate ONE 4-option MCQ (a,b,c,d) for this ${language} fault. Never show the fix.
Stage: ${stageLabel} | Level: ${fault.escalationLevel} (${masteryLevel}/5)
${depthDirective}
Fault: ${fault.title} (Lines ${fault.lineStart}-${fault.lineEnd}) — ${fault.summary}
${extraHintContext ? `Address this gap: ${extraHintContext}` : ''}
Recent:
${pastPrompts || '(first question)'}
Snippet:
\`\`\`${language}
${code.slice(0, 1800)}
\`\`\`
JSON only: {"prompt":string,"options":[{"id":"a","label":string},{"id":"b","label":string},{"id":"c","label":string},{"id":"d","label":string}],"correctOptionId":"a"|"b"|"c"|"d","explanation":string}`,
                },
              ],
            },
          ],
          config: {
            temperature: 0.3,
            maxOutputTokens: 320,
            responseMimeType: 'application/json',
          },
        }),
        6_000
      );
      const parsed = GeneratedMcqSchema.parse(JSON.parse(extractJson(res.text ?? '')));
      const id = `q_${crypto.randomUUID().slice(0, 8)}`;
      return {
        question: {
          id,
          kind: 'mcq',
          stageLabel,
          questionNumber: nextNumber,
          prompt: parsed.prompt,
          options: parsed.options,
        },
        secret: {
          questionId: id,
          kind: 'mcq',
          stageLabel,
          correctOptionId: parsed.correctOptionId,
          explanation: parsed.explanation,
          wrongExplanations: parsed.wrongExplanations,
        },
      };
    } catch {
      // Fall through cleanly to rich local MCQ bank
    }
  }

  const id = `q_${crypto.randomUUID().slice(0, 8)}`;
  return {
    question: {
      id,
      kind: 'mcq',
      stageLabel: extraHintContext ? 'Diagnosis' : fallbackItem.stageLabel,
      questionNumber: nextNumber,
      prompt: fallbackItem.prompt,
      options: fallbackItem.options,
    },
    secret: {
      questionId: id,
      kind: 'mcq',
      stageLabel: extraHintContext ? 'Diagnosis' : fallbackItem.stageLabel,
      correctOptionId: fallbackItem.correctOptionId,
      explanation: fallbackItem.explanation,
    },
  };
}

export function formatHistoryEntry(
  question: QuizQuestionPublic,
  correct: boolean,
  explanation: string,
  skipped?: boolean
): QuizHistoryEntry {
  return {
    questionId: question.id,
    kind: question.kind,
    stageLabel: question.stageLabel,
    prompt: question.prompt,
    correct,
    skipped,
    explanation,
  };
}
