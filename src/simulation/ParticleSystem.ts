import * as THREE from 'three';

interface Particle {
  position: THREE.Vector3;
  velocity: THREE.Vector3;
  color: THREE.Color;
  size: number;
  alpha: number;
  life: number;
  maxLife: number;
  type: 'FLAME' | 'SMOKE' | 'SPARK' | 'DEBRIS' | 'DRONE_TRAIL';
  bounces?: number;
}

interface ScorchDecal {
  mesh: THREE.Mesh;
  age: number;
  maxAge: number;
}

export class ParticleSystem {
  scene: THREE.Scene;
  maxParticles: number = 4000;
  particles: Particle[] = [];

  // Three.js visual objects
  private geometry: THREE.BufferGeometry;
  private material: THREE.PointsMaterial;
  private points: THREE.Points;

  private positions: Float32Array;
  private colors: Float32Array;
  private sizes: Float32Array;

  // Shockwave meshes for cinematic explosions
  private shockwaves: { mesh: THREE.Mesh; scale: number; maxScale: number; alpha: number }[] = [];

  // Ground Scorched Blast Decals
  private scorchDecals: ScorchDecal[] = [];
  private decalGroup: THREE.Group;

  constructor(scene: THREE.Scene) {
    this.scene = scene;

    this.decalGroup = new THREE.Group();
    this.scene.add(this.decalGroup);

    this.geometry = new THREE.BufferGeometry();
    this.positions = new Float32Array(this.maxParticles * 3);
    this.colors = new Float32Array(this.maxParticles * 3);
    this.sizes = new Float32Array(this.maxParticles);

    this.geometry.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
    this.geometry.setAttribute('color', new THREE.BufferAttribute(this.colors, 3));
    this.geometry.setAttribute('size', new THREE.BufferAttribute(this.sizes, 1));

    // High quality procedural particle texture with radial glow falloff
    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 64;
    const ctx = canvas.getContext('2d')!;
    const grad = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.3, 'rgba(255,240,200,0.85)');
    grad.addColorStop(0.7, 'rgba(255,100,50,0.35)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 64);
    const particleTexture = new THREE.CanvasTexture(canvas);

    this.material = new THREE.PointsMaterial({
      size: 8,
      vertexColors: true,
      transparent: true,
      opacity: 0.95,
      map: particleTexture,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      sizeAttenuation: true
    });

    this.points = new THREE.Points(this.geometry, this.material);
    this.points.frustumCulled = false;
    this.scene.add(this.points);
  }

  emitMissileTrail(position: THREE.Vector3, velocity: THREE.Vector3, isHypersonic: boolean = false) {
    const flameCount = isHypersonic ? 3 : 2;
    for (let i = 0; i < flameCount; i++) {
      if (this.particles.length >= this.maxParticles) break;
      const spread = isHypersonic ? 0.8 : 0.4;
      const pVel = velocity.clone().normalize().multiplyScalar(-32 - Math.random() * 20);
      pVel.x += (Math.random() - 0.5) * spread * 10;
      pVel.y += (Math.random() - 0.5) * spread * 10;
      pVel.z += (Math.random() - 0.5) * spread * 10;

      const pPos = position.clone().addScaledVector(velocity.clone().normalize(), -2.5);

      this.particles.push({
        position: pPos,
        velocity: pVel,
        color: isHypersonic ? new THREE.Color(0.2, 0.85, 1.0) : new THREE.Color(1.0, 0.65, 0.15),
        size: isHypersonic ? 7.5 : 5.8,
        alpha: 1.0,
        life: 0,
        maxLife: 0.18 + Math.random() * 0.1,
        type: 'FLAME'
      });
    }

    if (Math.random() < 0.85 && this.particles.length < this.maxParticles) {
      const smokeOffset = new THREE.Vector3(
        (Math.random() - 0.5) * 1.5,
        (Math.random() - 0.5) * 1.5,
        (Math.random() - 0.5) * 1.5
      );
      this.particles.push({
        position: position.clone().add(smokeOffset),
        velocity: new THREE.Vector3((Math.random() - 0.5) * 3, Math.random() * 2.5, (Math.random() - 0.5) * 3),
        color: new THREE.Color(0.5, 0.52, 0.58),
        size: 8.5,
        alpha: 0.45,
        life: 0,
        maxLife: 0.95 + Math.random() * 0.6,
        type: 'SMOKE'
      });
    }
  }

  emitDroneTrail(position: THREE.Vector3, velocity: THREE.Vector3, isEngaging: boolean = false) {
    if (Math.random() < 0.45 && this.particles.length < this.maxParticles) {
      const pPos = position.clone().addScaledVector(velocity.clone().normalize(), -1.2);
      this.particles.push({
        position: pPos,
        velocity: velocity.clone().normalize().multiplyScalar(-12),
        color: isEngaging ? new THREE.Color(0.0, 0.9, 1.0) : new THREE.Color(0.0, 1.0, 0.4),
        size: 3.8,
        alpha: 0.75,
        life: 0,
        maxLife: 0.28,
        type: 'DRONE_TRAIL'
      });
    }
  }

  createExplosion(position: THREE.Vector3, scale: number = 1.0, colorTheme: 'ORANGE' | 'CYAN' = 'ORANGE') {
    // 1. Burst of high-velocity spark fragments with bounce physics
    const sparkCount = Math.floor(75 * scale);
    for (let i = 0; i < sparkCount; i++) {
      if (this.particles.length >= this.maxParticles) break;

      const speed = (70 + Math.random() * 140) * scale;
      const angle1 = Math.random() * Math.PI * 2;
      const angle2 = (Math.random() - 0.3) * Math.PI * 0.5; // Bias slightly upward

      const vel = new THREE.Vector3(
        Math.cos(angle1) * Math.cos(angle2),
        Math.sin(angle2),
        Math.sin(angle1) * Math.cos(angle2)
      ).multiplyScalar(speed);

      const color = colorTheme === 'ORANGE' 
        ? new THREE.Color().setHSL(0.08 + Math.random() * 0.08, 1.0, 0.6 + Math.random() * 0.3)
        : new THREE.Color().setHSL(0.52 + Math.random() * 0.08, 1.0, 0.6 + Math.random() * 0.3);

      this.particles.push({
        position: position.clone(),
        velocity: vel,
        color: color,
        size: 6.5 * scale,
        alpha: 1.0,
        life: 0,
        maxLife: 0.8 + Math.random() * 0.6,
        type: 'SPARK',
        bounces: 0
      });
    }

    // 2. Dense expanding fireball core
    const coreCount = Math.floor(35 * scale);
    for (let i = 0; i < coreCount; i++) {
      if (this.particles.length >= this.maxParticles) break;
      const vel = new THREE.Vector3(
        (Math.random() - 0.5) * 30,
        (Math.random() - 0.5) * 30,
        (Math.random() - 0.5) * 30
      ).multiplyScalar(scale);

      this.particles.push({
        position: position.clone(),
        velocity: vel,
        color: colorTheme === 'ORANGE' ? new THREE.Color(1.0, 0.45, 0.05) : new THREE.Color(0.1, 0.75, 1.0),
        size: (14 + Math.random() * 16) * scale,
        alpha: 1.0,
        life: 0,
        maxLife: 0.55 + Math.random() * 0.3,
        type: 'FLAME'
      });
    }

    // 3. Shockwave ring mesh
    this.spawnShockwaveRing(position, 95 * scale, colorTheme);

    // 4. If near ground (y < 45m), spawn scorched blast decal
    if (position.y < 50) {
      this.spawnScorchDecal(new THREE.Vector3(position.x, 0.15, position.z), (18 + Math.random() * 14) * scale);
    }
  }

  private spawnShockwaveRing(position: THREE.Vector3, maxScale: number, colorTheme: 'ORANGE' | 'CYAN') {
    const ringGeo = new THREE.RingGeometry(0.5, 2.8, 36);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: colorTheme === 'ORANGE' ? 0xff7722 : 0x00e5ff,
      transparent: true,
      opacity: 0.95,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    const mesh = new THREE.Mesh(ringGeo, ringMat);
    mesh.position.copy(position);
    this.scene.add(mesh);

    this.shockwaves.push({
      mesh,
      scale: 1,
      maxScale,
      alpha: 1.0
    });
  }

  private spawnScorchDecal(pos: THREE.Vector3, radius: number) {
    // Keep max 12 scorched decals
    if (this.scorchDecals.length > 12) {
      const oldest = this.scorchDecals.shift();
      if (oldest) {
        this.decalGroup.remove(oldest.mesh);
        oldest.mesh.geometry.dispose();
        (oldest.mesh.material as THREE.Material).dispose();
      }
    }

    const decalGeo = new THREE.CircleGeometry(radius, 24);
    decalGeo.rotateX(-Math.PI / 2);

    const decalMat = new THREE.MeshBasicMaterial({
      color: 0x080c10, // Dark scorched soot
      transparent: true,
      opacity: 0.75,
      depthWrite: false
    });

    const mesh = new THREE.Mesh(decalGeo, decalMat);
    mesh.position.copy(pos);
    this.decalGroup.add(mesh);

    this.scorchDecals.push({
      mesh,
      age: 0,
      maxAge: 14.0 // Fades out over 14 seconds
    });
  }

  update(delta: number) {
    // 1. Update particles with ground bouncing physics
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += delta;

      if (p.life >= p.maxLife) {
        this.particles.splice(i, 1);
        continue;
      }

      const progress = p.life / p.maxLife;

      // Update position
      p.position.addScaledVector(p.velocity, delta);

      // Physics drag, gravity, and ground ricochet
      if (p.type === 'SPARK') {
        p.velocity.multiplyScalar(0.965); // air drag
        p.velocity.y -= 45 * delta; // gravity

        // Terrain collision & ricochet bounce at y <= 0.4
        if (p.position.y <= 0.4 && p.velocity.y < 0) {
          p.position.y = 0.4;
          p.velocity.y = -p.velocity.y * 0.42; // Restitution bounce
          p.velocity.x *= 0.68; // Ground friction
          p.velocity.z *= 0.68;
          p.bounces = (p.bounces || 0) + 1;
        }

        p.alpha = 1.0 - progress;
      } else if (p.type === 'SMOKE') {
        p.velocity.y += 4.5 * delta;
        p.size += 20 * delta;
        p.alpha = 0.45 * (1.0 - progress);
      } else if (p.type === 'FLAME') {
        p.size *= (1.0 - delta * 2.2);
        p.alpha = 1.0 - progress;
      } else if (p.type === 'DRONE_TRAIL') {
        p.alpha = 0.75 * (1.0 - progress);
      }
    }

    // 2. Sync to GPU Buffer Attributes
    let pIdx = 0;
    for (const p of this.particles) {
      if (pIdx >= this.maxParticles) break;

      const i3 = pIdx * 3;
      this.positions[i3] = p.position.x;
      this.positions[i3 + 1] = p.position.y;
      this.positions[i3 + 2] = p.position.z;

      this.colors[i3] = p.color.r * p.alpha;
      this.colors[i3 + 1] = p.color.g * p.alpha;
      this.colors[i3 + 2] = p.color.b * p.alpha;

      this.sizes[pIdx] = p.size;
      pIdx++;
    }

    for (let i = pIdx; i < this.maxParticles; i++) {
      this.sizes[i] = 0;
    }

    this.geometry.attributes.position.needsUpdate = true;
    this.geometry.attributes.color.needsUpdate = true;
    this.geometry.attributes.size.needsUpdate = true;
    this.geometry.setDrawRange(0, pIdx);

    // 3. Update shockwaves
    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.shockwaves[i];
      sw.scale += (sw.maxScale - sw.scale) * 12 * delta + 30 * delta;
      sw.alpha -= 1.9 * delta;

      if (sw.alpha <= 0 || sw.scale >= sw.maxScale) {
        this.scene.remove(sw.mesh);
        sw.mesh.geometry.dispose();
        (sw.mesh.material as THREE.Material).dispose();
        this.shockwaves.splice(i, 1);
      } else {
        sw.mesh.scale.set(sw.scale, sw.scale, sw.scale);
        (sw.mesh.material as THREE.MeshBasicMaterial).opacity = sw.alpha;
      }
    }

    // 4. Update Scorched Blast Decals
    for (let i = this.scorchDecals.length - 1; i >= 0; i--) {
      const decal = this.scorchDecals[i];
      decal.age += delta;

      if (decal.age >= decal.maxAge) {
        this.decalGroup.remove(decal.mesh);
        decal.mesh.geometry.dispose();
        (decal.mesh.material as THREE.Material).dispose();
        this.scorchDecals.splice(i, 1);
      } else {
        const remaining = 1.0 - (decal.age / decal.maxAge);
        (decal.mesh.material as THREE.MeshBasicMaterial).opacity = 0.75 * remaining;
      }
    }
  }

  dispose() {
    this.scene.remove(this.points);
    this.geometry.dispose();
    this.material.dispose();
    for (const sw of this.shockwaves) {
      this.scene.remove(sw.mesh);
      sw.mesh.geometry.dispose();
      (sw.mesh.material as THREE.Material).dispose();
    }
    for (const d of this.scorchDecals) {
      this.decalGroup.remove(d.mesh);
      d.mesh.geometry.dispose();
      (d.mesh.material as THREE.Material).dispose();
    }
    this.scene.remove(this.decalGroup);
  }
}
