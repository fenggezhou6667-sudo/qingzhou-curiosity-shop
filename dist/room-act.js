import * as THREE from './vendor/three/three.module.js';
import { createMiniWishLanternMesh } from './river-water.js';
import { buildBlackHoleAct } from './blackhole-act.js';

const COMPASS_Z = 0.35;
const STATIC_SHELL_NAMES = new Set(['Room_Timber_Arch', 'Room_Deep_Walls', 'Room_Books_Curios']);

export const ROOM_OVERVIEW_POS = new THREE.Vector3(0.0, 3.65, 7.65);
export const ROOM_OVERVIEW_TARGET = new THREE.Vector3(0.0, 1.32, -0.35);

export const ROOM_REALMS = {
  study: {
    id: 'study',
    name: '文房',
    dialDeg: 0,
    nextRealm: 'atlas',
    cueText: '案头读罢 · 拨动罗盘启「山河」 →',
    eyebrow: 'REALM I · STUDY DESK',
    title: '微光文房 · 案头三器',
    pos: new THREE.Vector3(0.0, 3.65, 7.65),
    target: new THREE.Vector3(0.0, 1.32, -0.35),
    desktopOffset: new THREE.Vector3(0.0, 0.0, 0.0),
    fov: 48
  },
  atlas: {
    id: 'atlas',
    name: '山河',
    dialDeg: 90,
    nextRealm: 'singularity',
    cueText: '行迹万里 · 拨动罗盘观「奇点」 →',
    eyebrow: 'REALM II · CHINA ATLAS',
    title: '宋元青绿 · 山河行迹',
    pos: new THREE.Vector3(0.42, 3.25, 3.72),
    target: new THREE.Vector3(0.0, 1.06, COMPASS_Z),
    desktopOffset: new THREE.Vector3(1.12, 0.0, 0.0),
    fov: 44
  },
  singularity: {
    id: 'singularity',
    name: '奇点',
    dialDeg: 180,
    nextRealm: 'river',
    cueText: '仰望奇点 · 拨动罗盘临「夜河」 →',
    eyebrow: 'REALM III · SINGULARITY',
    title: '掌中黑洞 · 浑天奇点',
    pos: new THREE.Vector3(0.0, 2.35, 4.25),
    target: new THREE.Vector3(0.0, 2.18, COMPASS_Z),
    desktopOffset: new THREE.Vector3(0.76, 0.0, 0.0),
    fov: 44
  },
  river: {
    id: 'river',
    name: '夜河',
    dialDeg: 270,
    nextRealm: 'study',
    cueText: '放灯寄远 · 拨动罗盘返「文房」 →',
    eyebrow: 'REALM IV · NIGHT CANAL',
    title: '窗外夜河 · 归舟放灯',
    pos: new THREE.Vector3(0.0, 2.78, -3.72),
    target: new THREE.Vector3(0.0, 1.48, -9.15),
    desktopOffset: new THREE.Vector3(0.46, 0.0, 0.0),
    fov: 46
  }
};

export const ROOM_EXHIBITS = [
  {
    id: 'photo',
    stationId: 'works',
    idx: '01',
    name: '摄影暗箱',
    eyebrow: 'MINIATURE 01 · FILM LIGHTBOX',
    title: '复古胶片灯箱 · 六组光影',
    target: new THREE.Vector3(-3.30, 1.24, 0.28),
    desktopTargetOffset: new THREE.Vector3(0.56, 0.0, -0.08),
    defaultYaw: 0.20,
    defaultPitch: 0.64,
    defaultDist: 2.38,
    minYaw: -0.65,
    maxYaw: 1.35,
    minPitch: 0.20,
    maxPitch: 1.10,
    minDist: 1.55,
    maxDist: 3.4,
    spotPos: new THREE.Vector3(-3.1, 3.2, 1.2),
    spotColor: 0xffd28c
  },
  {
    id: 'moyan',
    stationId: 'notes',
    idx: '02',
    name: '墨盐诗卷',
    eyebrow: 'MINIATURE 02 · STUDY DESK',
    title: '宣纸《墨盐》 · 诗卷与朱砂印',
    target: new THREE.Vector3(-1.35, 1.14, 0.08),
    desktopTargetOffset: new THREE.Vector3(0.56, 0.0, 0.0),
    defaultYaw: 0.0,
    defaultPitch: 0.66,
    defaultDist: 2.52,
    minYaw: -0.95,
    maxYaw: 0.95,
    minPitch: 0.24,
    maxPitch: 1.15,
    minDist: 1.55,
    maxDist: 3.4,
    spotPos: new THREE.Vector3(-1.6, 3.0, 0.6),
    spotColor: 0xffca7a
  },
  {
    id: 'lab',
    stationId: 'labs',
    idx: '03',
    name: '植物标本匣',
    eyebrow: 'MINIATURE 03 · HERBARIUM BENCH',
    title: '月下标本匣 · 构造与蓝晒',
    target: new THREE.Vector3(1.72, 1.16, 0.08),
    desktopTargetOffset: new THREE.Vector3(0.62, 0.0, 0.0),
    defaultYaw: 0.0,
    defaultPitch: 0.64,
    defaultDist: 2.75,
    minYaw: -0.95,
    maxYaw: 0.95,
    minPitch: 0.22,
    maxPitch: 1.15,
    minDist: 1.65,
    maxDist: 3.6,
    spotPos: new THREE.Vector3(2.2, 3.0, 0.5),
    spotColor: 0x7ef0cf
  },
  {
    id: 'atlas',
    stationId: 'traces',
    idx: '04',
    name: '青绿山河盘',
    eyebrow: 'MINIATURE 04 · MINERAL CHINA ATLAS',
    title: '宋元青绿沙盘 · 山河行迹',
    target: new THREE.Vector3(0.0, 1.06, COMPASS_Z),
    desktopTargetOffset: new THREE.Vector3(1.12, 0.0, 0.0),
    defaultYaw: 0.12,
    defaultPitch: 0.66,
    defaultDist: 3.68,
    minYaw: -Infinity,
    maxYaw: Infinity,
    minPitch: 0.22,
    maxPitch: 1.18,
    minDist: 1.75,
    maxDist: 4.5,
    spotPos: new THREE.Vector3(-0.6, 3.5, 1.0),
    spotColor: 0x8ef2de
  },
  {
    id: 'river',
    stationId: 'about',
    idx: '05',
    name: '窗外夜河',
    eyebrow: 'MINIATURE 05 · NIGHT CANAL PORTAL',
    title: '推窗见河 · 江南归舟放灯',
    target: new THREE.Vector3(0.0, 1.48, -9.15),
    desktopTargetOffset: new THREE.Vector3(0.46, 0.0, 0.0),
    defaultYaw: 0.0,
    defaultPitch: 0.23,
    defaultDist: 5.58,
    minYaw: -0.26,
    maxYaw: 0.26,
    minPitch: 0.14,
    maxPitch: 0.54,
    minDist: 4.4,
    maxDist: 7.0,
    spotPos: new THREE.Vector3(0.0, 3.6, -5.8),
    spotColor: 0xffbc64
  }
];

export function getExhibitById(id) {
  return ROOM_EXHIBITS.find((e) => e.id === id) || null;
}

function smoothstep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / Math.max(1e-5, edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

const REALM_MORPH_TARGETS = {
  study: { deskSplit: 0, atlasLift: 0, singularityDeploy: 0, windowOpen: 0, obsMix: 0 },
  atlas: { deskSplit: 1, atlasLift: 1, singularityDeploy: 0, windowOpen: 0, obsMix: 0 },
  singularity: { deskSplit: 1, atlasLift: 0, singularityDeploy: 1, windowOpen: 0, obsMix: 1 },
  river: { deskSplit: 1, atlasLift: 0, singularityDeploy: 0, windowOpen: 1, obsMix: 0.22 }
};

export function buildRoomAct(dpr = 1) {
  const group = new THREE.Group();
  group.name = 'QZ_Act2_Compass_Room';

  // 1. Unified Deep Midnight Starry Sky behind back window (matches Night Canal seamlessly & dims to obsidian in Singularity!)
  const winSkyMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    fog: false,
    uniforms: { uTime: { value: 0 }, uOpacity: { value: 1.0 }, uNightDim: { value: 0.0 } },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uOpacity;
      uniform float uNightDim;
      varying vec2 vUv;
      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }
      void main() {
        vec3 top = vec3(0.008, 0.013, 0.036);
        vec3 mid = vec3(0.022, 0.042, 0.095);
        vec3 hor = vec3(0.048, 0.080, 0.142);
        vec3 col = mix(hor, mid, smoothstep(0.05, 0.48, vUv.y));
        col = mix(col, top, smoothstep(0.45, 0.94, vUv.y));
        // Subtle distant town lantern warmth hugging only the lowest 10%
        col += vec3(0.10, 0.068, 0.042) * exp(-vUv.y * 14.0) * (1.0 - uNightDim * 0.85);

        vec2 cellUv = vUv * vec2(74.0, 48.0);
        vec2 g = floor(cellUv);
        vec2 f = fract(cellUv) - 0.5;
        float st = hash21(g);
        if (st > 0.968 && vUv.y > 0.24) {
          vec2 jitter = vec2(hash21(g + 7.1), hash21(g + 19.3)) * 0.44 - 0.22;
          float d2 = dot(f - jitter, f - jitter);
          float pinpoint = exp(-d2 * 145.0);
          float tw = 0.55 + 0.45 * sin(uTime * 2.1 + st * 250.0);
          col += vec3(0.90, 0.94, 1.0) * smoothstep(0.24, 0.62, vUv.y) * pinpoint * tw * 1.1;
        }
        float ridge = 0.12 + 0.025 * sin(vUv.x * 16.0) + 0.012 * cos(vUv.x * 38.0 + uTime * 0.5);
        if (vUv.y < ridge) {
          col = mix(vec3(0.008, 0.012, 0.024), col, smoothstep(ridge - 0.02, ridge, vUv.y));
        }
        col *= mix(1.0, 0.10, clamp(uNightDim, 0.0, 1.0));
        gl_FragColor = vec4(col, uOpacity);
        #include <colorspace_fragment>
      }
    `
  });
  const winSky = new THREE.Mesh(new THREE.PlaneGeometry(8.5, 6.2), winSkyMat);
  winSky.position.set(0, 3.18, -5.82);
  winSky.renderOrder = -2;
  group.add(winSky);

  // 1B. Deep Nocturnal Starlight Sky Dome behind the Outside Jiangnan Canal (visible in Realm IV 'river')
  const canalSkyMat = new THREE.ShaderMaterial({
    depthWrite: false,
    fog: false,
    uniforms: { uTime: { value: 0 } },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      varying vec2 vUv;
      float hash21(vec2 p) {
        p = fract(p * vec2(127.1, 311.7));
        p += dot(p, p + 34.12);
        return fract(p.x * p.y);
      }
      void main() {
        vec3 zenith = vec3(0.008, 0.013, 0.036);
        vec3 mid = vec3(0.024, 0.046, 0.102);
        vec3 horizon = vec3(0.052, 0.086, 0.146);
        vec3 col = mix(horizon, mid, smoothstep(0.05, 0.45, vUv.y));
        col = mix(col, zenith, smoothstep(0.45, 0.95, vUv.y));

        // Soft moonlit silver halo high behind the bridge
        vec2 moonPos = vec2(0.46, 0.68);
        float md = length((vUv - moonPos) * vec2(1.4, 1.0));
        col += vec3(0.75, 0.84, 1.0) * exp(-md * 9.5) * 0.22;
        col += vec3(0.98, 0.96, 0.90) * smoothstep(0.022, 0.014, md) * 0.92;

        vec2 cell = vUv * vec2(90.0, 52.0);
        vec2 g = floor(cell);
        vec2 f = fract(cell) - 0.5;
        float s = hash21(g);
        if (s > 0.974 && vUv.y > 0.24) {
          float tw = 0.6 + 0.4 * sin(uTime * 1.9 + s * 180.0);
          float pin = exp(-dot(f, f) * 140.0);
          col += vec3(0.88, 0.92, 1.0) * pin * tw * 0.95;
        }
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
      }
    `
  });
  const canalSky = new THREE.Mesh(new THREE.PlaneGeometry(36, 18), canalSkyMat);
  canalSky.position.set(0, 4.2, -23.5);
  canalSky.visible = false;
  group.add(canalSky);

  // 1C. Observatory Skylight Star Dome above the Ceiling Aperture (visible in Realm III 'singularity')
  const skylightSkyMat = new THREE.ShaderMaterial({
    depthWrite: false,
    fog: false,
    uniforms: { uTime: { value: 0 } },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      varying vec2 vUv;
      float hash21(vec2 p) {
        p = fract(p * vec2(211.4, 419.7));
        p += dot(p, p + 29.7);
        return fract(p.x * p.y);
      }
      void main() {
        vec3 col = mix(vec3(0.004, 0.006, 0.016), vec3(0.012, 0.018, 0.042), 1.0 - length(vUv - 0.5));
        float band = exp(-pow((vUv.y - 0.5 + (vUv.x - 0.5) * 0.35) * 3.8, 2.0));
        col += vec3(0.022, 0.030, 0.064) * band;
        vec2 cell = vUv * 48.0;
        vec2 g = floor(cell);
        vec2 f = fract(cell) - 0.5;
        float st = hash21(g);
        if (st > 0.96) {
          float tw = 0.62 + 0.38 * sin(uTime * 2.2 + st * 220.0);
          col += mix(vec3(0.75, 0.88, 1.0), vec3(1.0, 0.86, 0.64), fract(st * 19.3)) * exp(-dot(f, f) * 140.0) * tw * 1.1;
        }
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
      }
    `
  });
  const skylightSky = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 4.4), skylightSkyMat);
  skylightSky.position.set(0, 6.66, COMPASS_Z);
  skylightSky.rotation.x = Math.PI * 0.5;
  skylightSky.visible = false;
  group.add(skylightSky);

  // 2. Floating Warm Golden Dust Motes & Bokeh Orbs
  const moteCount = 200;
  const mPos = new Float32Array(moteCount * 3);
  const mCol = new Float32Array(moteCount * 3);
  const mSize = new Float32Array(moteCount);
  const mPhase = new Float32Array(moteCount);
  let seed = 88421;
  const rand = () => {
    seed = (1664525 * seed + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < moteCount; i++) {
    mPos[i * 3] = (rand() - 0.5) * 12.5;
    mPos[i * 3 + 1] = 0.7 + rand() * 4.5;
    mPos[i * 3 + 2] = -4.6 + rand() * 8.8;
    const isBokeh = i % 9 === 0;
    mSize[i] = isBokeh ? (2.8 + rand() * 2.2) : (0.7 + rand() * 0.85);
    mPhase[i] = rand() * Math.PI * 2;
    const c = i % 4 === 0 ? new THREE.Color(0x7ef0cf) : new THREE.Color(0xffd286);
    const l = isBokeh ? 0.32 : 0.65;
    mCol[i * 3] = c.r * l;
    mCol[i * 3 + 1] = c.g * l;
    mCol[i * 3 + 2] = c.b * l;
  }
  const mGeo = new THREE.BufferGeometry();
  mGeo.setAttribute('position', new THREE.BufferAttribute(mPos, 3));
  mGeo.setAttribute('color', new THREE.BufferAttribute(mCol, 3));
  mGeo.setAttribute('aSize', new THREE.BufferAttribute(mSize, 1));
  mGeo.setAttribute('aPhase', new THREE.BufferAttribute(mPhase, 1));
  const dustMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexColors: true,
    uniforms: { uTime: { value: 0 }, uScale: { value: dpr } },
    vertexShader: `
      attribute float aSize;
      attribute float aPhase;
      varying vec3 vColor;
      varying float vTw;
      uniform float uTime;
      uniform float uScale;
      void main() {
        vColor = color;
        vec3 p = position;
        p.x += sin(uTime * 0.30 + aPhase) * 0.16;
        p.y += sin(uTime * 0.24 + aPhase * 1.4) * 0.14;
        p.z += cos(uTime * 0.26 - aPhase) * 0.14;
        vTw = 0.45 + 0.55 * sin(uTime * 1.4 + aPhase * 2.0);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_PointSize = clamp(18.0 * aSize * uScale / max(1.8, -mv.z), 1.2, 16.0);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      varying vec3 vColor;
      varying float vTw;
      void main() {
        float d = length(gl_PointCoord - vec2(0.5));
        if (d > 0.5) discard;
        float a = smoothstep(0.5, 0.16, d) * 0.56 * vTw;
        gl_FragColor = vec4(vColor, a);
        #include <colorspace_fragment>
      }
    `
  });
  group.add(new THREE.Points(mGeo, dustMat));

  // 3. Calibrated Interior Lighting (Rich Shadows + Clean Highlights, zero BookSpreadMat blowout)
  const addLight = (hex, intensity, dist, x, y, z, decay = 1.65) => {
    const pt = new THREE.PointLight(hex, intensity, dist, decay);
    pt.position.set(x, y, z);
    group.add(pt);
    return pt;
  };
  const exhibitLights = {
    photo: addLight(0xffbe74, 4.4, 8.4, -3.25, 2.75, 0.55),
    moyan: addLight(0xffb662, 3.3, 7.8, -1.65, 2.55, 0.05),
    lab: addLight(0xffca84, 4.1, 8.4, 2.15, 2.70, 0.05),
    atlas: addLight(0x88eed8, 4.8, 9.0, -0.35, 3.1, 0.85),
    river: addLight(0x8cb8ff, 4.0, 16.0, 0.0, 3.8, -7.8, 1.2)
  };
  const windowRim = new THREE.DirectionalLight(0x6c94d8, 0.48);
  windowRim.position.set(0, 4.2, -9.5);
  windowRim.target.position.set(0, 1.0, 0.5);
  group.add(windowRim, windowRim.target);

  const focusKey = new THREE.PointLight(0xffe0aa, 0.0, 7.5, 1.5);
  const focusRim = new THREE.PointLight(0x88d4ff, 0.0, 7.0, 1.6);
  group.add(focusKey, focusRim);

  // 4. Invisible Overview Click Hitboxes matching the new unified Compass Desk layout
  const overviewHits = [];
  const hitSpecs = [
    ['photo', -3.30, 1.25, 0.28, 1.65, 0.72, 1.28, 0.20],
    ['moyan', -1.35, 1.20, 0.08, 1.98, 0.68, 1.42, 0.0],
    ['lab', 1.95, 1.22, 0.08, 2.90, 0.75, 1.45, 0.0],
    ['atlas', 0.0, 1.15, COMPASS_Z, 2.95, 1.05, 2.95, 0.0]
  ];
  const invisibleMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, colorWrite: false });
  const hitMeshById = new Map();
  for (const [id, x, y, z, w, h, d, ry] of hitSpecs) {
    const box = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), invisibleMat);
    box.position.set(x, y, z);
    box.userData.__baseX = x;
    box.rotation.y = ry;
    box.name = `ExhibitHit_${id}`;
    box.userData.__qzExhibitId = id;
    box.userData.__qzInteractiveName = `Exhibit_${id}`;
    group.add(box);
    overviewHits.push(box);
    hitMeshById.set(id, box);
  }

  // 5. Containers for Embedded Worlds
  // Central Atlas mount moves in Y with Compass_Elevator_Plinth
  const miniAtlasMount = new THREE.Group();
  miniAtlasMount.name = 'Mini_ChinaAtlas_Mount';
  miniAtlasMount.position.set(0.0, 0.94, COMPASS_Z);
  group.add(miniAtlasMount);

  // Outside-Window Jiangnan Canal mount sits flush outside back balcony sill at z = -5.65
  const miniRiverMount = new THREE.Group();
  miniRiverMount.name = 'Mini_RiverCanal_Mount';
  miniRiverMount.position.set(0.0, 1.42, -5.65);
  miniRiverMount.visible = false;
  group.add(miniRiverMount);

  const riverWarmLight1 = new THREE.PointLight(0xff6a28, 3.4, 8.5, 1.45);
  riverWarmLight1.position.set(-0.35, -0.10, -1.85);
  miniRiverMount.add(riverWarmLight1);

  const riverWarmLight2 = new THREE.PointLight(0xff9a3c, 2.8, 9.0, 1.45);
  riverWarmLight2.position.set(0.45, -0.05, -4.40);
  miniRiverMount.add(riverWarmLight2);

  // Real-Time Schwarzschild Gravitational-Lensing Singularity (v4.2 Gargantua) mounted inside Armillary_Assembly
  const singularityMount = new THREE.Group();
  singularityMount.name = 'Mini_Singularity_Mount';
  singularityMount.position.set(0.0, 2.18, COMPASS_Z);
  singularityMount.visible = false;
  group.add(singularityMount);

  const blackHoleAct = buildBlackHoleAct(dpr);
  singularityMount.add(blackHoleAct.group);

  const singularitySpot = new THREE.PointLight(0xff9638, 0.0, 11.0, 1.4);
  singularitySpot.position.set(0.0, 2.75, 0.85);
  group.add(singularitySpot);

  // Glowing Brass Floor-Well Aperture Mist Ring for 3-stage Atlas emergence (Fix #6)
  const wellIrisMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uIris: { value: 0.0 } },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uIris;
      varying vec2 vUv;
      void main() {
        float d = length((vUv - 0.5) * 2.0);
        if (d > 1.0 || uIris <= 0.005) discard;
        float ring = exp(-pow((d - 0.84) * 9.0, 2.0));
        float pool = smoothstep(0.95, 0.18, d) * 0.45;
        vec3 col = mix(vec3(0.32, 0.82, 0.72), vec3(0.96, 0.74, 0.36), ring);
        float alpha = (ring * 0.85 + pool) * uIris;
        gl_FragColor = vec4(col, alpha);
        #include <colorspace_fragment>
      }
    `
  });
  const wellIrisMesh = new THREE.Mesh(new THREE.PlaneGeometry(3.45, 3.45), wellIrisMat);
  wellIrisMesh.rotation.x = -Math.PI * 0.5;
  wellIrisMesh.position.set(0.0, 0.022, COMPASS_Z);
  wellIrisMesh.visible = false;
  group.add(wellIrisMesh);

  let singPulse = 0.0;
  function triggerSingularityPulse() {
    singPulse = 1.0;
    blackHoleAct.triggerStardustInfall();
  }
  function setSingularityDoppler(enabled) {
    blackHoleAct.setDopplerMode(enabled);
  }

  const extraBloomTargets = [];
  function registerBloomTarget(obj) {
    if (obj && !extraBloomTargets.includes(obj)) extraBloomTargets.push(obj);
  }
  function getBloomTargets() {
    return [...blackHoleAct.getBloomTargets(), ...extraBloomTargets];
  }

  // Subtle floating mini-clouds tied to the elevating Atlas plinth
  const miniCloudMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: { uTime: { value: 0 } },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      varying vec2 vUv;
      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }
      float n2(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x),
          mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x),
          f.y
        );
      }
      void main() {
        float r = length(vUv - vec2(0.5));
        float mask = smoothstep(0.48, 0.16, r);
        float c = n2(vUv * 5.2 + vec2(uTime * 0.03, -uTime * 0.015)) * 0.65 + n2(vUv * 10.0 - vec2(uTime * 0.02, 0.0)) * 0.35;
        float a = smoothstep(0.52, 0.84, c) * mask * 0.24;
        if (a < 0.005) discard;
        gl_FragColor = vec4(vec3(0.70, 0.90, 0.86), a);
        #include <colorspace_fragment>
      }
    `
  });
  const miniCloud = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 2.0), miniCloudMat);
  miniCloud.rotation.x = -Math.PI / 2;
  miniCloud.position.set(0.0, 0.24, 0.0);
  miniAtlasMount.add(miniCloud);

  // Dual Cycles Lightmap Crossfade Controller (only applied to static shell meshes with uv1!)
  const uObsMix = { value: 0.0 };
  function applyRoomDualLightmaps(roomScene, warmTex, obsTex) {
    if (!roomScene || !warmTex || !obsTex) return;
    for (const tex of [warmTex, obsTex]) {
      tex.flipY = false;
      tex.channel = 1;
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.wrapS = THREE.ClampToEdgeWrapping;
      tex.wrapT = THREE.ClampToEdgeWrapping;
      tex.needsUpdate = true;
    }

    const clonedShellMats = new Map();
    roomScene.traverse((obj) => {
      if (!obj.isMesh || !obj.material) return;
      if (!STATIC_SHELL_NAMES.has(obj.name) || !obj.geometry?.attributes?.uv1) return;

      const patchMat = (srcMat) => {
        if (!srcMat) return srcMat;
        const key = `${srcMat.name || srcMat.uuid}__ShellDualLM`;
        if (clonedShellMats.has(key)) return clonedShellMats.get(key);

        const m = srcMat.clone();
        m.name = key;
        m.lightMap = warmTex;
        m.lightMapIntensity = 0.92;
        m.customProgramCacheKey = () => 'qz-dual-lightmap-v2';
        m.onBeforeCompile = (shader) => {
          shader.uniforms.uObsLightMap = { value: obsTex };
          shader.uniforms.uObsMix = uObsMix;
          shader.fragmentShader =
            `#ifdef USE_LIGHTMAP\nuniform sampler2D uObsLightMap;\nuniform float uObsMix;\n#endif\n` +
            shader.fragmentShader.replace(
              '#include <lights_fragment_maps>',
              `#if defined( RE_IndirectDiffuse )
                #ifdef USE_LIGHTMAP
                  vec4 lightMapTexel = mix(texture2D( lightMap, vLightMapUv ), texture2D( uObsLightMap, vLightMapUv ), clamp(uObsMix, 0.0, 1.0));
                  vec3 lightMapIrradiance = lightMapTexel.rgb * lightMapIntensity;
                  irradiance += lightMapIrradiance;
                #endif
                #if defined( USE_ENVMAP ) && defined( STANDARD ) && defined( ENVMAP_TYPE_CUBE_UV )
                  iblIrradiance += getIBLIrradiance( geometryNormal );
                #endif
              #endif
              #if defined( USE_ENVMAP ) && defined( RE_IndirectSpecular )
                #ifdef USE_ANISOTROPY
                  radiance += getIBLAnisotropyRadiance( geometryViewDir, geometryNormal, material.roughness, material.anisotropyB, material.anisotropy );
                #else
                  radiance += getIBLRadiance( geometryViewDir, geometryNormal, material.roughness );
                #endif
                #ifdef USE_CLEARCOAT
                  clearcoatRadiance += getIBLRadiance( geometryViewDir, geometryClearcoatNormal, material.clearcoatRoughness );
                #endif
              #endif`
            );
        };
        m.needsUpdate = true;
        clonedShellMats.set(key, m);
        return m;
      };

      obj.material = Array.isArray(obj.material)
        ? obj.material.map(patchMat)
        : patchMat(obj.material);
    });
  }

  // Dynamic spawned lotus wish lanterns drifting along the real outside canal
  // Elliptical boat hull obstacles in miniRiverMount space (hull+oar margin so zero clipping occurs)
  const RIVER_BOAT_OBSTACLES = [
    { x: -0.616, z: -3.920, rx: 0.34, rz: 0.62 },
    { x: 0.528, z: -4.690, rx: 0.34, rz: 0.62 },
    { x: -0.110, z: -5.724, rx: 0.34, rz: 0.62 },
    { x: -0.792, z: -6.670, rx: 0.34, rz: 0.62 },
    { x: 0.682, z: -7.396, rx: 0.34, rz: 0.62 },
    { x: 0.088, z: -8.210, rx: 0.34, rz: 0.62 }
  ];
  const spawnedLanterns = [];
  function disposeGroupRecursive(obj) {
    const disposedGeos = new Set();
    const disposedMats = new Set();
    obj.traverse((ch) => {
      if (ch.isMesh) {
        if (ch.geometry && !disposedGeos.has(ch.geometry)) {
          disposedGeos.add(ch.geometry);
          ch.geometry.dispose?.();
        }
        if (ch.material && !disposedMats.has(ch.material)) {
          disposedMats.add(ch.material);
          ch.material.dispose?.();
        }
      }
    });
  }
  function resolveBoatObstacles(ln, dt, elapsed, stepDt) {
    const targetVz = -0.22 - 0.04 * Math.sin(ln.phase);
    const targetVx = Math.sin(elapsed * 0.58 + ln.phase) * 0.042;
    let steerX = (targetVx - ln.vx) * 2.2;
    let steerZ = (targetVz - ln.vz) * 2.2;

    for (const ob of RIVER_BOAT_OBSTACLES) {
      const dx = ln.x - ob.x;
      const dz = ln.z - ob.z;
      const nx = dx / ob.rx;
      const nz = dz / ob.rz;
      const d2 = nx * nx + nz * nz;
      if (d2 < 2.55) {
        const d = Math.max(0.08, Math.sqrt(d2));
        const push = (1.60 - d) * 0.65;
        const sideSign = Math.abs(dx) < 0.03 ? (ln.phase % 2 > 1 ? 1 : -1) : Math.sign(dx);
        steerX += (nx / d + sideSign * 0.85) * push;
        if (nz < 0.2) steerZ += (nz / d) * push * 0.25;
      }
    }

    for (const other of spawnedLanterns) {
      if (other === ln) continue;
      const dx = ln.x - other.x;
      const dz = ln.z - other.z;
      const distSq = dx * dx + dz * dz;
      if (distSq < 0.085 && distSq > 1e-6) {
        const dist = Math.sqrt(distSq);
        const rep = (0.29 - dist) * 1.1;
        steerX += (dx / dist) * rep;
        steerZ += (dz / dist) * rep * 0.4;
      }
    }

    const maxX = ln.z < -7.2 ? 0.74 : 0.94;
    if (ln.x > maxX) steerX -= (ln.x - maxX) * 4.5;
    if (ln.x < -maxX) steerX += (-maxX - ln.x) * 4.5;

    ln.vx = THREE.MathUtils.clamp(ln.vx + steerX * stepDt, -0.34, 0.34);
    ln.vz = THREE.MathUtils.clamp(ln.vz + steerZ * stepDt, -0.32, -0.11);
    ln.x = THREE.MathUtils.clamp(ln.x + ln.vx * stepDt, -maxX - 0.08, maxX + 0.08);
    ln.z += ln.vz * stepDt;

    // Hard boundary guard: strictly guarantee zero intersection with any boat hull ellipse
    for (const ob of RIVER_BOAT_OBSTACLES) {
      const dx = ln.x - ob.x;
      const dz = ln.z - ob.z;
      const nx = dx / ob.rx;
      const nz = dz / ob.rz;
      const d2 = nx * nx + nz * nz;
      if (d2 < 1.0) {
        const d = Math.max(1e-4, Math.sqrt(d2));
        const scaleOut = 1.03 / d;
        ln.x = THREE.MathUtils.clamp(ob.x + dx * scaleOut, -maxX - 0.06, maxX + 0.06);
        ln.z = ob.z + dz * scaleOut;
      }
    }
  }
  function pickClearSpawnX() {
    let bestX = 0.0;
    let bestScore = -Infinity;
    for (let i = 0; i < 6; i++) {
      const cand = -0.78 + Math.random() * 1.56;
      let minDist = 9.0;
      for (const ln of spawnedLanterns) {
        if (ln.z > -3.6) {
          minDist = Math.min(minDist, Math.hypot(cand - ln.x, (-1.82) - ln.z));
        }
      }
      if (minDist > bestScore) {
        bestScore = minDist;
        bestX = cand;
      }
    }
    return bestX;
  }
  function spawnWishLantern(onSplash) {
    const lan = createMiniWishLanternMesh();
    const xBase = pickClearSpawnX();
    const zStart = -1.78;
    const baseScale = 0.94 + Math.random() * 0.14;
    lan.scale.setScalar(baseScale * 0.25);
    lan.position.set(xBase, -0.205, zStart);
    lan.userData.setLanternVisual?.(0.02, 0.5);
    miniRiverMount.add(lan);
    const rec = {
      mesh: lan,
      x: xBase,
      z: zStart,
      vx: 0.0,
      vz: -0.22,
      age: 0.0,
      fade: 0.02,
      baseScale,
      phase: Math.random() * Math.PI * 2
    };
    spawnedLanterns.push(rec);
    onSplash?.(xBase, zStart);
    if (spawnedLanterns.length > 10) {
      const old = spawnedLanterns.shift();
      const oldFlame = old.mesh.userData?.flameMesh || old.mesh;
      const bIdx = extraBloomTargets.indexOf(oldFlame);
      if (bIdx >= 0) extraBloomTargets.splice(bIdx, 1);
      miniRiverMount.remove(old.mesh);
      disposeGroupRecursive(old.mesh);
    }
    return { x: xBase, z: zStart, boatObstacles: RIVER_BOAT_OBSTACLES };
  }

  // Exterior Jiangnan Canal Weather Particles (3-tier bokeh snow / rain / leaves / firefly, outside room walls)
  const rwCount = 320;
  const rwPos = new Float32Array(rwCount * 3);
  const rwPhase = new Float32Array(rwCount);
  const rwSeed = new Float32Array(rwCount);
  const rwLayer = new Float32Array(rwCount);
  for (let i = 0; i < rwCount; i++) {
    const s1 = Math.sin((i + 1) * 12.9898) * 43758.5453;
    const s2 = Math.sin((i + 1) * 78.233) * 19341.123;
    const s3 = Math.sin((i + 1) * 39.425) * 61523.817;
    const f1 = s1 - Math.floor(s1);
    const f2 = s2 - Math.floor(s2);
    const f3 = s3 - Math.floor(s3);
    rwPos[i * 3] = -2.4 + f1 * 4.8;
    rwPos[i * 3 + 1] = 0.02 + f2 * 2.43;
    rwPos[i * 3 + 2] = -9.8 + f3 * 8.15;
    rwPhase[i] = f1 * Math.PI * 2.0;
    rwSeed[i] = f2;
    rwLayer[i] = f3 < 0.18 ? 1.0 : (f3 < 0.58 ? 0.5 : 0.0);
  }
  const rwGeo = new THREE.BufferGeometry();
  rwGeo.setAttribute('position', new THREE.BufferAttribute(rwPos, 3));
  rwGeo.setAttribute('aPhase', new THREE.BufferAttribute(rwPhase, 1));
  rwGeo.setAttribute('aSeed', new THREE.BufferAttribute(rwSeed, 1));
  rwGeo.setAttribute('aLayer', new THREE.BufferAttribute(rwLayer, 1));
  const riverWeatherMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.NormalBlending,
    uniforms: {
      uTime: { value: 0 },
      uScale: { value: dpr },
      uMode: { value: 3 },
      uOpacity: { value: 0.90 }
    },
    vertexShader: `
      attribute float aPhase;
      attribute float aSeed;
      attribute float aLayer;
      varying float vPhase;
      varying float vSeed;
      varying float vLayer;
      varying float vFade;
      uniform float uTime;
      uniform float uScale;
      uniform float uMode;
      void main() {
        vPhase = aPhase;
        vSeed = aSeed;
        vLayer = aLayer;
        vec3 p = position;
        float speed = mix(0.08, 0.24 + aLayer * 0.16 + aSeed * 0.12, step(2.5, uMode));
        if (uMode > 0.5 && uMode < 1.5) speed = 3.2;
        else if (uMode >= 1.5 && uMode < 2.5) speed = 0.52 + aSeed * 0.16;
        float y = 0.02 + mod(p.y - uTime * speed, 2.43);
        vFade = smoothstep(0.02, 0.34, y) * smoothstep(2.45, 2.04, y);
        float x = p.x;
        float z = p.z;
        if (uMode >= 2.5) {
          float gust = sin(uTime * 0.48 + p.z * 0.42) * (0.14 + aLayer * 0.18);
          x += gust + sin(uTime * 0.95 + aPhase + y * 1.4) * (0.16 + aLayer * 0.14) + cos(uTime * 1.65 + aPhase * 1.8) * 0.08;
          z += cos(uTime * 0.72 + aPhase * 1.3 + y * 1.1) * 0.16;
        } else if (uMode >= 0.5 && uMode < 1.5) {
          x += 0.04 * sin(uTime * 0.7 + aPhase);
          z += cos(uTime * 0.55 + aPhase * 1.3) * 0.10;
        } else {
          x += sin(uTime * (0.75 + aSeed * 0.4) + aPhase) * 0.24;
          z += cos(uTime * 0.55 + aPhase * 1.3) * 0.14;
        }
        vec4 mv = modelViewMatrix * vec4(x, y, z, 1.0);
        float snowSz = mix(10.0, 34.0, aLayer) + aSeed * 7.0;
        float sz = (uMode >= 2.5) ? snowSz
                 : (uMode >= 1.5) ? (24.0 + aSeed * 12.0)
                 : (uMode >= 0.5) ? (22.0 + aSeed * 10.0)
                 : (18.0 + aSeed * 12.0);
        gl_PointSize = clamp(sz * uScale / max(1.4, -mv.z), 1.8, 15.0);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uMode;
      uniform float uOpacity;
      varying float vPhase;
      varying float vSeed;
      varying float vLayer;
      varying float vFade;
      void main() {
        vec2 uv = gl_PointCoord - vec2(0.5);
        vec3 col = vec3(1.0);
        float alpha = 0.0;
        if (uMode >= 2.5) {
          float d = length(uv);
          if (d > 0.5) discard;
          float ang = atan(uv.y, uv.x) + vPhase;
          float crystal = 1.0 + 0.16 * cos(ang * 6.0);
          float sharp = exp(-d * d * 22.0 * crystal) + exp(-d * d * 8.0) * 0.35;
          float bokeh = exp(-d * d * 5.8) * 0.56;
          col = vec3(0.86, 0.91, 0.99);
          alpha = mix(sharp * 0.78, bokeh, smoothstep(0.35, 1.0, vLayer)) * (0.65 + 0.35 * vSeed);
        } else if (uMode >= 1.5) {
          float ang = vPhase + uTime * (1.2 + vSeed * 0.8);
          float ca = cos(ang), sa = sin(ang);
          vec2 ruv = vec2(uv.x * ca - uv.y * sa, uv.x * sa + uv.y * ca);
          float d = length(vec2(ruv.x * 1.85, ruv.y * 0.95));
          if (d > 0.46) discard;
          col = mix(vec3(0.95, 0.62, 0.22), vec3(0.84, 0.34, 0.16), vSeed);
          alpha = smoothstep(0.46, 0.22, d) * 0.86;
        } else if (uMode >= 0.5) {
          float streak = exp(-((uv.x + uv.y * 0.14) * 12.0) * ((uv.x + uv.y * 0.14) * 12.0)) * smoothstep(0.5, 0.08, abs(uv.y));
          if (streak < 0.02) discard;
          col = vec3(0.72, 0.84, 0.98);
          alpha = streak * 0.65;
        } else {
          float d = length(uv);
          if (d > 0.5) discard;
          float pulse = 0.45 + 0.55 * sin(uTime * 2.6 + vPhase * 2.0);
          col = vec3(1.0, 0.88, 0.42);
          alpha = exp(-d * d * 18.0) * pulse * 0.82;
        }
        gl_FragColor = vec4(col, alpha * uOpacity * vFade);
        #include <colorspace_fragment>
      }
    `
  });
  const riverWeatherPoints = new THREE.Points(rwGeo, riverWeatherMat);
  riverWeatherPoints.name = 'River_Canal_Weather';
  miniRiverMount.add(riverWeatherPoints);

  function setWeather(mode = 'snow') {
    riverWeatherMat.uniforms.uMode.value =
      mode === 'rain' ? 1 :
      mode === 'leaves' ? 2 :
      mode === 'firefly' ? 0 : 3;
  }

  // Mechanical Morph & Prop Awakening State
  const morph = { deskSplit: 0, atlasLift: 0, singularityDeploy: 0, windowOpen: 0, obsMix: 0 };
  let morphOverride = null;
  function snapMorphToRealm(realm) {
    morphOverride = null;
    Object.assign(morph, REALM_MORPH_TARGETS[realm] || REALM_MORPH_TARGETS.study);
  }
  function setMorphOverride(fromRealm, toRealm, t) {
    if (!fromRealm || !toRealm || t === null || t === undefined) {
      morphOverride = null;
      return;
    }
    const a = REALM_MORPH_TARGETS[fromRealm] || REALM_MORPH_TARGETS.study;
    const b = REALM_MORPH_TARGETS[toRealm] || REALM_MORPH_TARGETS.study;
    const u = Math.max(0, Math.min(1, Number(t) || 0));

    // Staged mechanical interlocking choreography (matches live transition rules!)
    if (fromRealm === 'study' && toRealm === 'atlas') {
      morphOverride = {
        deskSplit: smoothstep(0.0, 0.55, u),
        atlasLift: smoothstep(0.38, 1.0, u),
        singularityDeploy: 0,
        windowOpen: 0,
        obsMix: 0
      };
    } else if (fromRealm === 'atlas' && toRealm === 'singularity') {
      morphOverride = {
        deskSplit: 1.0,
        atlasLift: 1.0 - smoothstep(0.0, 0.48, u),
        singularityDeploy: smoothstep(0.38, 1.0, u),
        windowOpen: 0,
        obsMix: smoothstep(0.25, 0.90, u)
      };
    } else if (fromRealm === 'singularity' && toRealm === 'river') {
      morphOverride = {
        deskSplit: 1.0,
        atlasLift: 0,
        singularityDeploy: 1.0 - smoothstep(0.0, 0.45, u),
        windowOpen: smoothstep(0.28, 1.0, u),
        obsMix: THREE.MathUtils.lerp(1.0, 0.22, smoothstep(0.10, 0.85, u))
      };
    } else {
      const su = smoothstep(0, 1, u);
      morphOverride = {
        deskSplit: THREE.MathUtils.lerp(a.deskSplit, b.deskSplit, su),
        atlasLift: THREE.MathUtils.lerp(a.atlasLift, b.atlasLift, su),
        singularityDeploy: THREE.MathUtils.lerp(a.singularityDeploy, b.singularityDeploy, su),
        windowOpen: THREE.MathUtils.lerp(a.windowOpen, b.windowOpen, su),
        obsMix: THREE.MathUtils.lerp(a.obsMix, b.obsMix, su)
      };
    }
    Object.assign(morph, morphOverride);
  }

  let slideTrayOpen = 0;
  let lidOpenAngle = 0;
  let sealAnimT = -1;
  const sealBasePos = new THREE.Vector3();
  let sealBaseCaptured = false;
  const trayBasePos = new THREE.Vector3();
  let trayBaseCaptured = false;
  const slideBaseY = new Map();
  const basePosCache = new Map();
  const baseRotYCache = new Map();

  function captureBasePos(obj) {
    if (!obj) return null;
    if (!basePosCache.has(obj)) basePosCache.set(obj, obj.position.clone());
    return basePosCache.get(obj);
  }
  function captureBaseRotY(obj) {
    if (!obj) return 0;
    if (!baseRotYCache.has(obj)) baseRotYCache.set(obj, obj.rotation.y);
    return baseRotYCache.get(obj);
  }

  function triggerSealStamp() {
    sealAnimT = 0;
  }

  let prevSingDeploy = 0.0;
  let wonderDimSmoothed = 1.0;
  const _origMatEmissive = new Map();

  function update({ elapsed, dt, camera, realm = 'study', focusedExhibitId, hoveredExhibitId, selectedSampleIdx, namedObjects, materialsByName, atlasFilaments, atlasCityBeacons, prefersReducedMotion }) {
    winSkyMat.uniforms.uTime.value = elapsed;
    canalSkyMat.uniforms.uTime.value = elapsed;
    skylightSkyMat.uniforms.uTime.value = elapsed;
    dustMat.uniforms.uTime.value = elapsed;
    miniCloudMat.uniforms.uTime.value = elapsed;
    wellIrisMat.uniforms.uTime.value = elapsed;
    riverWeatherMat.uniforms.uTime.value = prefersReducedMotion ? 0 : elapsed;

    // 0. Advance 4-Realm Moving Compass House Mechanical Transforms
    const tgt = REALM_MORPH_TARGETS[realm] || REALM_MORPH_TARGETS.study;
    if (morphOverride) {
      Object.assign(morph, morphOverride);
    } else {
      const spd = prefersReducedMotion ? 24.0 : Math.min(1, dt * 4.2);
      const wantSplit = (tgt.deskSplit > 0.5 || morph.atlasLift > 0.06 || morph.singularityDeploy > 0.06) ? 1.0 : 0.0;
      morph.deskSplit += (wantSplit - morph.deskSplit) * spd;

      const wantAtlas = (tgt.atlasLift > 0.5 && morph.deskSplit > 0.65 && morph.singularityDeploy < 0.12) ? 1.0 : 0.0;
      morph.atlasLift += (wantAtlas - morph.atlasLift) * spd;

      const wantSing = (tgt.singularityDeploy > 0.5 && morph.deskSplit > 0.65 && morph.atlasLift < 0.12) ? 1.0 : 0.0;
      morph.singularityDeploy += (wantSing - morph.singularityDeploy) * spd;

      morph.windowOpen += (tgt.windowOpen - morph.windowOpen) * spd;
      morph.obsMix += (tgt.obsMix - morph.obsMix) * Math.min(1, dt * 3.4);
    }

    uObsMix.value = morph.obsMix;
    winSkyMat.uniforms.uNightDim.value = morph.obsMix;
    winSkyMat.uniforms.uOpacity.value = Math.max(0, 1.0 - smoothstep(0.05, 0.55, morph.windowOpen));
    winSky.visible = winSkyMat.uniforms.uOpacity.value > 0.01;
    miniRiverMount.visible = morph.windowOpen > 0.02;
    canalSky.visible = morph.windowOpen > 0.02;
    skylightSky.visible = morph.singularityDeploy > 0.02;

    if (namedObjects) {
      const leftWing = namedObjects.get('Desk_Left_Wing');
      const rightWing = namedObjects.get('Desk_Right_Wing');
      if (leftWing) leftWing.position.x = captureBasePos(leftWing).x - 1.72 * morph.deskSplit;
      if (rightWing) rightWing.position.x = captureBasePos(rightWing).x + 1.72 * morph.deskSplit;

      const plinth = namedObjects.get('Compass_Elevator_Plinth');
      const atlasEased = smoothstep(0.04, 1.0, morph.atlasLift);
      const plinthDrop = -0.98 * (1.0 - atlasEased);
      if (plinth) plinth.position.y = captureBasePos(plinth).y + plinthDrop;
      miniAtlasMount.position.y = 0.94 + plinthDrop;
      miniAtlasMount.visible = morph.atlasLift > 0.05;

      // Floor-well iris glow illuminates strictly during Atlas emergence, staying dark in study, river, and singularity
      const irisGlow = (realm === 'atlas' || morph.atlasLift > 0.02)
        ? smoothstep(0.02, 0.42, morph.atlasLift) * (1.0 - smoothstep(0.74, 1.0, morph.atlasLift))
        : 0.0;
      wellIrisMat.uniforms.uIris.value = irisGlow;
      wellIrisMesh.visible = irisGlow > 0.008;

      // Staged illumination: golden filaments & city beacon spires ignite as Atlas locks into place (0.62 -> 1.0)
      const arcReveal = smoothstep(0.58, 0.98, morph.atlasLift);
      atlasFilaments?.setReveal?.(arcReveal);
      if (atlasCityBeacons?.length) {
        const scBoost = 0.55 + 0.45 * arcReveal;
        for (let ci = 0; ci < atlasCityBeacons.length; ci++) {
          const core = atlasCityBeacons[ci];
          if (core) core.scale.setY(scBoost);
        }
      }

      const skyL = namedObjects.get('Skylight_Left_Shutter');
      const skyR = namedObjects.get('Skylight_Right_Shutter');
      if (skyL) skyL.position.x = captureBasePos(skyL).x - 2.25 * morph.singularityDeploy;
      if (skyR) skyR.position.x = captureBasePos(skyR).x + 2.25 * morph.singularityDeploy;

      const armAsm = namedObjects.get('Armillary_Assembly');
      const armDeployY = THREE.MathUtils.lerp(5.25, 2.18, morph.singularityDeploy);
      if (armAsm) {
        armAsm.position.y = armDeployY;
        armAsm.visible = morph.singularityDeploy > 0.02;
      }
      if (prevSingDeploy < 0.45 && morph.singularityDeploy >= 0.45) {
        triggerSingularityPulse();
      }
      prevSingDeploy = morph.singularityDeploy;
      singularityMount.position.y = armDeployY;
      singularityMount.visible = morph.singularityDeploy > 0.04;
      singularityMount.scale.setScalar(Math.max(0.001, smoothstep(0.04, 0.90, morph.singularityDeploy)));

      const winL = namedObjects.get('Window_Left_Casement');
      const winR = namedObjects.get('Window_Right_Casement');
      if (winL) winL.position.x = captureBasePos(winL).x - 2.48 * morph.windowOpen;
      if (winR) winR.position.x = captureBasePos(winR).x + 2.48 * morph.windowOpen;
    }

    const atlasHit = hitMeshById.get('atlas');
    if (atlasHit) atlasHit.visible = morph.atlasLift > 0.5;
    for (const id of ['photo', 'moyan', 'lab']) {
      const hb = hitMeshById.get(id);
      if (hb) {
        const dir = id === 'lab' ? 1 : -1;
        hb.position.x = hb.userData.__baseX + dir * 1.72 * morph.deskSplit;
      }
    }

    const isSingularity = realm === 'singularity';
    if (singPulse > 0) singPulse = Math.max(0, singPulse - dt * 0.9);
    if (singularityMount.visible) {
      blackHoleAct.update(elapsed, dt, camera, prefersReducedMotion);
    }
    const targetSingLight = isSingularity ? (6.8 + singPulse * 3.5) : 0.0;
    singularitySpot.intensity += (targetSingLight - singularitySpot.intensity) * Math.min(1, dt * 5.0);

    // 1. Dynamic Gallery Spotlights & Soft Wing Material Dimming (keep warm sconces gently aglow so black hole visibly bends room light!)
    const targetWonderDim = isSingularity ? 0.16 : (realm === 'study' ? 1.0 : 0.46);
    wonderDimSmoothed += (targetWonderDim - wonderDimSmoothed) * Math.min(1, dt * 4.5);
    if (materialsByName) {
      const origMatColor = _origMatEmissive._colors || (_origMatEmissive._colors = new Map());
      const dimMatNames = [
        'RoomLampGlow', 'PhotoLightboxGlow', 'EmeraldShade',
        'PhotoThumbMat_0', 'PhotoThumbMat_1', 'PhotoThumbMat_2', 'RoomJadeGlow'
      ];
      for (const mName of dimMatNames) {
        const mat = materialsByName.get(mName);
        if (!mat) continue;
        if (typeof mat.emissiveIntensity === 'number') {
          if (!_origMatEmissive.has(mName)) _origMatEmissive.set(mName, mat.emissiveIntensity);
          const floorMult = (mName === 'RoomLampGlow' && isSingularity) ? 0.32 : wonderDimSmoothed;
          mat.emissiveIntensity = _origMatEmissive.get(mName) * floorMult;
        }
        if (mat.color) {
          if (!origMatColor.has(mName)) origMatColor.set(mName, mat.color.clone());
          const colorMult = isSingularity
            ? (mName === 'RoomLampGlow' ? 0.48 : 0.34)
            : THREE.MathUtils.lerp(0.62, 1.0, wonderDimSmoothed);
          mat.color.copy(origMatColor.get(mName)).multiplyScalar(colorMult);
        }
      }
      const bookMat = materialsByName.get('BookSpreadMat');
      if (bookMat && bookMat.color) {
        const paperLevel = THREE.MathUtils.lerp(0.18, 0.91, wonderDimSmoothed);
        bookMat.color.setRGB(paperLevel, paperLevel * 0.96, paperLevel * 0.90);
      }
    }

    for (const ex of ROOM_EXHIBITS) {
      const pt = exhibitLights[ex.id];
      if (!pt) continue;
      let targetInt = ex.id === 'moyan' ? 3.3 : 4.1;
      if (isSingularity) {
        targetInt = 0.08;
      } else if (focusedExhibitId) {
        if (focusedExhibitId === ex.id) {
          targetInt = ex.id === 'moyan' ? 3.7 : 5.6;
        } else {
          targetInt = 1.85;
        }
      } else if (hoveredExhibitId === ex.id) {
        targetInt = ex.id === 'moyan' ? 3.5 : 5.2;
      } else if (realm === 'atlas' && (ex.id === 'photo' || ex.id === 'moyan' || ex.id === 'lab')) {
        targetInt *= 0.48;
      }
      pt.intensity += (targetInt - pt.intensity) * Math.min(1, dt * 6.5);
    }

    const focusEx = isSingularity ? null : getExhibitById(focusedExhibitId);
    if (focusEx && focusEx.id !== 'river') {
      const keyTarget = focusEx.id === 'moyan' ? 1.85 : 3.4;
      focusKey.position.lerp(focusEx.spotPos, Math.min(1, dt * 8));
      focusKey.color.lerp(new THREE.Color(focusEx.spotColor), Math.min(1, dt * 8));
      focusKey.intensity += (keyTarget - focusKey.intensity) * Math.min(1, dt * 6);

      focusRim.position.set(focusEx.target.x - 1.1, focusEx.target.y + 1.35, focusEx.target.z - 1.25);
      focusRim.intensity += (2.2 - focusRim.intensity) * Math.min(1, dt * 6);
    } else {
      focusKey.intensity += (0 - focusKey.intensity) * Math.min(1, dt * 6);
      focusRim.intensity += (0 - focusRim.intensity) * Math.min(1, dt * 6);
    }

    // 2. Awakening Anim A — Photo Slide Tray glides forward
    const tray = namedObjects.get('Photo_Slide_Tray');
    if (tray) {
      if (!trayBaseCaptured) { trayBasePos.copy(tray.position); trayBaseCaptured = true; }
      const targetSlide = focusedExhibitId === 'photo' ? 1.0 : 0.0;
      slideTrayOpen += (targetSlide - slideTrayOpen) * Math.min(1, dt * (prefersReducedMotion ? 20 : 5.5));
      tray.position.set(
        trayBasePos.x + Math.sin(0.20) * 0.22 * slideTrayOpen,
        trayBasePos.y + 0.015 * slideTrayOpen,
        trayBasePos.z + Math.cos(0.20) * 0.22 * slideTrayOpen
      );
    }

    // 3. Awakening Anim B — Herbarium Glass Lid hinges open & active specimen slide levitates
    const lid = namedObjects.get('Herbarium_Glass_Lid');
    if (lid) {
      const targetAngle = focusedExhibitId === 'lab' ? -0.74 : 0.0;
      lidOpenAngle += (targetAngle - lidOpenAngle) * Math.min(1, dt * (prefersReducedMotion ? 20 : 5.2));
      lid.rotation.x = lidOpenAngle;
    }
    for (let i = 0; i < 4; i++) {
      const sl = namedObjects.get(`Herbarium_Slide_${i}`);
      if (!sl) continue;
      if (!slideBaseY.has(i)) slideBaseY.set(i, sl.position.y);
      const lift = (focusedExhibitId === 'lab' && i === selectedSampleIdx) ? 0.055 : 0.0;
      sl.position.y += (slideBaseY.get(i) + lift - sl.position.y) * Math.min(1, dt * 7);
    }

    // 4. Awakening Anim C — Physical Lift-and-Stamp Animation for ZhuSha Seal onto Book_Moyan left page
    const seal = namedObjects.get('ZhuSha_Seal_Block');
    if (seal) {
      if (!sealBaseCaptured) { sealBasePos.copy(seal.position); sealBaseCaptured = true; }
      if (sealAnimT >= 0) {
        sealAnimT += dt * 1.9;
        if (sealAnimT >= 1) {
          seal.position.copy(sealBasePos);
          sealAnimT = -1;
        } else {
          const p = sealAnimT;
          const arc = Math.sin(p * Math.PI);
          const press = Math.exp(-Math.pow((p - 0.52) * 10.0, 2.0));
          const horiz = Math.sin(Math.min(1, p * 1.05) * Math.PI);
          seal.position.set(
            sealBasePos.x - 1.24 * horiz,
            sealBasePos.y + 0.32 * arc - 0.22 * press,
            sealBasePos.z - 0.04 * horiz
          );
        }
      }
    }

    // 5. Floating Spawned Lotus Wish Lanterns along outside Jiangnan Canal (smooth entry, boat avoidance & mist exit)
    for (const ln of spawnedLanterns) {
      const stepDt = prefersReducedMotion ? dt * 0.25 : dt;
      ln.age += stepDt;
      if (!prefersReducedMotion) {
        resolveBoatObstacles(ln, dt, elapsed, stepDt);
        if (ln.z < -10.85) {
          ln.x = pickClearSpawnX();
          ln.z = -1.78;
          ln.vx = 0.0;
          ln.vz = -0.22;
          ln.age = 0.0;
        }
      }
      const enterT = smoothstep(0.0, 1.35, ln.age);
      const exitT = smoothstep(-10.8, -8.35, ln.z);
      ln.fade = enterT * exitT;
      const waterlineY = THREE.MathUtils.lerp(-0.205, -0.181, enterT) + Math.sin(elapsed * 2.15 + ln.phase) * 0.006;
      ln.mesh.position.set(ln.x, waterlineY, ln.z);
      ln.mesh.scale.setScalar(ln.baseScale * THREE.MathUtils.lerp(0.25, 1.0, enterT));
      ln.mesh.rotation.x = Math.sin(elapsed * 1.65 + ln.phase) * 0.035;
      ln.mesh.rotation.z = Math.cos(elapsed * 1.35 + ln.phase) * 0.032;
      ln.mesh.rotation.y = elapsed * 0.24 + ln.phase;
      const flicker = 0.5 + 0.5 * Math.sin(elapsed * 7.2 + ln.phase * 3.1);
      ln.mesh.userData.setLanternVisual?.(ln.fade, flicker);
    }
  }

  return {
    group,
    overviewHits,
    miniAtlasMount,
    miniRiverMount,
    singularityMount,
    applyRoomDualLightmaps,
    setMorphOverride,
    snapMorphToRealm,
    getMorphState: () => ({ ...morph }),
    spawnWishLantern,
    getSpawnedLanterns: () => spawnedLanterns,
    getRiverBoatObstacles: () => RIVER_BOAT_OBSTACLES,
    triggerSealStamp,
    triggerSingularityPulse,
    setSingularityDoppler,
    setBlackHoleBackground: (tex, depthTex, cam) => blackHoleAct.setSceneBackground(tex, depthTex, cam),
    blackHoleAct,
    registerBloomTarget,
    getBloomTargets,
    setWeather,
    update
  };
}
