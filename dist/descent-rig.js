import * as THREE from './vendor/three/three.module.js';

/**
 * Phase 3B Cinematic Descent Rig (Scheme A):
 * 1. High-Detail 6-Octave Domain-Warped Twilight Planet Horizon + Micro-Normal Relief + Cyclonic Clouds (`horizonGroup`).
 * 2. 3D Radial Interstellar Warp Streaks + Translucent Additive Star Corona + 20-Layer Blue-Hour Volumetric Cloud Tunnel.
 * (ZERO 100% opaque blindspots — seamless Dual-RT optical compositing lives in transition-compositor.js!)
 */
export function createDescentRig(dpr = 1) {
  let seed = 88417;
  const rand = () => {
    seed = (1664525 * seed + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  // =========================================================================
  // 1. ORBITAL HORIZON SCENE (Added to Main Scene -> receives Bloom & ACES)
  // =========================================================================
  const horizonGroup = new THREE.Group();
  horizonGroup.name = 'QZ_Orbital_Horizon';
  horizonGroup.visible = false;

  // 1A. Deep Orbital Starfield Arc above the Curved Planet
  const orbStarCount = 1900;
  const osPos = new Float32Array(orbStarCount * 3);
  const osCol = new Float32Array(orbStarCount * 3);
  const osSz = new Float32Array(orbStarCount);
  const osPh = new Float32Array(orbStarCount);
  const sColor = new THREE.Color();
  const starTones = [0xc8e0ff, 0xfff5e4, 0xffd7a4, 0xd8d0ff];
  for (let i = 0; i < orbStarCount; i++) {
    const phi = rand() * Math.PI * 2;
    const u = rand() * 1.4 - 0.35;
    const len = Math.sqrt(Math.max(0.05, 1.0 - Math.min(0.95, u * u)));
    const r = 165 + rand() * 115;
    osPos[i * 3] = r * len * Math.cos(phi);
    osPos[i * 3 + 1] = r * Math.max(-0.25, u) - 10.0;
    osPos[i * 3 + 2] = r * len * Math.sin(phi) - 24.0;
    sColor.setHex(starTones[i % starTones.length]);
    const bright = i % 15 === 0 ? 1.0 : 0.42 + rand() * 0.48;
    osCol[i * 3] = sColor.r * bright;
    osCol[i * 3 + 1] = sColor.g * bright;
    osCol[i * 3 + 2] = sColor.b * bright;
    osSz[i] = i % 15 === 0 ? 1.55 + rand() * 0.8 : 0.65 + rand() * 0.7;
    osPh[i] = rand() * Math.PI * 2;
  }
  const osGeo = new THREE.BufferGeometry();
  osGeo.setAttribute('position', new THREE.BufferAttribute(osPos, 3));
  osGeo.setAttribute('color', new THREE.BufferAttribute(osCol, 3));
  osGeo.setAttribute('aSize', new THREE.BufferAttribute(osSz, 1));
  osGeo.setAttribute('aPhase', new THREE.BufferAttribute(osPh, 1));
  const osMat = new THREE.ShaderMaterial({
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
        vTw = 0.78 + 0.22 * sin(uTime * 1.9 + aPhase * 3.7);
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = clamp(85.0 * aSize * uScale / max(24.0, -mv.z), 1.4, 4.4);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      varying vec3 vColor;
      varying float vTw;
      void main() {
        float d = length(gl_PointCoord - vec2(0.5));
        if (d > 0.5) discard;
        float core = exp(-d * d * 26.0);
        float halo = (1.0 - smoothstep(0.08, 0.5, d)) * 0.35;
        gl_FragColor = vec4(vColor, (core * 0.9 + halo) * vTw);
        #include <colorspace_fragment>
      }
    `
  });
  horizonGroup.add(new THREE.Points(osGeo, osMat));

  // 1B. Colossal Curved Planet Limb (R = 54 at (0, -58.5, -24))
  // Scheme A High-Detail: 6-octave FBM + 2-stage domain warping + micro-normal terrain relief + cloud shadows
  const HORIZON_POS = new THREE.Vector3(0, -58.5, -24);
  const HORIZON_R = 54.0;
  const sunDir = new THREE.Vector3(-0.62, 0.16, -0.77).normalize();

  const horizonSurfaceMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uSunDir: { value: sunDir }
    },
    vertexShader: `
      varying vec3 vNormalWorld;
      varying vec3 vPosLocal;
      varying vec3 vViewDir;
      void main() {
        vPosLocal = normalize(position);
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vNormalWorld = normalize(mat3(modelMatrix) * normal);
        vViewDir = normalize(cameraPosition - wp.xyz);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uSunDir;
      varying vec3 vNormalWorld;
      varying vec3 vPosLocal;
      varying vec3 vViewDir;

      float hash31(vec3 p) {
        p = fract(p * 0.1031);
        p += dot(p, p.yzx + 33.33);
        return fract((p.x + p.y) * p.z);
      }

      float n3(vec3 p) {
        vec3 i = floor(p);
        vec3 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(mix(hash31(i), hash31(i + vec3(1,0,0)), f.x),
              mix(hash31(i + vec3(0,1,0)), hash31(i + vec3(1,1,0)), f.x), f.y),
          mix(mix(hash31(i + vec3(0,0,1)), hash31(i + vec3(1,0,1)), f.x),
              mix(hash31(i + vec3(0,1,1)), hash31(i + vec3(1,1,1)), f.x), f.y),
          f.z
        );
      }

      float fbm6(vec3 p) {
        float v = 0.0;
        float a = 0.50;
        for (int i = 0; i < 6; i++) {
          v += a * n3(p);
          p = p * 2.09 + vec3(1.7, -2.3, 1.1);
          a *= 0.50;
        }
        return v;
      }

      float terrainHeight(vec3 p) {
        vec3 q = p * 28.0 + vec3(0.4, -0.5, 1.3);
        float w1 = fbm6(q * 0.68);
        float w2 = fbm6(q * 1.35 + vec3(w1 * 1.3, -w1 * 1.0, 0.7));
        float ridged = 1.0 - abs(n3(q * 4.2 + w2) * 2.0 - 1.0);
        return fbm6(q + vec3(w1 * 0.70, w2 * 0.60, -w1 * 0.45)) * 0.76 + ridged * 0.24;
      }

      float cloudField(vec3 p, float t) {
        vec3 drift = vec3(t * 0.012, t * 0.004, -t * 0.010);
        vec3 baseP = p * 34.0 + drift;
        vec3 warp1 = vec3(
          fbm6(baseP * 0.75 + vec3(1.2, 0.0, 0.5)),
          fbm6(baseP * 0.75 + vec3(0.0, 2.3, -1.1)),
          fbm6(baseP * 0.75 + vec3(-1.8, 0.7, 1.9))
        );
        vec3 swirl = vec3(-warp1.z, warp1.y * 0.4, warp1.x) * 1.85;
        return fbm6(baseP + swirl);
      }

      void main() {
        vec3 n = normalize(vNormalWorld);
        vec3 v = normalize(vViewDir);
        vec3 s = normalize(uSunDir);

        // Micro-normal tangent perturbation for crisp mountain ridges catching dusk light
        float hC = terrainHeight(vPosLocal);
        vec3 refUp = abs(n.y) < 0.92 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
        vec3 tU = normalize(cross(refUp, n));
        vec3 tV = normalize(cross(n, tU));
        float eps = 0.0018;
        float hU = terrainHeight(normalize(vPosLocal + tU * eps));
        float hV = terrainHeight(normalize(vPosLocal + tV * eps));
        float landMask = smoothstep(0.515, 0.545, hC);
        float slopeStr = landMask * 2.15;
        vec3 nRelief = normalize(n - (tU * ((hU - hC) / eps) + tV * ((hV - hC) / eps)) * 0.0075 * slopeStr);

        float ndlSmooth = dot(n, s);
        float ndlRelief = dot(nRelief, s);
        float day = smoothstep(-0.22, 0.36, ndlSmooth);
        float twilight = exp(-pow((ndlSmooth + 0.04) * 4.4, 2.0));

        // Oceans: deep sapphire-indigo twilight sea with turquoise coastal shelves
        vec3 oceanDeep = vec3(0.012, 0.036, 0.11);
        vec3 oceanMid = vec3(0.022, 0.075, 0.18);
        vec3 oceanShelf = vec3(0.042, 0.14, 0.25);
        float oceanDepth = smoothstep(0.32, 0.515, hC);
        vec3 oceanCol = mix(oceanDeep, oceanMid, smoothstep(0.0, 0.65, oceanDepth));
        oceanCol = mix(oceanCol, oceanShelf, smoothstep(0.75, 1.0, oceanDepth));

        // Continents: deep jade-indigo valleys -> muted ochre plateaus -> warm sunlit ridges
        float elev = smoothstep(0.515, 0.78, hC);
        vec3 valleyJade = vec3(0.055, 0.135, 0.145);
        vec3 plateauOchre = vec3(0.32, 0.22, 0.14);
        vec3 ridgePeak = vec3(0.58, 0.42, 0.26);
        vec3 landCol = mix(valleyJade, plateauOchre, smoothstep(0.08, 0.68, elev));
        landCol = mix(landCol, ridgePeak, smoothstep(0.70, 1.0, elev));

        vec3 surface = mix(oceanCol, landCol, landMask);

        // Specular sea glint
        float seaRipple = fbm6(vPosLocal * 95.0 + vec3(uTime * 0.02));
        vec3 nSea = normalize(n + (tU * (seaRipple - 0.5) + tV * (seaRipple - 0.5)) * 0.055);
        vec3 hVec = normalize(s + v);
        float glint = pow(max(0.0, dot(nSea, hVec)), 64.0) * (1.0 - landMask) * smoothstep(-0.25, 0.45, ndlSmooth) * 0.44;

        // Swallowing shadow offset from upper cloud deck onto continents & seas
        float cDensity = cloudField(vPosLocal, uTime);
        float cShadowSample = cloudField(normalize(vPosLocal - s * 0.006), uTime);
        float cMask = smoothstep(0.51, 0.77, cDensity) * 0.68;
        float cShadow = smoothstep(0.52, 0.78, cShadowSample) * 0.48 * day;

        vec3 nightCol = surface * vec3(0.04, 0.06, 0.15);
        float reliefLit = clamp(0.16 + 0.84 * smoothstep(-0.16, 0.52, ndlRelief), 0.0, 1.0);
        vec3 dayCol = surface * mix(1.0, reliefLit, landMask) * (0.20 + 0.78 * day) * (1.0 - cShadow) + vec3(1.0, 0.80, 0.52) * glint;
        vec3 col = mix(nightCol, dayCol, day);

        // Crisp twilight rose-apricot clouds over deep indigo night bellies
        float cloudEdgeLit = smoothstep(0.44, 0.76, cDensity - cShadowSample * 0.16);
        vec3 cloudNight = vec3(0.09, 0.11, 0.24);
        vec3 cloudTwilight = mix(vec3(0.46, 0.24, 0.36), vec3(0.96, 0.70, 0.50), cloudEdgeLit * 0.75 + day * 0.35);
        vec3 cloudTint = mix(cloudNight, cloudTwilight, clamp(day * 0.70 + twilight * 0.85, 0.0, 1.0));
        col = mix(col, cloudTint, cMask);

        // Sunset terminator glow + sparing warm hearth-light clusters in coastal valleys on dark side
        col += vec3(0.92, 0.46, 0.30) * twilight * 0.28;
        float cityMask = smoothstep(0.515, 0.58, hC) * (1.0 - smoothstep(0.58, 0.65, hC));
        float hearthNoise = n3(vPosLocal * 110.0) * n3(vPosLocal * 240.0);
        float ember = smoothstep(0.64, 0.80, hearthNoise) * cityMask * (1.0 - day) * (1.0 - cMask * 0.75) * 0.65;
        col += vec3(1.0, 0.76, 0.36) * ember;

        // Smooth Rayleigh-Mie horizon limb scatter (deep twilight cobalt -> sunset rose-gold)
        float ndv = max(0.0, dot(n, v));
        float fresnel = pow(clamp(1.0 - ndv, 0.0, 1.0), 3.4);
        vec3 limbCol = mix(vec3(0.24, 0.52, 0.96), vec3(1.0, 0.60, 0.38), twilight * 0.82);
        col += limbCol * fresnel * (0.52 + twilight * 0.46);

        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
      }
    `
  });
  const horizonPlanet = new THREE.Mesh(new THREE.SphereGeometry(HORIZON_R, 96, 64), horizonSurfaceMat);
  horizonPlanet.position.copy(HORIZON_POS);
  horizonGroup.add(horizonPlanet);

  // Soft outer atmospheric limb halo tapering smoothly both inward and outward
  const outerHaloMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.BackSide,
    blending: THREE.AdditiveBlending,
    uniforms: { uSunDir: { value: sunDir } },
    vertexShader: `
      varying vec3 vNormalWorld;
      varying vec3 vViewDir;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vNormalWorld = normalize(mat3(modelMatrix) * normal);
        vViewDir = normalize(cameraPosition - wp.xyz);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uSunDir;
      varying vec3 vNormalWorld;
      varying vec3 vViewDir;
      void main() {
        vec3 n = normalize(vNormalWorld);
        vec3 v = normalize(vViewDir);
        float c = clamp(dot(-n, v), 0.0, 1.0);
        float rim = smoothstep(0.02, 0.30, c) * exp(-c * 2.2);
        float ndl = dot(n, normalize(uSunDir));
        float sunset = exp(-pow((ndl + 0.06) * 3.6, 2.0));
        vec3 atmo = mix(vec3(0.22, 0.48, 0.96), vec3(1.0, 0.58, 0.36), sunset * 0.78);
        gl_FragColor = vec4(atmo, rim * 0.56);
        #include <colorspace_fragment>
      }
    `
  });
  const outerHalo = new THREE.Mesh(new THREE.SphereGeometry(56.8, 80, 52), outerHaloMat);
  outerHalo.position.copy(HORIZON_POS);
  horizonGroup.add(outerHalo);

  // =========================================================================
  // 2. OVERLAY SCENE (Warp Streaks + Volumetric Clouds) & TRANSLUCENT STAR CORONA
  // =========================================================================
  const overlayScene = new THREE.Scene();
  const overlayCam = new THREE.PerspectiveCamera(44, 1.6, 0.1, 220);

  const coronaScene = new THREE.Scene();
  const coronaCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

  // 2A. 420 Radial 3D Interstellar Warp Streaks (LineSegments streaming -Z -> +Z)
  const streakCount = 420;
  const stPos = new Float32Array(streakCount * 6);
  const stCol = new Float32Array(streakCount * 6);
  const stData = new Float32Array(streakCount * 4);
  const warpColors = [0xdbeaff, 0xfff4dd, 0xa8ccff, 0xffd28c];
  function stColor(hex, lum, idx) {
    sColor.setHex(hex);
    for (let v = 0; v < 2; v++) {
      const fade = v === 0 ? 1.0 : 0.18;
      stCol[idx * 6 + v * 3] = sColor.r * lum * fade;
      stCol[idx * 6 + v * 3 + 1] = sColor.g * lum * fade;
      stCol[idx * 6 + v * 3 + 2] = sColor.b * lum * fade;
    }
  }
  for (let i = 0; i < streakCount; i++) {
    const ang = rand() * Math.PI * 2;
    const rad = 1.4 + Math.pow(rand(), 0.72) * 14.2;
    const sx = Math.cos(ang) * rad;
    const sy = Math.sin(ang) * rad * 0.78;
    const sz = -rand() * 140;
    const sLen = 2.6 + rand() * 5.8;
    const sSeed = rand();
    stColor(warpColors[i % warpColors.length], 0.55 + rand() * 0.45, i);
    for (let v = 0; v < 2; v++) {
      stPos[i * 6 + v * 3] = sx;
      stPos[i * 6 + v * 3 + 1] = sy;
      stPos[i * 6 + v * 3 + 2] = sz;
      stData[i * 4 + v * 2] = sSeed;
      stData[i * 4 + v * 2 + 1] = v === 0 ? 0.0 : sLen;
    }
  }
  const stPhase = new Float32Array(streakCount * 2);
  const stTail = new Float32Array(streakCount * 2);
  const stSpd = new Float32Array(streakCount * 2);
  for (let i = 0; i < streakCount; i++) {
    const ph = stData[i * 4];
    const tl = stData[i * 4 + 3];
    const sp = 0.72 + ((i * 37) % 100) / 140;
    stPhase[i * 2] = stPhase[i * 2 + 1] = ph;
    stTail[i * 2] = 0.0;
    stTail[i * 2 + 1] = tl;
    stSpd[i * 2] = stSpd[i * 2 + 1] = sp;
  }
  const warpGeo = new THREE.BufferGeometry();
  warpGeo.setAttribute('position', new THREE.BufferAttribute(stPos, 3));
  warpGeo.setAttribute('color', new THREE.BufferAttribute(stCol, 3));
  warpGeo.setAttribute('aPhase', new THREE.BufferAttribute(stPhase, 1));
  warpGeo.setAttribute('aTail', new THREE.BufferAttribute(stTail, 1));
  warpGeo.setAttribute('aSpeed', new THREE.BufferAttribute(stSpd, 1));

  const warpMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexColors: true,
    toneMapped: true,
    uniforms: { uFlow: { value: 0 }, uStretch: { value: 0 }, uOpacity: { value: 0 } },
    vertexShader: `
      attribute float aPhase;
      attribute float aTail;
      attribute float aSpeed;
      varying vec3 vColor;
      varying float vAlpha;
      uniform float uFlow;
      uniform float uStretch;
      void main() {
        vColor = color;
        vec3 p = position;
        float span = 146.0;
        float zHead = mod(uFlow * span * aSpeed + aPhase * span, span) - 140.0;
        float tailShift = -aTail * (0.25 + uStretch * 3.4);
        p.z = zHead + tailShift;
        float edge = smoothstep(-140.0, -95.0, zHead) * smoothstep(6.0, -6.0, zHead);
        vAlpha = edge * (aTail < 0.01 ? 1.0 : 0.14);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: `
      varying vec3 vColor;
      varying float vAlpha;
      uniform float uOpacity;
      void main() {
        gl_FragColor = vec4(vColor, vAlpha * uOpacity);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  });
  const warpLines = new THREE.LineSegments(warpGeo, warpMat);
  warpLines.frustumCulled = false;
  warpLines.visible = false;
  overlayScene.add(warpLines);

  // 2B. Subtle Translucent Champagne Star Corona (Additive, max alpha <= 0.42, NEVER blocks frame!)
  const starCoronaMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    depthTest: false,
    blending: THREE.AdditiveBlending,
    toneMapped: true,
    uniforms: {
      uGlow: { value: 0 },
      uAspect: { value: 1.6 },
      uCenter: { value: new THREE.Vector2(0.5, 0.5) }
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = vec4(position.xy, 0.0, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uGlow;
      uniform float uAspect;
      uniform vec2 uCenter;
      varying vec2 vUv;
      void main() {
        float g = clamp(uGlow, 0.0, 1.0);
        if (g <= 0.002) discard;

        vec2 p = (vUv - uCenter) * vec2(uAspect, 1.0);
        float d = length(p);
        float core = exp(-d * d * mix(16.0, 4.8, g));
        float halo = exp(-d * d * 2.2) * 0.55;
        float rays = (exp(-abs(p.x) * 32.0) * exp(-abs(p.y) * 5.0)
                    + exp(-abs(p.y) * 32.0) * exp(-abs(p.x) * 5.0)) * 0.22;
        float alpha = clamp((core * 0.65 + halo * 0.35 + rays) * g * 0.20, 0.0, 0.20);
        if (alpha <= 0.002) discard;

        vec3 col = mix(vec3(0.82, 0.74, 0.98), vec3(1.08, 0.94, 0.70), clamp(core + halo, 0.0, 1.0));
        gl_FragColor = vec4(col, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  });
  const starCoronaQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), starCoronaMat);
  starCoronaQuad.visible = false;
  coronaScene.add(starCoronaQuad);

  // 2C. 20-Layer 3D Volumetric Backlit Blue-Hour Cloud Tunnel (True Perspective Parallax!)
  const cloudGroup = new THREE.Group();
  cloudGroup.visible = false;
  overlayScene.add(cloudGroup);

  const cloudVert = `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `;
  const cloudFrag = `
    uniform float uTime;
    uniform float uSeed;
    uniform float uLayerT;
    uniform float uOpacity;
    uniform float uHole;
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
    float fbm(vec2 p) {
      float v = 0.0;
      float a = 0.50;
      for (int i = 0; i < 4; i++) {
        v += a * n2(p);
        p = p * 2.12 + vec2(1.7, -1.3);
        a *= 0.50;
      }
      return v;
    }

    void main() {
      if (uOpacity <= 0.002) discard;
      vec2 centered = vUv - 0.5;
      vec2 uv = centered * (4.8 + uLayerT * 1.4) + vec2(uSeed * 3.1 + uTime * 0.035, uSeed * 1.7);
      float f = fbm(uv) * 0.72 + fbm(uv * 2.4 - vec2(uTime * 0.04, 0.0)) * 0.28;

      float boxClamp = smoothstep(0.49, 0.34, max(abs(centered.x), abs(centered.y)));
      float radial = length(centered * vec2(1.05, 1.0)) + (0.48 - f) * 0.38;
      float outerMask = smoothstep(0.46, 0.14, radial) * boxClamp;
      if (outerMask <= 0.002) discard;

      float sunBias = clamp(0.55 - centered.x * 0.70 + centered.y * 0.70, 0.0, 1.0);
      float rim = fbm(uv + vec2(-0.14, 0.12));
      float litEdge = clamp((f - rim) * 8.2 + 0.36 + sunBias * 0.45, 0.0, 1.0);

      // Part center opening cleanly once descending into the meadow
      float holeMask = uHole <= 0.001
        ? 1.0
        : smoothstep(uHole - 0.10, uHole + 0.12, radial);

      float density = smoothstep(0.32, 0.56, f) * outerMask * holeMask;
      if (density <= 0.005) discard;

      // Harmonized Blue-Hour Twilight Palette:
      // Deep indigo-violet bellies -> dusky plum-rose midtones -> warm apricot-gold rim highlights
      vec3 shadUpper = vec3(0.06, 0.09, 0.25);
      vec3 shadMid   = vec3(0.20, 0.12, 0.30);
      vec3 shadLow   = vec3(0.36, 0.19, 0.28);
      vec3 shadowCol = mix(shadUpper, shadMid, smoothstep(0.0, 0.45, uLayerT));
      shadowCol = mix(shadowCol, shadLow, smoothstep(0.45, 0.90, uLayerT));

      vec3 rimUpper = vec3(0.76, 0.84, 0.98);
      vec3 rimMid   = vec3(0.94, 0.62, 0.46);
      vec3 rimLow   = vec3(1.00, 0.80, 0.52);
      vec3 highlightCol = mix(rimUpper, rimMid, smoothstep(0.0, 0.38, uLayerT));
      highlightCol = mix(highlightCol, rimLow, smoothstep(0.40, 0.86, uLayerT));

      vec3 col = mix(shadowCol, highlightCol, smoothstep(0.16, 0.74, litEdge));
      gl_FragColor = vec4(col, clamp(density * uOpacity, 0.0, 0.52));
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }
  `;

  const cloudGeo = new THREE.PlaneGeometry(16, 12);
  const cloudLayers = [];
  for (let i = 0; i < 20; i++) {
    const t = i / 19;
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      depthTest: false,
      toneMapped: true,
      uniforms: {
        uTime: { value: 0 },
        uSeed: { value: 1.37 + i * 2.41 },
        uLayerT: { value: t },
        uOpacity: { value: 0 },
        uHole: { value: 0 }
      },
      vertexShader: cloudVert,
      fragmentShader: cloudFrag
    });
    const mesh = new THREE.Mesh(cloudGeo, mat);
    const angle = i * 2.39996;
    const isCoreCover = i >= 6 && i <= 12;
    const bankR = isCoreCover ? (0.4 + (i % 3) * 0.75) : (2.8 + (i % 4) * 1.15);
    const ox = Math.cos(angle) * bankR;
    const oy = Math.sin(angle) * (bankR * 0.65);
    mesh.rotation.z = ((i % 2 === 0 ? 1 : -1) * 0.20) + (rand() - 0.5) * 0.26;
    cloudGroup.add(mesh);
    cloudLayers.push({ mesh, mat, t, ox, oy });
  }

  function setAspect(aspect) {
    const a = Math.max(0.25, aspect);
    overlayCam.aspect = a;
    overlayCam.updateProjectionMatrix();
    starCoronaMat.uniforms.uAspect.value = a;
  }

  function smoothstep(e0, e1, x) {
    const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
    return t * t * (3 - 2 * t);
  }

  function update(diveP, elapsed, mainCam, isRise = false, starCenter = null) {
    osMat.uniforms.uTime.value = elapsed;
    horizonSurfaceMat.uniforms.uTime.value = elapsed;

    if (mainCam && Math.abs(overlayCam.fov - mainCam.fov) > 0.01) {
      overlayCam.fov = mainCam.fov;
      overlayCam.aspect = mainCam.aspect;
      overlayCam.updateProjectionMatrix();
      starCoronaMat.uniforms.uAspect.value = mainCam.aspect;
    }

    // Interstellar Warp Streaks accelerate into star-bridge around p ~ 0.32
    const warpRamp = Math.pow(smoothstep(0.02, 0.26, diveP), 1.35);
    const warpOut = 1.0 - smoothstep(0.32, 0.42, diveP);
    const warpEnv = warpRamp * warpOut;
    warpLines.visible = warpEnv > 0.005;
    if (warpLines.visible) {
      const flowDir = isRise ? 1.0 - diveP : diveP;
      warpMat.uniforms.uFlow.value = flowDir * 1.75 + elapsed * 0.08;
      warpMat.uniforms.uStretch.value = warpEnv;
      warpMat.uniforms.uOpacity.value = warpEnv * 0.90;
    }

    // Delicate translucent champagne star corona peaking briefly around p = 0.32 (NEVER opaque!)
    let coronaGlow = 0;
    if (diveP > 0.19 && diveP < 0.44) {
      coronaGlow = Math.sin(clamp01((diveP - 0.19) / 0.25) * Math.PI);
    }
    starCoronaQuad.visible = coronaGlow > 0.005;
    if (starCoronaQuad.visible) {
      starCoronaMat.uniforms.uGlow.value = coronaGlow;
      if (starCenter) {
        starCoronaMat.uniforms.uCenter.value.set(starCenter.x, starCenter.y);
      } else {
        starCoronaMat.uniforms.uCenter.value.set(0.5, 0.5);
      }
    }

    // 20-Layer 3D Volumetric Cloud Tunnel (active p in [0.54, 0.93], parting early across [0.64, 0.90])
    const cloudMaster = smoothstep(0.54, 0.63, diveP) * (1.0 - smoothstep(0.82, 0.93, diveP));
    cloudGroup.visible = cloudMaster > 0.005;
    if (cloudGroup.visible) {
      const norm = Math.max(0, Math.min(1, (diveP - 0.54) / 0.39));
      const hole = smoothstep(0.60, 0.88, diveP) * 0.64;
      const centerBoost = Math.exp(-Math.pow((diveP - 0.69) / 0.06, 2.0));
      for (const layer of cloudLayers) {
        const z = -4.0 - layer.t * 32.0 + norm * 32.0;
        const depthFade = smoothstep(1.2, -3.2, z) * smoothstep(-38.0, -22.0, z);
        const layerOp = Math.min(0.46, cloudMaster * depthFade * (0.36 + centerBoost * 0.14));
        layer.mesh.visible = layerOp > 0.006;
        if (!layer.mesh.visible) continue;
        const lateralPart = smoothstep(0.64, 0.91, diveP) * (0.48 + layer.t * 0.54);
        layer.mesh.position.set(layer.ox * (1.0 + lateralPart), layer.oy * (1.0 + lateralPart * 0.55), z);
        layer.mat.uniforms.uTime.value = elapsed;
        layer.mat.uniforms.uOpacity.value = layerOp;
        layer.mat.uniforms.uHole.value = hole * (0.45 + 0.55 * layer.t);
      }
    }
  }

  function clamp01(v) {
    return Math.max(0, Math.min(1, v));
  }

  function renderOverlay(renderer) {
    const hasPersp = warpLines.visible || cloudGroup.visible;
    const hasCorona = starCoronaQuad.visible;
    if (!hasPersp && !hasCorona) return;
    const prevAuto = renderer.autoClear;
    renderer.autoClear = false;
    if (hasPersp) {
      renderer.clearDepth();
      renderer.render(overlayScene, overlayCam);
    }
    if (hasCorona) {
      renderer.clearDepth();
      renderer.render(coronaScene, coronaCam);
    }
    renderer.autoClear = prevAuto;
  }

  return {
    horizonGroup,
    setAspect,
    update,
    renderOverlay
  };
}
