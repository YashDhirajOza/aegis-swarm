import * as THREE from 'three';

export class AtmosphereManager {
  scene: THREE.Scene;

  // Sky dome with Rayleigh & Mie twilight atmospheric scattering
  skyMesh: THREE.Mesh;
  skyMaterial: THREE.ShaderMaterial;

  // Volumetric cloud layer
  cloudGroup: THREE.Group;
  cloudMaterial: THREE.ShaderMaterial;
  private clouds: THREE.Mesh[] = [];

  // Rocket exhaust cloud transillumination light
  cloudIlluminationLight: THREE.PointLight;

  // Sun orientation (Golden hour / Dusk low on western horizon)
  sunPosition: THREE.Vector3 = new THREE.Vector3(-1800, 220, -1200);

  constructor(scene: THREE.Scene) {
    this.scene = scene;

    // 1. Physically Based Twilight Sky Shader
    const skyGeo = new THREE.SphereGeometry(3200, 48, 32);
    this.skyMaterial = new THREE.ShaderMaterial({
      uniforms: {
        uSunPosition: { value: this.sunPosition.clone().normalize() },
        uTime: { value: 0 },
        uAtmosphereIntensity: { value: 1.0 }
      },
      vertexShader: `
        varying vec3 vWorldPosition;
        void main() {
          vec4 worldPos = modelMatrix * vec4(position, 1.0);
          vWorldPosition = worldPos.xyz;
          gl_Position = projectionMatrix * viewMatrix * worldPos;
        }
      `,
      fragmentShader: `
        uniform vec3 uSunPosition;
        uniform float uTime;
        uniform float uAtmosphereIntensity;
        varying vec3 vWorldPosition;

        void main() {
          vec3 dir = normalize(vWorldPosition);
          float elevation = clamp(dir.y, 0.0, 1.0);

          // Rayleigh scattering gradient (Deep indigo zenith -> warm amber/crimson twilight horizon)
          vec3 zenithColor = vec3(0.015, 0.035, 0.08);   // Deep space indigo
          vec3 midSkyColor = vec3(0.08, 0.14, 0.28);     // Twilight blue
          vec3 horizonDusk = vec3(0.42, 0.16, 0.08);     // Crimson dusk band
          vec3 sunsetGlow  = vec3(0.95, 0.45, 0.12);     // Golden sunset radiance

          // Altitude color mixing
          vec3 skyColor = mix(midSkyColor, zenithColor, pow(elevation, 0.5));
          if (elevation < 0.25) {
            float hFactor = elevation / 0.25;
            skyColor = mix(horizonDusk, midSkyColor, pow(hFactor, 1.4));
          }

          // Sun disc & Mie forward scattering glow (Soft, natural, no bloom blowout)
          float sunCos = dot(dir, uSunPosition);
          if (sunCos > 0.0) {
            float sunGlow = pow(sunCos, 16.0) * 0.35;
            float sunDisc = smoothstep(0.9985, 0.9998, sunCos) * 0.9;
            skyColor += sunsetGlow * sunGlow + vec3(1.0, 0.9, 0.7) * sunDisc;
          }

          // Subtle upper-atmosphere star twinkling through twilight
          float stars = 0.0;
          if (elevation > 0.35) {
            float p = sin(dir.x * 240.0) * cos(dir.z * 240.0) * sin(dir.y * 180.0);
            if (p > 0.985) {
              stars = pow((p - 0.985) / 0.015, 2.0) * (0.6 + 0.4 * sin(uTime * 4.0 + dir.x * 50.0));
            }
          }

          gl_FragColor = vec4(clamp(skyColor + vec3(stars), 0.0, 1.0), 1.0);
        }
      `,
      side: THREE.BackSide,
      depthWrite: false
    });

    this.skyMesh = new THREE.Mesh(skyGeo, this.skyMaterial);
    this.scene.add(this.skyMesh);

    // 2. Volumetric Cloud Deck Layer (Altitude 480m - 620m)
    this.cloudGroup = new THREE.Group();
    this.scene.add(this.cloudGroup);

    this.cloudMaterial = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uSunPosition: { value: this.sunPosition.clone().normalize() },
        uExhaustLightPos: { value: new THREE.Vector3(0, -9999, 0) },
        uExhaustIntensity: { value: 0.0 }
      },
      vertexShader: `
        varying vec3 vWorldPosition;
        varying vec2 vUv;
        void main() {
          vUv = uv;
          vec4 worldPos = modelMatrix * vec4(position, 1.0);
          vWorldPosition = worldPos.xyz;
          gl_Position = projectionMatrix * viewMatrix * worldPos;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform vec3 uSunPosition;
        uniform vec3 uExhaustLightPos;
        uniform float uExhaustIntensity;
        varying vec3 vWorldPosition;
        varying vec2 vUv;

        // Procedural fractional noise for soft cloud billows
        float hash(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
        }

        float noise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          vec2 u = f * f * (3.0 - 2.0 * f);
          return mix(mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
                     mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
        }

        float fbm(vec2 p) {
          float v = 0.0;
          float a = 0.5;
          for (int i = 0; i < 4; i++) {
            v += a * noise(p);
            p *= 2.05;
            a *= 0.5;
          }
          return v;
        }

        void main() {
          vec2 uv = vWorldPosition.xz * 0.0008 + vec2(uTime * 0.003, 0.0);
          float density = fbm(uv * 3.0);
          float cloudMask = smoothstep(0.42, 0.72, density);

          if (cloudMask <= 0.01) discard;

          // Dusk twilight scattering on cloud base
          vec3 cloudBase = vec3(0.06, 0.09, 0.16);
          vec3 cloudSunRim = vec3(0.75, 0.35, 0.12);
          vec3 col = mix(cloudBase, cloudSunRim, pow(density, 2.0) * 0.5);

          // Transillumination from penetrating rocket exhausts
          float distToRocket = distance(vWorldPosition, uExhaustLightPos);
          if (distToRocket < 250.0 && uExhaustIntensity > 0.0) {
            float lightGlow = exp(-distToRocket / 65.0) * uExhaustIntensity;
            col += vec3(0.9, 0.55, 0.2) * lightGlow * 1.2;
            cloudMask = clamp(cloudMask + lightGlow * 0.25, 0.0, 0.6);
          }

          gl_FragColor = vec4(clamp(col, 0.0, 1.0), cloudMask * 0.28);
        }
      `,
      transparent: true,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.NormalBlending
    });

    const cloudPlaneGeo = new THREE.PlaneGeometry(4200, 4200, 16, 16);
    cloudPlaneGeo.rotateX(-Math.PI / 2);
    const cloudPlane = new THREE.Mesh(cloudPlaneGeo, this.cloudMaterial);
    cloudPlane.position.y = 1100;
    this.cloudGroup.add(cloudPlane);

    // Dynamic point light for cloud penetration
    this.cloudIlluminationLight = new THREE.PointLight(0xff7722, 0, 450);
    this.cloudIlluminationLight.position.set(0, 520, 0);
    this.scene.add(this.cloudIlluminationLight);
  }

  update(
    currentTimeSec: number,
    missiles: { position: THREE.Vector3; type: string; mach: number }[]
  ) {
    this.skyMaterial.uniforms.uTime.value = currentTimeSec;
    this.cloudMaterial.uniforms.uTime.value = currentTimeSec;

    // Detect if any rocket is piercing through the cloud deck altitude (y ~ 500-600m)
    let closestToCloud: THREE.Vector3 | null = null;
    let maxIllumination = 0;

    for (const m of missiles) {
      const altDist = Math.abs(m.position.y - 520);
      if (altDist < 120) {
        const intensity = (1.0 - altDist / 120) * (m.mach > 3.0 ? 1.5 : 1.0);
        if (intensity > maxIllumination) {
          maxIllumination = intensity;
          closestToCloud = m.position;
        }
      }
    }

    if (closestToCloud && maxIllumination > 0.05) {
      this.cloudMaterial.uniforms.uExhaustLightPos.value.copy(closestToCloud);
      this.cloudMaterial.uniforms.uExhaustIntensity.value = maxIllumination;
      this.cloudIlluminationLight.position.copy(closestToCloud);
      this.cloudIlluminationLight.intensity = maxIllumination * 3.5;
    } else {
      this.cloudMaterial.uniforms.uExhaustIntensity.value = 0.0;
      this.cloudIlluminationLight.intensity = 0.0;
    }
  }

  dispose() {
    this.scene.remove(this.skyMesh);
    this.skyMesh.geometry.dispose();
    this.skyMaterial.dispose();

    this.scene.remove(this.cloudGroup);
    this.cloudMaterial.dispose();
    this.scene.remove(this.cloudIlluminationLight);
  }
}
