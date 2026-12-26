import crypto from 'node:crypto';
import { GoogleGenAI } from '@google/genai';
import { z } from 'zod';
import {
  DepthLevel,
  FaultConcept,
  FaultItem,
  FaultSeverity,
  InternalFaultSecrets,
  Language,
  MessageKind,
  ReviewerAction,
  SessionState,
  ToolRequest,
  ToolResult,
} from './types.js';

export const GEMINI_MODEL = 'gemini-3.8-flash';

export function isAiReady(): boolean {
  const key = process.env.GEMINI_API_KEY?.trim();
  return Boolean(key && key.length > 0);
}

function getGenAIClient(): GoogleGenAI | null {
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!key) return null;
  return new GoogleGenAI({ apiKey: key });
}

function extractJsonText(raw: string): string {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced && fenced[1]) return fenced[1].trim();
  const start = trimmed.indexOf('{');
  const end = trimmed.lastIndexOf('}');
  if (start !== -1 && end > start) {
    return trimmed.slice(start, end + 1);
  }
  return trimmed;
}

function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`${label} timed out after ${ms}ms`)), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      }
    );
  });
}

async function callGeminiJson(systemPrompt: string, userPrompt: string): Promise<unknown> {
  const client = getGenAIClient();
  if (!client) throw new Error('GEMINI_API_KEY not configured');

  let textOutput = '';

  // Primary: models.generateContent (fast single request with strict 12s timeout)
  try {
    const res = await withTimeout(
      client.models.generateContent({
        model: GEMINI_MODEL,
        contents: [
          {
            role: 'user',
            parts: [{ text: `${systemPrompt}\n\n${userPrompt}` }],
          },
        ],
        config: {
          temperature: 0.25,
          responseMimeType: 'application/json',
        },
      }),
      12_000,
      'generateContent'
    );
    textOutput = res.text ?? '';
  } catch (err) {
    console.warn(
      '[orchestrator] generateContent failed:',
      err instanceof Error ? err.message : err
    );
  }

  // Fallback: interactions.create if generateContent returned nothing
  if (!textOutput.trim()) {
    const maybeInteractions = (
      client as unknown as {
        interactions?: {
          create?: (args: Record<string, unknown>) => Promise<Record<string, unknown>>;
        };
      }
    ).interactions;

    if (maybeInteractions && typeof maybeInteractions.create === 'function') {
      const response = await withTimeout(
        maybeInteractions.create({
          model: GEMINI_MODEL,
          system_instruction: systemPrompt,
          input: userPrompt,
          generation_config: {
            temperature: 0.25,
            response_mime_type: 'application/json',
          },
        }),
        8_000,
        'interactions.create'
      );
      textOutput =
        (typeof response.output_text === 'string' && response.output_text) ||
        (Array.isArray(response.outputs)
          ? response.outputs
              .map((o) =>
                o &&
                typeof o === 'object' &&
                'text' in o &&
                typeof (o as { text: unknown }).text === 'string'
                  ? (o as { text: string }).text
                  : ''
              )
              .join('')
          : '');
    }
  }

  if (!textOutput.trim()) {
    throw new Error('Empty response from Gemini');
  }

  return JSON.parse(extractJsonText(textOutput));
}

export function sliceSnippet(code: string, lineStart: number, lineEnd: number): string {
  const lines = code.split('\n');
  const start = Math.max(1, Math.min(lineStart, lines.length));
  const end = Math.max(start, Math.min(lineEnd, lines.length));
  return lines.slice(start - 1, end).join('\n');
}

export function depthFromMastery(score: number): DepthLevel {
  if (score >= 4) return 'Advanced';
  if (score >= 2.5) return 'Intermediate';
  return 'Foundational';
}

export function escalateDepth(current: DepthLevel): DepthLevel {
  if (current === 'Foundational') return 'Intermediate';
  return 'Advanced';
}

export interface DetectedFaultBundle {
  fault: FaultItem;
  secret: InternalFaultSecrets;
}

const AnalyzedFaultSchema = z.object({
  title: z.string().min(1),
  topic: z.string().min(1),
  lineStart: z.number().int().min(1),
  lineEnd: z.number().int().min(1),
  severity: z.enum(['high', 'medium', 'low']).default('medium'),
  summary: z.string().min(1),
  concepts: z
    .array(
      z.object({
        key: z.string().min(1),
        label: z.string().min(1),
        description: z.string().min(1),
      })
    )
    .min(2)
    .max(3),
  codeChallenge: z.object({
    prompt: z.string().min(1),
    options: z
      .array(
        z.object({
          id: z.string().min(1),
          label: z.string().min(1),
          code: z.string().min(1),
        })
      )
      .min(3)
      .max(4),
    correctOptionId: z.string().min(1),
    rationale: z.string().min(1),
  }),
  hints: z.object({
    concept: z.string().min(1),
    line: z.string().min(1),
    clue: z.string().min(1),
  }),
});

const AnalyzeResponseSchema = z.object({
  title: z.string().min(1).optional(),
  language: z.string().min(1).max(60).optional(),
  faults: z.array(AnalyzedFaultSchema).min(1).max(6),
});

const EXT_LANG_MAP: Record<string, string> = {
  py: 'python',
  js: 'javascript',
  mjs: 'javascript',
  cjs: 'javascript',
  jsx: 'javascript',
  ts: 'typescript',
  tsx: 'typescript',
  java: 'java',
  c: 'c',
  h: 'c',
  cpp: 'cpp',
  cc: 'cpp',
  cxx: 'cpp',
  hpp: 'cpp',
  cs: 'csharp',
  go: 'go',
  rs: 'rust',
  rb: 'ruby',
  php: 'php',
  swift: 'swift',
  kt: 'kotlin',
  kts: 'kotlin',
  sql: 'sql',
  sh: 'bash',
  bash: 'bash',
  zsh: 'bash',
  html: 'html',
  htm: 'html',
  css: 'css',
  scss: 'css',
  dart: 'dart',
  scala: 'scala',
  r: 'r',
  lua: 'lua',
};

export function detectLanguage(code: string, filename?: string): Language {
  if (filename) {
    const ext = filename.toLowerCase().split('.').pop();
    if (ext && EXT_LANG_MAP[ext]) return EXT_LANG_MAP[ext];
  }
  const s = code.trim();
  if (/^\s*#include\s*<[^>]+>/m.test(s) || /\bstd::\w+/.test(s)) {
    return /\b(cout|cin|vector|string|class\s+\w+|namespace|nullptr)\b/.test(s) ? 'cpp' : 'c';
  }
  if (/\bpublic\s+(static\s+)?(class|void|int|String)\b/.test(s) || /\bSystem\.out\.print/.test(s)) return 'java';
  if (/\bfunc\s+\w+\s*\(/.test(s) && /\bpackage\s+\w+/.test(s)) return 'go';
  if (/\b(fn\s+\w+|let\s+mut\s+|println!|impl\s+\w+)\b/.test(s)) return 'rust';
  if (/^\s*<\?php/m.test(s)) return 'php';
  if (/\busing\s+System\b/.test(s) || /\bConsole\.WriteLine\b/.test(s)) return 'csharp';
  if (/\b(SELECT|INSERT|UPDATE|DELETE|CREATE\s+TABLE)\b/i.test(s) && /\b(FROM|WHERE|INTO|SET|VALUES)\b/i.test(s)) return 'sql';
  if (/^\s*#!.*\b(bash|sh|zsh)\b/.test(s)) return 'bash';
  if (/\bfun\s+\w+\s*\(/.test(s) && /\b(val|var)\s+\w+/.test(s)) return 'kotlin';
  if (/\bimport\s+Foundation\b/.test(s) || /\bguard\s+let\b/.test(s)) return 'swift';
  if (/\bdef\s+\w+\s*\(.*\)\s*:/m.test(s) || /\b(elif\s+|print\s*\(|from\s+\w+\s+import\s+)/.test(s)) return 'python';
  if (/\b(end|puts\s+|attr_accessor|def\s+\w+\s*\n)\b/.test(s) && !/[{};]/.test(s)) return 'ruby';
  if (/^\s*<!doctype\s+html/i.test(s) || /<(html|head|body|div|span|section)\b/i.test(s)) return 'html';
  if (/:\s*(string|number|boolean|any|unknown|void|never)\b/.test(s) || /\binterface\s+\w+\s*\{/.test(s)) return 'typescript';
  if (/\b(const|let|var|function|console\.log|export\s+(default\s+)?)\b/.test(s) || /=>/.test(s)) return 'javascript';
  return 'plaintext';
}

function severityRank(s: FaultSeverity): number {
  if (s === 'high') return 0;
  if (s === 'medium') return 1;
  return 2;
}

function makeFaultBundle(params: {
  code: string;
  title: string;
  topic: string;
  lineStart: number;
  lineEnd: number;
  severity: FaultSeverity;
  summary: string;
  concepts: Array<{ key: string; label: string; description: string; keywords: string[] }>;
  prompt: string;
  options: Array<{ id: string; label: string; code: string }>;
  correctOptionId: string;
  rationale: string;
  hints: { concept: string; line: string; clue: string };
  misconceptionRules?: Array<{ tokens: string[]; label: string; explanation: string }>;
  wrongOptionHints?: Record<string, string>;
}): DetectedFaultBundle {
  const id = `fault_${crypto.randomUUID().slice(0, 8)}`;
  const lines = params.code.split('\n');
  const clampedStart = Math.max(1, Math.min(params.lineStart, lines.length));
  const clampedEnd = Math.max(clampedStart, Math.min(params.lineEnd, lines.length));

  const conceptKeywords: Record<string, string[]> = {};
  const publicConcepts: FaultConcept[] = params.concepts.map((c) => {
    conceptKeywords[c.key] = c.keywords;
    return {
      key: c.key,
      label: c.label,
      description: c.description,
      proven: false,
    };
  });

  const fault: FaultItem = {
    id,
    title: params.title,
    topic: params.topic,
    lineStart: clampedStart,
    lineEnd: clampedEnd,
    snippet: sliceSnippet(params.code, clampedStart, clampedEnd),
    severity: params.severity,
    summary: params.summary,
    concepts: publicConcepts,
    status: 'pending',
    questionCount: 0,
    escalationLevel: 'Foundational',
    misconceptions: [],
    codeChallenge: {
      prompt: params.prompt,
      options: params.options,
      attempts: 0,
      lastWrongOptionId: null,
    },
  };

  const secret: InternalFaultSecrets = {
    correctOptionId: params.correctOptionId,
    rationale: params.rationale,
    hints: params.hints,
    conceptKeywords,
    misconceptionRules: params.misconceptionRules ?? [],
    wrongOptionHints: params.wrongOptionHints ?? {},
  };

  return { fault, secret };
}

function heuristicAnalyzeCode(code: string, language: Language, filename?: string): DetectedFaultBundle[] {
  const lines = code.split('\n');
  const found: DetectedFaultBundle[] = [];

  if (language === 'python') {
    // 1. Mutable default argument
    for (let i = 0; i < lines.length; i++) {
      const m = lines[i].match(/def\s+(\w+)\s*\([^)]*=\s*(\[\]|\{\})/);
      if (m) {
        const fnName = m[1];
        const end = Math.min(lines.length, i + 4);
        found.push(
          makeFaultBundle({
            code,
            title: `Mutable default parameter in ${fnName}()`,
            topic: 'Mutable default arguments',
            lineStart: i + 1,
            lineEnd: end,
            severity: 'high',
            summary: 'A mutable literal in the function signature is evaluated once at definition time and shared across calls.',
            concepts: [
              {
                key: 'cause',
                label: 'Definition-time evaluation',
                description: 'Recognizes that default expressions execute once when def runs, not per call.',
                keywords: ['once', 'definition', 'def', 'shared', 'same list', 'same dict', 'same object', 'leak', 'persist', 'accumulate'],
              },
              {
                key: 'fix',
                label: 'Sentinel None pattern',
                description: 'Uses None as the default and creates a fresh container inside the body with `is None`.',
                keywords: ['none', 'is none', 'inside', 'sentinel', 'bucket = []', 'if ', 'new list', 'new dict'],
              },
            ],
            prompt: `Choose the safest replacement for the signature/initialization of \`${fnName}\`:`,
            options: [
              {
                id: 'a',
                label: 'Use None sentinel with explicit check',
                code: `def ${fnName}(item, bucket=None):\n    if bucket is None:\n        bucket = []\n    bucket.append(item)\n    return bucket`,
              },
              {
                id: 'b',
                label: 'Use truthiness fallback (or [])',
                code: `def ${fnName}(item, bucket=None):\n    bucket = bucket or []\n    bucket.append(item)\n    return bucket`,
              },
              {
                id: 'c',
                label: 'Return a copy while keeping default []',
                code: `def ${fnName}(item, bucket=[]):\n    bucket.append(item)\n    return bucket.copy()`,
              },
            ],
            correctOptionId: 'a',
            rationale: 'Setting `bucket=None` and initializing `if bucket is None: bucket = []` isolates default calls while still honoring an explicitly passed empty list.',
            hints: {
              concept: 'Think about when Python evaluates the default argument expression—at call time or when the function is defined.',
              line: `Inspect line ${i + 1} where the mutable default literal appears.`,
              clue: 'Use `None` as the default value and initialize a fresh list only when `is None` is true.',
            },
            misconceptionRules: [
              {
                tokens: ['every time'],
                label: 'Assumes default arguments reset per call',
                explanation: 'Python evaluates default parameter expressions once when `def` executes, attaching that single object to `__defaults__`.',
              },
              {
                tokens: ['or []'],
                label: 'Uses falsy fallback that drops caller empty list',
                explanation: 'An empty list passed by the caller is falsy, so `or []` silently discards the caller’s list reference.',
              },
            ],
            wrongOptionHints: {
              b: 'What happens if a caller explicitly passes an empty list `my_list = []` expecting it to be mutated in place?',
              c: 'Returning `.copy()` protects the caller after return, but what happens inside the function on the very next call that omits the argument?',
            },
          })
        );
        break;
      }
    }

    // 2. Mutating list while iterating
    for (let i = 0; i < lines.length; i++) {
      if (/\bfor\s+\w+\s+in\s+(\w+)\s*:/.test(lines[i])) {
        const listVar = lines[i].match(/\bfor\s+\w+\s+in\s+(\w+)\s*:/)?.[1] ?? 'items';
        const windowEnd = Math.min(lines.length, i + 4);
        const block = lines.slice(i, windowEnd).join('\n');
        if (new RegExp(`${listVar}\\.(remove|pop)\\s*\\(|del\\s+${listVar}\\[`).test(block)) {
          found.push(
            makeFaultBundle({
              code,
              title: `Mutating \`${listVar}\` during iteration`,
              topic: 'Collection mutation during iteration',
              lineStart: i + 1,
              lineEnd: windowEnd,
              severity: 'high',
              summary: 'Deleting elements from a list while iterating directly over it shifts remaining items left and skips adjacent matches.',
              concepts: [
                {
                  key: 'impact',
                  label: 'Index shift skipping',
                  description: 'Explains how removing an item shifts subsequent elements left while the iterator index still advances.',
                  keywords: ['skip', 'shift', 'index', 'consecutive', 'adjacent', 'next', 'miss', 'pointer', 'left', 'advance'],
                },
                {
                  key: 'fix',
                  label: 'Non-mutating traversal',
                  description: 'Proposes building a filtered list comprehension or iterating over a snapshot copy.',
                  keywords: ['comprehension', 'new list', 'copy', 'slice', '[:]', 'reverse', 'filter', 'separate'],
                },
              ],
              prompt: `Which fix safely filters \`${listVar}\` without skipping consecutive matching elements?`,
              options: [
                {
                  id: 'a',
                  label: 'Build a filtered list comprehension',
                  code: `return [item for item in ${listVar} if should_keep(item)]`,
                },
                {
                  id: 'b',
                  label: 'Wrap remove() in try/except ValueError',
                  code: `for item in ${listVar}:\n    try:\n        if not should_keep(item):\n            ${listVar}.remove(item)\n    except ValueError:\n        pass`,
                },
                {
                  id: 'c',
                  label: 'Delete using enumerate() index directly',
                  code: `for idx, item in enumerate(${listVar}):\n    if not should_keep(item):\n        del ${listVar}[idx]`,
                },
              ],
              correctOptionId: 'a',
              rationale: 'A list comprehension builds a new list without mutating the sequence being traversed, so every element is evaluated exactly once.',
              hints: {
                concept: 'Consider how a Python list iterator advances its internal index while the list shrinks beneath it.',
                line: `Look at lines ${i + 1}–${windowEnd} where \`${listVar}\` is modified inside the loop.`,
                clue: 'Trace two adjacent matching items: removing index 0 shifts the second item into index 0 right before the iterator moves to index 1.',
              },
              misconceptionRules: [
                {
                  tokens: ['try', 'except'],
                  label: 'Treats silent element skipping as an exception error',
                  explanation: 'No `ValueError` is raised when removing an item yielded by the loop; the bug is silent skipped elements.',
                },
              ],
              wrongOptionHints: {
                b: 'Does `remove()` throw an exception here, or does the iterator silently jump over an element that should have been checked?',
                c: 'Even with `enumerate()`, deleting index `idx` shrinks the list underneath the loop—what happens to the next element?',
              },
            })
          );
          break;
        }
      }
    }

    // 3. Bare except
    for (let i = 0; i < lines.length; i++) {
      if (/^\s*except\s*:/.test(lines[i])) {
        found.push(
          makeFaultBundle({
            code,
            title: 'Bare except clause swallows critical errors',
            topic: 'Exception handling specificity',
            lineStart: i + 1,
            lineEnd: Math.min(lines.length, i + 2),
            severity: 'medium',
            summary: 'A bare `except:` catches system-exiting signals like KeyboardInterrupt and hides unrelated bugs.',
            concepts: [
              {
                key: 'impact',
                label: 'Over-broad catching',
                description: 'Notes that bare except catches BaseException subclasses including KeyboardInterrupt/SystemExit.',
                keywords: ['baseexception', 'keyboardinterrupt', 'systemexit', 'hide', 'swallow', 'mask', 'bug', 'all errors', 'unrelated'],
              },
              {
                key: 'fix',
                label: 'Catch specific exceptions',
                description: 'Catches only the expected exception class(es) and handles or logs them explicitly.',
                keywords: ['specific', 'exception', 'valueerror', 'keyerror', 'typeerror', 'narrow', 'explicit', 'log'],
              },
            ],
            prompt: 'Which exception handler safely avoids masking unrelated runtime bugs?',
            options: [
              {
                id: 'a',
                label: 'Catch the specific expected exception',
                code: `except (ValueError, KeyError) as err:\n    logger.warning("Invalid input: %s", err)`,
              },
              {
                id: 'b',
                label: 'Keep bare except and pass',
                code: `except:\n    pass`,
              },
              {
                id: 'c',
                label: 'Catch BaseException silently',
                code: `except BaseException:\n    return None`,
              },
            ],
            correctOptionId: 'a',
            rationale: 'Catching only expected exceptions prevents silently masking typos, TypeErrors, or process interrupts.',
            hints: {
              concept: 'Think about Python’s exception hierarchy and what inherits from `BaseException`.',
              line: `Look closely at line ${i + 1} (\`except:\`).`,
              clue: 'Specify the exact exception type you expect instead of catching everything.',
            },
            wrongOptionHints: {
              b: 'What happens when a real `NameError` or `KeyboardInterrupt` fires inside that `try` block?',
              c: '`BaseException` is actually the exact class a bare `except:` catches—so it keeps the same hazard.',
            },
          })
        );
        break;
      }
    }

    // 4. Unguarded division
    for (let i = 0; i < lines.length; i++) {
      if (/\/\s*(\w+)/.test(lines[i]) && !lines[i].includes('//') && !lines[i].trim().startsWith('#')) {
        const denom = lines[i].match(/\/\s*([a-zA-Z_]\w*)/)?.[1];
        if (denom && !['len', 'int', 'float'].includes(denom)) {
          const hasGuard = lines.slice(Math.max(0, i - 3), i + 1).some((l) => l.includes(`if ${denom}`) || l.includes('== 0') || l.includes('!= 0'));
          if (!hasGuard && (denom.includes('count') || denom.includes('total') || denom.includes('divisor') || denom.includes('len') || denom === 'b' || denom === 'n' || denom === 'y')) {
            found.push(
              makeFaultBundle({
                code,
                title: `Unguarded division by \`${denom}\``,
                topic: 'Boundary & zero-division checks',
                lineStart: i + 1,
                lineEnd: i + 1,
                severity: 'medium',
                summary: `Dividing by \`${denom}\` without guarding against zero triggers a runtime ZeroDivisionError on empty or zero inputs.`,
                concepts: [
                  {
                    key: 'condition',
                    label: 'Zero denominator input',
                    description: `Identifies that \`${denom} == 0\` crashes with ZeroDivisionError.`,
                    keywords: ['zero', '0', 'empty', 'zerodivision', 'divide by zero', 'denominator'],
                  },
                  {
                    key: 'fix',
                    label: 'Explicit zero guard',
                    description: 'Checks for zero before dividing and returns or raises a clear domain value.',
                    keywords: ['guard', 'if ', 'check', 'return 0', 'none', 'raise', 'before dividing'],
                  },
                ],
                prompt: `Choose the safest way to handle division by \`${denom}\`:`,
                options: [
                  {
                    id: 'a',
                    label: 'Guard against zero before dividing',
                    code: `if ${denom} == 0:\n    return 0.0\nresult = numerator / ${denom}`,
                  },
                  {
                    id: 'b',
                    label: 'Use integer floor division //',
                    code: `result = numerator // ${denom}`,
                  },
                  {
                    id: 'c',
                    label: 'Cast denominator to float first',
                    code: `result = numerator / float(${denom})`,
                  },
                ],
                correctOptionId: 'a',
                rationale: 'Explicitly checking whether the denominator is zero prevents `ZeroDivisionError` and documents the empty-input contract.',
                hints: {
                  concept: 'Consider what happens with an empty collection or a zero denominator.',
                  line: `Check line ${i + 1} where \`${denom}\` appears on the right side of \`/\`.`,
                  clue: 'Add an explicit guard when the denominator equals 0 before performing the division.',
                },
                wrongOptionHints: {
                  b: 'Does floor division `//` prevent `ZeroDivisionError` when the divisor is 0?',
                  c: 'Floating-point division `1.0 / 0.0` in Python still raises `ZeroDivisionError`.',
                },
              })
            );
            break;
          }
        }
      }
    }
  } else {
    // JavaScript / TypeScript heuristic detectors
    // 1. var loop closure bug
    for (let i = 0; i < lines.length; i++) {
      if (/for\s*\(\s*var\s+(\w+)/.test(lines[i])) {
        const loopVar = lines[i].match(/for\s*\(\s*var\s+(\w+)/)?.[1] ?? 'i';
        const end = Math.min(lines.length, i + 4);
        found.push(
          makeFaultBundle({
            code,
            title: `Shared \`var ${loopVar}\` binding in loop closure`,
            topic: 'Closures & var vs let scoping',
            lineStart: i + 1,
            lineEnd: end,
            severity: 'high',
            summary: `\`var ${loopVar}\` is function-scoped, so every callback created inside the loop shares the same binding and reads the final value.`,
            concepts: [
              {
                key: 'scope',
                label: 'Function-scoped shared binding',
                description: 'Understands that closures capture the variable reference, not a snapshot of the primitive value.',
                keywords: ['same', 'shared', 'reference', 'binding', 'function scope', 'function-scoped', 'final', 'count', 'closure', 'var'],
              },
              {
                key: 'fix',
                label: 'Per-iteration block scoping',
                description: 'Uses `let` in the loop header or passes the value into a helper function to create a fresh binding per iteration.',
                keywords: ['let', 'block', 'iife', 'helper', 'fresh', 'new binding', 'per iteration', 'capture'],
              },
            ],
            prompt: `Which loop declaration ensures each callback captures its own \`${loopVar}\` value?`,
            options: [
              {
                id: 'a',
                label: 'Use block-scoped let in loop header',
                code: `for (let ${loopVar} = 0; ${loopVar} < count; ${loopVar}++) {\n  loggers.push(() => ${loopVar});\n}`,
              },
              {
                id: 'b',
                label: 'Switch arrow callback to function expression',
                code: `for (var ${loopVar} = 0; ${loopVar} < count; ${loopVar}++) {\n  loggers.push(function() { return ${loopVar}; });\n}`,
              },
              {
                id: 'c',
                label: 'Wrap value in Number() inside callback',
                code: `for (var ${loopVar} = 0; ${loopVar} < count; ${loopVar}++) {\n  loggers.push(() => Number(${loopVar}));\n}`,
              },
            ],
            correctOptionId: 'a',
            rationale: '`let` in a `for` loop header creates a fresh lexical binding for every iteration, giving each closure its own independent value.',
            hints: {
              concept: 'Think about what a JavaScript closure captures: a snapshot of the value or a reference to the variable slot.',
              line: `Inspect line ${i + 1}: \`for (var ${loopVar} ...)\`.`,
              clue: 'Replacing one scoping keyword creates a new binding per loop iteration.',
            },
            misconceptionRules: [
              {
                tokens: ['snapshot', 'copy'],
                label: 'Assumes closures snapshot primitive values eagerly',
                explanation: 'Closures capture the variable binding itself; when read later, they see whatever value that binding currently holds.',
              },
            ],
            wrongOptionHints: {
              b: 'A regular `function()` expression still closes over the same function-scoped `var` binding.',
              c: '`Number()` runs when the callback is *invoked* after the loop ends—what value does the variable hold by then?',
            },
          })
        );
        break;
      }
    }

    // 2. Shallow copy mutation aliasing
    for (let i = 0; i < lines.length; i++) {
      const m = lines[i].match(/(const|let|var)\s+(\w+)\s*=\s*\{\s*\.\.\.(\w+)\s*\}/);
      if (m) {
        const draftVar = m[2];
        const baseVar = m[3];
        const end = Math.min(lines.length, i + 4);
        const block = lines.slice(i, end).join('\n');
        if (new RegExp(`${draftVar}\\.[\\w.]+\\s*=|${draftVar}\\.\\w+\\.push\\(`).test(block)) {
          found.push(
            makeFaultBundle({
              code,
              title: `Shallow copy aliases nested state from \`${baseVar}\``,
              topic: 'Shallow vs deep cloning',
              lineStart: i + 1,
              lineEnd: end,
              severity: 'high',
              summary: `Object spread \`{ ...${baseVar} }\` only copies top-level keys; mutating nested objects or arrays corrupts \`${baseVar}\`.`,
              concepts: [
                {
                  key: 'aliasing',
                  label: 'Shared nested references',
                  description: 'Explains that spread copies only top-level properties, leaving nested arrays/objects aliased.',
                  keywords: ['shallow', 'nested', 'reference', 'alias', 'same', 'mutate', 'original', 'shared', 'top-level', 'corrupt'],
                },
                {
                  key: 'fix',
                  label: 'Deep clone nested fields',
                  description: 'Clones nested arrays/objects explicitly or uses structuredClone().',
                  keywords: ['structuredclone', 'deep', 'clone', 'spread nested', 'copy', 'new array', 'new object', '[...'],
                },
              ],
              prompt: `Which fix prevents mutating nested properties of \`${baseVar}\`?`,
              options: [
                {
                  id: 'a',
                  label: 'Clone nested objects/arrays explicitly (or structuredClone)',
                  code: `const ${draftVar} = structuredClone(${baseVar});\n${draftVar}.features.push(extraFeature);\n${draftVar}.meta.env = "staging";`,
                },
                {
                  id: 'b',
                  label: 'Use Object.assign({}, base)',
                  code: `const ${draftVar} = Object.assign({}, ${baseVar});\n${draftVar}.features.push(extraFeature);`,
                },
                {
                  id: 'c',
                  label: 'Use Object.create(base)',
                  code: `const ${draftVar} = Object.create(${baseVar});\n${draftVar}.features.push(extraFeature);`,
                },
              ],
              correctOptionId: 'a',
              rationale: '`structuredClone` (or spreading each nested object/array) produces independent nested references so mutating the draft never affects the original.',
              hints: {
                concept: 'Distinguish between copying top-level keys vs copying nested objects referenced by those keys.',
                line: `Look at lines ${i + 1}–${end} where \`${draftVar}\` is spread and then mutated deeply.`,
                clue: 'Use `structuredClone(...)` or clone each nested array/object explicitly before mutating it.',
              },
              wrongOptionHints: {
                b: '`Object.assign({}, ...)` performs the same shallow copy as `{ ... }`—nested references stay shared.',
                c: '`Object.create()` sets up a prototype chain; nested arrays like `features` are still the exact same array instance.',
              },
            })
          );
          break;
        }
      }
    }

    // 3. Off-by-one <= .length
    for (let i = 0; i < lines.length; i++) {
      if (/<=\s*[\w.]+\.length\b/.test(lines[i])) {
        found.push(
          makeFaultBundle({
            code,
            title: 'Off-by-one loop bound (<= .length)',
            topic: 'Array index bounds',
            lineStart: i + 1,
            lineEnd: i + 1,
            severity: 'high',
            summary: 'Arrays are zero-indexed, so iterating while `i <= arr.length` reads `undefined` on the final step.',
            concepts: [
              {
                key: 'bound',
                label: 'Out-of-bounds final iteration',
                description: 'Recognizes that the last valid index is `length - 1`, so `length` yields `undefined`.',
                keywords: ['undefined', 'length - 1', 'off by one', 'off-by-one', 'out of bounds', 'zero-indexed', 'last index', 'extra'],
              },
              {
                key: 'fix',
                label: 'Use strict < comparison',
                description: 'Changes `<=` to `<` or switches to `for...of`.',
                keywords: ['<', 'strict', 'less than', 'for...of', 'foreach', 'length - 1'],
              },
            ],
            prompt: 'Which loop header avoids the out-of-bounds read?',
            options: [
              {
                id: 'a',
                label: 'Use strict `< arr.length`',
                code: `for (let i = 0; i < arr.length; i++)`,
              },
              {
                id: 'b',
                label: 'Start index at 1 with `<= arr.length`',
                code: `for (let i = 1; i <= arr.length; i++)`,
              },
              {
                id: 'c',
                label: 'Keep `<= arr.length + 1`',
                code: `for (let i = 0; i <= arr.length + 1; i++)`,
              },
            ],
            correctOptionId: 'a',
            rationale: 'Valid indices run from `0` through `arr.length - 1`, so `i < arr.length` visits every element exactly once.',
            hints: {
              concept: 'Check the first and last valid index of a zero-based array of length 3.',
              line: `Look closely at the comparison operator on line ${i + 1}.`,
              clue: 'Replace `<=` with `<` so the loop stops before reaching `arr.length`.',
            },
            wrongOptionHints: {
              b: 'Starting at index 1 skips element 0 and still hits `undefined` at index `arr.length`.',
              c: 'Adding 1 reads even further past the end of the array.',
            },
          })
        );
        break;
      }
    }

    // 4. Loose equality == / !=
    for (let i = 0; i < lines.length; i++) {
      if (/[^=!]==[^=]|!=[^=]/.test(lines[i]) && !lines[i].trim().startsWith('//')) {
        found.push(
          makeFaultBundle({
            code,
            title: 'Loose equality triggers implicit type coercion',
            topic: 'Strict equality semantics',
            lineStart: i + 1,
            lineEnd: i + 1,
            severity: 'medium',
            summary: 'Using `==` or `!=` coerces mismatched types (`0 == ""`, `null == undefined`, `"5" == 5`), hiding logic bugs.',
            concepts: [
              {
                key: 'coercion',
                label: 'Implicit type coercion risk',
                description: 'Explains that loose equality converts operand types before comparing.',
                keywords: ['coerc', 'type', 'string', 'number', 'false', '0', 'empty', 'implicit', 'strict'],
              },
              {
                key: 'fix',
                label: 'Strict equality operator',
                description: 'Switches to `===` or `!==` so both type and value must match.',
                keywords: ['===', '!==', 'strict', 'same type', 'triple'],
              },
            ],
            prompt: 'Which comparison avoids implicit type coercion?',
            options: [
              {
                id: 'a',
                label: 'Use strict equality (`===` / `!==`)',
                code: `if (value === expected)`,
              },
              {
                id: 'b',
                label: 'Keep loose equality (`==`)',
                code: `if (value == expected)`,
              },
              {
                id: 'c',
                label: 'Double-negate both sides',
                code: `if (!!value == !!expected)`,
              },
            ],
            correctOptionId: 'a',
            rationale: 'Strict equality checks both type and value without surprising coercions like `0 == "0"` or `"" == false`.',
            hints: {
              concept: 'Consider what JavaScript does when comparing a string `"0"` or empty string `""` against `0` with `==`.',
              line: `Inspect the equality operator on line ${i + 1}.`,
              clue: 'Use triple equals (`===` / `!==`) instead of loose equality.',
            },
            wrongOptionHints: {
              b: 'Loose equality continues to coerce mismatched types silently.',
              c: '`!!` collapses all truthy values together—so `"alice"` and `"bob"` would compare equal.',
            },
          })
        );
        break;
      }
    }

    // 5. Missing await on fetch/async call
    for (let i = 0; i < lines.length; i++) {
      if (/\b(const|let)\s+\w+\s*=\s*fetch\(/.test(lines[i]) && !lines[i].includes('await')) {
        found.push(
          makeFaultBundle({
            code,
            title: 'Missing `await` on asynchronous fetch call',
            topic: 'Async / Promise handling',
            lineStart: i + 1,
            lineEnd: i + 1,
            severity: 'high',
            summary: '`fetch()` returns a `Promise<Response>`, so reading `.json()` or `.ok` without `await` fails or yields undefined.',
            concepts: [
              {
                key: 'promise',
                label: 'Unresolved Promise object',
                description: 'Recognizes that calling fetch without await yields a Promise rather than a Response.',
                keywords: ['promise', 'pending', 'async', 'resolve', 'response', 'undefined', 'before'],
              },
              {
                key: 'fix',
                label: 'Await inside async function',
                description: 'Awaits the fetch Promise (and response parsing) inside an async function.',
                keywords: ['await', 'async', 'then', 'handle'],
              },
            ],
            prompt: 'Which snippet properly unwraps the `fetch()` response?',
            options: [
              {
                id: 'a',
                label: 'Await the fetch Promise',
                code: `const res = await fetch(url);\nconst data = await res.json();`,
              },
              {
                id: 'b',
                label: 'Call .json() directly on Promise',
                code: `const res = fetch(url);\nconst data = res.json();`,
              },
              {
                id: 'c',
                label: 'Wrap fetch() in JSON.parse()',
                code: `const data = JSON.parse(fetch(url));`,
              },
            ],
            correctOptionId: 'a',
            rationale: 'Both `fetch()` and `res.json()` return Promises, so each must be awaited inside an `async` function.',
            hints: {
              concept: 'Think about what type `fetch(url)` returns immediately when invoked.',
              line: `Check line ${i + 1} where \`fetch(\` is assigned.`,
              clue: 'Add `await` before the Promise-returning call inside an `async` function.',
            },
            wrongOptionHints: {
              b: 'A `Promise` instance does not have a `.json()` method.',
              c: '`JSON.parse()` expects a JSON string, not a `Promise` object.',
            },
          })
        );
        break;
      }
    }
  }

  // Fallback general review fault if code didn't match any specific rule
  if (found.length === 0) {
    const endLine = Math.min(lines.length, 6);
    found.push(
      makeFaultBundle({
        code,
        title: `Review state & edge-case safety${filename ? ` in ${filename}` : ''}`,
        topic: 'Edge-case & state safety',
        lineStart: 1,
        lineEnd: endLine,
        severity: 'medium',
        summary: 'Verify input assumptions, boundary cases, and side effects before approving this code.',
        concepts: [
          {
            key: 'condition',
            label: 'Failing input or state',
            description: 'Identifies an edge case (empty input, unexpected type, or shared state) that can break this logic.',
            keywords: ['empty', 'null', 'none', 'undefined', 'edge', 'input', 'mutate', 'share', 'error', 'fail', 'when', 'state', 'boundary'],
          },
          {
            key: 'fix',
            label: 'Safe defensive fix',
            description: 'Describes a clear guard, copy, or explicit check to eliminate the risk cleanly.',
            keywords: ['guard', 'check', 'copy', 'clone', 'validate', 'return', 'default', 'immutable', 'safe', 'explicit', 'handle'],
          },
        ],
        prompt: 'Which approach best hardens this logic against unexpected inputs and side effects?',
        options: [
          {
            id: 'a',
            label: 'Validate inputs explicitly and avoid mutating caller state',
            code: language === 'python'
              ? `# Guard invalid/empty input and return a fresh result`
              : `// Guard invalid/empty input and return a fresh result`,
          },
          {
            id: 'b',
            label: 'Suppress all runtime exceptions silently',
            code: language === 'python'
              ? `try:\n    run()\nexcept Exception:\n    pass`
              : `try { run(); } catch {}`,
          },
          {
            id: 'c',
            label: 'Skip boundary checks and rely on happy-path tests',
            code: language === 'python'
              ? `# Assume callers always pass valid non-empty inputs`
              : `// Assume callers always pass valid non-empty inputs`,
          },
        ],
        correctOptionId: 'a',
        rationale: 'Explicit boundary validation paired with avoiding hidden mutations keeps behavior predictable across edge cases.',
        hints: {
          concept: 'Start by testing the smallest, empty, or repeated-call input against this function in your head.',
          line: `Inspect lines 1–${endLine} for assumptions about inputs or shared state.`,
          clue: 'Ask what happens if the input is empty, called twice, or mutated after returning.',
        },
        wrongOptionHints: {
          b: 'Swallowing exceptions hides the real failure instead of fixing the invalid state.',
          c: 'Production callers rarely stick strictly to happy-path inputs.',
        },
      })
    );
  }

  return found.sort((a, b) => severityRank(a.fault.severity) - severityRank(b.fault.severity) || a.fault.lineStart - b.fault.lineStart);
}

export async function analyzeCodeForFaults(
  code: string,
  languageHint?: Language,
  filename?: string
): Promise<{ title: string; language: Language; bundles: DetectedFaultBundle[] }> {
  const detectedLang = languageHint?.trim().toLowerCase() || detectLanguage(code, filename);
  const defaultTitle = filename?.trim() || `${detectedLang.toUpperCase()} Code Review`;

  if (!isAiReady()) {
    return {
      title: defaultTitle,
      language: detectedLang,
      bundles: heuristicAnalyzeCode(code, detectedLang, filename),
    };
  }

  const systemPrompt = `You are ProofOfBug, a senior engineer performing a thorough static & runtime code review.
Stay strictly in character as a real production code-review verification platform.
First AUTO-DETECT the programming language of the submitted code (e.g. "python", "javascript", "typescript", "java", "c", "cpp", "csharp", "go", "rust", "ruby", "php", "swift", "kotlin", "sql", "bash", etc.).
Then analyze the code and detect ALL genuine bugs/faults (1 to 5 distinct faults, ordered by severity then line number).
For EACH fault:
- Give exact 1-based lineStart and lineEnd pointing at the real faulty lines.
- Provide 2 or 3 crisp conceptual proof points (concepts) the developer must demonstrate before unlocking the code choice.
- Provide a codeChallenge focused ONLY on fixing the faulty region: 3 to 4 realistic options (1 correct fix + plausible flawed alternatives) with exact correctOptionId and rationale.
- Provide 3 tiered hints (concept, line, clue).

Respond ONLY with valid JSON:
{
  "title": "short PR/review title",
  "language": "detected lowercase language identifier",
  "faults": [
    {
      "title": string,
      "topic": string,
      "lineStart": integer,
      "lineEnd": integer,
      "severity": "high" | "medium" | "low",
      "summary": string,
      "concepts": [{ "key": string, "label": string, "description": string }],
      "codeChallenge": {
        "prompt": string,
        "options": [{ "id": "a"|"b"|"c"|"d", "label": string, "code": string }],
        "correctOptionId": string,
        "rationale": string
      },
      "hints": { "concept": string, "line": string, "clue": string }
    }
  ]
}`;

  try {
    const json = await callGeminiJson(
      systemPrompt,
      `Filename: ${filename ?? 'untitled'}\nAuto-hint: ${detectedLang}\nCode:\n\`\`\`\n${code}\n\`\`\``
    );
    const parsed = AnalyzeResponseSchema.parse(json);
    const finalLang = parsed.language?.trim().toLowerCase() || detectedLang;

    const bundles = parsed.faults.map((f) => {
      const keywordsFrom = (text: string) =>
        text
          .toLowerCase()
          .replace(/[^a-z0-9_\s]/g, ' ')
          .split(/\s+/)
          .filter((w) => w.length >= 4)
          .slice(0, 12);

      return makeFaultBundle({
        code,
        title: f.title,
        topic: f.topic,
        lineStart: f.lineStart,
        lineEnd: f.lineEnd,
        severity: f.severity,
        summary: f.summary,
        concepts: f.concepts.map((c) => ({
          ...c,
          keywords: keywordsFrom(`${c.label} ${c.description}`),
        })),
        prompt: f.codeChallenge.prompt,
        options: f.codeChallenge.options,
        correctOptionId: f.codeChallenge.correctOptionId,
        rationale: f.codeChallenge.rationale,
        hints: f.hints,
      });
    });

    bundles.sort((a, b) => severityRank(a.fault.severity) - severityRank(b.fault.severity) || a.fault.lineStart - b.fault.lineStart);
    return { title: parsed.title ?? defaultTitle, language: finalLang, bundles };
  } catch (err) {
    console.warn('[orchestrator] Gemini fault analysis failed, using heuristics:', err instanceof Error ? err.message : err);
    return {
      title: defaultTitle,
      language: detectedLang,
      bundles: heuristicAnalyzeCode(code, detectedLang, filename),
    };
  }
}

export function generateOpeningQuestion(fault: FaultItem, masteryLevel: number): string {
  const depth = depthFromMastery(masteryLevel);
  if (depth === 'Advanced') {
    return `Let's examine **${fault.title}** (lines ${fault.lineStart}–${fault.lineEnd}). Since you rated **${fault.topic}** at ${masteryLevel}/5, skip the basics: explain the exact runtime mechanism that breaks under edge inputs and why the naive fix still fails.`;
  }
  if (depth === 'Intermediate') {
    return `Take a look at **${fault.title}** around lines ${fault.lineStart}–${fault.lineEnd}. What specific input or call sequence triggers unexpected behavior here, and what happens at runtime?`;
  }
  return `Start with **${fault.title}** on lines ${fault.lineStart}–${fault.lineEnd}. Walk through this snippet line by line—what happens when it runs with a tricky input, and why might the output surprise you?`;
}

export interface TurnDecision {
  reply: string;
  action: ReviewerAction;
  messageKind: MessageKind;
  observation: string;
  detectedMisconception: string | null;
  objective: string;
  conceptsUnlocked: string[];
  patienceDelta: number;
  nextDepth: DepthLevel;
  toolRequest: ToolRequest | null;
  readyForCodeChoice: boolean;
}

const TurnSchema = z.object({
  reply: z.string().min(1),
  action: z.enum([
    'ask_question',
    'probe_deeper',
    'challenge_misconception',
    'run_tool',
    'advance_code_choice',
  ]),
  observation: z.string().min(1),
  detected_misconception: z.string().nullable().default(null),
  objective: z.string().min(1),
  concepts_unlocked: z.array(z.string()).default([]),
  patience_delta: z.number().min(-20).max(10).default(0),
  escalate_depth: z.boolean().default(false),
  request_trace: z.boolean().default(false),
  trace_reason: z.string().optional(),
});

function buildTraceRequest(session: SessionState, fault: FaultItem, reason: string): ToolRequest | null {
  const runnable = ['python', 'javascript', 'typescript'];
  if (!runnable.includes(session.language.toLowerCase())) {
    return null;
  }
  return {
    id: crypto.randomUUID(),
    tool: 'run_trace',
    language: session.language,
    code: session.originalCode,
    reason,
    label: `Trace ${fault.topic}`,
    createdAt: new Date().toISOString(),
  };
}

function heuristicEvaluateTurn(
  session: SessionState,
  fault: FaultItem,
  secret: InternalFaultSecrets,
  userMessage?: string,
  toolResult?: ToolResult
): TurnDecision {
  const text = (userMessage ?? '').trim();
  const lower = text.toLowerCase();

  if (toolResult) {
    const out = toolResult.error
      ? `Error: ${toolResult.error}`
      : (toolResult.stdout.trim() || '(no output)').slice(0, 260);
    const remaining = fault.concepts.filter((c) => !c.proven);
    return {
      reply: `Here is the actual execution trace:\n\`\`\`\n${out}\n\`\`\`\nDoes that match what you expected? Now explain **${remaining[0]?.label.toLowerCase() ?? 'what needs to change'}** based on that output.`,
      action: 'probe_deeper',
      messageKind: 'evidence',
      observation: 'Received live runtime trace evidence from browser sandbox.',
      detectedMisconception: null,
      objective: `Anchor ${remaining[0]?.label ?? 'diagnosis'} in runtime evidence.`,
      conceptsUnlocked: [],
      patienceDelta: 2,
      nextDepth: fault.escalationLevel,
      toolRequest: null,
      readyForCodeChoice: false,
    };
  }

  // Check misconception rules
  for (const rule of secret.misconceptionRules) {
    if (rule.tokens.every((t) => lower.includes(t.toLowerCase()))) {
      return {
        reply: `${rule.explanation}\n\nRe-check lines ${fault.lineStart}–${fault.lineEnd}: what actually happens in memory when this runs?`,
        action: 'challenge_misconception',
        messageKind: 'question',
        observation: `Detected misconception: ${rule.label}.`,
        detectedMisconception: rule.label,
        objective: 'Correct misconception indirectly without revealing the exact fix.',
        conceptsUnlocked: [],
        patienceDelta: -6,
        nextDepth: fault.escalationLevel,
        toolRequest: session.activeToolRequest ? null : buildTraceRequest(session, fault, rule.label),
        readyForCodeChoice: false,
      };
    }
  }

  // Match concepts dynamically (no fixed question count!)
  const unlocked: string[] = [];
  for (const concept of fault.concepts) {
    if (concept.proven) continue;
    const kws = secret.conceptKeywords[concept.key] ?? [];
    if (kws.some((kw) => lower.includes(kw.toLowerCase()))) {
      unlocked.push(concept.key);
    }
  }

  const wordCount = text.split(/\s+/).filter(Boolean).length;
  if (unlocked.length === 0) {
    const missing = fault.concepts.find((c) => !c.proven);
    return {
      reply:
        wordCount < 5
          ? `Too brief to prove understanding. Trace lines ${fault.lineStart}–${fault.lineEnd} on a concrete failing input and tell me what happens step by step.`
          : `Not quite pinned down yet. Focus specifically on **${missing?.label.toLowerCase() ?? fault.topic}**—${missing?.description ?? 'what breaks at runtime and why?'}`,
      action: 'ask_question',
      messageKind: 'question',
      observation: 'Answer did not yet prove any remaining concept for this fault.',
      detectedMisconception: wordCount < 5 ? 'Under-specified answer' : null,
      objective: `Guide developer indirectly toward ${missing?.key ?? 'root cause'}.`,
      conceptsUnlocked: [],
      patienceDelta: wordCount < 5 ? -6 : -2,
      nextDepth: fault.escalationLevel,
      toolRequest: null,
      readyForCodeChoice: false,
    };
  }

  const provenCountAfter =
    fault.concepts.filter((c) => c.proven).length + unlocked.length;
  const allProven = provenCountAfter >= fault.concepts.length;
  const nextDepth = escalateDepth(fault.escalationLevel);

  if (allProven) {
    return {
      reply: `Strong reasoning—you've proven the key concepts behind **${fault.title}**. Now pick the exact fix snippet in the Code Choice panel to verify you can distinguish the safe fix from plausible traps.`,
      action: 'advance_code_choice',
      messageKind: 'code_choice',
      observation: `All ${fault.concepts.length} concepts proven for "${fault.title}".`,
      detectedMisconception: null,
      objective: 'Transition fault to code-choice verification.',
      conceptsUnlocked: unlocked,
      patienceDelta: 5,
      nextDepth,
      toolRequest: null,
      readyForCodeChoice: true,
    };
  }

  const remaining = fault.concepts.find((c) => !c.proven && !unlocked.includes(c.key));
  return {
    reply: `Good—that nails **${unlocked.join(' & ')}**. Let's go one level deeper (${nextDepth}): how would you explain **${remaining?.label.toLowerCase()}** (${remaining?.description})?`,
    action: 'probe_deeper',
    messageKind: 'escalation',
    observation: `Unlocked concept(s): ${unlocked.join(', ')}. Escalating to ${nextDepth}.`,
    detectedMisconception: null,
    objective: `Probe deeper to verify ${remaining?.key ?? 'remaining concept'}.`,
    conceptsUnlocked: unlocked,
    patienceDelta: 4,
    nextDepth,
    toolRequest: null,
    readyForCodeChoice: false,
  };
}

export async function evaluateTurn(
  session: SessionState,
  fault: FaultItem,
  secret: InternalFaultSecrets,
  userMessage?: string,
  toolResult?: ToolResult
): Promise<TurnDecision> {
  if (!isAiReady()) {
    return heuristicEvaluateTurn(session, fault, secret, userMessage, toolResult);
  }

  const systemPrompt = `You are ProofOfBug, an adaptive senior code reviewer.
Stay strictly in character as a real production code-review verification platform.
You are questioning the developer about ONE specific fault until they genuinely understand it.
Rules:
- There is NO fixed question count.
- Ask INDIRECT, Socratic questions. NEVER hand over the exact fix code before code_choice.
- If the answer is correct/strong: unlock the matching concept key(s), escalate_depth=true to probe a level higher.
- If the answer is wrong/vague: diagnose the misconception, keep questioning indirectly (optionally request_trace=true if runtime output would help).
- Only set action="advance_code_choice" when EVERY concept for this fault is proven (already proven + concepts_unlocked).

Respond ONLY with valid JSON:
{
  "reply": string,
  "action": "ask_question" | "probe_deeper" | "challenge_misconception" | "run_tool" | "advance_code_choice",
  "observation": string,
  "detected_misconception": string | null,
  "objective": string,
  "concepts_unlocked": string[],
  "patience_delta": number (-20 to 10),
  "escalate_depth": boolean,
  "request_trace": boolean,
  "trace_reason": string
}`;

  const recentChat = session.messages
    .filter((m) => !m.faultId || m.faultId === fault.id)
    .slice(-8)
    .map((m) => `${m.role.toUpperCase()}: ${m.content}`)
    .join('\n');

  const userPrompt = `Fault: ${fault.title} (Topic: ${fault.topic}, Lines ${fault.lineStart}-${fault.lineEnd})
Summary: ${fault.summary}
Current depth: ${fault.escalationLevel}
Concepts:
${fault.concepts.map((c) => `- ${c.key} [${c.proven ? 'PROVEN' : 'UNPROVEN'}]: ${c.label} — ${c.description}`).join('\n')}

Faulty snippet:
\`\`\`${session.language}
${fault.snippet}
\`\`\`

Recent conversation:
${recentChat}

${userMessage ? `Developer message: ${userMessage}` : ''}
${toolResult ? `Browser trace output:\nstdout: ${toolResult.stdout}\nerror: ${toolResult.error ?? 'none'}` : ''}`;

  try {
    const json = await callGeminiJson(systemPrompt, userPrompt);
    const parsed = TurnSchema.parse(json);

    const validKeys = new Set(fault.concepts.filter((c) => !c.proven).map((c) => c.key));
    const unlocked = parsed.concepts_unlocked.filter((k) => validKeys.has(k));
    const totalProven = fault.concepts.filter((c) => c.proven).length + unlocked.length;
    const readyForCodeChoice = totalProven >= fault.concepts.length;
    const nextDepth = parsed.escalate_depth ? escalateDepth(fault.escalationLevel) : fault.escalationLevel;

    return {
      reply: parsed.reply,
      action: readyForCodeChoice ? 'advance_code_choice' : parsed.action === 'advance_code_choice' ? 'probe_deeper' : parsed.action,
      messageKind: readyForCodeChoice ? 'code_choice' : parsed.escalate_depth ? 'escalation' : parsed.request_trace ? 'evidence' : 'question',
      observation: parsed.observation,
      detectedMisconception: parsed.detected_misconception,
      objective: parsed.objective,
      conceptsUnlocked: unlocked,
      patienceDelta: parsed.patience_delta,
      nextDepth,
      toolRequest:
        !readyForCodeChoice && parsed.request_trace
          ? buildTraceRequest(session, fault, parsed.trace_reason ?? `Verify runtime behavior for ${fault.title}`)
          : null,
      readyForCodeChoice,
    };
  } catch (err) {
    console.warn('[orchestrator] Gemini turn failed, using heuristic:', err instanceof Error ? err.message : err);
    return heuristicEvaluateTurn(session, fault, secret, userMessage, toolResult);
  }
}

export async function evaluateWrongCodeChoice(
  fault: FaultItem,
  secret: InternalFaultSecrets,
  wrongOptionId: string,
  reasoning?: string
): Promise<string> {
  const chosen = fault.codeChallenge.options.find((o) => o.id === wrongOptionId);
  const presetHint = secret.wrongOptionHints[wrongOptionId];
  if (presetHint && !isAiReady()) {
    return `Not quite—selecting **"${chosen?.label ?? wrongOptionId}"** leaves a subtle flaw. ${presetHint}`;
  }

  if (!isAiReady()) {
    return `Selecting **"${chosen?.label ?? wrongOptionId}"** doesn't eliminate the root cause of **${fault.topic}**. Trace that snippet step by step on the failing edge case—what still goes wrong at runtime?`;
  }

  try {
    const json = await callGeminiJson(
      `You are ProofOfBug. The developer picked a WRONG fix snippet for "${fault.title}".
Ask ONE sharp, indirect question (2 sentences max) describing what scenario breaks with their chosen snippet.
NEVER reveal which option is correct or hand out the answer.
Respond ONLY with JSON: { "followUp": string }`,
      `Fault: ${fault.title} (${fault.summary})
Wrong option selected: ${chosen?.label ?? wrongOptionId}
Code:
${chosen?.code ?? ''}
Developer reasoning: ${reasoning ?? '(none)'}
Secret correct rationale (DO NOT reveal directly): ${secret.rationale}`
    );
    const parsed = z.object({ followUp: z.string().min(1) }).parse(json);
    return parsed.followUp;
  } catch {
    return presetHint
      ? `Not quite—selecting **"${chosen?.label ?? wrongOptionId}"** leaves a flaw. ${presetHint}`
      : `Selecting **"${chosen?.label ?? wrongOptionId}"** doesn't fix the root cause. Trace it on the failing edge case—what still breaks?`;
  }
}
