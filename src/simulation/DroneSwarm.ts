import * as THREE from 'three';
import { DroneData, DroneState, DefenseMode } from './types';
import { Missile } from './Missile';

export class DroneSwarm {
  drones: DroneData[] = [];
  defenseMode: DefenseMode = 'KINETIC_RAM';
  droneMaxSpeed: number = 220;
  droneAgility: number = 18; // Steering agility / max force
  basePosition: THREE.Vector3 = new THREE.Vector3(0, 15, 0);

  // Swarm Survival & Retention Analytics
  totalSpawned: number = 0;
  dronesLost: number = 0;
  successfulEvasions: number = 0;
  interceptionsCount: number = 0;
  totalInterceptDistance: number = 0;

  // Group 3D container in Three.js scene
  droneMeshes: Map<string, THREE.Group> = new Map();

  constructor(initialCount: number = 40, defenseMode: DefenseMode = 'KINETIC_RAM') {
    this.defenseMode = defenseMode;
    this.setSwarmCount(initialCount);
  }

  setSwarmCount(targetCount: number) {
    while (this.drones.length < targetCount) {
      this.spawnDrone();
    }
    while (this.drones.length > targetCount) {
      const removed = this.drones.pop();
      if (removed) {
        // Mesh will be cleaned up in render sync
      }
    }
  }

  private spawnDrone(): DroneData {
    this.totalSpawned++;
    const id = `UAV-${Math.random().toString(36).substring(2, 7).toUpperCase()}`;
    // Spawn in patrol orbit ring around base
    const angle = Math.random() * Math.PI * 2;
    const radius = 120 + Math.random() * 180;
    const height = 80 + Math.random() * 100;
    
    const position = new THREE.Vector3(
      Math.cos(angle) * radius,
      height,
      Math.sin(angle) * radius
    );

    // Initial tangential patrol velocity
    const tangent = new THREE.Vector3(-Math.sin(angle), 0, Math.cos(angle)).multiplyScalar(90);

    const drone: DroneData = {
      id,
      position,
      velocity: tangent,
      acceleration: new THREE.Vector3(0, 0, 0),
      targetMissileId: null,
      state: 'PATROL',
      maxSpeed: this.droneMaxSpeed,
      maxForce: this.droneAgility * 12,
      battery: 100,
      kills: 0,
      formationOffset: new THREE.Vector3((Math.random() - 0.5) * 60, (Math.random() - 0.5) * 30, (Math.random() - 0.5) * 60),
      laserCooldown: 0,
      role: 'RESERVE',
      breakawayTimer: 0,
      breakawayVector: new THREE.Vector3(0, 1, 0),
      payloadReady: true,
      engagementDistance: 0
    };

    this.drones.push(drone);
    return drone;
  }

  update(
    delta: number, 
    missiles: Missile[], 
    defenseMode: DefenseMode
  ): { 
    interceptEvents: { droneId: string; missileId: string; position: THREE.Vector3; type: 'KINETIC' | 'PROXIMITY' | 'LASER'; droneSurvived?: boolean }[];
    laserEvents: { dronePosition: THREE.Vector3; missilePosition: THREE.Vector3 }[];
  } {
    this.defenseMode = defenseMode;
    const interceptEvents: { droneId: string; missileId: string; position: THREE.Vector3; type: 'KINETIC' | 'PROXIMITY' | 'LASER'; droneSurvived?: boolean }[] = [];
    const laserEvents: { dronePosition: THREE.Vector3; missilePosition: THREE.Vector3 }[] = [];

    // Filter active airborne missiles
    const activeMissiles = missiles.filter(m => m.state !== 'INTERCEPTED' && m.state !== 'IMPACTED');
    const missileMap = new Map<string, Missile>();
    activeMissiles.forEach(m => missileMap.set(m.id, m));

    // 1. Multi-Agent Threat Allocation & Target Assignment
    this.allocateTargets(activeMissiles, missileMap);

    // Count active lasers per missile for cooperative thermal beam boost
    const missileLaserCounts = new Map<string, number>();
    if (this.defenseMode === 'DIRECTED_LASER') {
      for (const drone of this.drones) {
        if (drone.targetMissileId && drone.state === 'ENGAGING') {
          missileLaserCounts.set(drone.targetMissileId, (missileLaserCounts.get(drone.targetMissileId) || 0) + 1);
        }
      }
    }

    // 2. Update each drone physics, guidance and survival states
    for (let i = this.drones.length - 1; i >= 0; i--) {
      const drone = this.drones[i];
      drone.acceleration.set(0, 0, 0);

      // State: EVADING (High-G Breakaway / Peel-off maneuver after engagement)
      if (drone.state === 'EVADING') {
        drone.breakawayTimer = (drone.breakawayTimer || 0) - delta;
        if (drone.breakawayVector) {
          // Thrust along breakaway vector away from explosion / debris
          drone.acceleration.copy(drone.breakawayVector).multiplyScalar(drone.maxForce * 1.15);
        }

        if (drone.breakawayTimer <= 0) {
          drone.state = 'PATROL';
          drone.role = 'RESERVE';
          drone.targetMissileId = null;
          this.successfulEvasions++;
        }

        // Standard Euler integration for evading drone
        drone.velocity.addScaledVector(drone.acceleration, delta);
        if (drone.velocity.length() > this.droneMaxSpeed * 1.25) {
          drone.velocity.setLength(this.droneMaxSpeed * 1.25);
        }
        drone.position.addScaledVector(drone.velocity, delta);

        if (drone.position.y < 20) {
          drone.position.y = 20;
          drone.velocity.y = Math.max(15, -drone.velocity.y * 0.5);
        }
        continue;
      }

      const targetMissile = drone.targetMissileId ? missileMap.get(drone.targetMissileId) : null;

      if (targetMissile) {
        // Distance to target
        const distToMissile = drone.position.distanceTo(targetMissile.position);
        drone.engagementDistance = distToMissile;

        // Engagement check based on defense mode
        if (this.defenseMode === 'KINETIC_RAM') {
          drone.state = 'INTERCEPTING';
          const apnForce = this.calculateAugmentedPN(drone, targetMissile, delta);
          drone.acceleration.add(apnForce);

          // Direct kinetic impact: collision radius < 14m
          if (distToMissile < 14) {
            // Kinetic energy impact: higher closing velocity = greater kinetic destruction
            const closingVel = Math.max(70, -targetMissile.position.clone().sub(drone.position).normalize().dot(targetMissile.velocity.clone().sub(drone.velocity)));
            const kineticDamage = 110 * (1.0 + closingVel / 350);
            const destroyed = targetMissile.takeDamage(kineticDamage);

            drone.kills++;
            this.interceptionsCount++;
            this.totalInterceptDistance += targetMissile.position.distanceTo(this.basePosition);
            this.dronesLost++;
            drone.state = 'DESTROYED';

            interceptEvents.push({
              droneId: drone.id,
              missileId: targetMissile.id,
              position: targetMissile.position.clone(),
              type: 'KINETIC',
              droneSurvived: false
            });

            // OPTIMAL DRONE RETENTION: Wingman drones immediately break away to survive!
            this.triggerBreakawayForTarget(targetMissile.id, drone.id);

            // Respawn replacement drone from base after kinetic kill
            this.drones.splice(i, 1);
            setTimeout(() => this.spawnDrone(), 1500);
            continue;
          }

        } else if (this.defenseMode === 'PROXIMITY_BLAST') {
          drone.state = 'INTERCEPTING';
          const apnForce = this.calculateAugmentedPN(drone, targetMissile, delta);
          drone.acceleration.add(apnForce);

          // Proximity airburst / directional fragmentation engagement
          if (distToMissile < 42) {
            if (distToMissile >= 20 && drone.payloadReady !== false) {
              // STANDOFF DIRECTIONAL FRAGMENTATION (DRONE SURVIVES VIA RETENTION!)
              const proxDamage = 65 + (1.0 - (distToMissile - 20) / 22) * 35; // 65 to 100 damage
              const destroyed = targetMissile.takeDamage(proxDamage);

              drone.payloadReady = false;
              drone.kills++;

              if (destroyed) {
                this.interceptionsCount++;
                this.totalInterceptDistance += targetMissile.position.distanceTo(this.basePosition);
              }

              // Drone triggers instantaneous high-G breakaway evasion and survives!
              this.triggerBreakaway(drone, targetMissile.position);

              interceptEvents.push({
                droneId: drone.id,
                missileId: targetMissile.id,
                position: drone.position.clone(),
                type: 'PROXIMITY',
                droneSurvived: true
              });

              if (destroyed) {
                this.triggerBreakawayForTarget(targetMissile.id, drone.id);
              }
              continue;

            } else {
              // EMERGENCY POINT-BLANK SACRIFICIAL BLAST (< 20m)
              targetMissile.takeDamage(125);
              drone.kills++;
              this.interceptionsCount++;
              this.totalInterceptDistance += targetMissile.position.distanceTo(this.basePosition);
              this.dronesLost++;
              drone.state = 'DESTROYED';

              interceptEvents.push({
                droneId: drone.id,
                missileId: targetMissile.id,
                position: drone.position.clone(),
                type: 'PROXIMITY',
                droneSurvived: false
              });

              this.triggerBreakawayForTarget(targetMissile.id, drone.id);
              this.drones.splice(i, 1);
              setTimeout(() => this.spawnDrone(), 1200);
              continue;
            }
          }

        } else if (this.defenseMode === 'DIRECTED_LASER') {
          // Continuous Directed Energy Weapon (DEW) beam with standoff distance keeping
          if (distToMissile < 160) {
            drone.state = 'ENGAGING';
            // Standoff orbital guidance: keeps 80-120m envelope and matches velocity to prevent collision
            const dewForce = this.calculateStandoffLaserPursuit(drone, targetMissile, delta);
            drone.acceleration.add(dewForce);

            // Cooperative beam focusing: multiple drones on same target deal coherent synergistic damage
            const coFocusCount = missileLaserCounts.get(targetMissile.id) || 1;
            const coherenceBonus = 1.0 + (coFocusCount - 1) * 0.35;
            const damage = (26 * coherenceBonus) * delta;

            laserEvents.push({
              dronePosition: drone.position.clone(),
              missilePosition: targetMissile.position.clone()
            });

            if (targetMissile.takeDamage(damage)) {
              drone.kills++;
              this.interceptionsCount++;
              this.totalInterceptDistance += targetMissile.position.distanceTo(this.basePosition);
              drone.targetMissileId = null;
              drone.state = 'PATROL';

              interceptEvents.push({
                droneId: drone.id,
                missileId: targetMissile.id,
                position: targetMissile.position.clone(),
                type: 'LASER',
                droneSurvived: true // 100% Drone Retention in DEW mode
              });
            }
          } else {
            drone.state = 'INTERCEPTING';
            const apnForce = this.calculateAugmentedPN(drone, targetMissile, delta);
            drone.acceleration.add(apnForce);
          }
        }
      } else {
        // No active target assigned: Combat Air Patrol (CAP) flocking
        drone.state = 'PATROL';
        drone.payloadReady = true; // Reload standoff fragmentation canister
        const boidForce = this.calculateFlockingBehaviors(drone, this.drones);
        drone.acceleration.add(boidForce);

        // Keep inside combat operational ceiling & perimeter
        const containmentForce = this.calculatePerimeterContainment(drone);
        drone.acceleration.add(containmentForce);
      }

      // Physics integration: Euler step
      drone.velocity.addScaledVector(drone.acceleration, delta);
      
      // Speed clamping based on engagement state
      const maxSpd = (drone.state === 'INTERCEPTING' || drone.state === 'ENGAGING') 
        ? this.droneMaxSpeed 
        : this.droneMaxSpeed * 0.68;
        
      if (drone.velocity.length() > maxSpd) {
        drone.velocity.setLength(maxSpd);
      }

      // Move position
      drone.position.addScaledVector(drone.velocity, delta);

      // Floor altitude constraint
      if (drone.position.y < 20) {
        drone.position.y = 20;
        drone.velocity.y = Math.max(12, -drone.velocity.y * 0.5);
      }
    }

    return { interceptEvents, laserEvents };
  }

  /**
   * Triggers an emergency evasive breakaway maneuver for a drone.
   * Drones peel off upwards and laterally away from the explosion/debris field.
   */
  private triggerBreakaway(drone: DroneData, dangerPoint: THREE.Vector3) {
    drone.state = 'EVADING';
    drone.targetMissileId = null;
    drone.breakawayTimer = 1.3 + Math.random() * 0.4;

    // Vector pointing away from danger center, biased upwards with lateral banking
    const away = new THREE.Vector3().subVectors(drone.position, dangerPoint).normalize();
    away.y = Math.max(0.45, away.y + 0.55); // Climb out of blast fragmentation zone
    const sideSign = (drone.id.charCodeAt(drone.id.length - 1) % 2 === 0 ? 1 : -1);
    away.x += sideSign * 0.3;
    away.z += -sideSign * 0.3;
    away.normalize();

    drone.breakawayVector = away;
    // Impart immediate evasive breakaway impulse
    drone.velocity.addScaledVector(away, 55);
  }

  /**
   * Triggers breakaway for all other drones that were tracking a neutralized threat.
   */
  private triggerBreakawayForTarget(missileId: string, excludeDroneId?: string) {
    for (const d of this.drones) {
      if (d.id !== excludeDroneId && d.targetMissileId === missileId) {
        this.triggerBreakaway(d, d.position);
      }
    }
  }

  /**
   * Distributed Target Allocation Algorithm
   * Balances drone interceptors across multiple incoming threats and
   * designates Lead Ram vs Wingman formation roles.
   */
  private allocateTargets(missiles: Missile[], missileMap: Map<string, Missile>) {
    if (missiles.length === 0) {
      this.drones.forEach(d => { 
        if (d.state !== 'EVADING') {
          d.targetMissileId = null; 
          d.role = 'RESERVE';
        }
      });
      return;
    }

    // Determine target quota per missile based on threat type and total drones
    const missileDronesCount = new Map<string, number>();
    missiles.forEach(m => missileDronesCount.set(m.id, 0));

    // Clear targets that no longer exist
    this.drones.forEach(d => {
      if (d.targetMissileId && !missileDronesCount.has(d.targetMissileId)) {
        d.targetMissileId = null;
        if (d.state !== 'EVADING') d.role = 'RESERVE';
      } else if (d.targetMissileId) {
        missileDronesCount.set(d.targetMissileId, (missileDronesCount.get(d.targetMissileId) || 0) + 1);
      }
    });

    // Desired drones per missile (adaptive quota)
    const quotaPerMissile = Math.max(2, Math.floor(this.drones.length / (missiles.length || 1)));

    // Reassign unassigned or inefficiently assigned drones
    for (const drone of this.drones) {
      if (drone.state === 'EVADING') continue; // Don't interrupt breakaway maneuver

      if (drone.targetMissileId) {
        const currentCount = missileDronesCount.get(drone.targetMissileId) || 0;
        if (currentCount <= quotaPerMissile) {
          continue; // Keep current lock
        }
      }

      // Find best target based on Time-to-Impact, distance, and heading alignment
      let bestMissile: Missile | null = null;
      let highestScore = -Infinity;

      for (const missile of missiles) {
        const assigned = missileDronesCount.get(missile.id) || 0;
        const maxForThis = (missile.type === 'HYPERSONIC' || missile.type === 'MIRV') 
          ? quotaPerMissile + 2 
          : quotaPerMissile;

        if (assigned >= maxForThis) continue;

        const dist = drone.position.distanceTo(missile.position);
        
        // Intercept geometry: relative closing velocity
        const relPos = new THREE.Vector3().subVectors(missile.position, drone.position).normalize();
        const headingAlignment = drone.velocity.clone().normalize().dot(relPos); // -1 to +1

        // Urgency score: lower TTI + closer distance = higher priority
        const urgency = 1000 / (missile.estimatedTimeToImpact + 0.1);
        const score = urgency * 2.0 - dist * 0.5 + headingAlignment * 50 - (assigned * 150);

        if (score > highestScore) {
          highestScore = score;
          bestMissile = missile;
        }
      }

      if (bestMissile) {
        if (drone.targetMissileId) {
          missileDronesCount.set(drone.targetMissileId, (missileDronesCount.get(drone.targetMissileId) || 1) - 1);
        }
        drone.targetMissileId = bestMissile.id;
        missileDronesCount.set(bestMissile.id, (missileDronesCount.get(bestMissile.id) || 0) + 1);
      }
    }

    // Role assignment: designate Lead Ram/Primary vs Wingman per threat
    const groups = new Map<string, DroneData[]>();
    for (const drone of this.drones) {
      if (drone.targetMissileId && missileMap.has(drone.targetMissileId)) {
        const list = groups.get(drone.targetMissileId) || [];
        list.push(drone);
        groups.set(drone.targetMissileId, list);
      }
    }

    for (const [mId, group] of groups.entries()) {
      const missile = missileMap.get(mId);
      if (!missile) continue;

      // Sort by proximity: closest drone takes lead
      group.sort((a, b) => a.position.distanceTo(missile.position) - b.position.distanceTo(missile.position));
      group.forEach((d, idx) => {
        if (this.defenseMode === 'DIRECTED_LASER') {
          d.role = 'STANDOFF_DEW';
        } else if (idx === 0) {
          d.role = this.defenseMode === 'KINETIC_RAM' ? 'LEAD_RAM' : 'PRIMARY_STRIKE';
        } else {
          d.role = 'WINGMAN';
        }
      });

      // Update missile assigned drones list for tactical radar telemetry
      missile.assignedDrones = group.map(d => d.id);
    }
  }

  /**
   * Augmented Proportional Navigation (APN) Interception Guidance Law
   * Generates lateral acceleration perpendicular to the Line-of-Sight (LOS)
   * with target acceleration compensation and regularized angular velocity.
   */
  private calculateAugmentedPN(drone: DroneData, target: Missile, delta: number): THREE.Vector3 {
    const N = 4.4; // Proportional Navigation Constant (aerospace standard 3-5)
    
    // Relative position (Range vector R: Target - Drone)
    const R = new THREE.Vector3().subVectors(target.position, drone.position);

    // Apply wingman formation offset basket so wingmen don't fly in a single vulnerable line
    if (drone.role === 'WINGMAN') {
      const flightDir = target.velocity.clone().normalize();
      const normal = new THREE.Vector3().crossVectors(flightDir, new THREE.Vector3(0, 1, 0)).normalize();
      const side = (drone.id.charCodeAt(drone.id.length - 1) % 2 === 0 ? 1 : -1) * 26;
      R.addScaledVector(normal, side);
    }

    const range = R.length();
    if (range < 0.001) return new THREE.Vector3(0, 0, 0);

    const uR = R.clone().normalize(); // Unit Line-Of-Sight (LOS)

    // Relative velocity: Vrel = Vt - Vm
    const Vrel = new THREE.Vector3().subVectors(target.velocity, drone.velocity);

    // Closing velocity: Vc = - dR/dt = - (uR . Vrel)
    const closingVelocity = -uR.dot(Vrel);

    // Regularized LOS angular velocity to prevent near-zero singularity (epsilon = 8m)
    const epsilon = 8.0;
    const crossRV = new THREE.Vector3().crossVectors(R, Vrel);
    const omegaLOS = crossRV.divideScalar(range * range + epsilon * epsilon);

    // True Proportional Navigation (TPN) base lateral acceleration: a_c = N * Vc * (Omega x uR)
    const effVc = Math.max(15, closingVelocity);
    let commandedAcc = new THREE.Vector3().crossVectors(omegaLOS, uR).multiplyScalar(N * effVc);

    // Augmented Proportional Navigation (APN): Target acceleration normal compensation
    // a_APN = a_TPN + 0.5 * N * a_T_perp
    if (target.acceleration && target.acceleration.lengthSq() > 0.05) {
      const aT = target.acceleration;
      const aT_parallel = uR.clone().multiplyScalar(aT.dot(uR));
      const aT_perp = new THREE.Vector3().subVectors(aT, aT_parallel);
      commandedAcc.add(aT_perp.multiplyScalar(0.5 * N));
    }

    // Predictive Lead Navigation (ZEM bias) when target is fast or closing velocity is negative
    const tGo = range / Math.max(20, closingVelocity);
    if (closingVelocity <= 0 || range > 140) {
      const directLead = target.position.clone()
        .addScaledVector(target.velocity, Math.min(2.5, tGo))
        .sub(drone.position)
        .normalize()
        .multiplyScalar(this.droneMaxSpeed * 1.9);
      commandedAcc.add(directLead.multiplyScalar(0.45));
    }

    // Smooth clamping to maximum drone lateral force
    if (commandedAcc.length() > drone.maxForce) {
      commandedAcc.setLength(drone.maxForce);
    }

    return commandedAcc;
  }

  /**
   * Standoff Laser Guidance Law for DIRECTED_LASER defense mode.
   * Maintains optimal standoff envelope (75m - 120m) and matches velocity
   * to provide stable continuous optical dwell on target without crashing.
   */
  private calculateStandoffLaserPursuit(drone: DroneData, target: Missile, delta: number): THREE.Vector3 {
    const desiredDistance = 90;
    const R = new THREE.Vector3().subVectors(target.position, drone.position);
    const range = R.length();
    const uR = R.clone().normalize();

    const force = new THREE.Vector3();

    // 1. Standoff distance keeping
    const distError = range - desiredDistance;
    if (distError < 0) {
      // Repel from target to prevent collision
      const pushFactor = Math.min(drone.maxForce, Math.abs(distError) * 3.8);
      force.addScaledVector(uR, -pushFactor);
    } else {
      // Pull into optimal standoff envelope
      const pullFactor = Math.min(drone.maxForce * 0.8, distError * 1.6);
      force.addScaledVector(uR, pullFactor);
    }

    // 2. Velocity matching: match the missile's velocity vector
    const velDiff = new THREE.Vector3().subVectors(target.velocity, drone.velocity);
    force.add(velDiff.multiplyScalar(1.1));

    // 3. Standoff orbital flank: drift to the side of the missile's trajectory
    const flightDir = target.velocity.clone().normalize();
    const flankVector = new THREE.Vector3().crossVectors(flightDir, new THREE.Vector3(0, 1, 0)).normalize();
    const sideSign = (drone.id.charCodeAt(drone.id.length - 1) % 2 === 0 ? 1 : -1);
    force.addScaledVector(flankVector, sideSign * 45);

    if (force.length() > drone.maxForce) {
      force.setLength(drone.maxForce);
    }

    return force;
  }

  /**
   * Returns refined swarm survival & defense effectiveness metrics.
   */
  getSurvivalMetrics() {
    const active = this.drones.length;
    const totalFleet = Math.max(1, active + this.dronesLost);
    const retentionRate = (active / totalFleet) * 100;
    const exchangeRatio = this.dronesLost > 0 
      ? this.interceptionsCount / this.dronesLost 
      : this.interceptionsCount > 0 ? this.interceptionsCount : 100;
    const standoffDistance = this.interceptionsCount > 0 
      ? this.totalInterceptDistance / this.interceptionsCount 
      : 520;

    return {
      retentionRate,
      exchangeRatio,
      standoffDistance,
      successfulEvasions: this.successfulEvasions
    };
  }

  /**
   * Classic Boids Flocking Rules for idle/patrol drone clusters
   */
  private calculateFlockingBehaviors(drone: DroneData, swarm: DroneData[]): THREE.Vector3 {
    const separationRadius = 25;
    const neighborRadius = 90;

    let sepCount = 0;
    const separation = new THREE.Vector3();
    let neighborCount = 0;
    const alignment = new THREE.Vector3();
    const cohesionCenter = new THREE.Vector3();

    for (const other of swarm) {
      if (other.id === drone.id) continue;
      const d = drone.position.distanceTo(other.position);

      if (d < separationRadius && d > 0.01) {
        const diff = new THREE.Vector3().subVectors(drone.position, other.position).divideScalar(d);
        separation.add(diff);
        sepCount++;
      } else if (d < neighborRadius) {
        alignment.add(other.velocity);
        cohesionCenter.add(other.position);
        neighborCount++;
      }
    }

    const totalSteer = new THREE.Vector3();

    if (sepCount > 0) {
      separation.divideScalar(sepCount).normalize().multiplyScalar(drone.maxSpeed);
      const sepSteer = separation.sub(drone.velocity);
      totalSteer.add(sepSteer.multiplyScalar(1.6));
    }

    if (neighborCount > 0) {
      alignment.divideScalar(neighborCount).normalize().multiplyScalar(drone.maxSpeed * 0.7);
      const alignSteer = alignment.sub(drone.velocity);
      totalSteer.add(alignSteer.multiplyScalar(0.7));

      cohesionCenter.divideScalar(neighborCount);
      const cohDir = cohesionCenter.sub(drone.position).normalize().multiplyScalar(drone.maxSpeed * 0.6);
      const cohSteer = cohDir.sub(drone.velocity);
      totalSteer.add(cohSteer.multiplyScalar(0.5));
    }

    // Gentle orbital loiter around base
    const toBase = new THREE.Vector3().subVectors(this.basePosition, drone.position);
    toBase.y = 0;
    const tangent = new THREE.Vector3(-toBase.z, 0, toBase.x).normalize().multiplyScalar(drone.maxSpeed * 0.5);
    totalSteer.add(tangent.multiplyScalar(0.4));

    if (totalSteer.length() > drone.maxForce) {
      totalSteer.setLength(drone.maxForce);
    }
    return totalSteer;
  }

  /**
   * Keeps swarm within operational defensive umbrella
   */
  private calculatePerimeterContainment(drone: DroneData): THREE.Vector3 {
    const force = new THREE.Vector3();
    const distFromCenter = Math.hypot(drone.position.x, drone.position.z);
    const maxPatrolRadius = 450;
    const minAltitude = 40;
    const maxAltitude = 280;

    if (distFromCenter > maxPatrolRadius) {
      const back = new THREE.Vector3(-drone.position.x, 0, -drone.position.z).normalize();
      force.add(back.multiplyScalar((distFromCenter - maxPatrolRadius) * 0.5));
    }

    if (drone.position.y < minAltitude) {
      force.y += (minAltitude - drone.position.y) * 2.0;
    } else if (drone.position.y > maxAltitude) {
      force.y -= (drone.position.y - maxAltitude) * 2.0;
    }

    return force;
  }
}
