import React from 'react';
import {
  CheckCircle2,
  Download,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  MessageSquareCode,
  Code2,
  FileJson,
  FileText,
  Trash2,
} from 'lucide-react';
import type { KnowledgeReceipt } from '../lib/types';

export interface ReceiptViewProps {
  receipt: KnowledgeReceipt;
  onDownloadReceipt: (format: 'json' | 'md') => void;
  onStartNewReview: () => void;
}

export const ReceiptView: React.FC<ReceiptViewProps> = ({
  receipt,
  onDownloadReceipt,
  onStartNewReview,
}) => {
  return (
    <div className="mx-auto flex w-full max-w-4xl flex-1 flex-col px-4 py-8 md:px-6 lg:py-10">
      <div className="overflow-hidden rounded-2xl border border-emerald-500/30 bg-[#0F172A] shadow-emeraldGlow">
        {/* Header Banner */}
        <div className="flex flex-col gap-4 border-b border-slate-800 bg-gradient-to-r from-emerald-950/50 via-[#0F172A] to-indigo-950/40 px-6 py-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-emerald-500/40 bg-emerald-500/15 text-emerald-300">
              <ShieldCheck className="h-6 w-6" strokeWidth={2.2} />
            </div>
            <div>
              <div className="mb-1.5 flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/35 bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-emerald-300">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Merge Approved
                </span>
                {receipt.dataClearedOnServer && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-slate-700 bg-slate-800/80 px-2.5 py-0.5 text-[10px] font-medium text-slate-300">
                    <Trash2 className="h-3 w-3 text-emerald-400" />
                    Session data cleared from server
                  </span>
                )}
              </div>
              <h1 className="text-xl font-bold tracking-tight text-slate-50 md:text-2xl">
                {receipt.filename || receipt.title}
              </h1>
              <p className="mt-0.5 text-xs text-slate-400">
                Receipt <span className="font-mono text-slate-300">#{receipt.id}</span> ·{' '}
                {receipt.language} · {new Date(receipt.approvedAt).toLocaleString()}
              </p>
            </div>
          </div>

          <div className="flex flex-col items-start sm:items-end">
            <span className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
              Mastery Score
            </span>
            <span className="font-mono text-3xl font-bold text-emerald-400">
              {receipt.masteryScore}
              <span className="text-base font-medium text-slate-500">/100</span>
            </span>
          </div>
        </div>

        {/* Summary Metrics */}
        <div className="grid grid-cols-2 divide-x divide-y divide-slate-800 border-b border-slate-800 sm:grid-cols-4 sm:divide-y-0">
          <div className="flex flex-col gap-1 p-4">
            <span className="flex items-center gap-1.5 text-[11px] font-medium text-slate-400">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
              Faults Mastered
            </span>
            <span className="font-mono text-lg font-semibold text-slate-100">
              {receipt.faultsMastered.length}
            </span>
          </div>
          <div className="flex flex-col gap-1 p-4">
            <span className="flex items-center gap-1.5 text-[11px] font-medium text-slate-400">
              <MessageSquareCode className="h-3.5 w-3.5 text-indigo-400" />
              Questions Answered
            </span>
            <span className="font-mono text-lg font-semibold text-slate-100">
              {receipt.totalQuestions}
            </span>
          </div>
          <div className="flex flex-col gap-1 p-4">
            <span className="flex items-center gap-1.5 text-[11px] font-medium text-slate-400">
              <Code2 className="h-3.5 w-3.5 text-violet-400" />
              Choices Verified
            </span>
            <span className="font-mono text-lg font-semibold text-slate-100">
              {receipt.totalCodeChoicesVerified}
            </span>
          </div>
          <div className="flex flex-col gap-1 p-4">
            <span className="flex items-center gap-1.5 text-[11px] font-medium text-slate-400">
              <Sparkles className="h-3.5 w-3.5 text-sky-400" />
              Depth Reached
            </span>
            <span className="text-lg font-semibold text-slate-100">
              {receipt.highestDepthReached}
            </span>
          </div>
        </div>

        {/* Fault-by-Fault Breakdown */}
        <div className="space-y-4 p-6">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Verified Fault Breakdown
          </h2>

          <div className="space-y-2.5">
            {receipt.faultsMastered.map((fault, idx) => (
              <div
                key={fault.id}
                className="flex flex-col gap-2 rounded-xl border border-slate-800 bg-[#0B0F17] p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex items-start gap-3">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-[11px] text-indigo-300">
                        Fault {idx + 1}
                      </span>
                      <span className="text-sm font-semibold text-slate-100">{fault.title}</span>
                      <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] text-slate-300">
                        {fault.topic}
                      </span>
                    </div>
                    <p className="mt-0.5 font-mono text-[11px] text-slate-500">
                      Lines {fault.lineStart}–{fault.lineEnd} · Depth: {fault.escalationLevel}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-400 sm:justify-end">
                  <span className="rounded border border-slate-800 bg-[#0F172A] px-2 py-0.5 font-mono">
                    {fault.questionCount} Qs
                  </span>
                  <span className="rounded border border-slate-800 bg-[#0F172A] px-2 py-0.5 font-mono">
                    {fault.codeChoiceAttempts} choice {fault.codeChoiceAttempts === 1 ? 'try' : 'tries'}
                  </span>
                  {fault.misconceptionsResolved > 0 && (
                    <span className="rounded border border-emerald-500/25 bg-emerald-500/10 px-2 py-0.5 font-mono text-emerald-300">
                      {fault.misconceptionsResolved} resolved
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>

          {/* Actions */}
          <div className="flex flex-col gap-3 border-t border-slate-800 pt-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => onDownloadReceipt('md')}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3.5 py-2 text-xs font-medium text-slate-100 transition hover:border-slate-600 hover:bg-slate-700"
              >
                <FileText className="h-3.5 w-3.5 text-indigo-400" />
                <Download className="h-3.5 w-3.5" />
                <span>Download Markdown</span>
              </button>
              <button
                type="button"
                onClick={() => onDownloadReceipt('json')}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-medium text-slate-300 transition hover:border-slate-600 hover:bg-slate-800 hover:text-white"
              >
                <FileJson className="h-3.5 w-3.5 text-sky-400" />
                <span>Download JSON</span>
              </button>
            </div>

            <button
              type="button"
              onClick={onStartNewReview}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-indigo-500"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Start New Review</span>
            </button>
          </div>
        </div>
      </div>

      <p className="mt-4 text-center text-xs text-slate-500">{receipt.tagline}</p>
    </div>
  );
};
