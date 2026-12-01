import * as THREE from './vendor/three/three.module.js';
import { GLTFLoader } from './vendor/three/GLTFLoader.js';
import { EffectComposer } from './vendor/three/postprocessing/EffectComposer.js';
import { RenderPass } from './vendor/three/postprocessing/RenderPass.js';
import { UnrealBloomPass } from './vendor/three/postprocessing/UnrealBloomPass.js';
import { OutputPass } from './vendor/three/postprocessing/OutputPass.js';

import { buildGalaxyAct } from './galaxy-act.js';
import { createDescentRig } from './descent-rig.js';
import { createTransitionCompositor } from './transition-compositor.js';
import { buildSunflowerAct } from './sunflower-act.js';
import {
  buildRoomAct,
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
import { buildMiniRiverWaterMaterial } from './river-water.js';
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
  playChimeSound,
  playWoodTapSound,
  getSealsMap,
  togglePoemSeal
} from './shop-data.js';
import { createShopModals } from './shop-modals.js';

const prefersReducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches || false;

/* =========================================================================
   1. RESPONSIVE VIEWPORT & APPLICATION STATE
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

function getActBaseFov(act, focusedExhibit = null) {
  const pb = getPortraitBoost();
  if (act === 'galaxy') return 44 + pb * 15;
  if (act === 'sunflower') return 44 + pb * 12;
  if (act === 'room') return focusedExhibit ? (44 + pb * 10) : (52 + pb * 12);
  return 44 + pb * 12;
}

function getDefaultGalaxyOrbit() {
  const pb = getPortraitBoost();
  return {
    yaw: 0.28 - pb * 0.14,
    pitch: 0.46 + pb * 0.12,
    dist: 18.8 + pb * 7.2
  };
}

const initGalaxyOrbit = getDefaultGalaxyOrbit();

const state = {
  act: 'galaxy',          // 'galaxy' | 'sunflower' | 'room'
  focusedExhibit: null,   // null (Room Overview) | 'photo' | 'moyan' | 'lab' | 'atlas' | 'river'
  hoveredExhibit: null,
  hoveredObjectName: null,

  // Act I Galaxy camera orbit (responsive framing so outer-arm star beacon fits mobile portrait too!)
  galaxyYaw: initGalaxyOrbit.yaw,
  galaxyPitch: initGalaxyOrbit.pitch,
  galaxyDist: initGalaxyOrbit.dist,
  targetGalaxyYaw: initGalaxyOrbit.yaw,
  targetGalaxyPitch: initGalaxyOrbit.pitch,
  targetGalaxyDist: initGalaxyOrbit.dist,
  galaxyUserAdjusted: false,

  // Act II Sunflower meadow walk, drag-orbit & parallax
  sunflowerWalk: 0.0,
  targetSunflowerWalk: 0.0,
  sunflowerYaw: 0.0,
  targetSunflowerYaw: 0.0,
  sunflowerPitch: 0.0,
  targetSunflowerPitch: 0.0,

  // Act III Room overview horizontal drag-pan + Miniature inspect orbit
  roomOverviewPanX: 0.0,
  targetRoomOverviewPanX: 0.0,
  inspectYaw: 0.16,
  inspectPitch: 0.62,
  inspectDist: 2.75,
  targetInspectYaw: 0.16,
  targetInspectPitch: 0.62,
  targetInspectDist: 2.75,

  // Pointer NDC for gentle parallax & raycast
  pointerNdcX: 0,
  pointerNdcY: 0,
  smoothPtrX: 0,
  smoothPtrY: 0,

  // Selections across the 5 miniature worlds + collapsible museum-label drawers
  selectedWorkSlug: 'still-water',
  selectedPoemSlug: 'moyan-01',
  selectedLabSlug: 'rongrong',
  selectedSampleIdx: 0,
  selectedCityName: '上海',
  selectedAtlasRegion: 'all',
  atlasDrawerOpen: false,
  riverWishesOpen: false,

  // Darkroom modal state
  darkroomWorkSlug: 'still-water',
  darkroomPhotoIdx: 0,
  darkroomZoomed: false,
  darkroomPanX: 0,
  darkroomPanY: 0,
  darkroomIntroOpen: false,
  darkroomLoadingToken: 0,

  // Active transition director
  transition: null, // { kind: 'dive'|'rise'|'enterRoom'|'exitRoom'|'crossJump', startMs, dur, startPos, startLook }
  transitionTargetAct: null,
  previewDive: -1,
  previewDoorWipe: -1,
  previewCrossJump: -1,
  previewCrossTarget: 'room',
  previewRise: -1,
  previewExitRoom: -1,

  // Room & Cottage asset loading status
  roomLoaded: false,
  roomLoadingPromise: null,
  cottageLoaded: false,
  cottageLoadingPromise: null
};

/* =========================================================================
   2. THREE.JS RENDERER, SCENE, CAMERA & POST-PROCESSING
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
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.localClippingEnabled = true;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x04070f);

const camera = new THREE.PerspectiveCamera(getActBaseFov('galaxy', null), getViewportAspect(), 0.08, 420);
{
  const initCosP = Math.cos(initGalaxyOrbit.pitch);
  camera.position.set(
    Math.sin(initGalaxyOrbit.yaw) * initCosP * initGalaxyOrbit.dist,
    Math.sin(initGalaxyOrbit.pitch) * initGalaxyOrbit.dist,
    Math.cos(initGalaxyOrbit.yaw) * initCosP * initGalaxyOrbit.dist
  );
}
const camPos = camera.position.clone();
const camLook = new THREE.Vector3(0.0, 0.0, 0.0);
camera.lookAt(camLook);

// Procedural neutral-warm IBL for realistic brass, glass & carved walnut highlights
buildProceduralEnvMap(renderer, scene);

// Subtle room ambient base (tuned per-act in applyActAtmosphere)
const globalAmbient = new THREE.AmbientLight(0xd8c8ba, 0.35);
scene.add(globalAmbient);

// Post-processing composer (gentle poetic bloom without blowing out calligraphy/photos)
const composer = new EffectComposer(renderer);
const renderPass = new RenderPass(scene, camera);
const bloomPass = new UnrealBloomPass(
  new THREE.Vector2(window.innerWidth, window.innerHeight),
  0.34,
  0.42,
  0.84
);
const outputPass = new OutputPass();
composer.addPass(renderPass);
composer.addPass(bloomPass);
composer.addPass(outputPass);
const transitionCompositor = createTransitionCompositor(renderer, window.innerWidth, window.innerHeight, dpr);

/* =========================================================================
   3. BUILD THE 3 PROCEDURAL ACT STAGE CONTAINERS + PHASE 3 TRANSITION RIGS
   ========================================================================= */
const galaxyAct = buildGalaxyAct(dpr);
const sunflowerAct = buildSunflowerAct(dpr);
const roomAct = buildRoomAct(dpr);
const descentRig = createDescentRig(dpr);
descentRig.setAspect(window.innerWidth / Math.max(1, window.innerHeight));

sunflowerAct.group.visible = false;
roomAct.group.visible = false;

scene.add(galaxyAct.group);
scene.add(descentRig.horizonGroup);
scene.add(sunflowerAct.group);
scene.add(roomAct.group);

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
let eaveCatObj = null;
let catBaseScaleY = 1;
let rippleCursor = 0;
let simElapsed = 0;
const RIVER_WRAP_SCALE = 0.068;
const RIVER_WRAP_POS_Z = 79.5 * RIVER_WRAP_SCALE - 0.12;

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
    mat.color.setHex(0xffffff);
    mat.roughness = 0.86;
    mat.needsUpdate = true;
  }
  const ctx = bookCanvas.getContext('2d');
  paintXuanPaperBase(ctx, 1024, 1024);

  const notes = archive().notes || [];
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
    // Right page: Title + Date/Place + Opening Columns
    drawVert(`《${poem.title}》`, 948, 128, 46, 'bold 38px "Noto Serif SC", "Songti SC", serif', '#1a1410');
    drawVert(`${poem.id} · ${poem.date || ''}${poem.place ? ` · ${poem.place}` : ''}`, 878, 140, 30, '22px "Noto Serif SC", serif', '#7c4c34');

    const lines = (poem.body || []).flatMap((st) => st.split('\n')).filter((l) => l.trim());
    const rightCols = [806, 734, 662, 590];
    const leftCols = [440, 368, 296, 224, 152, 80];
    const allCols = [...rightCols, ...leftCols];
    for (let i = 0; i < Math.min(lines.length, allCols.length); i++) {
      drawVert(lines[i], allCols[i], 136, 38, '30px "Noto Serif SC", "Songti SC", serif', '#1d1814');
    }

    // Cinnabar Seal on bottom-left page if stamped!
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
  return roomAct.spawnWishLantern((mx, mz) => triggerRiverRipple(mx, mz));
}

function buildRiverTerrariumClipPlanes() {
  // Compute 4 inward-facing world-space clipping planes matching Mini_RiverTerrarium's glass walls!
  // Glass case mounted at roomAct.miniRiverMount: pos (4.55, 1.10, 1.35), rotY = -0.42
  roomAct.miniRiverMount.updateMatrixWorld(true);
  const m = roomAct.miniRiverMount.matrixWorld;
  const origin = new THREE.Vector3().setFromMatrixPosition(m);
  const rotMat = new THREE.Matrix4().extractRotation(m);
  const right = new THREE.Vector3(1, 0, 0).applyMatrix4(rotMat).normalize();
  const fwd = new THREE.Vector3(0, 0, 1).applyMatrix4(rotMat).normalize();
  const up = new THREE.Vector3(0, 1, 0);

  const hx = 1.05;
  const hz = 1.12;
  const planes = [
    new THREE.Plane().setFromNormalAndCoplanarPoint(right.clone(), origin.clone().addScaledVector(right, -hx)),
    new THREE.Plane().setFromNormalAndCoplanarPoint(right.clone().negate(), origin.clone().addScaledVector(right, hx)),
    new THREE.Plane().setFromNormalAndCoplanarPoint(fwd.clone(), origin.clone().addScaledVector(fwd, -hz)),
    new THREE.Plane().setFromNormalAndCoplanarPoint(fwd.clone().negate(), origin.clone().addScaledVector(fwd, hz)),
    new THREE.Plane().setFromNormalAndCoplanarPoint(up.clone(), origin.clone().addScaledVector(up, -0.02))
  ];
  return planes;
}

function bindRoomProceduralTextures() {
  // 1. Hand-rubbed satin walnut desk wood (subtle organic grain, zero periodic striping!)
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

  // 2. Curved Xuan paper book spread 《墨盐》
  updateBookMoyanTexture();

  // 3. Cyanotype lab blueprints (LabBlueprintMat_0..2)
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

  // 4. Four botanical herbarium slides (HerbariumSlideMat_0..3)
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

  // 5. Three backlit photo slide thumbnails on the vintage lightbox (PhotoThumbMat_0..2)
  const photoFiles = ['./assets/lake-640.jpg', './assets/dunes-640.jpg', './assets/forest-640.jpg'];
  const texLoader = new THREE.TextureLoader();
  for (let i = 0; i < 3; i++) {
    const pMat = materialsByName.get(`PhotoThumbMat_${i}`);
    if (pMat) {
      const tex = texLoader.load(photoFiles[i]);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.flipY = false;
      pMat.map = tex;
      pMat.color.setHex(0xffffff);
      pMat.emissiveMap = tex;
      pMat.emissive = new THREE.Color(0xfff0d4);
      pMat.emissiveIntensity = 0.58;
      pMat.roughness = 0.32;
      pMat.needsUpdate = true;
    }
  }

  // 6. Crystal-clear physical vitrine & terrarium glass with delicate specular rim reflection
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
  // IMPORTANT: Runs AFTER bindRoomProceduralTextures so cloned materials inherit all CanvasTextures!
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
        // Re-bind live BookSpreadMat pointer to the cloned material so poem switches update 3D book live!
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
  const loadGlb = (url) => new Promise((resolve, reject) => loader.load(url, resolve, undefined, reject));

  state.roomLoadingPromise = Promise.all([
    loadGlb('./assets/curiosity-room.glb'),
    loadGlb('./assets/china-atlas.glb'),
    loadGlb('./assets/jiangnan-river.glb')
  ]).then(([roomGltf, atlasGltf, riverGltf]) => {
    // 1. Mount main single-room curiosity shop GLB
    roomAct.group.add(roomGltf.scene);
    roomGltf.scene.traverse((obj) => {
      if (obj.name) namedObjects.set(obj.name, obj);
      if (obj.isMesh && obj.material) {
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of mats) {
          if (m.name && !materialsByName.has(m.name)) {
            materialsByName.set(m.name, m);
          }
        }
      }
    });
    // Bind textures BEFORE hover cloning!
    bindRoomProceduralTextures();
    registerRoomInteractiveMeshes();

    // 2. Embed sculpted China Atlas onto the Center Octagonal Pedestal (scale 0.082)
    const atlasWrap = new THREE.Group();
    atlasWrap.name = 'Mini_ChinaAtlas_Inner';
    atlasWrap.scale.setScalar(0.082);
    // Original china-atlas.glb sits around (0, 1.38, -41.5) -> recenter onto pedestal surface!
    atlasWrap.position.set(0.0, -0.02, 41.5 * 0.082);
    atlasWrap.add(atlasGltf.scene);
    roomAct.miniAtlasMount.add(atlasWrap);

    const cityLocalPositions = new Array(22);
    atlasGltf.scene.traverse((obj) => {
      if (obj.name) namedObjects.set(`Atlas_${obj.name}`, obj);
      if (obj.name === 'Atlas_Orbital_Ring') {
        namedObjects.set('Atlas_Orbital_Ring', obj);
        // Keep the brass astrolabe ring low & flat around the pedestal rim so it never slices vertically across close-up camera!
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
        } else {
          const coreMatch = obj.name.match(/^City_Beacon_(Core|Base)_(\d+)$/);
          if (coreMatch) {
            const idx = parseInt(coreMatch[2], 10);
            if (obj.material && obj.material.clone) obj.material = obj.material.clone();
            obj.userData.__qzInteractiveName = obj.name;
            obj.userData.__qzRole = 'cityBeacon';
            obj.userData.__qzCityIndex = idx;
            if (coreMatch[1] === 'Core') atlasCityBeacons[idx] = obj;
            roomInteractiveTargets.push(obj);
          }
        }
      }
    });

    atlasFilaments = buildAtlasGoldenFilaments(cityLocalPositions, PLACES_22, customShaderUniforms);
    atlasGltf.scene.add(atlasFilaments.group);

    // 3. Embed sculpted Jiangnan River into the Brass-Framed Glass Terrarium (clipped cleanly!)
    const clipPlanes = buildRiverTerrariumClipPlanes();
    const riverWrap = new THREE.Group();
    riverWrap.name = 'Mini_JiangnanRiver_Inner';
    riverWrap.scale.setScalar(RIVER_WRAP_SCALE);
    // Original hero bridge & canal centered around (0, -6.5, -79.5) — tucked cleanly inside brass glass box!
    riverWrap.position.set(0.0, 6.55 * RIVER_WRAP_SCALE + 0.02, RIVER_WRAP_POS_Z);
    riverWrap.add(riverGltf.scene);
    roomAct.miniRiverMount.add(riverWrap);

    miniWaterMat = buildMiniRiverWaterMaterial(clipPlanes);
    customShaderUniforms.push(miniWaterMat.uniforms.uTime);

    let boatCounter = 0;
    const boatByIndex = new Map();
    riverGltf.scene.traverse((obj) => {
      // Capture animated group nodes BEFORE mesh-only guard!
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
      }
      if (obj.name === 'River_Bed' || obj.name.includes('Water')) {
        obj.material = miniWaterMat;
      } else if (obj.material) {
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        mats.forEach((m) => {
          m.clippingPlanes = clipPlanes;
          m.clipShadows = true;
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

    // Update city beacon highlight & golden filaments for initial state
    highlightSelectedCityBeacon();
    state.roomLoaded = true;
    setTimeout(() => warmUpActShaders('room'), 60);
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
        setTimeout(() => {
          warmUpActShaders('horizon');
          warmUpActShaders('sunflower');
        }, 60);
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
const modals = createShopModals({
  state,
  onUpdateBookMoyan: () => updateBookMoyanTexture(),
  onTriggerSealStamp: () => roomAct.triggerSealStamp(),
  onSpawnWishLantern: () => spawnWishWithSplash(),
  onFocusExhibit: (id) => {
    if (state.act !== 'room') {
      goAct('room', true).then(() => focusExhibit(id));
    } else {
      focusExhibit(id);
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
   6. ACT ATMOSPHERE, HUD SYNC & SPATIAL MARKERS
   ========================================================================= */
function setCameraFov(fov) {
  if (Math.abs(camera.fov - fov) > 0.01) {
    camera.fov = fov;
    camera.updateProjectionMatrix();
  }
}

function applyActAtmosphere(act) {
  galaxyAct.group.visible = (act === 'galaxy');
  descentRig.horizonGroup.visible = (act === 'horizon');
  sunflowerAct.group.visible = (act === 'sunflower');
  roomAct.group.visible = (act === 'room');

  if (act === 'galaxy') {
    scene.background.setHex(0x050712);
    scene.fog = null;
    globalAmbient.color.setHex(0x88a2cc);
    globalAmbient.intensity = 0.26;
    bloomPass.strength = 0.36;
    bloomPass.threshold = 0.82;
    renderer.toneMappingExposure = 1.06;
  } else if (act === 'horizon') {
    scene.background.setHex(0x02050c);
    scene.fog = null;
    globalAmbient.color.setHex(0x8aa8d8);
    globalAmbient.intensity = 0.24;
    bloomPass.strength = 0.48;
    bloomPass.threshold = 0.74;
    renderer.toneMappingExposure = 1.08;
  } else if (act === 'sunflower') {
    scene.background.setHex(0x160f22);
    // Blue-Hour dusk twilight fog harmonizing Act II shadow black levels with Acts I & III
    scene.fog = new THREE.FogExp2(0x1d1328, 0.0095);
    globalAmbient.color.setHex(0x8878a4);
    globalAmbient.intensity = 0.24;
    bloomPass.strength = 0.30;
    bloomPass.threshold = 0.84;
    renderer.toneMappingExposure = 1.04;
  } else {
    // ACT III ROOM: ZERO GREY FOG! Crisp dark-walnut high-contrast gallery lighting!
    scene.background.setHex(0x09070b);
    scene.fog = null;
    globalAmbient.color.setHex(0xdec6ae);
    globalAmbient.intensity = 0.48;
    bloomPass.strength = 0.28;
    bloomPass.threshold = 0.88;
    renderer.toneMappingExposure = 1.10;
  }
}

function warmUpActShaders(actName) {
  if (
    state.transition ||
    state.previewDive >= 0 ||
    state.previewDoorWipe >= 0 ||
    state.previewCrossJump >= 0 ||
    state.previewRise >= 0 ||
    state.previewExitRoom >= 0
  ) {
    return;
  }
  const prevPos = camera.position.clone();
  const prevQuat = camera.quaternion.clone();
  const prevFov = camera.fov;
  applyActAtmosphere(actName);
  camera.updateMatrixWorld(true);
  transitionCompositor.warmUp(() => renderer.render(scene, camera));
  applyActAtmosphere(state.act);
  camera.position.copy(prevPos);
  camera.quaternion.copy(prevQuat);
  setCameraFov(prevFov);
  camera.updateMatrixWorld(true);
}

function syncHudUI() {
  const displayAct = state.transitionTargetAct || state.act;
  document.body.dataset.act = displayAct;
  document.body.dataset.inspect = state.focusedExhibit || 'none';

  const badge = document.getElementById('hud-act-badge');
  if (badge) {
    if (displayAct === 'galaxy') badge.textContent = 'ACT I · 旋臂银河';
    else if (displayAct === 'sunflower') badge.textContent = 'ACT II · 紫金花海';
    else if (state.focusedExhibit) {
      const ex = getExhibitById(state.focusedExhibit);
      badge.textContent = `ACT III · ${ex ? ex.name : '微缩奇珍阁'}`;
    } else {
      badge.textContent = 'ACT III · 微缩奇珍阁';
    }
  }

  document.querySelectorAll('.act-pill[data-act-target]').forEach((btn) => {
    btn.classList.toggle('is-active', btn.dataset.actTarget === displayAct);
  });

  const inTransition = Boolean(state.transition) ||
    state.previewDive >= 0 ||
    state.previewDoorWipe >= 0 ||
    state.previewCrossJump >= 0 ||
    state.previewRise >= 0 ||
    state.previewExitRoom >= 0;
  const galaxyBar = document.getElementById('act-galaxy-bar');
  const sunflowerBar = document.getElementById('act-sunflower-bar');
  const exhibitDock = document.getElementById('exhibit-dock');
  const inspectHint = document.getElementById('inspect-hint');

  if (galaxyBar) galaxyBar.hidden = inTransition || (state.act !== 'galaxy');
  if (sunflowerBar) sunflowerBar.hidden = inTransition || (state.act !== 'sunflower');
  if (exhibitDock) exhibitDock.hidden = inTransition || (state.act !== 'room');
  if (inspectHint) inspectHint.hidden = inTransition || !(state.act === 'room' && state.focusedExhibit);

  document.querySelectorAll('.exhibit-pill[data-exhibit]').forEach((btn) => {
    const isAct = btn.dataset.exhibit === state.focusedExhibit;
    btn.classList.toggle('is-active', isAct);
    if (isAct) {
      btn.scrollIntoView?.({ behavior: 'auto', inline: 'center', block: 'nearest' });
    }
  });
  const overviewBtn = document.getElementById('btn-room-overview');
  if (overviewBtn) overviewBtn.classList.toggle('is-active', state.act === 'room' && !state.focusedExhibit);

  modals.renderExhibitDeck(true);
}

/* ---------- Spatial 3D-Projected Floating Pins ---------- */
const markerLayer = document.getElementById('spatial-markers');
const markerNodes = new Map();
const projVec = new THREE.Vector3();

function ensureMarker(id, label, sub, onClick) {
  if (!markerLayer) return null;
  let el = markerNodes.get(id);
  if (!el) {
    el = document.createElement('button');
    el.type = 'button';
    el.className = 'spatial-pin';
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
  const placePin = (id, worldPos, label, sub, onClick) => {
    const el = ensureMarker(id, label, sub, onClick);
    if (!el) return;
    projVec.copy(worldPos).project(camera);
    const onScreen = projVec.z > -1 && projVec.z < 1 && projVec.x > -0.98 && projVec.x < 0.98 && projVec.y > -0.84 && projVec.y < 0.86;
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
    const padBot = compact ? (state.act === 'room' ? 118 : 96) : 84;
    const sx = clamp((projVec.x * 0.5 + 0.5) * w, padX, Math.max(padX, w - padX));
    const sy = clamp((-projVec.y * 0.5 + 0.5) * h, padTop, Math.max(padTop, h - padBot));
    el.hidden = false;
    el.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -100%)`;
    el.style.opacity = '1';
    el.style.pointerEvents = 'auto';
  };

const beaconPinVec = new THREE.Vector3();

  if (!state.transition && state.previewDive < 0 && state.previewDoorWipe < 0 && state.previewCrossJump < 0 && state.previewRise < 0 && state.previewExitRoom < 0) {
    if (state.act === 'galaxy') {
      galaxyAct.getBeaconWorldPos(beaconPinVec);
      beaconPinVec.y += 0.72;
      placePin('planet', beaconPinVec, '清舟星', '跃迁穿云降落', () => startCloudBreakDive());
    } else if (state.act === 'sunflower') {
      placePin('cottage', new THREE.Vector3(0.0, 4.45, -15.4), '清舟杂货铺', '随萤火虫入屋', () => startEnterRoomTransition());
    } else if (state.act === 'room' && !state.focusedExhibit) {
      const pinOffsets = {
        photo: new THREE.Vector3(-4.15, 2.20, 1.32),
        moyan: new THREE.Vector3(-2.55, 2.15, -2.50),
        lab: new THREE.Vector3(2.55, 2.20, -2.50),
        atlas: new THREE.Vector3(0.0, 2.08, 0.65),
        river: new THREE.Vector3(4.15, 2.32, 1.32)
      };
      for (const ex of ROOM_EXHIBITS) {
        placePin(`ex-${ex.id}`, pinOffsets[ex.id], `${ex.idx} ${ex.name}`, '', () => focusExhibit(ex.id));
      }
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
   7. TRANSITIONS & ACT / EXHIBIT NAVIGATION
   ========================================================================= */
function getSunflowerCameraPose(walk, ptrX = 0, ptrY = 0, yaw = 0, pitch = 0) {
  const z = 9.4 - walk * 17.5;
  const cx = sunflowerAct.pathCenterX(z);
  const gy = sunflowerAct.groundY(cx, z);
  const xOffset = -0.85 * (1.0 - walk);
  const pos = new THREE.Vector3(cx + xOffset + ptrX * 0.42, gy + 1.95 + ptrY * 0.22, z);
  const lookZ = Math.max(-18.5, z - 16.0);
  const baseLook = new THREE.Vector3(sunflowerAct.pathCenterX(lookZ) * 0.5 + ptrX * 0.25, 2.35 + ptrY * 0.18, lookZ);
  if (Math.abs(yaw) < 1e-4 && Math.abs(pitch) < 1e-4) {
    return { pos, look: baseLook };
  }
  const baseDir = baseLook.sub(pos);
  const baseDist = baseDir.length();
  const baseYaw = Math.atan2(baseDir.x, baseDir.z);
  const basePitch = Math.asin(clamp(baseDir.y / baseDist, -0.95, 0.95));
  const yAng = baseYaw - yaw;
  const pAng = clamp(basePitch + pitch, -0.45, 0.75);
  const look = new THREE.Vector3(
    pos.x + Math.sin(yAng) * Math.cos(pAng) * baseDist,
    pos.y + Math.sin(pAng) * baseDist,
    pos.z + Math.cos(yAng) * Math.cos(pAng) * baseDist
  );
  return { pos, look };
}

function getInspectCameraPose(ex, yaw, pitch, dist) {
  const cosP = Math.cos(pitch);
  const pos = new THREE.Vector3(
    ex.target.x + Math.sin(yaw) * cosP * dist,
    ex.target.y + Math.sin(pitch) * dist,
    ex.target.z + Math.cos(yaw) * cosP * dist
  );
  return { pos, look: ex.target.clone() };
}

function clearTransitionVeil() {
  const veil = document.getElementById('matchcut-veil');
  if (veil) {
    veil.style.opacity = '0';
    delete veil.dataset.veil;
  }
}

function prepareTransitionStart(targetAct) {
  state.focusedExhibit = null;
  state.hoveredExhibit = null;
  state.hoveredObjectName = null;
  state.transitionTargetAct = targetAct;
  document.activeElement?.blur?.();
  clearTransitionVeil();
  syncHudUI();
}

function startCloudBreakDive() {
  if (state.transition) return;
  playChimeSound();
  prepareTransitionStart('sunflower');
  ensureSunflowerCottageLoaded().catch(() => {});
  ensureRoomLoaded().catch(() => {});
  if (prefersReducedMotion) {
    goAct('sunflower', true);
    return;
  }
  state.transition = {
    kind: 'dive',
    startMs: null,
    dur: 2.85,
    startPos: camPos.clone(),
    startLook: camLook.clone()
  };
}

function startRiseToGalaxy() {
  if (state.transition) return;
  playChimeSound();
  prepareTransitionStart('galaxy');
  if (prefersReducedMotion) {
    goAct('galaxy', true);
    return;
  }
  state.transition = {
    kind: 'rise',
    startMs: null,
    dur: 1.85,
    startPos: camPos.clone(),
    startLook: camLook.clone()
  };
}

async function startEnterRoomTransition() {
  if (state.transition) return;
  playChimeSound();
  prepareTransitionStart('room');
  await Promise.all([ensureSunflowerCottageLoaded(), ensureRoomLoaded()]);
  if (prefersReducedMotion) {
    goAct('room', true);
    return;
  }
  state.transition = {
    kind: 'enterRoom',
    startMs: null,
    dur: 2.10,
    startPos: camPos.clone(),
    startLook: camLook.clone()
  };
}

function startExitRoomToSunflower() {
  if (state.transition) return;
  playWoodTapSound();
  prepareTransitionStart('sunflower');
  if (prefersReducedMotion) {
    goAct('sunflower', true);
    return;
  }
  state.transition = {
    kind: 'exitRoom',
    startMs: null,
    dur: 1.25,
    startPos: camPos.clone(),
    startLook: camLook.clone()
  };
}

async function startCrossActJump(targetAct) {
  if (state.transition || state.act === targetAct) return;
  playChimeSound();
  prepareTransitionStart(targetAct);
  if (targetAct === 'sunflower') await ensureSunflowerCottageLoaded();
  if (targetAct === 'room') await ensureRoomLoaded();
  if (prefersReducedMotion) {
    goAct(targetAct, true);
    return;
  }
  state.transition = {
    kind: 'crossJump',
    sourceAct: state.act,
    targetAct,
    startMs: null,
    dur: 0.95,
    startPos: camPos.clone(),
    startLook: camLook.clone()
  };
}

async function goAct(act, instant = false) {
  if (act === 'sunflower') await ensureSunflowerCottageLoaded();
  if (act === 'room') await ensureRoomLoaded();
  if (!instant && !prefersReducedMotion && state.act !== act) {
    if (state.act === 'galaxy' && act === 'sunflower') {
      startCloudBreakDive();
      return;
    }
    if (state.act === 'sunflower' && act === 'galaxy') {
      startRiseToGalaxy();
      return;
    }
    if (state.act === 'sunflower' && act === 'room') {
      startEnterRoomTransition();
      return;
    }
    if (state.act === 'room' && act === 'sunflower') {
      startExitRoomToSunflower();
      return;
    }
    startCrossActJump(act);
    return;
  }
  state.transition = null;
  state.transitionTargetAct = null;
  state.previewDive = -1;
  state.previewDoorWipe = -1;
  state.previewCrossJump = -1;
  state.previewRise = -1;
  state.previewExitRoom = -1;
  state.act = act;
  if (act !== 'room') state.focusedExhibit = null;
  setCameraFov(getActBaseFov(act, state.focusedExhibit));
  clearTransitionVeil();
  applyActAtmosphere(act);
  if (act === 'galaxy') {
    const cosP = Math.cos(state.galaxyPitch);
    camPos.set(
      Math.sin(state.galaxyYaw) * cosP * state.galaxyDist,
      Math.sin(state.galaxyPitch) * state.galaxyDist,
      Math.cos(state.galaxyYaw) * cosP * state.galaxyDist
    );
    camLook.set(0.0, 0.0, 0.0);
  } else if (act === 'sunflower') {
    state.sunflowerWalk = 0;
    state.targetSunflowerWalk = 0;
    state.sunflowerYaw = 0;
    state.targetSunflowerYaw = 0;
    state.sunflowerPitch = 0;
    state.targetSunflowerPitch = 0;
    sunflowerAct.setDoorOpen(0, true);
    const pose = getSunflowerCameraPose(0, 0, 0, 0, 0);
    camPos.copy(pose.pos);
    camLook.copy(pose.look);
  } else if (act === 'room') {
    state.roomOverviewPanX = 0;
    state.targetRoomOverviewPanX = 0;
    if (state.focusedExhibit) {
      const ex = getExhibitById(state.focusedExhibit);
      if (ex) {
        const pose = getInspectCameraPose(ex, state.inspectYaw, state.inspectPitch, state.inspectDist);
        camPos.copy(pose.pos);
        camLook.copy(pose.look);
      }
    } else {
      camPos.copy(ROOM_OVERVIEW_POS);
      camLook.copy(ROOM_OVERVIEW_TARGET);
    }
  }
  camera.position.copy(camPos);
  camera.lookAt(camLook);
  syncHudUI();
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

function focusExhibit(id, instant = false) {
  if (!id) {
    state.focusedExhibit = null;
    state.targetRoomOverviewPanX = 0;
    if (instant) state.roomOverviewPanX = 0;
    document.activeElement?.blur?.();
    playWoodTapSound();
    if (instant) {
      setCameraFov(getActBaseFov('room', null));
      camPos.copy(ROOM_OVERVIEW_POS);
      camLook.copy(ROOM_OVERVIEW_TARGET);
      camera.position.copy(camPos);
      camera.lookAt(camLook);
    }
    syncHudUI();
    return;
  }
  const ex = getExhibitById(id);
  if (!ex) return;
  state.focusedExhibit = ex.id;
  state.targetInspectYaw = ex.defaultYaw;
  state.targetInspectPitch = ex.defaultPitch;
  state.targetInspectDist = ex.defaultDist;
  if (instant) {
    setCameraFov(getActBaseFov('room', ex.id));
    state.inspectYaw = ex.defaultYaw;
    state.inspectPitch = ex.defaultPitch;
    state.inspectDist = ex.defaultDist;
    const pose = getInspectCameraPose(ex, ex.defaultYaw, ex.defaultPitch, ex.defaultDist);
    camPos.copy(pose.pos);
    camLook.copy(pose.look);
    camera.position.copy(camPos);
    camera.lookAt(camLook);
  } else {
    playChimeSound();
  }
  setDeckCollapsed(isCompactMobile());
  syncHudUI();
}

function stepExhibit(delta) {
  if (state.act !== 'room') return;
  const idx = ROOM_EXHIBITS.findIndex((e) => e.id === state.focusedExhibit);
  const nextIdx = idx < 0
    ? (delta > 0 ? 0 : ROOM_EXHIBITS.length - 1)
    : (idx + delta + ROOM_EXHIBITS.length) % ROOM_EXHIBITS.length;
  focusExhibit(ROOM_EXHIBITS[nextIdx].id);
}

/* =========================================================================
   8. POINTER DRAG-ORBIT, SCROLL ZOOM, RAYCASTING & KEYBOARD CONTROLS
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

  if (state.act === 'galaxy') {
    const hits = raycaster.intersectObjects(galaxyAct.hitTargets, false);
    return hits.length ? hits[0].object : null;
  }
  if (state.act === 'sunflower') {
    const hits = raycaster.intersectObjects(sunflowerAct.hitTargets, false);
    return hits.length ? hits[0].object : null;
  }
  if (state.act === 'room') {
    if (!state.focusedExhibit) {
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
  canvas.setPointerCapture?.(e.pointerId);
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

    if (state.act === 'galaxy') {
      state.galaxyUserAdjusted = true;
      state.targetGalaxyYaw -= dx * 0.0052;
      state.targetGalaxyPitch = clamp(state.targetGalaxyPitch + dy * 0.0042, 0.08, 1.32);
    } else if (state.act === 'sunflower') {
      state.targetSunflowerYaw = clamp(state.targetSunflowerYaw - dx * 0.0042, -0.78, 0.78);
      state.targetSunflowerPitch = clamp(state.targetSunflowerPitch + dy * 0.0035, -0.22, 0.42);
    } else if (state.act === 'room' && state.focusedExhibit) {
      const ex = getExhibitById(state.focusedExhibit);
      if (ex) {
        state.targetInspectYaw = clamp(state.targetInspectYaw - dx * 0.0072, ex.minYaw, ex.maxYaw);
        state.targetInspectPitch = clamp(state.targetInspectPitch + dy * 0.0058, ex.minPitch, ex.maxPitch);
      }
    } else if (state.act === 'room' && !state.focusedExhibit) {
      const maxPan = isCompactMobile() ? 3.85 : 1.35;
      const panRate = isCompactMobile() ? 0.016 : 0.008;
      state.targetRoomOverviewPanX = clamp(state.targetRoomOverviewPanX - dx * panRate, -maxPan, maxPan);
    }
    return;
  }

  // Hover affordance
  if (!state.transition) {
    const hit = pickUnderPointer(e.clientX, e.clientY);
    state.hoveredObjectName = hit?.userData?.__qzInteractiveName || null;
    state.hoveredExhibit = hit?.userData?.__qzExhibitId || null;
    canvas.style.cursor = hit ? 'pointer' : (state.act === 'galaxy' || state.act === 'sunflower' || state.act === 'room' ? 'grab' : 'default');
  }
});

canvas.addEventListener('pointerup', (e) => {
  if (!isDragging) return;
  isDragging = false;
  if (dragMoved > 7 || state.transition) return;

  const hit = pickUnderPointer(e.clientX, e.clientY);
  if (!hit) return;

  if (state.act === 'galaxy' && hit.userData.__qzInteractiveName === 'Qingzhou_Planet') {
    startCloudBreakDive();
    return;
  }
  if (state.act === 'sunflower' && hit.userData.__qzInteractiveName === 'Sunflower_Cottage') {
    startEnterRoomTransition();
    return;
  }
  if (state.act === 'room') {
    if (!state.focusedExhibit && hit.userData.__qzExhibitId) {
      focusExhibit(hit.userData.__qzExhibitId);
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
    } else if (role === 'riverLantern' || role === 'riverCat') {
      document.getElementById('river-wish-input')?.focus();
      modals.showToast('在右侧展签写下寄语，放出一盏微缩河灯 ✨');
    }
  }
});

canvas.addEventListener('wheel', (e) => {
  if (state.transition) return;
  const openModal = !document.getElementById('darkroom-modal')?.hidden ||
    !document.getElementById('dossier-modal')?.hidden ||
    !document.getElementById('ink-atlas')?.hidden;
  if (openModal) return;

  e.preventDefault();
  if (state.act === 'galaxy') {
    state.galaxyUserAdjusted = true;
    state.targetGalaxyDist = clamp(state.targetGalaxyDist + e.deltaY * 0.015, 7.5, 34.0);
  } else if (state.act === 'sunflower') {
    state.targetSunflowerWalk = clamp(state.targetSunflowerWalk + e.deltaY * 0.00075, 0.0, 1.0);
  } else if (state.act === 'room' && state.focusedExhibit) {
    const ex = getExhibitById(state.focusedExhibit);
    if (ex) {
      state.targetInspectDist = clamp(state.targetInspectDist + e.deltaY * 0.0022, ex.minDist, ex.maxDist);
    }
  }
}, { passive: false });

/* ---------- HUD Button & Overlay Wiring ---------- */
function bindHudControls() {
  document.querySelectorAll('.act-pill[data-act-target]').forEach((btn) => {
    btn.addEventListener('click', () => goAct(btn.dataset.actTarget));
  });

  document.getElementById('btn-dive-planet')?.addEventListener('click', () => startCloudBreakDive());
  document.getElementById('btn-back-galaxy')?.addEventListener('click', () => startRiseToGalaxy());
  document.getElementById('btn-enter-room')?.addEventListener('click', () => startEnterRoomTransition());
  document.getElementById('btn-back-sunflower')?.addEventListener('click', () => startExitRoomToSunflower());

  document.querySelectorAll('.exhibit-pill[data-exhibit]').forEach((btn) => {
    btn.addEventListener('click', () => focusExhibit(btn.dataset.exhibit));
  });
  document.getElementById('btn-exhibit-prev')?.addEventListener('click', () => stepExhibit(-1));
  document.getElementById('btn-exhibit-next')?.addEventListener('click', () => stepExhibit(1));
  document.getElementById('btn-room-overview')?.addEventListener('click', () => focusExhibit(null));

  // Collapse/expand exhibit deck (with tap-on-collapsed-bar expand on mobile!)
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
    modals.openModalFocus(atlas);
  };
  const closeAtlas = () => {
    if (!atlas) return;
    atlas.hidden = true;
    atlas.setAttribute('aria-hidden', 'true');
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
  atlas?.querySelectorAll('[data-atlas-exhibit]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      closeAtlas();
      const exId = btn.dataset.atlasExhibit;
      if (state.act !== 'room') await goAct('room', true);
      focusExhibit(exId);
    });
  });

  // Keyboard shortcuts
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
      if (state.act === 'room' && state.focusedExhibit) { focusExhibit(null); return; }
    }
    if (drOpen) {
      if (e.key === 'ArrowLeft') modals.stepDarkroomPhoto(-1);
      if (e.key === 'ArrowRight') modals.stepDarkroomPhoto(1);
      return;
    }
    if (!dsOpen && !atOpen && state.act === 'room') {
      if (e.key === 'ArrowLeft') stepExhibit(-1);
      if (e.key === 'ArrowRight') stepExhibit(1);
    }
  });
}

/* =========================================================================
   9. MAIN CINEMA RENDER LOOP & PHASE 3 SEAMLESS TRANSITION DIRECTOR
   ========================================================================= */
const clock = new THREE.Clock();
const easeInPow = (t, k = 2.0) => Math.pow(clamp(t, 0, 1), k);
const easeOutCubic = (t) => 1 - Math.pow(1 - clamp(t, 0, 1), 3);
const smoothstepJS = (e0, e1, x) => {
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
};

const ORBIT_START_POS = new THREE.Vector3(-4.5, 9.5, 29.0);
const ORBIT_END_POS = new THREE.Vector3(0.4, 3.2, 5.5);
const ORBIT_START_LOOK = new THREE.Vector3(0.0, -8.5, -24.0);
const ORBIT_END_LOOK = new THREE.Vector3(0.1, -15.5, -24.0);

const _vBeacon = new THREE.Vector3();
const _vDir = new THREE.Vector3();
const _vNear = new THREE.Vector3();
const _vHigh = new THREE.Vector3();
const _vLookHigh = new THREE.Vector3();
const _vTmp = new THREE.Vector3();
const _vProj = new THREE.Vector3();
const _vGalPos = new THREE.Vector3();
const _vGalLook = new THREE.Vector3();
const _vHorPos = new THREE.Vector3();
const _vHorLook = new THREE.Vector3();
const _vMeadPos = new THREE.Vector3();
const _vMeadLook = new THREE.Vector3();
const _vRoomPos = new THREE.Vector3();
const _vRoomLook = new THREE.Vector3();
const _vStartPos = new THREE.Vector3();
const _vStartLook = new THREE.Vector3();

function projectScreenCenterUV(worldPos, cam) {
  _vProj.copy(worldPos).project(cam);
  return {
    x: clamp(_vProj.x * 0.5 + 0.5, 0.12, 0.88),
    y: clamp(_vProj.y * 0.5 + 0.5, 0.12, 0.88)
  };
}

function getGalaxyRestingPose(yaw, pitch, dist) {
  const cosP = Math.cos(pitch);
  return {
    pos: new THREE.Vector3(
      Math.sin(yaw) * cosP * dist,
      Math.sin(pitch) * dist,
      Math.cos(yaw) * cosP * dist
    ),
    look: new THREE.Vector3(0, 0, 0)
  };
}

function renderActScene(actName, pos, look, fov, elapsed, dt, opts = {}) {
  applyActAtmosphere(actName);
  setCameraFov(fov);
  camera.position.copy(pos);
  camera.lookAt(look);
  camera.updateMatrixWorld(true);
  if (actName === 'sunflower' && typeof opts.doorOpen === 'number') {
    sunflowerAct.setDoorOpen(opts.doorOpen, true);
  }
  updateActiveWorldSimulations(elapsed, dt);
  if (actName === 'horizon' && opts.updateDescent) {
    descentRig.update(opts.diveP ?? 0.5, elapsed, camera, Boolean(opts.isRise), opts.starCenter || null);
  }
  if (opts.useMainComposer) {
    composer.render();
  } else {
    renderer.render(scene, camera);
  }
}

function updateActiveWorldSimulations(elapsed, dt) {
  if (galaxyAct.group.visible) {
    galaxyAct.update(elapsed, dt, state.hoveredObjectName === 'Qingzhou_Planet', prefersReducedMotion, camera);
  }
  if (sunflowerAct.group.visible) {
    sunflowerAct.update(elapsed, camera, state.smoothPtrX, state.smoothPtrY, state.sunflowerWalk, prefersReducedMotion, dt);
  }
  if (roomAct.group.visible) {
    roomAct.update({
      elapsed,
      dt,
      focusedExhibitId: state.focusedExhibit,
      hoveredExhibitId: state.hoveredExhibit,
      selectedSampleIdx: state.selectedSampleIdx,
      namedObjects,
      prefersReducedMotion
    });
    for (const u of customShaderUniforms) u.value = elapsed;
    const ring = namedObjects.get('Atlas_Orbital_Ring');
    if (ring && !prefersReducedMotion) ring.rotation.y = elapsed * 0.14;

    // Peaceful living buoyancy for all 6 Wupeng lantern boats + shader light tracking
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
          const mp = activeWish[j].mesh.position;
          const lp = mountToRiverLocal(mp.x, mp.z);
          wlArr[j].set(lp.x, -6.4, lp.z, 1.0);
        } else {
          wlArr[j].set(0, 0, 0, 0.0);
        }
      }
    }
    if (eaveCatObj && !prefersReducedMotion) {
      eaveCatObj.scale.y = catBaseScaleY * (1.0 + 0.025 * Math.sin(elapsed * 2.1));
      eaveCatObj.rotation.y = Math.sin(elapsed * 0.52) * 0.055;
    }
  }
}

function applyDiveFrame(p, startPos, startLook, elapsed, dt) {
  clearTransitionVeil();
  const baseFov = THREE.MathUtils.lerp(getActBaseFov('galaxy'), getActBaseFov('sunflower'), smoothstepJS(0.55, 0.95, p));
  const fov = baseFov + 14 * Math.pow(Math.sin(p * Math.PI), 1.15);

  // 1. Galaxy approach pose (p in [0, 0.42])
  galaxyAct.getBeaconWorldPos(_vBeacon);
  _vDir.copy(startPos).sub(_vBeacon).normalize();
  _vNear.copy(_vBeacon).addScaledVector(_vDir, 0.85);
  const tGal = clamp(p / 0.36, 0, 1);
  const accelGal = easeInPow(tGal, 2.05);
  _vGalPos.lerpVectors(startPos, _vNear, accelGal);
  _vGalLook.lerpVectors(startLook, _vBeacon, easeOutCubic(Math.min(1, tGal * 1.45)));

  // 2. Orbital planet horizon cruise pose (p in [0.22, 0.82])
  const cruise = clamp((p - 0.22) / 0.58, 0, 1);
  _vHorPos.lerpVectors(ORBIT_START_POS, ORBIT_END_POS, cruise);
  _vHorLook.lerpVectors(ORBIT_START_LOOK, ORBIT_END_LOOK, cruise);

  // 3. Meadow descent pose (p in [0.62, 1.00])
  const endPose = getSunflowerCameraPose(0, 0, 0);
  const decel = easeOutCubic(clamp((p - 0.62) / 0.38, 0, 1));
  _vHigh.copy(endPose.pos).add(_vTmp.set(0, 9.5, 4.0));
  _vLookHigh.copy(endPose.look).add(_vTmp.set(0, 2.4, -1.2));
  _vMeadPos.lerpVectors(_vHigh, endPose.pos, decel);
  _vMeadLook.lerpVectors(_vLookHigh, endPose.look, decel);

  // Project beacon screen coordinate from current Galaxy pose for radial bridge origin
  camera.fov = fov;
  camera.updateProjectionMatrix();
  camera.position.copy(_vGalPos);
  camera.lookAt(_vGalLook);
  camera.updateMatrixWorld(true);
  const starCenter = projectScreenCenterUV(_vBeacon, camera);

  if (p < 0.22) {
    camPos.copy(_vGalPos);
    camLook.copy(_vGalLook);
    renderActScene('galaxy', _vGalPos, _vGalLook, fov, elapsed, dt, { useMainComposer: true });
    descentRig.update(p, elapsed, camera, false, starCenter);
    descentRig.renderOverlay(renderer);
  } else if (p < 0.42) {
    const mix = smoothstepJS(0.22, 0.42, p);
    transitionCompositor.renderInto('from', () => renderActScene('galaxy', _vGalPos, _vGalLook, fov, elapsed, dt));
    transitionCompositor.renderInto('to', () => renderActScene('horizon', _vHorPos, _vHorLook, fov, elapsed, dt, { updateDescent: true, diveP: p, starCenter }));
    camPos.copy(_vHorPos);
    camLook.copy(_vHorLook);
    camera.position.copy(camPos);
    camera.lookAt(camLook);
    camera.updateMatrixWorld(true);
    transitionCompositor.composite({
      mode: 'radial_star_bridge',
      mix,
      time: elapsed,
      aspect: camera.aspect,
      center: starCenter,
      intensity: 0.78,
      bloomBoost: 0.16
    });
    descentRig.update(p, elapsed, camera, false, starCenter);
    descentRig.renderOverlay(renderer);
  } else if (p < 0.62) {
    camPos.copy(_vHorPos);
    camLook.copy(_vHorLook);
    renderActScene('horizon', _vHorPos, _vHorLook, fov, elapsed, dt, { useMainComposer: true, updateDescent: true, diveP: p, starCenter });
    descentRig.renderOverlay(renderer);
  } else if (p < 0.82) {
    if (p >= 0.72 && state.act !== 'sunflower') {
      state.act = 'sunflower';
      state.sunflowerWalk = 0;
      state.targetSunflowerWalk = 0;
      syncHudUI();
    }
    const mix = smoothstepJS(0.62, 0.82, p);
    transitionCompositor.renderInto('from', () => renderActScene('horizon', _vHorPos, _vHorLook, fov, elapsed, dt, { updateDescent: true, diveP: p }));
    transitionCompositor.renderInto('to', () => renderActScene('sunflower', _vMeadPos, _vMeadLook, fov, elapsed, dt, { doorOpen: 0 }));
    camPos.copy(_vMeadPos);
    camLook.copy(_vMeadLook);
    camera.position.copy(camPos);
    camera.lookAt(camLook);
    camera.updateMatrixWorld(true);
    transitionCompositor.composite({
      mode: 'cloud_wisps_dissolve',
      mix,
      time: elapsed,
      aspect: camera.aspect,
      intensity: 0.85,
      bloomBoost: 0.18
    });
    descentRig.update(p, elapsed, camera, false, null);
    descentRig.renderOverlay(renderer);
  } else {
    if (state.act !== 'sunflower') {
      state.act = 'sunflower';
      state.sunflowerWalk = 0;
      state.targetSunflowerWalk = 0;
      syncHudUI();
    }
    camPos.copy(_vMeadPos);
    camLook.copy(_vMeadLook);
    renderActScene('sunflower', _vMeadPos, _vMeadLook, fov, elapsed, dt, { useMainComposer: true, doorOpen: 0 });
    descentRig.update(p, elapsed, camera, false, null);
    descentRig.renderOverlay(renderer);
  }
}

function renderWarmDoorFrame(pEnter, startPos, startLook, elapsed, dt) {
  clearTransitionVeil();
  const sunFov = getActBaseFov('sunflower');
  const roomFov = getActBaseFov('room', null);
  const fovBase = pEnter < 0.54 ? sunFov : THREE.MathUtils.lerp(sunFov, roomFov, smoothstepJS(0.54, 1.0, pEnter));
  const fov = fovBase + 8 * Math.pow(Math.sin(pEnter * Math.PI), 1.2) * (1.0 - smoothstepJS(0.75, 1.0, pEnter));
  const doorOpen = clamp(pEnter / 0.30, 0, 1);

  // Follow the stone garden path all the way up the steps and 0.53m INSIDE the open cottage doorway!
  const uPath = clamp(pEnter / 0.78, 0, 1);
  const walkT = 0.38 * uPath + 0.62 * smoothstepJS(0, 1, uPath);
  const destZ = -16.85;
  const curZ = THREE.MathUtils.lerp(startPos.z, destZ, walkT);
  const startBiasX = startPos.x - sunflowerAct.pathCenterX(startPos.z);
  const curX = sunflowerAct.pathCenterX(curZ) + startBiasX * (1.0 - Math.min(1, walkT * 1.45));
  const gyFoyer = sunflowerAct.groundY(0, -18.5);
  const pathY = sunflowerAct.groundY(curX, curZ) + 1.88;
  const foyerY = gyFoyer + 1.82;
  const curY = THREE.MathUtils.lerp(Math.max(startPos.y, pathY), foyerY, Math.pow(walkT, 1.35));
  _vMeadPos.set(curX, curY, curZ);

  const lookZ = THREE.MathUtils.lerp(startLook.z, -20.2, Math.min(1, walkT * 1.12));
  const lookX = sunflowerAct.pathCenterX(Math.max(-18.5, lookZ)) * (1.0 - Math.min(1, walkT * 1.2));
  const lookY = THREE.MathUtils.lerp(startLook.y, gyFoyer + 1.80, Math.min(1, walkT * 1.15));
  _vMeadLook.set(lookX, lookY, lookZ);

  // Incoming Curiosity Room glide from interior entrance -> clear ROOM_OVERVIEW_POS
  const roomProg = clamp((pEnter - 0.54) / 0.46, 0, 1);
  const roomDecel = easeOutCubic(roomProg);
  _vRoomPos.lerpVectors(_vHigh.set(0.0, 2.55, 10.20), ROOM_OVERVIEW_POS, roomDecel);
  _vRoomLook.copy(ROOM_OVERVIEW_TARGET);

  if (pEnter < 0.54) {
    camPos.copy(_vMeadPos);
    camLook.copy(_vMeadLook);
    renderActScene('sunflower', _vMeadPos, _vMeadLook, fov, elapsed, dt, { useMainComposer: true, doorOpen });
  } else if (pEnter < 0.80) {
    if (pEnter >= 0.67 && state.act !== 'room') {
      state.act = 'room';
      state.focusedExhibit = null;
      syncHudUI();
    }
    const mix = smoothstepJS(0.54, 0.80, pEnter);
    transitionCompositor.renderInto('from', () => renderActScene('sunflower', _vMeadPos, _vMeadLook, fov, elapsed, dt, { doorOpen: 1.0 }));
    transitionCompositor.renderInto('to', () => renderActScene('room', _vRoomPos, _vRoomLook, fov, elapsed, dt));
    camPos.copy(_vRoomPos);
    camLook.copy(_vRoomLook);
    camera.position.copy(camPos);
    camera.lookAt(camLook);
    camera.updateMatrixWorld(true);
    transitionCompositor.composite({
      mode: 'doorway_iris_bloom',
      mix,
      time: elapsed,
      aspect: camera.aspect,
      center: { x: 0.5, y: 0.5 },
      intensity: 1.0,
      bloomBoost: 0.42
    });
  } else {
    if (state.act !== 'room') {
      state.act = 'room';
      state.focusedExhibit = null;
      syncHudUI();
    }
    camPos.copy(_vRoomPos);
    camLook.copy(_vRoomLook);
    renderActScene('room', _vRoomPos, _vRoomLook, fov, elapsed, dt, { useMainComposer: true });
  }
}

function renderRiseFrame(p, startPos, startLook, targetPos, targetLook, elapsed, dt) {
  clearTransitionVeil();
  const baseFov = THREE.MathUtils.lerp(getActBaseFov('sunflower'), getActBaseFov('galaxy'), smoothstepJS(0.30, 0.85, p));
  const fov = baseFov + 8 * Math.sin(p * Math.PI);

  // Outgoing Sunflower Meadow: gentle upward lift + tilt gaze toward deep twilight zenith stars
  const upT = smoothstepJS(0.0, 0.72, p);
  _vMeadPos.set(startPos.x, startPos.y + upT * 4.2, startPos.z + upT * 1.4);
  _vMeadLook.set(
    startLook.x * (1.0 - upT * 0.7),
    THREE.MathUtils.lerp(startLook.y, 30.0, Math.pow(upT, 0.72)),
    startLook.z - upT * 6.0
  );

  // Incoming Spiral Galaxy: smooth pull-back from mid-core distance into resting orbit
  const galT = easeOutCubic(clamp((p - 0.34) / 0.66, 0, 1));
  _vHigh.copy(targetPos).multiplyScalar(0.70);
  _vGalPos.lerpVectors(_vHigh, targetPos, galT);
  _vGalLook.copy(targetLook);

  if (p < 0.34) {
    camPos.copy(_vMeadPos);
    camLook.copy(_vMeadLook);
    renderActScene('sunflower', _vMeadPos, _vMeadLook, fov, elapsed, dt, { useMainComposer: true, doorOpen: 0 });
  } else if (p < 0.72) {
    if (p >= 0.54 && state.act !== 'galaxy') {
      state.act = 'galaxy';
      syncHudUI();
    }
    const mix = smoothstepJS(0.34, 0.72, p);
    transitionCompositor.renderInto('from', () => renderActScene('sunflower', _vMeadPos, _vMeadLook, fov, elapsed, dt, { doorOpen: 0 }));
    transitionCompositor.renderInto('to', () => renderActScene('galaxy', _vGalPos, _vGalLook, fov, elapsed, dt));
    camPos.copy(_vGalPos);
    camLook.copy(_vGalLook);
    camera.position.copy(camPos);
    camera.lookAt(camLook);
    camera.updateMatrixWorld(true);
    transitionCompositor.composite({
      mode: 'radial_star_bridge',
      mix,
      time: elapsed,
      aspect: camera.aspect,
      center: { x: 0.5, y: 0.50 },
      intensity: 0.72,
      bloomBoost: 0.14
    });
  } else {
    if (state.act !== 'galaxy') {
      state.act = 'galaxy';
      syncHudUI();
    }
    camPos.copy(_vGalPos);
    camLook.copy(_vGalLook);
    renderActScene('galaxy', _vGalPos, _vGalLook, fov, elapsed, dt, { useMainComposer: true });
  }
}

function renderExitRoomFrame(p, startPos, startLook, elapsed, dt) {
  clearTransitionVeil();
  const fov = THREE.MathUtils.lerp(getActBaseFov('room', null), getActBaseFov('sunflower'), smoothstepJS(0.10, 0.72, p));

  // Outgoing Curiosity Room: light gentle step back
  const outT = smoothstepJS(0.0, 0.70, p);
  _vRoomPos.set(startPos.x, startPos.y + outT * 0.16, startPos.z + outT * 1.25);
  _vRoomLook.copy(startLook);

  // Incoming Sunflower Meadow: step smoothly backward along path (walk 0.28 -> 0.14)
  const inT = easeOutCubic(clamp((p - 0.24) / 0.76, 0, 1));
  const meadowWalk = THREE.MathUtils.lerp(0.28, 0.14, inT);
  const meadowPose = getSunflowerCameraPose(meadowWalk, 0, 0);
  const doorOpen = clamp(1.0 - (p - 0.45) / 0.48, 0, 1) * 0.45;

  if (p < 0.24) {
    camPos.copy(_vRoomPos);
    camLook.copy(_vRoomLook);
    renderActScene('room', _vRoomPos, _vRoomLook, fov, elapsed, dt, { useMainComposer: true });
  } else if (p < 0.70) {
    if (p >= 0.47 && state.act !== 'sunflower') {
      state.act = 'sunflower';
      state.sunflowerWalk = state.targetSunflowerWalk = 0.14;
      syncHudUI();
    }
    const mix = smoothstepJS(0.24, 0.70, p);
    transitionCompositor.renderInto('from', () => renderActScene('room', _vRoomPos, _vRoomLook, fov, elapsed, dt));
    transitionCompositor.renderInto('to', () => renderActScene('sunflower', meadowPose.pos, meadowPose.look, fov, elapsed, dt, { doorOpen }));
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
      intensity: 0.85,
      warmTint: 0.55,
      bloomBoost: 0.30
    });
  } else {
    if (state.act !== 'sunflower') {
      state.act = 'sunflower';
      state.sunflowerWalk = state.targetSunflowerWalk = 0.14;
      syncHudUI();
    }
    camPos.copy(meadowPose.pos);
    camLook.copy(meadowPose.look);
    renderActScene('sunflower', meadowPose.pos, meadowPose.look, fov, elapsed, dt, { useMainComposer: true, doorOpen });
  }
}

function renderCrossJumpFrame(p, sourceAct, targetAct, startPos, startLook, elapsed, dt) {
  clearTransitionVeil();

  // Outgoing act subtle forward drift
  const outT = smoothstepJS(0.0, 0.72, p);
  _vStartPos.lerpVectors(startPos, _vTmp.copy(startPos).lerp(startLook, 0.05), outT);
  _vStartLook.copy(startLook);

  // Target act Micro Dolly-In starting from 0.18 through 1.00 (100% symmetrical both ways!)
  const dollyT = easeOutCubic(clamp((p - 0.18) / 0.82, 0, 1));
  const srcFov = getActBaseFov(sourceAct, null);
  const dstFov = getActBaseFov(targetAct, null);
  const fov = THREE.MathUtils.lerp(srcFov, dstFov, smoothstepJS(0.18, 0.85, p));
  let toPos = _vRoomPos;
  let toLook = _vRoomLook;
  if (targetAct === 'room') {
    toPos.lerpVectors(_vHigh.copy(ROOM_OVERVIEW_POS).add(_vTmp.set(0, 0.22, 1.15)), ROOM_OVERVIEW_POS, dollyT);
    toLook.copy(ROOM_OVERVIEW_TARGET);
  } else if (targetAct === 'galaxy') {
    const rest = getGalaxyRestingPose(state.targetGalaxyYaw, state.targetGalaxyPitch, state.targetGalaxyDist + 2.6 * (1.0 - dollyT));
    toPos.copy(rest.pos);
    toLook.copy(rest.look);
  } else {
    const endPose = getSunflowerCameraPose(0, 0, 0);
    toPos.lerpVectors(_vHigh.copy(endPose.pos).add(_vTmp.set(0, 0.65, 1.8)), endPose.pos, dollyT);
    toLook.copy(endPose.look);
  }

  if (p < 0.18) {
    camPos.copy(_vStartPos);
    camLook.copy(_vStartLook);
    renderActScene(sourceAct, _vStartPos, _vStartLook, fov, elapsed, dt, { useMainComposer: true });
  } else if (p < 0.72) {
    if (p >= 0.45 && state.act !== targetAct) {
      state.act = targetAct;
      state.focusedExhibit = null;
      syncHudUI();
    }
    const mix = smoothstepJS(0.18, 0.72, p);
    transitionCompositor.renderInto('from', () => renderActScene(sourceAct, _vStartPos, _vStartLook, fov, elapsed, dt));
    transitionCompositor.renderInto('to', () => renderActScene(targetAct, toPos, toLook, fov, elapsed, dt, { doorOpen: 0 }));
    camPos.copy(toPos);
    camLook.copy(toLook);
    camera.position.copy(camPos);
    camera.lookAt(camLook);
    camera.updateMatrixWorld(true);
    transitionCompositor.composite({
      mode: 'gallery_vignette_dissolve',
      mix,
      time: elapsed,
      aspect: camera.aspect,
      intensity: 0.92,
      warmTint: 0.0,
      bloomBoost: 0.30
    });
  } else {
    if (state.act !== targetAct) {
      state.act = targetAct;
      state.focusedExhibit = null;
      syncHudUI();
    }
    camPos.copy(toPos);
    camLook.copy(toLook);
    renderActScene(targetAct, toPos, toLook, fov, elapsed, dt, { useMainComposer: true, doorOpen: 0 });
  }
}

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(0.05, clock.getDelta());
  const elapsed = clock.elapsedTime;
  simElapsed = elapsed;

  state.smoothPtrX += (state.pointerNdcX - state.smoothPtrX) * Math.min(1, dt * 4.5);
  state.smoothPtrY += (state.pointerNdcY - state.smoothPtrY) * Math.min(1, dt * 4.5);

  if (state.previewDive >= 0) {
    const gStart = getGalaxyRestingPose(state.galaxyYaw, state.galaxyPitch, state.galaxyDist);
    applyDiveFrame(state.previewDive, gStart.pos, gStart.look, elapsed, dt);
    updateSpatialMarkers();
    return;
  }

  if (state.previewDoorWipe >= 0) {
    const porchPreviewStart = getSunflowerCameraPose(0.0, 0, 0);
    renderWarmDoorFrame(state.previewDoorWipe, porchPreviewStart.pos, porchPreviewStart.look, elapsed, dt);
    updateSpatialMarkers();
    return;
  }

  if (state.previewRise >= 0) {
    const meadowStart = getSunflowerCameraPose(0.0, 0, 0);
    const gGoal = getGalaxyRestingPose(state.targetGalaxyYaw, state.targetGalaxyPitch, state.targetGalaxyDist);
    renderRiseFrame(state.previewRise, meadowStart.pos, meadowStart.look, gGoal.pos, gGoal.look, elapsed, dt);
    updateSpatialMarkers();
    return;
  }

  if (state.previewExitRoom >= 0) {
    renderExitRoomFrame(state.previewExitRoom, ROOM_OVERVIEW_POS, ROOM_OVERVIEW_TARGET, elapsed, dt);
    updateSpatialMarkers();
    return;
  }

  if (state.previewCrossJump >= 0) {
    const targetAct = state.previewCrossTarget || 'room';
    const srcAct = targetAct === 'room' ? 'galaxy' : 'room';
    const gPose = getGalaxyRestingPose(state.galaxyYaw, state.galaxyPitch, state.galaxyDist);
    const startPos = srcAct === 'galaxy' ? gPose.pos : ROOM_OVERVIEW_POS.clone();
    const startLook = srcAct === 'galaxy' ? gPose.look : ROOM_OVERVIEW_TARGET.clone();
    renderCrossJumpFrame(state.previewCrossJump, srcAct, targetAct, startPos, startLook, elapsed, dt);
    updateSpatialMarkers();
    return;
  }

  // --- A. ACTIVE WALL-CLOCK TRANSITIONS ---
  if (state.transition) {
    const tr = state.transition;
    if (tr.startMs === null) tr.startMs = performance.now();
    const p = clamp((performance.now() - tr.startMs) / (tr.dur * 1000), 0, 1);

    if (tr.kind === 'dive') {
      applyDiveFrame(p, tr.startPos, tr.startLook, elapsed, dt);
      if (p >= 1) {
        state.act = 'sunflower';
        state.sunflowerWalk = state.targetSunflowerWalk = 0;
        state.transitionTargetAct = null;
        state.transition = null;
        setCameraFov(getActBaseFov('sunflower'));
        clearTransitionVeil();
        applyActAtmosphere('sunflower');
        syncHudUI();
      }
      updateSpatialMarkers();
      return;
    }

    if (tr.kind === 'rise') {
      const gGoal = getGalaxyRestingPose(state.targetGalaxyYaw, state.targetGalaxyPitch, state.targetGalaxyDist);
      renderRiseFrame(p, tr.startPos, tr.startLook, gGoal.pos, gGoal.look, elapsed, dt);
      if (p >= 1) {
        state.act = 'galaxy';
        state.transitionTargetAct = null;
        state.transition = null;
        setCameraFov(getActBaseFov('galaxy'));
        clearTransitionVeil();
        applyActAtmosphere('galaxy');
        syncHudUI();
      }
      updateSpatialMarkers();
      return;
    }

    if (tr.kind === 'enterRoom') {
      renderWarmDoorFrame(p, tr.startPos, tr.startLook, elapsed, dt);
      if (p >= 1) {
        state.act = 'room';
        state.focusedExhibit = null;
        state.roomOverviewPanX = state.targetRoomOverviewPanX = 0;
        state.sunflowerYaw = state.targetSunflowerYaw = 0;
        state.sunflowerPitch = state.targetSunflowerPitch = 0;
        state.transitionTargetAct = null;
        state.transition = null;
        setCameraFov(getActBaseFov('room', null));
        clearTransitionVeil();
        applyActAtmosphere('room');
        syncHudUI();
      }
      updateSpatialMarkers();
      return;
    }

    if (tr.kind === 'exitRoom') {
      renderExitRoomFrame(p, tr.startPos, tr.startLook, elapsed, dt);
      if (p >= 1) {
        state.act = 'sunflower';
        state.sunflowerWalk = state.targetSunflowerWalk = 0.14;
        state.sunflowerYaw = state.targetSunflowerYaw = 0;
        state.sunflowerPitch = state.targetSunflowerPitch = 0;
        sunflowerAct.setDoorOpen(0, true);
        state.transitionTargetAct = null;
        state.transition = null;
        setCameraFov(getActBaseFov('sunflower'));
        clearTransitionVeil();
        applyActAtmosphere('sunflower');
        syncHudUI();
      }
      updateSpatialMarkers();
      return;
    }

    if (tr.kind === 'crossJump') {
      renderCrossJumpFrame(p, tr.sourceAct, tr.targetAct, tr.startPos, tr.startLook, elapsed, dt);
      if (p >= 1) {
        state.act = tr.targetAct;
        if (tr.targetAct !== 'room') state.focusedExhibit = null;
        if (tr.targetAct === 'room') state.roomOverviewPanX = state.targetRoomOverviewPanX = 0;
        state.sunflowerYaw = state.targetSunflowerYaw = 0;
        state.sunflowerPitch = state.targetSunflowerPitch = 0;
        state.transitionTargetAct = null;
        state.transition = null;
        setCameraFov(getActBaseFov(tr.targetAct, state.focusedExhibit));
        clearTransitionVeil();
        applyActAtmosphere(tr.targetAct);
        syncHudUI();
      }
      updateSpatialMarkers();
      return;
    }
  }

  // --- B. NORMAL PER-ACT SMOOTH CAMERA ---
  const targetFov = getActBaseFov(state.act, state.focusedExhibit);
  if (Math.abs(camera.fov - targetFov) > 0.02) {
    setCameraFov(camera.fov + (targetFov - camera.fov) * Math.min(1, dt * 6.5));
  } else {
    setCameraFov(targetFov);
  }
  const damp = Math.min(1, dt * 6.5);
  if (state.act === 'galaxy') {
    state.galaxyYaw += (state.targetGalaxyYaw - state.galaxyYaw) * damp;
    state.galaxyPitch += (state.targetGalaxyPitch - state.galaxyPitch) * damp;
    state.galaxyDist += (state.targetGalaxyDist - state.galaxyDist) * damp;
    const cosP = Math.cos(state.galaxyPitch);
    const goalPos = new THREE.Vector3(
      Math.sin(state.galaxyYaw) * cosP * state.galaxyDist,
      Math.sin(state.galaxyPitch) * state.galaxyDist,
      Math.cos(state.galaxyYaw) * cosP * state.galaxyDist
    );
    camPos.lerp(goalPos, damp);
    camLook.lerp(new THREE.Vector3(0.0, 0.0, 0.0), damp);
  } else if (state.act === 'sunflower') {
    state.sunflowerWalk += (state.targetSunflowerWalk - state.sunflowerWalk) * damp;
    state.sunflowerYaw += (state.targetSunflowerYaw - state.sunflowerYaw) * damp;
    state.sunflowerPitch += (state.targetSunflowerPitch - state.sunflowerPitch) * damp;
    const pose = getSunflowerCameraPose(state.sunflowerWalk, state.smoothPtrX, state.smoothPtrY, state.sunflowerYaw, state.sunflowerPitch);
    camPos.lerp(pose.pos, damp);
    camLook.lerp(pose.look, damp);
  } else if (state.act === 'room') {
    if (state.focusedExhibit) {
      const ex = getExhibitById(state.focusedExhibit);
      if (ex) {
        state.inspectYaw += (state.targetInspectYaw - state.inspectYaw) * damp;
        state.inspectPitch += (state.targetInspectPitch - state.inspectPitch) * damp;
        state.inspectDist += (state.targetInspectDist - state.inspectDist) * damp;
        const pose = getInspectCameraPose(ex, state.inspectYaw, state.inspectPitch, state.inspectDist);
        camPos.lerp(pose.pos, Math.min(1, dt * 7.2));
        camLook.lerp(pose.look, Math.min(1, dt * 7.2));
      }
    } else {
      state.roomOverviewPanX += (state.targetRoomOverviewPanX - state.roomOverviewPanX) * damp;
      const ptrScale = isCompactMobile() ? 0.14 : 1.0;
      const goalPos = ROOM_OVERVIEW_POS.clone().add(
        new THREE.Vector3(state.roomOverviewPanX + state.smoothPtrX * 0.42 * ptrScale, state.smoothPtrY * 0.22 * ptrScale, 0)
      );
      const goalLook = ROOM_OVERVIEW_TARGET.clone().add(
        new THREE.Vector3(state.roomOverviewPanX * 0.86 + state.smoothPtrX * 0.28 * ptrScale, state.smoothPtrY * 0.14 * ptrScale, 0)
      );
      camPos.lerp(goalPos, Math.min(1, dt * 5.8));
      camLook.lerp(goalLook, Math.min(1, dt * 5.8));
    }
  }

  camera.position.copy(camPos);
  camera.lookAt(camLook);

  // --- C. UPDATE ACTIVE WORLD SIMULATIONS & RENDER ---
  updateActiveWorldSimulations(elapsed, dt);
  composer.render();
  updateSpatialMarkers();
}

/* =========================================================================
   10. BOOTSTRAP, RESIZE & QA DIAGNOSTIC HOOKS
   ========================================================================= */
window.addEventListener('resize', () => {
  const w = window.innerWidth;
  const h = window.innerHeight;
  camera.aspect = w / Math.max(1, h);
  setCameraFov(getActBaseFov(state.act, state.focusedExhibit));
  camera.updateProjectionMatrix();
  if (!state.galaxyUserAdjusted) {
    const defGal = getDefaultGalaxyOrbit();
    state.galaxyYaw = state.targetGalaxyYaw = defGal.yaw;
    state.galaxyPitch = state.targetGalaxyPitch = defGal.pitch;
    state.galaxyDist = state.targetGalaxyDist = defGal.dist;
    if (state.act === 'galaxy' && !state.transition) {
      const rest = getGalaxyRestingPose(defGal.yaw, defGal.pitch, defGal.dist);
      camPos.copy(rest.pos);
      camLook.copy(rest.look);
      camera.position.copy(camPos);
      camera.lookAt(camLook);
    }
  }
  const maxPan = isCompactMobile() ? 3.85 : 1.35;
  state.targetRoomOverviewPanX = clamp(state.targetRoomOverviewPanX, -maxPan, maxPan);
  state.roomOverviewPanX = clamp(state.roomOverviewPanX, -maxPan, maxPan);
  renderer.setSize(w, h);
  composer.setSize(w, h);
  transitionCompositor.setSize(w, h, dpr);
  descentRig.setAspect(w / Math.max(1, h));
});

updateSolarTermHUD();
modals.bindModalEvents();
bindHudControls();
applyActAtmosphere('galaxy');
syncHudUI();

// Instant First-Paint! Act I is 100% procedural WebGL -> hide loader immediately
const loaderEl = document.getElementById('cinema-loader');
if (loaderEl) {
  loaderEl.classList.add('is-hidden');
  setTimeout(() => { loaderEl.hidden = true; }, 450);
}

// Quietly stream Act II cottage & Act III room GLBs in the background right after Act I paints!
setTimeout(() => { ensureSunflowerCottageLoaded().catch(() => {}); }, 160);
setTimeout(() => { ensureRoomLoaded().catch(() => {}); }, 320);

// Expose clean QA / Director verification hooks
window.__qzGetState = () => ({
  act: state.act,
  focusedExhibit: state.focusedExhibit,
  roomLoaded: state.roomLoaded,
  cottageLoaded: state.cottageLoaded,
  selectedPoemSlug: state.selectedPoemSlug,
  selectedCityName: state.selectedCityName,
  selectedSampleIdx: state.selectedSampleIdx,
  cameraPos: camPos.toArray().map((v) => Number(v.toFixed(2))),
  cameraLook: camLook.toArray().map((v) => Number(v.toFixed(2))),
  cameraFov: Number(camera.fov.toFixed(1)),
  roomOverviewPanX: Number(state.roomOverviewPanX.toFixed(2))
});
window.__qzSetOverviewPan = (x) => {
  const maxPan = isCompactMobile() ? 3.85 : 1.35;
  state.roomOverviewPanX = state.targetRoomOverviewPanX = clamp(Number(x) || 0, -maxPan, maxPan);
};
window.__qzGoAct = (act, instant = true) => goAct(act, instant);
window.__qzFocusExhibit = async (id, instant = true) => {
  if (state.act !== 'room') await goAct('room', true);
  focusExhibit(id, instant);
};
window.__qzPreviewDive = async (p) => {
  if (p < 0 || p === null || p === undefined) {
    state.previewDive = -1;
    await goAct(state.act, true);
    return;
  }
  await ensureSunflowerCottageLoaded();
  state.previewDoorWipe = -1;
  state.previewCrossJump = -1;
  state.previewRise = -1;
  state.previewExitRoom = -1;
  state.previewDive = clamp(p, 0, 1);
  state.act = state.previewDive < 0.72 ? 'galaxy' : 'sunflower';
  syncHudUI();
};
window.__qzPreviewDoorWipe = async (p) => {
  if (p < 0 || p === null || p === undefined) {
    state.previewDoorWipe = -1;
    await goAct(state.act, true);
    return;
  }
  await Promise.all([ensureSunflowerCottageLoaded(), ensureRoomLoaded()]);
  state.previewDive = -1;
  state.previewCrossJump = -1;
  state.previewRise = -1;
  state.previewExitRoom = -1;
  state.previewDoorWipe = clamp(p, 0, 1);
  state.act = state.previewDoorWipe < 0.67 ? 'sunflower' : 'room';
  syncHudUI();
};
window.__qzPreviewRise = async (p) => {
  if (p < 0 || p === null || p === undefined) {
    state.previewRise = -1;
    await goAct(state.act, true);
    return;
  }
  await ensureSunflowerCottageLoaded();
  state.previewDive = -1;
  state.previewDoorWipe = -1;
  state.previewCrossJump = -1;
  state.previewExitRoom = -1;
  state.previewRise = clamp(p, 0, 1);
  state.act = state.previewRise < 0.54 ? 'sunflower' : 'galaxy';
  syncHudUI();
};
window.__qzPreviewExitRoom = async (p) => {
  if (p < 0 || p === null || p === undefined) {
    state.previewExitRoom = -1;
    await goAct(state.act, true);
    return;
  }
  await Promise.all([ensureSunflowerCottageLoaded(), ensureRoomLoaded()]);
  state.previewDive = -1;
  state.previewDoorWipe = -1;
  state.previewCrossJump = -1;
  state.previewRise = -1;
  state.previewExitRoom = clamp(p, 0, 1);
  state.act = state.previewExitRoom < 0.47 ? 'room' : 'sunflower';
  syncHudUI();
};
window.__qzPreviewCrossJump = async (p, targetAct = 'room') => {
  if (p < 0 || p === null || p === undefined) {
    state.previewCrossJump = -1;
    await goAct(state.act, true);
    return;
  }
  if (targetAct === 'sunflower') await ensureSunflowerCottageLoaded();
  if (targetAct === 'room') await ensureRoomLoaded();
  state.previewDive = -1;
  state.previewDoorWipe = -1;
  state.previewRise = -1;
  state.previewExitRoom = -1;
  state.previewCrossTarget = targetAct || 'room';
  state.previewCrossJump = clamp(p, 0, 1);
  const srcAct = state.previewCrossTarget === 'room' ? 'galaxy' : 'room';
  state.act = state.previewCrossJump < 0.45 ? srcAct : state.previewCrossTarget;
  syncHudUI();
};
window.__qzEnsureRoom = () => ensureRoomLoaded();
window.__qzEnsureCottage = () => ensureSunflowerCottageLoaded();
window.__qzSetSunflowerWalk = (w) => {
  state.sunflowerWalk = state.targetSunflowerWalk = clamp(w, 0, 1);
  const pose = getSunflowerCameraPose(state.sunflowerWalk, 0, 0);
  camPos.copy(pose.pos);
  camLook.copy(pose.look);
  camera.position.copy(camPos);
  camera.lookAt(camLook);
};
window.__qzSetDoorOpen = (v) => sunflowerAct.setDoorOpen(v, true);
window.__qzTriggerSeal = () => {
  togglePoemSeal(state.selectedPoemSlug);
  roomAct.triggerSealStamp();
  updateBookMoyanTexture();
  modals.renderExhibitDeck(true);
};
window.__qzSetAtlasRegion = (region) => {
  state.selectedAtlasRegion = region || 'all';
  if (state.selectedAtlasRegion !== 'all') {
    const first = PLACES_22.find((p) => p.group === state.selectedAtlasRegion);
    if (first) state.selectedCityName = first.name;
  }
  highlightSelectedCityBeacon();
  modals.renderExhibitDeck(true);
};
window.__qzSpawnLantern = () => spawnWishWithSplash();

animate();
