import React, { useEffect, useRef } from 'react';
import { DroneData } from '../simulation/types';
import { Missile } from '../simulation/Missile';

interface RadarScopeProps {
  drones: DroneData[];
  missiles: Missile[];
  onSelectMissile?: (id: string) => void;
  selectedMissileId?: string | null;
  className?: string;
}

export const RadarScope: React.FC<RadarScopeProps> = ({
  drones,
  missiles,
  onSelectMissile,
  selectedMissileId,
  className = ''
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId: number;
    let sweepAngle = 0;

    const renderRadar = () => {
      const w = canvas.width;
      const h = canvas.height;
      const cx = w / 2;
      const cy = h / 2;
      const radius = w / 2 - 12;

      ctx.clearRect(0, 0, w, h);

      // 1. Radar background circle
      const bgGrad = ctx.createRadialGradient(cx, cy, 5, cx, cy, radius);
      bgGrad.addColorStop(0, 'rgba(2, 20, 24, 0.85)');
      bgGrad.addColorStop(0.8, 'rgba(1, 10, 15, 0.95)');
      bgGrad.addColorStop(1, 'rgba(0, 5, 8, 0.98)');
      ctx.fillStyle = bgGrad;
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.fill();

      // 2. Concentric Range Rings
      const ringSteps = [0.25, 0.5, 0.75, 1.0];
      const maxRange = 1000; // units

      ctx.strokeStyle = 'rgba(0, 229, 255, 0.2)';
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 4]);

      ringSteps.forEach((step, idx) => {
        ctx.beginPath();
        ctx.arc(cx, cy, radius * step, 0, Math.PI * 2);
        ctx.stroke();

        // Range text
        ctx.fillStyle = 'rgba(0, 229, 255, 0.5)';
        ctx.font = '9px "Share Tech Mono", monospace';
        ctx.fillText(`${(step * maxRange).toFixed(0)}m`, cx + 4, cy - radius * step + 10);
      });
      ctx.setLineDash([]);

      // 3. Crosshairs & Degree Ticks
      ctx.strokeStyle = 'rgba(0, 229, 255, 0.25)';
      ctx.beginPath();
      ctx.moveTo(cx, cy - radius);
      ctx.lineTo(cx, cy + radius);
      ctx.moveTo(cx - radius, cy);
      ctx.lineTo(cx + radius, cy);
      ctx.stroke();

      // Cardinal direction letters
      ctx.fillStyle = '#00e5ff';
      ctx.font = 'bold 10px Orbitron, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('N 000°', cx, cy - radius + 11);
      ctx.fillText('S 180°', cx, cy + radius - 4);
      ctx.fillText('W 270°', cx - radius + 18, cy + 3);
      ctx.fillText('E 090°', cx + radius - 18, cy + 3);

      // 4. Sweeping Beam (Phosphor radar sweep)
      sweepAngle += 0.025;
      const sweepEndAngle = sweepAngle;
      const sweepStartAngle = sweepAngle - 0.45;

      const sweepGrad = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius);
      sweepGrad.addColorStop(0, 'rgba(0, 255, 150, 0.25)');
      sweepGrad.addColorStop(1, 'rgba(0, 255, 150, 0.01)');

      ctx.save();
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, radius, sweepStartAngle, sweepEndAngle);
      ctx.closePath();
      ctx.fillStyle = sweepGrad;
      ctx.fill();
      ctx.restore();

      // Sweeping lead line
      ctx.strokeStyle = 'rgba(0, 255, 150, 0.8)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(sweepEndAngle) * radius, cy + Math.sin(sweepEndAngle) * radius);
      ctx.stroke();

      // 5. Central Base Icon
      ctx.fillStyle = '#00ff88';
      ctx.beginPath();
      ctx.arc(cx, cy, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#00e5ff';
      ctx.strokeRect(cx - 6, cy - 6, 12, 12);

      // 6. Draw Interceptor Drones (Small Cyan Dots)
      ctx.fillStyle = '#00e5ff';
      drones.forEach(d => {
        const px = cx + (d.position.x / maxRange) * radius;
        const py = cy + (d.position.z / maxRange) * radius;
        if (Math.hypot(px - cx, py - cy) < radius) {
          ctx.beginPath();
          ctx.arc(px, py, 2, 0, Math.PI * 2);
          ctx.fill();
        }
      });

      // 7. Draw Incoming Missiles (Flashing Red Triangles/Diamonds)
      const activeMissiles = missiles.filter(m => m.state !== 'INTERCEPTED' && m.state !== 'IMPACTED');
      const now = performance.now();

      activeMissiles.forEach(m => {
        const px = cx + (m.position.x / maxRange) * radius;
        const py = cy + (m.position.z / maxRange) * radius;

        if (Math.hypot(px - cx, py - cy) <= radius) {
          const isSelected = selectedMissileId === m.id;
          const isBlinking = Math.floor(now / 200) % 2 === 0;

          ctx.save();
          ctx.translate(px, py);

          // Danger diamond
          ctx.strokeStyle = isSelected ? '#ffffff' : '#ff2244';
          ctx.lineWidth = isSelected ? 2 : 1.5;
          ctx.fillStyle = isBlinking ? 'rgba(255, 34, 68, 0.7)' : 'rgba(255, 34, 68, 0.2)';
          ctx.beginPath();
          ctx.moveTo(0, -6);
          ctx.lineTo(6, 0);
          ctx.lineTo(0, 6);
          ctx.lineTo(-6, 0);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          // Velocity vector line
          const vx = (m.velocity.x / (m.maxSpeed || 1)) * 14;
          const vz = (m.velocity.z / (m.maxSpeed || 1)) * 14;
          ctx.strokeStyle = '#ff5566';
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(vx, vz);
          ctx.stroke();

          // ID & Mach label
          ctx.fillStyle = '#ff8899';
          ctx.font = '8px "Share Tech Mono", monospace';
          ctx.textAlign = 'left';
          ctx.fillText(`${m.id.slice(-5)} M${m.mach.toFixed(1)}`, 8, -4);

          ctx.restore();
        }
      });

      // 8. Outer Tactical Ring Border
      ctx.strokeStyle = 'rgba(0, 229, 255, 0.6)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.stroke();

      animId = requestAnimationFrame(renderRadar);
    };

    renderRadar();

    return () => {
      cancelAnimationFrame(animId);
    };
  }, [drones, missiles, selectedMissileId]);

  return (
    <div className={`relative p-2.5 rounded-xl bg-slate-950/75 border border-cyan-500/25 shadow-glow-cyan backdrop-blur-xl ${className}`}>
      <div className="flex items-center justify-between mb-1.5 px-1">
        <div className="flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-cyan-400 animate-pulse shadow-[0_0_8px_#00e5ff]"></span>
          <span className="text-[10px] font-orbitron font-bold tracking-wider text-cyan-300 uppercase">
            AESA RADAR PPI // 360° SCOPE
          </span>
        </div>
        <span className="text-[9px] text-slate-400 font-mono">1000m RANGE</span>
      </div>
      <div className="flex justify-center">
        <canvas
          ref={canvasRef}
          width={240}
          height={240}
          className="cursor-crosshair rounded-full border border-cyan-500/20 shadow-inner"
        />
      </div>
    </div>
  );
};
