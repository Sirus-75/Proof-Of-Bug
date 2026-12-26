import React, { useMemo } from 'react';
import CodeMirror from '@uiw/react-codemirror';
import { python } from '@codemirror/lang-python';
import { javascript } from '@codemirror/lang-javascript';
import { oneDark } from '@codemirror/theme-one-dark';
import { Decoration, EditorView } from '@codemirror/view';
import { RangeSetBuilder } from '@codemirror/state';
import {
  CheckCircle2,
  Circle,
  Code2,
  AlertTriangle,
  Sparkles,
  Terminal,
  Loader2,
} from 'lucide-react';
import type { FaultItem, Language } from '../lib/types';

export interface CodePanelProps {
  language: Language;
  originalCode: string;
  faults: FaultItem[];
  currentFaultIndex: number;
  runningTool: boolean;
  onRunTrace: () => void;
}

function createRangeHighlightExtension(lineStart: number, lineEnd: number) {
  const lineDeco = Decoration.line({ class: 'cm-suspicious-line' });

  return EditorView.decorations.compute(['doc'], (state) => {
    const builder = new RangeSetBuilder<Decoration>();
    const start = Math.max(1, lineStart);
    const end = Math.min(state.doc.lines, Math.max(start, lineEnd));
    for (let ln = start; ln <= end; ln++) {
      const line = state.doc.line(ln);
      builder.add(line.from, line.from, lineDeco);
    }
    return builder.finish();
  });
}

function renderFaultStatusIcon(status: FaultItem['status']) {
  switch (status) {
    case 'mastered':
      return <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />;
    case 'code_choice':
      return <Code2 className="h-3.5 w-3.5 text-violet-400" />;
    case 'active':
      return <AlertTriangle className="h-3.5 w-3.5 text-amber-400" />;
    default:
      return <Circle className="h-3 w-3 text-slate-600" />;
  }
}

export const CodePanel: React.FC<CodePanelProps> = ({
  language,
  originalCode,
  faults,
  currentFaultIndex,
  runningTool,
  onRunTrace,
}) => {
  const activeFault = faults[currentFaultIndex] ?? faults[0];

  const langExtension = useMemo(() => {
    if (language === 'python') return python();
    if (language === 'typescript') return javascript({ typescript: true, jsx: true });
    return javascript({ typescript: false, jsx: true });
  }, [language]);

  const extensions = useMemo(() => {
    const list = [langExtension, EditorView.editable.of(false)];
    if (activeFault) {
      list.push(createRangeHighlightExtension(activeFault.lineStart, activeFault.lineEnd));
    }
    return list;
  }, [langExtension, activeFault?.lineStart, activeFault?.lineEnd]);

  return (
    <section className="glass-board flex h-full min-h-0 flex-col overflow-hidden rounded-xl border border-slate-700/70 bg-[#0B101B]/78 backdrop-blur-md">
      {/* Fault Chips Strip */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-slate-800/70 bg-[#0F172A]/72 px-3.5 py-2.5">
        <div className="flex flex-wrap items-center gap-1.5">
          {faults.map((fault, idx) => {
            const isCurrent = idx === currentFaultIndex && fault.status !== 'mastered';
            return (
              <div
                key={fault.id}
                className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-[11px] font-medium transition ${
                  fault.status === 'mastered'
                    ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                    : fault.status === 'code_choice'
                    ? 'border-violet-500/40 bg-violet-500/15 text-violet-200'
                    : isCurrent
                    ? 'border-amber-500/40 bg-amber-500/10 text-amber-200'
                    : 'border-slate-800 bg-slate-900/70 text-slate-400'
                }`}
                title={`${fault.title} (Lines ${fault.lineStart}–${fault.lineEnd})`}
              >
                {renderFaultStatusIcon(fault.status)}
                <span>Fault {idx + 1}</span>
              </div>
            );
          })}
        </div>

        <button
          type="button"
          onClick={onRunTrace}
          disabled={runningTool}
          className="inline-flex items-center gap-1.5 rounded-md border border-slate-700 bg-slate-800/80 px-2.5 py-1 text-[11px] font-medium text-slate-200 transition hover:border-slate-600 hover:bg-slate-700 disabled:opacity-50"
          title="Execute runtime trace in browser sandbox"
        >
          {runningTool ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin text-sky-400" />
          ) : (
            <Terminal className="h-3.5 w-3.5 text-sky-400" />
          )}
          <span>Trace</span>
        </button>
      </div>

      {/* Active Fault Banner */}
      {activeFault && (
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-slate-800/80 bg-amber-500/5 px-4 py-2 text-xs">
          <div className="flex items-center gap-2 min-w-0">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-400" />
            <span className="truncate font-semibold text-slate-100">{activeFault.title}</span>
            <span className="hidden rounded bg-slate-800 px-1.5 py-0.5 text-[10px] font-medium text-slate-300 sm:inline-block">
              {activeFault.topic}
            </span>
          </div>
          <div className="flex shrink-0 items-center gap-2 font-mono text-[11px] text-amber-300">
            <span>
              Lines {activeFault.lineStart}–{activeFault.lineEnd}
            </span>
            <span className="inline-flex items-center gap-1 rounded border border-indigo-500/25 bg-indigo-500/10 px-1.5 py-0.5 font-sans text-[10px] text-indigo-300">
              <Sparkles className="h-3 w-3" />
              {activeFault.escalationLevel}
            </span>
          </div>
        </div>
      )}

      {/* Read-only CodeMirror Viewer */}
      <div className="min-h-0 flex-1 overflow-auto">
        <CodeMirror
          value={originalCode}
          height="100%"
          theme={oneDark}
          extensions={extensions}
          editable={false}
          basicSetup={{
            lineNumbers: true,
            foldGutter: false,
            highlightActiveLine: false,
          }}
        />
      </div>

      {/* Bottom Legend */}
      <div className="flex shrink-0 items-center justify-between border-t border-slate-800/80 bg-[#0F172A]/90 px-4 py-2 text-[11px] text-slate-400">
        <span>Read-only inspection view · Highlighted region marks the active fault</span>
        <span className="font-mono uppercase text-slate-500">{language}</span>
      </div>
    </section>
  );
};
