import * as THREE from 'three';
import { DroneData, MissileType, MissileState, SimulationStats } from './types';
import { Missile } from './Missile';

export interface RecordedDrone {
  id: string;
  position: THREE.Vector3;
  velocity: THREE.Vector3;
  state: string;
  kills: number;
}

export interface RecordedMissile {
  id: string;
  type: MissileType;
  state: MissileState;
  position: THREE.Vector3;
  velocity: THREE.Vector3;
  health: number;
  mach: number;
}

export interface WorldSnapshot {
  timestamp: number;
  drones: RecordedDrone[];
  missiles: RecordedMissile[];
  baseHealth: number;
}

export interface InterceptRecord {
  missileId: string;
  missileType: MissileType;
  position: THREE.Vector3;
  standoffDistance: number;
  timestamp: number;
  killType: string;
}

export class FlightRecorder {
  maxSnapshots: number = 350; // ~17.5 seconds at 50ms intervals
  snapshots: WorldSnapshot[] = [];
  interceptLog: InterceptRecord[] = [];

  private lastRecordTime: number = 0;
  private recordInterval: number = 0.05; // 50ms

  // DVR Scrubbing State
  isScrubbing: boolean = false;
  scrubProgress: number = 1.0; // 0.0 (oldest) to 1.0 (live)

  recordFrame(
    simTime: number,
    drones: DroneData[],
    missiles: Missile[],
    baseHealth: number
  ) {
    if (this.isScrubbing) return; // Don't overwrite during replay/scrubbing

    if (simTime - this.lastRecordTime < this.recordInterval) {
      return;
    }
    this.lastRecordTime = simTime;

    const snapshot: WorldSnapshot = {
      timestamp: simTime,
      baseHealth,
      drones: drones.map(d => ({
        id: d.id,
        position: d.position.clone(),
        velocity: d.velocity.clone(),
        state: d.state,
        kills: d.kills
      })),
      missiles: missiles.map(m => ({
        id: m.id,
        type: m.type,
        state: m.state,
        position: m.position.clone(),
        velocity: m.velocity.clone(),
        health: m.health,
        mach: m.mach
      }))
    };

    this.snapshots.push(snapshot);
    if (this.snapshots.length > this.maxSnapshots) {
      this.snapshots.shift();
    }
  }

  logIntercept(record: InterceptRecord) {
    this.interceptLog.push(record);
    if (this.interceptLog.length > 50) {
      this.interceptLog.shift();
    }
  }

  getSnapshotAtProgress(progress: number): WorldSnapshot | null {
    if (this.snapshots.length === 0) return null;

    const clampedProgress = Math.max(0, Math.min(1, progress));
    const exactIndex = clampedProgress * (this.snapshots.length - 1);
    const lowIndex = Math.floor(exactIndex);
    const highIndex = Math.min(this.snapshots.length - 1, lowIndex + 1);
    const t = exactIndex - lowIndex;

    const s1 = this.snapshots[lowIndex];
    const s2 = this.snapshots[highIndex];

    if (!s2 || lowIndex === highIndex) {
      return s1;
    }

    // Interpolate drone and missile positions for silky smooth time-scrubbing
    const interpDrones: RecordedDrone[] = s1.drones.map(d1 => {
      const d2 = s2.drones.find(d => d.id === d1.id);
      if (!d2) return d1;
      return {
        ...d1,
        position: d1.position.clone().lerp(d2.position, t),
        velocity: d1.velocity.clone().lerp(d2.velocity, t)
      };
    });

    const interpMissiles: RecordedMissile[] = s1.missiles.map(m1 => {
      const m2 = s2.missiles.find(m => m.id === m1.id);
      if (!m2) return m1;
      return {
        ...m1,
        position: m1.position.clone().lerp(m2.position, t),
        velocity: m1.velocity.clone().lerp(m2.velocity, t)
      };
    });

    return {
      timestamp: s1.timestamp + (s2.timestamp - s1.timestamp) * t,
      baseHealth: s1.baseHealth + (s2.baseHealth - s1.baseHealth) * t,
      drones: interpDrones,
      missiles: interpMissiles
    };
  }

  getDebriefStats() {
    if (this.interceptLog.length === 0) {
      return {
        totalNeutralized: 0,
        averageStandoffDistance: 0,
        closestThreatDistance: 0,
        kineticKills: 0,
        proximityKills: 0,
        laserKills: 0,
        threatBreakdown: {}
      };
    }

    const total = this.interceptLog.length;
    const sumStandoff = this.interceptLog.reduce((acc, cur) => acc + cur.standoffDistance, 0);
    const minStandoff = Math.min(...this.interceptLog.map(i => i.standoffDistance));

    let kinetic = 0;
    let proximity = 0;
    let laser = 0;
    const breakdown: Record<string, number> = {};

    this.interceptLog.forEach(item => {
      if (item.killType === 'KINETIC') kinetic++;
      else if (item.killType === 'PROXIMITY') proximity++;
      else if (item.killType === 'LASER') laser++;

      breakdown[item.missileType] = (breakdown[item.missileType] || 0) + 1;
    });

    return {
      totalNeutralized: total,
      averageStandoffDistance: sumStandoff / total,
      closestThreatDistance: minStandoff,
      kineticKills: kinetic,
      proximityKills: proximity,
      laserKills: laser,
      threatBreakdown: breakdown
    };
  }

  getBufferDurationSeconds(): number {
    if (this.snapshots.length < 2) return 0;
    return this.snapshots[this.snapshots.length - 1].timestamp - this.snapshots[0].timestamp;
  }
}
