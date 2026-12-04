import { useEffect, useRef } from 'react';

export type OrbState = 'idle' | 'listening' | 'processing' | 'speaking';

interface AiOrbCanvasProps {
  /** 'hero' renders the large background Orb behind launcher icons; 'bubble' renders the miniature floating bubble */
  variant?: 'hero' | 'bubble';
  orbState: OrbState;
  /** Live normalized microphone amplitude (0..1) */
  audioLevel?: number;
  /** Reduces animation cadence for battery-saving mode */
  lowPowerMode?: boolean;
  /** Standby brightness in idle mode (0.22..1.0); smoothly brightens to 1.0 when active */
  idleDimness?: number;
  className?: string;
}

/**
 * Permanent Approved Hidayat AI Orb Visual Identity:
 * Transparent dark core with deep-blue (#1d4ed8 / #2563eb / #3b82f6) and purple (#6d28d9 / #7c3aed / #a855f7)
 * rotating light arcs, smooth breathing aura, and battery-efficient Canvas 2D rendering.
 */
export function AiOrbCanvas({
  variant = 'hero',
  orbState,
  audioLevel = 0,
  lowPowerMode = false,
  idleDimness = 0.42,
  className = '',
}: AiOrbCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef({ orbState, audioLevel, lowPowerMode, idleDimness });

  useEffect(() => {
    stateRef.current = { orbState, audioLevel, lowPowerMode, idleDimness };
  }, [orbState, audioLevel, lowPowerMode, idleDimness]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let animId = 0;
    let lastTimestamp = 0;
    let phase = 0;
    let smoothLevel = 0;
    let smoothBrightness = Math.max(0.22, Math.min(1, stateRef.current.idleDimness));

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;
      const dpr = Math.min(window.devicePixelRatio || 1, variant === 'bubble' ? 2 : 1.75);
      canvas.width = Math.round(rect.width * dpr);
      canvas.height = Math.round(rect.height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);

    const drawFrame = (timestamp: number) => {
      if (document.visibilityState === 'hidden') {
        animId = requestAnimationFrame(drawFrame);
        return;
      }

      const {
        orbState: curState,
        audioLevel: curAudio,
        lowPowerMode: lowPow,
        idleDimness: curIdleDim,
      } = stateRef.current;
      const targetFps = prefersReducedMotion ? 10 : lowPow || curState === 'idle' ? 20 : 60;
      const minInterval = 1000 / targetFps;

      if (timestamp - lastTimestamp < minInterval) {
        animId = requestAnimationFrame(drawFrame);
        return;
      }

      const dt = Math.min(0.05, (timestamp - lastTimestamp) / 1000 || 0.016);
      lastTimestamp = timestamp;

      const speedMultiplier =
        curState === 'listening'
          ? 2.1
          : curState === 'processing'
            ? 2.8
            : curState === 'speaking'
              ? 1.8
              : 0.65;

      if (!prefersReducedMotion) {
        phase += dt * speedMultiplier;
      }

      const targetLevel =
        curState === 'listening'
          ? Math.max(0.18, curAudio)
          : curState === 'speaking'
            ? 0.35 + Math.abs(Math.sin(phase * 3.2)) * 0.25
            : curState === 'processing'
              ? 0.28
              : 0;
      smoothLevel += (targetLevel - smoothLevel) * 0.14;

      const targetBrightness = curState === 'idle' ? Math.max(0.22, Math.min(1, curIdleDim)) : 1.0;
      smoothBrightness += (targetBrightness - smoothBrightness) * 0.14;

      const rect = canvas.getBoundingClientRect();
      const w = rect.width;
      const h = rect.height;
      const cx = w / 2;
      const cy = h / 2;
      const baseRadius = Math.min(w, h) * (variant === 'bubble' ? 0.37 : 0.34);
      const breathe = prefersReducedMotion ? 1 : 1 + Math.sin(phase * 1.15) * 0.032 + smoothLevel * 0.095;
      const r = baseRadius * breathe;

      ctx.clearRect(0, 0, w, h);
      ctx.save();
      ctx.globalAlpha = smoothBrightness;

      // 1. Subtle deep-blue & purple ambient energy halo
      const outerGlow = ctx.createRadialGradient(cx, cy, r * 0.45, cx, cy, r * 1.65);
      outerGlow.addColorStop(0, 'rgba(37, 99, 235, 0.26)');
      outerGlow.addColorStop(0.42, 'rgba(109, 40, 217, 0.16)');
      outerGlow.addColorStop(0.76, 'rgba(30, 58, 138, 0.05)');
      outerGlow.addColorStop(1, 'rgba(7, 9, 18, 0)');
      ctx.fillStyle = outerGlow;
      ctx.beginPath();
      ctx.arc(cx, cy, r * 1.65, 0, Math.PI * 2);
      ctx.fill();

      // 2. Transparent dark obsidian orb body
      const coreGrad = ctx.createRadialGradient(
        cx - r * 0.24,
        cy - r * 0.24,
        r * 0.08,
        cx,
        cy,
        r,
      );
      coreGrad.addColorStop(0, 'rgba(29, 78, 216, 0.36)');
      coreGrad.addColorStop(0.45, 'rgba(15, 23, 52, 0.72)');
      coreGrad.addColorStop(0.84, 'rgba(88, 28, 135, 0.44)');
      coreGrad.addColorStop(1, 'rgba(124, 58, 237, 0.28)');

      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fillStyle = coreGrad;
      ctx.fill();
      ctx.clip();

      // 3. Internal rotating aurora plumes (deep cobalt blue + royal neon violet)
      const plumes = [
        { angle: phase * 0.85, dist: r * 0.36, size: r * 0.82, color: 'rgba(37, 99, 235, 0.52)' },
        { angle: -phase * 0.65 + 2.1, dist: r * 0.34, size: r * 0.76, color: 'rgba(139, 92, 246, 0.48)' },
        { angle: phase * 1.2 + 4.2, dist: r * 0.28, size: r * 0.62, color: 'rgba(96, 165, 250, 0.38)' },
      ];

      ctx.globalCompositeOperation = 'screen';
      for (const p of plumes) {
        const px = cx + Math.cos(p.angle) * p.dist;
        const py = cy + Math.sin(p.angle) * p.dist;
        const g = ctx.createRadialGradient(px, py, 0, px, py, p.size);
        g.addColorStop(0, p.color);
        g.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(px, py, p.size, 0, Math.PI * 2);
        ctx.fill();
      }

      // 4. Inner swirling neon light ribbons
      const ribbonCount = variant === 'bubble' ? 2 : 3;
      for (let i = 0; i < ribbonCount; i++) {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(phase * (0.55 + i * 0.32) * (i % 2 === 0 ? 1 : -1) + i * 1.1);
        ctx.scale(1, 0.54 + i * 0.11);
        ctx.beginPath();
        ctx.arc(0, 0, r * (0.72 + i * 0.08), 0, Math.PI * 1.35);
        ctx.strokeStyle =
          i % 2 === 0
            ? `rgba(96, 165, 250, ${0.42 + smoothLevel * 0.35})`
            : `rgba(167, 139, 250, ${0.42 + smoothLevel * 0.35})`;
        ctx.lineWidth = variant === 'bubble' ? 1.8 : 2.5;
        ctx.lineCap = 'round';
        ctx.stroke();
        ctx.restore();
      }

      // 5. Specular dark-glass top rim reflection
      const spec = ctx.createRadialGradient(cx - r * 0.32, cy - r * 0.36, 0, cx - r * 0.25, cy - r * 0.28, r * 0.65);
      spec.addColorStop(0, 'rgba(224, 231, 255, 0.28)');
      spec.addColorStop(0.5, 'rgba(147, 197, 253, 0.06)');
      spec.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = spec;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // 6. Luminous outer rim ring (blue-to-purple gradient stroke)
      const rimGrad = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
      rimGrad.addColorStop(0, 'rgba(96, 165, 250, 0.85)');
      rimGrad.addColorStop(0.5, 'rgba(139, 92, 246, 0.72)');
      rimGrad.addColorStop(1, 'rgba(59, 130, 246, 0.88)');

      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.strokeStyle = rimGrad;
      ctx.lineWidth = variant === 'bubble' ? 1.6 : 2.2;
      ctx.stroke();

      // 7. Rotating orbital highlight arc around the perimeter
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(phase * 0.9);
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.07, -0.4, 0.95);
      ctx.strokeStyle = `rgba(147, 197, 253, ${0.42 + smoothLevel * 0.4})`;
      ctx.lineWidth = variant === 'bubble' ? 1.4 : 2;
      ctx.lineCap = 'round';
      ctx.stroke();

      ctx.rotate(Math.PI);
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.07, -0.35, 0.85);
      ctx.strokeStyle = `rgba(192, 132, 252, ${0.38 + smoothLevel * 0.4})`;
      ctx.lineWidth = variant === 'bubble' ? 1.4 : 2;
      ctx.lineCap = 'round';
      ctx.stroke();
      ctx.restore();

      // 8. Active acoustic pulse ring when listening or speaking
      if (smoothLevel > 0.04) {
        const pulseR = r * (1.14 + smoothLevel * 0.24);
        ctx.beginPath();
        ctx.arc(cx, cy, pulseR, 0, Math.PI * 2);
        ctx.strokeStyle =
          curState === 'listening'
            ? `rgba(96, 165, 250, ${Math.min(0.65, smoothLevel * 0.7)})`
            : `rgba(168, 85, 247, ${Math.min(0.6, smoothLevel * 0.65)})`;
        ctx.lineWidth = variant === 'bubble' ? 1.2 : 1.75;
        ctx.stroke();
      }

      ctx.restore();
      animId = requestAnimationFrame(drawFrame);
    };

    animId = requestAnimationFrame(drawFrame);

    return () => {
      cancelAnimationFrame(animId);
      observer.disconnect();
    };
  }, [variant]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`block pointer-events-none select-none ${className}`}
    />
  );
}
