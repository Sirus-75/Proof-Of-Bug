import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, Code2, MessageSquareCode, FileCheck2 } from 'lucide-react';
import { ParticleAgent, type ParticleAgentState } from '@/components/ui/particle-agent';

export interface LandingPageProps {
  onOpenApp: () => void;
}

const AGENT_STATES: Array<{ id: ParticleAgentState; label: string; note: string }> = [
  { id: 'idle', label: 'Listening', note: 'Follows your gaze quietly until code arrives.' },
  { id: 'review', label: 'Reading', note: 'Scans every line across languages automatically.' },
  { id: 'thinking', label: 'Reasoning', note: 'Shapes indirect questions around your understanding.' },
  { id: 'done', label: 'Verified', note: 'Approves only when every fault is mastered.' },
];

/**
 * Wabi-Sabi Front / Landing Page featuring the interactive Particle Agent.
 * Warm obsidian stone, asymmetric stillness, natural grain, and unhurried whitespace.
 */
export const LandingPage: React.FC<LandingPageProps> = ({ onOpenApp }) => {
  const [agentState, setAgentState] = useState<ParticleAgentState>('idle');

  return (
    <div className="relative flex min-h-screen w-full flex-col overflow-x-hidden bg-[#100F0D] text-[#EAE3D5]">
      {/* Subtle organic stone grain */}
      <div
        className="pointer-events-none fixed inset-0 opacity-[0.04]"
        style={{
          backgroundImage:
            'radial-gradient(rgba(234,227,213,0.4) 0.6px, transparent 0.6px)',
          backgroundSize: '20px 20px',
        }}
        aria-hidden="true"
      />
      <div
        className="pointer-events-none fixed right-[-120px] top-[-120px] h-[520px] w-[520px] rounded-full bg-[#C5A059]/[0.05] blur-[130px]"
        aria-hidden="true"
      />

      {/* Serene Top Navigation */}
      <header className="relative z-10 mx-auto flex h-20 w-full max-w-6xl items-center justify-between px-6 sm:px-10">
        <div className="flex items-center gap-3">
          <span className="h-2 w-2 rounded-full bg-[#C5A059]" />
          <span
            className="text-lg tracking-[0.08em] text-[#EAE3D5]"
            style={{ fontFamily: "'Cormorant Garamond', Georgia, serif" }}
          >
            ProofOfBug
          </span>
        </div>

        <button
          type="button"
          onClick={onOpenApp}
          className="inline-flex items-center gap-2 rounded-full border border-[#EAE3D5]/20 bg-[#EAE3D5]/[0.04] px-5 py-2 text-xs font-medium tracking-wider text-[#EAE3D5] transition hover:border-[#C5A059]/60 hover:bg-[#EAE3D5]/[0.09]"
        >
          <span>Open</span>
          <ArrowRight className="h-3.5 w-3.5 text-[#C5A059]" />
        </button>
      </header>

      {/* Asymmetric Wabi-Sabi Hero with Particle Agent */}
      <main className="relative z-10 mx-auto flex w-full max-w-6xl flex-1 flex-col justify-center px-6 pb-16 pt-4 sm:px-10">
        <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
          {/* Left: Quiet Typography */}
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
            className="lg:col-span-6"
          >
            <p className="mb-4 text-[11px] uppercase tracking-[0.26em] text-[#C5A059]/80">
              Deliberate Code Review
            </p>
            <h1
              className="text-4xl font-normal leading-[1.12] tracking-tight text-[#F3EDE2] sm:text-6xl"
              style={{ fontFamily: "'Cormorant Garamond', Georgia, serif" }}
            >
              Imperfect code.
              <span className="mt-1 block italic text-[#C9BDA7]">
                Honest understanding.
              </span>
            </h1>

            <p className="mt-6 max-w-md text-sm leading-relaxed text-[#A89E8E] sm:text-[15px]">
              Paste any code or upload a file — language is detected automatically. ProofOfBug
              finds every hidden fault, asks quiet indirect questions tailored to your mastery, and
              approves the merge only once the fix is truly understood.
            </p>

            <div className="mt-10 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={onOpenApp}
                className="group inline-flex items-center gap-2.5 rounded-full bg-[#EAE3D5] px-8 py-3 text-sm font-medium text-[#141210] transition hover:bg-[#F5EFE4]"
              >
                <span>Open Studio</span>
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
              </button>
              <span className="text-[11px] tracking-wide text-[#7E7668]">
                Auto-detects Python, JS, TS, Java, C++, Go, Rust &amp; more
              </span>
            </div>

            {/* Quiet State Selector for Particle Agent */}
            <div className="mt-10 flex flex-wrap gap-2">
              {AGENT_STATES.map((st) => {
                const active = agentState === st.id;
                return (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => setAgentState(st.id)}
                    className={`rounded-full border px-3.5 py-1 text-[11px] tracking-wide transition ${
                      active
                        ? 'border-[#C5A059]/60 bg-[#C5A059]/12 text-[#F3EDE2]'
                        : 'border-[#EAE3D5]/12 text-[#8C8375] hover:border-[#EAE3D5]/28 hover:text-[#D9CEBC]'
                    }`}
                  >
                    {st.label}
                  </button>
                );
              })}
            </div>
            <p className="mt-2.5 text-xs italic text-[#8A8172]">
              {AGENT_STATES.find((s) => s.id === agentState)?.note}
            </p>
          </motion.div>

          {/* Right: Particle Agent Figure */}
          <motion.div
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 1.0, ease: [0.22, 1, 0.36, 1] }}
            className="relative flex items-center justify-center lg:col-span-6"
          >
            <div className="relative aspect-square w-full max-w-[460px]">
              <ParticleAgent state={agentState} className="h-full w-full" />
            </div>
          </motion.div>
        </div>

        {/* Calm Three-Principle Strip */}
        <section className="mt-16 grid grid-cols-1 gap-8 border-t border-[#EAE3D5]/10 pt-10 md:grid-cols-3">
          <div>
            <div className="mb-3 flex items-center gap-2 text-[#C5A059]/90">
              <Code2 className="h-4 w-4" strokeWidth={1.6} />
              <span className="text-[11px] uppercase tracking-[0.2em]">01 · Observe</span>
            </div>
            <p className="text-xs leading-relaxed text-[#9C9283]">
              Drop any file or paste code without selecting a language. The reviewer detects the
              language and maps each fault to its lines.
            </p>
          </div>
          <div>
            <div className="mb-3 flex items-center gap-2 text-[#C5A059]/90">
              <MessageSquareCode className="h-4 w-4" strokeWidth={1.6} />
              <span className="text-[11px] uppercase tracking-[0.2em]">02 · Inquire</span>
            </div>
            <p className="text-xs leading-relaxed text-[#9C9283]">
              Rate your mastery only on flagged topics. Questions adapt and deepen dynamically — no
              rigid count, no premature answers.
            </p>
          </div>
          <div>
            <div className="mb-3 flex items-center gap-2 text-[#C5A059]/90">
              <FileCheck2 className="h-4 w-4" strokeWidth={1.6} />
              <span className="text-[11px] uppercase tracking-[0.2em]">03 · Release</span>
            </div>
            <p className="text-xs leading-relaxed text-[#9C9283]">
              Verify every fix choice, keep your Knowledge Receipt, and leave no lingering session
              cache behind.
            </p>
          </div>
        </section>
      </main>

      <footer className="relative z-10 mx-auto flex w-full max-w-6xl items-center justify-between border-t border-[#EAE3D5]/10 px-6 py-5 text-[11px] text-[#6E675C] sm:px-10">
        <span>ProofOfBug</span>
        <span>Ephemeral session storage — cleared on completion or exit</span>
      </footer>
    </div>
  );
};
