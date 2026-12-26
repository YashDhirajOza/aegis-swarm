import * as THREE from 'three';

interface DebrisChunk {
  mesh: THREE.Mesh | THREE.Group;
  position: THREE.Vector3;
  velocity: THREE.Vector3;
  angularVelocity: THREE.Vector3;
  type: 'WARHEAD' | 'TANK' | 'TAIL' | 'SHRAPNEL';
  life: number;
  maxLife: number;
  burnIntensity: number;
  mass: number;
  drag: number;
  bounces: number;
}

export class DebrisSystem {
  scene: THREE.Scene;
  debrisGroup: THREE.Group;
  chunks: DebrisChunk[] = [];

  // Shared debris materials
  private metalMat: THREE.MeshStandardMaterial;
  private charredMat: THREE.MeshStandardMaterial;
  private flameCoreMat: THREE.MeshBasicMaterial;

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.debrisGroup = new THREE.Group();
    this.scene.add(this.debrisGroup);

    this.metalMat = new THREE.MeshStandardMaterial({
      color: 0x444d56,
      metalness: 0.85,
      roughness: 0.35
    });

    this.charredMat = new THREE.MeshStandardMaterial({
      color: 0x1a1a1a,
      metalness: 0.4,
      roughness: 0.85
    });

    this.flameCoreMat = new THREE.MeshBasicMaterial({
      color: 0xff6611
    });
  }

  /**
   * Spawns realistic multi-body airframe breakup when a missile is intercepted
   */
  spawnAirframeBreakup(position: THREE.Vector3, velocity: THREE.Vector3, isHypersonic: boolean = false) {
    const forward = velocity.clone().normalize();
    const speed = velocity.length();

    // 1. Heavy Warhead / Radome Nose Section
    const noseGeo = new THREE.ConeGeometry(0.55, 2.0, 8);
    noseGeo.rotateX(Math.PI / 2);
    const noseMesh = new THREE.Mesh(noseGeo, this.metalMat);
    this.debrisGroup.add(noseMesh);

    // Inherits forward velocity + slight outward ejection impulse
    const noseVel = velocity.clone().add(new THREE.Vector3((Math.random() - 0.5) * 20, Math.random() * 15, (Math.random() - 0.5) * 20));
    this.chunks.push({
      mesh: noseMesh,
      position: position.clone().addScaledVector(forward, 2.0),
      velocity: noseVel,
      angularVelocity: new THREE.Vector3(Math.random() * 8, Math.random() * 12, Math.random() * 8),
      type: 'WARHEAD',
      life: 0,
      maxLife: 8.0,
      burnIntensity: 0.4,
      mass: 45,
      drag: 0.985,
      bounces: 0
    });

    // 2. Mid-Body Fractured Fuel Tank (Venting burning propellant)
    const tankGeo = new THREE.CylinderGeometry(0.5, 0.45, 2.8, 8, 1, true);
    tankGeo.rotateX(Math.PI / 2);
    const tankMesh = new THREE.Mesh(tankGeo, this.charredMat);
    this.debrisGroup.add(tankMesh);

    const tankVel = velocity.clone().multiplyScalar(0.85).add(new THREE.Vector3((Math.random() - 0.5) * 45, Math.random() * 25 + 10, (Math.random() - 0.5) * 45));
    this.chunks.push({
      mesh: tankMesh,
      position: position.clone(),
      velocity: tankVel,
      angularVelocity: new THREE.Vector3(Math.random() * 14, Math.random() * 10, Math.random() * 14),
      type: 'TANK',
      life: 0,
      maxLife: 9.5,
      burnIntensity: 1.0, // Blazing solid propellant fire
      mass: 30,
      drag: 0.97,
      bounces: 0
    });

    // 3. Tail Fin Assembly (High aerodynamic drag tumble)
    const tailGroup = new THREE.Group();
    const tailTubeGeo = new THREE.CylinderGeometry(0.4, 0.48, 1.4, 8);
    tailTubeGeo.rotateX(Math.PI / 2);
    const tailTube = new THREE.Mesh(tailTubeGeo, this.metalMat);
    tailGroup.add(tailTube);

    // Attached mangled fins
    for (let i = 0; i < 3; i++) {
      const finGeo = new THREE.BoxGeometry(0.08, 1.2, 0.9);
      const fin = new THREE.Mesh(finGeo, this.charredMat);
      fin.rotation.z = (i * Math.PI * 2) / 3;
      fin.translateY(0.65);
      tailGroup.add(fin);
    }
    this.debrisGroup.add(tailGroup);

    const tailVel = velocity.clone().multiplyScalar(0.7).add(new THREE.Vector3((Math.random() - 0.5) * 35, (Math.random() - 0.5) * 20, (Math.random() - 0.5) * 35));
    this.chunks.push({
      mesh: tailGroup,
      position: position.clone().addScaledVector(forward, -2.0),
      velocity: tailVel,
      angularVelocity: new THREE.Vector3(Math.random() * 20, Math.random() * 22, Math.random() * 15),
      type: 'TAIL',
      life: 0,
      maxLife: 7.5,
      burnIntensity: 0.6,
      mass: 20,
      drag: 0.95,
      bounces: 0
    });

    // 4. Multiple Jagged Shrapnel Hull Plates
    const shrapnelCount = isHypersonic ? 6 : 4;
    for (let i = 0; i < shrapnelCount; i++) {
      const plateGeo = new THREE.BoxGeometry(0.06, 0.8 + Math.random() * 0.6, 1.2 + Math.random() * 0.8);
      const plateMesh = new THREE.Mesh(plateGeo, this.metalMat);
      this.debrisGroup.add(plateMesh);

      const ejectionAngle = (i * Math.PI * 2) / shrapnelCount + Math.random() * 0.4;
      const shrapnelVel = velocity.clone().multiplyScalar(0.6).add(new THREE.Vector3(
        Math.cos(ejectionAngle) * (50 + Math.random() * 40),
        Math.random() * 30 + 5,
        Math.sin(ejectionAngle) * (50 + Math.random() * 40)
      ));

      this.chunks.push({
        mesh: plateMesh,
        position: position.clone().add(new THREE.Vector3((Math.random() - 0.5) * 3, (Math.random() - 0.5) * 3, (Math.random() - 0.5) * 3)),
        velocity: shrapnelVel,
        angularVelocity: new THREE.Vector3(Math.random() * 25, Math.random() * 25, Math.random() * 25),
        type: 'SHRAPNEL',
        life: 0,
        maxLife: 6.0,
        burnIntensity: 0.3,
        mass: 8,
        drag: 0.93,
        bounces: 0
      });
    }
  }

  update(delta: number, onEmitSmoke?: (pos: THREE.Vector3, vel: THREE.Vector3) => void) {
    const gravity = 38.0;

    for (let i = this.chunks.length - 1; i >= 0; i--) {
      const chunk = this.chunks[i];
      chunk.life += delta;

      if (chunk.life >= chunk.maxLife) {
        this.debrisGroup.remove(chunk.mesh);
        if (chunk.mesh instanceof THREE.Mesh) {
          chunk.mesh.geometry.dispose();
        } else {
          chunk.mesh.traverse(c => {
            if (c instanceof THREE.Mesh) c.geometry.dispose();
          });
        }
        this.chunks.splice(i, 1);
        continue;
      }

      // Ballistic physics integration: drag and gravity
      chunk.velocity.multiplyScalar(Math.pow(chunk.drag, delta * 60));
      chunk.velocity.y -= gravity * delta;
      chunk.position.addScaledVector(chunk.velocity, delta);

      // Rotational tumbling
      chunk.mesh.position.copy(chunk.position);
      chunk.mesh.rotation.x += chunk.angularVelocity.x * delta;
      chunk.mesh.rotation.y += chunk.angularVelocity.y * delta;
      chunk.mesh.rotation.z += chunk.angularVelocity.z * delta;

      // Ground collision and restitution bounce at y <= 0.6
      if (chunk.position.y <= 0.6) {
        chunk.position.y = 0.6;
        if (chunk.velocity.y < -3.0) {
          chunk.velocity.y = -chunk.velocity.y * 0.35; // Restitution
          chunk.velocity.x *= 0.65; // Ground friction
          chunk.velocity.z *= 0.65;
          chunk.angularVelocity.multiplyScalar(0.6);
          chunk.bounces++;
        } else {
          chunk.velocity.set(0, 0, 0);
          chunk.angularVelocity.set(0, 0, 0);
        }
      }

      // Sputtering solid propellant smoke trail for burning tank chunk
      if (chunk.burnIntensity > 0.3 && chunk.life < chunk.maxLife * 0.7 && onEmitSmoke && Math.random() < 0.6) {
        onEmitSmoke(chunk.position, chunk.velocity);
      }
    }
  }

  dispose() {
    for (const chunk of this.chunks) {
      this.debrisGroup.remove(chunk.mesh);
      if (chunk.mesh instanceof THREE.Mesh) {
        chunk.mesh.geometry.dispose();
      }
    }
    this.scene.remove(this.debrisGroup);
    this.metalMat.dispose();
    this.charredMat.dispose();
    this.flameCoreMat.dispose();
  }
}
