import React from 'react';
import { RotateCcw, Play, Pause, BarChart3, Clock, Radio } from 'lucide-react';

interface DVRControlsProps {
  isScrubbing: boolean;
  scrubProgress: number; // 0.0 to 1.0
  bufferDuration: number; // in seconds
  onScrubChange: (progress: number) => void;
  onJumpLive: () => void;
  onJumpRelative: (seconds: number) => void;
  onOpenDebrief: () => void;
  isPaused: boolean;
  onTogglePause: () => void;
}

export const DVRControls: React.FC<DVRControlsProps> = ({
  isScrubbing,
  scrubProgress,
  bufferDuration,
  onScrubChange,
  onJumpLive,
  onJumpRelative,
  onOpenDebrief,
  isPaused,
  onTogglePause
}) => {
  const isLive = scrubProgress >= 0.98;
  const timeOffset = isLive ? 0 : (1.0 - scrubProgress) * bufferDuration;

  return (
    <div className="fixed bottom-3 left-1/2 -translate-x-1/2 z-20 hidden md:flex items-center gap-3 px-4 py-2 rounded-2xl bg-slate-950/85 border border-cyan-500/40 shadow-glow-cyan backdrop-blur-xl pointer-events-auto select-none font-mono">
      {/* Live / Replay Status Indicator */}
      <div className="flex items-center gap-1.5 min-w-24">
        {isLive ? (
          <div className="flex items-center gap-1 text-emerald-400 text-xs font-bold font-orbitron">
            <Radio className="w-3.5 h-3.5 animate-pulse text-emerald-400" />
            <span>LIVE C2</span>
          </div>
        ) : (
          <div className="flex items-center gap-1 text-amber-400 text-xs font-bold font-orbitron">
            <Clock className="w-3.5 h-3.5 animate-spin" style={{ animationDuration: '6s' }} />
            <span>-{timeOffset.toFixed(1)}s</span>
          </div>
        )}
      </div>

      {/* Scrub Slider */}
      <div className="w-64 flex items-center gap-2">
        <span className="text-[10px] text-slate-500">-{bufferDuration.toFixed(0)}s</span>
        <input
          type="range"
          min="0"
          max="1"
          step="0.005"
          value={scrubProgress}
          onChange={(e) => onScrubChange(parseFloat(e.target.value))}
          className="w-full h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-cyan-400"
          title="Drag to scrub timeline backwards"
        />
        <span className="text-[10px] text-slate-400">0s</span>
      </div>

      {/* Quick Jump Buttons */}
      <div className="flex items-center gap-1 text-[11px]">
        <button
          onClick={() => onJumpRelative(-5)}
          className="px-2 py-1 rounded bg-slate-900 border border-slate-800 hover:border-cyan-500/40 text-slate-300 hover:text-cyan-300 text-[10px] transition-all"
          title="Rewind 5 seconds"
        >
          -5s
        </button>
        <button
          onClick={() => onJumpRelative(-10)}
          className="px-2 py-1 rounded bg-slate-900 border border-slate-800 hover:border-cyan-500/40 text-slate-300 hover:text-cyan-300 text-[10px] transition-all"
          title="Rewind 10 seconds"
        >
          -10s
        </button>
        <button
          onClick={onJumpLive}
          className={`px-2 py-1 rounded text-[10px] font-bold transition-all ${
            isLive
              ? 'bg-emerald-950 text-emerald-300 border border-emerald-500/50'
              : 'bg-cyan-600 hover:bg-cyan-500 text-white shadow-glow-cyan'
          }`}
          title="Jump to Live Combat"
        >
          GO LIVE
        </button>
      </div>

      <div className="h-4 w-px bg-slate-800" />

      {/* Mission Debrief Button */}
      <button
        onClick={onOpenDebrief}
        className="px-2.5 py-1 rounded bg-slate-900 border border-slate-800 hover:border-cyan-400/60 text-slate-300 hover:text-cyan-300 text-[11px] font-orbitron flex items-center gap-1.5 transition-all"
        title="Open 3D Mission Debriefing Report"
      >
        <BarChart3 className="w-3.5 h-3.5 text-cyan-400" />
        <span>DEBRIEF</span>
      </button>
    </div>
  );
};
