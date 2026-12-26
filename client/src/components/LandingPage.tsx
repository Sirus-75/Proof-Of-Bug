import React, { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowRight } from 'lucide-react';
import { ParticleAgent, type ParticleAgentState } from '@/components/ui/particle-agent';

export interface LandingPageProps {
  onOpenApp: () => void;
}

const AGENT_TILES: Array<{
  id: ParticleAgentState;
  label: string;
  caption: string;
}> = [
  { id: 'idle', label: 'Observe', caption: 'Quiet attention until code arrives.' },
  { id: 'review', label: 'Diagnose', caption: 'Reads every line and maps each fault.' },
  { id: 'thinking', label: 'Question', caption: 'Asks indirectly until root cause clicks.' },
  { id: 'done', label: 'Verify', caption: 'Approves only when every fix is earned.' },
];

/**
 * Refined Wabi-Sabi Landing Page:
 * - High-contrast #1a120c / #271c14 typography on clean, untextured left wall
 * - Soft roaming warm ivory & antique-gold dust particles drifting across the plaster
 * - Cropped close-up clay slab holding the live Particle Agent + ONE #cb922a kintsugi seam
 */
export const LandingPage: React.FC<LandingPageProps> = ({ onOpenApp }) => {
  const [selected, setSelected] = useState<ParticleAgentState>('idle');
  const activeTile = AGENT_TILES.find((t) => t.id === selected) ?? AGENT_TILES[0];

  // Gentle roaming ambient dust motes across the plaster wall (dense mix of fine specks + soft warm motes)
  const roamingMotes = useMemo(
    () =>
      Array.from({ length: 120 }, (_, i) => {
        const tier = i % 5;
        const size =
          tier === 0 || tier === 1
            ? 1.0 + (i % 3) * 0.35
            : tier === 2 || tier === 3
              ? 1.9 + (i % 3) * 0.65
              : 3.2 + (i % 2) * 1.1;
        return {
          id: i,
          left: `${(i * 37.3 + (i % 11) * 4.7) % 98}%`,
          top: `${(i * 53.7 + (i % 7) * 6.9) % 97}%`,
          size,
          dx: (i % 2 === 0 ? 1 : -1) * (12 + (i % 7) * 6),
          dy: -(14 + (i % 6) * 9),
          duration: 6.5 + (i % 9) * 1.8,
          delay: -(i % 12) * 1.1,
          isGold: i % 4 === 0,
        };
      }),
    []
  );

  return (
    <div
      className="relative min-h-screen w-full overflow-hidden bg-[#a99478] text-[#1a120c]"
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
              surfaceScale="0.9"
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
              surfaceScale="1.9"
              result="clayLit"
            >
              <feDistantLight azimuth="52" elevation="52" />
            </feDiffuseLighting>
          </filter>
        </defs>
      </svg>

      {/* Plaster wall grain — completely faded out behind the entire readable text column */}
      <div
        className="pointer-events-none fixed inset-0 opacity-[0.2] mix-blend-multiply"
        style={{
          filter: 'url(#ws-plaster)',
          backgroundColor: '#a99478',
          WebkitMaskImage:
            'linear-gradient(100deg, transparent 0%, transparent 44%, rgba(0,0,0,0.65) 72%, rgba(0,0,0,1) 100%)',
          maskImage:
            'linear-gradient(100deg, transparent 0%, transparent 44%, rgba(0,0,0,0.65) 72%, rgba(0,0,0,1) 100%)',
        }}
        aria-hidden="true"
      />

      {/* Soft warm light wash on the left for ultra-crisp letter legibility */}
      <div
        className="pointer-events-none fixed inset-0"
        style={{
          background:
            'radial-gradient(circle at 18% 46%, rgba(243, 231, 208, 0.34) 0%, rgba(169, 148, 120, 0) 56%)',
        }}
        aria-hidden="true"
      />

      {/* Serene Roaming Ambient Particles (warm ivory & faint gold dust motes) */}
      <div className="pointer-events-none fixed inset-0 z-[2] overflow-hidden" aria-hidden="true">
        {roamingMotes.map((m) => (
          <motion.span
            key={m.id}
            className="absolute rounded-full"
            style={{
              left: m.left,
              top: m.top,
              width: m.size,
              height: m.size,
              backgroundColor: m.isGold ? '#e0b052' : '#f7efe0',
              boxShadow: m.isGold
                ? '0 0 10px rgba(203, 146, 42, 0.55)'
                : '0 0 8px rgba(243, 231, 208, 0.45)',
            }}
            animate={{
              x: [0, m.dx, -m.dx * 0.5, 0],
              y: [0, m.dy, m.dy * 0.35, 0],
              opacity: [0.18, 0.68, 0.32, 0.18],
            }}
            transition={{
              duration: m.duration,
              delay: m.delay,
              repeat: Infinity,
              ease: 'easeInOut',
            }}
          />
        ))}
      </div>

      {/* Minimal Top Bar */}
      <header className="relative z-20 mx-auto flex h-20 w-full max-w-[1440px] items-center justify-between px-6 sm:px-12">
        <span
          className="text-2xl tracking-[0.02em] text-[#1a120c]"
          style={{ fontFamily: "'Shippori Mincho', serif", fontWeight: 800 }}
        >
          ProofOfBug
        </span>

        <button
          type="button"
          onClick={onOpenApp}
          className="neo-clay inline-flex items-center gap-2 border border-[#804e30] bg-[#362b24] px-6 py-2.5 text-xs font-bold tracking-[0.08em] text-[#f3e7d0] transition hover:bg-[#1a120c]"
          style={{ borderRadius: '6px 8px 6px 5px' }}
        >
          <span>Open</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </button>
      </header>

      {/* Main Layout */}
      <main className="relative z-10 mx-auto flex min-h-[calc(100svh-5rem)] w-full max-w-[1440px] flex-col justify-center px-6 pb-16 pt-6 sm:px-12 lg:py-0">
        {/* Left: Ultra-clear headline & tactile clay tiles */}
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
          className="relative z-20 max-w-lg lg:max-w-[46%] lg:pb-12"
        >
          <p className="mb-4 inline-block rounded-full border border-[#804e30]/45 bg-[#d6cbb6]/85 px-3.5 py-1 text-[11px] font-bold uppercase tracking-[0.22em] text-[#362b24]">
            Deliberate Code Review
          </p>

          <h1
            className="text-4xl leading-[1.06] tracking-[-0.02em] text-[#1a120c] sm:text-6xl"
            style={{
              fontFamily: "'Shippori Mincho', serif",
              fontWeight: 800,
              textShadow: '0 1px 0 rgba(255, 248, 232, 0.35)',
            }}
          >
            Every flaw,
            <span className="mt-1 block">understood.</span>
          </h1>

          <p className="mt-6 max-w-md text-[16px] font-semibold leading-relaxed text-[#22170f]">
            Submit any code — language is detected automatically. ProofOfBug finds each fault,
            guides you with adaptive questions until the root cause clicks, and clears your session
            when you leave.
          </p>

          {/* Clay Slab Selector Tiles with subtle neumorphic lift */}
          <div
            role="radiogroup"
            aria-label="Review stages"
            className="mt-9 flex flex-wrap gap-3"
          >
            {AGENT_TILES.map((tile, idx) => {
              const isSelected = tile.id === selected;
              const radii = [
                '8px 5px 7px 6px',
                '5px 9px 6px 7px',
                '7px 6px 9px 5px',
                '6px 7px 5px 9px',
              ][idx % 4];
              return (
                <button
                  key={tile.id}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  onClick={() => setSelected(tile.id)}
                  className={`neo-clay border border-[#804e30] px-5 py-2.5 text-sm font-bold tracking-[0.02em] transition-colors ${
                    isSelected
                      ? 'bg-[#362b24] text-[#f3e7d0]'
                      : 'bg-[#e1d7c4] text-[#1a120c] hover:bg-[#d6cbb6]'
                  }`}
                  style={{ borderRadius: radii }}
                >
                  {tile.label}
                </button>
              );
            })}
          </div>

          <p className="mt-4 text-sm font-semibold text-[#271c14]">
            {activeTile.caption}
          </p>

          {/* Primary Clay Slab CTA */}
          <div className="mt-8 flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={onOpenApp}
              className="neo-clay group inline-flex items-center gap-2.5 border border-[#804e30] bg-[#362b24] px-9 py-4 text-sm font-bold tracking-[0.05em] text-[#f3e7d0] transition hover:bg-[#1a120c]"
              style={{ borderRadius: '7px 10px 6px 9px' }}
            >
              <span>Open Studio</span>
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
            </button>
            <span className="text-xs font-semibold text-[#362b24]/90">
              Auto-detects Python, Java, JS, TS, C++, Go, Rust &amp; more
            </span>
          </div>
        </motion.div>

        {/* Right: ONE close-up product object, cropped by the edge, filling ~half the screen */}
        <motion.div
          initial={{ opacity: 0, x: 24 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
          className="relative mt-12 h-[380px] w-full sm:h-[460px] lg:pointer-events-auto lg:fixed lg:-bottom-10 lg:-right-12 lg:mt-0 lg:h-[88vh] lg:w-[54vw] lg:max-w-[820px]"
        >
          <div
            className="relative h-full w-full overflow-hidden border-2 border-[#804e30] bg-[#d6cbb6]"
            style={{
              borderRadius: '34px 12px 0px 26px',
              filter: 'drop-shadow(3px 8px 8px #2b1a0c66)',
            }}
          >
            {/* Real clay grain surface */}
            <div
              className="pointer-events-none absolute inset-0 opacity-[0.4] mix-blend-multiply"
              style={{ filter: 'url(#ws-clay)', backgroundColor: '#c9bba0' }}
              aria-hidden="true"
            />

            {/* Soft worn edge vignette */}
            <div
              className="pointer-events-none absolute inset-0"
              style={{
                boxShadow:
                  'inset 0 0 80px rgba(39, 28, 20, 0.28), inset 14px 14px 30px rgba(128, 78, 48, 0.16)',
              }}
              aria-hidden="true"
            />

            {/* Dark sculptural interior recess holding the upgraded Particle Agent */}
            <div className="relative flex h-full w-full items-center justify-center p-6 sm:p-10">
              <div
                className="relative h-full w-full overflow-hidden border border-[#804e30]/75 bg-[#1e150f]"
                style={{
                  borderRadius: '22px 10px 4px 18px',
                  boxShadow: 'inset 0 12px 44px rgba(0, 0, 0, 0.6)',
                }}
              >
                <ParticleAgent
                  state={selected}
                  accentColor={[243, 231, 208]}
                  className="h-full w-full"
                />
              </div>
            </div>

            {/* Realistic clear fractured-glass crack overlay (thin refractive bevels, no colored glow) */}
            <svg
              viewBox="0 0 800 800"
              preserveAspectRatio="none"
              className="pointer-events-none absolute inset-0 h-full w-full"
              aria-hidden="true"
            >
              <defs>
                <linearGradient id="ws-clear-glass" x1="0%" y1="0%" x2="0%" y2="100%">
                  <stop offset="0%" stopColor="rgba(255,255,255,0.68)" />
                  <stop offset="35%" stopColor="rgba(255,255,255,0.32)" />
                  <stop offset="68%" stopColor="rgba(255,255,255,0.72)" />
                  <stop offset="100%" stopColor="rgba(255,255,255,0.28)" />
                </linearGradient>
                <linearGradient id="ws-shard-glint" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="rgba(255,255,255,0.14)" />
                  <stop offset="48%" stopColor="rgba(255,255,255,0.02)" />
                  <stop offset="100%" stopColor="rgba(255,255,255,0)" />
                </linearGradient>
              </defs>

              {/* Subtle glassy pane glint on one side of the fracture */}
              <path
                d="M 520 0 L 504 118 L 538 242 L 496 368 L 526 510 L 478 642 L 505 800 L 800 800 L 800 0 Z"
                fill="url(#ws-shard-glint)"
              />

              {/* Dark internal refraction edge (glass thickness) */}
              <path
                d="M 520 0 L 504 118 L 538 242 L 496 368 L 526 510 L 478 642 L 505 800"
                fill="none"
                stroke="rgba(12, 10, 8, 0.42)"
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              {/* Crisp offset white glass reflection edge */}
              <path
                d="M 522 0 L 506 118 L 540 242 L 498 368 L 528 510 L 480 642 L 507 800"
                fill="none"
                stroke="url(#ws-clear-glass)"
                strokeWidth="1.25"
                strokeLinecap="round"
                strokeLinejoin="round"
              />

              {/* Delicate splinter fractures branching out */}
              <g fill="none" strokeLinecap="round" strokeLinejoin="round">
                <path d="M 538 242 L 602 276 L 648 262" stroke="rgba(12,10,8,0.34)" strokeWidth="1.4" />
                <path d="M 539 243 L 603 277 L 649 263" stroke="rgba(255,255,255,0.52)" strokeWidth="0.9" />

                <path d="M 496 368 L 434 398 L 392 388" stroke="rgba(12,10,8,0.3)" strokeWidth="1.2" />
                <path d="M 497 369 L 435 399 L 393 389" stroke="rgba(255,255,255,0.46)" strokeWidth="0.85" />

                <path d="M 504 118 L 456 146" stroke="rgba(255,255,255,0.38)" strokeWidth="0.85" />
                <path d="M 526 510 L 578 544 L 610 538" stroke="rgba(255,255,255,0.4)" strokeWidth="0.8" />
                <path d="M 478 642 L 426 672" stroke="rgba(255,255,255,0.34)" strokeWidth="0.8" />
              </g>
            </svg>
          </div>
        </motion.div>
      </main>
    </div>
  );
};
