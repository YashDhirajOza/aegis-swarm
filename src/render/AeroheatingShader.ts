import * as THREE from 'three';

export class AeroheatingShader {
  /**
   * Calculates thermodynamic stagnation temperature (Kelvin)
   * T0 = T_amb * (1 + ((gamma - 1) / 2) * r * Mach^2)
   */
  static calculateStagnationTemperature(mach: number, altitudeMeters: number = 1000): number {
    // Ambient temperature lapse rate in troposphere/stratosphere
    const tAmb = Math.max(216.65, 288.15 - 0.0065 * altitudeMeters);
    const gamma = 1.4; // Ratio of specific heats for air
    const recoveryFactor = 0.88; // Turbulent boundary layer recovery factor

    return tAmb * (1.0 + ((gamma - 1.0) / 2.0) * recoveryFactor * mach * mach);
  }

  /**
   * Computes blackbody incandescence emission color & intensity based on Mach aeroheating
   */
  static computeIncandescentColor(mach: number): { color: THREE.Color; intensity: number } {
    if (mach < 2.0) {
      // Sub-incandescent (cold carbon aerodynamic composite)
      return { color: new THREE.Color(0x000000), intensity: 0.0 };
    }

    const tempK = this.calculateStagnationTemperature(mach);

    // Blackbody incandescence thresholds:
    // ~650K - 850K: Dark cherry red
    // 850K - 1150K: Bright red-orange
    // 1150K - 1550K: Incandescent golden yellow
    // > 1550K: Blinding white-hot plasma ionization

    if (tempK < 700) {
      // Faint thermal glow
      const t = (tempK - 550) / 150;
      return {
        color: new THREE.Color(0x3a0804),
        intensity: t * 0.4
      };
    } else if (tempK < 1000) {
      // Cherry red to bright red
      const t = (tempK - 700) / 300;
      const col = new THREE.Color().lerpColors(
        new THREE.Color(0xaa1508),
        new THREE.Color(0xff4411),
        t
      );
      return { color: col, intensity: 0.5 + t * 0.8 };
    } else if (tempK < 1400) {
      // Vivid orange to golden incandescent
      const t = (tempK - 1000) / 400;
      const col = new THREE.Color().lerpColors(
        new THREE.Color(0xff5511),
        new THREE.Color(0xffdd44),
        t
      );
      return { color: col, intensity: 1.3 + t * 1.5 };
    } else {
      // Blinding white-hot ionization (> Mach 5.2)
      const t = Math.min(1.0, (tempK - 1400) / 500);
      const col = new THREE.Color().lerpColors(
        new THREE.Color(0xffea66),
        new THREE.Color(0xffffff),
        t
      );
      return { color: col, intensity: 2.8 + t * 2.0 };
    }
  }

  /**
   * Updates missile nosecone and leading edge thermal glow based on instantaneous Mach number
   */
  static applyAeroheating(mesh: THREE.Group, mach: number) {
    const { color, intensity } = this.computeIncandescentColor(mach);

    mesh.traverse(child => {
      if (child instanceof THREE.Mesh && child.name === 'missileNose') {
        if (child.material instanceof THREE.MeshStandardMaterial) {
          child.material.emissive.copy(color);
          child.material.emissiveIntensity = intensity;
        }
      }
      if (child instanceof THREE.Mesh && child.name === 'hypersonicEdge') {
        if (child.material instanceof THREE.MeshBasicMaterial) {
          child.material.color.copy(color.clone().multiplyScalar(intensity * 0.8));
        }
      }
    });
  }
}
