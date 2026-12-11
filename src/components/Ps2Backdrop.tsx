import React, { useEffect, useRef } from 'react';

interface Pillar {
  nx: number; // normalized offset from center (-1.2 .. 1.2)
  ny: number;
  z: number;
  baseZ: number;
  size: number;
  phase: number;
  speed: number;
  alpha: number;
}

interface Orb {
  color: string;
  angle: number;
  speed: number;
  rx: number;
  ry: number;
  phase: number;
  trail: { x: number; y: number }[];
}

export const Ps2Backdrop: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    const handleResize = () => {
      if (!canvas) return;
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    };
    window.addEventListener('resize', handleResize);

    // Full-viewport 3D geometric PS2 monolith pillars spanning edge-to-edge
    const pillars: Pillar[] = [];
    for (let gx = -6; gx <= 6; gx++) {
      for (let gy = -4; gy <= 4; gy++) {
        const dist = Math.hypot(gx, gy);
        if (dist < 0.7) continue;
        if (Math.random() < 0.36) continue;

        const baseZ = 140 + Math.random() * 320;
        pillars.push({
          nx: gx / 5.2 + (Math.random() - 0.5) * 0.08,
          ny: gy / 3.6 + (Math.random() - 0.5) * 0.08,
          z: baseZ,
          baseZ,
          size: 77 + Math.random() * 41,
          phase: Math.random() * Math.PI * 2,
          speed: 0.35 + Math.random() * 0.45,
          alpha: 0.38 + Math.random() * 0.45,
        });
      }
    }

    // Flowing PS2 light orbs sweeping across the entire viewport (including outer margins)
    const orbs: Orb[] = [
      { color: '#4ade80', angle: 0.4, speed: 0.010, rx: 0.44, ry: 0.38, phase: 0.0, trail: [] },
      { color: '#a855f7', angle: 2.1, speed: -0.0085, rx: 0.48, ry: 0.42, phase: 1.4, trail: [] },
      { color: '#f43f5e', angle: 4.0, speed: 0.012, rx: 0.42, ry: 0.45, phase: 2.7, trail: [] },
      { color: '#60a5fa', angle: 5.2, speed: -0.011, rx: 0.47, ry: 0.34, phase: 4.1, trail: [] },
      { color: '#38bdf8', angle: 1.1, speed: 0.009, rx: 0.46, ry: 0.46, phase: 5.0, trail: [] },
    ];

    let rafId = 0;
    let t = 0;

    const draw = () => {
      t += prefersReducedMotion ? 0 : 0.016;

      // 1. Deep void black + wide PS2 cobalt-blue nebula glow
      ctx.fillStyle = '#000000';
      ctx.fillRect(0, 0, width, height);

      const cx = width * 0.5;
      const cy = height * 0.5;
      const glowRadius = Math.max(width, height) * 0.85;
      const bgGlow = ctx.createRadialGradient(cx, cy, 0, cx, cy, glowRadius);
      bgGlow.addColorStop(0, 'rgba(37, 99, 235, 0.34)');
      bgGlow.addColorStop(0.5, 'rgba(17, 45, 130, 0.20)');
      bgGlow.addColorStop(0.85, 'rgba(8, 20, 64, 0.10)');
      bgGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = bgGlow;
      ctx.fillRect(0, 0, width, height);

      // 2. Sort pillars back-to-front by Z for clean 3D perspective
      const focal = 460;
      const spreadX = width * 0.62;
      const spreadY = height * 0.62;
      const sorted = [...pillars].sort((a, b) => b.z - a.z);

      for (const p of sorted) {
        p.z = p.baseZ + Math.sin(t * p.speed + p.phase) * 30;
        const scale = focal / (focal + p.z);
        const worldX = p.nx * spreadX;
        const worldY = p.ny * spreadY;
        const sx = cx + worldX * scale;
        const sy = cy + worldY * scale;
        const s = p.size * scale;

        // Extruded base (further back in Z)
        const backScale = focal / (focal + p.z + 260);
        const bx = cx + worldX * backScale;
        const by = cy + worldY * backScale;
        const bs = p.size * backScale;

        const halfS = s * 0.5;
        const halfB = bs * 0.5;

        // Side faces (dark metallic blue-slate)
        ctx.fillStyle = `rgba(30, 41, 75, ${0.42 * p.alpha})`;
        ctx.beginPath();
        ctx.moveTo(sx - halfS, sy - halfS);
        ctx.lineTo(sx + halfS, sy - halfS);
        ctx.lineTo(bx + halfB, by - halfB);
        ctx.lineTo(bx - halfB, by - halfB);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = `rgba(17, 24, 48, ${0.55 * p.alpha})`;
        ctx.beginPath();
        ctx.moveTo(sx + halfS, sy - halfS);
        ctx.lineTo(sx + halfS, sy + halfS);
        ctx.lineTo(bx + halfB, by + halfB);
        ctx.lineTo(bx + halfB, by - halfB);
        ctx.closePath();
        ctx.fill();

        ctx.beginPath();
        ctx.moveTo(sx - halfS, sy + halfS);
        ctx.lineTo(sx + halfS, sy + halfS);
        ctx.lineTo(bx + halfB, by + halfB);
        ctx.lineTo(bx - halfB, by + halfB);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = `rgba(24, 34, 64, ${0.48 * p.alpha})`;
        ctx.beginPath();
        ctx.moveTo(sx - halfS, sy - halfS);
        ctx.lineTo(sx - halfS, sy + halfS);
        ctx.lineTo(bx - halfB, by + halfB);
        ctx.lineTo(bx - halfB, by - halfB);
        ctx.closePath();
        ctx.fill();

        // Top face (silver-ice illuminated gradient)
        const faceGrad = ctx.createLinearGradient(
          sx - halfS,
          sy - halfS,
          sx + halfS,
          sy + halfS
        );
        faceGrad.addColorStop(0, `rgba(226, 232, 255, ${0.72 * p.alpha})`);
        faceGrad.addColorStop(1, `rgba(120, 145, 210, ${0.35 * p.alpha})`);
        ctx.fillStyle = faceGrad;
        ctx.fillRect(sx - halfS, sy - halfS, s, s);
      }

      // 3. Flowing PS2 light orbs & trails across the full viewport
      for (const orb of orbs) {
        if (!prefersReducedMotion) {
          orb.angle += orb.speed;
        }
        const ox =
          cx +
          Math.cos(orb.angle + orb.phase) * width * orb.rx +
          Math.sin(orb.angle * 1.7) * 50;
        const oy =
          cy +
          Math.sin(orb.angle * 1.3 + orb.phase) * height * orb.ry +
          Math.cos(orb.angle * 0.9) * 40;

        orb.trail.push({ x: ox, y: oy });
        if (orb.trail.length > 28) orb.trail.shift();

        for (let i = 1; i < orb.trail.length; i++) {
          const prev = orb.trail[i - 1];
          const curr = orb.trail[i];
          const ratio = i / orb.trail.length;
          ctx.strokeStyle = orb.color;
          ctx.globalAlpha = ratio * 0.6;
          ctx.lineWidth = ratio * 2.4;
          ctx.beginPath();
          ctx.moveTo(prev.x, prev.y);
          ctx.lineTo(curr.x, curr.y);
          ctx.stroke();
        }

        ctx.globalAlpha = 0.95;
        ctx.shadowColor = orb.color;
        ctx.shadowBlur = 16;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(ox, oy, 2.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.globalAlpha = 1;
      }

      if (!prefersReducedMotion) {
        rafId = requestAnimationFrame(draw);
      }
    };

    draw();

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', handleResize);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="no-print pointer-events-none fixed inset-0 z-0 h-full w-full"
    />
  );
};
