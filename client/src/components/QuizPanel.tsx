import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  CheckCircle2,
  AlertCircle,
  Lightbulb,
  Loader2,
  ArrowRight,
  SkipForward,
  Sparkles,
  Wrench,
} from 'lucide-react';
import type {
  CodeChoiceFeedback,
  CodeChoiceRequest,
  FaultItem,
  HintTier,
  QuizFeedback,
  SessionStage,
} from '../lib/types';
import { CodeChoicePanel } from './CodeChoicePanel';

export interface QuizPanelProps {
  activeFault: FaultItem | null;
  stage: SessionStage;
  nextHintTier: HintTier | null;
  sending: boolean;
  lastQuizFeedback: QuizFeedback | null;
  lastCodeChoiceFeedback: CodeChoiceFeedback | null;
  messages: Array<{ id: string; role: string; content: string; kind: string; hintTier?: HintTier; faultId?: string }>;
  onSubmitQuizAnswer: (payload: {
    selectedOptionId?: string;
    reasoningText?: string;
    skip?: boolean;
  }) => Promise<QuizFeedback | null>;
  onRequestHint: () => Promise<void> | void;
  onSubmitCodeChoice: (payload: CodeChoiceRequest) => Promise<void> | void;
}

/** Lightweight safe formatter so **bold** and `code` render cleanly instead of raw markdown asterisks */
function renderInlineFormatted(text: string): React.ReactNode {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return (
        <strong key={idx} className="font-semibold text-[#f3e7d0]">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('`') && part.endsWith('`')) {
      return (
        <code
          key={idx}
          className="rounded bg-[#f3e7d0]/12 px-1.5 py-0.5 font-mono text-[13px] text-[#e9c982]"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

const HINT_LABEL: Record<HintTier, string> = {
  concept: 'Concept Hint',
  line: 'Line Pointer',
  clue: 'Concrete Clue',
};

export const QuizPanel: React.FC<QuizPanelProps> = ({
  activeFault,
  stage,
  nextHintTier,
  sending,
  lastQuizFeedback,
  lastCodeChoiceFeedback,
  messages,
  onSubmitQuizAnswer,
  onRequestHint,
  onSubmitCodeChoice,
}) => {
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [reasoningText, setReasoningText] = useState('');

  const question = activeFault?.currentQuestion ?? null;
  const faultHints = activeFault
    ? messages.filter((m) => m.kind === 'hint' && m.faultId === activeFault.id)
    : [];

  // Reset local selection whenever a new question arrives
  useEffect(() => {
    setSelectedOption(null);
    setReasoningText('');
  }, [question?.id]);

  if (!activeFault) {
    return null;
  }

  // Stage 3: Faulty-area Code Choice verification
  if (stage === 'code_choice') {
    return (
      <div
        className="flex h-full flex-col overflow-y-auto border-2 border-[#804e30]/85 bg-[#271c14]/78 p-5 text-[#f3e7d0] backdrop-blur-md"
        style={{
          borderRadius: '14px 6px 12px 8px',
          filter: 'drop-shadow(3px 8px 8px #2b1a0c66)',
          fontFamily: "'Zen Kaku Gothic New', sans-serif",
        }}
      >
        <div className="mb-4 flex items-center justify-between border-b border-[#804e30]/40 pb-3">
          <div className="flex items-center gap-2">
            <Wrench className="h-4 w-4 text-[#cb922a]" />
            <span className="text-xs font-bold uppercase tracking-[0.14em] text-[#cb922a]">
              Final Step · Fix the Faulty Area
            </span>
          </div>
          <span className="rounded bg-[#362b24] px-2 py-0.5 font-mono text-[11px] text-[#d6cbb6]">
            {activeFault.quizCorrectCount ?? 0} verified
          </span>
        </div>

        <p className="mb-4 text-sm text-[#d6cbb6]">
          Select the exact patch for lines {activeFault.lineStart}–{activeFault.lineEnd}. Picking a
          flawed option returns you to a targeted check explaining why it breaks.
        </p>

        <CodeChoicePanel
          fault={activeFault}
          submitting={sending}
          lastFeedback={
            lastCodeChoiceFeedback && lastCodeChoiceFeedback.faultId === activeFault.id
              ? lastCodeChoiceFeedback
              : null
          }
          onSubmitChoice={onSubmitCodeChoice}
        />
      </div>
    );
  }

  const handleMcqSubmit = async () => {
    if (!selectedOption || sending) return;
    await onSubmitQuizAnswer({ selectedOptionId: selectedOption });
  };

  const handleReasoningSubmit = async () => {
    if (!reasoningText.trim() || sending) return;
    await onSubmitQuizAnswer({ reasoningText: reasoningText.trim() });
  };

  const handleSkip = async () => {
    if (!question?.canSkip || sending) return;
    await onSubmitQuizAnswer({ skip: true });
  };

  const activeFeedback =
    activeFault.lastQuizFeedback ??
    (lastQuizFeedback && lastQuizFeedback.questionId !== question?.id ? lastQuizFeedback : null);

  return (
    <div
      className="flex h-full flex-col overflow-hidden border-2 border-[#804e30]/85 bg-[#271c14]/78 text-[#f3e7d0] backdrop-blur-md"
      style={{
        borderRadius: '14px 6px 12px 8px',
        filter: 'drop-shadow(3px 8px 8px #2b1a0c66)',
        fontFamily: "'Zen Kaku Gothic New', sans-serif",
      }}
    >
      {/* Top Quiz Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#804e30]/45 bg-[#362b24]/90 px-5 py-3.5">
        <div className="flex flex-col">
          <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#cb922a]">
            {activeFault.topic}
          </span>
          <span
            className="text-base font-bold text-[#f3e7d0]"
            style={{ fontFamily: "'Shippori Mincho', serif" }}
          >
            {activeFault.title}
          </span>
        </div>

        <div className="flex items-center gap-2 text-[11px] font-semibold">
          <span className="rounded-md border border-[#804e30]/60 bg-[#271c14] px-2.5 py-1 text-[#d6cbb6]">
            ✓ {activeFault.quizCorrectCount ?? 0}
          </span>
          {(activeFault.quizWrongCount ?? 0) > 0 && (
            <span className="rounded-md border border-[#804e30]/60 bg-[#4a2620] px-2.5 py-1 text-[#f3d0c8]">
              ↻ {activeFault.quizWrongCount}
            </span>
          )}
        </div>
      </div>

      {/* Scrollable Quiz Body */}
      <div className="flex-1 space-y-4 overflow-y-auto p-5">
        {/* Wrong Code-Choice Bounce Feedback */}
        {lastCodeChoiceFeedback &&
          !lastCodeChoiceFeedback.correct &&
          lastCodeChoiceFeedback.faultId === activeFault.id && (
            <div className="flex items-start gap-2.5 rounded-lg border border-[#804e30] bg-[#4a2620]/70 p-3.5 text-xs leading-relaxed text-[#f7ddd6]">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#cb922a]" />
              <div>
                <span className="mb-1 block font-bold uppercase tracking-wider text-[#f3e7d0]">
                  Flawed fix selected — let&apos;s re-check
                </span>
                {renderInlineFormatted(lastCodeChoiceFeedback.message)}
              </div>
            </div>
          )}

        {/* Previous Answer Feedback */}
        <AnimatePresence mode="wait">
          {activeFeedback && (
            <motion.div
              key={activeFeedback.questionId}
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className={`flex items-start gap-2.5 rounded-lg border p-3.5 text-xs leading-relaxed ${
                activeFeedback.correct
                  ? 'border-emerald-700/60 bg-emerald-950/50 text-emerald-100'
                  : 'border-[#804e30] bg-[#4a2620]/60 text-[#f7ddd6]'
              }`}
            >
              {activeFeedback.correct ? (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
              ) : (
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#cb922a]" />
              )}
              <div>
                <span className="mb-0.5 block font-bold uppercase tracking-wider">
                  {activeFeedback.correct ? 'Good reasoning' : 'Not quite — follow-up ahead'}
                </span>
                <p>{renderInlineFormatted(activeFeedback.explanation)}</p>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Active Question Card */}
        {question && (
          <motion.div
            key={question.id}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35 }}
            className="space-y-4 rounded-xl border border-[#804e30]/70 bg-[#362b24]/65 p-5"
          >
            {/* Stage & Question # */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex items-center gap-1.5 rounded-full border border-[#cb922a]/50 bg-[#cb922a]/12 px-3 py-0.5 text-[11px] font-bold uppercase tracking-wider text-[#e9c982]">
                <Sparkles className="h-3 w-3" />
                <span>{question.stageLabel}</span>
              </div>
              <span className="font-mono text-xs font-medium text-[#d6cbb6]/80">
                Question {question.questionNumber}
              </span>
            </div>

            {/* Prompt */}
            <h2 className="text-[17px] font-semibold leading-snug text-[#f3e7d0]">
              {renderInlineFormatted(question.prompt)}
            </h2>

            {/* MCQ Options */}
            {question.kind === 'mcq' && question.options && (
              <div className="space-y-2.5 pt-1">
                {question.options.map((opt, idx) => {
                  const isSelected = selectedOption === opt.id;
                  const letter = String.fromCharCode(65 + idx);
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={sending}
                      onClick={() => setSelectedOption(opt.id)}
                      className={`flex w-full items-start gap-3 rounded-xl border px-4 py-3 text-left text-sm font-medium transition ${
                        isSelected
                          ? 'border-[#cb922a] bg-[#d6cbb6] text-[#271c14] neo-clay'
                          : 'neo-ink-btn border-[#804e30]/45 bg-[#2d2118] text-[#f3e7d0] hover:border-[#cb922a]/55'
                      }`}
                    >
                      <span
                        className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded font-mono text-xs font-bold ${
                          isSelected
                            ? 'bg-[#362b24] text-[#f3e7d0]'
                            : 'bg-[#362b24] text-[#d6cbb6]'
                        }`}
                      >
                        {letter}
                      </span>
                      <span className="leading-snug">{opt.label}</span>
                    </button>
                  );
                })}

                <div className="flex flex-wrap items-center justify-between gap-3 pt-3">
                  {nextHintTier ? (
                    <button
                      type="button"
                      disabled={sending}
                      onClick={() => void onRequestHint()}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#804e30]/70 bg-[#271c14] px-3 py-2 text-xs font-semibold text-[#d6cbb6] transition hover:border-[#cb922a] hover:text-[#f3e7d0]"
                    >
                      <Lightbulb className="h-3.5 w-3.5 text-[#cb922a]" />
                      <span>{HINT_LABEL[nextHintTier]}</span>
                    </button>
                  ) : (
                    <span />
                  )}

                  <button
                    type="button"
                    disabled={!selectedOption || sending}
                    onClick={() => void handleMcqSubmit()}
                    className="inline-flex items-center gap-2 border border-[#804e30] bg-[#d6cbb6] px-6 py-2.5 text-sm font-bold text-[#271c14] transition hover:bg-[#e3d9c5] disabled:cursor-not-allowed disabled:opacity-45"
                    style={{
                      borderRadius: '5px 8px 5px 7px',
                      filter: 'drop-shadow(2px 4px 5px #00000055)',
                    }}
                  >
                    {sending ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        <span>Checking…</span>
                      </>
                    ) : (
                      <>
                        <span>Submit answer</span>
                        <ArrowRight className="h-4 w-4" />
                      </>
                    )}
                  </button>
                </div>
              </div>
            )}

            {/* Short Written Reasoning Challenge */}
            {question.kind === 'reasoning' && (
              <div className="space-y-3 pt-1">
                <p className="text-xs text-[#d6cbb6]/85">
                  Explain briefly in your own words.
                  {question.canSkip && (
                    <span className="ml-1.5 text-[#cb922a]">
                      (All prior quiz answers were correct — you may skip if you prefer.)
                    </span>
                  )}
                </p>
                <textarea
                  rows={3}
                  value={reasoningText}
                  onChange={(e) => setReasoningText(e.target.value)}
                  placeholder="Write a short explanation of why this bug occurs and how to prevent it…"
                  className="w-full rounded-lg border border-[#804e30]/70 bg-[#271c14] px-3.5 py-2.5 text-sm text-[#f3e7d0] placeholder-[#d6cbb6]/45 focus:border-[#cb922a] focus:outline-none"
                />

                <div className="flex flex-wrap items-center justify-end gap-2.5 pt-1">
                  {question.canSkip && (
                    <button
                      type="button"
                      disabled={sending}
                      onClick={() => void handleSkip()}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#804e30] bg-transparent px-4 py-2 text-xs font-semibold text-[#d6cbb6] transition hover:bg-[#362b24] hover:text-[#f3e7d0]"
                    >
                      <SkipForward className="h-3.5 w-3.5" />
                      <span>Skip</span>
                    </button>
                  )}

                  <button
                    type="button"
                    disabled={!reasoningText.trim() || sending}
                    onClick={() => void handleReasoningSubmit()}
                    className="inline-flex items-center gap-2 border border-[#804e30] bg-[#d6cbb6] px-6 py-2.5 text-sm font-bold text-[#271c14] transition hover:bg-[#e3d9c5] disabled:cursor-not-allowed disabled:opacity-45"
                    style={{ borderRadius: '5px 8px 5px 7px' }}
                  >
                    {sending ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        <span>Checking…</span>
                      </>
                    ) : (
                      <>
                        <span>Submit reasoning</span>
                        <ArrowRight className="h-4 w-4" />
                      </>
                    )}
                  </button>
                </div>
              </div>
            )}
          </motion.div>
        )}

        {/* Revealed Progressive Hints */}
        {faultHints.length > 0 && (
          <div className="space-y-2 pt-1">
            {faultHints.map((h) => (
              <div
                key={h.id}
                className="rounded-lg border border-[#cb922a]/40 bg-[#cb922a]/10 px-3.5 py-2.5 text-xs text-[#f3e7d0]"
              >
                <span className="mb-0.5 block text-[10px] font-bold uppercase tracking-wider text-[#cb922a]">
                  {h.hintTier ? HINT_LABEL[h.hintTier] : 'Hint'}
                </span>
                {renderInlineFormatted(h.content)}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
