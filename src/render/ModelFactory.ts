import * as THREE from 'three';
import { MissileType } from '../simulation/types';

export class ModelFactory {
  // Shared materials for performance optimization
  private droneBodyMat: THREE.MeshStandardMaterial;
  private droneWingMat: THREE.MeshStandardMaterial;
  private droneGlowMat: THREE.MeshBasicMaterial;
  private droneBeaconRed: THREE.MeshBasicMaterial;
  private droneBeaconGreen: THREE.MeshBasicMaterial;

  private missileBodyMat: THREE.MeshStandardMaterial;
  private missileNoseMat: THREE.MeshStandardMaterial;
  private missileFinMat: THREE.MeshStandardMaterial;
  private rocketNozzleMat: THREE.MeshBasicMaterial;
  private hypersonicGlowMat: THREE.MeshBasicMaterial;

  constructor() {
    // Interceptor Drone Materials
    this.droneBodyMat = new THREE.MeshStandardMaterial({
      color: 0x182430,
      metalness: 0.85,
      roughness: 0.25,
    });
    this.droneWingMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      metalness: 0.9,
      roughness: 0.2,
    });
    this.droneGlowMat = new THREE.MeshBasicMaterial({
      color: 0x00f0ff,
    });
    this.droneBeaconRed = new THREE.MeshBasicMaterial({ color: 0xff0044 });
    this.droneBeaconGreen = new THREE.MeshBasicMaterial({ color: 0x00ff66 });

    // Missile Materials
    this.missileBodyMat = new THREE.MeshStandardMaterial({
      color: 0x2e3440,
      metalness: 0.7,
      roughness: 0.35,
    });
    this.missileNoseMat = new THREE.MeshStandardMaterial({
      color: 0xd08770, // Ceramic heat-shield nose
      metalness: 0.4,
      roughness: 0.4,
    });
    this.missileFinMat = new THREE.MeshStandardMaterial({
      color: 0xbf616a,
      metalness: 0.6,
      roughness: 0.3,
    });
    this.rocketNozzleMat = new THREE.MeshBasicMaterial({
      color: 0xff9900,
    });
    this.hypersonicGlowMat = new THREE.MeshBasicMaterial({
      color: 0x33ccff,
    });
  }

  /**
   * High-Tech Delta-Wing Autonomous Interceptor Combat Drone
   */
  createDroneMesh(): THREE.Group {
    const group = new THREE.Group();

    // 1. Fuselage
    const bodyGeo = new THREE.ConeGeometry(0.8, 4.5, 6);
    bodyGeo.rotateX(Math.PI / 2);
    const body = new THREE.Mesh(bodyGeo, this.droneBodyMat);
    body.scale.set(1.0, 0.45, 1.0);
    group.add(body);

    // 2. Swept Delta Wings
    const wingShape = new THREE.Shape();
    wingShape.moveTo(0, 1.2);
    wingShape.lineTo(4.5, -1.5);
    wingShape.lineTo(4.2, -1.8);
    wingShape.lineTo(0, -1.0);
    wingShape.lineTo(-4.2, -1.8);
    wingShape.lineTo(-4.5, -1.5);
    wingShape.closePath();

    const extrudeSettings = { depth: 0.12, bevelEnabled: true, bevelSegments: 2, steps: 1, bevelSize: 0.05, bevelThickness: 0.05 };
    const wingGeo = new THREE.ExtrudeGeometry(wingShape, extrudeSettings);
    wingGeo.rotateX(-Math.PI / 2);
    const wings = new THREE.Mesh(wingGeo, this.droneWingMat);
    wings.position.set(0, 0.02, 0);
    group.add(wings);

    // 3. Cant-Angled Twin Vertical Stabilizers
    const finGeo = new THREE.BoxGeometry(0.08, 1.2, 1.4);
    const finLeft = new THREE.Mesh(finGeo, this.droneWingMat);
    finLeft.position.set(-1.4, 0.6, -1.2);
    finLeft.rotation.z = -0.25;
    group.add(finLeft);

    const finRight = new THREE.Mesh(finGeo, this.droneWingMat);
    finRight.position.set(1.4, 0.6, -1.2);
    finRight.rotation.z = 0.25;
    group.add(finRight);

    // 4. Twin Glowing Thruster Nozzles
    const thrusterGeo = new THREE.CylinderGeometry(0.28, 0.35, 0.5, 8);
    thrusterGeo.rotateX(Math.PI / 2);
    
    const thrusterL = new THREE.Mesh(thrusterGeo, this.droneGlowMat);
    thrusterL.position.set(-0.55, 0, -2.1);
    group.add(thrusterL);

    const thrusterR = new THREE.Mesh(thrusterGeo, this.droneGlowMat);
    thrusterR.position.set(0.55, 0, -2.1);
    group.add(thrusterR);

    // 5. Optical Guidance Sensor Dome on Nose
    const sensorGeo = new THREE.SphereGeometry(0.3, 8, 8);
    const sensor = new THREE.Mesh(sensorGeo, this.droneGlowMat);
    sensor.position.set(0, 0.05, 2.1);
    group.add(sensor);

    // 6. Navigation Wingtip Lights
    const beaconGeo = new THREE.SphereGeometry(0.12, 6, 6);
    const beaconL = new THREE.Mesh(beaconGeo, this.droneBeaconRed);
    beaconL.position.set(-4.3, 0.05, -1.6);
    group.add(beaconL);

    const beaconR = new THREE.Mesh(beaconGeo, this.droneBeaconGreen);
    beaconR.position.set(4.3, 0.05, -1.6);
    group.add(beaconR);

    group.scale.set(2.2, 2.2, 2.2);
    return group;
  }

  /**
   * Supersonic / Hypersonic Missile 3D Model
   */
  createMissileMesh(type: MissileType): THREE.Group {
    const group = new THREE.Group();

    if (type === 'HYPERSONIC') {
      // Waverider wedge hull
      const hullGeo = new THREE.ConeGeometry(1.2, 7.5, 4);
      hullGeo.rotateX(Math.PI / 2);
      hullGeo.rotateZ(Math.PI / 4);
      const hull = new THREE.Mesh(hullGeo, this.missileBodyMat);
      hull.scale.set(1.8, 0.5, 1.0);
      group.add(hull);

      // Plasma ionization edges
      const edgeGeo = new THREE.BoxGeometry(0.1, 0.1, 7.2);
      const edgeL = new THREE.Mesh(edgeGeo, this.hypersonicGlowMat.clone());
      edgeL.name = 'hypersonicEdge';
      edgeL.position.set(-1.1, 0, 0);
      group.add(edgeL);

      const edgeR = new THREE.Mesh(edgeGeo, this.hypersonicGlowMat.clone());
      edgeR.name = 'hypersonicEdge';
      edgeR.position.set(1.1, 0, 0);
      group.add(edgeR);

      // Rocket nozzle with TVC gimbal support
      const nozzleGeo = new THREE.CylinderGeometry(0.4, 0.55, 0.6, 8);
      nozzleGeo.rotateX(Math.PI / 2);
      const nozzle = new THREE.Mesh(nozzleGeo, this.rocketNozzleMat);
      nozzle.name = 'rocketNozzle';
      nozzle.position.set(0, 0, -3.7);
      group.add(nozzle);
    } else {
      // Standard Supersonic / Cruise / Ballistic Missile
      const bodyGeo = new THREE.CylinderGeometry(0.55, 0.55, 6.0, 12);
      bodyGeo.rotateX(Math.PI / 2);
      const body = new THREE.Mesh(bodyGeo, this.missileBodyMat);
      group.add(body);

      // Aerodynamic Radome Nose Cone (Aeroheating Target)
      const noseGeo = new THREE.ConeGeometry(0.55, 2.2, 12);
      noseGeo.rotateX(Math.PI / 2);
      const noseMat = this.missileNoseMat.clone();
      const nose = new THREE.Mesh(noseGeo, noseMat);
      nose.name = 'missileNose';
      nose.position.set(0, 0, 4.1);
      group.add(nose);

      // Rocket Exhaust Nozzle
      const nozzleGeo = new THREE.CylinderGeometry(0.35, 0.48, 0.8, 12);
      nozzleGeo.rotateX(Math.PI / 2);
      const nozzle = new THREE.Mesh(nozzleGeo, this.rocketNozzleMat);
      nozzle.name = 'rocketNozzle';
      nozzle.position.set(0, 0, -3.3);
      group.add(nozzle);

      // Cruciform Tail Control Fins (Rotatable for G-maneuver fin deflection)
      const finGroup = new THREE.Group();
      finGroup.name = 'controlFins';
      for (let i = 0; i < 4; i++) {
        const finGeo = new THREE.BoxGeometry(0.08, 1.3, 1.1);
        const fin = new THREE.Mesh(finGeo, this.missileFinMat);
        fin.position.set(0, 0, -2.6);
        fin.rotation.z = (i * Math.PI) / 2;
        fin.translateY(0.75);
        finGroup.add(fin);
      }
      group.add(finGroup);

      // Cruciform Mid-Body Strakes (Cruise / Long Range)
      for (let i = 0; i < 4; i++) {
        const strakeGeo = new THREE.BoxGeometry(0.06, 0.7, 2.4);
        const strake = new THREE.Mesh(strakeGeo, this.missileFinMat);
        strake.position.set(0, 0, 0.5);
        strake.rotation.z = (i * Math.PI) / 2 + Math.PI / 4;
        strake.translateY(0.65);
        group.add(strake);
      }
    }

    group.scale.set(2.4, 2.4, 2.4);
    return group;
  }

  /**
   * High-Value Asset: Phased Array Early-Warning Radar Station & Command Bunker
   */
  createBaseStationMesh(): THREE.Group {
    const baseGroup = new THREE.Group();

    // 1. Octagonal Hardened Concrete Platform
    const platGeo = new THREE.CylinderGeometry(48, 54, 8, 8);
    const platMat = new THREE.MeshStandardMaterial({
      color: 0x111c24,
      roughness: 0.7,
      metalness: 0.3
    });
    const platform = new THREE.Mesh(platGeo, platMat);
    platform.position.y = 4;
    platform.receiveShadow = true;
    baseGroup.add(platform);

    // 2. Geodesic Radar Radome Sphere
    const domeGeo = new THREE.SphereGeometry(18, 24, 18, 0, Math.PI * 2, 0, Math.PI * 0.5);
    const domeMat = new THREE.MeshStandardMaterial({
      color: 0x1e3040,
      metalness: 0.8,
      roughness: 0.25,
      wireframe: false
    });
    const dome = new THREE.Mesh(domeGeo, domeMat);
    dome.position.y = 8;
    baseGroup.add(dome);

    // Wireframe overlay for glowing holographic dome grid
    const wireMat = new THREE.MeshBasicMaterial({
      color: 0x00e5ff,
      wireframe: true,
      transparent: true,
      opacity: 0.35
    });
    const wireDome = new THREE.Mesh(domeGeo, wireMat);
    wireDome.position.y = 8.1;
    baseGroup.add(wireDome);

    // 3. Phased Array Facets on Radome
    const facetGeo = new THREE.CylinderGeometry(5, 5, 0.5, 6);
    facetGeo.rotateX(Math.PI / 2);
    const facetMat = new THREE.MeshBasicMaterial({ color: 0x00ff88 });

    for (let i = 0; i < 4; i++) {
      const facet = new THREE.Mesh(facetGeo, facetMat);
      const ang = (i * Math.PI) / 2;
      facet.position.set(Math.cos(ang) * 16, 16, Math.sin(ang) * 16);
      facet.lookAt(facet.position.x * 2, 22, facet.position.z * 2);
      baseGroup.add(facet);
    }

    // 4. Communication Towers & Spire
    const towerGeo = new THREE.CylinderGeometry(0.4, 0.8, 28, 6);
    const towerMat = new THREE.MeshStandardMaterial({ color: 0x334455, metalness: 0.9, roughness: 0.2 });
    const tower = new THREE.Mesh(towerGeo, towerMat);
    tower.position.y = 26;
    baseGroup.add(tower);

    // Spire top beacon
    const beaconGeo = new THREE.SphereGeometry(0.9, 8, 8);
    const beaconMat = new THREE.MeshBasicMaterial({ color: 0x00e5ff });
    const beacon = new THREE.Mesh(beaconGeo, beaconMat);
    beacon.position.y = 40;
    baseGroup.add(beacon);

    // 5. Perimeter Drone Launch Silos / Launch Rings
    const ringGeo = new THREE.TorusGeometry(36, 0.6, 8, 32);
    ringGeo.rotateX(Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({ color: 0x00e5ff, transparent: true, opacity: 0.6 });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.position.y = 8.2;
    baseGroup.add(ring);

    return baseGroup;
  }

  /**
   * Laser Beam Cylinder between two points
   */
  createLaserMesh(): THREE.Mesh {
    const geo = new THREE.CylinderGeometry(0.25, 0.25, 1, 6);
    geo.rotateX(Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({
      color: 0x00ffff,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending
    });
    return new THREE.Mesh(geo, mat);
  }
}
