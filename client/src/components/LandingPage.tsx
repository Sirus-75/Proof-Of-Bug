import React, { useState } from 'react';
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
 * Authentic Wabi-Sabi Landing Page:
 * - Plaster wall: #a99478 with very faint feTurbulence + feDiffuseLighting grain (faded out behind text)
 * - Clay slabs: #d6cbb6 with subtle uneven edges, thin #804e30 rust rim, drop-shadow(3px 8px 8px #2b1a0c66)
 * - Selected tile & primary button: #362b24 with #f3e7d0 text
 * - Mend ONLY: single #cb922a kintsugi gold seam across the cropped sculptural slab (never crossing text)
 * - Ink: #271c14 | Display: Shippori Mincho 800 | Body: Zen Kaku Gothic New 500–700
 */
export const LandingPage: React.FC<LandingPageProps> = ({ onOpenApp }) => {
  const [selected, setSelected] = useState<ParticleAgentState>('idle');
  const activeTile = AGENT_TILES.find((t) => t.id === selected) ?? AGENT_TILES[0];

  return (
    <div
      className="relative min-h-screen w-full overflow-hidden bg-[#a99478] text-[#271c14]"
      style={{ fontFamily: "'Zen Kaku Gothic New', sans-serif" }}
    >
      {/* Inline SVG Lighting & Grain Filters (feTurbulence + feDiffuseLighting) */}
      <svg className="pointer-events-none fixed h-0 w-0" aria-hidden="true">
        <defs>
          {/* Faint plaster wall grain */}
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

          {/* Rich clay/ceramic grain for the hero product slab */}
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

      {/* Plaster wall texture — faded out behind the left body-text column */}
      <div
        className="pointer-events-none fixed inset-0 opacity-[0.22] mix-blend-multiply"
        style={{
          filter: 'url(#ws-plaster)',
          backgroundColor: '#a99478',
          WebkitMaskImage:
            'linear-gradient(100deg, transparent 0%, rgba(0,0,0,0.08) 38%, rgba(0,0,0,0.75) 68%, rgba(0,0,0,1) 100%)',
          maskImage:
            'linear-gradient(100deg, transparent 0%, rgba(0,0,0,0.08) 38%, rgba(0,0,0,0.75) 68%, rgba(0,0,0,1) 100%)',
        }}
        aria-hidden="true"
      />

      {/* Minimal Top Bar */}
      <header className="relative z-20 mx-auto flex h-20 w-full max-w-[1440px] items-center justify-between px-6 sm:px-12">
        <span
          className="text-xl tracking-[0.02em] text-[#271c14]"
          style={{ fontFamily: "'Shippori Mincho', serif", fontWeight: 800 }}
        >
          ProofOfBug
        </span>

        <button
          type="button"
          onClick={onOpenApp}
          className="inline-flex items-center gap-2 border border-[#804e30] bg-[#362b24] px-5 py-2.5 text-xs font-semibold tracking-[0.08em] text-[#f3e7d0] transition hover:bg-[#271c14]"
          style={{
            borderRadius: '5px 7px 6px 4px',
            filter: 'drop-shadow(3px 8px 8px #2b1a0c66)',
          }}
        >
          <span>Open</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </button>
      </header>

      {/* Main Layout: Calm headline & clay tiles on mostly bare plaster wall + close-up cropped product */}
      <main className="relative z-10 mx-auto flex min-h-[calc(100svh-5rem)] w-full max-w-[1440px] flex-col justify-center px-6 pb-16 pt-6 sm:px-12 lg:py-0">
        {/* Left: Clean, untextured readable column */}
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
          className="relative z-20 max-w-lg lg:max-w-[46%] lg:pb-12"
        >
          <p className="mb-4 text-xs font-semibold uppercase tracking-[0.22em] text-[#362b24]/85">
            Deliberate Code Review
          </p>

          <h1
            className="text-4xl leading-[1.08] tracking-[-0.02em] text-[#271c14] sm:text-6xl"
            style={{ fontFamily: "'Shippori Mincho', serif", fontWeight: 800 }}
          >
            Every flaw,
            <span className="mt-1 block">understood.</span>
          </h1>

          <p className="mt-6 max-w-md text-[15px] font-medium leading-relaxed text-[#271c14]/90">
            Submit any code — language is detected automatically. ProofOfBug finds each fault,
            questions you indirectly until the root cause holds, and clears your data when you
            leave.
          </p>

          {/* Clay Slab Selector Tiles */}
          <div
            role="radiogroup"
            aria-label="Review stages"
            className="mt-9 flex flex-wrap gap-3"
          >
            {AGENT_TILES.map((tile, idx) => {
              const isSelected = tile.id === selected;
              // Slightly uneven organic clay slab corners (level, not tilted)
              const radii = [
                '7px 4px 6px 5px',
                '4px 8px 5px 6px',
                '6px 5px 8px 4px',
                '5px 6px 4px 8px',
              ][idx % 4];
              return (
                <button
                  key={tile.id}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  onClick={() => setSelected(tile.id)}
                  className={`border border-[#804e30] px-4 py-2.5 text-sm font-semibold tracking-[0.02em] transition-colors ${
                    isSelected
                      ? 'bg-[#362b24] text-[#f3e7d0]'
                      : 'bg-[#d6cbb6] text-[#271c14] hover:bg-[#cfc2a9]'
                  }`}
                  style={{
                    borderRadius: radii,
                    filter: 'drop-shadow(3px 8px 8px #2b1a0c66)',
                  }}
                >
                  {tile.label}
                </button>
              );
            })}
          </div>

          <p className="mt-4 text-sm font-medium text-[#271c14]/80">
            {activeTile.caption}
          </p>

          {/* Primary Clay Slab Button */}
          <div className="mt-8">
            <button
              type="button"
              onClick={onOpenApp}
              className="group inline-flex items-center gap-2.5 border border-[#804e30] bg-[#362b24] px-8 py-3.5 text-sm font-bold tracking-[0.04em] text-[#f3e7d0] transition hover:bg-[#271c14]"
              style={{
                borderRadius: '6px 9px 5px 8px',
                filter: 'drop-shadow(3px 8px 8px #2b1a0c66)',
              }}
            >
              <span>Open Studio</span>
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
            </button>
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
            {/* Real clay grain surface via feTurbulence + feDiffuseLighting */}
            <div
              className="pointer-events-none absolute inset-0 opacity-[0.42] mix-blend-multiply"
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

            {/* Dark sculptural interior recess holding the live Particle Agent */}
            <div className="relative flex h-full w-full items-center justify-center p-6 sm:p-10">
              <div
                className="relative h-full w-full overflow-hidden border border-[#804e30]/75 bg-[#271c14]"
                style={{
                  borderRadius: '22px 10px 4px 18px',
                  boxShadow: 'inset 0 10px 40px rgba(0, 0, 0, 0.55)',
                }}
              >
                <ParticleAgent
                  state={selected}
                  accentColor={[243, 231, 208]}
                  className="h-full w-full"
                />
              </div>
            </div>

            {/* ONE honest flaw, mended in plain sight: a single kintsugi gold seam (#cb922a) */}
            <svg
              viewBox="0 0 800 800"
              preserveAspectRatio="none"
              className="pointer-events-none absolute inset-0 h-full w-full"
              aria-hidden="true"
            >
              {/* Subtle dark hairline crack beneath the gold mend */}
              <path
                d="M 520 0 L 504 118 L 538 242 L 496 368 L 526 510 L 478 642 L 505 800"
                fill="none"
                stroke="#271c14"
                strokeWidth="7"
                strokeLinecap="round"
                strokeLinejoin="round"
                opacity="0.45"
              />
              {/* Single antique gold kintsugi repair seam (#cb922a) */}
              <path
                d="M 520 0 L 504 118 L 538 242 L 496 368 L 526 510 L 478 642 L 505 800"
                fill="none"
                stroke="#cb922a"
                strokeWidth="3.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              {/* Small hairline branch inside the mend */}
              <path
                d="M 538 242 L 602 276 L 642 264"
                fill="none"
                stroke="#cb922a"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                opacity="0.88"
              />
            </svg>
          </div>
        </motion.div>
      </main>
    </div>
  );
};
