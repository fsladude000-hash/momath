import * as THREE from 'three';
import type { CelestialBodyId } from '../core/types';

function hash2D(x: number, y: number, seed: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453123;
  return n - Math.floor(n);
}

function valueNoise(x: number, y: number, seed: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);

  const a = hash2D(xi, yi, seed);
  const b = hash2D(xi + 1, yi, seed);
  const c = hash2D(xi, yi + 1, seed);
  const d = hash2D(xi + 1, yi + 1, seed);

  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

function fbm(x: number, y: number, seed: number, octaves = 4): number {
  let value = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < octaves; i++) {
    value += amp * valueNoise(x * freq, y * freq, seed + i * 19);
    freq *= 2.02;
    amp *= 0.5;
  }
  return value;
}

function configureColorTexture(tex: THREE.CanvasTexture, maxAnisotropy: number): THREE.CanvasTexture {
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = Math.min(8, maxAnisotropy);
  tex.needsUpdate = true;
  return tex;
}

export interface PlanetTextureSet {
  map: THREE.CanvasTexture;
  bumpMap?: THREE.CanvasTexture;
  cloudsMap?: THREE.CanvasTexture;
  ringMap?: THREE.CanvasTexture;
}

export function createPlanetTextures(
  id: CelestialBodyId | 'moon',
  maxAnisotropy = 4,
): PlanetTextureSet {
  const width = 512;
  const height = 256;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(width, height);
  const data = img.data;

  let bumpCanvas: HTMLCanvasElement | null = null;
  let bumpImg: ImageData | null = null;
  if (id === 'mercury' || id === 'mars' || id === 'earth' || id === 'moon') {
    bumpCanvas = document.createElement('canvas');
    bumpCanvas.width = width;
    bumpCanvas.height = height;
    bumpImg = bumpCanvas.getContext('2d')!.createImageData(width, height);
  }

  for (let y = 0; y < height; y++) {
    const v = y / height;
    const lat = (v - 0.5) * Math.PI;
    const absLat = Math.abs(v - 0.5) * 2;
    for (let x = 0; x < width; x++) {
      const u = x / width;
      const lon = u * Math.PI * 2;
      // Seamless cylindrical noise sampling using cos/sin of longitude
      const nx = Math.cos(lon) * 2.4 + 4.0;
      const nz = Math.sin(lon) * 2.4 + 4.0;
      const ny = Math.sin(lat) * 2.4 + 4.0;

      const idx = (y * width + x) * 4;
      let r = 128;
      let g = 128;
      let b = 128;
      let bumpVal = 128;

      if (id === 'sun') {
        const gran = fbm(nx * 2.8, ny * 2.8 + nz * 0.7, 11, 5);
        const flare = fbm(nx * 1.2 + 2, ny * 1.2 - nz, 29, 3);
        const t = Math.min(1, gran * 0.75 + flare * 0.35);
        r = 255;
        g = Math.floor(135 + t * 105);
        b = Math.floor(20 + t * 90);
      } else if (id === 'mercury' || id === 'moon') {
        const seed = id === 'mercury' ? 3 : 47;
        const base = fbm(nx * 2.5, ny * 2.5 + nz * 1.1, seed, 5);
        const craters = Math.abs(fbm(nx * 6.5, ny * 6.5 + nz * 3.1, seed + 5, 3) - 0.5) * 2.0;
        const shade = Math.max(0.25, Math.min(1, 0.45 + base * 0.45 - (1 - craters) * 0.22));
        const tint = id === 'mercury' ? [188, 178, 168] : [195, 198, 204];
        r = Math.floor(tint[0] * shade);
        g = Math.floor(tint[1] * shade);
        b = Math.floor(tint[2] * shade);
        bumpVal = Math.floor(shade * 255);
      } else if (id === 'venus') {
        const swirl = fbm(nx * 1.8 + Math.sin(v * 10) * 0.4, v * 8.0 + nz * 0.6, 17, 5);
        const band = 0.5 + 0.5 * Math.sin(v * 18.0 + swirl * 4.5);
        const t = swirl * 0.65 + band * 0.35;
        r = Math.floor(196 + t * 52);
        g = Math.floor(152 + t * 58);
        b = Math.floor(86 + t * 44);
      } else if (id === 'earth') {
        const cont = fbm(nx * 1.35, ny * 1.45 + nz * 1.2, 42, 5);
        const detail = fbm(nx * 4.5, ny * 4.5 + nz * 2.4, 88, 4);
        const elev = cont * 0.78 + detail * 0.22;
        const iceCap = absLat + (detail - 0.5) * 0.14 > 0.87;

        if (iceCap) {
          r = 236;
          g = 244;
          b = 252;
          bumpVal = 190;
        } else if (elev > 0.51) {
          // Continents: lush greens to arid ochre & highland rock
          const arid = Math.max(0, 1 - Math.abs(absLat - 0.28) * 3.6);
          const mountain = Math.max(0, (elev - 0.66) * 3.2);
          r = Math.floor(46 + arid * 125 + mountain * 70);
          g = Math.floor(108 + arid * 45 + mountain * 42);
          b = Math.floor(54 + arid * 16 + mountain * 58);
          bumpVal = Math.floor(155 + (elev - 0.51) * 200);
        } else {
          // Deep to coastal ocean
          const depth = Math.max(0, elev / 0.51);
          r = Math.floor(10 + depth * 20);
          g = Math.floor(42 + depth * 78);
          b = Math.floor(105 + depth * 95);
          bumpVal = 90;
        }
      } else if (id === 'mars') {
        const terrain = fbm(nx * 1.8, ny * 1.8 + nz * 1.2, 63, 5);
        const dust = fbm(nx * 5.0, ny * 5.0 + nz * 2.1, 71, 3);
        const iceCap = absLat + (dust - 0.5) * 0.08 > 0.91;
        if (iceCap) {
          r = 240;
          g = 236;
          b = 232;
          bumpVal = 200;
        } else {
          const darkBasalt = terrain < 0.44 ? (0.44 - terrain) * 1.4 : 0;
          r = Math.floor(196 + terrain * 42 - darkBasalt * 85);
          g = Math.floor(88 + terrain * 36 - darkBasalt * 42);
          b = Math.floor(48 + terrain * 22 - darkBasalt * 22);
          bumpVal = Math.floor(terrain * 255);
        }
      } else if (id === 'jupiter') {
        const turb = fbm(nx * 2.2, v * 16.0 + nz * 0.8, 101, 4);
        const bands = Math.sin(v * Math.PI * 15.0 + turb * 2.8);
        const fine = Math.sin(v * Math.PI * 34.0 + turb * 4.0) * 0.25;
        let t = 0.5 + 0.38 * bands + fine * 0.12;
        t = Math.max(0, Math.min(1, t));

        // Great Red Spot around latitude -22 deg (v ~ 0.62) and u ~ 0.35
        const du = (u - 0.35) * 2.4;
        const dv = (v - 0.62) * 7.5;
        const spotDist = Math.sqrt(du * du + dv * dv);
        if (spotDist < 0.24) {
          const spotMix = 1 - spotDist / 0.24;
          const swirlSpot = Math.sin(spotDist * 28.0) * 0.08;
          r = Math.floor((208 + swirlSpot * 30) * spotMix + (190 + t * 55) * (1 - spotMix));
          g = Math.floor((96 + swirlSpot * 20) * spotMix + (146 + t * 72) * (1 - spotMix));
          b = Math.floor(68 * spotMix + (105 + t * 75) * (1 - spotMix));
        } else {
          r = Math.floor(168 + t * 72);
          g = Math.floor(124 + t * 88);
          b = Math.floor(88 + t * 82);
        }
      } else if (id === 'saturn') {
        const turb = fbm(nx * 1.6, v * 14.0 + nz * 0.5, 131, 4);
        const bands = 0.5 + 0.42 * Math.sin(v * Math.PI * 18.0 + turb * 1.4);
        r = Math.floor(194 + bands * 46);
        g = Math.floor(172 + bands * 48);
        b = Math.floor(118 + bands * 44);
      } else if (id === 'uranus') {
        const haze = fbm(nx * 1.2, v * 8.0 + nz * 0.4, 151, 3);
        const band = 0.5 + 0.22 * Math.sin(v * Math.PI * 10.0 + haze);
        r = Math.floor(108 + band * 48);
        g = Math.floor(204 + band * 34);
        b = Math.floor(218 + band * 26);
      } else if (id === 'neptune') {
        const storm = fbm(nx * 2.4, v * 12.0 + nz * 0.9, 173, 4);
        const band = 0.5 + 0.35 * Math.sin(v * Math.PI * 14.0 + storm * 2.0);
        r = Math.floor(38 + band * 34);
        g = Math.floor(88 + band * 64);
        b = Math.floor(204 + band * 46);
      }

      data[idx] = Math.max(0, Math.min(255, r));
      data[idx + 1] = Math.max(0, Math.min(255, g));
      data[idx + 2] = Math.max(0, Math.min(255, b));
      data[idx + 3] = 255;

      if (bumpImg) {
        bumpImg.data[idx] = bumpVal;
        bumpImg.data[idx + 1] = bumpVal;
        bumpImg.data[idx + 2] = bumpVal;
        bumpImg.data[idx + 3] = 255;
      }
    }
  }

  ctx.putImageData(img, 0, 0);
  const map = configureColorTexture(new THREE.CanvasTexture(canvas), maxAnisotropy);

  const result: PlanetTextureSet = { map };

  if (bumpCanvas && bumpImg) {
    bumpCanvas.getContext('2d')!.putImageData(bumpImg, 0, 0);
    const bumpMap = new THREE.CanvasTexture(bumpCanvas);
    bumpMap.wrapS = THREE.RepeatWrapping;
    bumpMap.wrapT = THREE.ClampToEdgeWrapping;
    bumpMap.needsUpdate = true;
    result.bumpMap = bumpMap;
  }

  if (id === 'earth') {
    const cloudCanvas = document.createElement('canvas');
    cloudCanvas.width = width;
    cloudCanvas.height = height;
    const cCtx = cloudCanvas.getContext('2d')!;
    const cImg = cCtx.createImageData(width, height);
    for (let y = 0; y < height; y++) {
      const v = y / height;
      for (let x = 0; x < width; x++) {
        const u = x / width;
        const lon = u * Math.PI * 2;
        const lat = (v - 0.5) * Math.PI;
        const cNoise = fbm(
          Math.cos(lon) * 2.8 + 5,
          Math.sin(lat) * 2.8 + Math.sin(lon) * 1.4,
          211,
          4,
        );
        const alpha = Math.max(0, Math.min(255, (cNoise - 0.48) * 520));
        const idx = (y * width + x) * 4;
        cImg.data[idx] = 248;
        cImg.data[idx + 1] = 252;
        cImg.data[idx + 2] = 255;
        cImg.data[idx + 3] = alpha;
      }
    }
    cCtx.putImageData(cImg, 0, 0);
    result.cloudsMap = configureColorTexture(new THREE.CanvasTexture(cloudCanvas), maxAnisotropy);
  }

  if (id === 'saturn') {
    result.ringMap = createSaturnRingTexture(maxAnisotropy);
  }

  return result;
}

export function createSaturnRingTexture(maxAnisotropy = 4): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = 32;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(size, 32);

  for (let x = 0; x < size; x++) {
    const t = x / size; // 0 = inner edge, 1 = outer edge
    // Ring bands: C ring (0..0.22), B ring (0.22..0.60), Cassini Division (0.60..0.67), A ring (0.67..0.95)
    let density = 0;
    if (t > 0.06 && t < 0.22) {
      density = 0.25 + 0.1 * Math.sin(t * 190);
    } else if (t >= 0.22 && t < 0.60) {
      density = 0.78 + 0.18 * Math.sin(t * 280) + 0.08 * Math.cos(t * 95);
    } else if (t >= 0.60 && t < 0.67) {
      // Cassini Division gap
      density = 0.04;
    } else if (t >= 0.67 && t < 0.94) {
      // Encke gap near 0.87
      if (t > 0.86 && t < 0.88) density = 0.08;
      else density = 0.56 + 0.14 * Math.sin(t * 240);
    }

    const r = Math.floor(214 + Math.sin(t * 60) * 20);
    const g = Math.floor(194 + Math.sin(t * 60) * 18);
    const b = Math.floor(156 + Math.sin(t * 60) * 16);
    const a = Math.max(0, Math.min(255, Math.floor(density * 235)));

    for (let y = 0; y < 32; y++) {
      const idx = (y * size + x) * 4;
      img.data[idx] = r;
      img.data[idx + 1] = g;
      img.data[idx + 2] = b;
      img.data[idx + 3] = a;
    }
  }

  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAnisotropy);
  tex.needsUpdate = true;
  return tex;
}

export function createRadialGlowTexture(innerHex: string, outerHex = 'rgba(0,0,0,0)'): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, innerHex);
  grad.addColorStop(0.35, innerHex);
  grad.addColorStop(1, outerHex);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}
