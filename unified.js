import * as THREE from 'three';
import CameraControls from 'camera-controls';
import {
  BlendFunction,
  EffectComposer,
  EffectPass,
  RenderPass,
  SelectiveBloomEffect,
  ToneMappingEffect,
  ToneMappingMode
} from 'postprocessing';
import { GLTFLoader } from './vendor/three/GLTFLoader.js';

import { createTransitionCompositor } from './transition-compositor.js';
import { buildSunflowerAct } from './sunflower-act.js';
import {
  buildRoomAct,
  ROOM_REALMS,
  ROOM_OVERVIEW_POS,
  ROOM_OVERVIEW_TARGET,
  ROOM_EXHIBITS,
  getExhibitById
} from './room-act.js';
import {
  buildAtlasSeaShader,
  buildAtlasRiverShader,
  buildAtlasGoldenFilaments
} from './atlas-fx.js';
import { buildMiniRiverWaterMaterial, createCanalPlanarReflector, applyDynamicSnowShader } from './river-water.js';
import {
  paintXuanPaperBase,
  makeWalnutTexture,
  makeBlueprintTexture,
  makeHerbariumSlideTexture,
  makeLinearRoughNormalMaps,
  buildProceduralEnvMap
} from './shop-textures.js';
import {
  PLACES_22,
  clamp,
  archive,
  updateSolarTermHUD,
  resolveEffectiveWeather,
  getSavedWeatherMode,
  playChimeSound,
  playWoodTapSound,
  playBrassDialSound,
  playDoorBellSound,
  playCatPurrSound,
  playSingularityHumSound,
  getSealsMap,
  togglePoemSeal,
  getCustomPhotos,
  getAllPoems,
  hydrateLiveFeed,
  addRiverWish,
  getSavedAmbientPref
} from './shop-data.js';
import { fetchLiveFeed, parseIncomingSharedLantern } from './cloud-sync.js';
import { createShopModals } from './shop-modals.js';

CameraControls.install({ THREE });

const prefersReducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches || false;

/* =========================================================================
   1. RESPONSIVE VIEWPORT & v4.0 APPLICATION STATE
   ========================================================================= */
function getViewportAspect() {
  return window.innerWidth / Math.max(1, window.innerHeight);
}

function getPortraitBoost() {
  return clamp((0.95 - getViewportAspect()) / 0.55, 0, 1);
}

function isCompactMobile() {
  return window.innerWidth <= 680;
}

function getActBaseFov(act, realm = 'study', studyFocus = null) {
  const pb = getPortraitBoost();
  if (act === 'meadow') return 44 + pb * 12;
  if (realm === 'study' && !studyFocus) return 50 + pb * 18;
  return 44 + pb * 10;
}

const state = {
  act: 'meadow',          // 'meadow' | 'shop'
  realm: 'study',         // 'study' | 'atlas' | 'singularity' | 'river'
  studyFocus: null,       // null | 'photo' | 'moyan' | 'lab'
  focusedExhibit: null,   // synced helper for shop-modals compatibility
  hoveredExhibit: null,
  hoveredObjectName: null,

  // Act I Sunflower meadow walk, drag-orbit & parallax
  sunflowerWalk: 0.0,
  targetSunflowerWalk: 0.0,
  sunflowerYaw: 0.0,
  targetSunflowerYaw: 0.0,
  sunflowerPitch: 0.0,
  targetSunflowerPitch: 0.0,

  // Pointer NDC for gentle meadow parallax & raycast
  pointerNdcX: 0,
  pointerNdcY: 0,
  smoothPtrX: 0,
  smoothPtrY: 0,

  // Selections across Study props, Atlas cities & Museum drawers
  selectedWorkSlug: 'still-water',
  selectedPoemSlug: 'moyan-01',
  selectedLabSlug: 'rongrong',
  selectedSampleIdx: 0,
  selectedCityName: '上海',
  selectedAtlasRegion: 'all',
  atlasDrawerOpen: false,
  riverWishesOpen: false,
  singularityDoppler: false,

  // Darkroom modal state
  darkroomWorkSlug: 'still-water',
  darkroomPhotoIdx: 0,
  darkroomZoomed: false,
  darkroomPanX: 0,
  darkroomPanY: 0,
  darkroomIntroOpen: false,
  darkroomLoadingToken: 0,

  // Active transition director
  transition: null, // { kind: 'enterRoom'|'exitRoom'|'crossJump', startMs, dur, startPos, startLook }
  transitionTargetAct: null,
  previewDoorWipe: -1,
  previewExitRoom: -1,

  // Room & Cottage asset loading status
  roomLoaded: false,
  roomLoadingPromise: null,
  cottageLoaded: false,
  cottageLoadingPromise: null
};

/* =========================================================================
   2. THREE.JS RENDERER, SCENE, CAMERA, SELECTIVE BLOOM & CAMERA-CONTROLS
   ========================================================================= */
const canvas = document.getElementById('onetake-canvas');
const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  powerPreference: 'high-performance'
});
const dpr = Math.min(window.devicePixelRatio || 1, 1.75);
renderer.setPixelRatio(dpr);
renderer.setSize(window.innerWidth, window.innerHeight);
// Tone mapping handled once via pmndrs ToneMappingEffect (Zero double-tonemap & Zero black-block UnrealBloom!)
renderer.toneMapping = THREE.NoToneMapping;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.localClippingEnabled = true;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x160f22);

const camera = new THREE.PerspectiveCamera(
  getActBaseFov('meadow', 'study', null),
  getViewportAspect(),
  0.08,
  360
);
const camPos = new THREE.Vector3();
const camLook = new THREE.Vector3();

// Open-Source yomotsu/camera-controls for silky damped Shop navigation & mobile pinch-zoom
const shopControls = new CameraControls(camera, canvas);
shopControls.enabled = false;
shopControls.smoothTime = 0.34;
shopControls.draggingSmoothTime = 0.12;
shopControls.dollySpeed = 0.90;
shopControls.azimuthRotateSpeed = 0.85;
shopControls.polarRotateSpeed = 0.72;
shopControls.truckSpeed = 0;

// Procedural neutral-warm IBL for realistic brass, glass & carved walnut highlights
buildProceduralEnvMap(renderer, scene);

const globalAmbient = new THREE.AmbientLight(0xd8c8ba, 0.28);
scene.add(globalAmbient);

// Open-Source pmndrs/postprocessing with SelectiveBloomEffect (HalfFloat + mipmapBlur = zero NaN black blocks & crisp Xuan paper!)
const composer = new EffectComposer(renderer, {
  frameBufferType: THREE.HalfFloatType
});
const renderPass = new RenderPass(scene, camera);
const selectiveBloom = new SelectiveBloomEffect(scene, camera, {
  blendFunction: BlendFunction.ADD,
  mipmapBlur: true,
  luminanceThreshold: 0.68,
  luminanceSmoothing: 0.26,
  intensity: 0.74,
  radius: 0.50
});
selectiveBloom.ignoreBackground = true;
const toneMappingEffect = new ToneMappingEffect({
  mode: ToneMappingMode.ACES_FILMIC
});
const effectPass = new EffectPass(camera, selectiveBloom, toneMappingEffect);
composer.addPass(renderPass);
composer.addPass(effectPass);

const transitionCompositor = createTransitionCompositor(renderer, window.innerWidth, window.innerHeight, dpr);

// Offscreen full-resolution HDR + Depth RT for real-time gravitational lensing behind the Singularity
const bhBgW = Math.max(256, Math.round(window.innerWidth * dpr));
const bhBgH = Math.max(256, Math.round(window.innerHeight * dpr));
const bhBgDepth = new THREE.DepthTexture(bhBgW, bhBgH);
bhBgDepth.type = THREE.UnsignedIntType;
const bhBgRT = new THREE.WebGLRenderTarget(bhBgW, bhBgH, {
  type: THREE.HalfFloatType,
  minFilter: THREE.LinearFilter,
  magFilter: THREE.LinearFilter,
  depthBuffer: true,
  stencilBuffer: false,
  depthTexture: bhBgDepth
});

/* =========================================================================
   3. BUILD ACT STAGES (MEADOW + COMPASS SHOP)
   ========================================================================= */
const sunflowerAct = buildSunflowerAct(dpr);
const roomAct = buildRoomAct(dpr);
roomAct.group.visible = false;

scene.add(sunflowerAct.group);
scene.add(roomAct.group);

function syncBloomSelection() {
  selectiveBloom.selection.clear();
  if (state.act === 'shop' && state.realm === 'singularity') {
    selectiveBloom.inverted = true;
    selectiveBloom.ignoreBackground = false;
    selectiveBloom.luminanceMaterial.threshold = 0.80;
    selectiveBloom.luminanceMaterial.smoothing = 0.25;
    selectiveBloom.intensity = 0.72;
    if (selectiveBloom.mipmapBlurPass) selectiveBloom.mipmapBlurPass.radius = 0.58;
    return;
  }
  selectiveBloom.inverted = false;
  selectiveBloom.ignoreBackground = true;
  selectiveBloom.luminanceMaterial.threshold = 0.68;
  selectiveBloom.luminanceMaterial.smoothing = 0.26;
  selectiveBloom.intensity = state.act === 'meadow' ? 0.68 : 0.64;
  if (selectiveBloom.mipmapBlurPass) selectiveBloom.mipmapBlurPass.radius = 0.50;
  const list = state.act === 'meadow'
    ? (sunflowerAct.getBloomTargets?.() || [])
    : (roomAct.getBloomTargets?.() || []);
  for (const obj of list) {
    if (obj) selectiveBloom.selection.add(obj);
  }
}

/* =========================================================================
   4. ROOM GLB TRACKING, DYNAMIC BOOK TEXTURE & EMBEDDED MINIATURE WORLDS
   ========================================================================= */
const namedObjects = new Map();
const materialsByName = new Map();
const roomInteractiveTargets = [];
const atlasCityGroups = [];
const atlasCityBeacons = [];
const miniRiverBoats = [];
const customShaderUniforms = [];

let atlasFilaments = null;
let miniWaterMat = null;
let canalReflector = null;
let riverWaterMesh = null;
let eaveCatObj = null;
let catBaseScaleY = 1;
let catPetPulse = 0;
let catWhisperIdx = 0;
let rippleCursor = 0;
let simElapsed = 0;
const RIVER_WRAP_SCALE = 0.22;
const RIVER_WRAP_POS_Z = 54.0 * RIVER_WRAP_SCALE - 0.18;

let bookCanvas = null;
let bookTex = null;

function updateBookMoyanTexture() {
  const mat = materialsByName.get('BookSpreadMat');
  if (!mat) return;
  if (!bookCanvas) {
    bookCanvas = document.createElement('canvas');
    bookCanvas.width = 1024;
    bookCanvas.height = 1024;
    bookTex = new THREE.CanvasTexture(bookCanvas);
    bookTex.colorSpace = THREE.SRGBColorSpace;
    bookTex.flipY = false;
    bookTex.anisotropy = 4;
    mat.map = bookTex;
    mat.color.setHex(0xe8dfd0);
    mat.roughness = 0.90;
    mat.needsUpdate = true;
  }
  const ctx = bookCanvas.getContext('2d');
  paintXuanPaperBase(ctx, 1024, 1024);

  const notes = getAllPoems();
  const poem = notes.find((p) => p.slug === state.selectedPoemSlug) || notes[0];
  if (poem) {
    const drawVert = (text, x, yStart, stepY, font, fill) => {
      ctx.font = font;
      ctx.fillStyle = fill;
      ctx.textAlign = 'center';
      let y = yStart;
      for (const ch of String(text || '')) {
        if (y > 930) break;
        ctx.fillText(ch, x, y);
        y += stepY;
      }
    };
    const cleanVertTitle = String(poem.title || '')
      .replaceAll('（', '︵')
      .replaceAll('）', '︶')
      .replaceAll('(', '︵')
      .replaceAll(')', '︶');
    drawVert(cleanVertTitle, 948, 128, 46, 'bold 38px "Noto Serif SC", "Songti SC", serif', '#1a1410');
    drawVert(`${poem.id} · ${poem.date || ''}${poem.place ? ` · ${poem.place}` : ''}`, 878, 140, 30, '22px "Noto Serif SC", serif', '#7c4c34');

    const lines = (poem.body || []).flatMap((st) => st.split('\n')).filter((l) => l.trim());
    const rightCols = [806, 734, 662, 590];
    const leftCols = [440, 368, 296, 224, 152, 80];
    const allCols = [...rightCols, ...leftCols];
    for (let i = 0; i < Math.min(lines.length, allCols.length); i++) {
      drawVert(lines[i], allCols[i], 136, 38, '30px "Noto Serif SC", "Songti SC", serif', '#1d1814');
    }

    if (getSealsMap()[poem.slug]) {
      ctx.save();
      ctx.translate(112, 845);
      ctx.strokeStyle = '#c42e24';
      ctx.fillStyle = 'rgba(196, 46, 36, 0.90)';
      ctx.lineWidth = 5;
      ctx.strokeRect(-38, -38, 76, 76);
      ctx.fillRect(-31, -31, 62, 62);
      ctx.fillStyle = '#f6eedc';
      ctx.font = 'bold 26px "Noto Serif SC", serif';
      ctx.textAlign = 'center';
      ctx.fillText('清', 14, -4);
      ctx.fillText('舟', 14, 24);
      ctx.fillText('之', -14, -4);
      ctx.fillText('印', -14, 24);
      ctx.restore();
    }
  }
  bookTex.needsUpdate = true;
}

function mountToRiverLocal(mx, mz) {
  return {
    x: mx / RIVER_WRAP_SCALE,
    z: (mz - RIVER_WRAP_POS_Z) / RIVER_WRAP_SCALE
  };
}

function triggerRiverRipple(mx, mz) {
  if (!miniWaterMat) return;
  const pt = mountToRiverLocal(mx, mz);
  const slot = miniWaterMat.uniforms.uRipples.value[rippleCursor % 4];
  slot.set(pt.x, pt.z, simElapsed, 1.0);
  rippleCursor++;
}

function spawnWishWithSplash() {
  const res = roomAct.spawnWishLantern((mx, mz) => triggerRiverRipple(mx, mz));
  const spawned = roomAct.getSpawnedLanterns?.();
  if (spawned?.length) {
    const newest = spawned[spawned.length - 1];
    const flameTarget = newest.mesh.userData?.flameMesh || newest.mesh;
    roomAct.registerBloomTarget?.(flameTarget);
    if (state.act === 'shop') syncBloomSelection();
  }
  return res;
}

function buildOutsideCanalClipPlanes() {
  return [
    new THREE.Plane(new THREE.Vector3(0, 0, -1), -5.82)
  ];
}

function bindRoomProceduralTextures() {
  const deskMat = materialsByName.get('DeskTopWood');
  if (deskMat) {
    deskMat.map = makeWalnutTexture();
    const { roughTex, normalTex } = makeLinearRoughNormalMaps(256, 256, (ctx, w, h) => {
      ctx.fillStyle = '#929292';
      ctx.fillRect(0, 0, w, h);
      let s = 31337;
      const rnd = () => { s = (1664525 * s + 1013904223) >>> 0; return s / 4294967296; };
      for (let i = 0; i < 420; i++) {
        const y = rnd() * h;
        const v = Math.round(132 + rnd() * 28);
        ctx.fillStyle = `rgba(${v},${v},${v},0.35)`;
        ctx.fillRect(0, y, w, 1 + rnd() * 2);
      }
    }, 0.25, 1, 1);
    deskMat.roughnessMap = roughTex;
    deskMat.normalMap = normalTex;
    deskMat.normalScale = new THREE.Vector2(0.28, 0.28);
    deskMat.roughness = 0.68;
    deskMat.needsUpdate = true;
  }

  updateBookMoyanTexture();

  for (let i = 0; i < 3; i++) {
    const bpMat = materialsByName.get(`LabBlueprintMat_${i}`);
    if (bpMat) {
      bpMat.map = makeBlueprintTexture(i);
      bpMat.color.setHex(0xffffff);
      bpMat.roughness = 0.72;
      bpMat.emissive = new THREE.Color(0x16424a);
      bpMat.emissiveIntensity = 0.28;
      bpMat.needsUpdate = true;
    }
  }

  for (let i = 0; i < 4; i++) {
    const slMat = materialsByName.get(`HerbariumSlideMat_${i}`);
    if (slMat) {
      slMat.map = makeHerbariumSlideTexture(i);
      slMat.color.setHex(0xffffff);
      slMat.roughness = 0.55;
      slMat.emissive = new THREE.Color(0x1a3028);
      slMat.emissiveIntensity = 0.22;
      slMat.needsUpdate = true;
    }
  }

  applyLightboxPhotoTextures();

  const glassNames = new Set(['GlassCase', 'TerrariumGlass', 'HerbariumGlass', 'Glass_Clear']);
  const physGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0xdff5ff,
    transparent: true,
    opacity: 0.14,
    roughness: 0.06,
    metalness: 0.05,
    reflectivity: 0.9,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    depthWrite: false,
    envMapIntensity: 1.35
  });
  physGlassMat.name = 'GlassCasePhysical';
  roomAct.group.traverse((obj) => {
    if (!obj.isMesh || !obj.material) return;
    if (Array.isArray(obj.material)) {
      obj.material = obj.material.map((m) => (glassNames.has(m?.name) ? physGlassMat : m));
    } else if (glassNames.has(obj.material.name)) {
      obj.material = physGlassMat;
    }
  });
  for (const gName of glassNames) {
    materialsByName.set(gName, physGlassMat);
  }
}

function registerRoomInteractiveMeshes() {
  const interactivePatterns = [
    { prefix: 'Photo_Slide_Card_', role: 'photoCard' },
    { prefix: 'Book_Moyan_Spread', role: 'bookMoyan' },
    { prefix: 'ZhuSha_Seal_Block', role: 'sealBlock' },
    { prefix: 'Herbarium_Slide_', role: 'herbSlide' },
    { prefix: 'Lab_Plate_', role: 'labPlate' }
  ];
  namedObjects.forEach((obj, name) => {
    const match = interactivePatterns.find((p) => name.startsWith(p.prefix));
    if (!match) return;
    obj.traverse((child) => {
      if (!child.isMesh) return;
      if (child.material && typeof child.material.clone === 'function') {
        const origName = child.material.name;
        child.material = child.material.clone();
        child.material.name = origName;
        if (origName === 'BookSpreadMat') {
          materialsByName.set('BookSpreadMat', child.material);
        }
      }
      child.userData.__qzInteractiveName = name;
      child.userData.__qzRole = match.role;
      roomInteractiveTargets.push(child);
    });
  });
}

function ensureRoomLoaded() {
  if (state.roomLoaded) return Promise.resolve();
  if (state.roomLoadingPromise) return state.roomLoadingPromise;

  const loader = new GLTFLoader();
  const texLoader = new THREE.TextureLoader();
  const loadGlb = (url) => new Promise((resolve, reject) => loader.load(url, resolve, undefined, reject));
  const loadTex = (url) => new Promise((resolve, reject) => texLoader.load(url, resolve, undefined, reject));

  state.roomLoadingPromise = Promise.all([
    loadGlb('./assets/curiosity-room.glb'),
    loadGlb('./assets/china-atlas.glb'),
    loadGlb('./assets/jiangnan-river.glb'),
    loadTex('./assets/room-lightmap-warm.webp'),
    loadTex('./assets/room-lightmap-observatory.webp'),
    loadTex('./assets/china-atlas-albedo.webp'),
    loadTex('./assets/china-atlas-normal.webp')
  ]).then(([roomGltf, atlasGltf, riverGltf, warmLm, obsLm, atlasAlbedo, atlasNormal]) => {
    atlasAlbedo.colorSpace = THREE.SRGBColorSpace;
    atlasAlbedo.flipY = false;
    atlasAlbedo.anisotropy = 8;
    atlasAlbedo.needsUpdate = true;
    atlasNormal.flipY = false;
    atlasNormal.anisotropy = 8;
    atlasNormal.needsUpdate = true;
    const atlasFloorClip = [new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.02)];
    const atlasMineralMat = new THREE.MeshStandardMaterial({
      name: 'AtlasMineralJade',
      color: 0xffffff,
      map: atlasAlbedo,
      normalMap: atlasNormal,
      normalScale: new THREE.Vector2(0.85, -0.85),
      roughness: 0.52,
      metalness: 0.05,
      vertexColors: false,
      clippingPlanes: atlasFloorClip
    });
    roomAct.group.add(roomGltf.scene);
    roomAct.applyRoomDualLightmaps?.(roomGltf.scene, warmLm, obsLm);
    roomGltf.scene.traverse((obj) => {
      if (obj.name) namedObjects.set(obj.name, obj);
      if (obj.isMesh && obj.material) {
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of mats) {
          if (m.name && !materialsByName.has(m.name)) {
            materialsByName.set(m.name, m);
          }
        }
        // Only register true glowing lamp/lantern fixtures to SelectiveBloom (explicitly omit Book_Moyan_Spread!)
        const nm = obj.name || '';
        const isWarmFixture = /Lamp_Shade|Glow|Sconce|Lantern|Candle/i.test(nm) ||
          mats.some((m) => (m?.emissiveIntensity || 0) > 0.35 && m?.name !== 'BookSpreadMat');
        if (isWarmFixture && nm !== 'Book_Moyan_Spread') {
          roomAct.registerBloomTarget(obj);
        }
      }
    });
    bindRoomProceduralTextures();
    registerRoomInteractiveMeshes();

    // 2. Embed China Atlas onto Center Pedestal (ready for Phase 4 DEM replacement!)
    const atlasWrap = new THREE.Group();
    atlasWrap.name = 'Mini_ChinaAtlas_Inner';
    atlasWrap.scale.setScalar(0.082);
    atlasWrap.position.set(0.0, -0.02, 41.5 * 0.082);
    atlasWrap.add(atlasGltf.scene);
    roomAct.miniAtlasMount.add(atlasWrap);

    const cityLocalPositions = new Array(22);
    atlasGltf.scene.traverse((obj) => {
      if (obj.name) namedObjects.set(`Atlas_${obj.name}`, obj);
      if (obj.name === 'Atlas_Orbital_Ring') {
        namedObjects.set('Atlas_Orbital_Ring', obj);
        obj.rotation.set(0.08, 0.0, 0.04);
        obj.scale.setScalar(0.95);
      }
      const beaconGroupMatch = obj.name.match(/^City_Beacon_(\d+)$/);
      if (beaconGroupMatch) {
        const idx = parseInt(beaconGroupMatch[1], 10);
        cityLocalPositions[idx] = obj.position.clone();
        atlasCityGroups[idx] = obj;
      }
      if (obj.isMesh) {
        if (obj.name === 'Atlas_Sea_Basin') {
          obj.material = buildAtlasSeaShader(customShaderUniforms);
        } else if (obj.name.includes('Yangtze')) {
          obj.material = buildAtlasRiverShader(0x289088, 0x8efae8, 2.2, customShaderUniforms);
        } else if (obj.name.includes('Yellow')) {
          obj.material = buildAtlasRiverShader(0xb88230, 0xffe08a, 2.5, customShaderUniforms);
        } else if (obj.name.includes('Xijiang') || obj.name.includes('Pearl')) {
          obj.material = buildAtlasRiverShader(0x2a7a96, 0x8ce2ff, 2.0, customShaderUniforms);
        } else if (obj.name.startsWith('River_Spline_')) {
          obj.material = buildAtlasRiverShader(0x2c7d76, 0x76e8d4, 1.8, customShaderUniforms);
        } else if (obj.name === 'China_Mainland_Relief_0' || obj.name === 'China_Hainan_Relief_0' || obj.name === 'China_Taiwan_Relief_0') {
          obj.material = atlasMineralMat;
        } else {
          if (obj.material && obj.material.clone) {
            obj.material = obj.material.clone();
            obj.material.clippingPlanes = atlasFloorClip;
            obj.material.needsUpdate = true;
          }
          const coreMatch = obj.name.match(/^City_Beacon_(Core|Base)_(\d+)$/);
          if (coreMatch) {
            const idx = parseInt(coreMatch[2], 10);
            if (obj.material && obj.material.clone) obj.material = obj.material.clone();
            obj.userData.__qzInteractiveName = obj.name;
            obj.userData.__qzRole = 'cityBeacon';
            obj.userData.__qzCityIndex = idx;
            if (coreMatch[1] === 'Core') {
              atlasCityBeacons[idx] = obj;
              roomAct.registerBloomTarget(obj);
            }
            roomInteractiveTargets.push(obj);
          }
        }
      }
    });

    atlasFilaments = buildAtlasGoldenFilaments(cityLocalPositions, PLACES_22, customShaderUniforms);
    atlasGltf.scene.add(atlasFilaments.group);
    roomAct.registerBloomTarget(atlasFilaments.group);

    // 3. Embed Jiangnan River Outside the Back Lattice Casement Window (Phase 2 Open-Window Canal!)
    const clipPlanes = buildOutsideCanalClipPlanes();
    const riverWrap = new THREE.Group();
    riverWrap.name = 'Mini_JiangnanRiver_Inner';
    riverWrap.scale.setScalar(RIVER_WRAP_SCALE);
    riverWrap.position.set(0.0, 6.50 * RIVER_WRAP_SCALE - 0.18, RIVER_WRAP_POS_Z);
    riverWrap.add(riverGltf.scene);
    roomAct.miniRiverMount.add(riverWrap);

    miniWaterMat = buildMiniRiverWaterMaterial(clipPlanes);
    if (!canalReflector) {
      canalReflector = createCanalPlanarReflector(renderer, isCompactMobile());
    }
    miniWaterMat.uniforms.uReflectMap.value = canalReflector.texture;
    miniWaterMat.uniforms.uReflectMatrix.value = canalReflector.textureMatrix;
    miniWaterMat.uniforms.uHasReflect.value = 1.0;
    customShaderUniforms.push(miniWaterMat.uniforms.uTime);

    let boatCounter = 0;
    const boatByIndex = new Map();
    riverGltf.scene.traverse((obj) => {
      const boatMatch = obj.name.match(/^River_Boat_Lantern_(\d+)$/);
      if (boatMatch) {
        const bIdx = parseInt(boatMatch[1], 10);
        const rec = {
          obj,
          index: bIdx,
          baseY: obj.position.y,
          phase: boatCounter * 1.18,
          lanternOffset: new THREE.Vector3(0, 0.65, 1.54)
        };
        miniRiverBoats.push(rec);
        boatByIndex.set(bIdx, rec);
        boatCounter++;
      }
      if (obj.name === 'Roof_Cat_3D') {
        eaveCatObj = obj;
        catBaseScaleY = obj.scale.y || 1.0;
      }

      if (!obj.isMesh) return;
      const bowLampMatch = obj.name.match(/^Boat_Lantern_(\d+)$/);
      if (bowLampMatch && obj.geometry) {
        const bIdx = parseInt(bowLampMatch[1], 10);
        const rec = boatByIndex.get(bIdx);
        if (rec) {
          obj.geometry.computeBoundingBox();
          obj.geometry.boundingBox.getCenter(rec.lanternOffset);
        }
        roomAct.registerBloomTarget(obj);
      }
      if (/Lantern/i.test(obj.name)) {
        roomAct.registerBloomTarget(obj);
      }
      if (obj.name === 'River_Bed' || obj.name.includes('Water')) {
        obj.material = miniWaterMat;
        riverWaterMesh = obj;
      } else if (obj.material) {
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        const isCatChild = Boolean(obj.parent && obj.parent.name === 'Roof_Cat_3D');
        mats.forEach((m) => {
          m.clippingPlanes = clipPlanes;
          m.clipShadows = true;
          const mName = m?.name || '';
          if (/RiverTilePigment/i.test(mName)) {
            applyDynamicSnowShader(m, uRiverSnow, {
              cacheKey: 'river-tile',
              strength: 0.88,
              maxCover: 0.72,
              minNy: 0.38,
              maxNy: 0.82,
              freq: 2.2,
              tint: [0.76, 0.83, 0.95]
            });
          } else if (/RiverGranitePigment/i.test(mName)) {
            applyDynamicSnowShader(m, uRiverSnow, {
              cacheKey: 'river-granite',
              strength: 0.48,
              maxCover: 0.44,
              minNy: 0.58,
              maxNy: 0.90,
              freq: 2.4,
              tint: [0.74, 0.81, 0.93]
            });
          } else if (isCatChild) {
            applyDynamicSnowShader(m, uRiverSnow, {
              cacheKey: 'river-cat',
              strength: 0.30,
              maxCover: 0.28,
              minNy: 0.65,
              maxNy: 0.95,
              freq: 6.0,
              tint: [0.80, 0.86, 0.96]
            });
          }
          m.needsUpdate = true;
        });
      }
      if (obj.name.startsWith('Boat_') || (obj.parent && obj.parent.name.startsWith('River_Boat_Lantern_'))) {
        obj.userData.__qzInteractiveName = obj.name;
        obj.userData.__qzRole = 'riverLantern';
        roomInteractiveTargets.push(obj);
      }
      if (obj.parent && obj.parent.name === 'Roof_Cat_3D') {
        obj.userData.__qzInteractiveName = 'Roof_Cat_3D';
        obj.userData.__qzRole = 'riverCat';
        roomInteractiveTargets.push(obj);
      }
    });

    highlightSelectedCityBeacon();
    state.roomLoaded = true;
    if (state.act === 'shop') syncBloomSelection();
    setTimeout(() => warmUpActShaders('shop'), 60);
  }).catch((err) => {
    console.error('[CuriosityRoom] Failed loading miniature GLBs:', err);
    state.roomLoadingPromise = null;
    throw err;
  });

  return state.roomLoadingPromise;
}

function ensureSunflowerCottageLoaded() {
  if (state.cottageLoaded) return Promise.resolve();
  if (state.cottageLoadingPromise) return state.cottageLoadingPromise;

  const loader = new GLTFLoader();
  state.cottageLoadingPromise = new Promise((resolve, reject) => {
    loader.load(
      './assets/sunflower-cottage.glb',
      (gltf) => {
        sunflowerAct.mountSculptedCottage(gltf.scene);
        state.cottageLoaded = true;
        const ld = document.getElementById('cinema-loader');
        if (ld) {
          ld.classList.add('is-ready', 'is-hidden');
          ld.hidden = true;
        }
        if (state.act === 'meadow') syncBloomSelection();
        setTimeout(() => warmUpActShaders('meadow'), 60);
        resolve();
      },
      undefined,
      (err) => {
        console.error('[SunflowerCottage] Failed loading sunflower-cottage.glb:', err);
        state.cottageLoadingPromise = null;
        reject(err);
      }
    );
  });
  return state.cottageLoadingPromise;
}

function highlightSelectedCityBeacon() {
  const sel = PLACES_22.find((p) => p.name === state.selectedCityName);
  const selIdx = sel ? sel.index : 15;
  const region = state.selectedAtlasRegion || 'all';

  for (let idx = 0; idx < PLACES_22.length; idx++) {
    const place = PLACES_22[idx];
    const grp = atlasCityGroups[idx];
    const core = atlasCityBeacons[idx];
    const isSel = idx === selIdx;
    const inRegion = region === 'all' || place.group === region;

    if (grp) {
      grp.scale.setScalar(isSel ? 1.48 : (inRegion ? 1.0 : 0.84));
    }
    if (core && core.material && core.material.emissive) {
      if (isSel) {
        core.material.emissive.setHex(0xffc966);
        core.material.emissiveIntensity = 2.2;
      } else if (inRegion) {
        core.material.emissive.setHex(place.hasDirectPoem ? 0xffd27d : 0x5fe2cc);
        core.material.emissiveIntensity = 1.15;
      } else {
        core.material.emissive.setHex(0x3a645e);
        core.material.emissiveIntensity = 0.25;
      }
    }
  }
  atlasFilaments?.updateEmphasis(selIdx, region);
}

/* =========================================================================
   5. MODALS & UI CONTROLLER
   ========================================================================= */
const lightboxTexLoader = new THREE.TextureLoader();
function applyLightboxPhotoTextures(customPhotos = getCustomPhotos()) {
  const fallbackFiles = ['./assets/lake-640.jpg', './assets/dunes-640.jpg', './assets/forest-640.jpg'];
  for (let i = 0; i < 3; i++) {
    const pMat = materialsByName.get(`PhotoThumbMat_${i}`);
    if (!pMat) continue;
    const customSrc = customPhotos[i]?.thumbUrl || customPhotos[i]?.mainUrl;
    const src = customSrc || fallbackFiles[i];
    const tex = lightboxTexLoader.load(src, () => {
      tex.needsUpdate = true;
      pMat.needsUpdate = true;
    });
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.flipY = false;
    pMat.map = tex;
    pMat.color.setHex(0xffffff);
    pMat.emissiveMap = tex;
    pMat.emissive = new THREE.Color(0xfff0d4);
    pMat.emissiveIntensity = 0.36;
    pMat.roughness = 0.34;
    pMat.needsUpdate = true;
  }
}

const modals = createShopModals({
  state,
  onUpdateBookMoyan: () => updateBookMoyanTexture(),
  onTriggerSealStamp: () => roomAct.triggerSealStamp(),
  onTriggerSingularityPulse: () => roomAct.triggerSingularityPulse(),
  onCustomPhotosChanged: (photos) => applyLightboxPhotoTextures(photos),
  onWeatherChanged: (eff) => {
    currentEffectiveWeather = eff || 'snow';
    sunflowerAct.setWeather?.(eff);
    roomAct.setWeather?.(eff);
  },
  onSetSingularityDoppler: (enabled) => {
    state.singularityDoppler = Boolean(enabled);
    roomAct.setSingularityDoppler?.(state.singularityDoppler);
    modals.renderExhibitDeck(true);
  },
  onSpawnWishLantern: () => spawnWishWithSplash(),
  onFocusExhibit: (id) => {
    if (id === 'atlas' || id === 'river' || id === 'singularity') {
      if (state.act !== 'shop') goAct('shop', true).then(() => setRealm(id));
      else setRealm(id);
    } else if (id === 'photo' || id === 'moyan' || id === 'lab') {
      if (state.act !== 'shop') goAct('shop', true).then(() => focusStudyItem(id));
      else focusStudyItem(id);
    } else {
      if (state.act !== 'shop') goAct('shop', true);
      else setRealm('study');
    }
  },
  onSelectCity: (cityName) => {
    state.selectedCityName = cityName;
    highlightSelectedCityBeacon();
    modals.renderExhibitDeck(true);
  },
  onSelectAtlasRegion: (region) => {
    state.selectedAtlasRegion = region || 'all';
    if (region !== 'all') {
      const cur = PLACES_22.find((p) => p.name === state.selectedCityName);
      if (!cur || cur.group !== region) {
        const firstInRegion = PLACES_22.find((p) => p.group === region);
        if (firstInRegion) state.selectedCityName = firstInRegion.name;
      }
    }
    highlightSelectedCityBeacon();
    modals.renderExhibitDeck(true);
  }
});

/* =========================================================================
   6. ACT ATMOSPHERE, HUD SYNC & LIGHTWEIGHT SPATIAL MARKERS
   ========================================================================= */
function setCameraFov(fov) {
  if (Math.abs(camera.fov - fov) > 0.01) {
    camera.fov = fov;
    camera.updateProjectionMatrix();
  }
}

function applyActAtmosphere(act, realm = state.realm) {
  sunflowerAct.group.visible = (act === 'meadow');
  roomAct.group.visible = (act === 'shop');

  if (act === 'meadow') {
    scene.background.setHex(0x160f22);
    scene.fog = new THREE.FogExp2(0x1d1328, 0.0088);
    globalAmbient.color.setHex(0x8878a4);
    globalAmbient.intensity = 0.24;
    selectiveBloom.intensity = 0.68;
  } else {
    scene.background.setHex(realm === 'singularity' ? 0x020308 : 0x04060d);
    scene.fog = null;
    globalAmbient.color.setHex(realm === 'singularity' ? 0x263556 : 0x485e88);
    globalAmbient.intensity = realm === 'singularity' ? 0.08 : 0.16;
    selectiveBloom.intensity = realm === 'singularity' ? 0.72 : 0.64;
  }
  modals?.syncSoundscapeScene?.(act, realm);
}

function warmUpActShaders(actName) {
  if (state.transition || state.previewDoorWipe >= 0 || state.previewExitRoom >= 0) {
    return;
  }
  const prevPos = camera.position.clone();
  const prevQuat = camera.quaternion.clone();
  const prevFov = camera.fov;
  applyActAtmosphere(actName, state.realm);
  camera.updateMatrixWorld(true);
  transitionCompositor.warmUp(() => renderer.render(scene, camera));
  applyActAtmosphere(state.act, state.realm);
  camera.position.copy(prevPos);
  camera.quaternion.copy(prevQuat);
  setCameraFov(prevFov);
  camera.updateMatrixWorld(true);
}

function syncHudUI() {
  const displayAct = state.transitionTargetAct || state.act;
  state.focusedExhibit = state.realm === 'study' ? state.studyFocus : state.realm;

  document.body.dataset.act = displayAct;
  document.body.dataset.realm = state.realm;
  document.body.dataset.inspect = state.focusedExhibit || 'none';

  const dialDeg = ROOM_REALMS[state.realm]?.dialDeg ?? 0;
  document.documentElement.style.setProperty('--dial-deg', `${dialDeg}deg`);

  const badge = document.getElementById('hud-act-badge');
  if (badge) {
    if (displayAct === 'meadow') {
      badge.textContent = 'ACT I · 暮色花海';
    } else if (state.realm === 'study' && state.studyFocus) {
      const ex = getExhibitById(state.studyFocus);
      badge.textContent = `ACT II · ${ex ? ex.name : '微光文房'}`;
    } else {
      const rm = ROOM_REALMS[state.realm] || ROOM_REALMS.study;
      badge.textContent = `ACT II · ${rm.name}`;
    }
  }

  document.querySelectorAll('.act-pill[data-act-target]').forEach((btn) => {
    btn.classList.toggle('is-active', btn.dataset.actTarget === displayAct);
  });

  const inTransition = Boolean(state.transition) || state.previewDoorWipe >= 0 || state.previewExitRoom >= 0;
  const meadowBar = document.getElementById('act-meadow-bar');
  const compassDock = document.getElementById('compass-dock');
  const studySubbar = document.getElementById('study-subbar');
  const storyCue = document.getElementById('realm-story-cue');

  if (meadowBar) meadowBar.hidden = inTransition || (state.act !== 'meadow');
  if (compassDock) compassDock.hidden = inTransition || (state.act !== 'shop');
  if (studySubbar) studySubbar.hidden = inTransition || !(state.act === 'shop' && state.realm === 'study');

  if (storyCue) {
    const rm = ROOM_REALMS[state.realm] || ROOM_REALMS.study;
    storyCue.textContent = rm.cueText;
    storyCue.dataset.nextRealm = rm.nextRealm;
  }

  document.querySelectorAll('.realm-pill[data-realm]').forEach((btn) => {
    const isAct = btn.dataset.realm === state.realm;
    btn.classList.toggle('is-active', isAct);
    btn.setAttribute('aria-pressed', String(isAct));
  });

  document.querySelectorAll('.study-chip[data-study]').forEach((btn) => {
    const target = btn.dataset.study === 'none' ? null : btn.dataset.study;
    const isAct = state.realm === 'study' && state.studyFocus === target;
    btn.classList.toggle('is-active', isAct);
  });

  modals.renderExhibitDeck(true);
}

/* ---------- Lightweight Spatial Pins (Zero Crowded Numbered Plaques!) ---------- */
const markerLayer = document.getElementById('spatial-markers');
const markerNodes = new Map();
const projVec = new THREE.Vector3();

function ensureMarker(id, label, sub, onClick, isWhisper = false) {
  if (!markerLayer) return null;
  let el = markerNodes.get(id);
  if (!el) {
    el = document.createElement('button');
    el.type = 'button';
    el.className = isWhisper ? 'spatial-pin is-study-whisper' : 'spatial-pin';
    el.innerHTML = `<span class="pin-dot"></span><span class="pin-label">${label}</span>${sub ? `<span class="pin-sub">${sub}</span>` : ''}`;
    el.addEventListener('click', (e) => {
      e.stopPropagation();
      onClick();
    });
    markerLayer.appendChild(el);
    markerNodes.set(id, el);
  }
  return el;
}

function updateSpatialMarkers() {
  if (!markerLayer) return;
  const activeIds = new Set();
  const w = window.innerWidth;
  const h = window.innerHeight;
  const placePin = (id, worldPos, label, sub, onClick, isWhisper = false) => {
    const el = ensureMarker(id, label, sub, onClick, isWhisper);
    if (!el) return;
    projVec.copy(worldPos).project(camera);
    const onScreen = projVec.z > -1 && projVec.z < 1 && projVec.x > -0.96 && projVec.x < 0.96 && projVec.y > -0.82 && projVec.y < 0.84;
    if (!onScreen) {
      el.hidden = true;
      el.style.opacity = '0';
      el.style.pointerEvents = 'none';
      return;
    }
    activeIds.add(id);
    const compact = w <= 680;
    const padX = compact ? 64 : 84;
    const padTop = compact ? 112 : 94;
    const padBot = compact ? (state.act === 'shop' ? 128 : 96) : 90;
    const sx = clamp((projVec.x * 0.5 + 0.5) * w, padX, Math.max(padX, w - padX));
    const sy = clamp((-projVec.y * 0.5 + 0.5) * h, padTop, Math.max(padTop, h - padBot));
    el.hidden = false;
    el.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -100%)`;
    el.style.opacity = '1';
    el.style.pointerEvents = 'auto';
  };

  if (!state.transition && state.previewDoorWipe < 0 && state.previewExitRoom < 0) {
    if (state.act === 'meadow') {
      // Anchored beside the warm porch lantern rather than covering the upper gable window (UI-02)
      placePin('cottage', new THREE.Vector3(1.74, 2.92, -15.35), '清舟杂货铺', '随萤火虫入屋', () => startEnterRoomTransition(), false);
    } else if (state.act === 'shop' && state.realm === 'study' && !state.studyFocus) {
      // Only 3 quiet breathing study whispers dynamically tracking the Moving Compass Desk anchors (UI-02)
      const getAnchorPos = (anchorName, fx, fy, fz) => {
        const aObj = namedObjects.get(anchorName);
        if (aObj) {
          const out = new THREE.Vector3();
          aObj.getWorldPosition(out);
          return out;
        }
        return new THREE.Vector3(fx, fy, fz);
      };
      placePin('study-photo', getAnchorPos('Anchor_Mini_PhotoBox', -3.30, 1.95, 0.28), '摄影暗箱', '', () => focusStudyItem('photo'), true);
      placePin('study-moyan', getAnchorPos('Anchor_Mini_MoyanDesk', -1.35, 1.90, 0.08), '墨盐诗卷', '', () => focusStudyItem('moyan'), true);
      placePin('study-lab', getAnchorPos('Anchor_Mini_LabBench', 1.95, 1.95, 0.08), '植物标本', '', () => focusStudyItem('lab'), true);
    }
  }

  markerNodes.forEach((el, id) => {
    if (!activeIds.has(id)) {
      el.hidden = true;
      el.style.opacity = '0';
      el.style.pointerEvents = 'none';
    }
  });
}

/* =========================================================================
   7. CAMERA POSES, REALM COMPASS SWITCHING & SMOOTH TRANSITIONS
   ========================================================================= */
function getSunflowerCameraPose(walk, ptrX = 0, ptrY = 0, yaw = 0, pitch = 0) {
  const z = 9.4 - walk * 17.5;
  const cx = sunflowerAct.pathCenterX(z);
  const gy = sunflowerAct.groundY(cx, z);
  const xOffset = -0.85 * (1.0 - walk);
  const pos = new THREE.Vector3(cx + xOffset + ptrX * 0.40, gy + 1.95 + ptrY * 0.20, z);
  const lookZ = Math.max(-18.5, z - 16.0);
  const baseLook = new THREE.Vector3(sunflowerAct.pathCenterX(lookZ) * 0.5 + ptrX * 0.22, 2.35 + ptrY * 0.16, lookZ);
  if (Math.abs(yaw) < 1e-4 && Math.abs(pitch) < 1e-4) {
    return { pos, look: baseLook };
  }
  const baseDir = baseLook.sub(pos);
  const baseDist = baseDir.length();
  const baseYaw = Math.atan2(baseDir.x, baseDir.z);
  const basePitch = Math.asin(clamp(baseDir.y / baseDist, -0.95, 0.95));
  const yAng = baseYaw - yaw;
  const pAng = clamp(basePitch + pitch, -0.45, 0.78);
  const look = new THREE.Vector3(
    pos.x + Math.sin(yAng) * Math.cos(pAng) * baseDist,
    pos.y + Math.sin(pAng) * baseDist,
    pos.z + Math.cos(yAng) * Math.cos(pAng) * baseDist
  );
  return { pos, look };
}

function getInspectPoseFromExhibit(ex) {
  const cosP = Math.cos(ex.defaultPitch);
  return {
    pos: new THREE.Vector3(
      ex.target.x + Math.sin(ex.defaultYaw) * cosP * ex.defaultDist,
      ex.target.y + Math.sin(ex.defaultPitch) * ex.defaultDist,
      ex.target.z + Math.cos(ex.defaultYaw) * cosP * ex.defaultDist
    ),
    look: ex.target.clone()
  };
}

function configureShopControls(realm, studyFocus, instant = false) {
  if (state.act !== 'shop') {
    shopControls.enabled = false;
    return;
  }
  const modalOpen = !document.getElementById('darkroom-modal')?.hidden ||
    !document.getElementById('dossier-modal')?.hidden ||
    !document.getElementById('ink-atlas')?.hidden;
  shopControls.enabled = !modalOpen && !state.transition;

  let posePos;
  let poseLook;
  let focalOffsetX = 0.0;
  const mobile = isCompactMobile();
  if (realm === 'study') {
    if (studyFocus) {
      const ex = getExhibitById(studyFocus);
      const p = getInspectPoseFromExhibit(ex);
      posePos = p.pos.clone();
      poseLook = p.look.clone();
      focalOffsetX = mobile ? 0.0 : 0.38;
      shopControls.minAzimuthAngle = ex.minYaw;
      shopControls.maxAzimuthAngle = ex.maxYaw;
      shopControls.minPolarAngle = Math.max(0.20, Math.PI * 0.5 - ex.maxPitch);
      shopControls.maxPolarAngle = Math.min(Math.PI * 0.49, Math.PI * 0.5 - ex.minPitch);
      shopControls.minDistance = ex.minDist;
      shopControls.maxDistance = ex.maxDist;
    } else {
      const rm = ROOM_REALMS.study;
      posePos = mobile ? new THREE.Vector3(-0.32, 4.18, 9.75) : rm.pos;
      poseLook = mobile ? new THREE.Vector3(-0.32, 1.24, 0.05) : rm.target;
      focalOffsetX = 0.0;
      shopControls.minAzimuthAngle = -0.62;
      shopControls.maxAzimuthAngle = 0.62;
      shopControls.minPolarAngle = 0.78;
      shopControls.maxPolarAngle = 1.48;
      shopControls.minDistance = 3.8;
      shopControls.maxDistance = mobile ? 11.2 : 9.4;
    }
  } else if (realm === 'singularity') {
    const rm = ROOM_REALMS.singularity;
    posePos = rm.pos.clone();
    poseLook = rm.target.clone();
    focalOffsetX = mobile ? 0.0 : 0.76;
    shopControls.minAzimuthAngle = -Infinity;
    shopControls.maxAzimuthAngle = Infinity;
    shopControls.minPolarAngle = 0.34;
    shopControls.maxPolarAngle = 1.62;
    shopControls.minDistance = 2.35;
    shopControls.maxDistance = 5.2;
  } else if (realm === 'river') {
    const rm = ROOM_REALMS.river;
    posePos = rm.pos.clone();
    poseLook = rm.target.clone();
    focalOffsetX = mobile ? 0.0 : 0.30;
    shopControls.minAzimuthAngle = -0.42;
    shopControls.maxAzimuthAngle = 0.42;
    shopControls.minPolarAngle = 0.86;
    shopControls.maxPolarAngle = 1.48;
    shopControls.minDistance = 3.6;
    shopControls.maxDistance = 7.4;
  } else {
    const ex = getExhibitById(realm);
    const p = getInspectPoseFromExhibit(ex);
    poseLook = p.look.clone();
    posePos = (mobile && realm === 'atlas')
      ? poseLook.clone().add(p.pos.clone().sub(p.look).multiplyScalar(1.28))
      : p.pos.clone();
    focalOffsetX = mobile ? 0.0 : 0.78;
    shopControls.minAzimuthAngle = -Infinity;
    shopControls.maxAzimuthAngle = Infinity;
    shopControls.minPolarAngle = 0.28;
    shopControls.maxPolarAngle = 1.38;
    shopControls.minDistance = 1.45;
    shopControls.maxDistance = (mobile && realm === 'atlas') ? 5.6 : 4.8;
  }

  shopControls.setFocalOffset(focalOffsetX, 0, 0, !instant);
  shopControls.setLookAt(
    posePos.x, posePos.y, posePos.z,
    poseLook.x, poseLook.y, poseLook.z,
    !instant
  );
  if (instant) {
    shopControls.update(0.1);
    camPos.copy(camera.position);
    shopControls.getTarget(camLook);
  }
}

function setDeckCollapsed(collapsed) {
  const deck = document.getElementById('station-deck');
  const deckToggle = document.getElementById('btn-deck-toggle');
  const deckBody = document.getElementById('station-deck-body');
  if (!deck || !deckBody) return;
  const next = Boolean(collapsed);
  deckBody.hidden = next;
  deck.classList.toggle('is-collapsed', next);
  if (deckToggle) {
    deckToggle.textContent = next ? '+' : '—';
    deckToggle.setAttribute('aria-expanded', String(!next));
  }
}

function setRealm(realm, instant = false) {
  if (!ROOM_REALMS[realm]) return;
  state.realm = realm;
  if (realm !== 'study') state.studyFocus = null;
  if (instant) roomAct.snapMorphToRealm?.(realm);
  document.activeElement?.blur?.();
  if (!instant) {
    if (realm === 'singularity') playSingularityHumSound();
    else playChimeSound();
  }
  applyActAtmosphere(state.act, state.realm);
  syncBloomSelection();
  setCameraFov(getActBaseFov(state.act, state.realm, state.studyFocus));
  if (state.act === 'shop') {
    configureShopControls(state.realm, state.studyFocus, instant);
    setDeckCollapsed(isCompactMobile() && realm !== 'study');
  }
  syncHudUI();
}

function focusStudyItem(itemId, instant = false) {
  if (state.act !== 'shop') return;
  if (instant) roomAct.snapMorphToRealm?.('study');
  if (!itemId) {
    state.realm = 'study';
    state.studyFocus = null;
    document.activeElement?.blur?.();
    if (!instant) playWoodTapSound();
  } else {
    state.realm = 'study';
    state.studyFocus = itemId;
    document.activeElement?.blur?.();
    if (!instant) playChimeSound();
    setDeckCollapsed(isCompactMobile());
  }
  applyActAtmosphere('shop', 'study');
  syncBloomSelection();
  setCameraFov(getActBaseFov('shop', 'study', state.studyFocus));
  configureShopControls('study', state.studyFocus, instant);
  syncHudUI();
}

function clearTransitionVeil() {
  const veil = document.getElementById('matchcut-veil');
  if (veil) {
    veil.style.opacity = '0';
    delete veil.dataset.veil;
  }
}

function prepareTransitionStart(targetAct) {
  state.hoveredExhibit = null;
  state.hoveredObjectName = null;
  state.transitionTargetAct = targetAct;
  shopControls.enabled = false;
  document.activeElement?.blur?.();
  clearTransitionVeil();
  syncHudUI();
}

async function startEnterRoomTransition() {
  if (state.transition || state.act === 'shop') return;
  playDoorBellSound();
  prepareTransitionStart('shop');
  await Promise.all([ensureSunflowerCottageLoaded(), ensureRoomLoaded()]);
  if (prefersReducedMotion) {
    goAct('shop', true);
    return;
  }
  state.transition = {
    kind: 'enterRoom',
    startMs: null,
    dur: 2.05,
    startPos: camPos.clone(),
    startLook: camLook.clone()
  };
}

function startExitRoomToMeadow() {
  if (state.transition || state.act === 'meadow') return;
  playWoodTapSound();
  prepareTransitionStart('meadow');
  if (prefersReducedMotion) {
    goAct('meadow', true);
    return;
  }
  state.transition = {
    kind: 'exitRoom',
    startMs: null,
    dur: 1.20,
    startPos: camPos.clone(),
    startLook: camLook.clone()
  };
}

async function goAct(act, instant = false) {
  const target = act === 'shop' ? 'shop' : 'meadow';
  if (target === 'meadow') await ensureSunflowerCottageLoaded();
  if (target === 'shop') await Promise.all([ensureSunflowerCottageLoaded(), ensureRoomLoaded()]);
  if (!instant && !prefersReducedMotion && state.act !== target) {
    if (target === 'shop') {
      await startEnterRoomTransition();
      return;
    }
    startExitRoomToMeadow();
    return;
  }

  state.transition = null;
  state.transitionTargetAct = null;
  state.previewDoorWipe = -1;
  state.previewExitRoom = -1;
  state.act = target;
  if (target === 'meadow') {
    state.sunflowerWalk = state.targetSunflowerWalk = 0;
    state.sunflowerYaw = state.targetSunflowerYaw = 0;
    state.sunflowerPitch = state.targetSunflowerPitch = 0;
    sunflowerAct.setDoorOpen(0, true);
    shopControls.enabled = false;
    const pose = getSunflowerCameraPose(0, 0, 0, 0, 0);
    camPos.copy(pose.pos);
    camLook.copy(pose.look);
    camera.position.copy(camPos);
    camera.lookAt(camLook);
  } else {
    configureShopControls(state.realm, state.studyFocus, true);
  }
  setCameraFov(getActBaseFov(state.act, state.realm, state.studyFocus));
  clearTransitionVeil();
  applyActAtmosphere(state.act, state.realm);
  syncBloomSelection();
  syncHudUI();
}

/* =========================================================================
   8. POINTER CONTROLS, RAYCASTING & KEYBOARD SHORTCUTS
   ========================================================================= */
const raycaster = new THREE.Raycaster();
const ptrVec = new THREE.Vector2();

let isDragging = false;
let dragMoved = 0;
let lastPtrX = 0;
let lastPtrY = 0;

function pickUnderPointer(clientX, clientY) {
  ptrVec.set(
    (clientX / window.innerWidth) * 2 - 1,
    -(clientY / window.innerHeight) * 2 + 1
  );
  raycaster.setFromCamera(ptrVec, camera);

  if (state.act === 'meadow') {
    const hits = raycaster.intersectObjects(sunflowerAct.hitTargets, false);
    return hits.length ? hits[0].object : null;
  }
  if (state.act === 'shop') {
    if (state.realm === 'study' && !state.studyFocus) {
      const hits = raycaster.intersectObjects(roomAct.overviewHits, false);
      return hits.length ? hits[0].object : null;
    }
    const hits = raycaster.intersectObjects(roomInteractiveTargets, false);
    return hits.length ? hits[0].object : null;
  }
  return null;
}

canvas.addEventListener('pointerdown', (e) => {
  if (e.button !== 0) return;
  isDragging = true;
  dragMoved = 0;
  lastPtrX = e.clientX;
  lastPtrY = e.clientY;
  if (state.act === 'meadow') canvas.setPointerCapture?.(e.pointerId);
});

canvas.addEventListener('pointermove', (e) => {
  state.pointerNdcX = (e.clientX / window.innerWidth) * 2 - 1;
  state.pointerNdcY = -(e.clientY / window.innerHeight) * 2 + 1;

  if (isDragging && !state.transition) {
    const dx = e.clientX - lastPtrX;
    const dy = e.clientY - lastPtrY;
    dragMoved += Math.hypot(dx, dy);
    lastPtrX = e.clientX;
    lastPtrY = e.clientY;

    if (state.act === 'meadow') {
      state.targetSunflowerYaw = clamp(state.targetSunflowerYaw - dx * 0.0042, -0.78, 0.78);
      state.targetSunflowerPitch = clamp(state.targetSunflowerPitch + dy * 0.0035, -0.22, 0.42);
      return;
    }
  }

  if (!state.transition) {
    const hit = pickUnderPointer(e.clientX, e.clientY);
    state.hoveredObjectName = hit?.userData?.__qzInteractiveName || null;
    state.hoveredExhibit = hit?.userData?.__qzExhibitId || null;
    canvas.style.cursor = hit ? 'pointer' : 'grab';
  }
});

canvas.addEventListener('pointerup', (e) => {
  if (!isDragging) return;
  isDragging = false;
  if (dragMoved > 7 || state.transition) return;

  const hit = pickUnderPointer(e.clientX, e.clientY);
  if (!hit) return;

  if (state.act === 'meadow' && hit.userData.__qzInteractiveName === 'Sunflower_Cottage') {
    startEnterRoomTransition();
    return;
  }
  if (state.act === 'shop') {
    if (state.realm === 'study' && !state.studyFocus && hit.userData.__qzExhibitId) {
      const id = hit.userData.__qzExhibitId;
      if (id === 'atlas' || id === 'river') setRealm(id);
      else focusStudyItem(id);
      return;
    }
    const role = hit.userData.__qzRole;
    if (role === 'photoCard') {
      const idx = parseInt((hit.userData.__qzInteractiveName || '').replace('Photo_Slide_Card_', ''), 10) || 0;
      const works = archive().works || [];
      const w = works[idx] || works[0];
      modals.openDarkroomViewer(w?.slug || state.selectedWorkSlug, 0);
    } else if (role === 'bookMoyan') {
      modals.openPoemDossier(state.selectedPoemSlug);
    } else if (role === 'sealBlock') {
      const next = togglePoemSeal(state.selectedPoemSlug);
      playWoodTapSound();
      roomAct.triggerSealStamp();
      setTimeout(() => updateBookMoyanTexture(), 260);
      modals.showToast(next ? '寿山石印落纸，已盖「清舟」朱砂印 ✨' : '已轻拭朱砂印记');
      modals.renderExhibitDeck(true);
    } else if (role === 'herbSlide') {
      const idx = parseInt((hit.userData.__qzInteractiveName || '').replace('Herbarium_Slide_', ''), 10);
      if (Number.isFinite(idx)) {
        state.selectedSampleIdx = clamp(idx, 0, 3);
        playChimeSound();
        modals.renderExhibitDeck(true);
      }
    } else if (role === 'labPlate') {
      const idx = parseInt((hit.userData.__qzInteractiveName || '').replace('Lab_Plate_', ''), 10) || 0;
      const labs = archive().labs || [];
      const lab = labs[idx] || labs[0];
      if (lab) {
        state.selectedLabSlug = lab.slug;
        modals.openLabDossier(lab.slug);
      }
    } else if (role === 'cityBeacon') {
      const idx = hit.userData.__qzCityIndex;
      const city = PLACES_22[idx];
      if (city) {
        state.selectedCityName = city.name;
        playWoodTapSound();
        highlightSelectedCityBeacon();
        modals.renderExhibitDeck(true);
      }
    } else if (role === 'riverCat') {
      petRiverCat();
    } else if (role === 'riverLantern') {
      document.getElementById('river-wish-input')?.focus();
      modals.showToast('在展签写下寄语，放出一盏微缩河灯 ✨');
    }
  }
});

canvas.addEventListener('wheel', (e) => {
  if (state.transition) return;
  const openModal = !document.getElementById('darkroom-modal')?.hidden ||
    !document.getElementById('dossier-modal')?.hidden ||
    !document.getElementById('ink-atlas')?.hidden;
  if (openModal) return;

  if (state.act === 'meadow') {
    e.preventDefault();
    state.targetSunflowerWalk = clamp(state.targetSunflowerWalk + e.deltaY * 0.00075, 0.0, 1.0);
  }
}, { passive: false });

/* ---------- HUD Button & Overlay Wiring ---------- */
function bindHudControls() {
  document.querySelectorAll('.act-pill[data-act-target]').forEach((btn) => {
    btn.addEventListener('click', () => goAct(btn.dataset.actTarget));
  });

  document.getElementById('btn-enter-room')?.addEventListener('click', () => startEnterRoomTransition());
  document.getElementById('btn-back-meadow')?.addEventListener('click', () => startExitRoomToMeadow());

  document.querySelectorAll('.realm-pill[data-realm]').forEach((btn) => {
    btn.addEventListener('click', () => {
      playBrassDialSound();
      setRealm(btn.dataset.realm);
    });
  });

  document.getElementById('btn-compass-dial')?.addEventListener('click', () => {
    const rm = ROOM_REALMS[state.realm] || ROOM_REALMS.study;
    playBrassDialSound();
    setRealm(rm.nextRealm);
  });

  document.getElementById('realm-story-cue')?.addEventListener('click', () => {
    const rm = ROOM_REALMS[state.realm] || ROOM_REALMS.study;
    playBrassDialSound();
    setRealm(rm.nextRealm);
  });

  document.querySelectorAll('.study-chip[data-study]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = btn.dataset.study === 'none' ? null : btn.dataset.study;
      focusStudyItem(target);
    });
  });

  const deck = document.getElementById('station-deck');
  const deckHead = deck?.querySelector('.station-deck-head');
  const deckToggle = document.getElementById('btn-deck-toggle');
  const deckBody = document.getElementById('station-deck-body');
  if (deckToggle && deckBody) {
    deckToggle.addEventListener('click', (e) => {
      e.stopPropagation();
      setDeckCollapsed(!deckBody.hidden);
    });
  }
  if (deckHead && deck && deckBody) {
    deckHead.addEventListener('click', (e) => {
      if (e.target.closest('button')) return;
      if (deck.classList.contains('is-collapsed')) {
        setDeckCollapsed(false);
      }
    });
  }

  // Ink Atlas Overlay
  const atlas = document.getElementById('ink-atlas');
  const openAtlas = () => {
    if (!atlas) return;
    atlas.hidden = false;
    atlas.setAttribute('aria-hidden', 'false');
    shopControls.enabled = false;
    modals.openModalFocus(atlas);
  };
  const closeAtlas = () => {
    if (!atlas) return;
    atlas.hidden = true;
    atlas.setAttribute('aria-hidden', 'true');
    if (state.act === 'shop' && !state.transition) shopControls.enabled = true;
    modals.closeModalFocus();
  };
  document.getElementById('btn-menu-open')?.addEventListener('click', openAtlas);
  document.getElementById('btn-atlas-open')?.addEventListener('click', openAtlas);
  document.getElementById('atlas-close')?.addEventListener('click', closeAtlas);
  document.getElementById('atlas-backdrop')?.addEventListener('click', closeAtlas);

  atlas?.querySelectorAll('[data-atlas-act]').forEach((btn) => {
    btn.addEventListener('click', () => {
      closeAtlas();
      goAct(btn.dataset.atlasAct);
    });
  });
  atlas?.querySelectorAll('[data-atlas-realm]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      closeAtlas();
      const targetRealm = btn.dataset.atlasRealm;
      if (state.act !== 'shop') await goAct('shop', true);
      setRealm(targetRealm);
    });
  });
  atlas?.querySelectorAll('[data-atlas-study]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      closeAtlas();
      const itemId = btn.dataset.atlasStudy;
      if (state.act !== 'shop') await goAct('shop', true);
      focusStudyItem(itemId);
    });
  });

  window.addEventListener('keydown', (e) => {
    const tag = (document.activeElement?.tagName || '').toLowerCase();
    if (tag === 'input' || tag === 'textarea' || tag === 'select') return;

    const drOpen = !document.getElementById('darkroom-modal')?.hidden;
    const dsOpen = !document.getElementById('dossier-modal')?.hidden;
    const atOpen = !document.getElementById('ink-atlas')?.hidden;

    if (e.key === 'Escape') {
      if (drOpen) { modals.closeDarkroomViewer(); return; }
      if (dsOpen) { modals.closeDossier(); return; }
      if (atOpen) { closeAtlas(); return; }
      if (state.act === 'shop' && state.realm === 'study' && state.studyFocus) {
        focusStudyItem(null);
      }
    }
    if (drOpen) {
      if (e.key === 'ArrowLeft') modals.stepDarkroomPhoto(-1);
      if (e.key === 'ArrowRight') modals.stepDarkroomPhoto(1);
    } else if (!dsOpen && !atOpen && !state.transition && state.act === 'shop') {
      const keyRealmMap = { '1': 'study', '2': 'atlas', '3': 'singularity', '4': 'river' };
      const targetRealm = keyRealmMap[e.key];
      if (targetRealm && targetRealm !== state.realm) {
        playBrassDialSound();
        setRealm(targetRealm);
      }
    }
  });
}

/* =========================================================================
   9. MAIN CINEMA RENDER LOOP & CLEAN OPTICAL TRANSITION DIRECTOR
   ========================================================================= */
const clock = new THREE.Clock();
const easeOutCubic = (t) => 1 - Math.pow(1 - clamp(t, 0, 1), 3);
const smoothstepJS = (e0, e1, x) => {
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
};

const _vHigh = new THREE.Vector3();
const _vMeadPos = new THREE.Vector3();
const _vMeadLook = new THREE.Vector3();
const _vRoomPos = new THREE.Vector3();
const _vRoomLook = new THREE.Vector3();

const uRiverSnow = { value: 1.0 };
let currentEffectiveWeather = 'snow';

function updateActiveWorldSimulations(elapsed, dt) {
  if (sunflowerAct.group.visible) {
    sunflowerAct.update(elapsed, camera, state.smoothPtrX, state.smoothPtrY, state.sunflowerWalk, prefersReducedMotion, dt);
  }
  if (roomAct.group.visible) {
    roomAct.update({
      elapsed,
      dt,
      camera,
      realm: state.realm,
      focusedExhibitId: state.focusedExhibit,
      hoveredExhibitId: state.hoveredExhibit,
      selectedSampleIdx: state.selectedSampleIdx,
      namedObjects,
      materialsByName,
      atlasFilaments,
      atlasCityBeacons,
      prefersReducedMotion
    });
    const riverSnowTarget = currentEffectiveWeather === 'snow' ? 1.0 : 0.0;
    uRiverSnow.value += (riverSnowTarget - uRiverSnow.value) * Math.min(1, dt * 3.5);
    if (miniWaterMat?.uniforms?.uRainAmount) {
      const rainTarget = currentEffectiveWeather === 'rain' ? 1.0 : 0.0;
      miniWaterMat.uniforms.uRainAmount.value += (rainTarget - miniWaterMat.uniforms.uRainAmount.value) * Math.min(1, dt * 3.5);
    }
    for (const u of customShaderUniforms) u.value = elapsed;
    const ring = namedObjects.get('Atlas_Orbital_Ring');
    if (ring && !prefersReducedMotion) ring.rotation.y = elapsed * 0.14;

    for (let i = 0; i < miniRiverBoats.length; i++) {
      const b = miniRiverBoats[i];
      if (!prefersReducedMotion) {
        b.obj.position.y = b.baseY + Math.sin(elapsed * 1.45 + b.phase) * 0.06;
        b.obj.rotation.z = Math.sin(elapsed * 1.15 + b.phase) * 0.032;
        b.obj.rotation.x = Math.cos(elapsed * 1.32 + b.phase) * 0.020;
      }
      if (miniWaterMat && i < 6) {
        const bx = b.obj.position.x + b.lanternOffset.x;
        const bz = b.obj.position.z + b.lanternOffset.z;
        miniWaterMat.uniforms.uBoatLights.value[i].set(bx, -6.0, bz);
      }
    }
    if (miniWaterMat) {
      miniWaterMat.uniforms.uBoatLights.value[6].set(-3.05, -4.15, -70.7);
      const wlArr = miniWaterMat.uniforms.uWishLights.value;
      const activeWish = roomAct.getSpawnedLanterns();
      for (let j = 0; j < 8; j++) {
        if (j < activeWish.length) {
          const item = activeWish[j];
          const mp = item.mesh.position;
          const lp = mountToRiverLocal(mp.x, mp.z);
          wlArr[j].set(lp.x, -6.4, lp.z, item.fade ?? 1.0);
        } else {
          wlArr[j].set(0, 0, 0, 0.0);
        }
      }
    }
    if (eaveCatObj && !prefersReducedMotion) {
      catPetPulse = Math.max(0, catPetPulse - dt * 0.9);
      const stretch = Math.sin(catPetPulse * Math.PI);
      const shakeCycle = elapsed % 9.0;
      const snowShake = (currentEffectiveWeather === 'snow' && shakeCycle < 0.45)
        ? Math.sin(shakeCycle * 36.0) * 0.08 * (1.0 - shakeCycle / 0.45)
        : 0.0;
      eaveCatObj.scale.y = catBaseScaleY * (1.0 + 0.025 * Math.sin(elapsed * 2.1) + stretch * 0.16);
      eaveCatObj.rotation.y = Math.sin(elapsed * 0.52) * 0.055 + stretch * 0.34;
      eaveCatObj.rotation.z = snowShake;
    }
  }
}

function renderActScene(actName, pos, look, fov, elapsed, dt, opts = {}) {
  applyActAtmosphere(actName, state.realm);
  setCameraFov(fov);
  camera.position.copy(pos);
  camera.lookAt(look);
  camera.updateMatrixWorld(true);
  if (actName === 'meadow' && typeof opts.doorOpen === 'number') {
    sunflowerAct.setDoorOpen(opts.doorOpen, true);
  }
  updateActiveWorldSimulations(elapsed, dt);
  if (opts.useMainComposer) {
    composer.render(dt);
  } else {
    renderer.render(scene, camera);
  }
}

function renderWarmDoorFrame(pEnter, startPos, startLook, elapsed, dt) {
  clearTransitionVeil();
  const sunFov = getActBaseFov('meadow');
  const roomFov = getActBaseFov('shop', 'study', null);
  const fovBase = pEnter < 0.48 ? sunFov : THREE.MathUtils.lerp(sunFov, roomFov, smoothstepJS(0.48, 0.96, pEnter));
  const fov = fovBase + 5 * Math.pow(Math.sin(pEnter * Math.PI), 1.15) * (1.0 - smoothstepJS(0.70, 1.0, pEnter));
  const doorOpen = clamp(pEnter / 0.30, 0, 1);

  // Follow the stone garden path through the open cottage doorway deep into the warm threshold
  const uPath = clamp(pEnter / 0.68, 0, 1);
  const walkT = 0.38 * uPath + 0.62 * smoothstepJS(0, 1, uPath);
  const destZ = -16.10;
  const curZ = THREE.MathUtils.lerp(startPos.z, destZ, walkT);
  const startBiasX = startPos.x - sunflowerAct.pathCenterX(startPos.z);
  const curX = sunflowerAct.pathCenterX(curZ) + startBiasX * (1.0 - Math.min(1, walkT * 1.45));
  const gyFoyer = sunflowerAct.groundY(0, -18.5);
  const pathY = sunflowerAct.groundY(curX, curZ) + 1.88;
  const foyerY = gyFoyer + 1.82;
  const curY = THREE.MathUtils.lerp(Math.max(startPos.y, pathY), foyerY, Math.pow(walkT, 1.35));
  _vMeadPos.set(curX, curY, curZ);

  const lookZ = THREE.MathUtils.lerp(startLook.z, -20.8, Math.min(1, walkT * 1.12));
  const lookX = sunflowerAct.pathCenterX(Math.max(-18.5, lookZ)) * (1.0 - Math.min(1, walkT * 1.2));
  const lookY = THREE.MathUtils.lerp(startLook.y, gyFoyer + 1.80, Math.min(1, walkT * 1.15));
  _vMeadLook.set(lookX, lookY, lookZ);

  const roomProg = clamp((pEnter - 0.48) / 0.52, 0, 1);
  const roomDecel = easeOutCubic(roomProg);
  _vRoomPos.lerpVectors(_vHigh.set(0.0, 2.85, 9.70), ROOM_OVERVIEW_POS, roomDecel);
  _vRoomLook.copy(ROOM_OVERVIEW_TARGET);

  if (pEnter < 0.48) {
    camPos.copy(_vMeadPos);
    camLook.copy(_vMeadLook);
    renderActScene('meadow', _vMeadPos, _vMeadLook, fov, elapsed, dt, { useMainComposer: true, doorOpen });
  } else if (pEnter < 0.72) {
    if (pEnter >= 0.60 && state.act !== 'shop') {
      state.act = 'shop';
      state.realm = 'study';
      state.studyFocus = null;
      syncBloomSelection();
      syncHudUI();
    }
    const mix = smoothstepJS(0.48, 0.72, pEnter);
    transitionCompositor.renderInto('from', () => renderActScene('meadow', _vMeadPos, _vMeadLook, fov, elapsed, dt, { doorOpen: 1.0 }));
    transitionCompositor.renderInto('to', () => renderActScene('shop', _vRoomPos, _vRoomLook, fov, elapsed, dt));
    camPos.copy(_vRoomPos);
    camLook.copy(_vRoomLook);
    camera.position.copy(camPos);
    camera.lookAt(camLook);
    camera.updateMatrixWorld(true);
    transitionCompositor.composite({
      mode: 'gallery_vignette_dissolve',
      mix,
      time: elapsed,
      aspect: camera.aspect,
      intensity: 1.0,
      warmTint: 0.85,
      bloomBoost: 0.14
    });
  } else {
    if (state.act !== 'shop') {
      state.act = 'shop';
      state.realm = 'study';
      state.studyFocus = null;
      syncBloomSelection();
      syncHudUI();
    }
    camPos.copy(_vRoomPos);
    camLook.copy(_vRoomLook);
    renderActScene('shop', _vRoomPos, _vRoomLook, fov, elapsed, dt, { useMainComposer: true });
  }
}

function renderExitRoomFrame(p, startPos, startLook, elapsed, dt) {
  clearTransitionVeil();
  const fov = THREE.MathUtils.lerp(getActBaseFov('shop', state.realm, state.studyFocus), getActBaseFov('meadow'), smoothstepJS(0.10, 0.72, p));

  const outT = smoothstepJS(0.0, 0.70, p);
  _vRoomPos.set(startPos.x, startPos.y + outT * 0.16, startPos.z + outT * 1.25);
  _vRoomLook.copy(startLook);

  const inT = easeOutCubic(clamp((p - 0.24) / 0.76, 0, 1));
  const meadowWalk = THREE.MathUtils.lerp(0.28, 0.14, inT);
  const meadowPose = getSunflowerCameraPose(meadowWalk, 0, 0);
  const doorOpen = clamp(1.0 - (p - 0.45) / 0.48, 0, 1) * 0.45;

  if (p < 0.24) {
    camPos.copy(_vRoomPos);
    camLook.copy(_vRoomLook);
    renderActScene('shop', _vRoomPos, _vRoomLook, fov, elapsed, dt, { useMainComposer: true });
  } else if (p < 0.70) {
    if (p >= 0.47 && state.act !== 'meadow') {
      state.act = 'meadow';
      state.sunflowerWalk = state.targetSunflowerWalk = 0.14;
      syncBloomSelection();
      syncHudUI();
    }
    const mix = smoothstepJS(0.24, 0.70, p);
    transitionCompositor.renderInto('from', () => renderActScene('shop', _vRoomPos, _vRoomLook, fov, elapsed, dt));
    transitionCompositor.renderInto('to', () => renderActScene('meadow', meadowPose.pos, meadowPose.look, fov, elapsed, dt, { doorOpen }));
    camPos.copy(meadowPose.pos);
    camLook.copy(meadowPose.look);
    camera.position.copy(camPos);
    camera.lookAt(camLook);
    camera.updateMatrixWorld(true);
    transitionCompositor.composite({
      mode: 'gallery_vignette_dissolve',
      mix,
      time: elapsed,
      aspect: camera.aspect,
      intensity: 0.78,
      warmTint: 0.46,
      bloomBoost: 0.24
    });
  } else {
    if (state.act !== 'meadow') {
      state.act = 'meadow';
      state.sunflowerWalk = state.targetSunflowerWalk = 0.14;
      syncBloomSelection();
      syncHudUI();
    }
    camPos.copy(meadowPose.pos);
    camLook.copy(meadowPose.look);
    renderActScene('meadow', meadowPose.pos, meadowPose.look, fov, elapsed, dt, { useMainComposer: true, doorOpen });
  }
}

function captureBlackHoleBackground() {
  if (state.act === 'shop' && state.roomLoaded && roomAct.singularityMount?.visible) {
    const prevRt = renderer.getRenderTarget();
    const prevShadowAuto = renderer.shadowMap.autoUpdate;
    roomAct.singularityMount.visible = false;
    renderer.shadowMap.autoUpdate = false;
    renderer.setRenderTarget(bhBgRT);
    renderer.state.buffers.depth.setMask(true);
    renderer.clear(true, true, false);
    renderer.render(scene, camera);
    renderer.setRenderTarget(prevRt);
    renderer.shadowMap.autoUpdate = prevShadowAuto;
    roomAct.singularityMount.visible = true;
    roomAct.setBlackHoleBackground?.(bhBgRT.texture, bhBgRT.depthTexture, camera);
  } else {
    roomAct.setBlackHoleBackground?.(null, null, null);
  }
}

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(0.05, clock.getDelta());
  const elapsed = clock.elapsedTime;
  simElapsed = elapsed;

  state.smoothPtrX += (state.pointerNdcX - state.smoothPtrX) * Math.min(1, dt * 4.5);
  state.smoothPtrY += (state.pointerNdcY - state.smoothPtrY) * Math.min(1, dt * 4.5);

  if (state.previewDoorWipe >= 0) {
    const porchPreviewStart = getSunflowerCameraPose(0.0, 0, 0);
    renderWarmDoorFrame(state.previewDoorWipe, porchPreviewStart.pos, porchPreviewStart.look, elapsed, dt);
    updateSpatialMarkers();
    return;
  }

  if (state.previewExitRoom >= 0) {
    renderExitRoomFrame(state.previewExitRoom, ROOM_OVERVIEW_POS, ROOM_OVERVIEW_TARGET, elapsed, dt);
    updateSpatialMarkers();
    return;
  }

  if (state.transition) {
    const tr = state.transition;
    if (tr.startMs === null) tr.startMs = performance.now();
    const p = clamp((performance.now() - tr.startMs) / (tr.dur * 1000), 0, 1);

    if (tr.kind === 'enterRoom') {
      renderWarmDoorFrame(p, tr.startPos, tr.startLook, elapsed, dt);
      if (p >= 1) {
        state.act = 'shop';
        state.realm = 'study';
        state.studyFocus = null;
        state.sunflowerYaw = state.targetSunflowerYaw = 0;
        state.sunflowerPitch = state.targetSunflowerPitch = 0;
        state.transitionTargetAct = null;
        state.transition = null;
        setCameraFov(getActBaseFov('shop', 'study', null));
        clearTransitionVeil();
        applyActAtmosphere('shop', 'study');
        syncBloomSelection();
        configureShopControls('study', null, true);
        syncHudUI();
      }
      updateSpatialMarkers();
      return;
    }

    if (tr.kind === 'exitRoom') {
      renderExitRoomFrame(p, tr.startPos, tr.startLook, elapsed, dt);
      if (p >= 1) {
        state.act = 'meadow';
        state.sunflowerWalk = state.targetSunflowerWalk = 0.14;
        state.sunflowerYaw = state.targetSunflowerYaw = 0;
        state.sunflowerPitch = state.targetSunflowerPitch = 0;
        sunflowerAct.setDoorOpen(0, true);
        shopControls.enabled = false;
        state.transitionTargetAct = null;
        state.transition = null;
        setCameraFov(getActBaseFov('meadow'));
        clearTransitionVeil();
        applyActAtmosphere('meadow');
        syncBloomSelection();
        syncHudUI();
      }
      updateSpatialMarkers();
      return;
    }
  }

  // Normal smooth camera loop
  const targetFov = getActBaseFov(state.act, state.realm, state.studyFocus);
  if (Math.abs(camera.fov - targetFov) > 0.02) {
    setCameraFov(camera.fov + (targetFov - camera.fov) * Math.min(1, dt * 6.5));
  } else {
    setCameraFov(targetFov);
  }

  const damp = Math.min(1, dt * 6.5);
  if (state.act === 'meadow') {
    state.sunflowerWalk += (state.targetSunflowerWalk - state.sunflowerWalk) * damp;
    state.sunflowerYaw += (state.targetSunflowerYaw - state.sunflowerYaw) * damp;
    state.sunflowerPitch += (state.targetSunflowerPitch - state.sunflowerPitch) * damp;
    const pose = getSunflowerCameraPose(state.sunflowerWalk, state.smoothPtrX, state.smoothPtrY, state.sunflowerYaw, state.sunflowerPitch);
    camPos.lerp(pose.pos, damp);
    camLook.lerp(pose.look, damp);
    camera.position.copy(camPos);
    camera.lookAt(camLook);
  } else if (state.act === 'shop') {
    const modalOpen = !document.getElementById('darkroom-modal')?.hidden ||
      !document.getElementById('dossier-modal')?.hidden ||
      !document.getElementById('ink-atlas')?.hidden;
    shopControls.enabled = !modalOpen;
    shopControls.update(dt);
    // Hard room bounding-box guard preventing zoom/pitch from breaching ceiling or studio walls (Fix #5)
    camera.position.x = clamp(camera.position.x, -7.2, 7.2);
    camera.position.y = clamp(camera.position.y, 0.45, 5.55);
    camera.position.z = clamp(camera.position.z, -4.8, 9.8);
    camPos.copy(camera.position);
    shopControls.getTarget(camLook);
  }

  updateActiveWorldSimulations(elapsed, dt);
  if (state.act === 'shop' && state.roomLoaded && roomAct.miniRiverMount?.visible && canalReflector && riverWaterMesh) {
    canalReflector.render(scene, camera, riverWaterMesh);
  }
  captureBlackHoleBackground();
  composer.render(dt);
  updateSpatialMarkers();
}

/* =========================================================================
   10. BOOTSTRAP, RESIZE & QA HOOKS
   ========================================================================= */
window.addEventListener('resize', () => {
  const w = window.innerWidth;
  const h = window.innerHeight;
  camera.aspect = w / Math.max(1, h);
  setCameraFov(getActBaseFov(state.act, state.realm, state.studyFocus));
  camera.updateProjectionMatrix();
  if (state.act === 'shop' && !state.transition) {
    configureShopControls(state.realm, state.studyFocus, true);
  }
  renderer.setSize(w, h);
  composer.setSize(w, h);
  transitionCompositor.setSize(w, h, dpr);
  bhBgRT.setSize(Math.max(256, Math.round(w * dpr)), Math.max(256, Math.round(h * dpr)));
});

const initialWeather = resolveEffectiveWeather(getSavedWeatherMode());
currentEffectiveWeather = initialWeather;
uRiverSnow.value = initialWeather === 'snow' ? 1.0 : 0.0;
updateSolarTermHUD(initialWeather);
sunflowerAct.setWeather?.(initialWeather);
roomAct.setWeather?.(initialWeather);
modals.applyWeatherMode?.(getSavedWeatherMode(), true);
modals.bindModalEvents();
bindHudControls();

if (getSavedAmbientPref()) {
  const resumeAmbientOnce = () => {
    window.removeEventListener('pointerdown', resumeAmbientOnce);
    window.removeEventListener('keydown', resumeAmbientOnce);
    modals.setAmbientEnabled(true);
  };
  window.addEventListener('pointerdown', resumeAmbientOnce, { passive: true });
  window.addEventListener('keydown', resumeAmbientOnce, { passive: true });
}

// Instant First-Paint Straight into Sunflower Meadow!
{
  const initPose = getSunflowerCameraPose(0, 0, 0, 0, 0);
  camPos.copy(initPose.pos);
  camLook.copy(initPose.look);
  camera.position.copy(camPos);
  camera.lookAt(camLook);
}
applyActAtmosphere('meadow');
syncBloomSelection();
syncHudUI();

const loaderEl = document.getElementById('cinema-loader');
if (loaderEl) {
  loaderEl.classList.add('is-ready', 'is-hidden');
  setTimeout(() => { loaderEl.hidden = true; }, 220);
}

// Stream Cottage immediately & Room GLBs quietly in background right after first paint!
setTimeout(() => { ensureSunflowerCottageLoaded().catch(() => {}); }, 20);
setTimeout(() => { ensureRoomLoaded().catch(() => {}); }, 180);

// Non-blocking Live-Feed Sync + Shared Lantern (?wish=...&stamp=...) Arrival Flow
(async () => {
  try {
    const feedRes = await fetchLiveFeed();
    window.__qzLiveFeedResult = feedRes;
    if (feedRes?.feed) {
      hydrateLiveFeed(feedRes.feed);
      updateBookMoyanTexture();
      modals.renderExhibitDeck(true);
    }
  } catch { /* ignore */ }

  const incoming = parseIncomingSharedLantern();
  if (incoming) {
    try {
      await ensureRoomLoaded();
      addRiverWish(incoming.text, { stamp: incoming.stamp, source: 'shared', date: '远客寄来' });
      await goAct('shop', true);
      await setRealm('river', true);
      state.riverWishesOpen = true;
      spawnWishWithSplash();
      modals.renderExhibitDeck(true);
      modals.showToast(`收到远客寄来的一盏莲花河灯：「${incoming.text}」 ✨`);
    } catch { /* ignore */ }
  }
})();

// Clean v4.0 QA / Verification Hooks
window.__qzGetState = () => ({
  act: state.act,
  realm: state.realm,
  studyFocus: state.studyFocus,
  focusedExhibit: state.focusedExhibit,
  cottageLoaded: state.cottageLoaded,
  roomLoaded: state.roomLoaded,
  selectedPoemSlug: state.selectedPoemSlug,
  selectedCityName: state.selectedCityName,
  selectedSampleIdx: state.selectedSampleIdx,
  cameraPos: camPos.toArray().map((v) => Number(v.toFixed(2))),
  cameraLook: camLook.toArray().map((v) => Number(v.toFixed(2))),
  cameraFov: Number(camera.fov.toFixed(1)),
  bloomSelectionCount: selectiveBloom.selection.size
});
window.__qzGoAct = (act, instant = true) => goAct(act, instant);
window.__qzSetRealm = async (realm, instant = true) => {
  if (state.act !== 'shop') await goAct('shop', true);
  setRealm(realm, instant);
};
window.__qzFocusStudy = async (id, instant = true) => {
  if (state.act !== 'shop') await goAct('shop', true);
  focusStudyItem(id, instant);
};
window.__qzSetMeadowOrbit = (yaw = 0, pitch = 0, walk = 0, instant = true) => {
  state.targetSunflowerYaw = clamp(yaw, -0.78, 0.78);
  state.targetSunflowerPitch = clamp(pitch, -0.22, 0.42);
  state.targetSunflowerWalk = clamp(walk, 0, 1);
  if (instant) {
    state.sunflowerYaw = state.targetSunflowerYaw;
    state.sunflowerPitch = state.targetSunflowerPitch;
    state.sunflowerWalk = state.targetSunflowerWalk;
    const pose = getSunflowerCameraPose(state.sunflowerWalk, 0, 0, state.sunflowerYaw, state.sunflowerPitch);
    camPos.copy(pose.pos);
    camLook.copy(pose.look);
    camera.position.copy(camPos);
    camera.lookAt(camLook);
  }
};
window.__qzSetDoorOpen = (v) => sunflowerAct.setDoorOpen(v, true);
window.__qzPreviewDoorWipe = async (p) => {
  if (p < 0 || p === null || p === undefined) {
    state.previewDoorWipe = -1;
    await goAct(state.act, true);
    return;
  }
  await Promise.all([ensureSunflowerCottageLoaded(), ensureRoomLoaded()]);
  state.previewExitRoom = -1;
  state.previewDoorWipe = clamp(p, 0, 1);
  state.act = state.previewDoorWipe < 0.59 ? 'meadow' : 'shop';
  syncBloomSelection();
  syncHudUI();
};
window.__qzEnsureRoom = () => ensureRoomLoaded();
window.__qzEnsureCottage = () => ensureSunflowerCottageLoaded();
window.__qzTriggerSeal = () => {
  togglePoemSeal(state.selectedPoemSlug);
  roomAct.triggerSealStamp();
  updateBookMoyanTexture();
  modals.renderExhibitDeck(true);
};
window.__qzSetSingularityMode = (mode) => {
  const dopp = mode === 'doppler' || mode === true;
  state.singularityDoppler = dopp;
  roomAct.setSingularityDoppler?.(dopp);
  modals.renderExhibitDeck(true);
};
window.__qzTriggerStardust = () => {
  roomAct.triggerSingularityPulse();
};
window.__qzSetBlackHoleTime = (sec = 0) => {
  roomAct.blackHoleAct?.setTimeOffset?.(sec);
  updateActiveWorldSimulations(simElapsed, 0.016);
  captureBlackHoleBackground();
  composer.render(0.016);
};
window.__qzSetSingularityMacro = async (enabled = true) => {
  if (state.act !== 'shop') await goAct('shop', true);
  await ensureRoomLoaded();
  setRealm('singularity', true);
  if (enabled) {
    shopControls.setFocalOffset(0, 0, 0, false);
    shopControls.setLookAt(0.0, 2.30, 2.95, 0.0, 2.18, 0.35, false);
    shopControls.update(0.1);
    camPos.copy(camera.position);
    shopControls.getTarget(camLook);
  }
  updateActiveWorldSimulations(simElapsed, 0.016);
  if (state.act === 'shop' && state.roomLoaded && roomAct.miniRiverMount?.visible && canalReflector && riverWaterMesh) {
    canalReflector.render(scene, camera, riverWaterMesh);
  }
  captureBlackHoleBackground();
  composer.render(0.016);
};
window.__qzSetAtlasMacro = async (enabled = true) => {
  if (state.act !== 'shop') await goAct('shop', true);
  await ensureRoomLoaded();
  setRealm('atlas', true);
  if (enabled) {
    shopControls.setFocalOffset(0, 0, 0, false);
    // 1.8x macro close-up over Qinghai-Tibet / Sichuan Basin / Taihang mountain ridges
    shopControls.setLookAt(-0.18, 2.02, 1.82, -0.32, 1.05, 0.25, false);
    shopControls.update(0.1);
    camPos.copy(camera.position);
    shopControls.getTarget(camLook);
  }
  updateActiveWorldSimulations(simElapsed, 0.016);
  composer.render(0.016);
};
window.__qzSetRiverMacro = async (enabled = true) => {
  if (state.act !== 'shop') await goAct('shop', true);
  await ensureRoomLoaded();
  setRealm('river', true);
  if (enabled) {
    shopControls.setFocalOffset(0, 0, 0, false);
    // 1.8x low-angle close-up over canal water surface, stone bridge reflection & drooping willows
    shopControls.setLookAt(0.08, 2.08, -6.10, -0.05, 1.32, -9.85, false);
    shopControls.update(0.1);
    camPos.copy(camera.position);
    shopControls.getTarget(camLook);
  }
  updateActiveWorldSimulations(simElapsed, 0.016);
  if (state.act === 'shop' && state.roomLoaded && roomAct.miniRiverMount?.visible && canalReflector && riverWaterMesh) {
    canalReflector.render(scene, camera, riverWaterMesh);
  }
  composer.render(0.016);
};
function petRiverCat() {
  const CAT_WHISPERS = currentEffectiveWeather === 'snow'
    ? [
        '雪落瓦檐，小猫轻抖毛尖碎雪，替你暖着今晚的灯 ❄️🐾',
        '大雪夜寒，檐下黑猫缩成毛茸茸的一团打起了呼噜 🐾',
        '小猫舔了舔爪尖，替你守望着今夜第七艘归舟 🏮'
      ]
    : [
        '檐下黑猫伸了个懒腰，呼噜声融进水波里 🐾',
        '小猫舔了舔爪尖，替你守望着今夜第七艘归舟 🏮',
        '乌篷舟灯影摇晃，黑猫轻甩尾巴邀你放一盏河灯 ✨'
      ];
  catPetPulse = 1.0;
  playCatPurrSound();
  const msg = CAT_WHISPERS[catWhisperIdx % CAT_WHISPERS.length];
  catWhisperIdx++;
  modals.showToast(msg);
  return msg;
}
window.__qzPetRiverCat = () => petRiverCat();
window.__qzSpawnLantern = () => {
  const res = spawnWishWithSplash();
  updateActiveWorldSimulations(simElapsed, 0.016);
  if (state.act === 'shop' && state.roomLoaded && roomAct.miniRiverMount?.visible && canalReflector && riverWaterMesh) {
    canalReflector.render(scene, camera, riverWaterMesh);
  }
  composer.render(0.016);
  return res;
};
window.__qzStepRiverSim = (seconds = 1.0, steps = 30) => {
  const stepDt = seconds / Math.max(1, steps);
  for (let i = 0; i < steps; i++) {
    simElapsed += stepDt;
    updateActiveWorldSimulations(simElapsed, stepDt);
  }
  if (state.act === 'shop' && state.roomLoaded && roomAct.miniRiverMount?.visible && canalReflector && riverWaterMesh) {
    canalReflector.render(scene, camera, riverWaterMesh);
  }
  composer.render(0.016);
  const lanterns = (roomAct.getSpawnedLanterns?.() || []).map((ln) => ({
    x: Number(ln.x.toFixed(3)),
    z: Number(ln.z.toFixed(3)),
    fade: Number(ln.fade.toFixed(3))
  }));
  return { lanterns, obstacles: roomAct.getRiverBoatObstacles?.() || [] };
};
window.__qzOpenKeepsake = (kind = 'river') => modals.openKeepsakeModal(kind);
window.__qzToggleAmbient = (on) => modals.setAmbientEnabled(on);
window.__qzSetAmbientVolume = (v) => modals.setAmbientVolume(v);
window.__qzSetWeather = (mode) => modals.applyWeatherMode(mode, true);
window.__qzOpenDailyNote = () => modals.openDailyNoteDossier(false);
window.__qzOpenOwnerStudio = (tab = 'content') => modals.openOwnerStudioModal(tab);
window.__qzGetFeedStatus = () => window.__qzLiveFeedResult || null;
window.__qzStepShopOrbit = (dTheta = 0, dPhi = 0) => {
  shopControls.rotate(dTheta, dPhi, false);
  shopControls.update(0.05);
  camPos.copy(camera.position);
  shopControls.getTarget(camLook);
};
window.__qzPreviewRealmMorph = async (fromRealm, toRealm, t) => {
  if (state.act !== 'shop') await goAct('shop', true);
  await ensureRoomLoaded();
  if (t === null || t === undefined || t < 0) {
    roomAct.setMorphOverride(null, null, null);
    setRealm(state.realm, true);
    return roomAct.getMorphState();
  }
  const u = clamp(Number(t) || 0, 0, 1);
  roomAct.setMorphOverride(fromRealm, toRealm, u);
  state.studyFocus = null;
  state.realm = u >= 0.5 ? toRealm : fromRealm;
  applyActAtmosphere('shop', state.realm);
  syncBloomSelection();
  const mobile = isCompactMobile();
  const poseFor = (r) => {
    const rm = ROOM_REALMS[r] || ROOM_REALMS.study;
    if (r === 'atlas') {
      const ex = getExhibitById('atlas');
      const p = getInspectPoseFromExhibit(ex);
      const fx = mobile ? 0.0 : 0.78;
      return { pos: p.pos.clone(), look: p.look.clone(), fx, fov: ex.fov || rm.fov };
    }
    const fx = mobile ? 0.0 : (r === 'singularity' ? 0.76 : (r === 'river' ? 0.30 : 0.0));
    return { pos: rm.pos.clone(), look: rm.target.clone(), fx, fov: rm.fov };
  };
  const pA = poseFor(fromRealm);
  const pB = poseFor(toRealm);
  const k = smoothstepJS(0.08, 0.92, u);
  setCameraFov(THREE.MathUtils.lerp(pA.fov, pB.fov, k));
  const curP = pA.pos.lerp(pB.pos, k);
  const curL = pA.look.lerp(pB.look, k);
  shopControls.setFocalOffset(THREE.MathUtils.lerp(pA.fx, pB.fx, k), 0, 0, false);
  shopControls.setLookAt(curP.x, curP.y, curP.z, curL.x, curL.y, curL.z, false);
  shopControls.update(0.1);
  camPos.copy(camera.position);
  shopControls.getTarget(camLook);
  syncHudUI();
  updateActiveWorldSimulations(simElapsed, 0.016);
  captureBlackHoleBackground();
  composer.render(0.016);
  return roomAct.getMorphState();
};
window.__qzGetScreenBounds = (names = []) => {
  scene.updateMatrixWorld(true);
  camera.updateMatrixWorld(true);
  const w = window.innerWidth;
  const h = window.innerHeight;
  const out = {};
  const box = new THREE.Box3();
  const corner = new THREE.Vector3();
  for (const nm of names) {
    const obj = namedObjects.get(nm) || scene.getObjectByName(nm);
    if (!obj) continue;
    box.setFromObject(obj);
    if (box.isEmpty()) continue;
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (let ix = 0; ix < 2; ix++) {
      for (let iy = 0; iy < 2; iy++) {
        for (let iz = 0; iz < 2; iz++) {
          corner.set(
            ix ? box.max.x : box.min.x,
            iy ? box.max.y : box.min.y,
            iz ? box.max.z : box.min.z
          ).project(camera);
          const sx = (corner.x * 0.5 + 0.5) * w;
          const sy = (-corner.y * 0.5 + 0.5) * h;
          if (sx < minX) minX = sx;
          if (sx > maxX) maxX = sx;
          if (sy < minY) minY = sy;
          if (sy > maxY) maxY = sy;
        }
      }
    }
    out[nm] = {
      minX: Math.round(minX),
      maxX: Math.round(maxX),
      minY: Math.round(minY),
      maxY: Math.round(maxY)
    };
  }
  const deckEl = document.getElementById('station-deck');
  const r = deckEl ? deckEl.getBoundingClientRect() : null;
  return {
    objects: out,
    deckRect: r ? { left: Math.round(r.left), top: Math.round(r.top), right: Math.round(r.right), bottom: Math.round(r.bottom) } : null
  };
};

animate();
