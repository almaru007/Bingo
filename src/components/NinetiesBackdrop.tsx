import React, { useEffect, useRef } from 'react';

interface FloatingShape {
  kind: 'triangle' | 'pill' | 'star' | 'squiggle';
  x: number; // 0..1 normalized
  y: number;
  size: number;
  color: string;
  angle: number;
  rotSpeed: number;
  vx: number;
  vy: number;
  phase: number;
}

const PALETTE = ['#ffd400', '#ee3e38', '#78c242', '#1f75c8', '#3f2a8c'];

export const NinetiesBackdrop: React.FC = () => {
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

    // Sparse, clean Rugrats-style floating shapes
    const kinds: FloatingShape['kind'][] = ['triangle', 'pill', 'star', 'squiggle'];
    const shapes: FloatingShape[] = Array.from({ length: 18 }, (_, i) => ({
      kind: kinds[i % kinds.length],
      x: Math.random(),
      y: Math.random(),
      size: 16 + Math.random() * 18,
      color: PALETTE[i % PALETTE.length],
      angle: Math.random() * Math.PI * 2,
      rotSpeed: (Math.random() - 0.5) * 0.008,
      vx: (Math.random() - 0.5) * 0.00025,
      vy: (Math.random() - 0.5) * 0.00025,
      phase: Math.random() * Math.PI * 2,
    }));

    let rafId = 0;
    let t = 0;

    const drawStar = (r: number) => {
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const rad = i % 2 === 0 ? r : r * 0.45;
        const a = (i * Math.PI) / 5 - Math.PI / 2;
        if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
        else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
      }
      ctx.closePath();
      ctx.fill();
    };

    const draw = () => {
      t += prefersReducedMotion ? 0 : 0.015;

      // Clean white canvas
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, width, height);

      // 1. Dynamic animated comic-book color panels along the perimeter
      const swayX = Math.sin(t * 0.6) * 24;
      const swayY = Math.cos(t * 0.5) * 20;

      // Top-left Lime Green panel
      ctx.save();
      ctx.fillStyle = '#78c242';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(width * 0.28 + swayX, 0);
      ctx.lineTo(0, height * 0.34 + swayY);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // Top-center/right Blue & Red panels
      ctx.save();
      ctx.fillStyle = '#1f75c8';
      ctx.beginPath();
      ctx.moveTo(width * 0.29 + swayX, 0);
      ctx.lineTo(width * 0.72 - swayX * 0.6, 0);
      ctx.lineTo(width * 0.58 + swayX * 0.4, height * 0.22 - swayY * 0.5);
      ctx.lineTo(width * 0.16 + swayX * 0.5, height * 0.19 + swayY * 0.5);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      ctx.save();
      ctx.fillStyle = '#ee3e38';
      ctx.beginPath();
      ctx.moveTo(width * 0.73 - swayX * 0.6, 0);
      ctx.lineTo(width, 0);
      ctx.lineTo(width, height * 0.32 - swayY);
      ctx.lineTo(width * 0.68 + swayX * 0.3, height * 0.2 + swayY * 0.4);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // Bottom-right Sunshine Yellow panel
      ctx.save();
      ctx.fillStyle = '#ffd400';
      ctx.beginPath();
      ctx.moveTo(width, height * 0.42 - swayY);
      ctx.lineTo(width, height);
      ctx.lineTo(width * 0.68 - swayX, height);
      ctx.lineTo(width * 0.82 + swayX * 0.5, height * 0.52);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // Bottom-left Coral & Indigo/Purple panels
      ctx.save();
      ctx.fillStyle = '#3f2a8c';
      ctx.beginPath();
      ctx.moveTo(0, height * 0.58 + swayY);
      ctx.lineTo(width * 0.24 + swayX * 0.5, height * 0.78);
      ctx.lineTo(width * 0.32 - swayX * 0.4, height);
      ctx.lineTo(0, height);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      ctx.save();
      ctx.fillStyle = '#ee3e38';
      ctx.beginPath();
      ctx.moveTo(width * 0.33 - swayX * 0.4, height);
      ctx.lineTo(width * 0.67 - swayX, height);
      ctx.lineTo(width * 0.52 + swayX * 0.5, height * 0.82 + swayY * 0.4);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // Soft white inner wash so center stays crisp & readable
      const centerWash = ctx.createRadialGradient(
        width * 0.5,
        height * 0.5,
        Math.min(width, height) * 0.15,
        width * 0.5,
        height * 0.5,
        Math.max(width, height) * 0.62
      );
      centerWash.addColorStop(0, 'rgba(255, 255, 255, 0.92)');
      centerWash.addColorStop(0.65, 'rgba(255, 255, 255, 0.65)');
      centerWash.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = centerWash;
      ctx.fillRect(0, 0, width, height);

      // 2. Clean, gently floating 90s shapes (no noisy dots)
      for (const s of shapes) {
        if (!prefersReducedMotion) {
          s.x = (s.x + s.vx + 1) % 1;
          s.y = (s.y + s.vy + 1) % 1;
          s.angle += s.rotSpeed;
        }
        const px = s.x * width;
        const py = s.y * height + Math.sin(t + s.phase) * 8;

        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(s.angle);
        ctx.fillStyle = s.color;
        ctx.strokeStyle = s.color;
        ctx.globalAlpha = 0.85;

        if (s.kind === 'triangle') {
          ctx.beginPath();
          ctx.moveTo(0, -s.size * 0.65);
          ctx.lineTo(s.size * 0.6, s.size * 0.5);
          ctx.lineTo(-s.size * 0.6, s.size * 0.5);
          ctx.closePath();
          ctx.fill();
        } else if (s.kind === 'pill') {
          ctx.beginPath();
          ctx.roundRect(-s.size * 0.65, -s.size * 0.25, s.size * 1.3, s.size * 0.5, 999);
          ctx.fill();
        } else if (s.kind === 'star') {
          drawStar(s.size * 0.55);
        } else {
          // Rugrats-style curved arc / squiggle
          ctx.lineWidth = 4;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.arc(0, 0, s.size * 0.5, 0.2, Math.PI * 0.95);
          ctx.stroke();
        }

        ctx.restore();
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
