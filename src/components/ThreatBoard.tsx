import React from 'react';
import { Missile } from '../simulation/Missile';
import { ShieldAlert, Crosshair, AlertTriangle } from 'lucide-react';

interface ThreatBoardProps {
  missiles: Missile[];
  onSelectThreat: (missileId: string) => void;
  selectedMissileId: string | null;
  className?: string;
}

export const ThreatBoard: React.FC<ThreatBoardProps> = ({
  missiles,
  onSelectThreat,
  selectedMissileId,
  className = 'max-h-[340px]'
}) => {
  const activeMissiles = missiles.filter(m => m.state !== 'INTERCEPTED' && m.state !== 'IMPACTED');

  const getTypeBadge = (type: string) => {
    switch (type) {
      case 'HYPERSONIC':
        return <span className="px-1.5 py-0.5 text-[9px] font-bold rounded bg-cyan-950 text-cyan-400 border border-cyan-500/40">HYPERSONIC</span>;
      case 'BALLISTIC':
        return <span className="px-1.5 py-0.5 text-[9px] font-bold rounded bg-purple-950 text-purple-400 border border-purple-500/40">BALLISTIC</span>;
      case 'CRUISE':
        return <span className="px-1.5 py-0.5 text-[9px] font-bold rounded bg-amber-950 text-amber-400 border border-amber-500/40">CRUISE</span>;
      case 'EVASIVE':
        return <span className="px-1.5 py-0.5 text-[9px] font-bold rounded bg-red-950 text-red-400 border border-red-500/40">EVASIVE</span>;
      case 'MIRV':
        return <span className="px-1.5 py-0.5 text-[9px] font-bold rounded bg-rose-950 text-rose-300 border border-rose-500/40">MIRV</span>;
      default:
        return <span className="px-1.5 py-0.5 text-[9px] font-bold rounded bg-slate-800 text-slate-300">MISSILE</span>;
    }
  };

  return (
    <div className={`w-full flex flex-col rounded-xl bg-slate-950/75 border border-cyan-500/25 shadow-glow-cyan backdrop-blur-xl overflow-hidden ${className}`}>
      {/* Header */}
      <div className="flex items-center justify-between px-3 py-2 border-b border-radar-border bg-slate-900/60">
        <div className="flex items-center gap-2">
          <ShieldAlert className={`w-4 h-4 ${activeMissiles.length > 0 ? 'text-red-400 animate-pulse' : 'text-emerald-400'}`} />
          <span className="text-xs font-orbitron font-bold tracking-wider text-slate-200">
            THREAT MATRIX // TRACKS ({activeMissiles.length})
          </span>
        </div>
        <span className={`text-[10px] font-mono px-1.5 py-0.2 rounded ${activeMissiles.length > 0 ? 'bg-red-900/60 text-red-300' : 'bg-emerald-900/60 text-emerald-300'}`}>
          {activeMissiles.length > 0 ? 'DEFCON 1' : 'AIRSPACE CLEAR'}
        </span>
      </div>

      {/* Threats List */}
      <div className="flex-1 overflow-y-auto p-2 space-y-1.5">
        {activeMissiles.length === 0 ? (
          <div className="py-8 text-center text-slate-500 text-xs font-mono">
            <div className="flex justify-center mb-1">
              <Crosshair className="w-6 h-6 text-slate-600 animate-spin" style={{ animationDuration: '8s' }} />
            </div>
            NO ACTIVE AIRBORNE THREATS
            <div className="text-[10px] text-slate-600 mt-1">Deploy incoming salvo via sandbox controls</div>
          </div>
        ) : (
          activeMissiles.map(missile => {
            const isSelected = selectedMissileId === missile.id;
            const tti = missile.estimatedTimeToImpact;
            const isCritical = tti < 6.0;

            return (
              <div
                key={missile.id}
                onClick={() => onSelectThreat(missile.id)}
                className={`p-2 rounded-lg border transition-all cursor-pointer ${
                  isSelected
                    ? 'bg-cyan-950/40 border-cyan-400 shadow-glow-cyan'
                    : isCritical
                    ? 'bg-red-950/40 border-red-500/50 hover:bg-red-900/30'
                    : 'bg-slate-900/60 border-slate-800 hover:border-slate-600 hover:bg-slate-800/50'
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <div className="flex items-center gap-1.5">
                    <span className="font-mono font-bold text-xs text-slate-200">
                      {missile.id}
                    </span>
                    {getTypeBadge(missile.type)}
                    <span className="text-[8px] font-mono px-1 py-0.2 rounded bg-slate-800 text-slate-300">{missile.state}</span>
                  </div>
                  <div className="text-right">
                    <span className={`font-mono text-xs font-bold ${isCritical ? 'text-red-400 animate-pulse' : 'text-amber-400'}`}>
                      TTI: {tti.toFixed(1)}s
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-1 text-[10px] text-slate-400 font-mono mt-1">
                  <div>
                    VEL: <span className="text-cyan-300 font-bold">M{missile.mach.toFixed(1)}</span>
                  </div>
                  <div>
                    ALT: <span className="text-slate-300">{missile.position.y.toFixed(0)}m</span>
                  </div>
                  <div className="text-right">
                    UAVs: <span className="text-emerald-400 font-bold">{missile.assignedDrones.length}</span>
                  </div>
                </div>

                {/* Health / Armor Bar */}
                <div className="w-full bg-slate-800 h-1 rounded-full mt-1.5 overflow-hidden">
                  <div
                    className="bg-red-500 h-full transition-all duration-200"
                    style={{ width: `${(missile.health / missile.maxHealth) * 100}%` }}
                  />
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Footer Info */}
      <div className="px-3 py-1.5 border-t border-slate-800 bg-slate-950/80 flex items-center justify-between text-[10px] text-slate-400 font-mono">
        <span className="flex items-center gap-1">
          <AlertTriangle className="w-3 h-3 text-amber-400" />
          <span>AUTONOMOUS SWARM ENGAGEMENT</span>
        </span>
        <span>APN GUIDANCE: ACTIVE</span>
      </div>
    </div>
  );
};
