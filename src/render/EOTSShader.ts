import * as THREE from 'three';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';

export const EOTSShaderDef = {
  uniforms: {
    tDiffuse: { value: null },
    uAgcExposure: { value: 1.0 }, // 1.0 = normal, 0.15 = flash dip
    uChromaticAberration: { value: 0.0015 },
    uTime: { value: 0.0 },
    uNoiseIntensity: { value: 0.02 }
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
    uniform float uAgcExposure;
    uniform float uChromaticAberration;
    uniform float uTime;
    uniform float uNoiseIntensity;
    varying vec2 vUv;

    float hash(vec2 p) {
      return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
    }

    void main() {
      // Barrel lens distortion on outer periphery
      vec2 coord = vUv - 0.5;
      float distSq = dot(coord, coord);
      vec2 distortedUv = vUv + coord * (distSq * 0.04);

      // Chromatic fringe dispersion on optics edges
      float r = texture2D(tDiffuse, distortedUv + vec2(uChromaticAberration, 0.0)).r;
      float g = texture2D(tDiffuse, distortedUv).g;
      float b = texture2D(tDiffuse, distortedUv - vec2(uChromaticAberration, 0.0)).b;
      vec3 col = vec3(r, g, b);

      // Apply Auto-Gain Control (AGC) exposure adjustment
      col *= uAgcExposure;

      // Subtle optical sensor shot noise
      float noise = (hash(vUv + fract(uTime * 30.0)) - 0.5) * uNoiseIntensity;
      col += vec3(noise);

      // Subtle vignetting around optical aperture
      float vignette = smoothstep(0.8, 0.35, length(coord));
      col *= vignette;

      gl_FragColor = vec4(col, 1.0);
    }
  `
};

export class EOTSShader {
  pass: ShaderPass;
  private agcExposure: number = 1.0;
  private targetExposure: number = 1.0;

  constructor() {
    this.pass = new ShaderPass(EOTSShaderDef);
  }

  /**
   * Trigger Auto-Gain Control (AGC) exposure drop when intense explosion occurs
   */
  triggerFlashDip(intensity: number = 1.0) {
    // Drop exposure dramatically (sensor saturation cutoff)
    this.agcExposure = Math.max(0.12, 1.0 - 0.85 * intensity);
    this.targetExposure = 1.0;
  }

  update(delta: number, timeSec: number) {
    // Logarithmic recovery of AGC exposure
    if (this.agcExposure < this.targetExposure) {
      this.agcExposure += (this.targetExposure - this.agcExposure) * (4.5 * delta);
    }

    this.pass.uniforms.uAgcExposure.value = this.agcExposure;
    this.pass.uniforms.uTime.value = timeSec;
  }
}
