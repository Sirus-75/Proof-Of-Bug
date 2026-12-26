import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Loader2,
  ShieldAlert,
  SlidersHorizontal,
} from 'lucide-react';
import type { FaultItem } from '../lib/types';

export interface MasteryCheckViewProps {
  title: string;
  faults: FaultItem[];
  submitting: boolean;
  onBeginReview: (topicMastery: Record<string, number>) => Promise<void> | void;
}

const MASTERY_LABELS: Record<number, string> = {
  1: 'New to it',
  2: 'Learning',
  3: 'Comfortable',
  4: 'Confident',
  5: 'Solid',
};

const SEVERITY_BADGES: Record<FaultItem['severity'], string> = {
  high: 'border-rose-500/35 bg-rose-500/10 text-rose-300',
  medium: 'border-amber-500/35 bg-amber-500/10 text-amber-300',
  low: 'border-sky-500/35 bg-sky-500/10 text-sky-300',
};

export const MasteryCheckView: React.FC<MasteryCheckViewProps> = ({
  title,
  faults,
  submitting,
  onBeginReview,
}) => {
  // Unique topics derived ONLY from detected faults
  const faultTopics = useMemo(() => {
    const seen = new Set<string>();
    const list: string[] = [];
    for (const fault of faults) {
      if (!seen.has(fault.topic)) {
        seen.add(fault.topic);
        list.push(fault.topic);
      }
    }
    return list;
  }, [faults]);

  const [ratings, setRatings] = useState<Record<string, number>>(() => {
    const initial: Record<string, number> = {};
    for (const topic of faultTopics) {
      initial[topic] = 3;
    }
    return initial;
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    await onBeginReview(ratings);
  };

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-1 flex-col px-4 py-8 md:px-6 lg:py-10">
      <div className="mb-6">
        <div className="mb-2.5 inline-flex items-center gap-2 rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-1 text-xs font-medium text-amber-300">
          <ShieldAlert className="h-3.5 w-3.5" />
          <span>
            {faults.length} {faults.length === 1 ? 'Fault' : 'Faults'} Detected in {title}
          </span>
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-50">
          Quick Topic Calibration
        </h1>
        <p className="mt-1 text-sm text-slate-400">
          Rate your current confidence on the flagged topic{faultTopics.length === 1 ? '' : 's'}{' '}
          below so the review adapts to the right starting depth.
        </p>
      </div>

      {/* Compact preview of detected faulty regions */}
      <div className="mb-6 space-y-2.5">
        {faults.map((fault, idx) => (
          <div
            key={fault.id}
            className="overflow-hidden rounded-xl border border-slate-800 bg-[#0F172A]/90"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/80 px-4 py-2.5">
              <div className="flex items-center gap-2">
                <AlertTriangle className="h-3.5 w-3.5 text-amber-400" />
                <span className="font-mono text-[11px] font-semibold text-indigo-300">
                  Fault {idx + 1}
                </span>
                <span className="text-xs font-semibold text-slate-100">{fault.title}</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="rounded bg-slate-800 px-2 py-0.5 font-mono text-[10px] text-slate-300">
                  Lines {fault.lineStart}–{fault.lineEnd}
                </span>
                <span
                  className={`rounded border px-2 py-0.5 text-[10px] font-semibold uppercase ${SEVERITY_BADGES[fault.severity]}`}
                >
                  {fault.severity}
                </span>
              </div>
            </div>
            <pre className="overflow-x-auto bg-[#090D16] px-4 py-2.5 font-mono text-[11px] leading-relaxed text-slate-300">
              {fault.snippet}
            </pre>
          </div>
        ))}
      </div>

      {/* Mastery Rating Form (ONLY on faulty topics) */}
      <form
        onSubmit={handleSubmit}
        className="overflow-hidden rounded-2xl border border-slate-800 bg-[#0F172A]/95 shadow-xl"
      >
        <div className="flex items-center gap-2 border-b border-slate-800 bg-[#0D1320] px-5 py-3.5">
          <SlidersHorizontal className="h-4 w-4 text-indigo-400" />
          <h2 className="text-sm font-semibold text-slate-100">
            Rate Your Mastery on Flagged Topic{faultTopics.length === 1 ? '' : 's'}
          </h2>
        </div>

        <div className="divide-y divide-slate-800/80 px-5">
          {faultTopics.map((topic) => {
            const current = ratings[topic] ?? 3;
            return (
              <div
                key={topic}
                className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <div className="text-sm font-medium text-slate-100">{topic}</div>
                  <div className="text-xs text-slate-500">
                    1 = New to it · 5 = Solid understanding
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  {[1, 2, 3, 4, 5].map((value) => (
                    <button
                      key={value}
                      type="button"
                      onClick={() =>
                        setRatings((prev) => ({
                          ...prev,
                          [topic]: value,
                        }))
                      }
                      className={`h-9 w-9 rounded-lg border font-mono text-xs font-semibold transition ${
                        current === value
                          ? 'border-indigo-500 bg-indigo-500/20 text-indigo-200 ring-1 ring-inset ring-indigo-500/40'
                          : 'border-slate-800 bg-[#0B0F17] text-slate-400 hover:border-slate-700 hover:text-slate-200'
                      }`}
                      title={MASTERY_LABELS[value]}
                    >
                      {value}
                    </button>
                  ))}
                  <span className="ml-2 w-24 text-right text-xs font-medium text-indigo-300">
                    {MASTERY_LABELS[current]}
                  </span>
                </div>
              </div>
            );
          })}
        </div>

        <div className="flex items-center justify-end border-t border-slate-800 bg-[#0D1320] px-5 py-4">
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-500 disabled:opacity-50"
          >
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Starting Review…</span>
              </>
            ) : (
              <>
                <span>Begin Review</span>
                <ArrowRight className="h-4 w-4" />
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
};
