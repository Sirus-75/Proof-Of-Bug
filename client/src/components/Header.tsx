import React from 'react';
import {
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
  const isClean = stage === 'clean';

  return (
    <header
      className="sticky top-0 z-30 flex h-16 w-full shrink-0 items-center justify-between gap-3 border-b border-[#804e30]/70 bg-[#a99478]/92 px-5 backdrop-blur-sm"
      style={{ fontFamily: "'Zen Kaku Gothic New', sans-serif" }}
    >
      {/* Left: Brand + File Context */}
      <div className="flex min-w-0 items-center gap-3">
        <button
          type="button"
          onClick={onLogoClick}
          className="group flex shrink-0 items-center gap-2.5 text-left transition hover:opacity-80"
          title="ProofOfBug"
        >
          <span
            className="text-lg tracking-[0.02em] text-[#271c14]"
            style={{ fontFamily: "'Shippori Mincho', serif", fontWeight: 800 }}
          >
            ProofOfBug
          </span>
        </button>

        {inSession && (
          <>
            <span className="h-5 w-px bg-[#804e30]/50" />
            <div className="flex min-w-0 items-center gap-2">
              <GitPullRequest className="h-4 w-4 shrink-0 text-[#362b24]/75" />
              <span className="max-w-[160px] truncate font-mono text-xs font-semibold text-[#271c14] md:max-w-[260px] lg:max-w-[340px]">
                {displayName}
              </span>
              {language && (
                <span
                  className="hidden border border-[#804e30] bg-[#d6cbb6] px-2 py-0.5 font-mono text-[10px] font-bold uppercase text-[#271c14] md:inline-block"
                  style={{ borderRadius: '4px 6px 4px 5px' }}
                >
                  {language}
                </span>
              )}
            </div>
          </>
        )}
      </div>

      {/* Right: Fault Progress, Depth Pill, Review Trace, End & Clear */}
      <div className="flex shrink-0 items-center gap-2">
        {inSession && isClean && (
          <div
            className="inline-flex items-center gap-1.5 border border-[#804e30] bg-[#362b24] px-3 py-1 text-xs font-semibold text-[#f3e7d0]"
            style={{
              borderRadius: '5px 7px 5px 6px',
              filter: 'drop-shadow(2px 4px 5px #2b1a0c44)',
            }}
          >
            <CheckCircle2 className="h-3.5 w-3.5 text-[#cb922a]" />
            <span>Clean Code</span>
          </div>
        )}

        {inSession && totalFaults && totalFaults > 0 && (
          isApproved ? (
            <div
              className="inline-flex items-center gap-1.5 border border-[#804e30] bg-[#362b24] px-3 py-1 text-xs font-semibold text-[#f3e7d0]"
              style={{
                borderRadius: '5px 7px 5px 6px',
                filter: 'drop-shadow(2px 4px 5px #2b1a0c44)',
              }}
            >
              <CheckCircle2 className="h-3.5 w-3.5 text-[#cb922a]" />
              <span>All {totalFaults} Mastered</span>
            </div>
          ) : currentFaultNumber ? (
            <div
              className="inline-flex items-center gap-1.5 border border-[#804e30] bg-[#d6cbb6] px-3 py-1 text-xs font-semibold text-[#271c14]"
              style={{
                borderRadius: '6px 4px 7px 5px',
                filter: 'drop-shadow(2px 4px 5px #2b1a0c44)',
              }}
            >
              <Layers className="h-3.5 w-3.5 text-[#804e30]" />
              <span>
                Fault {currentFaultNumber} of {totalFaults}
              </span>
            </div>
          ) : null
        )}

        {inSession && depthLevel && (
          <div
            className="hidden items-center gap-1 border border-[#804e30] bg-[#d6cbb6] px-2.5 py-1 text-xs font-semibold text-[#271c14] md:inline-flex"
            style={{ borderRadius: '4px 7px 5px 6px' }}
          >
            <Sparkles className="h-3 w-3 text-[#804e30]" />
            <span>{depthLevel}</span>
          </div>
        )}

        {inSession && (
          <button
            type="button"
            onClick={onToggleTraceDrawer}
            className={`inline-flex items-center gap-1.5 border border-[#804e30] px-3 py-1.5 text-xs font-semibold transition ${
              traceDrawerOpen
                ? 'bg-[#362b24] text-[#f3e7d0]'
                : 'bg-[#d6cbb6] text-[#271c14] hover:bg-[#cfc2a9]'
            }`}
            style={{
              borderRadius: '5px 7px 4px 6px',
              filter: 'drop-shadow(2px 4px 5px #2b1a0c44)',
            }}
            aria-pressed={traceDrawerOpen}
          >
            <Activity className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Review Trace</span>
            {traceCount > 0 && (
              <span
                className={`ml-0.5 rounded px-1.5 py-0.5 font-mono text-[10px] font-bold ${
                  traceDrawerOpen
                    ? 'bg-[#f3e7d0]/15 text-[#f3e7d0]'
                    : 'bg-[#362b24]/15 text-[#271c14]'
                }`}
              >
                {traceCount}
              </span>
            )}
          </button>
        )}

        {inSession && onEndAndClear && (
          <button
            type="button"
            onClick={onEndAndClear}
            className="inline-flex items-center gap-1.5 border border-[#804e30] bg-[#362b24] px-3 py-1.5 text-xs font-semibold text-[#f3e7d0] transition hover:bg-[#271c14]"
            style={{
              borderRadius: '6px 4px 7px 5px',
              filter: 'drop-shadow(2px 4px 5px #2b1a0c44)',
            }}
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
