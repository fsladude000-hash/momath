import * as THREE from 'three';

/**
 * Atmospheric Rayleigh/Fresnel scattering shell shader for planets.
 */
export function createAtmosphereMaterial(colorHex: string, intensity = 0.75): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(colorHex) },
      uIntensity: { value: intensity },
      uSunPosition: { value: new THREE.Vector3(0, 0, 0) },
    },
    vertexShader: `
      varying vec3 vNormalWorld;
      varying vec3 vWorldPos;

      void main() {
        vec4 worldPosition = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPosition.xyz;
        vNormalWorld = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * worldPosition;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uIntensity;
      uniform vec3 uSunPosition;
      varying vec3 vNormalWorld;
      varying vec3 vWorldPos;

      void main() {
        vec3 viewDir = normalize(cameraPosition - vWorldPos);
        vec3 sunDir = normalize(uSunPosition - vWorldPos);
        float rim = pow(clamp(1.0 - max(0.0, dot(viewDir, vNormalWorld)), 0.0, 1.0), 3.2);
        float dayFactor = smoothstep(-0.35, 0.55, dot(vNormalWorld, sunDir));
        float alpha = rim * (0.28 + 0.72 * dayFactor) * uIntensity;
        gl_FragColor = vec4(uColor, clamp(alpha, 0.0, 0.88));
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.FrontSide,
  });
}

/**
 * Animated Solar corona / limb glow shader.
 */
export function createSunCoronaMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uColorInner: { value: new THREE.Color('#FDE68A') },
      uColorOuter: { value: new THREE.Color('#EA580C') },
    },
    vertexShader: `
      varying vec3 vNormal;
      varying vec3 vViewPosition;
      varying vec3 vLocalPos;

      void main() {
        vLocalPos = position;
        vNormal = normalize(normalMatrix * normal);
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vViewPosition = -mvPos.xyz;
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uColorInner;
      uniform vec3 uColorOuter;
      varying vec3 vNormal;
      varying vec3 vViewPosition;
      varying vec3 vLocalPos;

      void main() {
        vec3 viewDir = normalize(vViewPosition);
        float ndv = clamp(dot(viewDir, vNormal), 0.0, 1.0);
        // BackSide normals point away from center, so abs(ndv) is 1 at center and 0 at outer edge
        float edge = clamp(abs(ndv), 0.0, 1.0);
        float glow = pow(edge, 2.2) * (1.0 - smoothstep(0.75, 1.0, edge) * 0.35);
        float shimmer = 0.92 + 0.08 * sin(vLocalPos.x * 3.0 + uTime * 1.2) * cos(vLocalPos.y * 3.0 - uTime * 0.9);
        vec3 col = mix(uColorOuter, uColorInner, edge) * shimmer;
        gl_FragColor = vec4(col, clamp(glow * 0.72, 0.0, 0.85));
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.BackSide,
  });
}

/**
 * Subtle deep-space background nebula dome shader (midnight navy + faint cosmic dust).
 */
export function createNebulaDomeMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
    },
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec3 vDir;

      float hash(vec3 p) {
        p = fract(p * 0.3183099 + 0.1);
        p *= 17.0;
        return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
      }

      float noise(vec3 x) {
        vec3 i = floor(x);
        vec3 f = fract(x);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(mix(hash(i + vec3(0,0,0)), hash(i + vec3(1,0,0)), f.x),
              mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
          mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x),
              mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y),
          f.z
        );
      }

      void main() {
        float n1 = noise(vDir * 3.5);
        float n2 = noise(vDir * 7.5 + 4.2);
        float band = exp(-pow(vDir.y * 3.2 + (n1 - 0.5) * 0.9, 2.0));
        vec3 spaceBase = vec3(0.015, 0.022, 0.048);
        vec3 navyCloud = vec3(0.04, 0.08, 0.17) * n1 * band;
        vec3 goldDust = vec3(0.14, 0.09, 0.04) * pow(n2, 2.5) * band * 0.55;
        gl_FragColor = vec4(spaceBase + navyCloud + goldDust, 1.0);
      }
    `,
    side: THREE.BackSide,
    depthWrite: false,
  });
}
