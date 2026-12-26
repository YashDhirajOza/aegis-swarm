import React, { useEffect, useState, useRef } from 'react';
import * as THREE from 'three';
import { Missile } from '../simulation/Missile';
import { DroneSwarm } from '../simulation/DroneSwarm';
import { SceneManager } from '../render/SceneManager';

interface WorldTagsOverlayProps {
  missilesRef: React.MutableRefObject<Missile[]>;
  droneSwarmRef: React.MutableRefObject<DroneSwarm | null>;
  sceneManagerRef: React.MutableRefObject<SceneManager | null>;
  selectedMissileId: string | null;
  onSelectMissile: (id: string) => void;
  isVisible: boolean;
}

interface ProjectedMissile {
  id: string;
  type: string;
  mach: number;
  speedKmh: number;
  altitudeM: number;
  ttiSec: number;
  assignedUavs: number;
  screenX: number;
  screenY: number;
  groundX: number;
  groundY: number;
  distM: number;
  isSelected: boolean;
}

interface ProjectedDrone {
  id: string;
  role: string;
  state: string;
  mach: number;
  altitudeM: number;
  screenX: number;
  screenY: number;
  groundX: number;
  groundY: number;
  distM: number;
  isEngaging: boolean;
}

interface ProjectedBase {
  screenX: number;
  screenY: number;
  visible: boolean;
}

export const WorldTagsOverlay: React.FC<WorldTagsOverlayProps> = ({
  missilesRef,
  droneSwarmRef,
  sceneManagerRef,
  selectedMissileId,
  onSelectMissile,
  isVisible
}) => {
  const [missiles, setMissiles] = useState<ProjectedMissile[]>([]);
  const [drones, setDrones] = useState<ProjectedDrone[]>([]);
  const [baseCitadel, setBaseCitadel] = useState<ProjectedBase | null>(null);

  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!isVisible) return;

    let animId: number;

    const projectToScreen = (
      pos: THREE.Vector3,
      camera: THREE.PerspectiveCamera,
      w: number,
      h: number
    ): { x: number; y: number; visible: boolean; dist: number } => {
      const cameraDir = new THREE.Vector3();
      camera.getWorldDirection(cameraDir);
      const toPos = pos.clone().sub(camera.position);
      const dist = toPos.length();

      // Skip objects behind camera or extreme periphery
      if (cameraDir.dot(toPos.normalize()) < 0.08) {
        return { x: 0, y: 0, visible: false, dist };
      }

      const projected = pos.clone().project(camera);
      if (projected.z > 1.0) {
        return { x: 0, y: 0, visible: false, dist };
      }

      const x = (projected.x * 0.5 + 0.5) * w;
      const y = (-projected.y * 0.5 + 0.5) * h;
      const visible = x >= -120 && x <= w + 120 && y >= -120 && y <= h + 120;

      return { x, y, visible, dist };
    };

    const updateProjections = () => {
      const sceneMgr = sceneManagerRef.current;
      const camera = sceneMgr?.camera;
      const container = containerRef.current;

      if (!camera || !container) {
        animId = requestAnimationFrame(updateProjections);
        return;
      }

      const w = window.innerWidth;
      const h = window.innerHeight;

      // 1. Project Active Hostile Missiles
      const rawMissiles = missilesRef.current || [];
      const projMissiles: ProjectedMissile[] = [];

      for (const m of rawMissiles) {
        if (m.state === 'INTERCEPTED' || m.state === 'IMPACTED') continue;

        const airProj = projectToScreen(m.position, camera, w, h);
        if (!airProj.visible) continue;

        const groundPos = new THREE.Vector3(m.position.x, 0, m.position.z);
        const groundProj = projectToScreen(groundPos, camera, w, h);

        projMissiles.push({
          id: m.id,
          type: m.type,
          mach: m.mach,
          speedKmh: Math.round(m.speed * 3.6),
          altitudeM: Math.round(m.position.y),
          ttiSec: Math.max(0, m.estimatedTimeToImpact),
          assignedUavs: m.assignedDrones.length,
          screenX: airProj.x,
          screenY: airProj.y,
          groundX: groundProj.x,
          groundY: groundProj.y,
          distM: Math.round(airProj.dist),
          isSelected: m.id === selectedMissileId
        });
      }

      setMissiles(projMissiles);

      // 2. Project Friendly Drones (Priority to Intercepting/Engaging, then sample of Patrol)
      const rawDrones = droneSwarmRef.current?.drones || [];
      const projDrones: ProjectedDrone[] = [];

      for (const d of rawDrones) {
        const isEngaging =
          d.state === 'INTERCEPTING' || d.state === 'ENGAGING' || d.state === 'EVADING';

        // Render all engaging drones, and sample patrol drones to avoid clutter
        if (!isEngaging && projDrones.length >= 8) continue;

        const airProj = projectToScreen(d.position, camera, w, h);
        if (!airProj.visible) continue;

        const groundPos = new THREE.Vector3(d.position.x, 0, d.position.z);
        const groundProj = projectToScreen(groundPos, camera, w, h);

        projDrones.push({
          id: d.id,
          role: d.role || (isEngaging ? 'INTERCEPTOR' : 'PATROL'),
          state: d.state,
          mach: Number((d.velocity.length() / 340).toFixed(1)),
          altitudeM: Math.round(d.position.y),
          screenX: airProj.x,
          screenY: airProj.y,
          groundX: groundProj.x,
          groundY: groundProj.y,
          distM: Math.round(airProj.dist),
          isEngaging
        });
      }

      setDrones(projDrones);

      // 3. Project Base Citadel Center
      const baseProj = projectToScreen(new THREE.Vector3(0, 18, 0), camera, w, h);
      if (baseProj.visible) {
        setBaseCitadel({
          screenX: baseProj.x,
          screenY: baseProj.y,
          visible: true
        });
      } else {
        setBaseCitadel(null);
      }

      animId = requestAnimationFrame(updateProjections);
    };

    animId = requestAnimationFrame(updateProjections);
    return () => cancelAnimationFrame(animId);
  }, [isVisible, selectedMissileId, missilesRef, droneSwarmRef, sceneManagerRef]);

  if (!isVisible) return null;

  return (
    <div
      ref={containerRef}
      className="fixed inset-0 pointer-events-none z-15 overflow-hidden font-mono select-none"
    >
      {/* SVG Layer for Altitude Drop Sticks, Reticles, and Ground Footprints */}
      <svg className="absolute inset-0 w-full h-full pointer-events-none">
        <defs>
          <radialGradient id="hostileGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#ff2244" stopOpacity="0.4" />
            <stop offset="100%" stopColor="#ff2244" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="droneGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#00e5ff" stopOpacity="0.35" />
            <stop offset="100%" stopColor="#00e5ff" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* 1. Base Citadel Ground Marker */}
        {baseCitadel && (
          <g transform={`translate(${baseCitadel.screenX}, ${baseCitadel.screenY})`}>
            <circle r="18" fill="none" stroke="#00e5ff" strokeWidth="1" strokeDasharray="3,3" opacity="0.6" />
            <circle r="4" fill="#00e5ff" opacity="0.8" />
            <line x1="-24" y1="0" x2="24" y2="0" stroke="#00e5ff" strokeWidth="1" opacity="0.4" />
            <line x1="0" y1="-24" x2="0" y2="24" stroke="#00e5ff" strokeWidth="1" opacity="0.4" />
          </g>
        )}

        {/* 2. Drones Ground Altitude Drop Sticks & Glyphs */}
        {drones.map(d => {
          if (!d.isEngaging) {
            // Minimalist chevron for patrol drones
            return (
              <g key={`d-patrol-${d.id}`} transform={`translate(${d.screenX}, ${d.screenY})`}>
                <polygon points="0,-4 3,3 0,1 -3,3" fill="#00e5ff" opacity="0.6" />
              </g>
            );
          }

          return (
            <g key={`d-eng-${d.id}`}>
              {/* Cyan Altitude Drop Stick */}
              <line
                x1={d.groundX}
                y1={d.groundY}
                x2={d.screenX}
                y2={d.screenY}
                stroke="#00e5ff"
                strokeWidth="1"
                strokeDasharray="3,3"
                opacity="0.45"
              />
              {/* Ground Footprint Ring */}
              <ellipse
                cx={d.groundX}
                cy={d.groundY}
                rx="8"
                ry="4"
                fill="none"
                stroke="#00e5ff"
                strokeWidth="1"
                opacity="0.4"
              />
              {/* Interceptor Target Bracket */}
              <g transform={`translate(${d.screenX}, ${d.screenY})`}>
                <circle r="10" fill="url(#droneGlow)" />
                <polygon
                  points="0,-7 6,0 0,7 -6,0"
                  fill="none"
                  stroke="#00e5ff"
                  strokeWidth="1.2"
                  opacity="0.9"
                />
              </g>
            </g>
          );
        })}

        {/* 3. Hostile Missiles Altitude Sticks & Brackets */}
        {missiles.map(m => {
          const color = m.isSelected ? '#ffb700' : '#ff3344';
          return (
            <g key={`m-svg-${m.id}`}>
              {/* Crimson / Amber Altitude Drop Stick */}
              <line
                x1={m.groundX}
                y1={m.groundY}
                x2={m.screenX}
                y2={m.screenY}
                stroke={color}
                strokeWidth={m.isSelected ? '1.6' : '1.2'}
                strokeDasharray="4,3"
                opacity={m.isSelected ? '0.85' : '0.65'}
              />
              {/* Ground Footprint Ellipse */}
              <ellipse
                cx={m.groundX}
                cy={m.groundY}
                rx="14"
                ry="6"
                fill="none"
                stroke={color}
                strokeWidth="1.2"
                opacity="0.6"
              />
              <circle cx={m.groundX} cy={m.groundY} r="2" fill={color} opacity="0.8" />

              {/* Leader Line to Tactical Card */}
              <polyline
                points={`${m.screenX},${m.screenY} ${m.screenX + 24},${m.screenY - 14} ${m.screenX + 44},${m.screenY - 14}`}
                fill="none"
                stroke={color}
                strokeWidth="1"
                opacity="0.75"
              />

              {/* MIL-STD Tactical Diamond Target Bracket */}
              <g transform={`translate(${m.screenX}, ${m.screenY})`}>
                <circle r="16" fill="url(#hostileGlow)" />
                <rect
                  x="-9"
                  y="-9"
                  width="18"
                  height="18"
                  fill="none"
                  stroke={color}
                  strokeWidth="1.5"
                  transform="rotate(45)"
                />
                {/* Center Reticle Point */}
                <circle r="2" fill={color} />
                {/* Corner reticle ticks */}
                <line x1="-15" y1="0" x2="-11" y2="0" stroke={color} strokeWidth="1.2" />
                <line x1="11" y1="0" x2="15" y2="0" stroke={color} strokeWidth="1.2" />
                <line x1="0" y1="-15" x2="0" y2="-11" stroke={color} strokeWidth="1.2" />
                <line x1="0" y1="11" x2="0" y2="15" stroke={color} strokeWidth="1.2" />
              </g>
            </g>
          );
        })}
      </svg>

      {/* HTML Layer for Tactical Billboard Cards */}
      {/* Base Citadel Tag */}
      {baseCitadel && (
        <div
          className="absolute -translate-x-1/2 -translate-y-9 pointer-events-none"
          style={{ left: `${baseCitadel.screenX}px`, top: `${baseCitadel.screenY}px` }}
        >
          <div className="px-2 py-0.5 rounded bg-cyan-950/80 border border-cyan-400/50 backdrop-blur-sm text-[10px] text-cyan-300 font-bold tracking-wider whitespace-nowrap shadow-glow-cyan flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-pulse" />
            <span>BASE CITADEL // HQ</span>
          </div>
        </div>
      )}

      {/* Engaging Drones Tags */}
      {drones
        .filter(d => d.isEngaging)
        .map(d => (
          <div
            key={`d-card-${d.id}`}
            className="absolute -translate-y-8 translate-x-3 pointer-events-none"
            style={{ left: `${d.screenX}px`, top: `${d.screenY}px` }}
          >
            <div className="px-1.5 py-0.5 rounded bg-slate-950/85 border border-cyan-500/40 backdrop-blur-sm text-[9px] text-cyan-200 tracking-wider whitespace-nowrap flex items-center gap-1 shadow-lg">
              <span className="w-1.5 h-1.5 rounded-full bg-cyan-400" />
              <span className="font-bold text-cyan-300">UAV-{d.id.slice(-2)}</span>
              <span className="text-slate-400">|</span>
              <span className="text-cyan-400 font-medium">{d.state}</span>
            </div>
          </div>
        ))}

      {/* Hostile Missiles Tactical Cards */}
      {missiles.map(m => {
        const isSelected = m.isSelected;
        return (
          <div
            key={`m-card-${m.id}`}
            onClick={() => onSelectMissile(m.id)}
            className="absolute pointer-events-auto cursor-pointer transition-transform hover:scale-105"
            style={{
              left: `${m.screenX + 44}px`,
              top: `${m.screenY - 24}px`
            }}
          >
            <div
              className={`px-2.5 py-1.5 rounded-lg border backdrop-blur-md shadow-2xl transition-all ${
                isSelected
                  ? 'bg-amber-950/90 border-amber-400 text-amber-200 shadow-glow-red'
                  : 'bg-slate-950/85 border-red-500/60 hover:border-red-400 text-red-200'
              }`}
            >
              {/* Header Row: Threat ID & Type */}
              <div className="flex items-center justify-between gap-3 border-b border-red-500/20 pb-1 mb-1">
                <div className="flex items-center gap-1.5">
                  <span
                    className={`w-2 h-2 rounded-full ${
                      isSelected ? 'bg-amber-400 animate-ping' : 'bg-red-500 animate-pulse'
                    }`}
                  />
                  <span className="font-orbitron font-black text-[11px] text-red-400 tracking-wider">
                    {m.id.toUpperCase()}
                  </span>
                  <span className="px-1 py-0.2 rounded bg-red-950/70 border border-red-500/40 text-[9px] text-red-300 font-bold">
                    {m.type}
                  </span>
                </div>
                <span className="text-[9px] font-bold text-red-400">
                  TTI {m.ttiSec.toFixed(1)}s
                </span>
              </div>

              {/* Tactical Metrics Grid */}
              <div className="grid grid-cols-2 gap-x-3 gap-y-0.5 text-[9px] text-slate-300">
                <div>
                  <span className="text-slate-400">SPD: </span>
                  <span className="font-bold text-red-300">M{m.mach.toFixed(1)}</span>
                  <span className="text-[8px] text-slate-400"> ({m.speedKmh} km/h)</span>
                </div>
                <div>
                  <span className="text-slate-400">ALT: </span>
                  <span className="font-bold text-slate-100">{m.altitudeM}m</span>
                </div>
                <div>
                  <span className="text-slate-400">RNG: </span>
                  <span className="font-bold text-slate-100">{m.distM}m</span>
                </div>
                <div>
                  <span className="text-slate-400">LOCK: </span>
                  <span
                    className={`font-bold ${
                      m.assignedUavs > 0 ? 'text-emerald-400' : 'text-red-400'
                    }`}
                  >
                    {m.assignedUavs > 0 ? `${m.assignedUavs} UAV` : 'UNENGAGED'}
                  </span>
                </div>
              </div>

              {isSelected && (
                <div className="mt-1 pt-1 border-t border-amber-500/30 text-[8px] font-bold text-amber-300 tracking-widest text-center animate-pulse">
                  ● PRIORITY ENGAGEMENT LOCK
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
};
