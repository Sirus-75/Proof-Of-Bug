import React, { useEffect, useMemo, useRef } from 'react';
import { motion } from 'framer-motion';

export type Season = 'spring' | 'summer' | 'autumn' | 'winter';
export type TimeOfDay = 'dawn' | 'day' | 'dusk' | 'night';

export function getTimeOfDay(hour: number = new Date().getHours()): TimeOfDay {
  if (hour >= 5 && hour < 8) return 'dawn';
  if (hour >= 8 && hour < 17) return 'day';
  if (hour >= 17 && hour < 20) return 'dusk';
  return 'night';
}

const DAYLIGHT_OVERLAY: Record<
  TimeOfDay,
  {
    sky: [string, string, string] | null;
    hillTint: string;
    hillOpacity: number;
    celestial: 'sun' | 'moon';
    celestialColor: string;
    wash: string;
    showStars: boolean;
    showBirds: boolean;
  }
> = {
  dawn: {
    sky: ['#7f7f9e', '#e0a894', '#f6d5b2'],
    hillTint: '#593d4c',
    hillOpacity: 0.22,
    celestial: 'sun',
    celestialColor: '#ffe0b5',
    wash: 'linear-gradient(96deg, rgba(169,148,120,0.68) 0%, rgba(169,148,120,0.36) 38%, rgba(169,148,120,0.06) 72%, rgba(169,148,120,0) 100%)',
    showStars: false,
    showBirds: true,
  },
  day: {
    sky: null,
    hillTint: '#000000',
    hillOpacity: 0,
    celestial: 'sun',
    celestialColor: '#fff1c6',
    wash: 'linear-gradient(96deg, rgba(169,148,120,0.72) 0%, rgba(169,148,120,0.42) 38%, rgba(169,148,120,0.06) 72%, rgba(169,148,120,0) 100%)',
    showStars: false,
    showBirds: true,
  },
  dusk: {
    sky: ['#3e3b63', '#b8685c', '#eab172'],
    hillTint: '#36201f',
    hillOpacity: 0.34,
    celestial: 'sun',
    celestialColor: '#ffd48a',
    wash: 'linear-gradient(96deg, rgba(169,148,120,0.62) 0%, rgba(169,148,120,0.3) 38%, rgba(169,148,120,0.05) 72%, rgba(169,148,120,0) 100%)',
    showStars: false,
    showBirds: true,
  },
  night: {
    sky: ['#0f1426', '#1b243f', '#2c3554'],
    hillTint: '#0d1324',
    hillOpacity: 0.56,
    celestial: 'moon',
    celestialColor: '#f4eedd',
    wash: 'linear-gradient(96deg, rgba(169,148,120,0.52) 0%, rgba(169,148,120,0.24) 38%, rgba(169,148,120,0.04) 72%, rgba(169,148,120,0) 100%)',
    showStars: true,
    showBirds: false,
  },
};

/**
 * Editable month-to-season mapping (0 = Jan ... 11 = Dec).
 * Controlled solely here — adjust anytime to change when each season appears.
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
  name: string;
  sky: [string, string, string];
  hills: [string, string, string, string];
  leaves: string[];
  sun: string;
  vein: string;
}

const SEASON_THEMES: Record<Season, SeasonPalette> = {
  spring: {
    name: 'Spring',
    sky: ['#9fc9c6', '#f2d9bc', '#f4e3c7'],
    hills: ['#a0b39b', '#7b9578', '#5b785d', '#435f47'],
    leaves: ['#799d61', '#a5ba70', '#c7cf89', '#e9b6a3', '#f2cdc0', '#658653'],
    sun: '#fff1c6',
    vein: '#5b4230',
  },
  summer: {
    name: 'Summer',
    sky: ['#78b3c3', '#c4dad0', '#e8e2bc'],
    hills: ['#8ea995', '#6b8c72', '#4e7356', '#33523b'],
    leaves: ['#426d3d', '#608b47', '#78a653', '#93b860', '#365e39', '#b3c775'],
    sun: '#fff1c3',
    vein: '#2d4528',
  },
  autumn: {
    name: 'Autumn',
    sky: ['#d29f77', '#ecc38f', '#f4d9a7'],
    hills: ['#b89171', '#9a7251', '#785c3f', '#51442c'],
    leaves: ['#a34523', '#c3612a', '#db8530', '#e6a341', '#efbc5f', '#8f4426'],
    sun: '#fff0b8',
    vein: '#5e3519',
  },
  winter: {
    name: 'Winter',
    sky: ['#96aebf', '#c7d3d8', '#e5dfd6'],
    hills: ['#a4b4be', '#869cab', '#6a8290', '#4d6572'],
    leaves: ['#a88163', '#b89878', '#c8b298', '#826a57', '#e6dfd5', '#d2b99b'],
    sun: '#fff4dc',
    vein: '#4a3b2f',
  },
};

export function getCurrentSeason(monthIndex: number = new Date().getMonth()): Season {
  return SEASON_BY_MONTH[monthIndex] ?? 'autumn';
}

function seededRng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

interface BranchSeg {
  d: string;
  hiD?: string;
  fill: string;
}

/**
 * Builds a closed, smoothly tapered cubic-Bezier ribbon polygon between two points.
 * Eliminates rounded stroke-cap "sausage joints" where branches meet the trunk.
 */
function buildTaperedBranchPath(
  x1: number,
  y1: number,
  cp1x: number,
  cp1y: number,
  cp2x: number,
  cp2y: number,
  x2: number,
  y2: number,
  r1: number,
  r2: number
): string {
  const a1 = Math.atan2(cp1y - y1, cp1x - x1);
  const p1 = a1 + Math.PI / 2;
  const a2 = Math.atan2(y2 - cp2y, x2 - cp2x);
  const p2 = a2 + Math.PI / 2;
  const am = Math.atan2(cp2y - cp1y, cp2x - cp1x);
  const pm = am + Math.PI / 2;
  const rm1 = r1 * 0.78 + r2 * 0.22;
  const rm2 = r1 * 0.34 + r2 * 0.66;

  const sxL = x1 + Math.cos(p1) * r1;
  const syL = y1 + Math.sin(p1) * r1;
  const sxR = x1 - Math.cos(p1) * r1;
  const syR = y1 - Math.sin(p1) * r1;

  const exL = x2 + Math.cos(p2) * r2;
  const eyL = y2 + Math.sin(p2) * r2;
  const exR = x2 - Math.cos(p2) * r2;
  const eyR = y2 - Math.sin(p2) * r2;

  return [
    `M${sxL.toFixed(1)} ${syL.toFixed(1)}`,
    `C${(cp1x + Math.cos(pm) * rm1).toFixed(1)} ${(cp1y + Math.sin(pm) * rm1).toFixed(1)}`,
    `${(cp2x + Math.cos(pm) * rm2).toFixed(1)} ${(cp2y + Math.sin(pm) * rm2).toFixed(1)}`,
    `${exL.toFixed(1)} ${eyL.toFixed(1)}`,
    `L${exR.toFixed(1)} ${eyR.toFixed(1)}`,
    `C${(cp2x - Math.cos(pm) * rm2).toFixed(1)} ${(cp2y - Math.sin(pm) * rm2).toFixed(1)}`,
    `${(cp1x - Math.cos(pm) * rm1).toFixed(1)} ${(cp1y - Math.sin(pm) * rm1).toFixed(1)}`,
    `${sxR.toFixed(1)} ${syR.toFixed(1)}Z`,
  ].join(' ');
}

interface LeafInstance {
  x: number;
  y: number;
  rot: number;
  scale: number;
  color: string;
}

interface GrassTuft {
  x: number;
  y: number;
  scale: number;
  color: string;
  isBlade: boolean;
}

function buildTreeScene(season: Season) {
  const s = SEASON_THEMES[season];
  const r = seededRng(8241);

  const tips: Array<[number, number]> = [];
  const branches: BranchSeg[] = [];

  function growBranch(
    x: number,
    y: number,
    angle: number,
    len: number,
    baseR: number,
    depth: number,
    curveDir: number
  ) {
    // Organic S-curve sweeping upward & outward (phototropism)
    const sweep1 = (r() - 0.5) * 0.22 + curveDir * 0.14;
    const sweep2 = (r() - 0.5) * 0.28 - curveDir * 0.08;
    const upwardPull = angle < -Math.PI / 2 ? 0.08 : -0.08;
    const endAngle = angle + sweep2 + upwardPull * (depth < 2 ? 1.4 : 0.6);

    const cp1x = x + Math.cos(angle + sweep1) * (len * 0.38);
    const cp1y = y + Math.sin(angle + sweep1) * (len * 0.38);
    const cp2x = x + Math.cos(angle + sweep2 * 0.4) * (len * 0.72);
    const cp2y = y + Math.sin(angle + sweep2 * 0.4) * (len * 0.72);
    const ex = x + Math.cos(endAngle) * len;
    const ey = y + Math.sin(endAngle) * len;

    const tipR = Math.max(0.8, baseR * (depth === 0 ? 0.42 : 0.68));
    const tone = ['#463122', '#4f3828', '#59402e', '#634733'][Math.min(3, 3 - depth)];

    const d = buildTaperedBranchPath(x, y, cp1x, cp1y, cp2x, cp2y, ex, ey, baseR, tipR);
    // Warm bark light ridge only along thicker boughs, offset slightly toward the sun
    const hiD =
      baseR > 3.0
        ? buildTaperedBranchPath(
            x - 0.8,
            y - 0.8,
            cp1x - 0.8,
            cp1y - 0.8,
            cp2x - 0.5,
            cp2y - 0.5,
            ex - 0.3,
            ey - 0.3,
            baseR * 0.36,
            tipR * 0.28
          )
        : undefined;

    branches.push({ d, hiD, fill: tone });

    if (depth > 0) {
      // Leonardo's area-preserving rule: r_child ≈ r_tip / sqrt(children)
      const splitCount = depth === 3 ? 2 : r() < 0.72 ? 2 : 3;
      const childR = Math.max(0.95, tipR / Math.sqrt(splitCount * 0.82));
      const spread = 0.34 + r() * 0.22;

      if (splitCount === 2) {
        growBranch(ex, ey, endAngle - spread, len * (0.72 + r() * 0.1), childR, depth - 1, -1);
        growBranch(ex, ey, endAngle + spread * (0.9 + r() * 0.2), len * (0.7 + r() * 0.1), childR, depth - 1, 1);
      } else {
        growBranch(ex, ey, endAngle - spread * 1.15, len * (0.68 + r() * 0.1), childR * 0.9, depth - 1, -1);
        growBranch(ex, ey, endAngle + (r() - 0.5) * 0.18, len * (0.74 + r() * 0.08), childR * 0.96, depth - 1, curveDir);
        growBranch(ex, ey, endAngle + spread * 1.1, len * (0.68 + r() * 0.1), childR * 0.9, depth - 1, 1);
      }

      // Secondary lateral twig emerging naturally from mid-limb without thick stubs
      if (depth >= 2) {
        const mx = (x + ex) * 0.5 + (cp2x - cp1x) * 0.18;
        const my = (y + ey) * 0.5 + (cp2y - cp1y) * 0.18;
        const side = r() > 0.5 ? 1 : -1;
        growBranch(mx, my, endAngle + side * (0.58 + r() * 0.18), len * 0.54, baseR * 0.36, depth - 2, side);
      }
    } else {
      tips.push([ex, ey]);
    }
  }

  // Primary structural boughs rooted deep inside the trunk crown so joints blend seamlessly
  growBranch(924, 368, -2.32, 98, 12.2, 3, -1);
  growBranch(932, 344, -1.68, 108, 11.4, 3, -1);
  growBranch(946, 356, -0.82, 102, 11.6, 3, 1);
  growBranch(912, 378, -2.74, 82, 7.6, 2, -1);
  growBranch(958, 376, -0.44, 78, 7.2, 2, 1);

  // Overlapping individual leaves clustered organically around every branch tip
  const canopyLeaves: LeafInstance[] = [];
  const sortedTips = tips.slice().sort((a, b) => a[1] - b[1]);
  const perTipMin = season === 'winter' ? 9 : 16;
  const perTipVar = season === 'winter' ? 8 : 14;
  for (const [x, y] of sortedTips) {
    const count = perTipMin + Math.floor(r() * perTipVar);
    for (let k = 0; k < count; k++) {
      const a = r() * Math.PI * 2;
      const rad = Math.sqrt(r());
      canopyLeaves.push({
        x: x + Math.cos(a) * rad * 38,
        y: y + Math.sin(a) * rad * 26,
        rot: r() * 360,
        scale: 0.65 + r() * 0.72,
        color: s.leaves[Math.floor(r() * s.leaves.length)],
      });
    }
  }

  // Fallen leaves resting around the root base
  const groundLeaves: LeafInstance[] = [];
  for (let i = 0; i < 120; i++) {
    groundLeaves.push({
      x: 720 + r() * 440,
      y: 492 + r() * 40,
      rot: r() * 70 - 35,
      scale: 0.42 + r() * 0.48,
      color: s.leaves[Math.floor(r() * s.leaves.length)],
    });
  }

  // Grass tufts & subtle ground grain
  const grasses: GrassTuft[] = [];
  for (let i = 0; i < 240; i++) {
    const x = r() * 1280;
    const y = 478 + r() * 102;
    if (y < 502 - 22 * Math.sin(x / 155)) continue;
    grasses.push({
      x,
      y,
      scale: 0.4 + r() * 0.6,
      color: r() > 0.5 ? s.hills[1] : '#e4c68b',
      isBlade: i % 3 === 0,
    });
  }

  return { branches, canopyLeaves, groundLeaves, grasses };
}

interface DriftingLeaf {
  x: number;
  y: number;
  size: number;
  vy: number;
  vx: number;
  swayAmp: number;
  swayFreq: number;
  angle: number;
  spin: number;
  alpha: number;
  color: string;
  phase: number;
}

export interface SeasonalBackdropProps {
  seasonOverride?: Season;
  timeOverride?: TimeOfDay;
}

export const SeasonalBackdrop: React.FC<SeasonalBackdropProps> = ({
  seasonOverride,
  timeOverride,
}) => {
  const [hour, setHour] = React.useState<number>(() => new Date().getHours());
  useEffect(() => {
    const id = window.setInterval(() => setHour(new Date().getHours()), 60_000);
    return () => window.clearInterval(id);
  }, []);

  const season = useMemo(() => seasonOverride ?? getCurrentSeason(), [seasonOverride]);
  const timeOfDay = useMemo(() => timeOverride ?? getTimeOfDay(hour), [timeOverride, hour]);
  const theme = SEASON_THEMES[season];
  const dayLight = DAYLIGHT_OVERLAY[timeOfDay];
  const skyColors = dayLight.sky ?? theme.sky;
  const scene = useMemo(() => buildTreeScene(season), [season]);
  const stars = useMemo(() => {
    const r = seededRng(2026);
    return Array.from({ length: 46 }, (_, i) => ({
      id: i,
      x: r() * 1240,
      y: r() * 290,
      rad: 0.7 + r() * 1.4,
      alpha: 0.25 + r() * 0.65,
    }));
  }, []);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  // Silky 60fps falling veined leaves drifting from the canopy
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

    const leaves: DriftingLeaf[] = Array.from({ length: 34 }, (_, i) => ({
      x: width * (0.35 + Math.random() * 0.72),
      y: Math.random() * height,
      size: 7.5 + Math.random() * 9.5,
      vy: 0.45 + Math.random() * 0.72,
      vx: -0.55 - Math.random() * 0.55,
      swayAmp: 0.55 + Math.random() * 0.95,
      swayFreq: 0.01 + Math.random() * 0.014,
      angle: Math.random() * Math.PI * 2,
      spin: (Math.random() - 0.5) * 0.032,
      alpha: 0.58 + Math.random() * 0.34,
      color: theme.leaves[i % theme.leaves.length],
      phase: Math.random() * Math.PI * 2,
    }));

    let tick = 0;
    const draw = () => {
      tick += 1;
      ctx.clearRect(0, 0, width, height);

      for (const l of leaves) {
        l.y += l.vy;
        l.x += l.vx + Math.sin(tick * l.swayFreq + l.phase) * l.swayAmp;
        l.angle += l.spin;

        if (l.y > height + 30 || l.x < -36) {
          l.y = -18 - Math.random() * 40;
          l.x = width * (0.42 + Math.random() * 0.68);
        }

        ctx.save();
        ctx.translate(l.x, l.y);
        ctx.rotate(l.angle);
        ctx.globalAlpha = l.alpha;

        // Organic pointed leaf blade matching the canopy tree
        ctx.fillStyle = l.color;
        ctx.beginPath();
        ctx.moveTo(-l.size, 0);
        ctx.bezierCurveTo(-l.size * 0.55, -l.size * 0.68, l.size * 0.45, -l.size * 0.78, l.size * 1.1, -l.size * 0.22);
        ctx.bezierCurveTo(l.size * 0.65, l.size * 0.45, -l.size * 0.22, l.size * 0.78, -l.size, 0);
        ctx.closePath();
        ctx.fill();

        // Delicate central vein
        ctx.strokeStyle = theme.vein;
        ctx.lineWidth = 0.85;
        ctx.globalAlpha = l.alpha * 0.55;
        ctx.beginPath();
        ctx.moveTo(-l.size * 0.9, l.size * 0.08);
        ctx.quadraticCurveTo(0, -l.size * 0.1, l.size * 0.88, -l.size * 0.2);
        ctx.stroke();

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
      {/* Illustrated Procedural Seasonal Landscape & Realistic Branching Canopy Tree */}
      <svg
        viewBox="0 0 1280 600"
        preserveAspectRatio="xMaxYMax slice"
        className="h-full w-full select-none opacity-[0.82]"
        aria-label={`Illustrated ${theme.name.toLowerCase()} canopy landscape`}
      >
        <defs>
          <linearGradient id="canopy-sky" x2="0" y2="1">
            <stop offset="0%" stopColor={skyColors[0]} />
            <stop offset="58%" stopColor={skyColors[1]} />
            <stop offset="100%" stopColor={skyColors[2]} />
          </linearGradient>
          <radialGradient id="canopy-sun-glow">
            <stop offset="0%" stopColor={dayLight.celestialColor} stopOpacity="0.85" />
            <stop offset="100%" stopColor={dayLight.celestialColor} stopOpacity="0" />
          </radialGradient>
          <linearGradient id="canopy-bark" x1="0" x2="1" y1="0" y2="0.15">
            <stop offset="0%" stopColor="#423225" />
            <stop offset="42%" stopColor="#7b5239" />
            <stop offset="72%" stopColor="#563923" />
            <stop offset="100%" stopColor="#352b20" />
          </linearGradient>
          <pattern id="canopy-grain" width="7" height="7" patternUnits="userSpaceOnUse">
            <circle cx="1" cy="2" r="0.6" fill="#45372a" opacity="0.16" />
            <circle cx="5" cy="5" r="0.55" fill="#fff7e0" opacity="0.32" />
          </pattern>
          <path id="canopy-leaf" d="M-9 0 C-5 -6 4 -7 10 -2 C6 4 -2 7 -9 0Z" />
          <path
            id="canopy-grass"
            d="M0 0q-2 -7 -5 -10M0 0q1 -8 4 -12M0 0q4 -5 8 -6"
            fill="none"
            strokeLinecap="round"
          />
        </defs>

        {/* Seasonal Sky, Stars & Sun/Moon */}
        <rect width="1280" height="600" fill="url(#canopy-sky)" />
        {dayLight.showStars && (
          <g>
            {stars.map((st) => (
              <circle
                key={st.id}
                cx={st.x.toFixed(1)}
                cy={st.y.toFixed(1)}
                r={st.rad.toFixed(2)}
                fill="#f6f0e2"
                opacity={st.alpha.toFixed(2)}
              />
            ))}
          </g>
        )}
        <circle cx="1058" cy={timeOfDay === 'dusk' || timeOfDay === 'dawn' ? 218 : 134} r="180" fill="url(#canopy-sun-glow)" />
        <circle
          cx="1058"
          cy={timeOfDay === 'dusk' || timeOfDay === 'dawn' ? 218 : 134}
          r={dayLight.celestial === 'moon' ? 42 : 54}
          fill={dayLight.celestialColor}
          opacity="0.9"
        />
        {dayLight.celestial === 'moon' && (
          <circle cx="1076" cy="122" r="36" fill={skyColors[0]} opacity="0.92" />
        )}

        {/* High thin clouds */}
        <g fill="none" stroke={skyColors[2]} strokeLinecap="round" opacity={timeOfDay === 'night' ? '0.2' : '0.58'}>
          <path d="M40 78q95 -14 176 0t160 -2" strokeWidth="3.2" />
          <path d="M240 112q90 -10 170 -2" strokeWidth="2.2" />
          <path d="M510 66q60 -9 130 -3" strokeWidth="2" />
          <path d="M1110 62q78 -8 152 -3" strokeWidth="3" />
        </g>

        {/* Distant birds (day/dawn/dusk only) */}
        {dayLight.showBirds && (
          <g fill="none" stroke="#5c4d3e" strokeWidth="1.6" strokeLinecap="round" opacity="0.65">
            <path d="M535 142q8 -3 14 3q4 -8 12 -9" />
            <path d="M578 124q6 -2 10 2q3 -5 9 -6" />
          </g>
        )}

        {/* Layered Rolling Hills */}
        <path
          d="M0 362 Q120 296 250 330 T500 314 Q620 264 748 322 T1000 308 Q1150 260 1280 318 L1280 600H0Z"
          fill={theme.hills[0]}
        />
        <path
          d="M0 392 Q120 350 260 370 T500 354 Q635 305 785 360 T1035 348 Q1165 308 1280 340 V600H0Z"
          fill={theme.hills[1]}
        />
        <path
          d="M0 426 Q135 376 280 408 T555 390 Q685 348 815 396 T1080 378 Q1185 354 1280 384 V600H0Z"
          fill={theme.hills[2]}
        />
        <path
          d="M0 462 Q185 415 365 446 T680 432 Q810 392 980 432 T1280 416 V600H0Z"
          fill={theme.hills[3]}
        />

        {/* Delicate engraved contour lines in distant hills */}
        <g fill="none" stroke={theme.sky[2]} opacity="0.24" strokeWidth="1">
          {[0, 1, 2, 3, 4, 5].map((j) => {
            const y = 382 + j * 9;
            return (
              <path
                key={j}
                d={`M0 ${y} Q130 ${y - 34} 260 ${y - 14} T520 ${y - 28} Q660 ${y - 54} 810 ${y - 18} T1080 ${y - 26} Q1180 ${y - 42} 1280 ${y - 20}`}
              />
            );
          })}
        </g>

        {/* Ground grass & texture */}
        {scene.grasses.map((g, i) =>
          g.isBlade ? (
            <use
              key={i}
              href="#canopy-grass"
              transform={`translate(${g.x.toFixed(1)} ${g.y.toFixed(1)}) scale(${g.scale.toFixed(2)})`}
              stroke={g.color}
              opacity="0.52"
              strokeWidth="1.2"
            />
          ) : (
            <ellipse
              key={i}
              cx={g.x}
              cy={g.y}
              rx={1.8 * g.scale}
              ry="0.8"
              fill={g.color}
              opacity="0.45"
            />
          )
        )}

        {/* Tree ground shadow */}
        <ellipse cx="948" cy="512" rx="158" ry="20" fill="#2a2219" opacity="0.28" />

        {/* Hand-shaped bark trunk & root flare */}
        <path
          d="M866 516 Q902 502 906 462 Q912 414 900 376 Q894 350 874 328 Q910 344 926 368 Q930 338 920 302 L938 286 Q952 322 950 348 Q974 324 998 310 Q976 346 964 380 Q954 416 964 464 Q970 494 1012 510 Q984 506 972 504 L990 520 Q956 512 942 506 Q930 516 904 522 L916 504 Q890 516 866 516Z"
          fill="url(#canopy-bark)"
        />
        {/* Vertical bark grain highlights */}
        <g fill="none" stroke="#b17b4c" opacity="0.52" strokeLinecap="round">
          <path d="M922 496 Q930 452 920 412 T912 364" strokeWidth="2.8" />
          <path d="M942 502 Q936 464 942 426 T938 362" strokeWidth="2.2" />
          <path d="M956 492 Q946 456 952 416" strokeWidth="1.6" />
          <path d="M910 482 Q918 446 908 412" strokeWidth="1.6" />
        </g>

        {/* Tapered Organic Branches — seamless bark fill pass, then soft sunlight highlight pass */}
        <g>
          {scene.branches.map((b, i) => (
            <path key={`bark-${i}`} d={b.d} fill={b.fill} />
          ))}
        </g>
        <g opacity="0.58">
          {scene.branches.map((b, i) =>
            b.hiD ? <path key={`hi-${i}`} d={b.hiD} fill="#a06d48" /> : null
          )}
        </g>

        {/* Overlapping Individual Seasonal Leaf Clusters */}
        {scene.canopyLeaves.map((l, i) => (
          <use
            key={i}
            href="#canopy-leaf"
            fill={l.color}
            transform={`translate(${l.x.toFixed(1)} ${l.y.toFixed(1)}) rotate(${l.rot.toFixed(0)}) scale(${l.scale.toFixed(2)})`}
          />
        ))}

        {/* Fallen Leaves resting along the base of the tree */}
        {scene.groundLeaves.map((l, i) => (
          <use
            key={i}
            href="#canopy-leaf"
            fill={l.color}
            transform={`translate(${l.x.toFixed(1)} ${l.y.toFixed(1)}) rotate(${l.rot.toFixed(0)}) scale(${l.scale.toFixed(2)})`}
          />
        ))}

        {/* Time-of-day atmospheric tint over hills */}
        {dayLight.hillOpacity > 0 && (
          <rect
            width="1280"
            height="600"
            fill={dayLight.hillTint}
            opacity={dayLight.hillOpacity}
          />
        )}

        {/* Subtle warm paper grain */}
        <rect width="1280" height="600" fill="url(#canopy-grain)" opacity="0.32" />
      </svg>

      {/* Soft translucent left wash so headline & Froggy stay effortlessly readable */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background: dayLight.wash,
        }}
      />

      {/* Slow sliding transparent mirror sheen gliding diagonally across the scene */}
      <motion.div
        className="absolute -inset-y-24 w-[28vw] min-w-[240px] max-w-[420px] -skew-x-12"
        style={{
          background:
            'linear-gradient(90deg, transparent 0%, rgba(255,250,240,0.08) 32%, rgba(255,252,245,0.26) 50%, rgba(255,250,240,0.08) 68%, transparent 100%)',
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

      {/* Drifting veined seasonal leaves falling from the canopy */}
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />
    </div>
  );
};
