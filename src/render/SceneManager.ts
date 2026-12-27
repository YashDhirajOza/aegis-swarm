import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ModelFactory } from './ModelFactory';
import { ParticleSystem } from '../simulation/ParticleSystem';
import { CameraController } from './CameraController';
import { HolographicVisuals } from './HolographicVisuals';
import { RibbonTrail } from './RibbonTrail';
import { FLIRPass } from './FLIRPass';
import { AtmosphereManager } from './AtmosphereManager';
import { TerrainManager } from './TerrainManager';
import { DebrisSystem } from '../simulation/DebrisSystem';
import { MeshDatalink } from './MeshDatalink';
import { EOTSShader } from './EOTSShader';
import { AeroheatingShader } from './AeroheatingShader';
import { DroneData, SimulationConfig } from '../simulation/types';
import { Missile } from '../simulation/Missile';

export class SceneManager {
  container: HTMLElement;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  renderer: THREE.WebGLRenderer;
  composer: EffectComposer;
  bloomPass: UnrealBloomPass;
  flirPass: FLIRPass;
  eotsShader: EOTSShader;

  modelFactory: ModelFactory;
  particleSystem: ParticleSystem;
  cameraController: CameraController;
  holographicVisuals: HolographicVisuals;

  // Realistic Aerospace Subsystems
  atmosphereManager: AtmosphereManager;
  terrainManager: TerrainManager;
  debrisSystem: DebrisSystem;
  meshDatalink: MeshDatalink;

  // Render objects cache
  private droneMeshMap: Map<string, THREE.Group> = new Map();
  private missileMeshMap: Map<string, THREE.Group> = new Map();
  private missileRibbons: Map<string, RibbonTrail> = new Map();
  private baseMesh: THREE.Group;
  private laserMeshPool: THREE.Mesh[] = [];

  // Optical Seeker PiP Inset State
  showSeekerPiP: boolean = true;

  constructor(container: HTMLElement) {
    this.container = container;
    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    // 1. Scene & Atmosphere
    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(0x0a1424, 0.00028); // Tactical dark navy horizon fog falloff

    // 2. Camera & Controller
    this.camera = new THREE.PerspectiveCamera(52, width / height, 1, 8000);
    this.cameraController = new CameraController(this.camera, container);

    // 3. High-Performance WebGL Renderer
    this.renderer = new THREE.WebGLRenderer({
      powerPreference: 'high-performance',
      antialias: false,
      stencil: false,
      depth: true
    });
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.0;
    this.renderer.autoClear = false;
    container.appendChild(this.renderer.domElement);

    // 4. Post-Processing Pipeline: Render -> Bloom (Subtle, crisp, no blowout) -> FLIR -> EOTS AGC Flash
    const renderPass = new RenderPass(this.scene, this.camera);
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(width, height),
      0.45, // Subtle, crisp bloom strength (no blinding blowout)
      0.22, // Radius
      0.88  // High threshold: only true white-hot explosions & rocket nozzles bloom
    );
    this.flirPass = new FLIRPass();
    this.eotsShader = new EOTSShader();

    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(renderPass);
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(this.flirPass.pass);
    this.composer.addPass(this.eotsShader.pass);

    // 5. Factories & Subsystems
    this.modelFactory = new ModelFactory();
    this.particleSystem = new ParticleSystem(this.scene);
    this.holographicVisuals = new HolographicVisuals(this.scene);

    // 6. Realistic Atmosphere & Desert Proving Ground Topography
    this.atmosphereManager = new AtmosphereManager(this.scene);
    this.terrainManager = new TerrainManager(this.scene);
    this.debrisSystem = new DebrisSystem(this.scene);
    this.meshDatalink = new MeshDatalink(this.scene);

    // 7. Lighting
    this.setupLighting();

    // 8. Base Station Citadel
    this.baseMesh = this.modelFactory.createBaseStationMesh();
    this.scene.add(this.baseMesh);

    window.addEventListener('resize', this.onWindowResize);
  }

  private setupLighting() {
    // Dusk ambient: crisp tactical fill, eliminates dead black voids
    const ambient = new THREE.AmbientLight(0x243242, 0.75);
    this.scene.add(ambient);

    // Golden-Hour Sun Light: crisp directional lighting without washing out the scene
    const sunDir = new THREE.DirectionalLight(0xffb375, 1.15);
    sunDir.position.set(-1800, 450, -1200);
    this.scene.add(sunDir);

    // Subtle zenith sky fill
    const zenithLight = new THREE.DirectionalLight(0x25384c, 0.4);
    zenithLight.position.set(0, 800, 0);
    this.scene.add(zenithLight);

    // Base citadel beacon light
    const basePointLight = new THREE.PointLight(0x00e5ff, 1.2, 180);
    basePointLight.position.set(0, 35, 0);
    this.scene.add(basePointLight);
  }

  update(
    delta: number,
    drones: DroneData[],
    missiles: Missile[],
    config: SimulationConfig,
    laserEvents: { dronePosition: THREE.Vector3; missilePosition: THREE.Vector3 }[],
    currentTimeSec: number
  ) {
    // 1. Update Camera Controller (Trauma & Specialized Modes)
    this.cameraController.update(delta, drones, missiles);

    // 2. Sync Drone 3D Meshes
    this.syncDroneMeshes(drones);

    // 3. Sync Missile 3D Meshes, Aeroheating, Ribbon Trails & Fin Gimbals
    this.syncMissileMeshes(missiles, currentTimeSec);

    // 4. Update Laser Beams
    this.syncLaserBeams(laserEvents);

    // 5. Update Particle System (Sparks ricochet, decals, smoke)
    this.particleSystem.update(delta);

    // 6. Update Multi-Body Debris System (Airframe breakup ballistics)
    this.debrisSystem.update(delta, (pos, vel) => {
      this.particleSystem.emitMissileTrail(pos, vel, false);
    });

    // 7. Update Swarm RF Mesh Data-Link Network
    this.meshDatalink.update(drones, currentTimeSec);

    // 8. Update Realistic Atmosphere & Rocket Cloud Transillumination
    this.atmosphereManager.update(
      currentTimeSec,
      missiles.map(m => ({ position: m.position, type: m.type, mach: m.mach }))
    );

    // 9. Update Diegetic Holographic Visuals (Lead Pippers, Altitude Shadows, Geodesic Ripple Dome)
    this.holographicVisuals.update(currentTimeSec, missiles, drones, config.droneMaxSpeed);

    // 10. Update Post-Processing Shaders (FLIR & EOTS AGC)
    this.flirPass.update(currentTimeSec);
    this.eotsShader.update(delta, currentTimeSec);

    // 11. Rotate Base Radar Wireframe
    this.baseMesh.rotation.y = currentTimeSec * 0.15;

    // 12. Render Main Viewport via Composer
    const width = this.container.clientWidth;
    const height = this.container.clientHeight;
    this.renderer.setViewport(0, 0, width, height);
    this.renderer.setScissor(0, 0, width, height);
    this.renderer.setScissorTest(false);
    this.composer.render();

    // 13. Render Optical Seeker Picture-in-Picture (PiP) Inset Viewport
    if (this.showSeekerPiP && this.cameraController.seekerLeadDrone) {
      this.renderSeekerPiP(width, height);
    }
  }

  private renderSeekerPiP(screenWidth: number, screenHeight: number) {
    // Must match the HTML frame in OpticalSeekerOverlay: w-64 h-36 at bottom-20 right-4.
    const pipW = 256;
    const pipH = 144;
    const pipX = Math.max(0, screenWidth - pipW - 16);
    const pipY = 80;

    this.renderer.setScissorTest(true);
    this.renderer.setScissor(pipX, pipY, pipW, pipH);
    this.renderer.setViewport(pipX, pipY, pipW, pipH);

    this.cameraController.seekerCamera.aspect = pipW / pipH;
    this.cameraController.seekerCamera.updateProjectionMatrix();

    this.renderer.clearDepth();
    this.renderer.render(this.scene, this.cameraController.seekerCamera);

    this.renderer.setScissorTest(false);
  }

  private syncDroneMeshes(drones: DroneData[]) {
    const activeIds = new Set<string>();

    for (const drone of drones) {
      activeIds.add(drone.id);
      let mesh = this.droneMeshMap.get(drone.id);

      if (!mesh) {
        mesh = this.modelFactory.createDroneMesh();
        this.scene.add(mesh);
        this.droneMeshMap.set(drone.id, mesh);
      }

      mesh.position.copy(drone.position);

      if (drone.velocity.lengthSq() > 0.1) {
        const lookTarget = drone.position.clone().add(drone.velocity);
        mesh.lookAt(lookTarget);

        const right = new THREE.Vector3(1, 0, 0).applyQuaternion(mesh.quaternion);
        const lateralAcc = drone.acceleration.dot(right);
        mesh.rotateZ(-lateralAcc * 0.008);
      }

      const isEngaging = drone.state === 'INTERCEPTING' || drone.state === 'ENGAGING';
      this.particleSystem.emitDroneTrail(drone.position, drone.velocity, isEngaging);
    }

    for (const [id, mesh] of this.droneMeshMap.entries()) {
      if (!activeIds.has(id)) {
        this.scene.remove(mesh);
        this.droneMeshMap.delete(id);
      }
    }
  }

  private syncMissileMeshes(missiles: Missile[], currentTimeSec: number) {
    const activeMissiles = missiles.filter(m => m.state !== 'INTERCEPTED' && m.state !== 'IMPACTED');
    const activeIds = new Set<string>();

    for (const missile of activeMissiles) {
      activeIds.add(missile.id);
      let mesh = this.missileMeshMap.get(missile.id);

      if (!mesh) {
        mesh = this.modelFactory.createMissileMesh(missile.type);
        this.scene.add(mesh);
        this.missileMeshMap.set(missile.id, mesh);
        missile.mesh = mesh;
      }

      mesh.position.copy(missile.position);
      const lookTarget = missile.position.clone().add(missile.velocity);
      mesh.lookAt(lookTarget);

      // 1. Dynamic Thermodynamic Stagnation Aero-Heating
      AeroheatingShader.applyAeroheating(mesh, missile.mach);

      // 2. Dynamic Control Fin & TVC Nozzle Gimbals
      const steerMagnitude = Math.sin(currentTimeSec * 5.0 + missile.evasiveTimer);
      const finGroup = mesh.getObjectByName('controlFins');
      if (finGroup) {
        finGroup.children.forEach((fin, idx) => {
          fin.rotation.x = Math.sin(currentTimeSec * 8.0 + idx) * 0.25;
        });
      }

      const nozzle = mesh.getObjectByName('rocketNozzle');
      if (nozzle) {
        nozzle.rotation.y = steerMagnitude * 0.18;
      }

      // 3. Rocket exhaust particles
      const isHypersonic = missile.type === 'HYPERSONIC';
      this.particleSystem.emitMissileTrail(missile.position, missile.velocity, isHypersonic);

      // 4. Supersonic Mesh Ribbon Trail
      let ribbon = this.missileRibbons.get(missile.id);
      if (!ribbon) {
        const ribbonColor = isHypersonic ? 0x00f0ff : 0xff5511;
        ribbon = new RibbonTrail(this.scene, 70, 1.4, ribbonColor, isHypersonic ? 3.0 : 2.2);
        this.missileRibbons.set(missile.id, ribbon);
      }
      ribbon.addNode(missile.position, missile.velocity, new THREE.Vector3(0, 1, 0), isHypersonic ? 3.2 : 2.4);
      ribbon.update(currentTimeSec);
    }

    for (const [id, mesh] of this.missileMeshMap.entries()) {
      if (!activeIds.has(id)) {
        this.scene.remove(mesh);
        this.droneMeshMap.delete(id);
      }
    }

    for (const [id, ribbon] of this.missileRibbons.entries()) {
      if (!activeIds.has(id)) {
        ribbon.dispose();
        this.missileRibbons.delete(id);
      }
    }
  }

  private syncLaserBeams(laserEvents: { dronePosition: THREE.Vector3; missilePosition: THREE.Vector3 }[]) {
    for (const mesh of this.laserMeshPool) {
      mesh.visible = false;
    }

    laserEvents.forEach((ev, idx) => {
      let mesh = this.laserMeshPool[idx];
      if (!mesh) {
        mesh = this.modelFactory.createLaserMesh();
        this.scene.add(mesh);
        this.laserMeshPool.push(mesh);
      }

      mesh.visible = true;
      const distance = ev.dronePosition.distanceTo(ev.missilePosition);
      const midPoint = ev.dronePosition.clone().add(ev.missilePosition).multiplyScalar(0.5);

      mesh.position.copy(midPoint);
      mesh.scale.set(1.0, 1.0, distance);
      mesh.lookAt(ev.missilePosition);
    });
  }

  private onWindowResize = () => {
    if (!this.container) return;
    const width = this.container.clientWidth;
    const height = this.container.clientHeight;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
    this.composer.setSize(width, height);
  };

  dispose() {
    window.removeEventListener('resize', this.onWindowResize);
    this.particleSystem.dispose();
    this.holographicVisuals.dispose();
    this.atmosphereManager.dispose();
    this.terrainManager.dispose();
    this.debrisSystem.dispose();
    this.meshDatalink.dispose();
    for (const ribbon of this.missileRibbons.values()) {
      ribbon.dispose();
    }
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement) {
      this.renderer.domElement.parentElement.removeChild(this.renderer.domElement);
    }
  }
}
