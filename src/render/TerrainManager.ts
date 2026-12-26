import * as THREE from 'three';

export type TerrainTheme = 'LATTICE_TACTICAL' | 'DESERT_PROVING_GROUND' | 'CYBER_MATRIX_GRID';

export class TerrainManager {
  scene: THREE.Scene;
  terrainMesh: THREE.Mesh;
  terrainGeometry: THREE.PlaneGeometry;
  tacticalMaterial: THREE.ShaderMaterial;
  tarmacMesh: THREE.Mesh;
  defenseRingsGroup: THREE.Group;
  theme: TerrainTheme = 'LATTICE_TACTICAL';

  constructor(scene: THREE.Scene) {
    this.scene = scene;

    // 1. Procedural Geospatial Topography (3800m x 3800m, 128x128 resolution)
    const size = 3800;
    const segments = 128;
    this.terrainGeometry = new THREE.PlaneGeometry(size, size, segments, segments);
    this.terrainGeometry.rotateX(-Math.PI / 2);

    const posAttr = this.terrainGeometry.attributes.position;
    const vertex = new THREE.Vector3();

    for (let i = 0; i < posAttr.count; i++) {
      vertex.fromBufferAttribute(posAttr, i);
      const x = vertex.x;
      const z = vertex.z;
      const distFromCenter = Math.hypot(x, z);

      // Central defense command plateau (flat radius 260m)
      if (distFromCenter < 260) {
        vertex.y = 0.5;
      } else {
        const transition = Math.min(1.0, (distFromCenter - 260) / 380);
        // Geospatial ridges, hills, and riverbed canyons
        const lowDunes = Math.sin(x * 0.0028) * Math.cos(z * 0.0025) * 28.0;
        const mountainRidges = Math.sin(x * 0.0012 + 1.4) * Math.cos(z * 0.0014 + 0.9) * 95.0;
        const canyonCut = Math.abs(Math.sin(x * 0.0035 + z * 0.0028)) * 32.0;

        vertex.y = Math.max(0.5, (lowDunes + mountainRidges - canyonCut) * transition);
      }
      posAttr.setXYZ(i, vertex.x, vertex.y, vertex.z);
    }
    this.terrainGeometry.computeVertexNormals();

    // 2. Anduril Lattice / Modern Defense C2 Shader
    // High-contrast dark tactical slate with glowing elevation contour lines
    this.tacticalMaterial = new THREE.ShaderMaterial({
      uniforms: {
        uSunDirection: { value: new THREE.Vector3(-0.7, 0.45, -0.5).normalize() },
        uBaseColor: { value: new THREE.Color(0x0c131a) },       // Dark tactical slate
        uSlopeRockColor: { value: new THREE.Color(0x16202c) },  // Mountain rock
        uContourColor: { value: new THREE.Color(0x00c8e6) },    // Glowing cyan elevation contour
        uGridColor: { value: new THREE.Color(0x004466) },       // Tactical sector grid
        uContourSpacing: { value: 35.0 }                        // Contour line every 35m
      },
      vertexShader: `
        varying vec3 vWorldPosition;
        varying vec3 vNormal;
        varying float vElevation;

        void main() {
          vNormal = normalize(normalMatrix * normal);
          vec4 worldPos = modelMatrix * vec4(position, 1.0);
          vWorldPosition = worldPos.xyz;
          vElevation = position.y;
          gl_Position = projectionMatrix * viewMatrix * worldPos;
        }
      `,
      fragmentShader: `
        uniform vec3 uSunDirection;
        uniform vec3 uBaseColor;
        uniform vec3 uSlopeRockColor;
        uniform vec3 uContourColor;
        uniform vec3 uGridColor;
        uniform float uContourSpacing;

        varying vec3 vWorldPosition;
        varying vec3 vNormal;
        varying float vElevation;

        void main() {
          vec3 n = normalize(vNormal);
          float slope = 1.0 - n.y; // 0 = flat, 1 = steep cliff

          // Directional rim and ambient lighting (clear, crisp, no pitch-black void)
          float nDotL = max(0.0, dot(n, uSunDirection));
          float ambient = 0.55; // Generous ambient so terrain is always legible

          // Base terrain color gradient (slate flat plains -> rugged ridge rock)
          vec3 terrainColor = mix(uBaseColor, uSlopeRockColor, smoothstep(0.15, 0.6, slope));

          // Topographic Elevation Contour Lines (Lattice C2 Style)
          float contour = fract(vElevation / uContourSpacing);
          float contourLine = smoothstep(0.04, 0.0, contour) + smoothstep(0.96, 1.0, contour);
          contourLine *= smoothstep(4.0, 15.0, vElevation); // Don't draw on flat base plateau

          // Secondary minor tactical grid
          vec2 gridUv = fract(vWorldPosition.xz / 120.0);
          float gridLine = step(0.985, gridUv.x) + step(0.985, gridUv.y);

          // Atmospheric horizon fog falloff
          float dist = length(vWorldPosition.xz);
          float fog = smoothstep(1400.0, 3400.0, dist);

          vec3 litColor = terrainColor * (nDotL * 0.9 + ambient);
          litColor += uContourColor * contourLine * 0.45;
          litColor += uGridColor * gridLine * 0.25;

          // Blend into twilight horizon
          vec3 horizonFogColor = vec3(0.04, 0.08, 0.14);
          vec3 finalColor = mix(litColor, horizonFogColor, fog * 0.75);

          gl_FragColor = vec4(finalColor, 1.0);
        }
      `,
      side: THREE.FrontSide
    });

    this.terrainMesh = new THREE.Mesh(this.terrainGeometry, this.tacticalMaterial);
    this.terrainMesh.receiveShadow = true;
    this.scene.add(this.terrainMesh);

    // 3. Concrete Citadel Launch Tarmac with Runway Markings
    this.tarmacMesh = this.createMilitaryTarmac();
    this.scene.add(this.tarmacMesh);

    // 4. Defense Sector Concentric Range Rings (MIL-STD C2 Envelopes)
    this.defenseRingsGroup = new THREE.Group();
    this.scene.add(this.defenseRingsGroup);
    this.createDefenseSectors();
  }

  /**
   * Concentric Military Defense Rings (Point Defense 150m, Swarm Zone 450m, Early Warning 850m)
   */
  private createDefenseSectors() {
    const sectors = [
      { r: 150, color: 0x00ff88, label: 'CIWS POINT DEFENSE' },
      { r: 450, color: 0x00e5ff, label: 'SWARM ENGAGEMENT ENVELOPE' },
      { r: 850, color: 0xffaa00, label: 'AESA EARLY WARNING RADAR' }
    ];

    sectors.forEach(s => {
      // Ring
      const ringGeo = new THREE.RingGeometry(s.r - 0.75, s.r + 0.75, 96);
      ringGeo.rotateX(-Math.PI / 2);
      const ringMat = new THREE.MeshBasicMaterial({
        color: s.color,
        transparent: true,
        opacity: 0.45,
        side: THREE.DoubleSide
      });
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.position.y = 0.8;
      this.defenseRingsGroup.add(ring);
    });

    // Cardinal Azimuth Radials (000°, 090°, 180°, 270°)
    const lineMat = new THREE.LineBasicMaterial({
      color: 0x00e5ff,
      transparent: true,
      opacity: 0.25
    });

    for (let i = 0; i < 4; i++) {
      const angle = (i * Math.PI) / 2;
      const points = [
        new THREE.Vector3(Math.cos(angle) * 150, 0.8, Math.sin(angle) * 150),
        new THREE.Vector3(Math.cos(angle) * 880, 0.8, Math.sin(angle) * 880)
      ];
      const geo = new THREE.BufferGeometry().setFromPoints(points);
      const line = new THREE.Line(geo, lineMat);
      this.defenseRingsGroup.add(line);
    }
  }

  /**
   * Hardened Base Citadel Tarmac with Runway & Landing Helipad
   */
  private createMilitaryTarmac(): THREE.Mesh {
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 1024;
    const ctx = canvas.getContext('2d')!;

    // Dark military pavement
    ctx.fillStyle = '#182028';
    ctx.fillRect(0, 0, 1024, 1024);

    // Concrete slab expansion joints
    ctx.strokeStyle = '#0e141a';
    ctx.lineWidth = 3;
    for (let i = 0; i <= 1024; i += 128) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, 1024);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(1024, i);
      ctx.stroke();
    }

    // Yellow hazard caution border
    ctx.strokeStyle = '#e6a817';
    ctx.lineWidth = 10;
    ctx.strokeRect(40, 40, 944, 944);

    // Concentric drone launch circle
    ctx.strokeStyle = 'rgba(0, 229, 255, 0.6)';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(512, 512, 380, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.4)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(512, 512, 240, 0, Math.PI * 2);
    ctx.stroke();

    // Central UAV Launch Crosshairs
    ctx.strokeStyle = '#00ff88';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(512, 80);
    ctx.lineTo(512, 944);
    ctx.moveTo(80, 512);
    ctx.lineTo(944, 512);
    ctx.stroke();

    const tarmacTex = new THREE.CanvasTexture(canvas);

    const tarmacGeo = new THREE.CircleGeometry(250, 48);
    tarmacGeo.rotateX(-Math.PI / 2);

    const tarmacMat = new THREE.MeshStandardMaterial({
      map: tarmacTex,
      roughness: 0.75,
      metalness: 0.25,
      side: THREE.DoubleSide
    });

    const mesh = new THREE.Mesh(tarmacGeo, tarmacMat);
    mesh.position.y = 0.6;
    mesh.receiveShadow = true;
    return mesh;
  }

  toggleTheme(): TerrainTheme {
    return 'LATTICE_TACTICAL';
  }

  dispose() {
    this.scene.remove(this.terrainMesh);
    this.terrainGeometry.dispose();
    this.tacticalMaterial.dispose();
    this.scene.remove(this.tarmacMesh);
    this.scene.remove(this.defenseRingsGroup);
  }
}
