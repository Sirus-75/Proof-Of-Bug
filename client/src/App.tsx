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
import { QuizPanel } from './components/QuizPanel';
import { ReviewTraceDrawer } from './components/ReviewTraceDrawer';
import { ReceiptView } from './components/ReceiptView';
import { CleanCodeView } from './components/CleanCodeView';
import { SeasonalBackdrop } from './components/SeasonalBackdrop';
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
    lastQuizFeedback,
    analyzeCode,
    submitMastery,
    submitQuizAnswer,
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
    if (session?.stage === 'approved' || session?.stage === 'clean') return 'done';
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

  // Act 3: Wabi-Sabi Main Workspace (code upload + review) with live 3D FrogMascot
  return (
    <div
      className="relative flex min-h-screen w-full flex-col overflow-x-hidden bg-[#a99478] text-[#271c14] lg:h-screen lg:overflow-hidden"
      style={{ fontFamily: "'Zen Kaku Gothic New', sans-serif" }}
    >
      {/* Inline SVG Lighting & Grain Filters (feTurbulence + feDiffuseLighting) */}
      <svg className="pointer-events-none fixed h-0 w-0" aria-hidden="true">
        <defs>
          <filter id="ws-plaster" x="0%" y="0%" width="100%" height="100%">
            <feTurbulence
              type="fractalNoise"
              baseFrequency="0.68"
              numOctaves="4"
              seed="14"
              result="noise"
            />
            <feDiffuseLighting
              in="noise"
              lightingColor="#d6cbb6"
              surfaceScale="0.85"
              result="lit"
            >
              <feDistantLight azimuth="48" elevation="62" />
            </feDiffuseLighting>
          </filter>
          <filter id="ws-clay" x="0%" y="0%" width="100%" height="100%">
            <feTurbulence
              type="fractalNoise"
              baseFrequency="0.42"
              numOctaves="5"
              seed="7"
              result="clayNoise"
            />
            <feDiffuseLighting
              in="clayNoise"
              lightingColor="#e8dcc6"
              surfaceScale="1.7"
              result="clayLit"
            >
              <feDistantLight azimuth="52" elevation="52" />
            </feDiffuseLighting>
          </filter>
        </defs>
      </svg>

      {/* Very faint plaster grain — faded out behind left text area */}
      <div
        className="pointer-events-none fixed inset-0 opacity-[0.2] mix-blend-multiply"
        style={{
          filter: 'url(#ws-plaster)',
          backgroundColor: '#a99478',
          WebkitMaskImage:
            'linear-gradient(100deg, transparent 0%, rgba(0,0,0,0.08) 38%, rgba(0,0,0,0.72) 70%, rgba(0,0,0,1) 100%)',
          maskImage:
            'linear-gradient(100deg, transparent 0%, rgba(0,0,0,0.08) 38%, rgba(0,0,0,0.72) 70%, rgba(0,0,0,1) 100%)',
        }}
        aria-hidden="true"
      />

      {/* Seasonal background tree, sliding transparent mirror sheen & falling leaves */}
      <SeasonalBackdrop />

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
              className="mx-4 mt-3 flex shrink-0 items-center justify-between gap-2 border border-[#804e30] bg-[#362b24] px-4 py-2 text-xs font-medium text-[#f3e7d0]"
              style={{
                borderRadius: '6px 8px 5px 7px',
                filter: 'drop-shadow(2px 5px 6px #2b1a0c55)',
              }}
            >
              <span className="flex items-center gap-2">
                <AlertCircle className="h-4 w-4 shrink-0 text-[#cb922a]" />
                <span>{error}</span>
              </span>
              <button
                type="button"
                onClick={clearError}
                className="rounded p-0.5 text-[#f3e7d0]/75 transition hover:text-[#f3e7d0]"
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
              mascotState={mascotState}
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
          ) : session.stage === 'clean' ? (
            <CleanCodeView
              title={session.filename || session.title}
              language={session.language}
              summary={session.cleanSummary}
              onStartNewReview={() => void handleEndAndClear()}
            />
          ) : session.stage === 'approved' && session.receipt ? (
            <ReceiptView
              receipt={session.receipt}
              onDownloadCertificate={() => downloadReceipt('md')}
              onStartNewReview={() => void handleEndAndClear()}
            />
          ) : (
            <div className="grid min-h-0 flex-1 grid-cols-1 gap-3 p-3 lg:grid-cols-12 lg:overflow-hidden">
              <div className="flex min-h-[260px] min-w-0 flex-col overflow-hidden lg:col-span-6 lg:min-h-0">
                <CodePanel
                  language={session.language}
                  originalCode={session.originalCode}
                  faults={session.faults}
                  currentFaultIndex={session.currentFaultIndex}
                  runningTool={runningTool}
                  onRunTrace={() => void runTraceNow()}
                />
              </div>

              <div className="flex min-h-[420px] min-w-0 flex-col overflow-hidden lg:col-span-6 lg:min-h-0">
                <QuizPanel
                  activeFault={activeFault}
                  stage={session.stage}
                  nextHintTier={session.nextHintTier}
                  sending={sending}
                  lastQuizFeedback={lastQuizFeedback}
                  lastCodeChoiceFeedback={lastCodeChoiceFeedback}
                  messages={session.messages}
                  onSubmitQuizAnswer={async (payload) => {
                    return await submitQuizAnswer(payload);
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

      {/* Live 3D FrogMascot companion floating during active review sessions */}
      {session && session.stage !== 'clean' && (
        <div className="pointer-events-none fixed bottom-3 left-3 z-30 hidden sm:block">
          <FrogMascot
            state={mascotState}
            size={128}
            name="Frogurt"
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
      )}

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
