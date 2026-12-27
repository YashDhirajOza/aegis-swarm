import React, { useEffect, useRef, useState, useCallback } from 'react';
import * as THREE from 'three';
import { Eye } from 'lucide-react';
import { SceneManager } from './render/SceneManager';
import { DroneSwarm } from './simulation/DroneSwarm';
import { Missile } from './simulation/Missile';
import { AudioEngine } from './simulation/AudioEngine';
import { FlightRecorder } from './simulation/FlightRecorder';
import { LeftDock } from './components/LeftDock';
import { ControlPanel, ControlPanelTab } from './components/ControlPanel';
import { TelemetryOverlay } from './components/TelemetryOverlay';
import { OpticalSeekerOverlay } from './components/OpticalSeekerOverlay';
import { DVRControls } from './components/DVRControls';
import { MissionDebriefModal } from './components/MissionDebriefModal';
import { WorldTagsOverlay } from './components/WorldTagsOverlay';
import { 
  SimulationConfig, 
  SimulationStats, 
  ScenarioPreset, 
  MissileType,
  CameraMode 
} from './simulation/types';

export const App: React.FC = () => {
  const containerRef = useRef<HTMLDivElement | null>(null);

  // Core Simulation & Render references (kept in refs for 60fps render loop)
  const sceneManagerRef = useRef<SceneManager | null>(null);
  const droneSwarmRef = useRef<DroneSwarm | null>(null);
  const missilesRef = useRef<Missile[]>([]);
  const audioEngineRef = useRef<AudioEngine | null>(null);
  const flightRecorderRef = useRef<FlightRecorder>(new FlightRecorder());

  // Interactive UI State
  const [config, setConfig] = useState<SimulationConfig>({
    swarmSize: 35,
    droneMaxSpeed: 230,
    droneAgility: 18,
    defenseMode: 'KINETIC_RAM',
    missileSpeedFactor: 1.0,
    timeScale: 1.0,
    soundEnabled: true,
    cameraMode: 'ORBIT',
    showRadarRings: true,
    showTrajectories: true,
    cinematicSlowMo: true
  });

  const [stats, setStats] = useState<SimulationStats>({
    totalMissiles: 0,
    interceptedMissiles: 0,
    missilesPenetrated: 0,
    baseHealth: 100,
    activeDrones: 35,
    dronesDestroyed: 0,
    efficiency: 100,
    averageTTI: 0,
    retentionRate: 100,
    exchangeRatio: 100,
    standoffDistance: 550,
    successfulEvasions: 0
  });

  const [isPaused, setIsPaused] = useState(false);
  const [selectedMissileId, setSelectedMissileId] = useState<string | null>(null);
  const [recentIntercept, setRecentIntercept] = useState<{ missileId: string; type: string; timestamp: number } | null>(null);

  // Tactical HUD immersion & Dock Collapse states
  const [isHudVisible, setIsHudVisible] = useState(true);
  // Phones and small tablets open with both docks shut, so the 3D view is not buried under the HUD.
  const isNarrowScreen = typeof window !== 'undefined' && window.matchMedia('(max-width: 1024px)').matches;
  const [isLeftDockCollapsed, setIsLeftDockCollapsed] = useState(isNarrowScreen);
  const [isRightDockCollapsed, setIsRightDockCollapsed] = useState(isNarrowScreen);
  const [rightDockTab, setRightDockTab] = useState<ControlPanelTab>('MISSIONS');

  // AAA Visual Features States
  const [isTacticalTagsActive, setIsTacticalTagsActive] = useState(true);
  const [isFlirActive, setIsFlirActive] = useState(false);
  const [isSeekerPiPActive, setIsSeekerPiPActive] = useState(true);
  const [seekerTelemetry, setSeekerTelemetry] = useState<{ range: number; closingVelocity: number; lockState: 'LOCKED' | 'SEARCHING' }>({
    range: 0,
    closingVelocity: 0,
    lockState: 'SEARCHING'
  });
  const [seekerTargetName, setSeekerTargetName] = useState<string>('');

  // DVR Scrubbing & Debrief States
  const [isScrubbing, setIsScrubbing] = useState(false);
  const [scrubProgress, setScrubProgress] = useState(1.0);
  const [bufferDuration, setBufferDuration] = useState(0);
  const [isDebriefOpen, setIsDebriefOpen] = useState(false);

  // UI state for reactive radar & threat lists
  const [uiMissiles, setUiMissiles] = useState<Missile[]>([]);
  const [uiDrones, setUiDrones] = useState<any[]>([]);

  // Initialize Scene, Swarm & Audio on mount
  useEffect(() => {
    if (!containerRef.current) return;

    // 1. Audio Engine
    const audio = new AudioEngine();
    audioEngineRef.current = audio;

    // 2. Three.js Scene Manager with Post-Processing Bloom & Holographic Visuals
    const sceneMgr = new SceneManager(containerRef.current);
    sceneManagerRef.current = sceneMgr;

    // 3. Autonomous Drone Swarm
    const swarm = new DroneSwarm(config.swarmSize, config.defenseMode);
    droneSwarmRef.current = swarm;

    // Start with an initial demonstration scenario after 1.2s
    const startTimer = setTimeout(() => {
      launchScenario('CRUISE_SALVO');
    }, 1200);

    // 4. Main 60-120fps Animation Loop
    let animId: number;
    let lastTime = performance.now();

    const loop = (currentTime: number) => {
      const currentTimeSec = currentTime * 0.001;
      const rawDelta = Math.min((currentTime - lastTime) / 1000, 0.08);
      lastTime = currentTime;

      const effectiveDelta = (isPaused || isScrubbing) ? 0 : rawDelta * config.timeScale;

      if (droneSwarmRef.current && sceneManagerRef.current) {
        droneSwarmRef.current.droneMaxSpeed = config.droneMaxSpeed;
        droneSwarmRef.current.droneAgility = config.droneAgility;

        if (!isScrubbing) {
          // A. Update Missiles & handle splits (MIRV)
          const currentMissiles = missilesRef.current;
          const newSplits: Missile[] = [];

          for (let i = currentMissiles.length - 1; i >= 0; i--) {
            const m = currentMissiles[i];
            const updateResult = m.update(effectiveDelta, currentTime);

            if (updateResult.splitMissiles) {
              newSplits.push(...updateResult.splitMissiles);
              audio.playMissileLaunch();
            }

            // Check if missile impacted the base
            if (m.state === 'IMPACTED') {
              sceneMgr.particleSystem.createExplosion(m.position, 2.4, 'ORANGE');
              audio.playExplosion(1.5);
              sceneMgr.cameraController.addTrauma(0.65); // High trauma on base hit
              sceneMgr.holographicVisuals.triggerDomeRipple(m.position);
              sceneMgr.eotsShader.triggerFlashDip(1.0); // Sensor AGC flash-dip
              sceneMgr.debrisSystem.spawnAirframeBreakup(m.position, m.velocity, m.type === 'HYPERSONIC');

              setStats(prev => ({
                ...prev,
                missilesPenetrated: prev.missilesPenetrated + 1,
                baseHealth: Math.max(0, prev.baseHealth - 25)
              }));
              currentMissiles.splice(i, 1);
            }
          }

          if (newSplits.length > 0) {
            currentMissiles.push(...newSplits);
            setStats(prev => ({ ...prev, totalMissiles: prev.totalMissiles + newSplits.length }));
          }

          // B. Update Swarm & Interceptions
          const { interceptEvents, laserEvents } = droneSwarmRef.current.update(
            effectiveDelta,
            currentMissiles,
            config.defenseMode
          );

          // Handle Interception Events (Kinetic, Proximity, Laser)
          interceptEvents.forEach(ev => {
            const isKinetic = ev.type === 'KINETIC';
            const expScale = isKinetic ? 1.9 : 1.5;
            const colorTheme = ev.type === 'LASER' ? 'CYAN' : 'ORANGE';

            sceneMgr.particleSystem.createExplosion(ev.position, expScale, colorTheme);
            audio.playExplosion(isKinetic ? 1.2 : 0.9);

            // Dynamic Camera Trauma Shake
            sceneMgr.cameraController.addTrauma(isKinetic ? 0.45 : 0.35);

            // Geodesic Defense Bubble Ripple
            sceneMgr.holographicVisuals.triggerDomeRipple(ev.position);

            // Sensor AGC Flash-Dip on detonation
            sceneMgr.eotsShader.triggerFlashDip(isKinetic ? 0.85 : 0.6);

            // Spawn realistic multi-body airframe breakup
            const mObj = currentMissiles.find(m => m.id === ev.missileId);
            if (mObj) {
              sceneMgr.debrisSystem.spawnAirframeBreakup(ev.position, mObj.velocity, mObj.type === 'HYPERSONIC');
            }

            const retentionTag = ev.droneSurvived 
              ? `${ev.type} KILL // UAV RETAINED` 
              : `${ev.type} IMPACT // UAV SACRIFICED`;

            setRecentIntercept({
              missileId: ev.missileId,
              type: retentionTag,
              timestamp: performance.now()
            });

            // Log for Mission Debriefing
            flightRecorderRef.current.logIntercept({
              missileId: ev.missileId,
              missileType: mObj ? mObj.type : 'CRUISE',
              position: ev.position.clone(),
              standoffDistance: ev.position.distanceTo(new THREE.Vector3(0, 15, 0)),
              timestamp: currentTimeSec,
              killType: ev.type
            });

            setStats(prev => ({
              ...prev,
              interceptedMissiles: prev.interceptedMissiles + 1,
              dronesDestroyed: prev.dronesDestroyed + (ev.droneSurvived ? 0 : 1)
            }));
          });

          if (laserEvents.length > 0 && Math.random() < 0.25) {
            audio.playLaserBeam();
          }

          // Clean up finished missiles
          missilesRef.current = currentMissiles.filter(m => m.state !== 'INTERCEPTED' && m.state !== 'IMPACTED');

          // Record World Frame into DVR Flight Recorder
          flightRecorderRef.current.recordFrame(
            currentTimeSec,
            droneSwarmRef.current.drones,
            missilesRef.current,
            stats.baseHealth
          );

          // Update 3D Scene & Post-processing
          sceneMgr.update(
            effectiveDelta,
            droneSwarmRef.current.drones,
            missilesRef.current,
            config,
            laserEvents,
            currentTimeSec
          );
        } else {
          // DVR Scrubbing Mode: Render historical interpolated snapshot!
          const snapshot = flightRecorderRef.current.getSnapshotAtProgress(scrubProgress);
          if (snapshot) {
            // Apply snapshot positions for rendering
            snapshot.drones.forEach(sd => {
              const liveDrone = droneSwarmRef.current?.drones.find(d => d.id === sd.id);
              if (liveDrone) {
                liveDrone.position.copy(sd.position);
                liveDrone.velocity.copy(sd.velocity);
              }
            });

            // Render scene without advancing physics
            sceneMgr.update(
              0,
              droneSwarmRef.current.drones,
              missilesRef.current,
              config,
              [],
              snapshot.timestamp
            );
          }
        }
      }

      animId = requestAnimationFrame(loop);
    };

    animId = requestAnimationFrame(loop);

    // Sync UI telemetry state at 15fps
    const uiInterval = setInterval(() => {
      if (missilesRef.current) {
        setUiMissiles([...missilesRef.current]);
      }
      if (droneSwarmRef.current) {
        const metrics = droneSwarmRef.current.getSurvivalMetrics();
        setUiDrones([...droneSwarmRef.current.drones]);
        setStats(prev => ({
          ...prev,
          activeDrones: droneSwarmRef.current?.drones.length || 0,
          dronesDestroyed: droneSwarmRef.current?.dronesLost ?? prev.dronesDestroyed,
          retentionRate: metrics.retentionRate,
          exchangeRatio: metrics.exchangeRatio,
          standoffDistance: metrics.standoffDistance,
          successfulEvasions: metrics.successfulEvasions,
          efficiency: Math.min(100, Math.round(metrics.retentionRate * 0.4 + ((prev.interceptedMissiles + 1) / Math.max(1, prev.totalMissiles + 1)) * 60))
        }));
      }
      if (sceneManagerRef.current) {
        setSeekerTelemetry({ ...sceneManagerRef.current.cameraController.seekerTelemetry });
        setSeekerTargetName(sceneManagerRef.current.cameraController.seekerTargetMissile?.id || '');
      }
      setBufferDuration(flightRecorderRef.current.getBufferDurationSeconds());
    }, 66);

    return () => {
      clearTimeout(startTimer);
      cancelAnimationFrame(animId);
      clearInterval(uiInterval);
      sceneMgr.dispose();
    };
  }, [isScrubbing, scrubProgress]);

  // Handle FLIR & PiP Toggles
  const handleToggleFlir = () => {
    if (sceneManagerRef.current) {
      const active = sceneManagerRef.current.flirPass.toggle();
      setIsFlirActive(active);
    }
  };

  const handleToggleSeekerPiP = () => {
    if (sceneManagerRef.current) {
      sceneManagerRef.current.showSeekerPiP = !sceneManagerRef.current.showSeekerPiP;
      setIsSeekerPiPActive(sceneManagerRef.current.showSeekerPiP);
    }
  };

  // Handle DVR Scrubbing
  const handleScrubChange = (progress: number) => {
    setIsScrubbing(progress < 0.98);
    setScrubProgress(progress);
  };

  const handleJumpLive = () => {
    setIsScrubbing(false);
    setScrubProgress(1.0);
  };

  const handleJumpRelative = (seconds: number) => {
    const dur = flightRecorderRef.current.getBufferDurationSeconds();
    if (dur <= 0) return;
    const progressDelta = seconds / dur;
    const newProgress = Math.max(0, Math.min(1, scrubProgress + progressDelta));
    handleScrubChange(newProgress);
  };

  // Update config changes to SceneManager & DroneSwarm
  const handleConfigChange = (newCfg: Partial<SimulationConfig>) => {
    setConfig(prev => {
      const updated = { ...prev, ...newCfg };
      if (newCfg.cameraMode && sceneManagerRef.current) {
        sceneManagerRef.current.cameraController.setMode(newCfg.cameraMode);
      }
      if (newCfg.swarmSize && droneSwarmRef.current) {
        droneSwarmRef.current.setSwarmCount(newCfg.swarmSize);
      }
      if (newCfg.defenseMode && droneSwarmRef.current) {
        droneSwarmRef.current.defenseMode = newCfg.defenseMode;
      }
      if (typeof newCfg.soundEnabled === 'boolean' && audioEngineRef.current) {
        audioEngineRef.current.setEnabled(newCfg.soundEnabled);
      }
      return updated;
    });
  };

  // Launch Scenarios
  const launchScenario = useCallback((preset: ScenarioPreset) => {
    const audio = audioEngineRef.current;
    if (audio) {
      audio.playWarningAlarm();
      audio.playMissileLaunch();
    }

    const newMissiles: Missile[] = [];
    const speedFac = config.missileSpeedFactor;

    switch (preset) {
      case 'HYPERSONIC_PENETRATOR': {
        const angle = Math.random() * Math.PI * 2;
        const pos = new THREE.Vector3(Math.cos(angle) * 1400, 320, Math.sin(angle) * 1400);
        newMissiles.push(new Missile(`HYPER-${Math.random().toString(36).substring(2, 6).toUpperCase()}`, 'HYPERSONIC', pos, new THREE.Vector3(0, 15, 0), speedFac));
        break;
      }
      case 'CRUISE_SALVO': {
        const baseAngle = Math.random() * Math.PI * 2;
        for (let i = -1; i <= 1; i++) {
          const ang = baseAngle + i * 0.25;
          const dist = 1250 + Math.abs(i) * 100;
          const pos = new THREE.Vector3(Math.cos(ang) * dist, 70 + Math.random() * 20, Math.sin(ang) * dist);
          newMissiles.push(new Missile(`CRUISE-${i + 2}`, 'CRUISE', pos, new THREE.Vector3(0, 15, 0), speedFac));
        }
        break;
      }
      case 'BALLISTIC_BARRAGE': {
        for (let i = 0; i < 3; i++) {
          const ang = (i * Math.PI * 2) / 3 + 0.3;
          const pos = new THREE.Vector3(Math.cos(ang) * 1350, 480, Math.sin(ang) * 1350);
          newMissiles.push(new Missile(`BALLISTIC-B${i + 1}`, 'BALLISTIC', pos, new THREE.Vector3(0, 15, 0), speedFac));
        }
        break;
      }
      case 'MIRV_SPLIT': {
        const angle = 0.8;
        const pos = new THREE.Vector3(Math.cos(angle) * 1450, 520, Math.sin(angle) * 1450);
        newMissiles.push(new Missile('MIRV-PRIME', 'MIRV', pos, new THREE.Vector3(0, 15, 0), speedFac));
        break;
      }
      case 'SATURATION_STORM': {
        const count = 7;
        for (let i = 0; i < count; i++) {
          const ang = (i * Math.PI * 2) / count + (Math.random() - 0.5) * 0.2;
          const types: MissileType[] = ['HYPERSONIC', 'CRUISE', 'BALLISTIC', 'EVASIVE'];
          const chosenType = types[i % types.length];
          const alt = chosenType === 'CRUISE' ? 65 : chosenType === 'HYPERSONIC' ? 300 : 450;
          const pos = new THREE.Vector3(Math.cos(ang) * 1500, alt, Math.sin(ang) * 1500);
          newMissiles.push(new Missile(`STORM-${i + 1}`, chosenType, pos, new THREE.Vector3(0, 15, 0), speedFac));
        }
        break;
      }
    }

    missilesRef.current.push(...newMissiles);
    setStats(prev => ({
      ...prev,
      totalMissiles: prev.totalMissiles + newMissiles.length
    }));
  }, [config.missileSpeedFactor]);

  const launchSingleMissile = (type: MissileType) => {
    if (audioEngineRef.current) {
      audioEngineRef.current.playMissileLaunch();
    }
    const angle = Math.random() * Math.PI * 2;
    const alt = type === 'CRUISE' ? 70 : type === 'HYPERSONIC' ? 320 : 450;
    const pos = new THREE.Vector3(Math.cos(angle) * 1350, alt, Math.sin(angle) * 1350);
    const m = new Missile(`${type.slice(0, 3)}-${Math.random().toString(36).substring(2, 6).toUpperCase()}`, type, pos, new THREE.Vector3(0, 15, 0), config.missileSpeedFactor);
    
    missilesRef.current.push(m);
    setStats(prev => ({ ...prev, totalMissiles: prev.totalMissiles + 1 }));
  };

  const clearAirspace = () => {
    missilesRef.current = [];
    setSelectedMissileId(null);
  };

  const handleSelectMissile = (id: string) => {
    setSelectedMissileId(id);
    if (sceneManagerRef.current) {
      sceneManagerRef.current.cameraController.trackedMissileId = id;
    }
  };

  // Keyboard Shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        e.preventDefault();
        setIsPaused(p => !p);
      } else if (e.key === 'c' || e.key === 'C') {
        const modes: CameraMode[] = ['ORBIT', 'CINEMATIC_DIRECTOR', 'DRONE_FPV', 'MISSILE_SEEKER', 'BASE_DEFENSE'];
        const nextIdx = (modes.indexOf(config.cameraMode) + 1) % modes.length;
        handleConfigChange({ cameraMode: modes[nextIdx] });
      } else if (e.key === 'h' || e.key === 'H') {
        setIsHudVisible(p => !p);
      } else if (e.key === 'g' || e.key === 'G') {
        setIsTacticalTagsActive(p => !p);
      } else if (e.key === 't' || e.key === 'T') {
        handleToggleFlir();
      } else if (e.key === 'p' || e.key === 'P') {
        handleToggleSeekerPiP();
      } else if (e.key === 'd' || e.key === 'D') {
        setIsDebriefOpen(p => !p);
      } else if (e.key === 'e' || e.key === 'E') {
        sceneManagerRef.current?.terrainManager.toggleTheme();
      } else if (e.key === 'n' || e.key === 'N') {
        if (sceneManagerRef.current) {
          sceneManagerRef.current.meshDatalink.setEnabled(!sceneManagerRef.current.meshDatalink.isEnabled);
        }
      } else if (e.key === 'l' || e.key === 'L') {
        launchSingleMissile('HYPERSONIC');
      } else if (e.key === 'm' || e.key === 'M') {
        handleConfigChange({ soundEnabled: !config.soundEnabled });
      } else if (e.key === '1') {
        launchScenario('HYPERSONIC_PENETRATOR');
      } else if (e.key === '2') {
        launchScenario('CRUISE_SALVO');
      } else if (e.key === '3') {
        launchScenario('BALLISTIC_BARRAGE');
      } else if (e.key === '4') {
        launchScenario('SATURATION_STORM');
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [config.cameraMode, config.soundEnabled, launchScenario, isFlirActive, isSeekerPiPActive]);

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-black font-mono select-none">
      {/* CRT Scanline & Tactical Monitor Overlay */}
      <div 
        className={`absolute inset-0 crt-overlay z-10 pointer-events-none transition-opacity duration-500 ${
          isHudVisible && !isFlirActive ? 'opacity-100' : 'opacity-10'
        }`} 
      />

      {/* 3D WebGL Canvas Container */}
      <div ref={containerRef} className="absolute inset-0 w-full h-full cursor-grab active:cursor-grabbing" />

      {/* Top Telemetry & Status Ribbon */}
      <TelemetryOverlay
        stats={stats}
        config={config}
        onToggleSound={() => handleConfigChange({ soundEnabled: !config.soundEnabled })}
        recentIntercept={recentIntercept}
        isHudVisible={isHudVisible}
        onToggleHud={() => setIsHudVisible(p => !p)}
        isFlirActive={isFlirActive}
        onToggleFlir={handleToggleFlir}
        isSeekerPiPActive={isSeekerPiPActive}
        onToggleSeekerPiP={handleToggleSeekerPiP}
        isTacticalTagsActive={isTacticalTagsActive}
        onToggleTacticalTags={() => setIsTacticalTagsActive(p => !p)}
      />

      {/* 3D-to-2D World Tactical Track Tags Overlay (Anduril Lattice / Aegis COP Style) */}
      <WorldTagsOverlay
        missilesRef={missilesRef}
        droneSwarmRef={droneSwarmRef}
        sceneManagerRef={sceneManagerRef}
        selectedMissileId={selectedMissileId}
        onSelectMissile={handleSelectMissile}
        isVisible={isHudVisible && isTacticalTagsActive}
      />

      {/* Left Dock: AESA Radar Scope + Threat Matrix with collapse/expand */}
      <div 
        className={`fixed top-14 left-4 z-20 pointer-events-auto transition-all duration-300 max-w-[calc(100vw-2rem)] max-h-[calc(100vh-7rem)] overflow-y-auto overflow-x-hidden ${
          isHudVisible ? 'translate-x-0 opacity-100' : '-translate-x-full opacity-0 pointer-events-none'
        }`}
      >
        <LeftDock
          drones={uiDrones}
          missiles={uiMissiles}
          onSelectMissile={handleSelectMissile}
          selectedMissileId={selectedMissileId}
          isCollapsed={isLeftDockCollapsed}
          onToggleCollapse={() => setIsLeftDockCollapsed(prev => !prev)}
        />
      </div>

      {/* Right Dock: Compact Tabbed Floating Glass Dock ([MISSIONS], [SWARM C2], [CAMERAS]) */}
      <div 
        className={`fixed top-14 right-4 z-20 pointer-events-auto transition-all duration-300 max-w-[calc(100vw-2rem)] max-h-[calc(100vh-7rem)] overflow-y-auto overflow-x-hidden ${
          isHudVisible ? 'translate-x-0 opacity-100' : 'translate-x-full opacity-0 pointer-events-none'
        }`}
      >
        <ControlPanel
          config={config}
          onChangeConfig={handleConfigChange}
          onLaunchScenario={launchScenario}
          onLaunchSingleMissile={launchSingleMissile}
          onClearAirspace={clearAirspace}
          isPaused={isPaused}
          onTogglePause={() => setIsPaused(!isPaused)}
          isCollapsed={isRightDockCollapsed}
          onToggleCollapse={() => setIsRightDockCollapsed(prev => !prev)}
          activeTab={rightDockTab}
          onTabChange={setRightDockTab}
        />
      </div>

      {/* Optical Seeker Nose Camera (PiP Inset Overlay) */}
      {isHudVisible && isSeekerPiPActive && (
        <OpticalSeekerOverlay
          isVisible={isSeekerPiPActive}
          onToggleVisible={handleToggleSeekerPiP}
          telemetry={seekerTelemetry}
          targetName={seekerTargetName}
        />
      )}

      {/* DVR Flight Recorder Timeline Scrubber */}
      {isHudVisible && (
        <DVRControls
          isScrubbing={isScrubbing}
          scrubProgress={scrubProgress}
          bufferDuration={bufferDuration}
          onScrubChange={handleScrubChange}
          onJumpLive={handleJumpLive}
          onJumpRelative={handleJumpRelative}
          onOpenDebrief={() => setIsDebriefOpen(true)}
          isPaused={isPaused}
          onTogglePause={() => setIsPaused(!isPaused)}
        />
      )}

      {/* Mission Debriefing Modal */}
      <MissionDebriefModal
        isOpen={isDebriefOpen}
        onClose={() => setIsDebriefOpen(false)}
        stats={flightRecorderRef.current.getDebriefStats()}
      />

      {/* Cinematic Mode Immersion Banner (shown when HUD is toggled off) */}
      {!isHudVisible && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-30 pointer-events-auto animate-fade-in">
          <button
            onClick={() => setIsHudVisible(true)}
            className="group px-4 py-2 rounded-full bg-slate-950/75 border border-cyan-500/40 hover:border-cyan-400 text-cyan-300 text-xs font-mono backdrop-blur-xl hover:bg-slate-900/90 hover:shadow-glow-cyan transition-all flex items-center gap-2.5 shadow-2xl"
            title="Exit Cinematic Mode and Restore Tactical HUD [H]"
          >
            <Eye className="w-4 h-4 text-cyan-400 group-hover:scale-110 transition-transform" />
            <span className="tracking-wider">CINEMATIC IMMERSION ACTIVE</span>
            <span className="px-1.5 py-0.5 rounded bg-cyan-950 border border-cyan-500/60 text-[10px] text-cyan-200 font-bold">
              PRESS [H]
            </span>
          </button>
        </div>
      )}
    </div>
  );
};
