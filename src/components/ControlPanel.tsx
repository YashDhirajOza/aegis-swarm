import React, { useState } from 'react';
import { 
  Play, 
  Pause, 
  Camera, 
  Rocket, 
  Zap, 
  RotateCcw,
  PanelRightClose,
  PanelRightOpen,
  Sliders,
  Eye,
  Crosshair,
  Layers,
  Volume2,
  VolumeX,
  Radio,
  Sparkles
} from 'lucide-react';
import { 
  SimulationConfig, 
  CameraMode, 
  DefenseMode, 
  ScenarioPreset,
  MissileType 
} from '../simulation/types';

export type ControlPanelTab = 'MISSIONS' | 'SWARM_C2' | 'CAMERAS';

interface ControlPanelProps {
  config: SimulationConfig;
  onChangeConfig: (newConfig: Partial<SimulationConfig>) => void;
  onLaunchScenario: (preset: ScenarioPreset) => void;
  onLaunchSingleMissile: (type: MissileType) => void;
  onClearAirspace: () => void;
  isPaused: boolean;
  onTogglePause: () => void;
  isCollapsed?: boolean;
  onToggleCollapse?: () => void;
  activeTab?: ControlPanelTab;
  onTabChange?: (tab: ControlPanelTab) => void;
}

export const ControlPanel: React.FC<ControlPanelProps> = ({
  config,
  onChangeConfig,
  onLaunchScenario,
  onLaunchSingleMissile,
  onClearAirspace,
  isPaused,
  onTogglePause,
  isCollapsed = false,
  onToggleCollapse,
  activeTab: controlledTab,
  onTabChange
}) => {
  const [internalTab, setInternalTab] = useState<ControlPanelTab>('MISSIONS');
  const currentTab = controlledTab ?? internalTab;

  const handleSelectTab = (tab: ControlPanelTab) => {
    if (onTabChange) {
      onTabChange(tab);
    } else {
      setInternalTab(tab);
    }
  };

  const cameraModes: { id: CameraMode; label: string; desc: string; icon: string }[] = [
    { id: 'ORBIT', label: 'Orbit 3D', desc: 'Tactical Free Orbit View', icon: '🌐' },
    { id: 'CINEMATIC_DIRECTOR', label: 'Director Auto-Cam', desc: 'AI Combat Cinematic Director', icon: '🎬' },
    { id: 'DRONE_FPV', label: 'Drone FPV', desc: 'Lead Interceptor Cockpit', icon: '🛩️' },
    { id: 'MISSILE_SEEKER', label: 'Seeker Cam', desc: 'Missile Seeker Head Tracker', icon: '🎯' },
    { id: 'BASE_DEFENSE', label: 'Base Perimeter', desc: 'Ground CIWS Sentry Perspective', icon: '🏰' },
  ];

  const defenseModes: { id: DefenseMode; label: string; desc: string; tag: string }[] = [
    { id: 'KINETIC_RAM', label: 'Kinetic Ram', desc: 'Lead ram impact + wingman breakaway evasion', tag: 'APN RAM' },
    { id: 'PROXIMITY_BLAST', label: 'Proximity Burst', desc: 'Standoff directional frag with UAV retention', tag: 'STANDOFF' },
    { id: 'DIRECTED_LASER', label: 'Directed Energy', desc: 'Cooperative standoff DEW + 100% retention', tag: 'DEW 100%' },
  ];

  // Collapsed Minimal Vertical Glass Dock
  if (isCollapsed) {
    return (
      <div className="flex flex-col items-end">
        <div className="p-1 rounded-2xl bg-slate-950/85 border border-cyan-500/30 backdrop-blur-xl shadow-[0_0_25px_rgba(0,229,255,0.2)] flex flex-col gap-1.5 items-center">
          {/* Expand Button */}
          <button
            onClick={onToggleCollapse}
            className="p-2.5 rounded-xl bg-cyan-950/80 hover:bg-cyan-900 border border-cyan-400 text-cyan-300 shadow-glow-cyan transition-all flex items-center justify-center group"
            title="Expand Tactical C2 Dock"
          >
            <PanelRightOpen className="w-4 h-4 group-hover:scale-110 transition-transform" />
          </button>

          <div className="w-6 h-px bg-slate-800 my-0.5" />

          {/* Quick Tab Selectors: clicking will open dock directly into that tab */}
          <button
            onClick={() => {
              handleSelectTab('MISSIONS');
              if (onToggleCollapse) onToggleCollapse();
            }}
            className={`p-2 rounded-xl transition-all flex flex-col items-center gap-0.5 group ${
              currentTab === 'MISSIONS'
                ? 'bg-cyan-950 text-cyan-300 border border-cyan-400/80 shadow-glow-cyan'
                : 'text-slate-400 hover:text-cyan-300 hover:bg-slate-900'
            }`}
            title="Open Missions / Threat Vectors"
          >
            <Rocket className="w-4 h-4 group-hover:scale-110 transition-transform" />
            <span className="text-[8px] font-orbitron font-bold">MISS</span>
          </button>

          <button
            onClick={() => {
              handleSelectTab('SWARM_C2');
              if (onToggleCollapse) onToggleCollapse();
            }}
            className={`p-2 rounded-xl transition-all flex flex-col items-center gap-0.5 group ${
              currentTab === 'SWARM_C2'
                ? 'bg-cyan-950 text-cyan-300 border border-cyan-400/80 shadow-glow-cyan'
                : 'text-slate-400 hover:text-cyan-300 hover:bg-slate-900'
            }`}
            title="Open Swarm C2 Doctrine"
          >
            <Zap className="w-4 h-4 group-hover:scale-110 transition-transform" />
            <span className="text-[8px] font-orbitron font-bold">SWARM</span>
          </button>

          <button
            onClick={() => {
              handleSelectTab('CAMERAS');
              if (onToggleCollapse) onToggleCollapse();
            }}
            className={`p-2 rounded-xl transition-all flex flex-col items-center gap-0.5 group ${
              currentTab === 'CAMERAS'
                ? 'bg-cyan-950 text-cyan-300 border border-cyan-400/80 shadow-glow-cyan'
                : 'text-slate-400 hover:text-cyan-300 hover:bg-slate-900'
            }`}
            title="Open Camera Perspectives"
          >
            <Camera className="w-4 h-4 group-hover:scale-110 transition-transform" />
            <span className="text-[8px] font-orbitron font-bold">CAMS</span>
          </button>

          <div className="w-6 h-px bg-slate-800 my-0.5" />

          {/* Quick Play/Pause */}
          <button
            onClick={onTogglePause}
            className={`p-2 rounded-xl text-xs transition-all ${
              isPaused
                ? 'bg-amber-600/90 text-black shadow-glow-red'
                : 'bg-slate-900 text-slate-300 hover:text-white'
            }`}
            title={isPaused ? 'Resume Simulation' : 'Pause Simulation'}
          >
            {isPaused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>
    );
  }

  // Expanded Floating Glass Dock
  return (
    <div className="w-84 max-h-[calc(100vh-5.5rem)] flex flex-col rounded-2xl bg-slate-950/85 border border-cyan-500/30 shadow-[0_0_30px_rgba(0,229,255,0.18)] backdrop-blur-xl overflow-hidden transition-all duration-300 select-none">
      {/* Top Header & Simulation Controls */}
      <div className="p-2.5 bg-slate-900/80 border-b border-cyan-500/20 space-y-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-cyan-400 animate-pulse shadow-[0_0_8px_#00e5ff]" />
            <span className="text-xs font-orbitron font-bold tracking-wider text-cyan-300">
              TACTICAL C2 DOCK
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              onClick={onClearAirspace}
              className="px-2 py-1 rounded-lg bg-red-950/60 border border-red-800/60 text-red-300 hover:bg-red-900/60 text-[10px] font-mono flex items-center gap-1 transition-all"
              title="Clear all active airborne threats"
            >
              <RotateCcw className="w-3 h-3" />
              CLEAR
            </button>

            {onToggleCollapse && (
              <button
                onClick={onToggleCollapse}
                className="p-1.5 rounded-lg bg-slate-800/80 hover:bg-slate-700 text-slate-400 hover:text-cyan-300 border border-slate-700/60 transition-all ml-1"
                title="Collapse Right Dock"
              >
                <PanelRightClose className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Time Control Bar */}
        <div className="flex items-center justify-between gap-1.5 pt-1 border-t border-slate-800/60">
          <button
            onClick={onTogglePause}
            className={`px-3 py-1 rounded-lg flex items-center gap-1.5 text-xs font-orbitron font-bold transition-all ${
              isPaused
                ? 'bg-amber-600 hover:bg-amber-500 text-black shadow-glow-red'
                : 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-glow-green'
            }`}
          >
            {isPaused ? <Play className="w-3 h-3" /> : <Pause className="w-3 h-3" />}
            {isPaused ? 'RESUME' : 'PAUSE'}
          </button>

          <div className="flex items-center gap-1">
            <button
              onClick={() => onChangeConfig({ timeScale: 0.25 })}
              className={`px-2 py-1 rounded-lg text-[10px] font-mono transition-all ${
                config.timeScale === 0.25
                  ? 'bg-cyan-600 text-white font-bold shadow-glow-cyan'
                  : 'bg-slate-900 text-slate-400 hover:text-white border border-slate-800'
              }`}
              title="Slow-Motion Cinematic Collision Inspection"
            >
              0.25x
            </button>
            <button
              onClick={() => onChangeConfig({ timeScale: 1.0 })}
              className={`px-2 py-1 rounded-lg text-[10px] font-mono transition-all ${
                config.timeScale === 1.0
                  ? 'bg-cyan-600 text-white font-bold shadow-glow-cyan'
                  : 'bg-slate-900 text-slate-400 hover:text-white border border-slate-800'
              }`}
            >
              1.0x
            </button>
            <button
              onClick={() => onChangeConfig({ timeScale: 2.5 })}
              className={`px-2 py-1 rounded-lg text-[10px] font-mono transition-all ${
                config.timeScale === 2.5
                  ? 'bg-cyan-600 text-white font-bold shadow-glow-cyan'
                  : 'bg-slate-900 text-slate-400 hover:text-white border border-slate-800'
              }`}
            >
              2.5x
            </button>
          </div>
        </div>
      </div>

      {/* Floating Dock Tabs: [MISSIONS] | [SWARM C2] | [CAMERAS] */}
      <div className="flex items-center justify-between p-1.5 bg-slate-950/90 border-b border-cyan-500/20 gap-1 font-orbitron text-[11px]">
        <button
          onClick={() => handleSelectTab('MISSIONS')}
          className={`flex-1 py-1.5 px-2 rounded-xl flex items-center justify-center gap-1.5 transition-all font-bold ${
            currentTab === 'MISSIONS'
              ? 'bg-cyan-950 border border-cyan-400 text-cyan-300 shadow-glow-cyan'
              : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900/60'
          }`}
        >
          <Rocket className="w-3.5 h-3.5" />
          <span>MISSIONS</span>
        </button>

        <button
          onClick={() => handleSelectTab('SWARM_C2')}
          className={`flex-1 py-1.5 px-2 rounded-xl flex items-center justify-center gap-1.5 transition-all font-bold ${
            currentTab === 'SWARM_C2'
              ? 'bg-cyan-950 border border-cyan-400 text-cyan-300 shadow-glow-cyan'
              : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900/60'
          }`}
        >
          <Zap className="w-3.5 h-3.5" />
          <span>SWARM C2</span>
        </button>

        <button
          onClick={() => handleSelectTab('CAMERAS')}
          className={`flex-1 py-1.5 px-2 rounded-xl flex items-center justify-center gap-1.5 transition-all font-bold ${
            currentTab === 'CAMERAS'
              ? 'bg-cyan-950 border border-cyan-400 text-cyan-300 shadow-glow-cyan'
              : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900/60'
          }`}
        >
          <Camera className="w-3.5 h-3.5" />
          <span>CAMERAS</span>
        </button>
      </div>

      {/* Tab Contents Area */}
      <div className="flex-1 overflow-y-auto p-3 space-y-3.5">
        {/* TAB 1: MISSIONS & THREAT INJECTION */}
        {currentTab === 'MISSIONS' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-orbitron font-bold text-cyan-300 flex items-center gap-1.5">
                <Rocket className="w-3.5 h-3.5 text-cyan-400" />
                ATTACK SCENARIOS
              </span>
              <span className="text-[9px] text-slate-400 font-mono">SELECT MISSION</span>
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              <button
                onClick={() => onLaunchScenario('HYPERSONIC_PENETRATOR')}
                className="p-2 text-left rounded-xl bg-cyan-950/40 border border-cyan-800/60 hover:border-cyan-400 hover:bg-cyan-900/40 transition-all group"
              >
                <div className="font-bold text-[11px] text-cyan-300 group-hover:text-cyan-200">
                  Hypersonic
                </div>
                <div className="text-[9px] text-slate-400 font-mono">Mach 5+ S-turn</div>
              </button>

              <button
                onClick={() => onLaunchScenario('CRUISE_SALVO')}
                className="p-2 text-left rounded-xl bg-amber-950/40 border border-amber-800/60 hover:border-amber-400 hover:bg-amber-900/40 transition-all group"
              >
                <div className="font-bold text-[11px] text-amber-300 group-hover:text-amber-200">
                  Cruise Salvo
                </div>
                <div className="text-[9px] text-slate-400 font-mono">Low-altitude wave</div>
              </button>

              <button
                onClick={() => onLaunchScenario('BALLISTIC_BARRAGE')}
                className="p-2 text-left rounded-xl bg-purple-950/40 border border-purple-800/60 hover:border-purple-400 hover:bg-purple-900/40 transition-all group"
              >
                <div className="font-bold text-[11px] text-purple-300 group-hover:text-purple-200">
                  Ballistic Arc
                </div>
                <div className="text-[9px] text-slate-400 font-mono">Apex steep plunge</div>
              </button>

              <button
                onClick={() => onLaunchScenario('MIRV_SPLIT')}
                className="p-2 text-left rounded-xl bg-rose-950/40 border border-rose-800/60 hover:border-rose-400 hover:bg-rose-900/40 transition-all group"
              >
                <div className="font-bold text-[11px] text-rose-300 group-hover:text-rose-200">
                  MIRV Warhead
                </div>
                <div className="text-[9px] text-slate-400 font-mono">Splits into 3 RVs</div>
              </button>

              {/* Saturation Attack Hero Button */}
              <button
                onClick={() => onLaunchScenario('SATURATION_STORM')}
                className="col-span-2 p-2.5 text-center rounded-xl bg-gradient-to-r from-red-950/80 via-rose-950/60 to-purple-950/80 border border-red-500/60 hover:border-red-400 text-xs font-bold text-red-300 hover:shadow-glow-red transition-all flex items-center justify-center gap-1.5"
              >
                <Sparkles className="w-3.5 h-3.5 text-red-400 animate-pulse" />
                <span>⚡ SATURATION ATTACK // 360° SWARM STORM</span>
              </button>
            </div>

            {/* Quick Threat Injectors */}
            <div className="pt-2 border-t border-slate-800/60">
              <div className="text-[10px] text-slate-400 font-mono mb-1.5">
                INDIVIDUAL THREAT INJECTORS:
              </div>
              <div className="grid grid-cols-4 gap-1">
                <button
                  onClick={() => onLaunchSingleMissile('HYPERSONIC')}
                  className="py-1 rounded-lg bg-slate-900 hover:bg-slate-800 text-[10px] font-mono text-cyan-300 border border-cyan-800/40 transition-all"
                >
                  + Hyper
                </button>
                <button
                  onClick={() => onLaunchSingleMissile('CRUISE')}
                  className="py-1 rounded-lg bg-slate-900 hover:bg-slate-800 text-[10px] font-mono text-amber-300 border border-amber-800/40 transition-all"
                >
                  + Cruise
                </button>
                <button
                  onClick={() => onLaunchSingleMissile('BALLISTIC')}
                  className="py-1 rounded-lg bg-slate-900 hover:bg-slate-800 text-[10px] font-mono text-purple-300 border border-purple-800/40 transition-all"
                >
                  + Ballistic
                </button>
                <button
                  onClick={() => onLaunchSingleMissile('EVASIVE')}
                  className="py-1 rounded-lg bg-slate-900 hover:bg-slate-800 text-[10px] font-mono text-red-300 border border-red-800/40 transition-all"
                >
                  + Evasive
                </button>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: SWARM C2 & DOCTRINE */}
        {currentTab === 'SWARM_C2' && (
          <div className="space-y-3.5">
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-orbitron font-bold text-cyan-300 flex items-center gap-1.5">
                  <Zap className="w-3.5 h-3.5 text-cyan-400" />
                  DEFENSE DOCTRINE
                </span>
                <span className="text-[9px] text-emerald-400 font-mono">AUTONOMOUS PN</span>
              </div>

              <div className="grid grid-cols-3 gap-1.5">
                {defenseModes.map(mode => (
                  <button
                    key={mode.id}
                    onClick={() => onChangeConfig({ defenseMode: mode.id })}
                    className={`p-2 rounded-xl text-left transition-all border ${
                      config.defenseMode === mode.id
                        ? 'bg-cyan-950 border-cyan-400 shadow-glow-cyan text-cyan-300'
                        : 'bg-slate-900/90 border-slate-800 text-slate-400 hover:bg-slate-800'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-0.5">
                      <span className="font-bold text-[10px]">{mode.label}</span>
                    </div>
                    <div className="text-[8px] text-slate-500 line-clamp-1">{mode.desc}</div>
                  </button>
                ))}
              </div>
            </div>

            {/* Fine Tuning Sliders */}
            <div className="space-y-2.5 text-xs font-mono pt-2 border-t border-slate-800/60">
              <div>
                <div className="flex justify-between text-[11px] mb-1">
                  <span className="text-slate-300">Swarm Drone Count:</span>
                  <span className="text-emerald-400 font-bold">{config.swarmSize} UAVs</span>
                </div>
                <input
                  type="range"
                  min="10"
                  max="100"
                  step="5"
                  value={config.swarmSize}
                  onChange={(e) => onChangeConfig({ swarmSize: parseInt(e.target.value) })}
                  className="w-full h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-emerald-400"
                />
              </div>

              <div>
                <div className="flex justify-between text-[11px] mb-1">
                  <span className="text-slate-300">Drone Intercept Speed:</span>
                  <span className="text-cyan-400 font-bold">{config.droneMaxSpeed} m/s</span>
                </div>
                <input
                  type="range"
                  min="140"
                  max="320"
                  step="10"
                  value={config.droneMaxSpeed}
                  onChange={(e) => onChangeConfig({ droneMaxSpeed: parseInt(e.target.value) })}
                  className="w-full h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-cyan-400"
                />
              </div>

              <div>
                <div className="flex justify-between text-[11px] mb-1">
                  <span className="text-slate-300">Missile Threat Velocity:</span>
                  <span className="text-amber-400 font-bold">{(config.missileSpeedFactor * 100).toFixed(0)}%</span>
                </div>
                <input
                  type="range"
                  min="0.5"
                  max="1.8"
                  step="0.1"
                  value={config.missileSpeedFactor}
                  onChange={(e) => onChangeConfig({ missileSpeedFactor: parseFloat(e.target.value) })}
                  className="w-full h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-amber-400"
                />
              </div>
            </div>

            {/* Tactical Doctrine Overview */}
            <div className="p-2 rounded-xl bg-slate-900/60 border border-slate-800/80 text-[10px] font-mono text-slate-400 space-y-1">
              <div className="flex justify-between">
                <span>Guidance Law:</span>
                <span className="text-cyan-300">Proportional Nav (N=4.2)</span>
              </div>
              <div className="flex justify-between">
                <span>Threat Auction:</span>
                <span className="text-emerald-300">Active Multi-Agent</span>
              </div>
              <div className="flex justify-between">
                <span>Flocking Logic:</span>
                <span className="text-slate-300">Reynolds Boids (Collision Safe)</span>
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: CAMERAS & VIEWPORTS */}
        {currentTab === 'CAMERAS' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-orbitron font-bold text-cyan-300 flex items-center gap-1.5">
                <Camera className="w-3.5 h-3.5 text-cyan-400" />
                OPTICAL VIEWPORTS
              </span>
              <span className="text-[9px] text-slate-400 font-mono">MULTI-CAM</span>
            </div>

            <div className="grid grid-cols-1 gap-1.5">
              {cameraModes.map(c => (
                <button
                  key={c.id}
                  onClick={() => onChangeConfig({ cameraMode: c.id })}
                  className={`p-2 rounded-xl flex items-center justify-between text-[11px] transition-all border ${
                    config.cameraMode === c.id
                      ? 'bg-cyan-950 border-cyan-400 shadow-glow-cyan text-cyan-200 font-bold'
                      : 'bg-slate-900/80 border-slate-800 text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <span className="text-base">{c.icon}</span>
                    <div className="text-left">
                      <div>{c.label}</div>
                      <div className="text-[9px] text-slate-400 font-mono font-normal">{c.desc}</div>
                    </div>
                  </div>
                  {config.cameraMode === c.id && (
                    <span className="text-[9px] font-mono text-cyan-400 font-bold px-1.5 py-0.5 rounded bg-cyan-950 border border-cyan-500/40">
                      LIVE
                    </span>
                  )}
                </button>
              ))}
            </div>

            {/* Tactical Graphics Toggles */}
            <div className="pt-2 border-t border-slate-800/60 space-y-1.5">
              <div className="text-[10px] text-slate-400 font-mono mb-1">
                GRAPHICS & HUD OVERLAYS:
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  onClick={() => onChangeConfig({ showTrajectories: !config.showTrajectories })}
                  className={`p-1.5 rounded-lg border text-[10px] font-mono transition-all text-left ${
                    config.showTrajectories
                      ? 'bg-cyan-950/60 border-cyan-500/50 text-cyan-300'
                      : 'bg-slate-900/60 border-slate-800 text-slate-500'
                  }`}
                >
                  Trajectories: {config.showTrajectories ? 'ON' : 'OFF'}
                </button>

                <button
                  onClick={() => onChangeConfig({ showRadarRings: !config.showRadarRings })}
                  className={`p-1.5 rounded-lg border text-[10px] font-mono transition-all text-left ${
                    config.showRadarRings
                      ? 'bg-cyan-950/60 border-cyan-500/50 text-cyan-300'
                      : 'bg-slate-900/60 border-slate-800 text-slate-500'
                  }`}
                >
                  Radar Rings: {config.showRadarRings ? 'ON' : 'OFF'}
                </button>

                <button
                  onClick={() => onChangeConfig({ cinematicSlowMo: !config.cinematicSlowMo })}
                  className={`p-1.5 rounded-lg border text-[10px] font-mono transition-all text-left ${
                    config.cinematicSlowMo
                      ? 'bg-cyan-950/60 border-cyan-500/50 text-cyan-300'
                      : 'bg-slate-900/60 border-slate-800 text-slate-500'
                  }`}
                >
                  Kill SlowMo: {config.cinematicSlowMo ? 'ON' : 'OFF'}
                </button>

                <button
                  onClick={() => onChangeConfig({ soundEnabled: !config.soundEnabled })}
                  className={`p-1.5 rounded-lg border text-[10px] font-mono transition-all text-left ${
                    config.soundEnabled
                      ? 'bg-cyan-950/60 border-cyan-500/50 text-cyan-300'
                      : 'bg-slate-900/60 border-slate-800 text-slate-500'
                  }`}
                >
                  Audio FX: {config.soundEnabled ? 'ON' : 'MUTED'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
