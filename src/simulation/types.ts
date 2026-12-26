import * as THREE from 'three';

export type DroneState = 
  | 'PATROL' 
  | 'FORMING' 
  | 'INTERCEPTING' 
  | 'ENGAGING' 
  | 'EVADING'
  | 'RETURNING' 
  | 'DESTROYED';

export type DroneRole = 'LEAD_RAM' | 'PRIMARY_STRIKE' | 'WINGMAN' | 'STANDOFF_DEW' | 'RESERVE';

export interface DroneData {
  id: string;
  position: THREE.Vector3;
  velocity: THREE.Vector3;
  acceleration: THREE.Vector3;
  targetMissileId: string | null;
  state: DroneState;
  maxSpeed: number;
  maxForce: number;
  battery: number;
  kills: number;
  formationOffset: THREE.Vector3;
  laserCooldown: number;
  role?: DroneRole;
  breakawayTimer?: number;
  breakawayVector?: THREE.Vector3;
  payloadReady?: boolean;
  engagementDistance?: number;
}

export type MissileType = 'CRUISE' | 'BALLISTIC' | 'HYPERSONIC' | 'EVASIVE' | 'MIRV';
export type MissileState = 'BOOST' | 'IN_FLIGHT' | 'TERMINAL' | 'INTERCEPTED' | 'IMPACTED';

export interface MissileData {
  id: string;
  type: MissileType;
  state: MissileState;
  position: THREE.Vector3;
  velocity: THREE.Vector3;
  acceleration?: THREE.Vector3;
  startPosition: THREE.Vector3;
  targetPosition: THREE.Vector3;
  speed: number;
  mach: number;
  maxSpeed: number;
  turnRate: number;
  health: number;
  maxHealth: number;
  evasiveTimer: number;
  evasiveFrequency: number;
  launchTime: number;
  estimatedTimeToImpact: number;
  assignedDrones: string[];
  trajectoryHistory: THREE.Vector3[];
  hasSplit?: boolean;
  currentG?: number;
}

export type DefenseMode = 'KINETIC_RAM' | 'PROXIMITY_BLAST' | 'DIRECTED_LASER';

export type CameraMode = 
  | 'ORBIT' 
  | 'DRONE_FPV' 
  | 'MISSILE_SEEKER' 
  | 'BASE_DEFENSE' 
  | 'CINEMATIC_DIRECTOR';

export type ScenarioPreset = 
  | 'HYPERSONIC_PENETRATOR' 
  | 'CRUISE_SALVO' 
  | 'BALLISTIC_BARRAGE' 
  | 'MIRV_SPLIT' 
  | 'SATURATION_STORM';

export interface ExplosionData {
  id: string;
  position: THREE.Vector3;
  maxRadius: number;
  currentRadius: number;
  age: number;
  maxAge: number;
  color: string;
  intensity: number;
}

export interface LaserBeamData {
  id: string;
  start: THREE.Vector3;
  end: THREE.Vector3;
  age: number;
  maxAge: number;
  color: string;
}

export interface SimulationStats {
  totalMissiles: number;
  interceptedMissiles: number;
  missilesPenetrated: number;
  baseHealth: number;
  activeDrones: number;
  dronesDestroyed: number;
  efficiency: number;
  averageTTI: number;
  retentionRate?: number;
  exchangeRatio?: number;
  standoffDistance?: number;
  successfulEvasions?: number;
}

export interface SimulationConfig {
  swarmSize: number;
  droneMaxSpeed: number;
  droneAgility: number;
  defenseMode: DefenseMode;
  missileSpeedFactor: number;
  timeScale: number;
  soundEnabled: boolean;
  cameraMode: CameraMode;
  showRadarRings: boolean;
  showTrajectories: boolean;
  cinematicSlowMo: boolean;
}
