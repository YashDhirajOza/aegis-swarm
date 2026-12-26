import * as THREE from 'three';

interface RibbonNode {
  position: THREE.Vector3;
  right: THREE.Vector3;
  timestamp: number;
  width: number;
}

export class RibbonTrail {
  scene: THREE.Scene;
  maxPoints: number;
  ribbonLifetime: number; // in seconds
  color: THREE.Color;

  private nodes: RibbonNode[] = [];
  private mesh: THREE.Mesh;
  private geometry: THREE.BufferGeometry;
  private material: THREE.MeshBasicMaterial;

  private positions: Float32Array;
  private colors: Float32Array;
  private uvs: Float32Array;

  constructor(
    scene: THREE.Scene,
    maxPoints: number = 60,
    lifetime: number = 1.2,
    color: number = 0xff6622,
    initialWidth: number = 2.0
  ) {
    this.scene = scene;
    this.maxPoints = maxPoints;
    this.ribbonLifetime = lifetime;
    this.color = new THREE.Color(color);

    // Each node generates 2 vertices for a continuous triangle strip
    const vertexCount = maxPoints * 2;
    this.positions = new Float32Array(vertexCount * 3);
    this.colors = new Float32Array(vertexCount * 3);
    this.uvs = new Float32Array(vertexCount * 2);

    this.geometry = new THREE.BufferGeometry();
    this.geometry.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
    this.geometry.setAttribute('color', new THREE.BufferAttribute(this.colors, 3));
    this.geometry.setAttribute('uv', new THREE.BufferAttribute(this.uvs, 2));

    // Indices for triangle quad strip
    const indexCount = (maxPoints - 1) * 6;
    const indices = new Uint16Array(indexCount);
    let idx = 0;
    for (let i = 0; i < maxPoints - 1; i++) {
      const v0 = i * 2;
      const v1 = i * 2 + 1;
      const v2 = (i + 1) * 2;
      const v3 = (i + 1) * 2 + 1;

      // Two triangles per segment
      indices[idx++] = v0;
      indices[idx++] = v1;
      indices[idx++] = v2;

      indices[idx++] = v1;
      indices[idx++] = v3;
      indices[idx++] = v2;
    }
    this.geometry.setIndex(new THREE.BufferAttribute(indices, 1));

    this.material = new THREE.MeshBasicMaterial({
      vertexColors: true,
      side: THREE.DoubleSide,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    this.mesh = new THREE.Mesh(this.geometry, this.material);
    this.mesh.frustumCulled = false;
    this.scene.add(this.mesh);
  }

  addNode(pos: THREE.Vector3, forward: THREE.Vector3, up: THREE.Vector3 = new THREE.Vector3(0, 1, 0), width: number = 2.2) {
    const now = performance.now() * 0.001;
    const right = new THREE.Vector3().crossVectors(forward.clone().normalize(), up).normalize();
    if (right.lengthSq() < 0.001) {
      right.set(1, 0, 0);
    }

    // Add new node at head
    this.nodes.unshift({
      position: pos.clone(),
      right,
      timestamp: now,
      width
    });

    if (this.nodes.length > this.maxPoints) {
      this.nodes.pop();
    }
  }

  update(currentTimeSec: number) {
    // Prune expired nodes
    while (this.nodes.length > 0 && currentTimeSec - this.nodes[this.nodes.length - 1].timestamp > this.ribbonLifetime) {
      this.nodes.pop();
    }

    const count = this.nodes.length;
    if (count < 2) {
      this.geometry.setDrawRange(0, 0);
      return;
    }

    for (let i = 0; i < count; i++) {
      const node = this.nodes[i];
      const age = currentTimeSec - node.timestamp;
      const progress = Math.min(1.0, Math.max(0, age / this.ribbonLifetime)); // 0 at head, 1 at tail
      const alpha = Math.max(0, (1.0 - progress) * (1.0 - progress)); // Quadratic fade
      const currentWidth = node.width * (1.0 + progress * 1.5);

      // Left vertex
      const leftPos = node.position.clone().addScaledVector(node.right, currentWidth * 0.5);
      const rightPos = node.position.clone().addScaledVector(node.right, -currentWidth * 0.5);

      const iLeft = i * 2;
      const iRight = i * 2 + 1;

      // Position
      this.positions[iLeft * 3] = leftPos.x;
      this.positions[iLeft * 3 + 1] = leftPos.y;
      this.positions[iLeft * 3 + 2] = leftPos.z;

      this.positions[iRight * 3] = rightPos.x;
      this.positions[iRight * 3 + 1] = rightPos.y;
      this.positions[iRight * 3 + 2] = rightPos.z;

      // Color with alpha fade
      const r = this.color.r * alpha;
      const g = this.color.g * alpha;
      const b = this.color.b * alpha;

      this.colors[iLeft * 3] = r;
      this.colors[iLeft * 3 + 1] = g;
      this.colors[iLeft * 3 + 2] = b;

      this.colors[iRight * 3] = r;
      this.colors[iRight * 3 + 1] = g;
      this.colors[iRight * 3 + 2] = b;

      // UVs
      this.uvs[iLeft * 2] = 0;
      this.uvs[iLeft * 2 + 1] = progress;

      this.uvs[iRight * 2] = 1;
      this.uvs[iRight * 2 + 1] = progress;
    }

    this.geometry.attributes.position.needsUpdate = true;
    this.geometry.attributes.color.needsUpdate = true;
    this.geometry.attributes.uv.needsUpdate = true;
    this.geometry.setDrawRange(0, (count - 1) * 6);
  }

  dispose() {
    this.scene.remove(this.mesh);
    this.geometry.dispose();
    this.material.dispose();
  }
}
