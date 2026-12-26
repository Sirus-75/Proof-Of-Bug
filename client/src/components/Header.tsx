import React from 'react';
import {
  ShieldCheck,
  Activity,
  GitPullRequest,
  Trash2,
  Sparkles,
  CheckCircle2,
  Layers,
} from 'lucide-react';
import type { DepthLevel, Language, SessionStage } from '../lib/types';

export interface HeaderProps {
  title?: string;
  filename?: string;
  language?: Language;
  stage?: SessionStage;
  currentFaultNumber?: number;
  totalFaults?: number;
  depthLevel?: DepthLevel;
  traceCount?: number;
  traceDrawerOpen: boolean;
  onToggleTraceDrawer: () => void;
  onEndAndClear?: () => void;
  onLogoClick?: () => void;
}

const DEPTH_STYLES: Record<DepthLevel, string> = {
  Foundational: 'bg-sky-500/10 text-sky-300 border-sky-500/25',
  Intermediate: 'bg-indigo-500/10 text-indigo-300 border-indigo-500/25',
  Advanced: 'bg-violet-500/10 text-violet-300 border-violet-500/25',
};

export const Header: React.FC<HeaderProps> = ({
  title,
  filename,
  language,
  stage,
  currentFaultNumber,
  totalFaults,
  depthLevel,
  traceCount = 0,
  traceDrawerOpen,
  onToggleTraceDrawer,
  onEndAndClear,
  onLogoClick,
}) => {
  const inSession = Boolean(title);
  const displayName = filename || title;
  const isApproved = stage === 'approved';

  return (
    <header className="sticky top-0 z-30 flex h-14 w-full shrink-0 items-center justify-between gap-3 border-b border-slate-800/90 bg-[#0B0F17]/95 px-4 backdrop-blur-md">
      {/* Left: Brand + File Context */}
      <div className="flex min-w-0 items-center gap-3">
        <button
          type="button"
          onClick={onLogoClick}
          className="group flex shrink-0 items-center gap-2.5 rounded-lg pr-1 text-left transition hover:opacity-90"
          title="ProofOfBug"
        >
          <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-indigo-500/30 bg-indigo-500/15 text-indigo-400 shadow-sm transition group-hover:border-indigo-400/50">
            <ShieldCheck className="h-4.5 w-4.5" strokeWidth={2.2} />
          </div>
          <span className="text-[14px] font-semibold tracking-tight text-slate-100">
            Proof<span className="text-indigo-400">OfBug</span>
          </span>
        </button>

        {inSession && (
          <>
            <span className="h-5 w-px bg-slate-800" />
            <div className="flex min-w-0 items-center gap-2">
              <GitPullRequest className="h-4 w-4 shrink-0 text-slate-500" />
              <span className="truncate font-mono text-xs font-medium text-slate-200 max-w-[160px] md:max-w-[260px] lg:max-w-[340px]">
                {displayName}
              </span>
              {language && (
                <span className="hidden rounded border border-slate-700/80 bg-slate-800/70 px-1.5 py-0.5 font-mono text-[10px] font-medium uppercase text-slate-400 md:inline-block">
                  {language === 'python' ? 'PY' : language === 'typescript' ? 'TS' : 'JS'}
                </span>
              )}
            </div>
          </>
        )}
      </div>

      {/* Right: Fault Progress, Depth Pill, Review Trace, End & Clear */}
      <div className="flex shrink-0 items-center gap-2">
        {inSession && totalFaults && totalFaults > 0 && (
          isApproved ? (
            <div className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/35 bg-emerald-500/15 px-2.5 py-1 text-xs font-medium text-emerald-300">
              <CheckCircle2 className="h-3.5 w-3.5" />
              <span>All {totalFaults} Mastered</span>
            </div>
          ) : currentFaultNumber ? (
            <div className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-1 text-xs font-medium text-amber-300">
              <Layers className="h-3.5 w-3.5" />
              <span>
                Fault {currentFaultNumber} of {totalFaults}
              </span>
            </div>
          ) : null
        )}

        {inSession && depthLevel && (
          <div
            className={`hidden items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-medium md:inline-flex ${DEPTH_STYLES[depthLevel]}`}
          >
            <Sparkles className="h-3 w-3" />
            <span>{depthLevel}</span>
          </div>
        )}

        {inSession && (
          <button
            type="button"
            onClick={onToggleTraceDrawer}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
              traceDrawerOpen
                ? 'border-indigo-500/50 bg-indigo-500/15 text-indigo-200'
                : 'border-slate-800 bg-slate-900/80 text-slate-300 hover:border-slate-700 hover:bg-slate-800 hover:text-white'
            }`}
            aria-pressed={traceDrawerOpen}
          >
            <Activity className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Review Trace</span>
            {traceCount > 0 && (
              <span className="ml-0.5 rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-indigo-300">
                {traceCount}
              </span>
            )}
          </button>
        )}

        {inSession && onEndAndClear && (
          <button
            type="button"
            onClick={onEndAndClear}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-900/70 px-2.5 py-1.5 text-xs font-medium text-slate-300 transition hover:border-rose-500/40 hover:bg-rose-500/10 hover:text-rose-300"
            title="End session and immediately clear data from the server"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">End &amp; Clear</span>
          </button>
        )}
      </div>
    </header>
  );
};
