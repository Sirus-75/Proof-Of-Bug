import React, { useState } from 'react';
import {
  CheckCircle2,
  Code2,
  Loader2,
  ShieldCheck,
  AlertCircle,
} from 'lucide-react';
import type { CodeChoiceFeedback, CodeChoiceRequest, FaultItem } from '../lib/types';

export interface CodeChoicePanelProps {
  fault: FaultItem;
  submitting: boolean;
  lastFeedback: CodeChoiceFeedback | null;
  onSubmitChoice: (payload: CodeChoiceRequest) => Promise<void> | void;
}

export const CodeChoicePanel: React.FC<CodeChoicePanelProps> = ({
  fault,
  submitting,
  lastFeedback,
  onSubmitChoice,
}) => {
  const [selectedOptionId, setSelectedOptionId] = useState<string | null>(null);
  const [reasoning, setReasoning] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedOptionId || submitting) return;
    await onSubmitChoice({
      selectedOptionId,
      reasoning: reasoning.trim() || undefined,
    });
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="flex flex-col gap-3 rounded-xl border border-violet-500/35 bg-violet-950/20 p-4"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg border border-violet-500/40 bg-violet-500/15 text-violet-300">
            <Code2 className="h-4 w-4" />
          </div>
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-violet-300">
              Verify Safe Fix
            </h3>
            <p className="text-xs text-slate-300">{fault.codeChallenge.prompt}</p>
          </div>
        </div>
      </div>

      {lastFeedback && !lastFeedback.correct && lastFeedback.faultId === fault.id && (
        <div className="flex items-start gap-2 rounded-lg border border-rose-500/35 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-400" />
          <span>{lastFeedback.message}</span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-2.5">
        {fault.codeChallenge.options.map((opt) => {
          const isSelected = selectedOptionId === opt.id;
          const wasWrong = fault.codeChallenge.lastWrongOptionId === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => setSelectedOptionId(opt.id)}
              className={`flex flex-col rounded-lg border p-3 text-left transition ${
                isSelected
                  ? 'border-indigo-500 bg-indigo-500/15 ring-1 ring-inset ring-indigo-500/40'
                  : wasWrong
                  ? 'border-rose-500/30 bg-rose-500/5 hover:border-rose-500/50'
                  : 'border-slate-800 bg-[#0B0F17] hover:border-slate-700'
              }`}
            >
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-200">{opt.label}</span>
                {isSelected ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-indigo-400" />
                ) : wasWrong ? (
                  <span className="rounded bg-rose-500/15 px-1.5 py-0.5 text-[10px] font-medium text-rose-300">
                    Tried
                  </span>
                ) : (
                  <span className="h-3.5 w-3.5 rounded-full border border-slate-600" />
                )}
              </div>
              <pre className="w-full overflow-x-auto rounded bg-black/45 p-2 font-mono text-[11px] leading-relaxed text-slate-300">
                {opt.code}
              </pre>
            </button>
          );
        })}
      </div>

      <div>
        <label
          htmlFor={`why-${fault.id}`}
          className="mb-1 block text-[11px] font-medium text-slate-400"
        >
          Why does this work? <span className="text-slate-600">(optional)</span>
        </label>
        <input
          id={`why-${fault.id}`}
          type="text"
          value={reasoning}
          onChange={(e) => setReasoning(e.target.value)}
          placeholder="Briefly state why this fix avoids the runtime fault..."
          className="w-full rounded-lg border border-slate-800 bg-[#0B0F17] px-3 py-2 text-xs text-slate-100 placeholder-slate-500 focus:border-indigo-500/60 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
        />
      </div>

      <button
        type="submit"
        disabled={!selectedOptionId || submitting}
        className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-45"
      >
        {submitting ? (
          <>
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
            <span>Verifying…</span>
          </>
        ) : (
          <>
            <ShieldCheck className="h-4 w-4" />
            <span>Submit Fix Choice</span>
          </>
        )}
      </button>
    </form>
  );
};
