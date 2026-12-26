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
} from 'lucide-react';
import type { AnalyzeCodeRequest } from '../lib/types';
import { FrogMascot, type FrogMascotState } from '@/components/ui/ai-agent-mascot';

export interface IntakeViewProps {
  analyzing: boolean;
  error: string | null;
  mascotState?: FrogMascotState;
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
  mascotState = 'idle',
  onAnalyze,
  onBackToLanding,
}) => {
  const [title, setTitle] = useState('');
  const [filename, setFilename] = useState('');
  const [code, setCode] = useState('');
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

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
      if (content) setCode(content);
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

  const effectiveMascot: FrogMascotState = analyzing
    ? 'thinking'
    : error
      ? 'limit'
      : code.trim().length > 0
        ? 'working'
        : mascotState;

  return (
    <div
      className="mx-auto flex w-full max-w-[1320px] flex-1 flex-col justify-center px-5 py-8 md:px-8 lg:py-10"
      style={{ fontFamily: "'Zen Kaku Gothic New', sans-serif" }}
    >
      <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12">
        {/* Left column: Calm Wabi-Sabi headline + live 3D Froggy companion */}
        <div className="flex flex-col items-start lg:col-span-4">
          {onBackToLanding && (
            <button
              type="button"
              onClick={onBackToLanding}
              className="mb-5 inline-flex items-center gap-1.5 border border-[#804e30] bg-[#d6cbb6] px-3.5 py-1.5 text-xs font-semibold text-[#271c14] transition hover:bg-[#cfc2a9]"
              style={{
                borderRadius: '5px 7px 4px 6px',
                filter: 'drop-shadow(2px 5px 6px #2b1a0c55)',
              }}
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Back</span>
            </button>
          )}

          <h1
            className="text-3xl leading-[1.12] tracking-[-0.02em] text-[#271c14] sm:text-5xl"
            style={{ fontFamily: "'Shippori Mincho', serif", fontWeight: 800 }}
          >
            Submit your code.
          </h1>
          <p className="mt-4 max-w-sm text-[15px] font-medium leading-relaxed text-[#271c14]/88">
            Write, paste, or drop any source file. The language is detected automatically — no
            setup needed.
          </p>

          {/* 3D Froggy seated directly alongside the code upload area */}
          <div className="mt-6 flex w-full flex-col items-center lg:items-start">
            <div
              className="relative inline-flex flex-col items-center border border-[#804e30] bg-[#d6cbb6] px-5 pb-4 pt-2"
              style={{
                borderRadius: '18px 8px 14px 10px',
                filter: 'drop-shadow(3px 8px 8px #2b1a0c66)',
              }}
            >
              <FrogMascot
                state={effectiveMascot}
                size={190}
                name="Frogurt"
                followPointer
                statusLabels={{
                  idle: 'Waiting for code…',
                  working: 'Ready to inspect',
                  thinking: 'Scanning faults…',
                  done: 'All verified',
                  limit: 'Check error above',
                }}
              />
            </div>
          </div>
        </div>

        {/* Right column: Clay Slab Code Upload & Editor Frame with ONE gold kintsugi mend */}
        <div className="lg:col-span-8">
          {error && (
            <div
              className="mb-4 flex items-center gap-2 border border-[#804e30] bg-[#362b24] px-4 py-3 text-sm font-medium text-[#f3e7d0]"
              style={{
                borderRadius: '6px 8px 5px 7px',
                filter: 'drop-shadow(3px 8px 8px #2b1a0c66)',
              }}
            >
              <AlertCircle className="h-4 w-4 shrink-0 text-[#cb922a]" />
              <span>{error}</span>
            </div>
          )}

          <form
            onSubmit={handleSubmit}
            className="relative flex flex-col overflow-hidden border-2 border-[#804e30] bg-[#d6cbb6]"
            style={{
              borderRadius: '14px 6px 12px 8px',
              filter: 'drop-shadow(3px 8px 8px #2b1a0c66)',
            }}
          >
            {/* Subtle clay surface grain on slab frame (outside the editor text!) */}
            <div
              className="pointer-events-none absolute inset-0 opacity-[0.3] mix-blend-multiply"
              style={{ filter: 'url(#ws-clay)', backgroundColor: '#cbbda2' }}
              aria-hidden="true"
            />

            {/* Sliding transparent mirror sheen across the clay frame edge */}
            <div
              className="pointer-events-none absolute inset-0 z-20 overflow-hidden"
              aria-hidden="true"
            >
              <div
                className="h-full w-1/3 -skew-x-12 animate-[ws-mirror_9s_ease-in-out_infinite]"
                style={{
                  background:
                    'linear-gradient(90deg, transparent 0%, rgba(255,250,240,0.06) 40%, rgba(255,250,240,0.18) 50%, rgba(255,250,240,0.06) 60%, transparent 100%)',
                }}
              />
              <style>{`@keyframes ws-mirror { 0%, 100% { transform: translateX(-120%) skewX(-12deg); opacity: 0; } 25% { opacity: 1; } 55% { transform: translateX(360%) skewX(-12deg); opacity: 0.9; } 70% { opacity: 0; } }`}</style>
            </div>

            {/* Single honest flaw mended in plain sight (#cb922a) on the bottom-right rim */}
            <svg
              viewBox="0 0 120 120"
              className="pointer-events-none absolute bottom-0 right-0 z-20 h-20 w-20"
              aria-hidden="true"
            >
              <path
                d="M 120 18 L 96 48 L 102 76 L 68 120"
                fill="none"
                stroke="#271c14"
                strokeWidth="4.5"
                strokeLinecap="round"
                opacity="0.35"
              />
              <path
                d="M 120 18 L 96 48 L 102 76 L 68 120"
                fill="none"
                stroke="#cb922a"
                strokeWidth="2.4"
                strokeLinecap="round"
              />
            </svg>

            {/* Top Clay Toolbar */}
            <div className="relative z-10 flex flex-wrap items-center justify-between gap-3 border-b border-[#804e30]/60 bg-[#d6cbb6]/90 px-4 py-3">
              <div className="flex min-w-[200px] flex-1 items-center gap-2.5">
                <FileCode2 className="h-4 w-4 shrink-0 text-[#804e30]" />
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Optional title or filename (e.g. Worker.java, cache.py, main.go)"
                  className="w-full max-w-md border border-[#804e30]/65 bg-[#f3e7d0]/85 px-3 py-1.5 text-xs font-medium text-[#271c14] placeholder-[#271c14]/50 focus:border-[#362b24] focus:outline-none"
                  style={{ borderRadius: '5px 7px 4px 6px' }}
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
                  className="inline-flex items-center gap-1.5 border border-[#804e30] bg-[#362b24] px-3.5 py-1.5 text-xs font-semibold text-[#f3e7d0] transition hover:bg-[#271c14]"
                  style={{ borderRadius: '4px 7px 5px 6px' }}
                >
                  <Upload className="h-3.5 w-3.5" />
                  <span>Upload file</span>
                </button>
              </div>
            </div>

            {/* Editable Dark Charcoal Ink Tablet (CodeMirror 6) */}
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
              className={`relative z-10 min-h-[340px] flex-1 overflow-auto bg-[#271c14] transition ${
                isDragging ? 'ring-2 ring-inset ring-[#cb922a]' : ''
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
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-[#271c14]/88 backdrop-blur-sm">
                  <div
                    className="flex flex-col items-center gap-2 border border-dashed border-[#cb922a] bg-[#362b24] px-8 py-6 text-[#f3e7d0]"
                    style={{ borderRadius: '10px 6px 12px 8px' }}
                  >
                    <Upload className="h-6 w-6 text-[#cb922a]" />
                    <span className="text-sm font-semibold">Drop any source file to load it</span>
                  </div>
                </div>
              )}
            </div>

            {/* Footer Clay Bar */}
            <div className="relative z-10 flex flex-col gap-3 border-t border-[#804e30]/60 bg-[#d6cbb6]/90 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-[#271c14]/80">
                <span>Language auto-detected by AI</span>
                {filename && (
                  <>
                    <span className="h-3 w-px bg-[#804e30]/50" />
                    <span className="rounded bg-[#362b24]/12 px-2 py-0.5 font-mono text-[#271c14]">
                      {filename}
                    </span>
                  </>
                )}
              </div>

              <button
                type="submit"
                disabled={!code.trim() || analyzing}
                className="inline-flex items-center justify-center gap-2 border border-[#804e30] bg-[#362b24] px-6 py-2.5 text-sm font-bold tracking-[0.03em] text-[#f3e7d0] transition hover:bg-[#271c14] disabled:cursor-not-allowed disabled:opacity-45"
                style={{
                  borderRadius: '6px 9px 5px 8px',
                  filter: 'drop-shadow(2px 5px 6px #2b1a0c55)',
                }}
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
      </div>
    </div>
  );
};
