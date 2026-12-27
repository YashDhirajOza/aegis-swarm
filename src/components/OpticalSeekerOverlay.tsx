import React from 'react';
import { Eye, Crosshair, X, Maximize2 } from 'lucide-react';

interface OpticalSeekerOverlayProps {
  isVisible: boolean;
  onToggleVisible: () => void;
  telemetry: {
    range: number;
    closingVelocity: number;
    lockState: 'LOCKED' | 'SEARCHING';
  };
  targetName?: string;
}

export const OpticalSeekerOverlay: React.FC<OpticalSeekerOverlayProps> = ({
  isVisible,
  onToggleVisible,
  telemetry,
  targetName
}) => {
  if (!isVisible) {
    return (
      <button
        onClick={onToggleVisible}
        className="fixed bottom-20 right-4 z-20 px-2.5 py-1 rounded-lg bg-slate-900/85 border border-cyan-500/40 text-cyan-300 hover:bg-cyan-950/80 text-[10px] font-mono flex items-center gap-1.5 shadow-glow-cyan backdrop-blur-md"
        title="Open Optical Seeker Nose Camera (PiP)"
      >
        <Eye className="w-3.5 h-3.5 text-cyan-400 animate-pulse" />
        <span>SEEKER PiP [P]</span>
      </button>
    );
  }

  return (
    <div className="fixed bottom-20 right-4 z-20 w-64 h-36 rounded-xl border border-cyan-500/60 bg-black/40 backdrop-blur-xs shadow-glow-cyan pointer-events-none overflow-hidden select-none">
      {/* Tactical Seeker HUD Overlays */}
      <div className="absolute inset-0 p-2 flex flex-col justify-between">
        {/* Top Header */}
        <div className="flex items-center justify-between pointer-events-auto">
          <div className="flex items-center gap-1.5">
            <span className={`w-2 h-2 rounded-full ${telemetry.lockState === 'LOCKED' ? 'bg-red-500 animate-ping' : 'bg-amber-400'}`} />
            <span className="text-[9px] font-orbitron font-bold tracking-wider text-cyan-300">
              SEEKER NOSE-CAM // E/O
            </span>
          </div>
          <button
            onClick={onToggleVisible}
            className="text-slate-400 hover:text-white p-0.5 rounded bg-slate-900/60"
            title="Minimize Seeker PiP"
          >
            <X className="w-3 h-3" />
          </button>
        </div>

        {/* Center Optical Crosshair */}
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <div className={`relative w-12 h-12 flex items-center justify-center ${telemetry.lockState === 'LOCKED' ? 'text-red-400' : 'text-cyan-400'}`}>
            <Crosshair className="w-8 h-8 opacity-80" />
            <div className="absolute w-14 h-14 border border-cyan-400/40 rounded-full border-dashed animate-spin" style={{ animationDuration: '12s' }} />
          </div>
        </div>

        {/* Bottom Telemetry Readout */}
        <div className="flex items-end justify-between text-[9px] font-mono bg-slate-950/75 p-1 rounded border border-slate-800 pointer-events-none">
          <div>
            <div className="text-slate-400">TGT: <span className="text-white font-bold">{targetName || 'SEARCHING'}</span></div>
            <div className="text-cyan-300 font-bold">RNG: {telemetry.range.toFixed(0)}m</div>
          </div>
          <div className="text-right">
            <div className={`font-bold ${telemetry.lockState === 'LOCKED' ? 'text-red-400' : 'text-amber-400'}`}>
              [{telemetry.lockState}]
            </div>
            <div className="text-emerald-400">Vc: {telemetry.closingVelocity.toFixed(0)} m/s</div>
          </div>
        </div>
      </div>
    </div>
  );
};
