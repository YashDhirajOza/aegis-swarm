import * as THREE from 'three';
import { DroneData } from '../simulation/types';

export class MeshDatalink {
  scene: THREE.Scene;
  maxLinks: number = 180;
  isEnabled: boolean = true;

  private lineSegments: THREE.LineSegments;
  private geometry: THREE.BufferGeometry;
  private material: THREE.LineBasicMaterial;

  private positions: Float32Array;
  private colors: Float32Array;

  // Packet pulse particles
  private packetPoints: THREE.Points;
  private packetGeo: THREE.BufferGeometry;
  private packetPositions: Float32Array;
  private packetProgress: Float32Array;

  constructor(scene: THREE.Scene) {
    this.scene = scene;

    const maxVertices = this.maxLinks * 2;
    this.positions = new Float32Array(maxVertices * 3);
    this.colors = new Float32Array(maxVertices * 3);

    this.geometry = new THREE.BufferGeometry();
    this.geometry.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
    this.geometry.setAttribute('color', new THREE.BufferAttribute(this.colors, 3));

    this.material = new THREE.LineBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.35,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    this.lineSegments = new THREE.LineSegments(this.geometry, this.material);
    this.lineSegments.frustumCulled = false;
    this.scene.add(this.lineSegments);

    // Dynamic Data Packet Pulses along Links
    const packetCount = 60;
    this.packetPositions = new Float32Array(packetCount * 3);
    this.packetProgress = new Float32Array(packetCount);
    for (let i = 0; i < packetCount; i++) {
      this.packetProgress[i] = Math.random();
    }

    this.packetGeo = new THREE.BufferGeometry();
    this.packetGeo.setAttribute('position', new THREE.BufferAttribute(this.packetPositions, 3));

    const packetMat = new THREE.PointsMaterial({
      size: 4.5,
      color: 0x00ffff,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    this.packetPoints = new THREE.Points(this.packetGeo, packetMat);
    this.packetPoints.frustumCulled = false;
    this.scene.add(this.packetPoints);
  }

  setEnabled(enabled: boolean) {
    this.isEnabled = enabled;
    this.lineSegments.visible = enabled;
    this.packetPoints.visible = enabled;
  }

  update(drones: DroneData[], timeSec: number) {
    if (!this.isEnabled || drones.length < 2) {
      this.geometry.setDrawRange(0, 0);
      this.packetGeo.setDrawRange(0, 0);
      return;
    }

    const maxDistance = 150; // RF communication envelope
    let linkCount = 0;
    const packetTargets: { start: THREE.Vector3; end: THREE.Vector3 }[] = [];

    // Calculate dynamic RF mesh links (k-nearest neighbors / distance threshold)
    for (let i = 0; i < drones.length; i++) {
      if (linkCount >= this.maxLinks) break;
      const d1 = drones[i];
      let neighbors = 0;

      for (let j = i + 1; j < drones.length; j++) {
        if (linkCount >= this.maxLinks || neighbors >= 3) break;
        const d2 = drones[j];
        const dist = d1.position.distanceTo(d2.position);

        if (dist < maxDistance) {
          const vIdx = linkCount * 6;

          // d1 position
          this.positions[vIdx] = d1.position.x;
          this.positions[vIdx + 1] = d1.position.y;
          this.positions[vIdx + 2] = d1.position.z;

          // d2 position
          this.positions[vIdx + 3] = d2.position.x;
          this.positions[vIdx + 4] = d2.position.y;
          this.positions[vIdx + 5] = d2.position.z;

          // Signal strength attenuation with distance
          const signal = (1.0 - dist / maxDistance);
          const isEngaging = d1.state === 'INTERCEPTING' || d2.state === 'INTERCEPTING';

          const r = isEngaging ? 0.0 : 0.0;
          const g = isEngaging ? 0.9 * signal : 0.6 * signal;
          const b = 1.0 * signal;

          this.colors[vIdx] = r;
          this.colors[vIdx + 1] = g;
          this.colors[vIdx + 2] = b;

          this.colors[vIdx + 3] = r;
          this.colors[vIdx + 4] = g;
          this.colors[vIdx + 5] = b;

          if (packetTargets.length < 60) {
            packetTargets.push({ start: d1.position, end: d2.position });
          }

          linkCount++;
          neighbors++;
        }
      }
    }

    this.geometry.attributes.position.needsUpdate = true;
    this.geometry.attributes.color.needsUpdate = true;
    this.geometry.setDrawRange(0, linkCount * 2);

    // Update animated RF data packet flow
    const pCount = Math.min(packetTargets.length, 60);
    for (let k = 0; k < pCount; k++) {
      this.packetProgress[k] = (this.packetProgress[k] + 0.018) % 1.0;
      const target = packetTargets[k];
      const pPos = new THREE.Vector3().lerpVectors(target.start, target.end, this.packetProgress[k]);

      this.packetPositions[k * 3] = pPos.x;
      this.packetPositions[k * 3 + 1] = pPos.y;
      this.packetPositions[k * 3 + 2] = pPos.z;
    }

    this.packetGeo.attributes.position.needsUpdate = true;
    this.packetGeo.setDrawRange(0, pCount);
  }

  dispose() {
    this.scene.remove(this.lineSegments);
    this.geometry.dispose();
    this.material.dispose();

    this.scene.remove(this.packetPoints);
    this.packetGeo.dispose();
    (this.packetPoints.material as THREE.Material).dispose();
  }
}
