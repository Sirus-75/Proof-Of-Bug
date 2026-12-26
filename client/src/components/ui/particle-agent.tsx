"use client";

import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";

/*
 * Particle Agent: a serene, faceless figure made of light-rimmed particles
 * reflecting what the AI agent is doing (idle, listening, thinking, reading,
 * speaking, review, error, asleep, done).
 *
 * Self-contained HTML5 Canvas 2D projection engine (works cleanly across all
 * GPUs/browsers with zero external 3D dependencies). Head follows cursor when idle.
 */

export type ParticleAgentState =
  | "idle"
  | "listening"
  | "thinking"
  | "reading"
  | "speaking"
  | "review"
  | "error"
  | "asleep"
  | "done";

interface Point3D {
  x: number;
  y: number;
  z: number;
  nx: number;
  ny: number;
  nz: number;
  seed: number;
  isEye?: boolean;
}

function mulberry(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const smooth = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const smoothMax = (a: number, b: number, k: number) => {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.max(a, b) + h * h * k * 0.25;
};

function bustSection(y: number) {
  const t = (y - 0.5) / 0.5;
  let hx = 0;
  let hz = 0;
  if (Math.abs(t) < 1) {
    const c = Math.sqrt(1 - t * t);
    hx = 0.37 * c * (1 + 0.3 * t);
    hz = 0.42 * c * (1 + 0.2 * t);
  }
  let bx = 0;
  let bz = 0;
  if (y < 0.3) {
    const slope = 0.16 + (-0.1 - y) * 1.9;
    bx = -smoothMax(-smoothMax(0.16, slope, 0.16), -1.0, 0.3);
    bz = 0.16 + 0.14 * smooth(-0.1, -0.6, y);
  }
  return {
    rx: smoothMax(hx, bx, 0.03),
    rz: smoothMax(hz, bz, 0.03),
    cz: -0.03 + 0.07 * smooth(-0.1, 0.25, y),
    n: 2 + 0.6 * smooth(-0.15, -0.65, y),
  };
}

function buildBustPoints(count: number): Point3D[] {
  const rand = mulberry(42);
  const pts: Point3D[] = [];
  const top = 1.0;
  const bottom = -1.02;
  const lift = 0.04;

  for (let i = 0; i < count; i++) {
    const u = rand();
    const y = bottom + (top - bottom) * (0.28 * u + 0.72 * Math.sqrt(u));
    const sec = bustSection(y);
    const theta = rand() * Math.PI * 2;
    const c = Math.cos(theta);
    const s = Math.sin(theta);
    const e = 2 / sec.n;
    const x = sec.rx * Math.sign(c) * Math.abs(c) ** e;
    const z = sec.cz + sec.rz * Math.sign(s) * Math.abs(s) ** e;

    const len = Math.hypot(x / Math.max(sec.rx, 0.05), (y - 0.15) * 0.28, (z - sec.cz) / Math.max(sec.rz, 0.05)) || 1;
    const nx = x / Math.max(sec.rx, 0.05) / len;
    const ny = ((y - 0.15) * 0.28) / len;
    const nz = ((z - sec.cz) / Math.max(sec.rz, 0.05)) / len;

    pts.push({ x, y: y + lift, z, nx, ny, nz, seed: rand() });
  }

  // Subtle eye-slit particles
  for (let i = 0; i < 180; i++) {
    const side = i % 2 === 0 ? 1 : -1;
    const u = rand() * 2 - 1;
    const v = (rand() * 2 - 1) * Math.sqrt(Math.max(0, 1 - u * u));
    const x = side * (0.15 + u * 0.064);
    const y = lift + 0.47 + v * 0.018 + 0.01 * u;
    const sec = bustSection(y - lift);
    const fx = Math.min(0.99, Math.abs(x) / Math.max(sec.rx, 0.1));
    const z = sec.cz + sec.rz * Math.pow(1 - Math.pow(fx, sec.n), 1 / sec.n) + 0.01;
    pts.push({ x, y, z, nx: x * 0.3, ny: 0, nz: 0.95, seed: rand(), isEye: true });
  }

  return pts;
}

const BUST_CACHE = buildBustPoints(2600);

export interface ParticleAgentProps {
  state?: ParticleAgentState;
  className?: string;
  accentColor?: [number, number, number];
}

export function ParticleAgent({
  state = "idle",
  className,
  accentColor = [234, 227, 213],
}: ParticleAgentProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stateRef = useRef<ParticleAgentState>(state);
  stateRef.current = state;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf = 0;
    let visible = true;
    const start = performance.now() / 1000;
    const pointer = { x: 0, y: 0, tx: 0, ty: 0 };

    const onMove = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect();
      const nx = ((e.clientX - (r.left + r.width / 2)) / Math.max(r.width, 1)) * 2;
      const ny = ((e.clientY - (r.top + r.height / 2)) / Math.max(r.height, 1)) * 2;
      pointer.tx = Math.max(-1, Math.min(1, nx));
      pointer.ty = Math.max(-1, Math.min(1, ny));
    };
    const onLeave = () => {
      pointer.tx = 0;
      pointer.ty = 0;
    };

    window.addEventListener("pointermove", onMove, { passive: true });
    document.documentElement.addEventListener("pointerleave", onLeave);

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      if (w > 0 && h > 0 && (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr))) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }
    };

    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    resize();

    const io = new IntersectionObserver(([entry]) => {
      visible = Boolean(entry?.isIntersecting);
      if (visible && !raf) raf = requestAnimationFrame(frame);
    });
    io.observe(canvas);

    function frame(now: number) {
      raf = 0;
      if (!visible || !ctx || !canvas) return;
      const t = reduceMotion ? 1.2 : now / 1000 - start;
      const st = stateRef.current;

      // Smooth pointer tracking only when idle/listening
      const follow = st === "idle" || st === "listening" ? 1 : 0;
      pointer.x += (pointer.tx * follow - pointer.x) * 0.06;
      pointer.y += (pointer.ty * follow - pointer.y) * 0.06;

      const w = canvas.width;
      const h = canvas.height;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      ctx.clearRect(0, 0, w, h);

      const scale = Math.min(w, h) * 0.44;
      const cx = w / 2;
      const cy = h * 0.56;

      const yaw =
        st === "thinking"
          ? Math.sin(t * 0.6) * 0.22
          : st === "asleep"
            ? 0
            : pointer.x * 0.28 + Math.sin(t * 0.35) * 0.08;
      const pitch =
        st === "asleep"
          ? 0.24
          : st === "listening"
            ? -0.06 + pointer.y * 0.1
            : pointer.y * 0.16 + Math.sin(t * 0.4) * 0.03;

      const cosY = Math.cos(yaw);
      const sinY = Math.sin(yaw);
      const cosP = Math.cos(pitch);
      const sinP = Math.sin(pitch);

      const [ar, ag, ab] = accentColor;
      const breath = 1 + Math.sin(t * 1.4) * 0.015;

      for (let i = 0; i < BUST_CACHE.length; i++) {
        const pt = BUST_CACHE[i];
        let x = pt.x * breath;
        let y = pt.y * breath;
        let z = pt.z * breath;

        let extraGlow = 0;

        if (st === "thinking") {
          const band = Math.floor((y - 0.04) * 9);
          const wave = Math.pow(0.5 + 0.5 * Math.sin(Math.atan2(x, z) * 2 + t * ((band % 2 === 0 ? 1 : -1) * 2.6 + pt.seed)), 5);
          extraGlow += wave * 0.72;
          const lift = wave * 0.028 * (pt.y > 0.08 ? 1 : 0.3);
          x += pt.nx * lift;
          z += pt.nz * lift;
        } else if (st === "listening") {
          if (y > 0.08) extraGlow += 0.22 * smooth(0.1, 0.7, pt.nz);
        } else if (st === "review" || st === "reading") {
          const beamY = 1.0 - ((t * 0.42) % 1) * 2.0;
          const beam = Math.exp(-Math.pow((y - beamY) * 10, 2));
          extraGlow += beam * 0.85;
        } else if (st === "speaking") {
          const mouthY = Math.abs(y - 0.32);
          const wave = 0.02 + Math.abs(Math.sin(t * 9) * Math.sin(t * 3.1)) * 0.06;
          if (Math.abs(x) < 0.16 && pt.nz > 0.3 && mouthY < wave) {
            extraGlow += 0.9;
          }
        } else if (st === "error") {
          const slice = Math.floor(y * 14);
          const slip = Math.sin(slice * 11 + Math.floor(t * 6) * 3.1);
          if (Math.abs(slip) > 0.78) {
            x += slip * 0.1;
            extraGlow += 0.6;
          }
        } else if (st === "done") {
          const pulse = Math.pow(0.5 + 0.5 * Math.sin(t * 3 - y * 4), 4);
          extraGlow += pulse * 0.55;
        }

        // Rotate
        const rx = cosY * x + sinY * z;
        const rz1 = -sinY * x + cosY * z;
        const ry = cosP * y - sinP * rz1;
        const rz = sinP * y + cosP * rz1;

        const rnx = cosY * pt.nx + sinY * pt.nz;
        const rnz1 = -sinY * pt.nx + cosY * pt.nz;
        const rnz = sinP * pt.ny + cosP * rnz1;

        // Back-face fade + rim light
        if (rnz < -0.25 && !pt.isEye) continue;
        const rim = Math.pow(1 - Math.max(0, rnz), 1.85);
        const keyLight = Math.max(0, -rnx * 0.45 + pt.ny * 0.55 + rnz * 0.4);
        const hemFade = smooth(-0.98, -0.35, pt.y);

        let alpha = (0.08 + rim * 0.65 + keyLight * 0.2 + extraGlow * 0.65) * hemFade;
        if (st === "asleep") alpha *= 0.45;
        if (pt.isEye) {
          alpha = st === "reading" || st === "review" ? 0.92 : st === "listening" ? 0.42 : 0.12;
        }

        const persp = 4.2 / (4.2 - rz);
        const sx = cx + rx * scale * persp;
        const sy = cy - ry * scale * persp;
        const radius = (pt.isEye ? 1.45 : 0.95 + rim * 0.75 + extraGlow * 0.55) * dpr * persp;

        if (alpha <= 0.02) continue;

        let rCol = ar;
        let gCol = ag;
        let bCol = ab;
        if (st === "error" && extraGlow > 0.3) {
          rCol = 225;
          gCol = 98;
          bCol = 82;
        } else if (st === "done" && extraGlow > 0.25) {
          rCol = 152;
          gCol = 212;
          bCol = 178;
        } else if (st === "thinking" && extraGlow > 0.3) {
          rCol = 216;
          gCol = 192;
          bCol = 138;
        }

        ctx.fillStyle = `rgba(${rCol},${gCol},${bCol},${Math.min(0.95, alpha).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(sx, sy, Math.max(0.6, radius), 0, Math.PI * 2);
        ctx.fill();
      }

      if (visible && !reduceMotion) {
        raf = requestAnimationFrame(frame);
      }
    }

    raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      window.removeEventListener("pointermove", onMove);
      document.documentElement.removeEventListener("pointerleave", onLeave);
    };
  }, [accentColor]);

  return (
    <canvas
      ref={canvasRef}
      role="img"
      aria-label={`AI Agent (${state})`}
      className={cn("block h-full w-full select-none", className)}
    />
  );
}

export default ParticleAgent;
