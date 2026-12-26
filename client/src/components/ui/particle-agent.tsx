"use client";

import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";

/*
 * High-density sculptural Particle Agent bust.
 * Stratified anatomical cross-sections + surface-area sampling + depth-faded
 * obsidian core + pre-rendered luminous glow sprites = solid, glossy rim-lit
 * figure that looks sharp at 60fps with zero 3D library overhead.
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
  angle: number;
  isEye?: boolean;
  isRimBoost?: boolean;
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
    hx = 0.36 * c * (1 + 0.28 * t);
    hz = 0.41 * c * (1 + 0.2 * t);
  }
  let bx = 0;
  let bz = 0;
  if (y < 0.28) {
    const slope = 0.155 + (-0.08 - y) * 1.95;
    bx = -smoothMax(-smoothMax(0.155, slope, 0.15), -0.98, 0.28);
    bz = 0.16 + 0.15 * smooth(-0.08, -0.58, y);
  }
  return {
    rx: smoothMax(hx, bx, 0.028),
    rz: smoothMax(hz, bz, 0.028),
    cz: -0.025 + 0.075 * smooth(-0.1, 0.26, y),
    n: 2 + 0.65 * smooth(-0.14, -0.62, y),
  };
}

function buildBustPoints(ringCount: number, pointsPerRing: number): Point3D[] {
  const rand = mulberry(1337);
  const pts: Point3D[] = [];
  const top = 0.99;
  const bottom = -0.98;
  const lift = 0.02;

  // Stratified latitude rings give silky sculpted contours (no patchy holes!)
  for (let r = 0; r < ringCount; r++) {
    const v = r / (ringCount - 1);
    const y = bottom + (top - bottom) * v;
    const sec = bustSection(y);
    const ringScale = Math.max(0.32, Math.min(1.5, (sec.rx + sec.rz) * 1.35));
    const count = Math.round(pointsPerRing * ringScale);
    const offset = (r % 2) * (Math.PI / Math.max(count, 1));

    for (let j = 0; j < count; j++) {
      const jitter = (rand() - 0.5) * 0.04;
      const theta = (j / count) * Math.PI * 2 + offset + jitter;
      const c = Math.cos(theta);
      const s = Math.sin(theta);
      const e = 2 / sec.n;
      const x = sec.rx * Math.sign(c) * Math.abs(c) ** e;
      const z = sec.cz + sec.rz * Math.sign(s) * Math.abs(s) ** e;

      // Finite-difference surface normal
      const eps = 0.01;
      const secUp = bustSection(Math.min(top, y + eps));
      const secDn = bustSection(Math.max(bottom, y - eps));
      const rxSlope = (secUp.rx - secDn.rx) / (2 * eps);
      const rzSlope = (secUp.rz - secDn.rz) / (2 * eps);

      const nRawX = c / Math.max(sec.rx, 0.04);
      const nRawZ = s / Math.max(sec.rz, 0.04);
      const nRawY = -(rxSlope * c * c + rzSlope * s * s) * 0.85;
      const len = Math.hypot(nRawX, nRawY, nRawZ) || 1;

      pts.push({
        x,
        y: y + lift,
        z,
        nx: nRawX / len,
        ny: nRawY / len,
        nz: nRawZ / len,
        seed: rand(),
        angle: theta,
        isRimBoost: r % 3 === 0,
      });
    }
  }

  // Crisp almond eyes on the front of the head
  for (let i = 0; i < 240; i++) {
    const side = i % 2 === 0 ? 1 : -1;
    const u = rand() * 2 - 1;
    const v = (rand() * 2 - 1) * Math.pow(Math.max(0, 1 - u * u), 0.72);
    const x = side * (0.145 + u * 0.064);
    const y = lift + 0.47 + v * 0.019 + 0.012 * u;
    const sec = bustSection(y - lift);
    const fx = Math.min(0.99, Math.abs(x) / Math.max(sec.rx, 0.1));
    const z = sec.cz + sec.rz * Math.pow(1 - Math.pow(fx, sec.n), 1 / sec.n) + 0.012;
    pts.push({
      x,
      y,
      z,
      nx: x * 0.25,
      ny: 0,
      nz: 0.96,
      seed: rand(),
      angle: 0,
      isEye: true,
    });
  }

  return pts;
}

const BUST_CACHE = buildBustPoints(84, 72);

// Pre-render soft radial glow dot sprites once per color family
function makeSprite(rgb: [number, number, number]): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = c.height = 32;
  const g = c.getContext("2d")!;
  const grad = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  grad.addColorStop(0, `rgba(${rgb[0]},${rgb[1]},${rgb[2]},1)`);
  grad.addColorStop(0.32, `rgba(${rgb[0]},${rgb[1]},${rgb[2]},0.65)`);
  grad.addColorStop(0.65, `rgba(${rgb[0]},${rgb[1]},${rgb[2]},0.16)`);
  grad.addColorStop(1, `rgba(${rgb[0]},${rgb[1]},${rgb[2]},0)`);
  g.fillStyle = grad;
  g.fillRect(0, 0, 32, 32);
  return c;
}

export interface ParticleAgentProps {
  state?: ParticleAgentState;
  className?: string;
  accentColor?: [number, number, number];
}

export function ParticleAgent({
  state = "idle",
  className,
  accentColor = [243, 231, 208],
}: ParticleAgentProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stateRef = useRef<ParticleAgentState>(state);
  stateRef.current = state;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const baseSprite = makeSprite(accentColor);
    const goldSprite = makeSprite([236, 182, 74]);
    const jadeSprite = makeSprite([156, 214, 174]);
    const rustSprite = makeSprite([224, 112, 82]);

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
      if (
        w > 0 &&
        h > 0 &&
        (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr))
      ) {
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
      const t = reduceMotion ? 1.4 : now / 1000 - start;
      const st = stateRef.current;

      const follow = st === "idle" || st === "listening" ? 1 : 0.25;
      pointer.x += (pointer.tx * follow - pointer.x) * 0.065;
      pointer.y += (pointer.ty * follow - pointer.y) * 0.065;

      const w = canvas.width;
      const h = canvas.height;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      ctx.clearRect(0, 0, w, h);

      // Soft warm ambient halo behind the bust
      const halo = ctx.createRadialGradient(
        w * 0.5,
        h * 0.44,
        w * 0.04,
        w * 0.5,
        h * 0.46,
        Math.min(w, h) * 0.48
      );
      if (st === "done") {
        halo.addColorStop(0, "rgba(156, 214, 174, 0.14)");
      } else if (st === "thinking" || st === "review") {
        halo.addColorStop(0, "rgba(203, 146, 42, 0.16)");
      } else if (st === "error") {
        halo.addColorStop(0, "rgba(224, 112, 82, 0.14)");
      } else {
        halo.addColorStop(0, "rgba(243, 231, 208, 0.11)");
      }
      halo.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = halo;
      ctx.fillRect(0, 0, w, h);

      const scale = Math.min(w, h) * 0.46;
      const cx = w * 0.5;
      const cy = h * 0.54;

      const yaw =
        st === "thinking"
          ? Math.sin(t * 0.65) * 0.24
          : st === "asleep"
            ? 0
            : pointer.x * 0.3 + Math.sin(t * 0.32) * 0.06;
      const pitch =
        st === "asleep"
          ? 0.24
          : st === "listening"
            ? -0.05 + pointer.y * 0.1
            : pointer.y * 0.16 + Math.sin(t * 0.42) * 0.025;

      const cosY = Math.cos(yaw);
      const sinY = Math.sin(yaw);
      const cosP = Math.cos(pitch);
      const sinP = Math.sin(pitch);

      const breath = 1 + Math.sin(t * 1.4) * 0.013;

      ctx.globalCompositeOperation = "lighter";

      for (let i = 0; i < BUST_CACHE.length; i++) {
        const pt = BUST_CACHE[i];
        let x = pt.x * breath;
        let y = pt.y * breath;
        let z = pt.z * breath;

        const isHead = smooth(0.08, 0.26, y - 0.02);
        let glow = 0;
        let sprite = baseSprite;

        if (st === "thinking") {
          const band = Math.floor((y - 0.02) * 11);
          const spd = (band % 2 === 0 ? 1 : -1) * (1.8 + (Math.abs(band) % 3) * 0.8);
          const streak = Math.pow(0.5 + 0.5 * Math.sin(pt.angle * 2 + t * spd + band * 0.9), 6);
          const climb = Math.pow(0.5 + 0.5 * Math.sin(y * 8 - t * 3.8), 10);
          glow = isHead * streak * 1.1 + (1 - isHead) * climb * 0.55;
          if (glow > 0.28) {
            sprite = goldSprite;
            const lift = glow * 0.022;
            x += pt.nx * lift;
            z += pt.nz * lift;
          }
        } else if (st === "review" || st === "reading") {
          const pass = (t * 0.36) % 1;
          const beamY = 1.05 - pass * 2.1;
          const beam = Math.exp(-Math.pow((y - beamY) * 13, 2));
          const scanLines =
            Math.abs(Math.sin(y * 32)) > 0.92 && y > beamY && y < beamY + 0.72 ? 0.35 : 0;
          glow = beam * 1.25 + scanLines;
          if (beam > 0.22) sprite = goldSprite;
        } else if (st === "listening") {
          glow = isHead * 0.22 * smooth(0.15, 0.75, pt.nz);
        } else if (st === "speaking") {
          const mouthY = Math.abs(y - 0.32);
          const wave = 0.015 + Math.abs(Math.sin(t * 8.5) * Math.sin(t * 3.1)) * 0.055;
          if (Math.abs(x) < 0.16 && pt.nz > 0.35 && mouthY < wave) {
            glow = 1.15;
            sprite = goldSprite;
          }
        } else if (st === "error") {
          const slice = Math.floor(y * 15);
          const slip = Math.sin(slice * 13 + Math.floor(t * 6.5) * 3.7);
          if (Math.abs(slip) > 0.76) {
            x += slip * 0.1;
            glow = 0.9;
            sprite = rustSprite;
          }
        } else if (st === "done") {
          const pulse = Math.pow(0.5 + 0.5 * Math.sin(t * 2.8 - y * 4.5), 5);
          glow = pulse * 0.95;
          if (pulse > 0.28) sprite = jadeSprite;
        } else {
          // Gentle travelling shimmer along the rim in idle
          const wave = Math.pow(0.5 + 0.5 * Math.sin(y * 3.2 - t * 1.2 + pt.angle), 7);
          glow = wave * 0.24;
        }

        // Rotate into camera space
        const rx = cosY * x + sinY * z;
        const rz1 = -sinY * x + cosY * z;
        const ry = cosP * y - sinP * rz1;
        const rz = sinP * y + cosP * rz1;

        const rnx = cosY * pt.nx + sinY * pt.nz;
        const rnz1 = -sinY * pt.nx + cosY * pt.nz;
        const rny = cosP * pt.ny - sinP * rnz1;
        const rnz = sinP * pt.ny + cosP * rnz1;

        if (rnz < -0.18 && !pt.isEye) continue;

        const rim = Math.pow(1 - Math.max(0, rnz), 2.1);
        const keyLight = Math.pow(Math.max(0, -rnx * 0.5 + rny * 0.65 + rnz * 0.42), 2.0);
        const hemFade = smooth(-0.96, -0.32, pt.y);

        let alpha = (0.045 + rim * 0.72 + keyLight * 0.18 + glow * 0.62) * hemFade;
        if (pt.isRimBoost) alpha *= 1.15;
        if (st === "asleep") alpha *= 0.4;
        if (pt.isEye) {
          alpha =
            st === "reading" || st === "review"
              ? 0.95
              : st === "thinking"
                ? 0.55
                : st === "done"
                  ? 0.85
                  : 0.22;
          sprite = st === "done" ? jadeSprite : st === "review" ? goldSprite : baseSprite;
        }

        if (alpha <= 0.025) continue;

        const persp = 4.4 / (4.4 - rz);
        const sx = cx + rx * scale * persp;
        const sy = cy - ry * scale * persp;
        const dotSize =
          (pt.isEye ? 5.2 : 3.2 + rim * 3.4 + glow * 2.8) * dpr * persp;

        ctx.globalAlpha = Math.min(0.92, alpha);
        ctx.drawImage(sprite, sx - dotSize * 0.5, sy - dotSize * 0.5, dotSize, dotSize);
      }

      // Orbiting fine gold ring when thinking or review
      if (st === "thinking" || st === "review") {
        ctx.globalAlpha = 0.32;
        ctx.strokeStyle = "rgba(236, 182, 74, 0.75)";
        ctx.lineWidth = 1.2 * dpr;
        ctx.beginPath();
        const ringY = cy - scale * (st === "thinking" ? 0.58 : 0.04 + Math.sin(t * 0.9) * 0.4);
        ctx.ellipse(cx, ringY, scale * 0.58, scale * 0.12, Math.sin(t * 0.6) * 0.1, 0, Math.PI * 2);
        ctx.stroke();
      }

      ctx.globalCompositeOperation = "source-over";
      ctx.globalAlpha = 1;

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
