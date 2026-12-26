import React, { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { AlertCircle, X } from 'lucide-react';
import { useProofSession } from './hooks/useProofSession';
import { EnvelopeIntro } from './components/EnvelopeIntro';
import { LandingPage } from './components/LandingPage';
import { Header } from './components/Header';
import { IntakeView } from './components/IntakeView';
import { MasteryCheckView } from './components/MasteryCheckView';
import { CodePanel } from './components/CodePanel';
import { ReviewChat } from './components/ReviewChat';
import { ReviewTraceDrawer } from './components/ReviewTraceDrawer';
import { ReceiptView } from './components/ReceiptView';
import { FrogMascot, type FrogMascotState } from '@/components/ui/ai-agent-mascot';

type AppView = 'envelope' | 'landing' | 'workspace';

export const App: React.FC = () => {
  const {
    session,
    analyzing,
    sending,
    runningTool,
    error,
    traceDrawerOpen,
    lastCodeChoiceFeedback,
    analyzeCode,
    submitMastery,
    sendMessage,
    submitCodeChoice,
    requestHint,
    runTraceNow,
    endAndClearSession,
    setTraceDrawerOpen,
    downloadReceipt,
    clearError,
  } = useProofSession();

  const [view, setView] = useState<AppView>('envelope');

  // Drive the live 3D FrogMascot directly from real AI agent activity
  const mascotState: FrogMascotState = useMemo(() => {
    if (error || lastCodeChoiceFeedback?.correct === false) return 'limit';
    if (session?.stage === 'approved') return 'done';
    if (runningTool) return 'working';
    if (analyzing || sending) return 'thinking';
    return 'idle';
  }, [error, lastCodeChoiceFeedback, session?.stage, runningTool, analyzing, sending]);

  const handleEndAndClear = async () => {
    await endAndClearSession();
    setView('workspace');
  };

  // Act 1: Tactile Acceptance Letter intro
  if (!session && view === 'envelope') {
    return <EnvelopeIntro onAccept={() => setView('landing')} />;
  }

  // Act 2: Wabi-Sabi Landing Page with Particle Agent
  if (!session && view === 'landing') {
    return <LandingPage onOpenApp={() => setView('workspace')} />;
  }

  const activeFault = session ? session.faults[session.currentFaultIndex] ?? null : null;
  const currentFaultNumber = session ? session.currentFaultIndex + 1 : undefined;
  const totalFaults = session?.faults.length;

  // Act 3: Surrealism Main Workspace with live 3D AI Agent Mascot
  return (
    <div className="relative flex h-screen w-screen flex-col overflow-hidden bg-[#090B14] text-slate-100">
      {/* Surrealist ambient floating dream-auroras */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden" aria-hidden="true">
        <motion.div
          className="absolute -left-32 -top-28 h-[420px] w-[420px] rounded-full bg-violet-600/18 blur-[120px]"
          animate={{ x: [0, 38, 0], y: [0, 24, 0], scale: [1, 1.08, 1] }}
          transition={{ duration: 18, repeat: Infinity, ease: 'easeInOut' }}
        />
        <motion.div
          className="absolute -right-28 top-1/4 h-[380px] w-[380px] rounded-full bg-cyan-500/14 blur-[120px]"
          animate={{ x: [0, -30, 0], y: [0, 35, 0], scale: [1, 1.06, 1] }}
          transition={{ duration: 22, repeat: Infinity, ease: 'easeInOut' }}
        />
        <motion.div
          className="absolute bottom-[-120px] left-1/3 h-[360px] w-[480px] rounded-full bg-fuchsia-500/12 blur-[130px]"
          animate={{ x: [0, 26, 0], y: [0, -22, 0] }}
          transition={{ duration: 20, repeat: Infinity, ease: 'easeInOut' }}
        />
      </div>

      <div className="relative z-10 flex h-full w-full flex-col">
        <Header
          title={session?.title}
          filename={session?.filename}
          language={session?.language}
          stage={session?.stage}
          currentFaultNumber={currentFaultNumber}
          totalFaults={totalFaults}
          depthLevel={session?.depthLevel}
          traceCount={session?.traceHistory.length ?? 0}
          traceDrawerOpen={traceDrawerOpen}
          onToggleTraceDrawer={() => setTraceDrawerOpen(!traceDrawerOpen)}
          onEndAndClear={session ? () => void handleEndAndClear() : undefined}
          onLogoClick={() => {
            if (!session) setView('landing');
          }}
        />

        {/* Non-blocking error banner when inside an active session */}
        <AnimatePresence>
          {session && error && (
            <motion.div
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              className="mx-4 mt-3 flex shrink-0 items-center justify-between gap-2 rounded-xl border border-rose-500/35 bg-rose-500/10 px-4 py-2 text-xs text-rose-200 backdrop-blur"
            >
              <span className="flex items-center gap-2">
                <AlertCircle className="h-4 w-4 shrink-0 text-rose-400" />
                <span>{error}</span>
              </span>
              <button
                type="button"
                onClick={clearError}
                className="rounded p-0.5 text-rose-300 transition hover:bg-rose-500/20 hover:text-white"
                aria-label="Dismiss error"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Stage Router */}
        <main className="flex min-h-0 flex-1 flex-col overflow-y-auto">
          {!session ? (
            <IntakeView
              analyzing={analyzing}
              error={error}
              onAnalyze={async (payload) => {
                await analyzeCode(payload);
              }}
              onBackToLanding={() => setView('landing')}
            />
          ) : session.stage === 'mastery_check' ? (
            <MasteryCheckView
              title={session.filename || session.title}
              faults={session.faults}
              submitting={sending}
              onBeginReview={async (topicMastery) => {
                await submitMastery(topicMastery);
              }}
            />
          ) : session.stage === 'approved' && session.receipt ? (
            <ReceiptView
              receipt={session.receipt}
              onDownloadReceipt={(format) => downloadReceipt(format)}
              onStartNewReview={() => void handleEndAndClear()}
            />
          ) : (
            <div className="grid min-h-0 flex-1 grid-cols-1 gap-3 overflow-hidden p-3 lg:grid-cols-12">
              <div className="flex min-h-[300px] min-w-0 flex-col overflow-hidden lg:col-span-6">
                <CodePanel
                  language={session.language}
                  originalCode={session.originalCode}
                  faults={session.faults}
                  currentFaultIndex={session.currentFaultIndex}
                  runningTool={runningTool}
                  onRunTrace={() => void runTraceNow()}
                />
              </div>

              <div className="flex min-h-[360px] min-w-0 flex-col overflow-hidden lg:col-span-6">
                <ReviewChat
                  messages={session.messages}
                  activeFault={activeFault}
                  stage={session.stage}
                  nextHintTier={session.nextHintTier}
                  sending={sending}
                  runningTool={runningTool}
                  lastCodeChoiceFeedback={lastCodeChoiceFeedback}
                  onSendMessage={async (text) => {
                    await sendMessage(text);
                  }}
                  onRequestHint={async () => {
                    await requestHint();
                  }}
                  onSubmitCodeChoice={async (payload) => {
                    await submitCodeChoice(payload);
                  }}
                />
              </div>
            </div>
          )}
        </main>
      </div>

      {/* Live 3D FrogMascot AI Agent Companion (bottom-left floating surrealist charm) */}
      <div className="pointer-events-none fixed bottom-3 left-3 z-30 hidden sm:block">
        <FrogMascot
          state={mascotState}
          size={132}
          name="Proof Agent"
          followPointer
          statusLabels={{
            idle: null,
            thinking: analyzing ? 'Scanning code…' : 'Thinking…',
            working: 'Tracing runtime…',
            done: 'All faults verified',
            limit: 'Re-check that step',
          }}
        />
      </div>

      {/* Collapsible Review Trace Drawer (CLOSED by default) */}
      <ReviewTraceDrawer
        open={traceDrawerOpen}
        onClose={() => setTraceDrawerOpen(false)}
        traceHistory={session?.traceHistory ?? []}
      />
    </div>
  );
};

export default App;
