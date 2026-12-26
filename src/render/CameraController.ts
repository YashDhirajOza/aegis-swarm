import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { CameraMode, DroneData } from '../simulation/types';
import { Missile } from '../simulation/Missile';

export class CameraController {
  camera: THREE.PerspectiveCamera;
  controls: OrbitControls;
  mode: CameraMode = 'ORBIT';

  // Optical Seeker Nose Camera for Picture-in-Picture (PiP)
  seekerCamera: THREE.PerspectiveCamera;
  seekerTargetMissile: Missile | null = null;
  seekerLeadDrone: DroneData | null = null;
  seekerTelemetry: { range: number; closingVelocity: number; lockState: 'LOCKED' | 'SEARCHING' } = {
    range: 0,
    closingVelocity: 0,
    lockState: 'SEARCHING'
  };

  private targetPosition: THREE.Vector3 = new THREE.Vector3();
  private targetLookAt: THREE.Vector3 = new THREE.Vector3();

  // Tracking targets
  trackedDroneId: string | null = null;
  trackedMissileId: string | null = null;

  // Cinematic Director State
  private cinematicTimer: number = 0;

  // 6-DOF Camera Trauma & Screen Shake Matrix
  private trauma: number = 0; // 0.0 to 1.0
  private traumaTime: number = 0;

  constructor(camera: THREE.PerspectiveCamera, domElement: HTMLElement) {
    this.camera = camera;
    this.controls = new OrbitControls(camera, domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.05;
    this.controls.maxPolarAngle = Math.PI / 2 - 0.02; // Prevent going below ground
    this.controls.minDistance = 30;
    this.controls.maxDistance = 2200;

    // Initial position - Authoritative 38° Tactical Command COP Angle (Anduril Lattice style)
    this.camera.position.set(0, 240, 520);
    this.controls.target.set(0, 45, -60);
    this.camera.lookAt(0, 45, -60);

    // Initialize Optical Seeker Inset Camera (Narrow 38° FOV for telephoto seeker lock)
    this.seekerCamera = new THREE.PerspectiveCamera(38, 16 / 9, 1, 4000);
  }

  setMode(mode: CameraMode) {
    this.mode = mode;
    if (mode === 'ORBIT') {
      this.controls.enabled = true;
    } else {
      this.controls.enabled = false;
    }
  }

  /**
   * Apply explosion/supersonic shockwave trauma to camera
   * @param amount 0.1 to 0.8
   */
  addTrauma(amount: number) {
    this.trauma = Math.min(1.0, this.trauma + amount);
  }

  update(delta: number, drones: DroneData[], missiles: Missile[]) {
    this.traumaTime += delta * 25.0;

    // 1. Update Base Camera depending on mode
    const activeMissiles = missiles.filter(m => m.state !== 'INTERCEPTED' && m.state !== 'IMPACTED');

    if (this.mode === 'ORBIT') {
      this.controls.update();
    } else {
      this.updateSpecializedModes(delta, drones, activeMissiles);
    }

    // 2. Apply Camera Trauma Shake (Trauma^2 decay curve)
    if (this.trauma > 0.001) {
      const shake = this.trauma * this.trauma;

      // Multi-harmonic angular pitch, yaw, and roll tremor
      const pitch = Math.sin(this.traumaTime * 1.1) * 0.035 * shake;
      const yaw = Math.cos(this.traumaTime * 1.3) * 0.035 * shake;
      const roll = Math.sin(this.traumaTime * 1.7) * 0.025 * shake;

      this.camera.rotation.x += pitch;
      this.camera.rotation.y += yaw;
      this.camera.rotation.z += roll;

      // Subtle lateral displacement
      this.camera.position.x += (Math.sin(this.traumaTime * 1.5) - 0.5) * 4.0 * shake;
      this.camera.position.y += (Math.cos(this.traumaTime * 1.8) - 0.5) * 3.0 * shake;

      // Exponential decay of trauma
      this.trauma = Math.max(0, this.trauma - delta * 1.4);
    }

    // 3. Update Optical Seeker Camera (PiP)
    this.updateSeekerCamera(drones, activeMissiles);
  }

  private updateSpecializedModes(delta: number, drones: DroneData[], activeMissiles: Missile[]) {
    switch (this.mode) {
      case 'DRONE_FPV': {
        let drone = drones.find(d => d.id === this.trackedDroneId);
        if (!drone) {
          drone = drones.find(d => d.state === 'INTERCEPTING' || d.state === 'ENGAGING') || drones[0];
          if (drone) this.trackedDroneId = drone.id;
        }

        if (drone) {
          const forward = drone.velocity.clone().normalize();
          if (forward.lengthSq() < 0.01) forward.set(0, 0, 1);
          
          const desiredPos = drone.position.clone()
            .addScaledVector(forward, -16)
            .add(new THREE.Vector3(0, 5, 0));
            
          const lookTarget = drone.position.clone().addScaledVector(forward, 80);

          this.camera.position.lerp(desiredPos, 0.14);
          this.targetLookAt.lerp(lookTarget, 0.18);
          this.camera.lookAt(this.targetLookAt);
        }
        break;
      }

      case 'MISSILE_SEEKER': {
        let missile = activeMissiles.find(m => m.id === this.trackedMissileId);
        if (!missile && activeMissiles.length > 0) {
          missile = activeMissiles[0];
          this.trackedMissileId = missile.id;
        }

        if (missile) {
          const forward = missile.velocity.clone().normalize();
          const desiredPos = missile.position.clone().addScaledVector(forward, 5).add(new THREE.Vector3(0, 1.5, 0));
          const lookTarget = missile.position.clone().addScaledVector(forward, 150);

          this.camera.position.lerp(desiredPos, 0.25);
          this.camera.lookAt(lookTarget);
        } else {
          this.setMode('ORBIT');
        }
        break;
      }

      case 'BASE_DEFENSE': {
        const baseCamPos = new THREE.Vector3(0, 45, 60);
        let lookTarget = new THREE.Vector3(0, 120, -350);

        if (activeMissiles.length > 0) {
          lookTarget = activeMissiles[0].position.clone();
        }

        this.camera.position.lerp(baseCamPos, 0.08);
        this.targetLookAt.lerp(lookTarget, 0.08);
        this.camera.lookAt(this.targetLookAt);
        break;
      }

      case 'CINEMATIC_DIRECTOR': {
        this.cinematicTimer += delta;

        let closestPair: { drone: DroneData; missile: Missile; distance: number } | null = null;
        let minDistance = 280;

        for (const m of activeMissiles) {
          for (const d of drones) {
            const dist = d.position.distanceTo(m.position);
            if (dist < minDistance) {
              minDistance = dist;
              closestPair = { drone: d, missile: m, distance: dist };
            }
          }
        }

        if (closestPair && minDistance < 180) {
          const midPoint = closestPair.drone.position.clone().add(closestPair.missile.position).multiplyScalar(0.5);
          const offsetDir = new THREE.Vector3()
            .crossVectors(closestPair.missile.velocity, new THREE.Vector3(0, 1, 0))
            .normalize()
            .multiplyScalar(35 + minDistance * 0.3);

          const desiredCamPos = midPoint.clone().add(offsetDir).add(new THREE.Vector3(0, 15, 0));

          this.camera.position.lerp(desiredCamPos, 0.12);
          this.targetLookAt.lerp(midPoint, 0.18);
          this.camera.lookAt(this.targetLookAt);
        } else if (activeMissiles.length > 0) {
          const threat = activeMissiles[0];
          const angle = this.cinematicTimer * 0.4;
          const orbitRadius = 95;
          const camPos = threat.position.clone().add(new THREE.Vector3(
            Math.cos(angle) * orbitRadius,
            28,
            Math.sin(angle) * orbitRadius
          ));

          this.camera.position.lerp(camPos, 0.07);
          this.targetLookAt.lerp(threat.position, 0.12);
          this.camera.lookAt(this.targetLookAt);
        } else {
          const angle = this.cinematicTimer * 0.15;
          const camPos = new THREE.Vector3(
            Math.cos(angle) * 550,
            240,
            Math.sin(angle) * 550
          );
          this.camera.position.lerp(camPos, 0.04);
          this.targetLookAt.lerp(new THREE.Vector3(0, 40, 0), 0.05);
          this.camera.lookAt(this.targetLookAt);
        }
        break;
      }
    }
  }

  private updateSeekerCamera(drones: DroneData[], activeMissiles: Missile[]) {
    // Find closest engaging drone-missile pair for high-octane nose cam
    let leadDrone: DroneData | null = null;
    let targetMissile: Missile | null = null;
    let minDistance = Infinity;

    for (const d of drones) {
      if (d.targetMissileId) {
        const m = activeMissiles.find(ms => ms.id === d.targetMissileId);
        if (m) {
          const dist = d.position.distanceTo(m.position);
          if (dist < minDistance) {
            minDistance = dist;
            leadDrone = d;
            targetMissile = m;
          }
        }
      }
    }

    if (!leadDrone && drones.length > 0) {
      leadDrone = drones[0];
      if (activeMissiles.length > 0) {
        targetMissile = activeMissiles[0];
      }
    }

    this.seekerLeadDrone = leadDrone;
    this.seekerTargetMissile = targetMissile;

    if (leadDrone) {
      // Place camera directly at the nose of the interceptor drone
      const forward = leadDrone.velocity.clone().normalize();
      if (forward.lengthSq() < 0.01) forward.set(0, 0, 1);

      const nosePos = leadDrone.position.clone().addScaledVector(forward, 2.5).add(new THREE.Vector3(0, 0.4, 0));
      this.seekerCamera.position.copy(nosePos);

      if (targetMissile) {
        this.seekerCamera.lookAt(targetMissile.position);
        this.seekerTelemetry = {
          range: leadDrone.position.distanceTo(targetMissile.position),
          closingVelocity: Math.abs(leadDrone.velocity.clone().sub(targetMissile.velocity).length()),
          lockState: 'LOCKED'
        };
      } else {
        const lookTarget = leadDrone.position.clone().addScaledVector(forward, 100);
        this.seekerCamera.lookAt(lookTarget);
        this.seekerTelemetry = {
          range: 0,
          closingVelocity: 0,
          lockState: 'SEARCHING'
        };
      }
    }
  }

  handleResize(width: number, height: number) {
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
  }
}
