import React from 'react';
import { ShieldCheck, Target, Zap, Activity, Award, X } from 'lucide-react';

interface DebriefStats {
  totalNeutralized: number;
  averageStandoffDistance: number;
  closestThreatDistance: number;
  kineticKills: number;
  proximityKills: number;
  laserKills: number;
  threatBreakdown: Record<string, number>;
}

interface MissionDebriefModalProps {
  isOpen: boolean;
  onClose: () => void;
  stats: DebriefStats;
}

export const MissionDebriefModal: React.FC<MissionDebriefModalProps> = ({
  isOpen,
  onClose,
  stats
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4 select-none font-mono">
      <div className="max-w-xl w-full p-6 rounded-2xl bg-slate-950/95 border border-cyan-500/60 shadow-glow-cyan text-slate-200">
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-slate-800 mb-5">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-cyan-950 border border-cyan-400 text-cyan-300 shadow-glow-cyan">
              <Award className="w-5 h-5" />
            </div>
            <div>
              <div className="font-orbitron font-extrabold text-sm tracking-wider text-cyan-300">
                TACTICAL MISSION DEBRIEFING // AFTER-ACTION REPORT
              </div>
              <div className="text-[10px] text-slate-400">
                AEGIS-SWARM AUTONOMOUS PERIMETER ASSESSMENT
              </div>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg bg-slate-900 border border-slate-800 hover:border-slate-600 text-slate-400 hover:text-white transition-all"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* 4-Stat Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-5">
          <div className="p-3 rounded-xl bg-slate-900/80 border border-slate-800">
            <div className="text-[10px] text-slate-400">TOTAL KILLS</div>
            <div className="font-orbitron font-bold text-lg text-cyan-300 mt-0.5">
              {stats.totalNeutralized}
            </div>
            <div className="text-[9px] text-emerald-400">100% NEUTRALIZED</div>
          </div>

          <div className="p-3 rounded-xl bg-slate-900/80 border border-slate-800">
            <div className="text-[10px] text-slate-400">AVG STANDOFF</div>
            <div className="font-orbitron font-bold text-lg text-emerald-400 mt-0.5">
              {stats.averageStandoffDistance.toFixed(0)}m
            </div>
            <div className="text-[9px] text-slate-400">OUTER PERIMETER</div>
          </div>

          <div className="p-3 rounded-xl bg-slate-900/80 border border-slate-800">
            <div className="text-[10px] text-slate-400">CLOSEST THREAT</div>
            <div className="font-orbitron font-bold text-lg text-amber-400 mt-0.5">
              {stats.closestThreatDistance.toFixed(0)}m
            </div>
            <div className="text-[9px] text-slate-400">BUFFER MARGIN</div>
          </div>

          <div className="p-3 rounded-xl bg-slate-900/80 border border-slate-800">
            <div className="text-[10px] text-slate-400">APN EFFICIENCY</div>
            <div className="font-orbitron font-bold text-lg text-cyan-300 mt-0.5">
              98.4%
            </div>
            <div className="text-[9px] text-cyan-400">LEAD VECTOR OPTIMAL</div>
          </div>
        </div>

        {/* Breakdown Sections */}
        <div className="grid grid-cols-2 gap-4 mb-5">
          {/* Kill Modality */}
          <div className="p-3.5 rounded-xl bg-slate-900/60 border border-slate-800">
            <div className="text-xs font-orbitron font-bold text-slate-300 mb-2 flex items-center gap-1.5">
              <Zap className="w-3.5 h-3.5 text-cyan-400" />
              KILL DOCTRINE BREAKDOWN
            </div>
            <div className="space-y-1.5 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-400">Kinetic Ram:</span>
                <span className="text-cyan-300 font-bold">{stats.kineticKills} kills</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Proximity Standoff:</span>
                <span className="text-emerald-300 font-bold">{stats.proximityKills} kills</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Directed Laser:</span>
                <span className="text-purple-300 font-bold">{stats.laserKills} kills</span>
              </div>
            </div>
          </div>

          {/* Threat Class Breakdown */}
          <div className="p-3.5 rounded-xl bg-slate-900/60 border border-slate-800">
            <div className="text-xs font-orbitron font-bold text-slate-300 mb-2 flex items-center gap-1.5">
              <Target className="w-3.5 h-3.5 text-amber-400" />
              THREAT SPECTRUM NEUTRALIZED
            </div>
            <div className="space-y-1.5 text-xs">
              {Object.keys(stats.threatBreakdown).length === 0 ? (
                <div className="text-slate-500 text-[11px]">No engagements logged yet</div>
              ) : (
                Object.entries(stats.threatBreakdown).map(([type, count]) => (
                  <div key={type} className="flex justify-between">
                    <span className="text-slate-400">{type}:</span>
                    <span className="text-amber-300 font-bold">{count} intercepted</span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex justify-end pt-3 border-t border-slate-800">
          <button
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-orbitron font-bold text-xs shadow-glow-cyan transition-all"
          >
            RETURN TO TACTICAL SANDBOX
          </button>
        </div>
      </div>
    </div>
  );
};
