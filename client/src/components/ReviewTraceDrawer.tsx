import React from 'react';
import {
  X,
  Activity,
  Eye,
  AlertTriangle,
  Zap,
  Wrench,
  Target,
  CheckCircle2,
} from 'lucide-react';
import type { TraceEntry } from '../lib/types';

export interface ReviewTraceDrawerProps {
  open: boolean;
  onClose: () => void;
  traceHistory: TraceEntry[];
}

export const ReviewTraceDrawer: React.FC<ReviewTraceDrawerProps> = ({
  open,
  onClose,
  traceHistory,
}) => {
  if (!open) return null;

  return (
    <>
      <div
        className="fixed inset-0 z-40 bg-black/40 backdrop-blur-[1px] lg:hidden"
        onClick={onClose}
        aria-hidden="true"
      />

      <aside
        className="fixed bottom-0 right-0 top-14 z-50 flex w-full max-w-md flex-col border-l border-slate-800 bg-[#0D1320] shadow-2xl"
        aria-label="Review Trace Drawer"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3">
          <div className="flex items-center gap-2">
            <Activity className="h-4 w-4 text-indigo-400" />
            <div>
              <h2 className="text-sm font-semibold text-slate-100">Review Trace</h2>
              <p className="text-[11px] text-slate-500">
                Live reasoning loop · {traceHistory.length}{' '}
                {traceHistory.length === 1 ? 'entry' : 'entries'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-800 hover:text-slate-100"
            aria-label="Close Review Trace drawer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Entries */}
        <div className="flex-1 overflow-y-auto p-4">
          {traceHistory.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center rounded-xl border border-dashed border-slate-800 px-6 py-10 text-center">
              <Activity className="mb-2 h-6 w-6 text-slate-600" />
              <p className="text-sm font-medium text-slate-400">No trace entries yet</p>
              <p className="mt-1 text-xs text-slate-500">
                Begin answering review questions to inspect observations, misconceptions, actions,
                and depth transitions in real time.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {[...traceHistory].reverse().map((entry) => (
                <div
                  key={entry.id}
                  className="rounded-xl border border-slate-800/90 bg-[#0B0F17] p-3.5 text-xs shadow-sm"
                >
                  <div className="mb-2.5 flex items-center justify-between gap-2 border-b border-slate-800/70 pb-2">
                    <div className="flex items-center gap-2">
                      <span className="rounded border border-indigo-500/30 bg-indigo-500/10 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-indigo-300">
                        {entry.depthLevel}
                      </span>
                      {entry.faultTitle && (
                        <span className="truncate max-w-[170px] text-[11px] font-medium text-slate-300">
                          {entry.faultTitle}
                        </span>
                      )}
                    </div>
                    <span className="font-mono text-[10px] text-slate-500">
                      {new Date(entry.timestamp).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                        second: '2-digit',
                      })}
                    </span>
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-start gap-2">
                      <Eye className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-500" />
                      <div>
                        <span className="font-medium text-slate-400">Observation: </span>
                        <span className="text-slate-200">{entry.observation}</span>
                      </div>
                    </div>

                    <div className="flex items-start gap-2">
                      <AlertTriangle
                        className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${
                          entry.detectedMisconception ? 'text-amber-400' : 'text-slate-600'
                        }`}
                      />
                      <div>
                        <span className="font-medium text-slate-400">Misconception: </span>
                        {entry.detectedMisconception ? (
                          <span className="text-amber-300">{entry.detectedMisconception}</span>
                        ) : (
                          <span className="italic text-slate-500">None detected</span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-start gap-2">
                      <Zap className="mt-0.5 h-3.5 w-3.5 shrink-0 text-indigo-400" />
                      <div>
                        <span className="font-medium text-slate-400">Action: </span>
                        <span className="font-mono text-indigo-300">{entry.action}</span>
                      </div>
                    </div>

                    {entry.toolUsed && (
                      <div className="flex items-start gap-2">
                        <Wrench className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sky-400" />
                        <div>
                          <span className="font-medium text-slate-400">Tool: </span>
                          <span className="font-mono text-sky-300">{entry.toolUsed}</span>
                        </div>
                      </div>
                    )}

                    <div className="flex items-start gap-2">
                      <Target className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
                      <div>
                        <span className="font-medium text-slate-400">Objective: </span>
                        <span className="text-slate-300">{entry.objective}</span>
                      </div>
                    </div>
                  </div>

                  {entry.conceptsUnlocked.length > 0 && (
                    <div className="mt-2.5 flex flex-wrap gap-1.5 border-t border-slate-800/70 pt-2">
                      {entry.conceptsUnlocked.map((c) => (
                        <span
                          key={c}
                          className="inline-flex items-center gap-1 rounded bg-emerald-500/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-emerald-300"
                        >
                          <CheckCircle2 className="h-3 w-3" />
                          {c}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </aside>
    </>
  );
};
