import * as THREE from 'three';
import { Missile } from '../simulation/Missile';
import { DroneData } from '../simulation/types';

interface DomeRipple {
  center: THREE.Vector3;
  startTime: number;
  duration: number;
  maxRadius: number;
}

export class HolographicVisuals {
  scene: THREE.Scene;

  // 1. Geodesic Hemispherical Defense Bubble
  private defenseDome!: THREE.Mesh;
  private domeWireframe!: THREE.LineSegments;
  private domeMaterial!: THREE.ShaderMaterial;
  private activeRipples: DomeRipple[] = [];

  // 2. Predictive Lead Pippers Pool
  private leadPipperGroup: THREE.Group;
  private pipperMeshes: Map<string, { diamond: THREE.Mesh; line: THREE.Line }> = new Map();

  // 3. Ground Altitude Shadow Drop Lines & Rings Pool
  private shadowGroup: THREE.Group;
  private shadowPool: { line: THREE.Line; ring: THREE.Mesh; active: boolean }[] = [];

  // 4. Mach Shock Cone Mesh Pool
  private machCones: Map<string, THREE.Mesh> = new Map();

  constructor(scene: THREE.Scene) {
    this.scene = scene;

    this.leadPipperGroup = new THREE.Group();
    this.shadowGroup = new THREE.Group();
    this.scene.add(this.leadPipperGroup);
    this.scene.add(this.shadowGroup);

    // Build the Geodesic Defense Dome with custom ripple shader
    this.setupGeodesicDome();

    // Pre-allocate shadow projection objects
    this.setupShadowPool(40);
  }

  private setupGeodesicDome() {
    const domeRadius = 480;
    const domeGeo = new THREE.SphereGeometry(domeRadius, 48, 24, 0, Math.PI * 2, 0, Math.PI * 0.5);

    // Custom Shader Material for translucent hexagonal shield with dynamic shockwave ripples
    this.domeMaterial = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uRippleCenters: { value: [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()] },
        uRippleProgress: { value: [-1.0, -1.0, -1.0] }, // 0 to 1, -1 = inactive
        uColor: { value: new THREE.Color(0x00e5ff) },
        uBaseAlpha: { value: 0.08 }
      },
      vertexShader: `
        varying vec3 vWorldPosition;
        varying vec3 vNormal;
        varying vec2 vUv;

        void main() {
          vNormal = normalize(normalMatrix * normal);
          vUv = uv;
          vec4 worldPos = modelMatrix * vec4(position, 1.0);
          vWorldPosition = worldPos.xyz;
          gl_Position = projectionMatrix * viewMatrix * worldPos;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform vec3 uRippleCenters[3];
        uniform float uRippleProgress[3];
        uniform vec3 uColor;
        uniform float uBaseAlpha;

        varying vec3 vWorldPosition;
        varying vec3 vNormal;
        varying vec2 vUv;

        void main() {
          // In steady state, dome is completely invisible to keep sky clear
          float totalAlpha = 0.0;
          vec3 finalColor = uColor;

          // Only illuminate dynamic shockwave ripples when intercepts occur
          for (int i = 0; i < 3; i++) {
            if (uRippleProgress[i] >= 0.0) {
              float d = distance(vWorldPosition, uRippleCenters[i]);
              float waveDist = uRippleProgress[i] * 420.0;
              float ring = exp(-pow((d - waveDist) / 22.0, 2.0));
              float fade = 1.0 - uRippleProgress[i];
              totalAlpha += ring * fade * 0.65;
              finalColor = mix(finalColor, vec3(0.4, 0.9, 1.0), ring);
            }
          }

          gl_FragColor = vec4(finalColor, clamp(totalAlpha, 0.0, 0.7));
        }
      `,
      transparent: true,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });

    this.defenseDome = new THREE.Mesh(domeGeo, this.domeMaterial);
    this.defenseDome.position.y = 0;
    this.scene.add(this.defenseDome);

    // Wireframe is disabled to keep the sky crystal clear
    const wireGeo = new THREE.BufferGeometry();
    const wireMat = new THREE.LineBasicMaterial({ transparent: true, opacity: 0 });
    this.domeWireframe = new THREE.LineSegments(wireGeo, wireMat);
    this.scene.add(this.domeWireframe);
  }

  private setupShadowPool(size: number) {
    const ringGeo = new THREE.RingGeometry(2.5, 3.2, 24);
    ringGeo.rotateX(-Math.PI / 2);

    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x00e5ff,
      transparent: true,
      opacity: 0.5,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending
    });

    const lineMat = new THREE.LineDashedMaterial({
      color: 0x00e5ff,
      dashSize: 3,
      gapSize: 2,
      transparent: true,
      opacity: 0.35
    });

    for (let i = 0; i < size; i++) {
      const ring = new THREE.Mesh(ringGeo.clone(), ringMat.clone());
      ring.visible = false;
      this.shadowGroup.add(ring);

      const lineGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]);
      const line = new THREE.Line(lineGeo, lineMat.clone());
      line.visible = false;
      this.shadowGroup.add(line);

      this.shadowPool.push({ ring, line, active: false });
    }
  }

  /**
   * Trigger a cyan holographic shockwave ripple on the defense dome
   */
  triggerDomeRipple(position: THREE.Vector3) {
    const now = performance.now() * 0.001;
    // Keep max 3 ripples
    if (this.activeRipples.length >= 3) {
      this.activeRipples.shift();
    }
    this.activeRipples.push({
      center: position.clone(),
      startTime: now,
      duration: 1.8,
      maxRadius: 450
    });
  }

  update(
    currentTimeSec: number,
    missiles: Missile[],
    drones: DroneData[],
    droneMaxSpeed: number
  ) {
    // 1. Update Defense Dome Shaders & Ripples
    this.updateDomeRipples(currentTimeSec);

    // 2. Update 3D Predictive Lead Pippers & Intercept Cones
    this.updateLeadPippers(missiles, droneMaxSpeed);

    // 3. Update Ground Altitude Shadow Drop Lines & Rings
    this.updateAltitudeShadows(missiles, drones);

    // 4. Update Mach Shock Cones
    this.updateMachShockCones(missiles);
  }

  private updateDomeRipples(currentTimeSec: number) {
    this.domeMaterial.uniforms.uTime.value = currentTimeSec;

    const centers: THREE.Vector3[] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
    const progress: number[] = [-1.0, -1.0, -1.0];

    for (let i = this.activeRipples.length - 1; i >= 0; i--) {
      const rip = this.activeRipples[i];
      const elapsed = currentTimeSec - rip.startTime;
      if (elapsed > rip.duration) {
        this.activeRipples.splice(i, 1);
      } else {
        const p = elapsed / rip.duration;
        centers[i] = rip.center;
        progress[i] = p;
      }
    }

    this.domeMaterial.uniforms.uRippleCenters.value = centers;
    this.domeMaterial.uniforms.uRippleProgress.value = progress;
  }

  private updateLeadPippers(missiles: Missile[], droneMaxSpeed: number) {
    const activeMissiles = missiles.filter(m => m.state !== 'INTERCEPTED' && m.state !== 'IMPACTED');
    const activeIds = new Set<string>();

    for (const missile of activeMissiles) {
      activeIds.add(missile.id);
      let pipper = this.pipperMeshes.get(missile.id);

      if (!pipper) {
        // Create 3D Holographic Diamond
        const diamondGeo = new THREE.OctahedronGeometry(2.2, 0);
        const diamondMat = new THREE.MeshBasicMaterial({
          color: missile.type === 'HYPERSONIC' ? 0x00f0ff : 0xff3344,
          wireframe: true,
          transparent: true,
          opacity: 0.85
        });
        const diamond = new THREE.Mesh(diamondGeo, diamondMat);
        this.leadPipperGroup.add(diamond);

        // Vector line from missile nose to lead pipper
        const lineGeo = new THREE.BufferGeometry().setFromPoints([
          missile.position,
          missile.position
        ]);
        const lineMat = new THREE.LineDashedMaterial({
          color: missile.type === 'HYPERSONIC' ? 0x00f0ff : 0xff3344,
          dashSize: 4,
          gapSize: 3,
          transparent: true,
          opacity: 0.7
        });
        const line = new THREE.Line(lineGeo, lineMat);
        this.leadPipperGroup.add(line);

        pipper = { diamond, line };
        this.pipperMeshes.set(missile.id, pipper);
      }

      // Calculate Predictive Intercept Point (PIP)
      // t_go = range / (droneSpeed + missileSpeed)
      const distToBase = missile.position.distanceTo(missile.targetPosition);
      const closingSpeed = Math.max(80, missile.speed + droneMaxSpeed * 0.7);
      const timeToIntercept = Math.min(6.0, distToBase / closingSpeed);

      const leadPoint = missile.position.clone().addScaledVector(missile.velocity, timeToIntercept);

      pipper.diamond.position.copy(leadPoint);
      pipper.diamond.rotation.y += 0.04;
      pipper.diamond.rotation.x += 0.02;

      // Update line
      const points = [missile.position.clone(), leadPoint];
      pipper.line.geometry.setFromPoints(points);
      (pipper.line as any).computeLineDistances?.();
    }

    // Cleanup dead pippers
    for (const [id, pipper] of this.pipperMeshes.entries()) {
      if (!activeIds.has(id)) {
        this.leadPipperGroup.remove(pipper.diamond);
        this.leadPipperGroup.remove(pipper.line);
        pipper.diamond.geometry.dispose();
        (pipper.diamond.material as THREE.Material).dispose();
        pipper.line.geometry.dispose();
        (pipper.line.material as THREE.Material).dispose();
        this.pipperMeshes.delete(id);
      }
    }
  }

  private updateAltitudeShadows(missiles: Missile[], drones: DroneData[]) {
    // Hide all shadows initially
    for (const item of this.shadowPool) {
      item.ring.visible = false;
      item.line.visible = false;
      item.active = false;
    }

    let poolIdx = 0;

    // Project for all active airborne missiles (high priority)
    const activeMissiles = missiles.filter(m => m.state !== 'INTERCEPTED' && m.state !== 'IMPACTED');
    for (const m of activeMissiles) {
      if (poolIdx >= this.shadowPool.length) break;
      const shadow = this.shadowPool[poolIdx++];

      const groundY = 0.2;
      const groundPos = new THREE.Vector3(m.position.x, groundY, m.position.z);
      const altitude = Math.max(1, m.position.y - groundY);

      // Ring scale grows with altitude
      const scale = Math.min(18, 2.5 + altitude * 0.035);
      shadow.ring.position.copy(groundPos);
      shadow.ring.scale.set(scale, scale, scale);
      (shadow.ring.material as THREE.MeshBasicMaterial).color.setHex(0xff3344);
      shadow.ring.visible = true;

      // Drop Line
      shadow.line.geometry.setFromPoints([m.position, groundPos]);
      (shadow.line as any).computeLineDistances?.();
      (shadow.line.material as THREE.LineDashedMaterial).color.setHex(0xff3344);
      shadow.line.visible = true;
    }

    // Project for engaging / intercepting drones
    const engagingDrones = drones.filter(d => d.state === 'INTERCEPTING' || d.state === 'ENGAGING');
    for (const d of engagingDrones) {
      if (poolIdx >= this.shadowPool.length) break;
      const shadow = this.shadowPool[poolIdx++];

      const groundY = 0.2;
      const groundPos = new THREE.Vector3(d.position.x, groundY, d.position.z);
      const altitude = Math.max(1, d.position.y - groundY);

      const scale = Math.min(10, 1.8 + altitude * 0.02);
      shadow.ring.position.copy(groundPos);
      shadow.ring.scale.set(scale, scale, scale);
      (shadow.ring.material as THREE.MeshBasicMaterial).color.setHex(0x00e5ff);
      shadow.ring.visible = true;

      shadow.line.geometry.setFromPoints([d.position, groundPos]);
      (shadow.line as any).computeLineDistances?.();
      (shadow.line.material as THREE.LineDashedMaterial).color.setHex(0x00e5ff);
      shadow.line.visible = true;
    }
  }

  private updateMachShockCones(missiles: Missile[]) {
    const activeMissiles = missiles.filter(m => (m.type === 'HYPERSONIC' || m.mach > 2.5) && m.state !== 'INTERCEPTED' && m.state !== 'IMPACTED');
    const activeIds = new Set<string>();

    for (const missile of activeMissiles) {
      activeIds.add(missile.id);
      let cone = this.machCones.get(missile.id);

      if (!cone) {
        // Prandtl-Glauert compression cone
        const mach = Math.max(1.5, missile.mach);
        const halfAngle = Math.asin(1.0 / mach);
        const coneRadius = Math.tan(halfAngle) * 8.0;

        const coneGeo = new THREE.ConeGeometry(coneRadius, 8.0, 16, 1, true);
        coneGeo.rotateX(Math.PI / 2);

        const coneMat = new THREE.MeshBasicMaterial({
          color: 0x33ccff,
          transparent: true,
          opacity: 0.22,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          depthWrite: false
        });

        cone = new THREE.Mesh(coneGeo, coneMat);
        this.scene.add(cone);
        this.machCones.set(missile.id, cone);
      }

      cone.position.copy(missile.position);
      cone.lookAt(missile.position.clone().add(missile.velocity));
      cone.rotateX(-Math.PI); // Orient cone opening behind missile
    }

    // Cleanup dead cones
    for (const [id, cone] of this.machCones.entries()) {
      if (!activeIds.has(id)) {
        this.scene.remove(cone);
        cone.geometry.dispose();
        (cone.material as THREE.Material).dispose();
        this.machCones.delete(id);
      }
    }
  }

  dispose() {
    this.scene.remove(this.defenseDome);
    this.scene.remove(this.domeWireframe);
    this.defenseDome.geometry.dispose();
    this.domeMaterial.dispose();
    this.domeWireframe.geometry.dispose();

    this.scene.remove(this.leadPipperGroup);
    this.scene.remove(this.shadowGroup);

    for (const cone of this.machCones.values()) {
      this.scene.remove(cone);
      cone.geometry.dispose();
      (cone.material as THREE.Material).dispose();
    }
  }
}
