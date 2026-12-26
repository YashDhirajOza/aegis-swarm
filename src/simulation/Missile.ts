import * as THREE from 'three';
import { MissileData, MissileType, MissileState } from './types';

export class Missile implements MissileData {
  id: string;
  type: MissileType;
  state: MissileState;
  position: THREE.Vector3;
  velocity: THREE.Vector3;
  acceleration: THREE.Vector3;
  private prevVelocity: THREE.Vector3;
  startPosition: THREE.Vector3;
  targetPosition: THREE.Vector3;
  speed: number;
  mach: number;
  maxSpeed: number;
  turnRate: number;
  maxG: number;
  currentG: number;
  health: number;
  maxHealth: number;
  evasiveTimer: number;
  evasiveFrequency: number;
  launchTime: number;
  estimatedTimeToImpact: number;
  assignedDrones: string[];
  trajectoryHistory: THREE.Vector3[];
  hasSplit?: boolean;

  // Visual & dynamic helpers
  mesh?: THREE.Group;
  private distanceToTarget: number;
  private totalDistance: number;

  constructor(
    id: string,
    type: MissileType,
    startPos: THREE.Vector3,
    targetPos: THREE.Vector3 = new THREE.Vector3(0, 15, 0),
    speedMultiplier: number = 1.0
  ) {
    this.id = id;
    this.type = type;
    this.state = 'BOOST';
    this.startPosition = startPos.clone();
    this.position = startPos.clone();
    this.targetPosition = targetPos.clone();
    this.assignedDrones = [];
    this.trajectoryHistory = [];
    this.launchTime = performance.now();
    this.evasiveTimer = Math.random() * Math.PI * 2;
    this.hasSplit = false;
    this.acceleration = new THREE.Vector3(0, 0, 0);
    this.prevVelocity = new THREE.Vector3(0, 0, 0);
    this.currentG = 1.0;

    // Specialize parameters per missile type with aerospace G-limits
    switch (type) {
      case 'HYPERSONIC':
        this.maxSpeed = 250 * speedMultiplier;
        this.mach = 5.4 * speedMultiplier;
        this.turnRate = 2.2;
        this.maxG = 30.0;
        this.maxHealth = 45;
        this.evasiveFrequency = 2.2;
        break;
      case 'CRUISE':
        this.maxSpeed = 145 * speedMultiplier;
        this.mach = 1.9 * speedMultiplier;
        this.turnRate = 2.8;
        this.maxG = 14.0;
        this.maxHealth = 25;
        this.evasiveFrequency = 1.1;
        break;
      case 'BALLISTIC':
        this.maxSpeed = 220 * speedMultiplier;
        this.mach = 4.0 * speedMultiplier;
        this.turnRate = 1.2;
        this.maxG = 10.0;
        this.maxHealth = 60;
        this.evasiveFrequency = 0.6;
        break;
      case 'EVASIVE':
        this.maxSpeed = 165 * speedMultiplier;
        this.mach = 2.4 * speedMultiplier;
        this.turnRate = 4.2;
        this.maxG = 38.0;
        this.maxHealth = 30;
        this.evasiveFrequency = 3.2;
        break;
      case 'MIRV':
        this.maxSpeed = 200 * speedMultiplier;
        this.mach = 3.7 * speedMultiplier;
        this.turnRate = 1.1;
        this.maxG = 12.0;
        this.maxHealth = 55;
        this.evasiveFrequency = 0.8;
        break;
    }

    this.health = this.maxHealth;
    this.speed = this.maxSpeed * 0.45; // Initial boost acceleration
    
    // Initial velocity pointed towards target with initial pitch
    const initialDir = new THREE.Vector3().subVectors(this.targetPosition, this.position).normalize();
    if (type === 'BALLISTIC' || type === 'MIRV') {
      initialDir.y = 0.52; // High altitude ballistic climb
      initialDir.normalize();
    }
    this.velocity = initialDir.multiplyScalar(this.speed);
    this.prevVelocity.copy(this.velocity);

    this.totalDistance = this.position.distanceTo(this.targetPosition);
    this.distanceToTarget = this.totalDistance;
    this.estimatedTimeToImpact = this.distanceToTarget / (this.maxSpeed || 1);
  }

  update(delta: number, simTime: number): { splitMissiles?: Missile[] } {
    if (this.state === 'INTERCEPTED' || this.state === 'IMPACTED') {
      return {};
    }

    this.evasiveTimer += delta * this.evasiveFrequency;

    // Smooth speed ramp-up during boost phase
    if (this.speed < this.maxSpeed) {
      this.speed = Math.min(this.maxSpeed, this.speed + 85 * delta);
    }

    this.distanceToTarget = this.position.distanceTo(this.targetPosition);
    const currentSpeed = Math.max(1, this.velocity.length());
    this.estimatedTimeToImpact = Math.max(0.1, this.distanceToTarget / currentSpeed);

    // Multi-phase state transition
    if (this.distanceToTarget <= 320 || this.estimatedTimeToImpact <= 2.8) {
      this.state = 'TERMINAL';
    } else if (this.speed >= this.maxSpeed * 0.9 && this.distanceToTarget < this.totalDistance * 0.88) {
      this.state = 'IN_FLIGHT';
    } else {
      this.state = 'BOOST';
    }

    // Trajectory guidance computation
    const dirToTarget = new THREE.Vector3().subVectors(this.targetPosition, this.position).normalize();
    let desiredDir = dirToTarget.clone();

    // 1. Aerodynamic Profiles per archetype
    if (this.type === 'CRUISE') {
      // Nap-of-the-Earth (NOE) low-altitude profile
      const targetAlt = 65 + Math.sin(this.evasiveTimer * 0.9) * 18;
      if (this.distanceToTarget > 180) {
        desiredDir.y = (targetAlt - this.position.y) * 0.04;
      } else {
        // Terminal dive onto base
        desiredDir.y = -0.3;
      }

      // Smooth multi-harmonic lateral terrain weave
      const right = new THREE.Vector3().crossVectors(dirToTarget, new THREE.Vector3(0, 1, 0)).normalize();
      const lateralWeave = Math.sin(this.evasiveTimer) * 0.32 + Math.sin(this.evasiveTimer * 1.8) * 0.12;
      desiredDir.add(right.multiplyScalar(lateralWeave));

    } else if (this.type === 'BALLISTIC' || this.type === 'MIRV') {
      // Parabolic ballistic trajectory
      const progress = 1.0 - (this.distanceToTarget / this.totalDistance);
      if (progress < 0.58) {
        // High altitude climb to apogee
        desiredDir.y = Math.max(0.22, 0.72 - progress * 0.9);
      } else {
        // Hypersonic terminal re-entry plunge with gravitational acceleration
        desiredDir.y = -0.85;
        this.speed = Math.min(this.maxSpeed * 1.15, this.speed + 40 * delta);
      }

    } else if (this.type === 'HYPERSONIC') {
      // Waverider atmospheric skip-glide profile
      // 1. Atmospheric density skip oscillation (pitch undulation)
      const skipAltitudeTarget = 280 + Math.sin(this.evasiveTimer * 1.3) * 60;
      if (this.state !== 'TERMINAL') {
        desiredDir.y = (skipAltitudeTarget - this.position.y) * 0.035;
      } else {
        // Terminal high-mach strike plunge
        desiredDir.y = -0.7;
      }

      // 2. High-G lateral aerodynamic S-turn weave
      const normal = new THREE.Vector3().crossVectors(dirToTarget, new THREE.Vector3(0, 1, 0)).normalize();
      const sTurnWave = Math.sin(this.evasiveTimer * 1.7) * 0.58;
      desiredDir.add(normal.multiplyScalar(sTurnWave));

    } else if (this.type === 'EVASIVE') {
      // 3D Helical Frenet-Serret corkscrew
      const normal = new THREE.Vector3().crossVectors(dirToTarget, new THREE.Vector3(0, 1, 0)).normalize();
      const binormal = new THREE.Vector3().crossVectors(dirToTarget, normal).normalize();
      const spiralRadius = 0.55;
      desiredDir.add(normal.multiplyScalar(Math.cos(this.evasiveTimer * 2.8) * spiralRadius));
      desiredDir.add(binormal.multiplyScalar(Math.sin(this.evasiveTimer * 2.8) * spiralRadius));
    }

    desiredDir.normalize();

    // 2. Smooth spherical direction alignment with aerodynamic G-limiting
    const currentDir = this.velocity.clone().normalize();
    const angleToDesired = currentDir.angleTo(desiredDir);

    if (angleToDesired > 0.0001) {
      // Maximum allowable turn rate based on structural G-load: a_lat = V * omega <= maxG * 9.81
      const maxTurnRateFromG = (this.maxG * 9.81) / Math.max(15, this.speed);
      const effectiveTurnRate = Math.min(this.turnRate, maxTurnRateFromG);
      const maxAngleStep = effectiveTurnRate * delta;
      const stepFraction = Math.min(1.0, maxAngleStep / angleToDesired);

      // Spherical rotation axis
      const rotationAxis = new THREE.Vector3().crossVectors(currentDir, desiredDir);
      if (rotationAxis.lengthSq() > 0.00001) {
        rotationAxis.normalize();
        currentDir.applyAxisAngle(rotationAxis, angleToDesired * stepFraction);
      } else {
        currentDir.copy(desiredDir);
      }
    }

    currentDir.normalize();
    this.velocity.copy(currentDir).multiplyScalar(this.speed);

    // 3. Compute instantaneous acceleration vector for APN guidance tracking
    this.acceleration.subVectors(this.velocity, this.prevVelocity).divideScalar(Math.max(0.0001, delta));
    this.currentG = (this.acceleration.length() / 9.81) + 1.0;
    this.prevVelocity.copy(this.velocity);

    // Apply movement
    this.position.addScaledVector(this.velocity, delta);

    // Trajectory history recording for visual telemetry ribbons
    if (this.trajectoryHistory.length === 0 || 
        this.position.distanceTo(this.trajectoryHistory[this.trajectoryHistory.length - 1]) > 16) {
      this.trajectoryHistory.push(this.position.clone());
      if (this.trajectoryHistory.length > 40) {
        this.trajectoryHistory.shift();
      }
    }

    // MIRV Warhead Split Check
    let splitMissiles: Missile[] | undefined;
    if (this.type === 'MIRV' && !this.hasSplit && this.distanceToTarget < this.totalDistance * 0.55) {
      this.hasSplit = true;
      splitMissiles = this.createMIRVWarheads();
    }

    // Base impact or ground collision check
    if (this.position.y <= 10 || this.distanceToTarget <= 22) {
      this.state = 'IMPACTED';
    }

    // Orient 3D mesh if attached
    if (this.mesh) {
      this.mesh.position.copy(this.position);
      const lookTarget = this.position.clone().add(this.velocity);
      this.mesh.lookAt(lookTarget);
    }

    return { splitMissiles };
  }

  private createMIRVWarheads(): Missile[] {
    const warheads: Missile[] = [];
    const offsets = [
      new THREE.Vector3(25, 12, 18),
      new THREE.Vector3(-25, 12, -18),
      new THREE.Vector3(0, 18, -26)
    ];

    offsets.forEach((offset, idx) => {
      const child = new Missile(
        `${this.id}-RV${idx + 1}`,
        'BALLISTIC',
        this.position.clone().add(offset),
        this.targetPosition.clone().add(new THREE.Vector3((Math.random() - 0.5) * 45, 0, (Math.random() - 0.5) * 45)),
        1.1
      );
      child.speed = this.speed * 1.06;
      child.velocity = this.velocity.clone().add(offset.clone().normalize().multiplyScalar(18)).normalize().multiplyScalar(child.speed);
      child.prevVelocity.copy(child.velocity);
      warheads.push(child);
    });

    return warheads;
  }

  takeDamage(amount: number): boolean {
    this.health -= amount;
    if (this.health <= 0) {
      this.state = 'INTERCEPTED';
      return true;
    }
    return false;
  }
}
