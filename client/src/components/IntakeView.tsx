import React, { useMemo, useRef, useState } from 'react';
import CodeMirror from '@uiw/react-codemirror';
import { python } from '@codemirror/lang-python';
import { javascript } from '@codemirror/lang-javascript';
import { oneDark } from '@codemirror/theme-one-dark';
import {
  Upload,
  Sparkles,
  Loader2,
  AlertCircle,
  FileCode2,
  ArrowLeft,
  Wand2,
} from 'lucide-react';
import type { AnalyzeCodeRequest } from '../lib/types';

export interface IntakeViewProps {
  analyzing: boolean;
  error: string | null;
  onAnalyze: (payload: AnalyzeCodeRequest) => Promise<void> | void;
  onBackToLanding?: () => void;
}

const ACCEPTED_EXTENSIONS =
  '.py,.js,.ts,.jsx,.tsx,.mjs,.cjs,.java,.c,.h,.cpp,.cc,.cxx,.hpp,.cs,.go,.rs,.rb,.php,.swift,.kt,.sql,.sh,.bash,.html,.css,.scss,.dart,.scala,.r,.lua,.txt';

function pickHighlightHint(filename: string, code: string): 'python' | 'js' | 'ts' | 'plain' {
  const ext = filename.split('.').pop()?.toLowerCase();
  if (ext === 'py') return 'python';
  if (ext === 'ts' || ext === 'tsx') return 'ts';
  if (ext === 'js' || ext === 'jsx' || ext === 'mjs' || ext === 'cjs') return 'js';
  if (/\bdef\s+\w+\s*\(.*\)\s*:/m.test(code)) return 'python';
  if (/:\s*(string|number|boolean|any|unknown|void)\b/.test(code) || /\binterface\s+\w+/.test(code)) return 'ts';
  if (/\b(const|let|var|function|console\.log)\b/.test(code)) return 'js';
  return 'plain';
}

export const IntakeView: React.FC<IntakeViewProps> = ({
  analyzing,
  error,
  onAnalyze,
  onBackToLanding,
}) => {
  const [title, setTitle] = useState('');
  const [filename, setFilename] = useState('');
  const [code, setCode] = useState('');
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Subtle editor syntax highlight only — the AI backend auto-detects the canonical language
  const langExtension = useMemo(() => {
    const hint = pickHighlightHint(filename, code);
    if (hint === 'python') return [python()];
    if (hint === 'ts') return [javascript({ typescript: true, jsx: true })];
    if (hint === 'js') return [javascript({ typescript: false, jsx: true })];
    return [];
  }, [filename, code]);

  const loadFile = (file: File) => {
    setFilename(file.name);
    if (!title.trim()) {
      setTitle(file.name);
    }
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      if (content) {
        setCode(content);
      }
    };
    reader.readAsText(file);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) loadFile(file);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) loadFile(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim() || analyzing) return;
    await onAnalyze({
      code,
      title: title.trim() || filename || 'Code Review',
      filename: filename || undefined,
    });
  };

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col px-4 py-8 md:px-6 lg:py-10">
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          {onBackToLanding && (
            <button
              type="button"
              onClick={onBackToLanding}
              className="mb-2 inline-flex items-center gap-1 text-xs font-medium text-slate-400 transition hover:text-slate-200"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Back</span>
            </button>
          )}
          <h1 className="text-2xl font-bold tracking-tight text-slate-50">
            Submit Code for Review
          </h1>
          <p className="mt-1 text-sm text-slate-300/80">
            Write, paste, or drop any source file. The AI automatically detects the language and
            uncovers underlying faults.
          </p>
        </div>

        <div className="inline-flex items-center gap-1.5 self-start rounded-full border border-indigo-400/25 bg-indigo-500/10 px-3 py-1 text-[11px] font-medium text-indigo-200 backdrop-blur sm:self-auto">
          <Wand2 className="h-3.5 w-3.5 text-indigo-300" />
          <span>Auto-detect language</span>
        </div>
      </div>

      {error && (
        <div className="mb-5 flex items-center gap-2 rounded-xl border border-rose-500/35 bg-rose-500/10 px-4 py-3 text-sm text-rose-200 backdrop-blur">
          <AlertCircle className="h-4 w-4 shrink-0 text-rose-400" />
          <span>{error}</span>
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="flex flex-1 flex-col overflow-hidden rounded-3xl border border-white/10 bg-[#0D111C]/75 shadow-[0_24px_80px_-20px_rgba(0,0,0,0.7)] backdrop-blur-xl"
      >
        {/* Top Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 bg-white/[0.02] px-4 py-3">
          <div className="flex min-w-[200px] flex-1 items-center gap-2.5">
            <FileCode2 className="h-4 w-4 shrink-0 text-violet-300" />
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Optional title or filename (e.g. Worker.java, cache.py, server.go)"
              className="w-full max-w-md rounded-xl border border-white/10 bg-black/30 px-3 py-1.5 text-xs text-slate-100 placeholder-slate-400 focus:border-violet-400/60 focus:outline-none focus:ring-2 focus:ring-violet-500/20"
            />
          </div>

          <div className="flex items-center gap-2.5">
            <input
              ref={fileInputRef}
              type="file"
              accept={ACCEPTED_EXTENSIONS}
              onChange={handleFileChange}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.06] px-3.5 py-1.5 text-xs font-medium text-slate-100 transition hover:border-violet-400/45 hover:bg-white/[0.12]"
            >
              <Upload className="h-3.5 w-3.5 text-violet-300" />
              <span>Upload file</span>
            </button>
          </div>
        </div>

        {/* Editable CodeMirror Workspace with Drag & Drop */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          className={`relative min-h-[340px] flex-1 overflow-auto transition ${
            isDragging ? 'bg-violet-950/25 ring-2 ring-inset ring-violet-400' : ''
          }`}
        >
          <CodeMirror
            value={code}
            height="100%"
            minHeight="340px"
            theme={oneDark}
            extensions={langExtension}
            onChange={setCode}
            placeholder="Paste or write code in any language — Python, JavaScript, TypeScript, Java, C++, Go, Rust, Ruby, PHP, SQL, Bash…"
            basicSetup={{
              lineNumbers: true,
              foldGutter: false,
              highlightActiveLine: true,
              bracketMatching: true,
              closeBrackets: true,
              autocompletion: true,
            }}
          />

          {isDragging && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-[#090B14]/80 backdrop-blur-sm">
              <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-violet-400 bg-violet-500/10 px-8 py-6 text-violet-200">
                <Upload className="h-6 w-6" />
                <span className="text-sm font-medium">Drop any source file to load it</span>
              </div>
            </div>
          )}
        </div>

        {/* Footer Action Bar */}
        <div className="flex flex-col gap-3 border-t border-white/10 bg-white/[0.02] px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
            <span>Flexible multi-language review — no manual selection needed</span>
            {filename && (
              <>
                <span className="h-3 w-px bg-white/15" />
                <span className="rounded-md bg-white/[0.06] px-2 py-0.5 font-mono text-slate-200">
                  {filename}
                </span>
              </>
            )}
          </div>

          <button
            type="submit"
            disabled={!code.trim() || analyzing}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-500 via-violet-500 to-fuchsia-500 px-6 py-2.5 text-sm font-semibold text-white shadow-[0_8px_28px_-6px_rgba(124,58,237,0.65)] transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-45"
          >
            {analyzing ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Analyzing Code…</span>
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" />
                <span>Analyze Code</span>
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
};
