import React, { useEffect, useMemo, useRef } from 'react';
import { motion } from 'framer-motion';

export type Season = 'spring' | 'summer' | 'autumn' | 'winter';

/**
 * Editable month-to-season mapping (0 = Jan ... 11 = Dec).
 * Adjust these months anytime to change when each season's tree & falling particles appear.
 */
export const SEASON_BY_MONTH: Record<number, Season> = {
  0: 'winter', // January
  1: 'winter', // February
  2: 'spring', // March
  3: 'spring', // April
  4: 'spring', // May
  5: 'summer', // June
  6: 'summer', // July
  7: 'summer', // August
  8: 'autumn', // September
  9: 'autumn', // October
  10: 'autumn', // November
  11: 'winter', // December
};

interface SeasonPalette {
  label: string;
  canopyColors: string[];
  particleColors: string[];
  trunkColor: string;
  canopyOpacity: number;
  particleShape: 'petal' | 'leaf' | 'frost';
}

const SEASON_THEMES: Record<Season, SeasonPalette> = {
  spring: {
    label: 'Spring',
    canopyColors: ['#f3c5c0', '#e29d97', '#fae1dd'],
    particleColors: ['#f7d0cc', '#e59e98', '#fff0ed'],
    trunkColor: '#3a291f',
    canopyOpacity: 0.85,
    particleShape: 'petal',
  },
  summer: {
    label: 'Summer',
    canopyColors: ['#5f7e4d', '#486339', '#7d9b67'],
    particleColors: ['#668853', '#4f6d3f', '#89a870'],
    trunkColor: '#36261c',
    canopyOpacity: 0.88,
    particleShape: 'leaf',
  },
  autumn: {
    label: 'Autumn',
    canopyColors: ['#9e462a', '#cb922a', '#b8622e'],
    particleColors: ['#804e30', '#cb922a', '#b55628', '#dfa84a'],
    trunkColor: '#2e1f16',
    canopyOpacity: 0.86,
    particleShape: 'leaf',
  },
  winter: {
    label: 'Winter',
    canopyColors: ['#f3ece1', '#e0d6c6', '#cb922a'],
    particleColors: ['#fbf7f0', '#e9e0d2', '#d7c9b4'],
    trunkColor: '#2d2018',
    canopyOpacity: 0.58,
    particleShape: 'frost',
  },
};

export function getCurrentSeason(monthIndex: number = new Date().getMonth()): Season {
  return SEASON_BY_MONTH[monthIndex] ?? 'autumn';
}

interface FallingParticle {
  x: number;
  y: number;
  size: number;
  speedY: number;
  driftX: number;
  swayAmp: number;
  swayFreq: number;
  angle: number;
  spin: number;
  alpha: number;
  color: string;
  phase: number;
}

export interface SeasonalBackdropProps {
  /** Optional explicit override; defaults to current calendar month via SEASON_BY_MONTH */
  seasonOverride?: Season;
}

export const SeasonalBackdrop: React.FC<SeasonalBackdropProps> = ({ seasonOverride }) => {
  const season = useMemo(() => seasonOverride ?? getCurrentSeason(), [seasonOverride]);
  const theme = SEASON_THEMES[season];
  const canvasRef = useRef<HTMLCanvasElement>(null);

  // Smooth falling leaves / blossoms / frost particles
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduceMotion) return;

    let raf = 0;
    let width = window.innerWidth;
    let height = window.innerHeight;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    const count = season === 'winter' ? 42 : 30;
    const particles: FallingParticle[] = Array.from({ length: count }, (_, i) => ({
      x: Math.random() * width,
      y: Math.random() * height,
      size: season === 'winter' ? 3.2 + Math.random() * 4.2 : 8 + Math.random() * 8,
      speedY: season === 'winter' ? 0.48 + Math.random() * 0.7 : 0.55 + Math.random() * 0.75,
      driftX: -0.35 + Math.random() * 0.55,
      swayAmp: 0.6 + Math.random() * 1.1,
      swayFreq: 0.009 + Math.random() * 0.013,
      angle: Math.random() * Math.PI * 2,
      spin: (Math.random() - 0.5) * 0.032,
      alpha: season === 'winter' ? 0.55 + Math.random() * 0.35 : 0.52 + Math.random() * 0.36,
      color: theme.particleColors[i % theme.particleColors.length],
      phase: Math.random() * Math.PI * 2,
    }));

    let tick = 0;
    const draw = () => {
      tick += 1;
      ctx.clearRect(0, 0, width, height);

      for (const p of particles) {
        p.y += p.speedY;
        p.x += p.driftX + Math.sin(tick * p.swayFreq + p.phase) * p.swayAmp * 0.75;
        p.angle += p.spin;

        if (p.y > height + 24) {
          p.y = -20;
          p.x = Math.random() * (width + 60);
        }
        if (p.x < -30) p.x = width + 24;
        if (p.x > width + 30) p.x = -24;

        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.angle);
        ctx.globalAlpha = p.alpha;
        ctx.fillStyle = p.color;

        if (theme.particleShape === 'frost') {
          // Soft visible winter frost flake / petal
          ctx.shadowColor = 'rgba(39, 28, 20, 0.22)';
          ctx.shadowBlur = 4;
          ctx.beginPath();
          ctx.arc(0, 0, p.size, 0, Math.PI * 2);
          ctx.fill();
        } else if (theme.particleShape === 'petal') {
          ctx.beginPath();
          ctx.ellipse(0, 0, p.size * 0.75, p.size * 0.45, 0, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.beginPath();
          ctx.moveTo(-p.size, 0);
          ctx.quadraticCurveTo(0, -p.size * 0.65, p.size, 0);
          ctx.quadraticCurveTo(0, p.size * 0.65, -p.size, 0);
          ctx.fill();
        }

        ctx.restore();
      }

      raf = requestAnimationFrame(draw);
    };

    raf = requestAnimationFrame(draw);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
    };
  }, [season, theme]);

  return (
    <div className="pointer-events-none fixed inset-0 z-[1] overflow-hidden" aria-hidden="true">
      {/* Visible Botanical Seasonal Tree anchored gracefully on the right side */}
      <svg
        viewBox="0 0 620 780"
        className="absolute -bottom-6 -right-8 h-[90vh] w-auto opacity-[0.68] select-none sm:right-0"
        fill="none"
      >
        {/* Main sculpted trunk & organic branches */}
        <path
          d="M 480 780 C 464 620 448 505 424 390 C 402 285 376 218 332 142"
          stroke={theme.trunkColor}
          strokeWidth="26"
          strokeLinecap="round"
        />
        <path
          d="M 424 390 C 350 338 286 312 195 298"
          stroke={theme.trunkColor}
          strokeWidth="14"
          strokeLinecap="round"
        />
        <path
          d="M 388 280 C 308 228 242 204 162 198"
          stroke={theme.trunkColor}
          strokeWidth="10"
          strokeLinecap="round"
        />
        <path
          d="M 412 318 C 472 262 528 230 595 214"
          stroke={theme.trunkColor}
          strokeWidth="10"
          strokeLinecap="round"
        />
        <path
          d="M 346 172 C 404 118 462 92 540 84"
          stroke={theme.trunkColor}
          strokeWidth="8"
          strokeLinecap="round"
        />
        <path
          d="M 332 142 C 280 105 240 88 182 84"
          stroke={theme.trunkColor}
          strokeWidth="7"
          strokeLinecap="round"
        />
        {/* Delicate secondary twigs */}
        <path d="M 278 312 L 242 272" stroke={theme.trunkColor} strokeWidth="5" strokeLinecap="round" />
        <path d="M 235 206 L 204 162" stroke={theme.trunkColor} strokeWidth="4.5" strokeLinecap="round" />
        <path d="M 498 246 L 522 196" stroke={theme.trunkColor} strokeWidth="4.5" strokeLinecap="round" />
        <path d="M 454 112 L 484 72" stroke={theme.trunkColor} strokeWidth="4" strokeLinecap="round" />

        {/* Layered Seasonal Canopy (clearly visible in every season including winter snow tufts) */}
        <g opacity={theme.canopyOpacity}>
          <circle cx="195" cy="288" r="52" fill={theme.canopyColors[0]} />
          <circle cx="258" cy="300" r="42" fill={theme.canopyColors[1]} />
          <circle cx="164" cy="190" r="58" fill={theme.canopyColors[1]} />
          <circle cx="232" cy="170" r="48" fill={theme.canopyColors[0]} />
          <circle cx="316" cy="126" r="68" fill={theme.canopyColors[0]} />
          <circle cx="408" cy="116" r="58" fill={theme.canopyColors[1]} />
          <circle cx="516" cy="96" r="54" fill={theme.canopyColors[0]} />
          <circle cx="552" cy="208" r="60" fill={theme.canopyColors[1]} />
          <circle cx="472" cy="238" r="46" fill={theme.canopyColors[0]} />
          <circle cx="186" cy="82" r="40" fill={theme.canopyColors[0]} />
        </g>

        {/* Subtle warm gold accent on winter twigs (matches kintsugi palette) */}
        {season === 'winter' && (
          <g opacity="0.65">
            <path d="M 195 298 Q 225 292 252 298" stroke="#f6f1e8" strokeWidth="4" strokeLinecap="round" />
            <path d="M 165 198 Q 202 192 238 198" stroke="#f6f1e8" strokeWidth="4" strokeLinecap="round" />
            <path d="M 412 126 Q 456 108 504 94" stroke="#f6f1e8" strokeWidth="3.5" strokeLinecap="round" />
          </g>
        )}
      </svg>

      {/* Slow sliding transparent mirror sheen sweeping diagonally across the plaster wall */}
      <motion.div
        className="absolute -inset-y-24 w-[28vw] min-w-[240px] max-w-[420px] -skew-x-12"
        style={{
          background:
            'linear-gradient(90deg, transparent 0%, rgba(255,250,240,0.08) 32%, rgba(255,252,245,0.28) 50%, rgba(255,250,240,0.08) 68%, transparent 100%)',
          backdropFilter: 'blur(2.5px)',
          WebkitBackdropFilter: 'blur(2.5px)',
        }}
        initial={{ x: '-45vw' }}
        animate={{ x: '135vw' }}
        transition={{
          duration: 12,
          repeat: Infinity,
          repeatDelay: 3.5,
          ease: 'easeInOut',
        }}
      />

      {/* Falling seasonal leaves / petals / snow particles */}
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />
    </div>
  );
};
