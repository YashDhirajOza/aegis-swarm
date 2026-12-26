import * as THREE from 'three';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';

export const FLIRShader = {
  uniforms: {
    tDiffuse: { value: null },
    uEnabled: { value: 0.0 }, // 0.0 = off, 1.0 = on
    uTime: { value: 0.0 },
    uThermalMode: { value: 0 } // 0 = White-Hot, 1 = Ironbow
  },

  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,

  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform float uEnabled;
    uniform float uTime;
    uniform int uThermalMode;
    varying vec2 vUv;

    // Pseudo-random noise
    float rand(vec2 co) {
      return fract(sin(dot(co.xy ,vec2(12.9898,78.233))) * 43758.5453);
    }

    // Ironbow thermal palette gradient
    vec3 ironbow(float t) {
      t = clamp(t, 0.0, 1.0);
      vec3 c1 = vec3(0.02, 0.02, 0.15); // Cold Dark Blue
      vec3 c2 = vec3(0.45, 0.05, 0.55); // Purple
      vec3 c3 = vec3(0.85, 0.20, 0.10); // Red-Orange
      vec3 c4 = vec3(0.98, 0.85, 0.20); // Warm Yellow
      vec3 c5 = vec3(1.0, 1.0, 1.0);    // White-Hot Core

      if (t < 0.25) return mix(c1, c2, t / 0.25);
      if (t < 0.50) return mix(c2, c3, (t - 0.25) / 0.25);
      if (t < 0.75) return mix(c3, c4, (t - 0.50) / 0.25);
      return mix(c4, c5, (t - 0.75) / 0.25);
    }

    void main() {
      vec4 baseColor = texture2D(tDiffuse, vUv);

      if (uEnabled < 0.5) {
        gl_FragColor = baseColor;
        return;
      }

      // Calculate thermal luminance intensity
      float lum = dot(baseColor.rgb, vec3(0.299, 0.587, 0.114));

      // Boost heat sources (bright rocket plumes and thrusters glow brighter)
      float heat = pow(lum * 1.35, 1.6);

      // Micro thermal sensor noise
      float noise = (rand(vUv + fract(uTime * 10.0)) - 0.5) * 0.035;
      heat = clamp(heat + noise, 0.0, 1.0);

      vec3 thermalColor;
      if (uThermalMode == 1) {
        // Ironbow thermal spectrum
        thermalColor = ironbow(heat);
      } else {
        // White-Hot FLIR (charcoal cold background, white-hot heat emitters)
        vec3 coldSky = vec3(0.04, 0.07, 0.09);
        vec3 midTone = vec3(0.35, 0.42, 0.48);
        vec3 whiteHot = vec3(1.0, 0.98, 0.92);

        if (heat < 0.3) {
          thermalColor = mix(coldSky, midTone, heat / 0.3);
        } else {
          thermalColor = mix(midTone, whiteHot, (heat - 0.3) / 0.7);
        }
      }

      // Subtle sensor scanlines
      float scanline = sin(vUv.y * 600.0) * 0.04;
      thermalColor -= scanline;

      gl_FragColor = vec4(thermalColor, baseColor.a);
    }
  `
};

export class FLIRPass {
  pass: ShaderPass;
  private isEnabled: boolean = false;

  constructor() {
    this.pass = new ShaderPass(FLIRShader);
  }

  setEnabled(enabled: boolean) {
    this.isEnabled = enabled;
    this.pass.uniforms.uEnabled.value = enabled ? 1.0 : 0.0;
  }

  getEnabled(): boolean {
    return this.isEnabled;
  }

  toggle(): boolean {
    this.setEnabled(!this.isEnabled);
    return this.isEnabled;
  }

  setThermalMode(mode: 0 | 1) {
    this.pass.uniforms.uThermalMode.value = mode;
  }

  update(timeSec: number) {
    this.pass.uniforms.uTime.value = timeSec;
  }
}
