import React, { useState, useEffect } from 'react';
import { 
  Shield, 
  Volume2, 
  VolumeX, 
  Target, 
  Activity, 
  Crosshair, 
  HelpCircle,
  AlertCircle,
  Eye,
  EyeOff,
  Flame,
  Camera
} from 'lucide-react';
import { SimulationStats, SimulationConfig } from '../simulation/types';

interface TelemetryOverlayProps {
  stats: SimulationStats;
  config: SimulationConfig;
  onToggleSound: () => void;
  recentIntercept: { missileId: string; type: string; timestamp: number } | null;
  isHudVisible?: boolean;
  onToggleHud?: () => void;
  isFlirActive?: boolean;
  onToggleFlir?: () => void;
  isSeekerPiPActive?: boolean;
  onToggleSeekerPiP?: () => void;
  isTacticalTagsActive?: boolean;
  onToggleTacticalTags?: () => void;
}

export const TelemetryOverlay: React.FC<TelemetryOverlayProps> = ({
  stats,
  config,
  onToggleSound,
  recentIntercept,
  isHudVisible = true,
  onToggleHud,
  isFlirActive = false,
  onToggleFlir,
  isSeekerPiPActive = true,
  onToggleSeekerPiP,
  isTacticalTagsActive = true,
  onToggleTacticalTags
}) => {
  const [showHelp, setShowHelp] = useState(false);
  const [showKillBanner, setShowKillBanner] = useState(false);

  useEffect(() => {
    if (recentIntercept && performance.now() - recentIntercept.timestamp < 2500) {
      setShowKillBanner(true);
      const timer = setTimeout(() => setShowKillBanner(false), 2400);
      return () => clearTimeout(timer);
    }
  }, [recentIntercept]);

  const killRatio = stats.totalMissiles > 0
    ? ((stats.interceptedMissiles / stats.totalMissiles) * 100).toFixed(1)
    : '100.0';

  return (
    <>
      {/* Top Tactical Command Ribbon */}
      <header className={`fixed top-0 left-0 right-0 z-20 flex items-center justify-between px-5 py-2.5 bg-gradient-to-b from-black/90 via-slate-950/80 to-transparent border-b border-cyan-500/20 backdrop-blur-md pointer-events-auto select-none transition-all duration-300 ${
        isHudVisible ? 'translate-y-0 opacity-100' : '-translate-y-full opacity-0 pointer-events-none'
      }`}>
        {/* Left: Brand & Status */}
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-cyan-950 border border-cyan-400 flex items-center justify-center shadow-glow-cyan">
              <Shield className="w-5 h-5 text-cyan-400 animate-pulse" />
            </div>
            <div>
              <div className="hidden sm:block font-orbitron font-extrabold text-sm tracking-widest text-cyan-300 whitespace-nowrap">
                AEGIS-SWARM
              </div>
              <div className="hidden lg:block text-[9px] font-mono text-slate-400 tracking-wider whitespace-nowrap">
                AUTONOMOUS AIR DEFENSE GRID // C2
              </div>
            </div>
          </div>

          <div className="h-6 w-px bg-slate-800 hidden md:block" />

          {/* DEFCON Indicator */}
          <div className="hidden md:flex items-center gap-2 px-2.5 py-1 rounded bg-slate-900/80 border border-slate-800">
            <div className={`w-2.5 h-2.5 rounded-full ${stats.missilesPenetrated > 0 ? 'bg-red-500 animate-ping' : 'bg-emerald-400 animate-pulse'}`} />
            <span className="font-orbitron font-bold text-[11px] text-slate-200 whitespace-nowrap">
              {stats.baseHealth <= 20 ? 'DEFCON 1 // BASE CRITICAL' : stats.totalMissiles > stats.interceptedMissiles ? 'DEFCON 2 // ACTIVE COMBAT' : 'DEFCON 4 // PATROL NORMAL'}
            </span>
          </div>
        </div>

        {/* Center: Live Stats Counters */}
        <div className="hidden 2xl:flex items-center gap-5 font-mono text-xs whitespace-nowrap">
          <div className="flex items-center gap-2">
            <Target className="w-4 h-4 text-cyan-400" />
            <div>
              <div className="text-[10px] text-slate-400">INTERCEPT RATE</div>
              <div className="font-bold text-cyan-300">{killRatio}% ({stats.interceptedMissiles}/{stats.totalMissiles})</div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Activity className="w-4 h-4 text-emerald-400" />
            <div>
              <div className="text-[10px] text-slate-400">FLEET RETENTION</div>
              <div className="font-bold text-emerald-300">
                {(stats.retentionRate ?? 100).toFixed(0)}% ({stats.activeDrones} UAVs // {stats.dronesDestroyed} lost)
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Crosshair className="w-4 h-4 text-amber-400" />
            <div>
              <div className="text-[10px] text-slate-400">EXCHANGE RATIO</div>
              <div className="font-bold text-amber-300">
                {(stats.exchangeRatio ?? 100) > 50 ? '50+' : (stats.exchangeRatio ?? 100).toFixed(1)}:1 ({stats.successfulEvasions ?? 0} evaded)
              </div>
            </div>
          </div>

          {/* Base Structural Integrity */}
          <div className="flex items-center gap-2 w-40">
            <Shield className={`w-4 h-4 ${stats.baseHealth < 40 ? 'text-red-400 animate-pulse' : 'text-cyan-400'}`} />
            <div className="w-full">
              <div className="flex justify-between text-[10px] text-slate-400">
                <span>BASE INTEGRITY</span>
                <span className="font-bold text-slate-200">{stats.baseHealth.toFixed(0)}%</span>
              </div>
              <div className="w-full bg-slate-800 h-1.5 rounded-full overflow-hidden mt-0.5">
                <div 
                  className={`h-full transition-all duration-300 ${
                    stats.baseHealth > 60 ? 'bg-cyan-400' : stats.baseHealth > 25 ? 'bg-amber-400' : 'bg-red-500'
                  }`}
                  style={{ width: `${stats.baseHealth}%` }}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Right: Controls & Help */}
        <div className="flex items-center gap-2 shrink-0">
          {onToggleFlir && (
            <button
              onClick={onToggleFlir}
              className={`px-2.5 py-1.5 rounded-lg border transition-all flex items-center gap-1.5 ${
                isFlirActive
                  ? 'bg-amber-950/80 border-amber-400 text-amber-300 shadow-glow-red font-bold'
                  : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-amber-300 hover:border-amber-500/40'
              }`}
              title="Toggle FLIR Thermal Vision Mode [T]"
            >
              <Flame className={`w-4 h-4 ${isFlirActive ? 'text-amber-400 animate-pulse' : 'text-slate-400'}`} />
              <span className="hidden sm:inline text-[10px] font-mono">[T] FLIR</span>
            </button>
          )}

          {onToggleSeekerPiP && (
            <button
              onClick={onToggleSeekerPiP}
              className={`px-2.5 py-1.5 rounded-lg border transition-all flex items-center gap-1.5 ${
                isSeekerPiPActive
                  ? 'bg-cyan-950/80 border-cyan-400 text-cyan-300 shadow-glow-cyan font-bold'
                  : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-cyan-300 hover:border-cyan-500/40'
              }`}
              title="Toggle Optical Seeker Nose Cam Inset [P]"
            >
              <Camera className="w-4 h-4" />
              <span className="hidden sm:inline text-[10px] font-mono">[P] PiP</span>
            </button>
          )}

          {onToggleTacticalTags && (
            <button
              onClick={onToggleTacticalTags}
              className={`px-2.5 py-1.5 rounded-lg border transition-all flex items-center gap-1.5 ${
                isTacticalTagsActive
                  ? 'bg-cyan-950/80 border-cyan-400 text-cyan-300 shadow-glow-cyan font-bold'
                  : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-cyan-300 hover:border-cyan-500/40'
              }`}
              title="Toggle Tactical Track Tags & Altitude Drop Sticks [G]"
            >
              <Crosshair className={`w-4 h-4 ${isTacticalTagsActive ? 'text-cyan-400' : 'text-slate-400'}`} />
              <span className="hidden sm:inline text-[10px] font-mono">[G] TAGS</span>
            </button>
          )}

          {onToggleHud && (
            <button
              onClick={onToggleHud}
              className="px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-800 text-slate-300 hover:text-cyan-300 hover:border-cyan-500/50 transition-all flex items-center gap-1.5"
              title="Toggle Full Cinematic HUD [H]"
            >
              <Eye className="w-4 h-4 text-cyan-400" />
              <span className="hidden sm:inline text-[10px] font-mono text-cyan-300 font-bold">[H] HUD</span>
            </button>
          )}

          <button
            onClick={onToggleSound}
            className={`p-2 rounded-lg border transition-all ${
              config.soundEnabled
                ? 'bg-cyan-950/70 border-cyan-500/50 text-cyan-300 shadow-glow-cyan'
                : 'bg-slate-900 border-slate-800 text-slate-500'
            }`}
            title="Toggle Sound Effects (Procedural Audio Engine)"
          >
            {config.soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
          </button>

          <button
            onClick={() => setShowHelp(true)}
            className="p-2 rounded-lg bg-slate-900 border border-slate-800 text-slate-300 hover:text-cyan-300 hover:border-cyan-500/50 transition-all"
            title="Operations Manual & Controls"
          >
            <HelpCircle className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Dynamic Kill / Intercept Alert Banner */}
      {showKillBanner && recentIntercept && (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 z-30 pointer-events-none animate-bounce max-w-[min(90vw,30rem)]">
          <div className="px-5 py-2 rounded-xl bg-cyan-950/95 border-2 border-cyan-400 text-cyan-200 shadow-glow-cyan backdrop-blur-md flex items-center gap-3">
            <Crosshair className="w-5 h-5 text-cyan-300 animate-spin" />
            <div>
              <div className="font-orbitron font-bold text-xs tracking-wider text-cyan-300">
                ⚡ TARGET NEUTRALIZED // INTERCEPT CONFIRMED
              </div>
              <div className="text-[10px] font-mono text-slate-300">
                THREAT ID: <span className="text-white font-bold">{recentIntercept.missileId}</span> via {recentIntercept.type} KILL
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Bottom Technical Status Bar */}
      <footer className={`fixed bottom-0 left-0 right-0 z-10 pointer-events-none flex items-center justify-between px-5 py-2 bg-gradient-to-t from-black/90 via-slate-950/80 to-transparent text-[11px] font-mono text-slate-400 transition-all duration-300 ${
        isHudVisible ? 'translate-y-0 opacity-100' : 'translate-y-full opacity-0'
      }`}>
        <div className="flex items-center gap-4 min-w-0 truncate">
          <span className="text-cyan-400">ALGORITHM:</span>
          <span className="truncate">Augmented Proportional Navigation (APN N=4.4 with Accel Compensation)</span>
          <span className="hidden md:inline">• Standoff Breakaway Evasion</span>
          <span className="hidden md:inline">• Multi-Agent Lead/Wingman Auction</span>
        </div>
        <div className="hidden lg:flex items-center gap-2.5 text-[10px] text-slate-400">
          <span className="px-1.5 py-0.5 rounded bg-slate-900 border border-slate-800">[SPACE] Pause</span>
          <span className="px-1.5 py-0.5 rounded bg-slate-900 border border-slate-800">[C] Camera</span>
          <span className="px-1.5 py-0.5 rounded bg-slate-900 border border-slate-800">[G] Tags</span>
          <span className="px-1.5 py-0.5 rounded bg-slate-900 border border-slate-800">[L] Launch</span>
          <span className="px-1.5 py-0.5 rounded bg-cyan-950/80 border border-cyan-500/50 text-cyan-300 font-bold">[H] Full HUD</span>
          <span className="px-1.5 py-0.5 rounded bg-slate-900 border border-slate-800">[Drag] Orbit View</span>
        </div>
      </footer>

      {/* Operations Help Modal */}
      {showHelp && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="max-w-md w-full p-5 rounded-2xl bg-radar-panel border border-cyan-400/60 shadow-glow-cyan font-mono text-slate-200">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800 mb-4">
              <div className="font-orbitron font-bold text-cyan-300 text-sm">
                AEGIS-SWARM TACTICAL MANUAL
              </div>
              <button
                onClick={() => setShowHelp(false)}
                className="text-slate-400 hover:text-white text-xs px-2 py-1 rounded bg-slate-800"
              >
                CLOSE [ESC]
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <div className="font-bold text-cyan-400 mb-1">🎯 Autonomous Swarm Guidance:</div>
                <p className="text-slate-400 text-[11px] leading-relaxed">
                  The drone swarm uses aerospace <strong>Proportional Navigation (PN)</strong> guidance. Interceptors continuously compute the line-of-sight angular rate to steer towards predicted collision points rather than chasing behind missiles.
                </p>
              </div>

              <div>
                <div className="font-bold text-amber-400 mb-1">⚡ Threat Allocation:</div>
                <p className="text-slate-400 text-[11px] leading-relaxed">
                  Distributed auction algorithm assigns optimal quotas (2-4 drones) per incoming threat based on Time-to-Impact (TTI) and Mach velocity, preventing saturation bottlenecks.
                </p>
              </div>

              <div>
                <div className="font-bold text-emerald-400 mb-1">🎮 Interactive Sandbox Controls:</div>
                <ul className="list-disc list-inside text-slate-400 text-[11px] space-y-1">
                  <li><strong>Attack Scenarios:</strong> Test Hypersonic, Cruise, Ballistic, MIRV split, or Saturation Storm.</li>
                  <li><strong>Camera Modes:</strong> Switch to Drone FPV, Missile Seeker, or Director Auto-Cam.</li>
                  <li><strong>Time Scale:</strong> Use 0.25x Slow-Motion for cinematic close-up impact viewing.</li>
                  <li><strong>Swarm Size:</strong> Scale from 10 up to 100 autonomous combat drones.</li>
                </ul>
              </div>
            </div>

            <div className="mt-5 pt-3 border-t border-slate-800 text-center">
              <button
                onClick={() => setShowHelp(false)}
                className="w-full py-2 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white font-bold font-orbitron text-xs transition-all"
              >
                RETURN TO COMMAND STATION
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
