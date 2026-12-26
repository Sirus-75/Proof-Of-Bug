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
    canopyColors: ['#f2c6c2', '#e7a6a1', '#f7dcd9'],
    particleColors: ['#f4cac6', '#e6a39e', '#fae2df'],
    trunkColor: '#4a3629',
    canopyOpacity: 0.58,
    particleShape: 'petal',
  },
  summer: {
    label: 'Summer',
    canopyColors: ['#6f8a5e', '#567048', '#8ea477'],
    particleColors: ['#779364', '#5c784c', '#98ae80'],
    trunkColor: '#453226',
    canopyOpacity: 0.62,
    particleShape: 'leaf',
  },
  autumn: {
    label: 'Autumn',
    canopyColors: ['#9e462a', '#cb922a', '#b8622e'],
    particleColors: ['#804e30', '#cb922a', '#b55628', '#d4a24c'],
    trunkColor: '#3a281d',
    canopyOpacity: 0.56,
    particleShape: 'leaf',
  },
  winter: {
    label: 'Winter',
    canopyColors: ['#efeae1', '#ded7cb', '#d6cbb6'],
    particleColors: ['#f4efe7', '#e3dcd0', '#cdd3d8'],
    trunkColor: '#3a2d25',
    canopyOpacity: 0.16,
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
  const season = useMemo(
    () => seasonOverride ?? getCurrentSeason(),
    [seasonOverride]
  );
  const theme = SEASON_THEMES[season];
  const canvasRef = useRef<HTMLCanvasElement>(null);

  // Lightweight falling leaves / petals / frost canvas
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

    const count = season === 'winter' ? 28 : 22;
    const particles: FallingParticle[] = Array.from({ length: count }, (_, i) => ({
      x: Math.random() * width,
      y: Math.random() * height,
      size: season === 'winter' ? 2.2 + Math.random() * 2.8 : 6 + Math.random() * 7,
      speedY: season === 'winter' ? 0.35 + Math.random() * 0.55 : 0.45 + Math.random() * 0.65,
      driftX: -0.25 + Math.random() * 0.45,
      swayAmp: 0.4 + Math.random() * 0.8,
      swayFreq: 0.008 + Math.random() * 0.012,
      angle: Math.random() * Math.PI * 2,
      spin: (Math.random() - 0.5) * 0.025,
      alpha: 0.35 + Math.random() * 0.4,
      color: theme.particleColors[i % theme.particleColors.length],
      phase: Math.random() * Math.PI * 2,
    }));

    let tick = 0;
    const draw = () => {
      tick += 1;
      ctx.clearRect(0, 0, width, height);

      for (const p of particles) {
        p.y += p.speedY;
        p.x += p.driftX + Math.sin(tick * p.swayFreq + p.phase) * p.swayAmp * 0.6;
        p.angle += p.spin;

        if (p.y > height + 24) {
          p.y = -20;
          p.x = Math.random() * (width + 80);
        }
        if (p.x < -30) p.x = width + 24;
        if (p.x > width + 30) p.x = -24;

        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.angle);
        ctx.globalAlpha = p.alpha;
        ctx.fillStyle = p.color;

        if (theme.particleShape === 'frost') {
          ctx.beginPath();
          ctx.arc(0, 0, p.size, 0, Math.PI * 2);
          ctx.fill();
        } else if (theme.particleShape === 'petal') {
          ctx.beginPath();
          ctx.ellipse(0, 0, p.size * 0.72, p.size * 0.44, 0, 0, Math.PI * 2);
          ctx.fill();
        } else {
          // Organic pointed leaf shape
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
    <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden" aria-hidden="true">
      {/* Minimalist Botanical Seasonal Tree anchored on the right edge */}
      <svg
        viewBox="0 0 600 760"
        className="absolute -bottom-8 -right-14 h-[86vh] w-auto opacity-[0.42] select-none sm:-right-6"
        fill="none"
      >
        {/* Graceful trunk & branches */}
        <path
          d="M 460 760 C 446 620 432 520 412 410 C 392 300 370 230 330 155"
          stroke={theme.trunkColor}
          strokeWidth="22"
          strokeLinecap="round"
        />
        <path
          d="M 412 410 C 350 358 292 332 210 318"
          stroke={theme.trunkColor}
          strokeWidth="12"
          strokeLinecap="round"
        />
        <path
          d="M 382 292 C 308 242 246 218 175 212"
          stroke={theme.trunkColor}
          strokeWidth="9"
          strokeLinecap="round"
        />
        <path
          d="M 402 335 C 460 282 518 248 585 232"
          stroke={theme.trunkColor}
          strokeWidth="9"
          strokeLinecap="round"
        />
        <path
          d="M 342 182 C 395 130 452 102 525 94"
          stroke={theme.trunkColor}
          strokeWidth="7"
          strokeLinecap="round"
        />
        <path
          d="M 330 155 C 282 118 244 102 192 98"
          stroke={theme.trunkColor}
          strokeWidth="6"
          strokeLinecap="round"
        />

        {/* Seasonal foliage / blossom clusters */}
        <g opacity={theme.canopyOpacity}>
          <circle cx="210" cy="306" r="56" fill={theme.canopyColors[0]} />
          <circle cx="268" cy="318" r="44" fill={theme.canopyColors[1]} />
          <circle cx="176" cy="204" r="64" fill={theme.canopyColors[1]} />
          <circle cx="242" cy="184" r="52" fill={theme.canopyColors[2]} />
          <circle cx="318" cy="138" r="72" fill={theme.canopyColors[0]} />
          <circle cx="408" cy="128" r="62" fill={theme.canopyColors[1]} />
          <circle cx="512" cy="108" r="58" fill={theme.canopyColors[2]} />
          <circle cx="545" cy="222" r="66" fill={theme.canopyColors[0]} />
          <circle cx="468" cy="252" r="48" fill={theme.canopyColors[2]} />
          <circle cx="195" cy="96" r="42" fill={theme.canopyColors[0]} />
        </g>
      </svg>

      {/* Slow sliding transparent mirror sheen gliding diagonally across the background */}
      <motion.div
        className="absolute -inset-y-24 w-[32vw] min-w-[260px] max-w-[460px] -skew-x-12"
        style={{
          background:
            'linear-gradient(90deg, transparent 0%, rgba(243,231,208,0.08) 35%, rgba(255,250,240,0.22) 50%, rgba(243,231,208,0.08) 65%, transparent 100%)',
          backdropFilter: 'blur(2px)',
          WebkitBackdropFilter: 'blur(2px)',
        }}
        initial={{ x: '-45vw' }}
        animate={{ x: '135vw' }}
        transition={{
          duration: 14,
          repeat: Infinity,
          repeatDelay: 5,
          ease: 'easeInOut',
        }}
      />

      {/* Falling seasonal leaves / petals / frost particles */}
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />
    </div>
  );
};
