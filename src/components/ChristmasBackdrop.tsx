import React, { useEffect, useRef } from 'react';

interface FestiveItem {
  kind: 'stocking' | 'bell' | 'mistletoe';
  x: number; // 0..1
  y: number;
  size: number;
  angle: number;
  rotSpeed: number;
  vx: number;
  vy: number;
  phase: number;
}

interface Snowflake {
  x: number;
  y: number;
  r: number;
  speedY: number;
  drift: number;
  phase: number;
  alpha: number;
}

interface Sparkle {
  x: number;
  y: number;
  life: number;
  size: number;
}

export const ChristmasBackdrop: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    const handleResize = () => {
      if (!canvas) return;
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    };
    window.addEventListener('resize', handleResize);

    const kinds: FestiveItem['kind'][] = ['stocking', 'bell', 'mistletoe'];
    const items: FestiveItem[] = Array.from({ length: 18 }, (_, i) => ({
      kind: kinds[i % kinds.length],
      x: Math.random(),
      y: Math.random(),
      size: 20 + Math.random() * 14,
      angle: (Math.random() - 0.5) * 0.4,
      rotSpeed: (Math.random() - 0.5) * 0.006,
      vx: (Math.random() - 0.5) * 0.00018,
      vy: 0.00015 + Math.random() * 0.00025,
      phase: Math.random() * Math.PI * 2,
    }));

    const snow: Snowflake[] = Array.from({ length: 55 }, () => ({
      x: Math.random(),
      y: Math.random(),
      r: 1.2 + Math.random() * 2.4,
      speedY: 0.0004 + Math.random() * 0.0008,
      drift: (Math.random() - 0.5) * 0.0003,
      phase: Math.random() * Math.PI * 2,
      alpha: 0.3 + Math.random() * 0.5,
    }));

    const sparkles: Sparkle[] = [];
    let sleighX = -220;
    let rafId = 0;
    let t = 0;

    const drawStocking = (s: number) => {
      // Red stocking boot
      ctx.fillStyle = '#dc2626';
      ctx.beginPath();
      ctx.roundRect(-s * 0.28, -s * 0.45, s * 0.46, s * 0.72, s * 0.14);
      ctx.fill();
      ctx.beginPath();
      ctx.roundRect(-s * 0.28, s * 0.08, s * 0.72, s * 0.34, s * 0.17);
      ctx.fill();

      // Gold heel & toe patch
      ctx.fillStyle = '#fbbf24';
      ctx.beginPath();
      ctx.arc(s * 0.32, s * 0.25, s * 0.12, 0, Math.PI * 2);
      ctx.fill();

      // White fluffy cuff
      ctx.fillStyle = '#fdfbf7';
      ctx.beginPath();
      ctx.roundRect(-s * 0.33, -s * 0.54, s * 0.56, s * 0.2, s * 0.09);
      ctx.fill();
    };

    const drawBell = (s: number) => {
      // Golden bell body
      ctx.fillStyle = '#fbbf24';
      ctx.beginPath();
      ctx.moveTo(-s * 0.42, s * 0.28);
      ctx.quadraticCurveTo(-s * 0.35, -s * 0.32, 0, -s * 0.4);
      ctx.quadraticCurveTo(s * 0.35, -s * 0.32, s * 0.42, s * 0.28);
      ctx.closePath();
      ctx.fill();

      // Bell rim
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.roundRect(-s * 0.48, s * 0.22, s * 0.96, s * 0.12, s * 0.06);
      ctx.fill();

      // Clapper
      ctx.fillStyle = '#b45309';
      ctx.beginPath();
      ctx.arc(0, s * 0.38, s * 0.1, 0, Math.PI * 2);
      ctx.fill();

      // Red ribbon bow on top
      ctx.fillStyle = '#dc2626';
      ctx.beginPath();
      ctx.ellipse(-s * 0.16, -s * 0.44, s * 0.16, s * 0.09, -0.3, 0, Math.PI * 2);
      ctx.ellipse(s * 0.16, -s * 0.44, s * 0.16, s * 0.09, 0.3, 0, Math.PI * 2);
      ctx.fill();
    };

    const drawMistletoe = (s: number) => {
      // Two green holly leaves
      ctx.fillStyle = '#16a34a';
      ctx.save();
      ctx.rotate(-0.45);
      ctx.beginPath();
      ctx.ellipse(-s * 0.22, 0, s * 0.34, s * 0.16, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.save();
      ctx.rotate(0.45);
      ctx.beginPath();
      ctx.ellipse(s * 0.22, 0, s * 0.34, s * 0.16, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Three red berries
      ctx.fillStyle = '#ef4444';
      const berries = [
        [0, s * 0.08],
        [-s * 0.11, s * 0.2],
        [s * 0.11, s * 0.2],
      ];
      for (const [bx, by] of berries) {
        ctx.beginPath();
        ctx.arc(bx, by, s * 0.09, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    const drawSantaAndRudolph = (x: number, y: number, time: number) => {
      ctx.save();
      ctx.translate(x, y);
      const bob = Math.sin(time * 2.5) * 4;
      ctx.translate(0, bob);

      // Harness reins from sleigh to Rudolph
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.75)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(10, -6);
      ctx.quadraticCurveTo(42, 4, 72, -8);
      ctx.stroke();

      // --- RUDOLPH (right side, leading) ---
      ctx.save();
      ctx.translate(82, -4);

      // Legs galloping
      const legSwing = Math.sin(time * 8) * 6;
      ctx.strokeStyle = '#92400e';
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-10, 6);
      ctx.lineTo(-14 - legSwing, 18);
      ctx.moveTo(10, 6);
      ctx.lineTo(14 + legSwing, 18);
      ctx.stroke();

      // Body
      ctx.fillStyle = '#b45309';
      ctx.beginPath();
      ctx.ellipse(0, 0, 18, 9, 0, 0, Math.PI * 2);
      ctx.fill();

      // Neck & Head
      ctx.beginPath();
      ctx.ellipse(15, -10, 8, 6, -0.35, 0, Math.PI * 2);
      ctx.fill();

      // Antlers
      ctx.strokeStyle = '#fde68a';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(13, -15);
      ctx.lineTo(10, -26);
      ctx.moveTo(10, -21);
      ctx.lineTo(15, -24);
      ctx.moveTo(17, -15);
      ctx.lineTo(20, -25);
      ctx.stroke();

      // Glowing red nose!
      const nosePulse = 0.75 + Math.sin(time * 6) * 0.25;
      ctx.shadowColor = '#ef4444';
      ctx.shadowBlur = 14 * nosePulse;
      ctx.fillStyle = '#ff2e2e';
      ctx.beginPath();
      ctx.arc(23, -11, 3.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.restore();

      // --- SANTA & SLEIGH (left side) ---
      ctx.save();
      ctx.translate(-14, 0);

      // Gold sleigh runners
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(-30, 16);
      ctx.lineTo(26, 16);
      ctx.quadraticCurveTo(36, 15, 34, 7);
      ctx.stroke();

      // Santa torso & white beard & hat
      ctx.fillStyle = '#dc2626';
      ctx.beginPath();
      ctx.arc(-4, -8, 10, 0, Math.PI * 2);
      ctx.fill();

      // Santa head + beard
      ctx.fillStyle = '#fde68a';
      ctx.beginPath();
      ctx.arc(-2, -19, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(-1, -16, 5.5, 0, Math.PI);
      ctx.fill();

      // Santa hat
      ctx.fillStyle = '#dc2626';
      ctx.beginPath();
      ctx.moveTo(-8, -22);
      ctx.lineTo(-2, -31);
      ctx.lineTo(4, -22);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(-2, -31, 2.2, 0, Math.PI * 2);
      ctx.fill();

      // Sleigh body
      ctx.fillStyle = '#b91c1c';
      ctx.beginPath();
      ctx.moveTo(-26, -6);
      ctx.quadraticCurveTo(-24, 14, 0, 14);
      ctx.lineTo(24, 14);
      ctx.quadraticCurveTo(30, 4, 24, -4);
      ctx.lineTo(8, -4);
      ctx.quadraticCurveTo(2, 4, -8, 2);
      ctx.lineTo(-20, -6);
      ctx.closePath();
      ctx.fill();

      // Gold trim on sleigh
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 1.8;
      ctx.stroke();

      ctx.restore();
      ctx.restore();
    };

    const draw = () => {
      t += 0.016;

      // Rich evergreen Christmas night sky
      const sky = ctx.createRadialGradient(
        width * 0.5,
        height * 0.35,
        0,
        width * 0.5,
        height * 0.5,
        Math.max(width, height) * 0.85
      );
      sky.addColorStop(0, '#123c29');
      sky.addColorStop(0.55, '#0a2619');
      sky.addColorStop(1, '#05140d');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, width, height);

      // Gentle falling snow
      for (const f of snow) {
        f.y = (f.y + f.speedY) % 1;
        f.x = (f.x + f.drift + Math.sin(t + f.phase) * 0.00015 + 1) % 1;
        ctx.fillStyle = `rgba(255, 255, 255, ${f.alpha})`;
        ctx.beginPath();
        ctx.arc(f.x * width, f.y * height, f.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Floating stockings, jingle bells & mistletoe
      for (const item of items) {
        item.x = (item.x + item.vx + 1) % 1;
        item.y = (item.y + item.vy) % 1;
        item.angle += item.rotSpeed;

        const px = item.x * width + Math.sin(t * 0.9 + item.phase) * 10;
        const py = item.y * height;

        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(item.angle);
        ctx.globalAlpha = 0.85;

        if (item.kind === 'stocking') drawStocking(item.size);
        else if (item.kind === 'bell') drawBell(item.size);
        else drawMistletoe(item.size);

        ctx.restore();
      }

      // Santa & Rudolph flying across the screen
      sleighX += 1.45;
      if (sleighX > width + 180) {
        sleighX = -180;
      }
      const sleighY = height * 0.2 + Math.sin(sleighX * 0.004) * (height * 0.06);

      // Add golden stardust sparkles behind sleigh
      if (Math.random() < 0.65) {
        sparkles.push({
          x: sleighX - 36 + (Math.random() - 0.5) * 12,
          y: sleighY + 6 + (Math.random() - 0.5) * 12,
          life: 1,
          size: 1.5 + Math.random() * 2,
        });
      }

      for (let i = sparkles.length - 1; i >= 0; i--) {
        const sp = sparkles[i];
        sp.life -= 0.02;
        if (sp.life <= 0) {
          sparkles.splice(i, 1);
          continue;
        }
        ctx.fillStyle = `rgba(251, 191, 36, ${sp.life * 0.8})`;
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, sp.size * sp.life, 0, Math.PI * 2);
        ctx.fill();
      }

      drawSantaAndRudolph(sleighX, sleighY, t);

      rafId = requestAnimationFrame(draw);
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
