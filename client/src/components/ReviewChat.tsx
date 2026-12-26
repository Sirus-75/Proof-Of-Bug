import React, { useEffect, useRef, useState } from 'react';
import {
  Send,
  Lightbulb,
  CheckCircle2,
  Circle,
  Terminal,
  Sparkles,
  AlertCircle,
  Loader2,
  MessageSquareCode,
  Code2,
} from 'lucide-react';
import type {
  ChatMessage,
  CodeChoiceFeedback,
  CodeChoiceRequest,
  FaultItem,
  HintTier,
  SessionStage,
} from '../lib/types';
import { CodeChoicePanel } from './CodeChoicePanel';

export interface ReviewChatProps {
  messages: ChatMessage[];
  activeFault: FaultItem | null;
  stage: SessionStage;
  nextHintTier: HintTier | null;
  sending: boolean;
  runningTool: boolean;
  lastCodeChoiceFeedback: CodeChoiceFeedback | null;
  onSendMessage: (text: string) => Promise<void> | void;
  onRequestHint: () => Promise<void> | void;
  onSubmitCodeChoice: (payload: CodeChoiceRequest) => Promise<void> | void;
}

const HINT_TIER_LABELS: Record<HintTier, string> = {
  concept: 'Concept Hint',
  line: 'Line Hint',
  clue: 'Direct Clue',
};

function getMessageStyle(msg: ChatMessage): {
  wrapper: string;
  badge?: { label: string; className: string; icon: React.ReactNode };
} {
  if (msg.role === 'user') {
    return {
      wrapper:
        'ml-auto max-w-[88%] rounded-xl rounded-br-sm border border-indigo-500/30 bg-indigo-600/20 text-slate-100',
    };
  }

  switch (msg.kind) {
    case 'hint':
      return {
        wrapper:
          'mr-auto max-w-[92%] rounded-xl rounded-bl-sm border border-sky-500/35 bg-sky-500/10 text-sky-50',
        badge: {
          label: msg.hintTier ? HINT_TIER_LABELS[msg.hintTier] : 'Hint',
          className: 'bg-sky-500/20 text-sky-300 border-sky-500/30',
          icon: <Lightbulb className="h-3 w-3" />,
        },
      };
    case 'evidence':
      return {
        wrapper:
          'mr-auto max-w-[92%] rounded-xl rounded-bl-sm border border-cyan-500/30 bg-cyan-950/40 text-slate-100',
        badge: {
          label: 'Runtime Evidence',
          className: 'bg-cyan-500/20 text-cyan-300 border-cyan-500/30',
          icon: <Terminal className="h-3 w-3" />,
        },
      };
    case 'escalation':
      return {
        wrapper:
          'mr-auto max-w-[92%] rounded-xl rounded-bl-sm border border-indigo-500/35 bg-indigo-500/10 text-indigo-50',
        badge: {
          label: 'Deeper Inquiry',
          className: 'bg-indigo-500/20 text-indigo-300 border-indigo-500/30',
          icon: <Sparkles className="h-3 w-3" />,
        },
      };
    case 'code_choice':
      return {
        wrapper:
          'mr-auto max-w-[92%] rounded-xl rounded-bl-sm border border-violet-500/35 bg-violet-500/10 text-violet-50',
        badge: {
          label: 'Fix Verification Ready',
          className: 'bg-violet-500/20 text-violet-300 border-violet-500/30',
          icon: <Code2 className="h-3 w-3" />,
        },
      };
    case 'choice_wrong':
      return {
        wrapper:
          'mr-auto max-w-[92%] rounded-xl rounded-bl-sm border border-rose-500/35 bg-rose-500/10 text-rose-50',
        badge: {
          label: 'Re-examine Root Cause',
          className: 'bg-rose-500/20 text-rose-300 border-rose-500/30',
          icon: <AlertCircle className="h-3 w-3" />,
        },
      };
    case 'fault_mastered':
    case 'approved':
      return {
        wrapper:
          'mr-auto max-w-[92%] rounded-xl rounded-bl-sm border border-emerald-500/40 bg-emerald-500/10 text-emerald-50',
        badge: {
          label: msg.kind === 'approved' ? 'Merge Approved' : 'Fault Mastered',
          className: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30',
          icon: <CheckCircle2 className="h-3 w-3" />,
        },
      };
    case 'system':
      return {
        wrapper:
          'mx-auto max-w-[94%] rounded-lg border border-slate-800 bg-slate-900/70 text-slate-300 text-xs',
      };
    default:
      return {
        wrapper:
          'mr-auto max-w-[92%] rounded-xl rounded-bl-sm border border-slate-800 bg-[#131C2E] text-slate-100',
      };
  }
}

export const ReviewChat: React.FC<ReviewChatProps> = ({
  messages,
  activeFault,
  stage,
  nextHintTier,
  sending,
  runningTool,
  lastCodeChoiceFeedback,
  onSendMessage,
  onRequestHint,
  onSubmitCodeChoice,
}) => {
  const [input, setInput] = useState('');
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, sending, runningTool, stage]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || sending) return;
    setInput('');
    await onSendMessage(trimmed);
  };

  const provenCount = activeFault ? activeFault.concepts.filter((c) => c.proven).length : 0;
  const totalConcepts = activeFault?.concepts.length ?? 0;

  return (
    <section className="flex h-full min-h-0 flex-col overflow-hidden rounded-xl border border-slate-800 bg-[#0F172A]/95">
      {/* Top Bar: Current Concept Mastery Pills (NO fixed question counter) */}
      <div className="shrink-0 border-b border-slate-800 bg-[#0D1320] px-4 py-3">
        <div className="mb-2 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <MessageSquareCode className="h-4 w-4 text-indigo-400" />
            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
              {activeFault ? `${activeFault.topic} Mastery` : 'Review Conversation'}
            </h2>
          </div>
          {totalConcepts > 0 && (
            <span
              className={`font-mono text-[11px] font-semibold ${
                provenCount === totalConcepts ? 'text-emerald-400' : 'text-indigo-300'
              }`}
            >
              {provenCount}/{totalConcepts} concepts verified
            </span>
          )}
        </div>

        {activeFault && (
          <div className="flex flex-wrap gap-1.5">
            {activeFault.concepts.map((concept) => (
              <div
                key={concept.key}
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium transition ${
                  concept.proven
                    ? 'border-emerald-500/35 bg-emerald-500/15 text-emerald-300'
                    : 'border-slate-700/80 bg-slate-900/90 text-slate-400'
                }`}
                title={concept.description}
              >
                {concept.proven ? (
                  <CheckCircle2 className="h-3 w-3 shrink-0 text-emerald-400" />
                ) : (
                  <Circle className="h-2.5 w-2.5 shrink-0 text-slate-600" />
                )}
                <span>{concept.label}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Messages Feed + Inline CodeChoicePanel */}
      <div className="flex-1 space-y-3 overflow-y-auto px-4 py-4">
        {messages.map((msg) => {
          const style = getMessageStyle(msg);
          return (
            <div key={msg.id} className={`flex flex-col ${style.wrapper} px-3.5 py-2.5 shadow-sm`}>
              {style.badge && (
                <div className="mb-1.5 flex items-center">
                  <span
                    className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${style.badge.className}`}
                  >
                    {style.badge.icon}
                    <span>{style.badge.label}</span>
                  </span>
                </div>
              )}

              <div className="whitespace-pre-wrap text-[13px] leading-relaxed">{msg.content}</div>

              <div className="mt-1.5 flex items-center justify-end gap-2 text-[10px] text-slate-500">
                <span>
                  {msg.role === 'user' ? 'You' : msg.role === 'reviewer' ? 'Reviewer' : 'System'}
                </span>
                <span className="font-mono">
                  {new Date(msg.timestamp).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </span>
              </div>
            </div>
          );
        })}

        {stage === 'code_choice' && activeFault && (
          <CodeChoicePanel
            fault={activeFault}
            submitting={sending}
            lastFeedback={lastCodeChoiceFeedback}
            onSubmitChoice={onSubmitCodeChoice}
          />
        )}

        {(sending || runningTool) && (
          <div className="mr-auto inline-flex items-center gap-2 rounded-xl border border-slate-800 bg-[#131C2E] px-3.5 py-2.5 text-xs text-slate-400">
            <Loader2 className="h-3.5 w-3.5 animate-spin text-indigo-400" />
            <span>
              {runningTool
                ? 'Running sandbox trace to collect runtime evidence…'
                : 'Evaluating your response…'}
            </span>
          </div>
        )}

        <div ref={endRef} />
      </div>

      {/* Composer + Progressive Hint Footer */}
      <form
        onSubmit={handleSubmit}
        className="shrink-0 border-t border-slate-800 bg-[#0D1320] p-3"
      >
        <div className="mb-2 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => void onRequestHint()}
            disabled={!nextHintTier || sending || stage === 'approved'}
            className="inline-flex items-center gap-1.5 rounded-md border border-sky-500/30 bg-sky-500/10 px-2.5 py-1 text-[11px] font-medium text-sky-300 transition hover:border-sky-400/50 hover:bg-sky-500/20 disabled:cursor-not-allowed disabled:border-slate-800 disabled:bg-slate-900 disabled:text-slate-500"
          >
            <Lightbulb className="h-3.5 w-3.5" />
            {nextHintTier ? (
              <span>{HINT_TIER_LABELS[nextHintTier]}</span>
            ) : (
              <span>All hints used</span>
            )}
          </button>

          <span className="hidden text-[11px] text-slate-500 sm:inline">
            Enter to send · Shift+Enter for newline
          </span>
        </div>

        <div className="flex items-end gap-2">
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                void handleSubmit(e);
              }
            }}
            rows={2}
            disabled={sending || stage === 'approved'}
            placeholder={
              stage === 'code_choice'
                ? 'Select the safe fix above, or ask a clarifying question…'
                : 'Walk through what happens at runtime or answer the question…'
            }
            className="min-h-[44px] max-h-32 flex-1 resize-none rounded-lg border border-slate-800 bg-[#0B0F17] px-3 py-2 text-sm text-slate-100 placeholder-slate-500 transition focus:border-indigo-500/60 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:opacity-50"
          />
          <button
            type="submit"
            disabled={!input.trim() || sending || stage === 'approved'}
            className="inline-flex h-[44px] shrink-0 items-center justify-center rounded-lg bg-indigo-600 px-4 text-sm font-semibold text-white transition hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-40"
            aria-label="Send message"
          >
            {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
          </button>
        </div>
      </form>
    </section>
  );
};
