import React, { useState } from 'react';
import { RadarScope } from './RadarScope';
import { ThreatBoard } from './ThreatBoard';
import { DroneData } from '../simulation/types';
import { Missile } from '../simulation/Missile';
import { 
  Radio, 
  ChevronLeft, 
  ChevronRight, 
  PanelLeftClose, 
  PanelLeftOpen,
  Layers,
  ShieldAlert
} from 'lucide-react';

interface LeftDockProps {
  drones: DroneData[];
  missiles: Missile[];
  onSelectMissile: (id: string) => void;
  selectedMissileId: string | null;
  isCollapsed: boolean;
  onToggleCollapse: () => void;
}

type LeftDockTab = 'ALL' | 'RADAR' | 'THREATS';

export const LeftDock: React.FC<LeftDockProps> = ({
  drones,
  missiles,
  onSelectMissile,
  selectedMissileId,
  isCollapsed,
  onToggleCollapse
}) => {
  const [activeTab, setActiveTab] = useState<LeftDockTab>('ALL');

  const activeMissiles = missiles.filter(m => m.state !== 'INTERCEPTED' && m.state !== 'IMPACTED');
  const threatCount = activeMissiles.length;

  if (isCollapsed) {
    return (
      <div className="flex flex-col items-start">
        <button
          onClick={onToggleCollapse}
          className="group px-3 py-2 rounded-2xl bg-slate-950/85 border border-cyan-500/30 hover:border-cyan-400 backdrop-blur-xl shadow-[0_0_20px_rgba(0,229,255,0.2)] text-cyan-300 text-xs font-orbitron font-bold flex items-center gap-2.5 transition-all hover:bg-slate-900"
          title="Expand Tactical Radar & Threat Board"
        >
          <div className="relative flex items-center justify-center">
            <Radio className="w-4 h-4 text-cyan-400 group-hover:scale-110 transition-transform" />
            <span className="absolute -top-1 -right-1 w-2 h-2 rounded-full bg-cyan-400 animate-ping" />
          </div>
          <span className="hidden sm:inline tracking-wider">AESA SENSORS</span>
          <span
            className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold border transition-colors ${
              threatCount > 0
                ? 'bg-red-950/90 text-red-400 border-red-500/50 animate-pulse'
                : 'bg-emerald-950/90 text-emerald-400 border-emerald-500/50'
            }`}
          >
            {threatCount > 0 ? `${threatCount} THREATS` : 'AIRSPACE CLEAR'}
          </span>
          <PanelLeftOpen className="w-4 h-4 text-slate-400 group-hover:text-cyan-300 transition-colors" />
        </button>
      </div>
    );
  }

  return (
    <div className="w-80 max-h-[calc(100vh-5.5rem)] flex flex-col rounded-2xl bg-slate-950/85 border border-cyan-500/30 shadow-[0_0_30px_rgba(0,229,255,0.18)] backdrop-blur-xl overflow-hidden transition-all duration-300">
      {/* Dock Header */}
      <div className="flex items-center justify-between px-3 py-2 bg-slate-900/80 border-b border-cyan-500/20 select-none">
        <div className="flex items-center gap-2">
          <Radio className="w-4 h-4 text-cyan-400 animate-pulse" />
          <span className="text-[11px] font-orbitron font-bold tracking-wider text-cyan-300">
            AESA SENSORS
          </span>
          <span
            className={`px-1.5 py-0.5 rounded text-[9px] font-mono font-bold ${
              threatCount > 0
                ? 'bg-red-950 text-red-400 border border-red-500/40 animate-pulse'
                : 'bg-emerald-950 text-emerald-400 border border-emerald-500/40'
            }`}
          >
            {threatCount > 0 ? `${threatCount} INBOUND` : 'CLEAR'}
          </span>
        </div>

        {/* Tab switcher: ALL / RADAR / THREATS */}
        <div className="flex items-center gap-1 bg-slate-950/80 p-0.5 rounded-lg border border-slate-800 text-[10px] font-mono">
          <button
            onClick={() => setActiveTab('ALL')}
            className={`px-1.5 py-0.5 rounded transition-all ${
              activeTab === 'ALL'
                ? 'bg-cyan-600 text-white font-bold shadow-glow-cyan'
                : 'text-slate-400 hover:text-slate-200'
            }`}
            title="Display both Radar Scope and Threat Matrix"
          >
            ALL
          </button>
          <button
            onClick={() => setActiveTab('RADAR')}
            className={`px-1.5 py-0.5 rounded transition-all ${
              activeTab === 'RADAR'
                ? 'bg-cyan-600 text-white font-bold shadow-glow-cyan'
                : 'text-slate-400 hover:text-slate-200'
            }`}
            title="Display Radar PPI Scope only"
          >
            RADAR
          </button>
          <button
            onClick={() => setActiveTab('THREATS')}
            className={`px-1.5 py-0.5 rounded transition-all ${
              activeTab === 'THREATS'
                ? 'bg-cyan-600 text-white font-bold shadow-glow-cyan'
                : 'text-slate-400 hover:text-slate-200'
            }`}
            title="Display Threat Matrix only"
          >
            THREATS
          </button>
        </div>

        {/* Collapse button */}
        <button
          onClick={onToggleCollapse}
          className="p-1 rounded-lg bg-slate-800/80 hover:bg-slate-700 text-slate-400 hover:text-cyan-300 border border-slate-700/60 transition-all ml-1"
          title="Collapse Left Dock"
        >
          <PanelLeftClose className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Dock Content */}
      <div className="flex-1 overflow-y-auto p-2 space-y-2">
        {(activeTab === 'ALL' || activeTab === 'RADAR') && (
          <RadarScope
            drones={drones}
            missiles={missiles}
            onSelectMissile={onSelectMissile}
            selectedMissileId={selectedMissileId}
          />
        )}

        {(activeTab === 'ALL' || activeTab === 'THREATS') && (
          <ThreatBoard
            missiles={missiles}
            onSelectThreat={onSelectMissile}
            selectedMissileId={selectedMissileId}
            className={activeTab === 'ALL' ? 'max-h-[240px]' : 'max-h-[460px]'}
          />
        )}
      </div>
    </div>
  );
};
