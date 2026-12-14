import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { QUALITY_CONFIG, PHYSICS_CONSTANTS } from '../core/constants';
import type {
  CelestialBodyData,
  CelestialBodyId,
  GalaxyLabParams,
  GeometryLabParams,
  GravityLabParams,
  LabEnvironmentId,
  OrbitalLabParams,
  QualityPreset,
  WhatIfExperimentState,
} from '../core/types';
import { SOLAR_SYSTEM_BODIES, mapAUToSceneUnits } from '../data/solarSystem';
import {
  computeConicRadius,
  normalizeRadians,
  sampleOrbitPointsAU,
  solveEccentricAnomaly,
  solveKeplerianState,
} from '../mathematics/kepler';
import { sampleLogarithmicSpiralArm } from '../mathematics/spiral';
import { computeWhatIfModel } from '../physics/whatIfEngine';
import {
  createAtmosphereMaterial,
  createNebulaDomeMaterial,
  createSunCoronaMaterial,
} from './shaders';
import { createPlanetTextures, createRadialGlowTexture } from './textures';

export interface ProjectedLabel {
  id: string;
  name: string;
  x: number;
  y: number;
  visible: boolean;
  accentColor: string;
}

export interface EngineCallbacks {
  onSelectBody: (id: CelestialBodyId) => void;
  onLabelsUpdate: (labels: ProjectedLabel[]) => void;
  onTickTelemetry: (data: {
    simulationDays: number;
    fps: number;
    orbitalThetaRad: number;
  }) => void;
  onEntryProgress?: (data: {
    active: boolean;
    progress: number;
    distanceAU: number;
  }) => void;
}

export interface EngineSyncState {
  environment: LabEnvironmentId;
  selectedBodyId: CelestialBodyId;
  focusSelectedBody: boolean;
  isPlaying: boolean;
  timeScaleDaysPerSec: number;
  reverseTime: boolean;
  showOrbits: boolean;
  showLabels: boolean;
  showVectors: boolean;
  quality: QualityPreset;
  gravityParams: GravityLabParams;
  orbitalParams: OrbitalLabParams;
  geometryParams: GeometryLabParams;
  galaxyParams: GalaxyLabParams;
  whatIfState: WhatIfExperimentState;
}

// Reusable scratch objects (zero GC inside animation loop)
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _camDesiredPos = new THREE.Vector3();
const _camDesiredTarget = new THREE.Vector3();
const _dummyObj = new THREE.Object3D();

function detectSoftwareWebGL(): boolean {
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2') || probe.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export class CosmosEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private composer: EffectComposer | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private isSoftwareGl: boolean;
  private disposed = false;
  private frameId = 0;

  private state: EngineSyncState;
  private simulationDays = 0;
  private orbitalLabMeanAnomaly = 0;
  private lastTimestamp = performance.now();
  private lastTelemetryTime = 0;
  private fpsSmoothed = 60;
  private userInteracting = false;
  private cameraSnapActive = false;

  // Universe entry hyperspace warp & interactive curved descent
  private entryWarpActive = false;
  private entryWarpProgress = 0;
  private readonly entryWarpDuration = 4.4;
  private entryEndPos = new THREE.Vector3();
  private entrySteerTarget = new THREE.Vector2(0, 0);
  private entrySteerCurrent = new THREE.Vector2(0, 0);
  private entryBoostActive = false;
  private entryPaused = false;
  private warpLines: THREE.LineSegments | null = null;
  private warpLineMat: THREE.LineBasicMaterial | null = null;
  private warpStreaks: Array<{
    angle: number;
    radius: number;
    zOffset: number;
    speed: number;
    length: number;
  }> = [];

  // Background starfield & nebula
  private bgGroup = new THREE.Group();
  private starPoints: THREE.Points | null = null;
  private nebulaDome: THREE.Mesh | null = null;

  // Environment scene groups
  private solarGroup = new THREE.Group();
  private gravityGroup = new THREE.Group();
  private orbitalGroup = new THREE.Group();
  private geometryGroup = new THREE.Group();
  private galaxyGroup = new THREE.Group();
  private whatIfGroup = new THREE.Group();

  // Solar System references
  private planetMeshes = new Map<
    CelestialBodyId,
    {
      root: THREE.Group;
      spinMesh: THREE.Mesh;
      cloudsMesh?: THREE.Mesh;
      moonPivot?: THREE.Group;
      atmosphereMat?: THREE.ShaderMaterial;
      orbitLine?: THREE.Line;
      velArrow?: THREE.ArrowHelper;
      gravArrow?: THREE.ArrowHelper;
      body: CelestialBodyData;
    }
  >();
  private sunCoronaMat: THREE.ShaderMaterial | null = null;
  private asteroidBelt: THREE.InstancedMesh | null = null;
  private interactableMeshes: THREE.Object3D[] = [];

  // Gravity Lab references
  private gravSphere1!: THREE.Mesh;
  private gravSphere2!: THREE.Mesh;
  private gravArrow1!: THREE.ArrowHelper;
  private gravArrow2!: THREE.ArrowHelper;
  private gravGridMesh!: THREE.Mesh;
  private gravGridBasePos!: Float32Array;

  // Orbital Lab references
  private orbitalBody!: THREE.Group;
  private orbitalEllipseLine!: THREE.Line;
  private orbitalCircleLine!: THREE.Line;
  private orbitalPeriMarker!: THREE.Mesh;
  private orbitalApoMarker!: THREE.Mesh;
  private orbitalVelArrow!: THREE.ArrowHelper;
  private orbitalAccArrow!: THREE.ArrowHelper;
  private orbitalSweepMesh!: THREE.Mesh;

  // Geometry Lab references
  private geomSun!: THREE.Mesh;
  private geomEarth!: THREE.Group;
  private geomMoonPivot!: THREE.Group;
  private geomMoon!: THREE.Mesh;
  private geomUmbraCone!: THREE.Mesh;
  private geomMoonUmbraCone!: THREE.Mesh;
  private geomLunarOrbitLine!: THREE.Line;
  private geomParallaxLines!: THREE.LineSegments;
  private geomParallaxStar!: THREE.Mesh;

  // Galaxy Explorer references
  private galaxyPoints: THREE.Points | null = null;
  private galaxyArmLines = new THREE.Group();
  private galaxyCoreGlow!: THREE.Sprite;

  // What-If Lab references
  private whatIfOriginalLine!: THREE.Line;
  private whatIfModifiedLine!: THREE.Line;
  private whatIfOriginalEarth!: THREE.Mesh;
  private whatIfModifiedEarth!: THREE.Mesh;
  private whatIfVelArrow!: THREE.ArrowHelper;
  private whatIfSunMesh!: THREE.Mesh;

  // Raycasting
  private raycaster = new THREE.Raycaster();
  private pointerDownPos = new THREE.Vector2();
  private pointerNDC = new THREE.Vector2();

  // Shared resources for cleanup
  private disposableTextures: THREE.Texture[] = [];

  constructor(
    container: HTMLElement,
    initialState: EngineSyncState,
    callbacks: EngineCallbacks,
  ) {
    this.container = container;
    this.state = initialState;
    this.callbacks = callbacks;
    this.isSoftwareGl = detectSoftwareWebGL();

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
      alpha: false,
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.setSize(width, height);
    this.applyQualityToRenderer(initialState.quality);

    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x040711);

    // Studio RoomEnvironment PMREM so metallic/glossy surfaces catch crisp reflections
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(50, width / height, 0.1, 1600);
    this.camera.position.set(0, 34, 58);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.06;
    this.controls.minDistance = 2.5;
    this.controls.maxDistance = 240;

    this.controls.addEventListener('start', () => {
      this.userInteracting = true;
      this.cameraSnapActive = false;
      if (this.entryWarpActive) {
        this.entryWarpActive = false;
        this.camera.fov = 50;
        this.camera.updateProjectionMatrix();
        if (this.warpLines) this.warpLines.visible = false;
      }
    });
    this.controls.addEventListener('end', () => {
      this.userInteracting = false;
    });

    // Post-processing bloom (GPUs only)
    if (!this.isSoftwareGl) {
      this.composer = new EffectComposer(this.renderer);
      this.composer.addPass(new RenderPass(this.scene, this.camera));
      this.bloomPass = new UnrealBloomPass(
        new THREE.Vector2(width, height),
        0.42,
        0.45,
        0.78,
      );
      this.composer.addPass(this.bloomPass);
    }

    this.setupLighting();
    this.buildBackgroundSpace(initialState.quality);
    this.buildWarpTunnel();
    this.buildSolarSystemScene(initialState.quality);
    this.buildGravityLabScene();
    this.buildOrbitalLabScene();
    this.buildGeometryLabScene();
    this.buildGalaxyExplorerScene(initialState.quality);
    this.buildWhatIfLabScene();

    this.scene.add(
      this.bgGroup,
      this.solarGroup,
      this.gravityGroup,
      this.orbitalGroup,
      this.geometryGroup,
      this.galaxyGroup,
      this.whatIfGroup,
    );

    this.applyEnvironmentVisibility(initialState.environment, true);
    this.updateGravityLabGeometry();
    this.updateOrbitalLabGeometry();
    this.updateGeometryLabGeometry();
    this.updateWhatIfLabGeometry();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();
    this.startLoop();
  }

  private applyQualityToRenderer(quality: QualityPreset) {
    const cfg = QUALITY_CONFIG[quality];
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, cfg.pixelRatioMax),
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl && cfg.enableShadows;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    if (this.bloomPass) {
      this.bloomPass.enabled = !this.isSoftwareGl && cfg.enableBloom;
    }
  }

  private setupLighting() {
    // Cool ambient hemisphere fill so dark sides of planets stay subtly readable
    const hemi = new THREE.HemisphereLight(0x6488cc, 0x0b1022, 0.42);
    this.scene.add(hemi);

    // Solar omni-directional light at origin (Solar System, Orbital, What-If)
    const sunPoint = new THREE.PointLight(0xfff4dc, 3.2, 420, 0.15);
    sunPoint.position.set(0, 0, 0);
    this.solarGroup.add(sunPoint);

    // Directional key light for lab scenes
    const labKey = new THREE.DirectionalLight(0xfff1d6, 2.2);
    labKey.position.set(18, 22, 16);
    this.scene.add(labKey);

    const labRim = new THREE.DirectionalLight(0x38bdf8, 0.7);
    labRim.position.set(-16, -8, -14);
    this.scene.add(labRim);
  }

  private buildBackgroundSpace(quality: QualityPreset) {
    const domeGeo = new THREE.SphereGeometry(650, 32, 24);
    this.nebulaDome = new THREE.Mesh(domeGeo, createNebulaDomeMaterial());
    this.bgGroup.add(this.nebulaDome);

    this.rebuildStars(QUALITY_CONFIG[quality].starCount);
  }

  private buildWarpTunnel() {
    const streakCount = 260;
    const positions = new Float32Array(streakCount * 6);
    const colors = new Float32Array(streakCount * 6);
    const palette = [
      new THREE.Color(0xe0f2fe),
      new THREE.Color(0x67e8f9),
      new THREE.Color(0xfde68a),
    ];

    this.warpStreaks = [];
    for (let i = 0; i < streakCount; i++) {
      const angle = Math.random() * Math.PI * 2;
      const radius = 3.2 + Math.pow(Math.random(), 0.75) * 26;
      const zOffset = Math.random() * 68;
      const speed = 42 + Math.random() * 58;
      const length = 4.5 + Math.random() * 9.5;
      this.warpStreaks.push({ angle, radius, zOffset, speed, length });

      const c = palette[i % palette.length];
      const idx = i * 6;
      colors[idx] = c.r * 0.25;
      colors[idx + 1] = c.g * 0.25;
      colors[idx + 2] = c.b * 0.25;
      colors[idx + 3] = c.r;
      colors[idx + 4] = c.g;
      colors[idx + 5] = c.b;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    this.warpLineMat = new THREE.LineBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    this.warpLines = new THREE.LineSegments(geo, this.warpLineMat);
    this.warpLines.visible = false;
    this.warpLines.frustumCulled = false;
    this.scene.add(this.warpLines);
  }

  private rebuildStars(count: number) {
    if (this.starPoints) {
      this.starPoints.geometry.dispose();
      (this.starPoints.material as THREE.Material).dispose();
      this.bgGroup.remove(this.starPoints);
    }

    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);

    for (let i = 0; i < count; i++) {
      // Uniform distribution on spherical shell between radius 180 and 520
      const u = Math.random();
      const v = Math.random();
      const theta = 2 * Math.PI * u;
      const phi = Math.acos(2 * v - 1);
      const r = 190 + Math.random() * 320;

      positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = r * Math.cos(phi);
      positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);

      // Stellar spectral tint (O/B blue-white, G warm white, K/M amber)
      const spec = Math.random();
      if (spec < 0.25) {
        colors[i * 3] = 0.72;
        colors[i * 3 + 1] = 0.86;
        colors[i * 3 + 2] = 1.0;
      } else if (spec < 0.75) {
        colors[i * 3] = 0.96;
        colors[i * 3 + 1] = 0.97;
        colors[i * 3 + 2] = 1.0;
      } else {
        colors[i * 3] = 1.0;
        colors[i * 3 + 1] = 0.84;
        colors[i * 3 + 2] = 0.64;
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    const mat = new THREE.PointsMaterial({
      size: 0.75,
      sizeAttenuation: true,
      vertexColors: true,
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
    });

    this.starPoints = new THREE.Points(geo, mat);
    this.bgGroup.add(this.starPoints);
  }

  private buildSolarSystemScene(quality: QualityPreset) {
    const segs = QUALITY_CONFIG[quality].sphereSegments;
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();

    // Subtle ecliptic reference ring grid
    const gridHelper = new THREE.PolarGridHelper(44, 12, 8, 96, 0x1e293b, 0x0f172a);
    gridHelper.position.y = -0.15;
    (gridHelper.material as THREE.Material).transparent = true;
    (gridHelper.material as THREE.Material).opacity = 0.45;
    this.solarGroup.add(gridHelper);

    const glowTex = createRadialGlowTexture('rgba(255, 224, 140, 0.85)', 'rgba(255, 140, 20, 0)');
    this.disposableTextures.push(glowTex);

    for (const body of SOLAR_SYSTEM_BODIES) {
      const texSet = createPlanetTextures(body.id, maxAniso);
      this.disposableTextures.push(texSet.map);
      if (texSet.bumpMap) this.disposableTextures.push(texSet.bumpMap);
      if (texSet.cloudsMap) this.disposableTextures.push(texSet.cloudsMap);
      if (texSet.ringMap) this.disposableTextures.push(texSet.ringMap);

      const root = new THREE.Group();
      const tiltGroup = new THREE.Group();
      tiltGroup.rotation.z = THREE.MathUtils.degToRad(body.obliquityDeg);
      root.add(tiltGroup);

      const sphereGeo = new THREE.SphereGeometry(body.visualRadius, segs, segs);
      let spinMesh: THREE.Mesh;

      if (body.id === 'sun') {
        const sunMat = new THREE.MeshBasicMaterial({
          map: texSet.map,
          color: 0xffffff,
        });
        spinMesh = new THREE.Mesh(sphereGeo, sunMat);
        tiltGroup.add(spinMesh);

        // Corona shader shell
        this.sunCoronaMat = createSunCoronaMaterial();
        const coronaMesh = new THREE.Mesh(
          new THREE.SphereGeometry(body.visualRadius * 1.24, 32, 32),
          this.sunCoronaMat,
        );
        root.add(coronaMesh);

        // Soft solar halo sprite
        const spriteMat = new THREE.SpriteMaterial({
          map: glowTex,
          color: 0xfbbf24,
          transparent: true,
          opacity: 0.55,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        });
        const sprite = new THREE.Sprite(spriteMat);
        sprite.scale.set(body.visualRadius * 5.2, body.visualRadius * 5.2, 1);
        root.add(sprite);
      } else {
        const planetMat = new THREE.MeshStandardMaterial({
          map: texSet.map,
          color: 0xffffff,
          roughness: body.id === 'earth' ? 0.65 : 0.82,
          metalness: 0.06,
          ...(texSet.bumpMap
            ? {
                bumpMap: texSet.bumpMap,
                bumpScale: body.id === 'earth' ? 0.025 : 0.04,
              }
            : {}),
        });
        spinMesh = new THREE.Mesh(sphereGeo, planetMat);
        tiltGroup.add(spinMesh);
      }

      spinMesh.userData.bodyId = body.id;
      this.interactableMeshes.push(spinMesh);

      // Invisible enlarged hit sphere for effortless planet clicking
      const hitMesh = new THREE.Mesh(
        new THREE.SphereGeometry(Math.max(body.visualRadius * 1.65, 1.05), 12, 12),
        new THREE.MeshBasicMaterial({ visible: false }),
      );
      hitMesh.userData.bodyId = body.id;
      root.add(hitMesh);
      this.interactableMeshes.push(hitMesh);

      let cloudsMesh: THREE.Mesh | undefined;
      let moonPivot: THREE.Group | undefined;
      if (body.id === 'earth' && texSet.cloudsMap) {
        cloudsMesh = new THREE.Mesh(
          new THREE.SphereGeometry(body.visualRadius * 1.022, segs, segs),
          new THREE.MeshStandardMaterial({
            map: texSet.cloudsMap,
            transparent: true,
            opacity: 0.85,
            depthWrite: false,
            roughness: 0.9,
          }),
        );
        tiltGroup.add(cloudsMesh);

        // Earth's Moon
        moonPivot = new THREE.Group();
        const moonTex = createPlanetTextures('moon', maxAniso);
        this.disposableTextures.push(moonTex.map);
        const moonMesh = new THREE.Mesh(
          new THREE.SphereGeometry(0.19, 20, 20),
          new THREE.MeshStandardMaterial({
            map: moonTex.map,
            roughness: 0.9,
            ...(moonTex.bumpMap ? { bumpMap: moonTex.bumpMap, bumpScale: 0.02 } : {}),
          }),
        );
        moonMesh.position.set(1.65, 0.08, 0);
        moonPivot.add(moonMesh);
        root.add(moonPivot);
      }

      // Saturn's detailed multi-band translucent rings
      if (body.hasRings && texSet.ringMap) {
        const innerR = body.visualRadius * 1.32;
        const outerR = body.visualRadius * 2.48;
        const ringGeo = new THREE.RingGeometry(innerR, outerR, 96, 1);
        // Remap UVs radially from innerR (u=0) to outerR (u=1)
        const posAttr = ringGeo.attributes.position;
        const uvAttr = ringGeo.attributes.uv;
        for (let i = 0; i < posAttr.count; i++) {
          const x = posAttr.getX(i);
          const y = posAttr.getY(i);
          const rad = Math.hypot(x, y);
          const u = (rad - innerR) / (outerR - innerR);
          uvAttr.setXY(i, u, 0.5);
        }
        ringGeo.rotateX(-Math.PI / 2);
        const ringMat = new THREE.MeshStandardMaterial({
          map: texSet.ringMap,
          transparent: true,
          side: THREE.DoubleSide,
          roughness: 0.7,
          depthWrite: false,
        });
        const ringMesh = new THREE.Mesh(ringGeo, ringMat);
        tiltGroup.add(ringMesh);
      }

      // Atmosphere Rayleigh/Fresnel shell
      let atmosphereMat: THREE.ShaderMaterial | undefined;
      if (body.hasAtmosphere && body.atmosphereColor) {
        atmosphereMat = createAtmosphereMaterial(
          body.atmosphereColor,
          body.id === 'earth' ? 0.92 : 0.52,
        );
        const atmoMesh = new THREE.Mesh(
          new THREE.SphereGeometry(body.visualRadius * 1.075, segs, segs),
          atmosphereMat,
        );
        root.add(atmoMesh);
      }

      // Orbital trajectory curve
      let orbitLine: THREE.Line | undefined;
      let velArrow: THREE.ArrowHelper | undefined;
      let gravArrow: THREE.ArrowHelper | undefined;

      if (body.id !== 'sun') {
        const scale = mapAUToSceneUnits(body);
        const pts = sampleOrbitPointsAU(
          {
            semiMajorAxisAU: body.semiMajorAxisAU,
            eccentricity: body.eccentricity,
            inclinationDeg: body.inclinationDeg,
            ascendingNodeDeg: body.ascendingNodeDeg,
            argumentOfPerihelionDeg: body.argumentOfPerihelionDeg,
          },
          QUALITY_CONFIG[quality].orbitSegments,
        ).map(([x, y, z]) => new THREE.Vector3(x * scale, y * scale, z * scale));

        const orbitGeo = new THREE.BufferGeometry().setFromPoints(pts);
        const orbitMat = new THREE.LineBasicMaterial({
          color: new THREE.Color(body.accentColor),
          transparent: true,
          opacity: 0.45,
        });
        orbitLine = new THREE.Line(orbitGeo, orbitMat);
        this.solarGroup.add(orbitLine);

        // Velocity & gravity vectors
        velArrow = new THREE.ArrowHelper(
          new THREE.Vector3(1, 0, 0),
          new THREE.Vector3(),
          2.6,
          0x22d3ee,
          0.5,
          0.26,
        );
        gravArrow = new THREE.ArrowHelper(
          new THREE.Vector3(-1, 0, 0),
          new THREE.Vector3(),
          2.1,
          0xf59e0b,
          0.45,
          0.24,
        );
        this.solarGroup.add(velArrow, gravArrow);
      }

      this.solarGroup.add(root);
      this.planetMeshes.set(body.id, {
        root,
        spinMesh,
        cloudsMesh,
        moonPivot,
        atmosphereMat,
        orbitLine,
        velArrow,
        gravArrow,
        body,
      });
    }

    // Asteroid belt between Mars (15.8) and Jupiter (21.8) via InstancedMesh
    const asteroidCount = 650;
    const astGeo = new THREE.DodecahedronGeometry(0.08, 0);
    const astMat = new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      roughness: 0.9,
      metalness: 0.15,
    });
    this.asteroidBelt = new THREE.InstancedMesh(astGeo, astMat, asteroidCount);
    for (let i = 0; i < asteroidCount; i++) {
      const angle = (i / asteroidCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.1;
      const radius = 17.8 + Math.random() * 2.2;
      _dummyObj.position.set(
        Math.cos(angle) * radius,
        (Math.random() - 0.5) * 0.7,
        Math.sin(angle) * radius,
      );
      _dummyObj.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, 0);
      _dummyObj.scale.setScalar(0.55 + Math.random() * 1.15);
      _dummyObj.updateMatrix();
      this.asteroidBelt.setMatrixAt(i, _dummyObj.matrix);
    }
    this.asteroidBelt.instanceMatrix.needsUpdate = true;
    this.asteroidBelt.computeBoundingSphere();
    this.solarGroup.add(this.asteroidBelt);
  }

  private buildGravityLabScene() {
    // Deformable gravitational potential fabric grid
    const gridGeo = new THREE.PlaneGeometry(34, 22, 48, 32);
    gridGeo.rotateX(-Math.PI / 2);
    this.gravGridBasePos = new Float32Array(gridGeo.attributes.position.array);
    const gridMat = new THREE.MeshBasicMaterial({
      color: 0x22d3ee,
      wireframe: true,
      transparent: true,
      opacity: 0.24,
    });
    this.gravGridMesh = new THREE.Mesh(gridGeo, gridMat);
    this.gravGridMesh.position.y = -2.4;
    this.gravityGroup.add(this.gravGridMesh);

    const mat1 = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0x78350f,
      emissiveIntensity: 0.4,
      roughness: 0.35,
      metalness: 0.2,
    });
    const mat2 = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0c4a6e,
      emissiveIntensity: 0.4,
      roughness: 0.35,
      metalness: 0.2,
    });

    this.gravSphere1 = new THREE.Mesh(new THREE.SphereGeometry(1, 36, 36), mat1);
    this.gravSphere2 = new THREE.Mesh(new THREE.SphereGeometry(1, 36, 36), mat2);
    this.gravityGroup.add(this.gravSphere1, this.gravSphere2);

    this.gravArrow1 = new THREE.ArrowHelper(
      new THREE.Vector3(1, 0, 0),
      new THREE.Vector3(),
      3,
      0x22d3ee,
      0.7,
      0.35,
    );
    this.gravArrow2 = new THREE.ArrowHelper(
      new THREE.Vector3(-1, 0, 0),
      new THREE.Vector3(),
      3,
      0x22d3ee,
      0.7,
      0.35,
    );
    this.gravityGroup.add(this.gravArrow1, this.gravArrow2);
  }

  private buildOrbitalLabScene() {
    const grid = new THREE.PolarGridHelper(22, 12, 6, 72, 0x1e293b, 0x0f172a);
    grid.position.y = -0.1;
    (grid.material as THREE.Material).transparent = true;
    (grid.material as THREE.Material).opacity = 0.4;
    this.orbitalGroup.add(grid);

    // Central star
    const star = new THREE.Mesh(
      new THREE.SphereGeometry(1.45, 32, 32),
      new THREE.MeshBasicMaterial({ color: 0xfbbf24 }),
    );
    this.orbitalGroup.add(star);

    // Orbiting planet group
    this.orbitalBody = new THREE.Group();
    const planet = new THREE.Mesh(
      new THREE.SphereGeometry(0.62, 28, 28),
      new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        roughness: 0.45,
        metalness: 0.15,
      }),
    );
    this.orbitalBody.add(planet);
    this.orbitalGroup.add(this.orbitalBody);

    this.orbitalEllipseLine = new THREE.Line(
      new THREE.BufferGeometry(),
      new THREE.LineBasicMaterial({ color: 0x22d3ee, transparent: true, opacity: 0.9 }),
    );
    this.orbitalCircleLine = new THREE.Line(
      new THREE.BufferGeometry(),
      new THREE.LineBasicMaterial({ color: 0x64748b, transparent: true, opacity: 0.45 }),
    );
    this.orbitalGroup.add(this.orbitalEllipseLine, this.orbitalCircleLine);

    this.orbitalPeriMarker = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.26, 0),
      new THREE.MeshBasicMaterial({ color: 0xf59e0b }),
    );
    this.orbitalApoMarker = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.26, 0),
      new THREE.MeshBasicMaterial({ color: 0xa78bfa }),
    );
    this.orbitalGroup.add(this.orbitalPeriMarker, this.orbitalApoMarker);

    // Kepler's 2nd Law area wedge
    this.orbitalSweepMesh = new THREE.Mesh(
      new THREE.BufferGeometry(),
      new THREE.MeshBasicMaterial({
        color: 0x22d3ee,
        transparent: true,
        opacity: 0.22,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    this.orbitalGroup.add(this.orbitalSweepMesh);

    this.orbitalVelArrow = new THREE.ArrowHelper(
      new THREE.Vector3(0, 0, 1),
      new THREE.Vector3(),
      3,
      0x22d3ee,
      0.55,
      0.28,
    );
    this.orbitalAccArrow = new THREE.ArrowHelper(
      new THREE.Vector3(-1, 0, 0),
      new THREE.Vector3(),
      2.5,
      0xf59e0b,
      0.5,
      0.25,
    );
    this.orbitalGroup.add(this.orbitalVelArrow, this.orbitalAccArrow);
  }

  private buildGeometryLabScene() {
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    const earthTex = createPlanetTextures('earth', maxAniso);
    const moonTex = createPlanetTextures('moon', maxAniso);
    this.disposableTextures.push(earthTex.map, moonTex.map);

    this.geomSun = new THREE.Mesh(
      new THREE.SphereGeometry(2.6, 32, 32),
      new THREE.MeshBasicMaterial({ color: 0xfbbf24 }),
    );
    this.geomSun.position.set(-16, 0, 0);
    this.geometryGroup.add(this.geomSun);

    // Light rays from Sun toward Earth
    const rayPts = [
      new THREE.Vector3(-16, 2.5, 0),
      new THREE.Vector3(2, 1.3, 0),
      new THREE.Vector3(-16, -2.5, 0),
      new THREE.Vector3(2, -1.3, 0),
      new THREE.Vector3(-16, 0, 0),
      new THREE.Vector3(14, 0, 0),
    ];
    const rays = new THREE.LineSegments(
      new THREE.BufferGeometry().setFromPoints(rayPts),
      new THREE.LineBasicMaterial({ color: 0xfde68a, transparent: true, opacity: 0.35 }),
    );
    this.geometryGroup.add(rays);

    this.geomEarth = new THREE.Group();
    this.geomEarth.position.set(2, 0, 0);
    const earthSphere = new THREE.Mesh(
      new THREE.SphereGeometry(1.3, 36, 36),
      new THREE.MeshStandardMaterial({
        map: earthTex.map,
        roughness: 0.65,
      }),
    );
    this.geomEarth.add(earthSphere);
    this.geometryGroup.add(this.geomEarth);

    // Earth umbra cone extending behind Earth (+X direction)
    const umbraGeo = new THREE.ConeGeometry(1.3, 14, 32, 1, true);
    umbraGeo.rotateZ(-Math.PI / 2);
    umbraGeo.translate(7, 0, 0);
    this.geomUmbraCone = new THREE.Mesh(
      umbraGeo,
      new THREE.MeshBasicMaterial({
        color: 0x1e293b,
        transparent: true,
        opacity: 0.5,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    this.geomEarth.add(this.geomUmbraCone);

    this.geomMoonPivot = new THREE.Group();
    this.geomMoonPivot.position.copy(this.geomEarth.position);
    this.geometryGroup.add(this.geomMoonPivot);

    this.geomMoon = new THREE.Mesh(
      new THREE.SphereGeometry(0.42, 24, 24),
      new THREE.MeshStandardMaterial({
        map: moonTex.map,
        roughness: 0.85,
      }),
    );
    this.geomMoonPivot.add(this.geomMoon);

    const moonUmbraGeo = new THREE.ConeGeometry(0.42, 6.4, 24, 1, true);
    moonUmbraGeo.rotateZ(-Math.PI / 2);
    moonUmbraGeo.translate(3.2, 0, 0);
    this.geomMoonUmbraCone = new THREE.Mesh(
      moonUmbraGeo,
      new THREE.MeshBasicMaterial({
        color: 0x0f172a,
        transparent: true,
        opacity: 0.6,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    this.geomMoon.add(this.geomMoonUmbraCone);

    this.geomLunarOrbitLine = new THREE.Line(
      new THREE.BufferGeometry(),
      new THREE.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.65 }),
    );
    this.geomMoonPivot.add(this.geomLunarOrbitLine);

    // Parallax triangulation geometry
    this.geomParallaxStar = new THREE.Mesh(
      new THREE.SphereGeometry(0.55, 24, 24),
      new THREE.MeshBasicMaterial({ color: 0x67e8f9 }),
    );
    this.geomParallaxLines = new THREE.LineSegments(
      new THREE.BufferGeometry(),
      new THREE.LineBasicMaterial({ color: 0x22d3ee, transparent: true, opacity: 0.85 }),
    );
    this.geometryGroup.add(this.geomParallaxStar, this.geomParallaxLines);
  }

  private buildGalaxyExplorerScene(quality: QualityPreset) {
    this.galaxyGroup.add(this.galaxyArmLines);

    const coreTex = createRadialGlowTexture('rgba(255, 232, 175, 0.95)', 'rgba(255, 160, 60, 0)');
    this.disposableTextures.push(coreTex);
    this.galaxyCoreGlow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: coreTex,
        color: 0xfde68a,
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    this.galaxyCoreGlow.scale.set(9, 9, 1);
    this.galaxyGroup.add(this.galaxyCoreGlow);

    this.rebuildGalaxyGeometry(this.state.galaxyParams, quality);
  }

  private rebuildGalaxyGeometry(params: GalaxyLabParams, quality: QualityPreset) {
    if (this.galaxyPoints) {
      this.galaxyPoints.geometry.dispose();
      (this.galaxyPoints.material as THREE.Material).dispose();
      this.galaxyGroup.remove(this.galaxyPoints);
    }

    const baseCount = QUALITY_CONFIG[quality].galaxyStars;
    const count = Math.max(4000, Math.round(baseCount * params.starDensity));
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);

    const arms = Math.max(2, Math.round(params.armCount));
    const a = params.scaleA;
    const b = params.spiralTightnessB;
    const maxTheta = Math.PI * 3.4;

    const coreColor = new THREE.Color('#FDE68A');
    const midColor = new THREE.Color('#67E8F9');
    const outerColor = new THREE.Color('#3B82F6');
    const tmpColor = new THREE.Color();

    for (let i = 0; i < count; i++) {
      const armIndex = i % arms;
      const armAngle = (armIndex / arms) * Math.PI * 2;
      // Bias slightly toward inner/mid disk while reaching outer spiral
      const t = Math.pow(Math.random(), 0.78);
      const theta = t * maxTheta;
      const rExact = a * Math.exp(b * theta);
      const scatter = (0.38 + rExact * 0.14) * (Math.random() - 0.5) * 2.2;
      const angle = theta + armAngle + (Math.random() - 0.5) * (0.45 / (0.6 + t));

      const r = Math.max(0.15, rExact + scatter);
      const x = r * Math.cos(angle);
      const z = r * Math.sin(angle);
      // Thin galactic disk with thicker central bulge
      const diskThickness = 0.35 + 1.6 * Math.exp(-r * 0.28);
      const y = (Math.random() - 0.5) * diskThickness;

      positions[i * 3] = x;
      positions[i * 3 + 1] = y;
      positions[i * 3 + 2] = z;

      const normR = Math.min(1, r / 24);
      if (normR < 0.35) {
        tmpColor.lerpColors(coreColor, midColor, normR / 0.35);
      } else {
        tmpColor.lerpColors(midColor, outerColor, (normR - 0.35) / 0.65);
      }

      colors[i * 3] = tmpColor.r;
      colors[i * 3 + 1] = tmpColor.g;
      colors[i * 3 + 2] = tmpColor.b;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    const mat = new THREE.PointsMaterial({
      size: 0.17,
      sizeAttenuation: true,
      vertexColors: true,
      transparent: true,
      opacity: 0.86,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    this.galaxyPoints = new THREE.Points(geo, mat);
    this.galaxyGroup.add(this.galaxyPoints);

    // Rebuild mathematical logarithmic spiral guide curves
    while (this.galaxyArmLines.children.length > 0) {
      const child = this.galaxyArmLines.children[0] as THREE.Line;
      child.geometry.dispose();
      (child.material as THREE.Material).dispose();
      this.galaxyArmLines.remove(child);
    }

    for (let k = 0; k < arms; k++) {
      const pts = sampleLogarithmicSpiralArm(a, b, k, arms, maxTheta, 110).map(
        (p) => new THREE.Vector3(p.x, 0.05, p.z),
      );
      const line = new THREE.Line(
        new THREE.BufferGeometry().setFromPoints(pts),
        new THREE.LineBasicMaterial({
          color: 0xe5b85c,
          transparent: true,
          opacity: 0.55,
        }),
      );
      this.galaxyArmLines.add(line);
    }
  }

  private buildWhatIfLabScene() {
    const grid = new THREE.PolarGridHelper(26, 12, 6, 72, 0x1e293b, 0x0f172a);
    grid.position.y = -0.1;
    (grid.material as THREE.Material).transparent = true;
    (grid.material as THREE.Material).opacity = 0.4;
    this.whatIfGroup.add(grid);

    this.whatIfSunMesh = new THREE.Mesh(
      new THREE.SphereGeometry(1.5, 32, 32),
      new THREE.MeshBasicMaterial({ color: 0xfbbf24 }),
    );
    this.whatIfGroup.add(this.whatIfSunMesh);

    this.whatIfOriginalLine = new THREE.Line(
      new THREE.BufferGeometry(),
      new THREE.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.55 }),
    );
    this.whatIfModifiedLine = new THREE.Line(
      new THREE.BufferGeometry(),
      new THREE.LineBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.95 }),
    );
    this.whatIfGroup.add(this.whatIfOriginalLine, this.whatIfModifiedLine);

    this.whatIfOriginalEarth = new THREE.Mesh(
      new THREE.SphereGeometry(0.45, 20, 20),
      new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.45,
        roughness: 0.5,
      }),
    );
    this.whatIfModifiedEarth = new THREE.Mesh(
      new THREE.SphereGeometry(0.58, 28, 28),
      new THREE.MeshStandardMaterial({
        color: 0xf59e0b,
        emissive: 0x78350f,
        emissiveIntensity: 0.35,
        roughness: 0.4,
      }),
    );
    this.whatIfGroup.add(this.whatIfOriginalEarth, this.whatIfModifiedEarth);

    this.whatIfVelArrow = new THREE.ArrowHelper(
      new THREE.Vector3(0, 0, 1),
      new THREE.Vector3(),
      2.6,
      0xf59e0b,
      0.5,
      0.26,
    );
    this.whatIfGroup.add(this.whatIfVelArrow);
  }

  private updateGravityLabGeometry() {
    const { mass1Kg, mass2Kg, distanceM } = this.state.gravityParams;
    // Map logarithmic mass & distance into readable scene geometry
    const r1 = THREE.MathUtils.clamp(0.75 + (Math.log10(mass1Kg) - 22) * 0.22, 0.75, 2.5);
    const r2 = THREE.MathUtils.clamp(0.65 + (Math.log10(mass2Kg) - 22) * 0.22, 0.65, 2.3);
    const sep = THREE.MathUtils.clamp(5.5 + (Math.log10(distanceM) - 8) * 3.8, 5.0, 22.0);

    this.gravSphere1.scale.setScalar(r1);
    this.gravSphere2.scale.setScalar(r2);
    this.gravSphere1.position.set(-sep / 2, 0, 0);
    this.gravSphere2.position.set(sep / 2, 0, 0);

    const force =
      (PHYSICS_CONSTANTS.G * mass1Kg * mass2Kg) / (distanceM * distanceM);
    const arrowLen = THREE.MathUtils.clamp((Math.log10(Math.max(force, 1e14)) - 14) * 0.45, 1.4, 5.2);

    this.gravArrow1.position.set(-sep / 2 + r1 + 0.15, 0, 0);
    this.gravArrow1.setDirection(new THREE.Vector3(1, 0, 0));
    this.gravArrow1.setLength(arrowLen, 0.6, 0.32);

    this.gravArrow2.position.set(sep / 2 - r2 - 0.15, 0, 0);
    this.gravArrow2.setDirection(new THREE.Vector3(-1, 0, 0));
    this.gravArrow2.setLength(arrowLen, 0.6, 0.32);

    // Deform gravitational well grid
    const posAttr = this.gravGridMesh.geometry.attributes.position as THREE.BufferAttribute;
    const base = this.gravGridBasePos;
    const w1 = r1 * 2.4;
    const w2 = r2 * 2.4;
    for (let i = 0; i < posAttr.count; i++) {
      const bx = base[i * 3];
      const bz = base[i * 3 + 2];
      const d1 = Math.hypot(bx - -sep / 2, bz) + 1.4;
      const d2 = Math.hypot(bx - sep / 2, bz) + 1.4;
      const dip = -(w1 / d1 + w2 / d2) * 1.45;
      posAttr.setY(i, Math.max(-4.5, dip));
    }
    posAttr.needsUpdate = true;
  }

  private updateOrbitalLabGeometry() {
    const { semiMajorAxisAU, eccentricity } = this.state.orbitalParams;
    const scale = 6.2;
    const pts: THREE.Vector3[] = [];
    const cPts: THREE.Vector3[] = [];
    for (let i = 0; i <= 160; i++) {
      const th = (i / 160) * Math.PI * 2;
      const r = computeConicRadius(semiMajorAxisAU, eccentricity, th) * scale;
      pts.push(new THREE.Vector3(r * Math.cos(th), 0, r * Math.sin(th)));
      const rc = semiMajorAxisAU * scale;
      cPts.push(new THREE.Vector3(rc * Math.cos(th), 0, rc * Math.sin(th)));
    }
    this.orbitalEllipseLine.geometry.dispose();
    this.orbitalEllipseLine.geometry = new THREE.BufferGeometry().setFromPoints(pts);

    this.orbitalCircleLine.geometry.dispose();
    this.orbitalCircleLine.geometry = new THREE.BufferGeometry().setFromPoints(cPts);

    const periR = semiMajorAxisAU * (1 - eccentricity) * scale;
    const apoR = semiMajorAxisAU * (1 + eccentricity) * scale;
    this.orbitalPeriMarker.position.set(periR, 0, 0);
    this.orbitalApoMarker.position.set(-apoR, 0, 0);
  }

  private updateGeometryLabGeometry() {
    const { mode, lunarOrbitAngleDeg, orbitalInclinationDeg, parallaxBaselineAU, starDistanceLy } =
      this.state.geometryParams;

    const isParallax = mode === 'parallax';
    this.geomSun.visible = !isParallax;
    this.geomUmbraCone.visible = mode === 'lunar-eclipse';
    this.geomMoonUmbraCone.visible = mode === 'solar-eclipse';
    this.geomMoonPivot.visible = !isParallax;
    this.geomParallaxStar.visible = isParallax;
    this.geomParallaxLines.visible = isParallax;

    if (!isParallax) {
      this.geomEarth.position.set(2, 0, 0);
      this.geomMoonPivot.position.set(2, 0, 0);

      const moonOrbitR = 6.2;
      const incRad = THREE.MathUtils.degToRad(orbitalInclinationDeg);
      const angRad = THREE.MathUtils.degToRad(lunarOrbitAngleDeg);
      // Note: 0 deg = between Sun (-X) and Earth (+2), so Moon at (-cos, sin)
      const mx = -Math.cos(angRad) * moonOrbitR;
      const mz = Math.sin(angRad) * moonOrbitR;
      const my = Math.sin(angRad) * Math.sin(incRad) * moonOrbitR;
      this.geomMoon.position.set(mx, my, mz);

      const ringPts: THREE.Vector3[] = [];
      for (let i = 0; i <= 96; i++) {
        const a = (i / 96) * Math.PI * 2;
        ringPts.push(
          new THREE.Vector3(
            -Math.cos(a) * moonOrbitR,
            Math.sin(a) * Math.sin(incRad) * moonOrbitR,
            Math.sin(a) * moonOrbitR,
          ),
        );
      }
      this.geomLunarOrbitLine.geometry.dispose();
      this.geomLunarOrbitLine.geometry = new THREE.BufferGeometry().setFromPoints(ringPts);
    } else {
      const b = parallaxBaselineAU * 3.5;
      const starX = 6 + Math.min(starDistanceLy, 40) * 0.45;
      this.geomEarth.position.set(-6, 0, b);
      this.geomParallaxStar.position.set(starX, 0, 0);

      const pts = [
        new THREE.Vector3(-6, 0, -b),
        new THREE.Vector3(-6, 0, b),
        new THREE.Vector3(-6, 0, b),
        new THREE.Vector3(starX, 0, 0),
        new THREE.Vector3(-6, 0, -b),
        new THREE.Vector3(starX, 0, 0),
        new THREE.Vector3(-6, 0, 0),
        new THREE.Vector3(starX, 0, 0),
      ];
      this.geomParallaxLines.geometry.dispose();
      this.geomParallaxLines.geometry = new THREE.BufferGeometry().setFromPoints(pts);
    }
  }

  private updateWhatIfLabGeometry() {
    const { experimentId, parameterValue } = this.state.whatIfState;
    const model = computeWhatIfModel(experimentId, parameterValue);
    const scale = 8.0;

    const origPts = model.originalOrbitPointsAU.map(
      ([x, z]) => new THREE.Vector3(x * scale, 0, z * scale),
    );
    const modPts = model.modifiedOrbitPointsAU.map(
      ([x, z]) => new THREE.Vector3(x * scale, 0.04, z * scale),
    );

    this.whatIfOriginalLine.geometry.dispose();
    this.whatIfOriginalLine.geometry = new THREE.BufferGeometry().setFromPoints(origPts);
    this.whatIfModifiedLine.geometry.dispose();
    this.whatIfModifiedLine.geometry = new THREE.BufferGeometry().setFromPoints(modPts);

    const sunScale =
      experimentId === 'sun-mass-double' ? Math.cbrt(parameterValue) : 1.0;
    this.whatIfSunMesh.scale.setScalar(sunScale);
  }

  private applyEnvironmentVisibility(env: LabEnvironmentId, snapCamera: boolean) {
    this.solarGroup.visible = env === 'solar-system' || env === 'overview';
    this.gravityGroup.visible = env === 'gravity-lab';
    this.orbitalGroup.visible = env === 'orbital-mechanics';
    this.geometryGroup.visible = env === 'geometry-space';
    this.galaxyGroup.visible = env === 'galaxy-explorer';
    this.whatIfGroup.visible = env === 'what-if-lab' || env === 'challenges';

    if (snapCamera) {
      this.setPresetCamera(env, true);
    }
  }

  public setPresetCamera(env: LabEnvironmentId, immediate = false) {
    const aspect = this.camera.aspect || 1;
    const aspectScale = aspect < 1 ? Math.min(2.05, 1 / Math.max(aspect, 0.48)) : 1;

    if (env === 'solar-system' || env === 'overview') {
      _camDesiredPos.set(0, 34 * aspectScale, 58 * aspectScale);
      _camDesiredTarget.set(0, 0, 0);
    } else if (env === 'gravity-lab') {
      _camDesiredPos.set(0, 11 * aspectScale, 22 * aspectScale);
      _camDesiredTarget.set(0, -0.8, 0);
    } else if (env === 'orbital-mechanics') {
      _camDesiredPos.set(0, 18 * aspectScale, 22 * aspectScale);
      _camDesiredTarget.set(0, 0, 0);
    } else if (env === 'geometry-space') {
      _camDesiredPos.set(0, 12 * aspectScale, 26 * aspectScale);
      _camDesiredTarget.set(-2, 0, 0);
    } else if (env === 'galaxy-explorer') {
      _camDesiredPos.set(0, 24 * aspectScale, 30 * aspectScale);
      _camDesiredTarget.set(0, 0, 0);
    } else {
      _camDesiredPos.set(0, 18 * aspectScale, 25 * aspectScale);
      _camDesiredTarget.set(0, 0, 0);
    }

    if (immediate) {
      this.camera.position.copy(_camDesiredPos);
      this.controls.target.copy(_camDesiredTarget);
      this.controls.update();
      this.cameraSnapActive = false;
    } else {
      this.cameraSnapActive = true;
    }
  }

  public resetCamera() {
    this.setPresetCamera(this.state.environment, false);
  }

  public triggerUniverseEntry() {
    this.applyEnvironmentVisibility('solar-system', false);
    const aspect = this.camera.aspect || 1;
    const aspectScale = aspect < 1 ? Math.min(2.05, 1 / Math.max(aspect, 0.48)) : 1;

    this.entryEndPos.set(0, 34 * aspectScale, 58 * aspectScale);
    this.entrySteerTarget.set(0, 0);
    this.entrySteerCurrent.set(0, 0);
    this.entryBoostActive = false;
    this.entryPaused = false;

    this.entryWarpActive = true;
    this.entryWarpProgress = 0;
    this.cameraSnapActive = false;
    this.userInteracting = false;

    // Place initial deep-space orbital approach position
    const startRadius = 290 * aspectScale;
    const startAzimuth = 1.05;
    this.camera.position.set(
      Math.sin(startAzimuth) * startRadius,
      155 * aspectScale,
      Math.cos(startAzimuth) * startRadius,
    );
    this.controls.target.set(0, 0, 0);
    this.camera.lookAt(0, 0, 0);
    this.controls.update();

    if (this.warpLines) {
      this.warpLines.visible = true;
    }

    this.callbacks.onEntryProgress?.({
      active: true,
      progress: 0,
      distanceAU: 185,
    });
  }

  public setEntrySteer(nx: number, ny: number) {
    this.entrySteerTarget.set(
      THREE.MathUtils.clamp(nx, -1, 1),
      THREE.MathUtils.clamp(ny, -1, 1),
    );
  }

  public setEntryBoost(active: boolean) {
    this.entryBoostActive = active;
  }

  public setEntryPaused(paused: boolean) {
    this.entryPaused = paused;
  }

  public completeUniverseEntry() {
    if (!this.entryWarpActive) return;
    this.entryWarpActive = false;
    this.entryWarpProgress = 1;
    this.entryBoostActive = false;
    this.entryPaused = false;
    this.camera.fov = 50;
    this.camera.updateProjectionMatrix();
    this.camera.position.copy(this.entryEndPos);
    this.controls.target.set(0, 0, 0);
    this.controls.update();
    if (this.warpLines) this.warpLines.visible = false;
    this.callbacks.onEntryProgress?.({
      active: false,
      progress: 1,
      distanceAU: 38,
    });
  }

  public resetSimulationClock() {
    this.simulationDays = 0;
    this.orbitalLabMeanAnomaly = 0;
  }

  public syncState(next: EngineSyncState) {
    const prev = this.state;
    this.state = next;

    if (prev.quality !== next.quality) {
      this.applyQualityToRenderer(next.quality);
      this.rebuildStars(QUALITY_CONFIG[next.quality].starCount);
      this.rebuildGalaxyGeometry(next.galaxyParams, next.quality);
    }

    if (prev.environment !== next.environment) {
      this.applyEnvironmentVisibility(next.environment, true);
    }

    if (prev.selectedBodyId !== next.selectedBodyId && next.focusSelectedBody) {
      this.cameraSnapActive = true;
    }

    if (
      prev.gravityParams.mass1Kg !== next.gravityParams.mass1Kg ||
      prev.gravityParams.mass2Kg !== next.gravityParams.mass2Kg ||
      prev.gravityParams.distanceM !== next.gravityParams.distanceM
    ) {
      this.updateGravityLabGeometry();
    }

    if (
      prev.orbitalParams.semiMajorAxisAU !== next.orbitalParams.semiMajorAxisAU ||
      prev.orbitalParams.eccentricity !== next.orbitalParams.eccentricity
    ) {
      this.updateOrbitalLabGeometry();
    }

    if (
      prev.geometryParams.mode !== next.geometryParams.mode ||
      prev.geometryParams.lunarOrbitAngleDeg !== next.geometryParams.lunarOrbitAngleDeg ||
      prev.geometryParams.orbitalInclinationDeg !== next.geometryParams.orbitalInclinationDeg ||
      prev.geometryParams.parallaxBaselineAU !== next.geometryParams.parallaxBaselineAU ||
      prev.geometryParams.starDistanceLy !== next.geometryParams.starDistanceLy
    ) {
      this.updateGeometryLabGeometry();
    }

    if (
      prev.galaxyParams.armCount !== next.galaxyParams.armCount ||
      prev.galaxyParams.spiralTightnessB !== next.galaxyParams.spiralTightnessB ||
      prev.galaxyParams.scaleA !== next.galaxyParams.scaleA ||
      prev.galaxyParams.starDensity !== next.galaxyParams.starDensity
    ) {
      this.rebuildGalaxyGeometry(next.galaxyParams, next.quality);
    }

    if (
      prev.whatIfState.experimentId !== next.whatIfState.experimentId ||
      prev.whatIfState.parameterValue !== next.whatIfState.parameterValue
    ) {
      this.updateWhatIfLabGeometry();
    }
  }

  private bindEvents() {
    const dom = this.renderer.domElement;

    const onResize = () => {
      if (this.disposed) return;
      const width = Math.max(1, this.container.clientWidth || window.innerWidth);
      const height = Math.max(1, this.container.clientHeight || window.innerHeight);
      const prevAspect = this.camera.aspect;
      const nextAspect = width / height;
      this.camera.aspect = nextAspect;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(width, height);
      if (this.composer) this.composer.setSize(width, height);
      if (this.bloomPass) this.bloomPass.resolution.set(width, height);

      // Reframe preset overview camera if orientation crosses portrait/landscape boundary
      if (
        !this.state.focusSelectedBody &&
        !this.userInteracting &&
        ((prevAspect >= 1 && nextAspect < 1) || (prevAspect < 1 && nextAspect >= 1))
      ) {
        this.setPresetCamera(this.state.environment, true);
      }
    };

    const onPointerDown = (e: PointerEvent) => {
      this.pointerDownPos.set(e.clientX, e.clientY);
    };

    const onPointerUp = (e: PointerEvent) => {
      const dragDist = Math.hypot(
        e.clientX - this.pointerDownPos.x,
        e.clientY - this.pointerDownPos.y,
      );
      if (dragDist > 6) return;
      if (
        this.state.environment !== 'solar-system' &&
        this.state.environment !== 'overview'
      ) {
        return;
      }

      const rect = dom.getBoundingClientRect();
      this.pointerNDC.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      this.pointerNDC.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      this.raycaster.setFromCamera(this.pointerNDC, this.camera);
      const hits = this.raycaster.intersectObjects(this.interactableMeshes, false);
      if (hits.length > 0) {
        const bodyId = hits[0].object.userData.bodyId as CelestialBodyId | undefined;
        if (bodyId) {
          this.callbacks.onSelectBody(bodyId);
          this.cameraSnapActive = true;
        }
      }
    };

    const resizeObserver =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => onResize()) : null;
    resizeObserver?.observe(this.container);

    window.addEventListener('resize', onResize);
    dom.addEventListener('pointerdown', onPointerDown);
    dom.addEventListener('pointerup', onPointerUp);

    this.cleanupEvents = () => {
      resizeObserver?.disconnect();
      window.removeEventListener('resize', onResize);
      dom.removeEventListener('pointerdown', onPointerDown);
      dom.removeEventListener('pointerup', onPointerUp);
    };
  }

  private cleanupEvents: () => void = () => {};

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (typeof gl.fenceSync === 'function') {
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (this.disposed) return;
        const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
        if (state === gl.UNSIGNALED) {
          this.frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          this.frameId = window.setTimeout(cb, 80);
        }
      };
      this.frameId = window.setTimeout(poll, 5);
    } else {
      this.frameId = window.setTimeout(cb, 80);
    }
  }

  private startLoop() {
    const tick = () => {
      if (this.disposed) return;
      const now = performance.now();
      const dt = Math.min((now - this.lastTimestamp) / 1000, 0.1);
      this.lastTimestamp = now;

      if (dt > 0) {
        this.fpsSmoothed = this.fpsSmoothed * 0.9 + (1 / dt) * 0.1;
      }

      this.stepSimulation(dt);
      this.updateCamera(dt);

      if (this.composer && !this.isSoftwareGl && QUALITY_CONFIG[this.state.quality].enableBloom) {
        this.composer.render();
      } else {
        this.renderer.render(this.scene, this.camera);
      }

      if (now - this.lastTelemetryTime > 110) {
        this.lastTelemetryTime = now;
        this.emitLabelsAndTelemetry();
      }

      if (this.isSoftwareGl) {
        this.afterDraw(tick);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };

    if (this.isSoftwareGl) {
      this.frameId = window.setTimeout(tick, 16);
    } else {
      this.frameId = requestAnimationFrame(tick);
    }
  }

  private stepSimulation(dt: number) {
    const dir = this.state.reverseTime ? -1 : 1;
    if (this.state.isPlaying) {
      this.simulationDays += dt * this.state.timeScaleDaysPerSec * dir;
    }

    if (this.sunCoronaMat) {
      this.sunCoronaMat.uniforms.uTime.value += dt;
    }

    // 1. Update Solar System bodies
    if (this.solarGroup.visible) {
      for (const [id, entry] of this.planetMeshes) {
        const {
          root,
          spinMesh,
          cloudsMesh,
          moonPivot,
          orbitLine,
          velArrow,
          gravArrow,
          body,
        } = entry;

        // Axial rotation
        if (this.state.isPlaying) {
          const rotSign = body.rotationPeriodHours < 0 ? -1 : 1;
          const rotRate =
            id === 'sun'
              ? 0.22
              : Math.min(2.2, (24 / Math.abs(body.rotationPeriodHours)) * 0.65);
          spinMesh.rotation.y += dt * rotRate * rotSign * dir;
          if (cloudsMesh) cloudsMesh.rotation.y += dt * 0.8 * dir;
          if (moonPivot) moonPivot.rotation.y += dt * 1.1 * dir;
        }

        if (id !== 'sun') {
          const sol = solveKeplerianState({
            semiMajorAxisAU: body.semiMajorAxisAU,
            eccentricity: body.eccentricity,
            inclinationDeg: body.inclinationDeg,
            ascendingNodeDeg: body.ascendingNodeDeg,
            argumentOfPerihelionDeg: body.argumentOfPerihelionDeg,
            meanAnomalyEpochDeg: body.meanAnomalyEpochDeg,
            simulationDays: this.simulationDays,
          });
          const scale = mapAUToSceneUnits(body);
          root.position.set(sol.xAU * scale, sol.yAU * scale, sol.zAU * scale);

          if (orbitLine) {
            orbitLine.visible = this.state.showOrbits;
            const mat = orbitLine.material as THREE.LineBasicMaterial;
            mat.opacity = id === this.state.selectedBodyId ? 0.92 : 0.36;
          }

          const showVec =
            this.state.showVectors &&
            (id === this.state.selectedBodyId || this.state.environment === 'solar-system');
          if (velArrow) {
            velArrow.visible = showVec && id === this.state.selectedBodyId;
            if (velArrow.visible) {
              velArrow.position.copy(root.position);
              _v1.set(sol.vxDir, sol.vyDir, sol.vzDir).normalize();
              velArrow.setDirection(_v1);
              velArrow.setLength(1.6 + sol.speedKmS * 0.05, 0.45, 0.24);
            }
          }
          if (gravArrow) {
            gravArrow.visible = showVec && id === this.state.selectedBodyId;
            if (gravArrow.visible) {
              gravArrow.position.copy(root.position);
              _v1.copy(root.position).negate().normalize();
              gravArrow.setDirection(_v1);
              gravArrow.setLength(2.2, 0.42, 0.22);
            }
          }
        }
      }

      if (this.asteroidBelt && this.state.isPlaying) {
        this.asteroidBelt.rotation.y += dt * 0.03 * dir;
      }
    }

    // 2. Update Orbital Mechanics Lab
    if (this.orbitalGroup.visible) {
      const { centralMassSolar, semiMajorAxisAU, eccentricity, velocityMultiplier } =
        this.state.orbitalParams;
      const scale = 6.2;
      if (this.state.isPlaying) {
        const meanMotion = Math.sqrt(centralMassSolar / Math.pow(semiMajorAxisAU, 3));
        this.orbitalLabMeanAnomaly = normalizeRadians(
          this.orbitalLabMeanAnomaly + dt * 0.9 * meanMotion * velocityMultiplier * dir,
        );
      }

      const E = solveEccentricAnomaly(this.orbitalLabMeanAnomaly, eccentricity);
      const sinNu =
        (Math.sqrt(1 - eccentricity * eccentricity) * Math.sin(E)) /
        (1 - eccentricity * Math.cos(E));
      const cosNu = (Math.cos(E) - eccentricity) / (1 - eccentricity * Math.cos(E));
      const theta = Math.atan2(sinNu, cosNu);
      const r = computeConicRadius(semiMajorAxisAU, eccentricity, theta) * scale;

      this.orbitalBody.position.set(r * Math.cos(theta), 0, r * Math.sin(theta));

      // Tangent direction
      const vx = -Math.sin(E);
      const vz = Math.sqrt(1 - eccentricity * eccentricity) * Math.cos(E);
      _v1.set(vx, 0, vz).normalize();
      this.orbitalVelArrow.position.copy(this.orbitalBody.position);
      this.orbitalVelArrow.setDirection(_v1);
      const speedNorm = THREE.MathUtils.clamp((semiMajorAxisAU * scale) / Math.max(r, 0.5), 0.7, 2.2);
      this.orbitalVelArrow.setLength(1.9 * speedNorm * velocityMultiplier, 0.45, 0.24);

      _v2.copy(this.orbitalBody.position).negate().normalize();
      this.orbitalAccArrow.position.copy(this.orbitalBody.position);
      this.orbitalAccArrow.setDirection(_v2);
      this.orbitalAccArrow.setLength(1.6 * speedNorm, 0.42, 0.22);

      // Kepler's 2nd Law equal-area sweep wedge (from theta - 0.35 to theta)
      const wedgePts: number[] = [];
      const wedgeSteps = 16;
      const span = 0.45;
      for (let i = 0; i < wedgeSteps; i++) {
        const a0 = theta - span + (i / wedgeSteps) * span;
        const a1 = theta - span + ((i + 1) / wedgeSteps) * span;
        const r0 = computeConicRadius(semiMajorAxisAU, eccentricity, a0) * scale;
        const r1 = computeConicRadius(semiMajorAxisAU, eccentricity, a1) * scale;
        wedgePts.push(
          0, 0.02, 0,
          r0 * Math.cos(a0), 0.02, r0 * Math.sin(a0),
          r1 * Math.cos(a1), 0.02, r1 * Math.sin(a1),
        );
      }
      this.orbitalSweepMesh.geometry.dispose();
      const wedgeGeo = new THREE.BufferGeometry();
      wedgeGeo.setAttribute('position', new THREE.Float32BufferAttribute(wedgePts, 3));
      this.orbitalSweepMesh.geometry = wedgeGeo;
    }

    // 3. Update Galaxy rotation
    if (this.galaxyGroup.visible && this.state.isPlaying) {
      const rotStep = dt * 0.14 * this.state.galaxyParams.rotationSpeed * dir;
      this.galaxyGroup.rotation.y += rotStep;
    }

    // 4. Update What-If Lab positions
    if (this.whatIfGroup.visible) {
      const { experimentId, parameterValue } = this.state.whatIfState;
      const model = computeWhatIfModel(experimentId, parameterValue);
      const scale = 8.0;
      const days = this.simulationDays * 4.5;

      const orig = model.evaluateOriginalPositionAU(days);
      const mod = model.evaluateModifiedPositionAU(days);

      this.whatIfOriginalEarth.position.set(orig.xAU * scale, 0, orig.zAU * scale);
      this.whatIfModifiedEarth.position.set(mod.xAU * scale, 0.04, mod.zAU * scale);

      const modNext = model.evaluateModifiedPositionAU(days + 2.5);
      _v1
        .set(
          (modNext.xAU - mod.xAU) * scale,
          0,
          (modNext.zAU - mod.zAU) * scale,
        )
        .normalize();
      this.whatIfVelArrow.position.copy(this.whatIfModifiedEarth.position);
      if (_v1.lengthSq() > 0.001) {
        this.whatIfVelArrow.setDirection(_v1);
        this.whatIfVelArrow.setLength(
          THREE.MathUtils.clamp(mod.speedKmS * 0.08, 1.4, 4.5),
          0.45,
          0.25,
        );
      }
    }
  }

  private updateCamera(dt: number) {
    if (this.entryWarpActive) {
      const speedFactor = this.entryPaused ? 0 : this.entryBoostActive ? 2.6 : 1.0;
      this.entryWarpProgress = Math.min(
        1,
        this.entryWarpProgress + (dt * speedFactor) / this.entryWarpDuration,
      );
      const t = this.entryWarpProgress;
      const smooth = t * t * (3 - 2 * t);
      const decel = 1 - Math.pow(1 - t, 3.0);
      const ease = THREE.MathUtils.lerp(smooth, decel, 0.48);

      // Smoothly damp interactive cursor steering
      this.entrySteerCurrent.x = THREE.MathUtils.damp(
        this.entrySteerCurrent.x,
        this.entrySteerTarget.x,
        5.0,
        dt,
      );
      this.entrySteerCurrent.y = THREE.MathUtils.damp(
        this.entrySteerCurrent.y,
        this.entrySteerTarget.y,
        5.0,
        dt,
      );

      const aspect = this.camera.aspect || 1;
      const aspectScale = aspect < 1 ? Math.min(2.05, 1 / Math.max(aspect, 0.48)) : 1;
      const endX = 0;
      const endY = 34 * aspectScale;
      const endZ = 58 * aspectScale;
      this.entryEndPos.set(endX, endY, endZ);

      // Curved spiral descent from deep space into Solar System vantage point
      const endHoriz = endZ;
      const startHoriz = 290 * aspectScale;
      const horiz = THREE.MathUtils.lerp(startHoriz, endHoriz, ease);
      const azimuth = (1 - ease) * 1.05 + this.entrySteerCurrent.x * 0.24 * (1 - ease * 0.8);
      const elevY =
        THREE.MathUtils.lerp(155 * aspectScale, endY, ease) +
        this.entrySteerCurrent.y * 28 * (1 - ease * 0.8);

      this.camera.position.set(
        Math.sin(azimuth) * horiz,
        Math.max(12, elevY),
        Math.cos(azimuth) * horiz,
      );

      // Subtle look-ahead steering tilt toward the Sun
      this.controls.target.set(
        this.entrySteerCurrent.x * 14 * (1 - ease * 0.85),
        this.entrySteerCurrent.y * 9 * (1 - ease * 0.85),
        0,
      );

      // Dynamic hyperspace FOV stretch that widens slightly under manual Boost
      const boostFov = this.entryBoostActive ? 8.5 : 0;
      const fovBoost =
        (Math.sin(Math.min(1, t * 1.1) * Math.PI) * 18 + boostFov) * (1 - t * 0.65);
      this.camera.fov = 50 + fovBoost;
      this.camera.updateProjectionMatrix();

      // Update camera-aligned 3D star streaks rushing past the viewport
      if (this.warpLines && this.warpLineMat) {
        const forward = _v1.subVectors(this.controls.target, this.camera.position).normalize();
        const right = _v2.crossVectors(forward, this.camera.up).normalize();
        const up = _v3.crossVectors(right, forward).normalize();

        const posAttr = this.warpLines.geometry.attributes.position as THREE.BufferAttribute;
        const arr = posAttr.array as Float32Array;
        const streakRate = this.entryPaused ? 0.12 : this.entryBoostActive ? 2.1 : 0.88;
        const speedBoost = (1.15 - ease * 0.65) * streakRate;
        const lenScale = (0.55 + (1 - ease) * 1.15) * (this.entryBoostActive ? 1.55 : 1.0);

        for (let i = 0; i < this.warpStreaks.length; i++) {
          const s = this.warpStreaks[i];
          s.zOffset -= s.speed * speedBoost * dt;
          if (s.zOffset < -8) {
            s.zOffset += 72;
          }

          const rx = Math.cos(s.angle) * s.radius;
          const ry = Math.sin(s.angle) * s.radius;
          const tailDist = s.zOffset + s.length * lenScale;
          const headDist = s.zOffset;

          const baseX = this.camera.position.x + right.x * rx + up.x * ry;
          const baseY = this.camera.position.y + right.y * rx + up.y * ry;
          const baseZ = this.camera.position.z + right.z * rx + up.z * ry;

          const idx = i * 6;
          arr[idx] = baseX + forward.x * tailDist;
          arr[idx + 1] = baseY + forward.y * tailDist;
          arr[idx + 2] = baseZ + forward.z * tailDist;
          arr[idx + 3] = baseX + forward.x * headDist;
          arr[idx + 4] = baseY + forward.y * headDist;
          arr[idx + 5] = baseZ + forward.z * headDist;
        }
        posAttr.needsUpdate = true;

        const fadeIn = Math.min(1, t / 0.12);
        const fadeOut = Math.max(0, 1 - Math.max(0, (t - 0.68) / 0.32));
        this.warpLineMat.opacity = (this.entryBoostActive ? 0.96 : 0.78) * fadeIn * fadeOut;
      }

      if (t >= 1) {
        this.completeUniverseEntry();
        return;
      }

      this.controls.update();
      return;
    }

    if (
      (this.state.environment === 'solar-system' || this.state.environment === 'overview') &&
      this.state.focusSelectedBody &&
      !this.userInteracting
    ) {
      const entry = this.planetMeshes.get(this.state.selectedBodyId);
      if (entry) {
        const target = entry.root.position;
        const aspect = this.camera.aspect || 1;
        const aspectScale = aspect < 1 ? Math.min(1.8, 1 / Math.max(aspect, 0.55)) : 1;
        const offsetDist = Math.max(4.5, entry.body.visualRadius * 4.4) * aspectScale;
        if (this.cameraSnapActive) {
          _camDesiredTarget.copy(target);
          _camDesiredPos.set(
            target.x + offsetDist * 0.85,
            target.y + offsetDist * 0.55,
            target.z + offsetDist * 1.15,
          );
          const lambda = 4.5;
          this.controls.target.x = THREE.MathUtils.damp(this.controls.target.x, _camDesiredTarget.x, lambda, dt);
          this.controls.target.y = THREE.MathUtils.damp(this.controls.target.y, _camDesiredTarget.y, lambda, dt);
          this.controls.target.z = THREE.MathUtils.damp(this.controls.target.z, _camDesiredTarget.z, lambda, dt);

          this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _camDesiredPos.x, lambda, dt);
          this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _camDesiredPos.y, lambda, dt);
          this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _camDesiredPos.z, lambda, dt);
        } else {
          // Gently track moving planet without snapping camera offset
          _v3.copy(target).sub(this.controls.target);
          this.controls.target.addScaledVector(_v3, Math.min(1, dt * 6));
          this.camera.position.addScaledVector(_v3, Math.min(1, dt * 6));
        }
      }
    } else if (this.cameraSnapActive && !this.userInteracting) {
      const lambda = 5.5;
      this.controls.target.x = THREE.MathUtils.damp(this.controls.target.x, _camDesiredTarget.x, lambda, dt);
      this.controls.target.y = THREE.MathUtils.damp(this.controls.target.y, _camDesiredTarget.y, lambda, dt);
      this.controls.target.z = THREE.MathUtils.damp(this.controls.target.z, _camDesiredTarget.z, lambda, dt);

      this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _camDesiredPos.x, lambda, dt);
      this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _camDesiredPos.y, lambda, dt);
      this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _camDesiredPos.z, lambda, dt);

      if (
        this.camera.position.distanceTo(_camDesiredPos) < 0.08 &&
        this.controls.target.distanceTo(_camDesiredTarget) < 0.08
      ) {
        this.cameraSnapActive = false;
      }
    }

    this.controls.update();
  }

  private emitLabelsAndTelemetry() {
    this.callbacks.onTickTelemetry({
      simulationDays: this.simulationDays,
      fps: Math.round(this.fpsSmoothed),
      orbitalThetaRad: this.orbitalLabMeanAnomaly,
    });

    if (this.entryWarpActive) {
      const ease = THREE.MathUtils.lerp(
        this.entryWarpProgress * this.entryWarpProgress * (3 - 2 * this.entryWarpProgress),
        1 - Math.pow(1 - this.entryWarpProgress, 3),
        0.48,
      );
      this.callbacks.onEntryProgress?.({
        active: true,
        progress: this.entryWarpProgress,
        distanceAU: THREE.MathUtils.lerp(185, 38, ease),
      });
    }

    if (
      !this.state.showLabels ||
      (this.state.environment !== 'solar-system' && this.state.environment !== 'overview')
    ) {
      this.callbacks.onLabelsUpdate([]);
      return;
    }

    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    const labels: ProjectedLabel[] = [];

    for (const [id, entry] of this.planetMeshes) {
      _v1.copy(entry.root.position);
      _v1.y += entry.body.visualRadius + 0.45;
      _v1.project(this.camera);

      const inFront = _v1.z < 1 && _v1.z > -1;
      const x = ((_v1.x + 1) / 2) * width;
      const y = ((-_v1.y + 1) / 2) * height;
      const visible = inFront && x > 10 && x < width - 10 && y > 10 && y < height - 10;

      labels.push({
        id,
        name: entry.body.name,
        x,
        y,
        visible,
        accentColor: entry.body.accentColor,
      });
    }

    this.callbacks.onLabelsUpdate(labels);
  }

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.cleanupEvents();
    this.controls.dispose();

    this.scene.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh || (obj as THREE.Line).isLine || (obj as THREE.Points).isPoints) {
        const mesh = obj as THREE.Mesh;
        mesh.geometry?.dispose();
        if (Array.isArray(mesh.material)) {
          mesh.material.forEach((m) => m.dispose());
        } else {
          mesh.material?.dispose();
        }
      }
    });

    this.disposableTextures.forEach((t) => t.dispose());
    this.composer?.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
