import * as THREE from './vendor/three/three.module.js';

/**
 * v4.3 Cinematic Volumetric Schwarzschild Black Hole (Interstellar Gargantua)
 * - 112-step Cartesian Velocity-Verlet null geodesic integration
 * - Volumetric flared accretion slab with high-frequency polar-sheared plasma filaments
 *   and dark turbulent dust absorption lanes (zero cotton-candy blobs, zero t=180s moire)
 * - Relativistic Doppler beaming, dual razor photon sphere, spacetime lensing arcs,
 *   plus soft molten-gold corona glow and shadow-guarded 3D geodesic stardust
 */
export function buildBlackHoleAct(dpr = 1) {
  const group = new THREE.Group();
  group.name = 'QZ_Phase3_Schwarzschild_BlackHole';

  const R_WORLD = 1.72;
  const R_ENV = 19.0;
  const TILT_X = 0.25;
  const TILT_Z = -0.11;
  const diskEuler = new THREE.Euler(TILT_X, 0.0, TILT_Z, 'XYZ');
  const diskQuat = new THREE.Quaternion().setFromEuler(diskEuler);

  const uniforms = {
    uTime: { value: 0.0 },
    uLocalCamPos: { value: new THREE.Vector3(0.0, 0.34, 4.1) },
    uDoppler: { value: 0.0 },
    uPulse: { value: 0.0 },
    uPulseR: { value: 16.0 },
    uSceneBg: { value: null },
    uHasBg: { value: 0.0 },
    uViewProj: { value: new THREE.Matrix4() },
    uCamWorldPos: { value: new THREE.Vector3(0.0, 2.5, 4.65) }
  };

  const volumeGeo = new THREE.SphereGeometry(R_WORLD, 72, 54);
  const volumeMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    depthTest: true,
    side: THREE.BackSide,
    blending: THREE.NormalBlending,
    uniforms,
    vertexShader: `
      varying vec3 vLocalPos;
      void main() {
        vLocalPos = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      precision highp float;

      uniform float uTime;
      uniform vec3 uLocalCamPos;
      uniform float uDoppler;
      uniform float uPulse;
      uniform float uPulseR;
      uniform sampler2D uSceneBg;
      uniform float uHasBg;
      uniform mat4 uViewProj;
      uniform vec3 uCamWorldPos;

      varying vec3 vLocalPos;

      const float R_WORLD = 1.72;
      const float R_ENV = 19.0;
      const float WORLD_TO_RS = R_ENV / R_WORLD;

      float hash21(vec2 p) {
        p = fract(p * vec2(127.1, 311.7));
        p += dot(p, p + 34.43);
        return fract(p.x * p.y);
      }

      float hash31(vec3 p) {
        p = fract(p * vec3(443.897, 441.423, 437.195));
        p += dot(p, p.yzx + 19.19);
        return fract((p.x + p.y) * p.z);
      }

      float noise2(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x),
          mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x),
          f.y
        );
      }

      float fbm3(vec2 p) {
        float sum = 0.0;
        float amp = 0.54;
        mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
        for (int i = 0; i < 4; i++) {
          sum += amp * noise2(p);
          p = rot * p * 2.08 + vec2(3.7, 1.9);
          amp *= 0.48;
        }
        return sum;
      }

      vec2 rotVec(vec2 v, float a) {
        float c = cos(a), s = sin(a);
        return vec2(v.x * c - v.y * s, v.x * s + v.y * c);
      }

      // Exact inverse tilt (-TILT_Z -> -TILT_X) so accretion slab sits in y == 0
      vec3 toDiskFrame(vec3 v) {
        float cz = cos(0.11), sz = sin(0.11);
        vec3 v1 = vec3(v.x * cz - v.y * sz, v.x * sz + v.y * cz, v.z);
        float cx = cos(-0.25), sx = sin(-0.25);
        return vec3(v1.x, v1.y * cx - v1.z * sx, v1.y * sx + v1.z * cx);
      }

      // Exact forward transform from disk frame back to world space (+TILT_X -> +TILT_Z)
      vec3 fromDiskFrame(vec3 v) {
        float cx = cos(0.25), sx = sin(0.25);
        vec3 v1 = vec3(v.x, v.y * cx - v.z * sx, v.y * sx + v.z * cx);
        float cz = cos(-0.11), sz = sin(-0.11);
        return vec3(v1.x * cz - v1.y * sz, v1.x * sz + v1.y * cz, v1.z);
      }

      // Seam-free high-frequency polar-sheared MHD filaments + dark dust lanes (zero cotton-candy, zero t=180s moire)
      void sampleDiskPlasma(
        vec3 pos,
        vec3 rayDir,
        float heightFrac,
        out vec3 outColor,
        out float outDensity,
        out float outDust
      ) {
        float rHit = length(pos.xz);
        float logR = log(max(1.0, rHit));
        vec2 angVec = pos.xz / max(0.001, rHit);

        // Two constant-rate spiral shear frames: d(angle)/dr is time-invariant!
        vec2 uA = rotVec(angVec, uTime * 0.22 + logR * 3.45);
        vec2 uB = rotVec(angVec, uTime * 0.38 + logR * 5.20);
        vec2 uC = rotVec(angVec, -uTime * 0.14 + logR * 2.15);

        // Long sweeping azimuth strands sliced into razor-sharp radial filaments without hard outer ring cutoff
        float f1 = fbm3(vec2(uA.x * 2.4 + logR * 9.5, uA.y * 2.4 + logR * 3.2));
        float f2 = fbm3(vec2(uB.x * 4.2 + logR * 17.5, uB.y * 4.2 - logR * 5.0));
        float fineArc = 0.5 + 0.5 * sin(logR * 22.0 + uB.x * 4.6 + uB.y * 4.4 + f1 * 4.2);
        float strandRaw = mix(0.58 * f1 + 0.42 * f2, 0.44 * f1 + 0.32 * f2 + 0.28 * fineArc, 0.40 + 0.60 * f1);
        float shearStrand = pow(clamp(strandRaw, 0.0, 1.0), 1.48);

        // Smooth monotonic outward falloff (brightest near ISCO & photon collar, tapering softly into warm crimson-amber outer gas)
        float innerHeat = exp(-max(0.0, rHit - 2.15) * 0.36);
        float radEnv = smoothstep(2.15, 2.75, rHit) * pow(smoothstep(16.2, 4.2, rHit), 1.65);
        float vertEnv = exp(-heightFrac * heightFrac * 3.6);
        float iscoCollar = exp(-pow((rHit - 2.45) / 0.34, 2.0));

        // Turbulent dark absorbing dust streaks breaking bright gold into cinematic filaments
        float dustNoise = fbm3(vec2(uC.x * 2.6 + logR * 13.0, uC.y * 2.6 + 4.1));
        outDust = smoothstep(0.50, 0.78, dustNoise) * smoothstep(3.2, 7.5, rHit) * smoothstep(15.8, 10.5, rHit) * vertEnv;

        float filamentIntensity = smoothstep(0.16, 0.88, shearStrand * (0.68 + 0.52 * innerHeat)) + iscoCollar * 0.42;

        // Relativistic Doppler beaming g
        vec3 velDir = normalize(vec3(-pos.z, 0.0, pos.x) + vec3(1e-5, 0.0, 0.0));
        float beta = clamp(sqrt(0.58 / max(0.82, rHit - 1.0)), 0.0, 0.64);
        float cosA = dot(velDir, -rayDir);
        float g = sqrt(max(0.08, 1.0 - beta * beta)) / max(0.22, 1.0 - beta * cosA);

        // High-contrast Gargantua blackbody spectrum
        float heat = clamp(filamentIntensity * 0.54 + innerHeat * 0.66 + iscoCollar * 0.25, 0.0, 1.0);
        vec3 scorchEmber = vec3(0.30, 0.028, 0.004);
        vec3 fieryOrange = vec3(1.55, 0.38, 0.032);
        vec3 moltenGold = vec3(2.85, 1.42, 0.30);
        vec3 whiteHot = vec3(4.50, 3.55, 2.35);

        vec3 warmGrad = mix(scorchEmber, fieryOrange, smoothstep(0.04, 0.38, heat));
        warmGrad = mix(warmGrad, moltenGold, smoothstep(0.36, 0.72, heat));
        warmGrad = mix(warmGrad, whiteHot, smoothstep(0.70, 0.98, heat));
        vec3 warmCol = warmGrad * pow(clamp(g, 0.40, 1.82), 1.95);

        // Physical Doppler toggle (Blue-white approaching vs deep crimson receding)
        vec3 dopplerBlue = vec3(1.30, 2.05, 3.10);
        vec3 dopplerRed = vec3(0.92, 0.11, 0.022);
        vec3 shiftTint = mix(dopplerRed, dopplerBlue, smoothstep(0.72, 1.32, g));
        vec3 dopplerCol = mix(shiftTint, vec3(2.85, 2.95, 3.40), innerHeat * smoothstep(0.92, 1.45, g) * 0.75)
          * pow(clamp(g, 0.36, 1.85), 2.30);

        vec3 plasmaCol = mix(warmCol, dopplerCol, clamp(uDoppler, 0.0, 1.0));
        plasmaCol *= (0.36 + 1.35 * filamentIntensity);

        // Stardust infall shockwave flare
        float flareDist = abs(rHit - uPulseR);
        float flare = exp(-flareDist * flareDist * 0.48) * uPulse * (0.55 + 0.85 * f2);
        vec3 flareCol = mix(vec3(3.2, 2.1, 0.9), vec3(1.4, 2.3, 3.1), uDoppler * 0.65);
        plasmaCol += flareCol * flare * 1.95;

        outColor = plasmaCol;
        outDensity = clamp(radEnv * vertEnv * (0.20 + 0.88 * filamentIntensity + flare * 0.42), 0.0, 1.0);
      }

      vec3 sampleLensedStarfield(vec3 dir, float lensWeight, float deflectMag) {
        vec3 n = normalize(dir + vec3(1e-5));
        float band = exp(-pow(abs(n.y * 1.65 + n.x * 0.42), 1.65));
        float neb = fbm3(vec2(n.x * 3.4 + n.z * 2.1, n.y * 3.8));
        vec3 bg = mix(vec3(0.008, 0.011, 0.026), vec3(0.18, 0.095, 0.14), band * (0.40 + 0.60 * neb));
        bg += vec3(0.32, 0.15, 0.045) * exp(-pow((n.y + 0.06) * 4.5, 2.0)) * neb * lensWeight;

        // Tangentially sheared star streaks around Einstein ring
        float shear = 1.0 + clamp(deflectMag * 1.65, 0.0, 3.5);
        vec3 stCoord = vec3(n.x * 46.0, n.y * 46.0 / shear, n.z * 46.0);
        vec3 cell = floor(stCoord);
        vec3 f = fract(stCoord) - 0.5;
        float h = hash31(cell);
        if (h > 0.922) {
          float pin = exp(-dot(f, f) * 26.0);
          vec3 stCol = mix(vec3(0.84, 0.92, 1.0), vec3(1.0, 0.82, 0.48), fract(h * 19.7));
          bg += stCol * pin * (1.25 + 0.65 * sin(uTime * 1.7 + h * 90.0));
        }
        return bg;
      }

      void main() {
        vec3 ro = toDiskFrame(uLocalCamPos * WORLD_TO_RS);
        vec3 backRs = toDiskFrame(vLocalPos * WORLD_TO_RS);
        vec3 rd = normalize(backRs - ro);
        vec3 rdOrig = rd;

        float impactB = length(cross(ro, rd));
        float edgeFade = smoothstep(R_ENV * 0.990, R_ENV * 0.85, impactB);
        if (edgeFade <= 0.002) discard;

        float rCam = length(ro);
        vec3 p = ro;
        if (rCam > R_ENV) {
          float b = dot(ro, rd);
          float c = dot(ro, ro) - R_ENV * R_ENV;
          float disc = b * b - c;
          if (disc <= 0.0) discard;
          float tNear = max(0.0, -b - sqrt(disc));
          p = ro + rd * (tNear + 0.002);
        }

        vec3 v = rd;
        vec3 hVec = cross(p, v);
        float h2 = dot(hVec, hVec);

        vec3 accumCol = vec3(0.0);
        float transmittance = 1.0;
        float absorbed = 0.0;
        float minR = length(p);
        float photonAccum = 0.0;

        for (int stepIdx = 0; stepIdx < 120; stepIdx++) {
          float r2 = max(1e-4, dot(p, p));
          float r = sqrt(r2);
          minR = min(minR, r);

          float ds = clamp(0.036 * r, 0.016, 0.32);

          float invR = inversesqrt(r2);
          float invR5 = invR * invR * invR * invR * invR;
          vec3 acc0 = -1.5 * h2 * invR5 * p;

          vec3 pNext = p + v * ds + 0.5 * acc0 * ds * ds;
          float r2Next = max(1e-4, dot(pNext, pNext));
          float rNext = sqrt(r2Next);
          float invRNext = inversesqrt(r2Next);
          float invR5Next = invRNext * invRNext * invRNext * invRNext * invRNext;
          vec3 acc1 = -1.5 * h2 * invR5Next * pNext;
          vec3 vNext = normalize(v + 0.5 * (acc0 + acc1) * ds);

          vec3 seg = pNext - p;
          float tSeg = clamp(-dot(p, seg) / max(1e-6, dot(seg, seg)), 0.0, 1.0);
          float segMinR = length(p + seg * tSeg);
          minR = min(minR, segMinR);

          // Photon sphere limb glow outside capture critical impact parameter
          float pShell = exp(-pow((r - 1.515) / 0.072, 2.0)) * smoothstep(2.48, 2.66, impactB);
          photonAccum += pShell * ds * 0.18 * transmittance;

          // Event Horizon Capture
          if (rNext < 1.03) {
            absorbed = 1.0;
            break;
          }

          // Volumetric Flared Accretion Slab with smooth Gaussian boundary + exact midplane crossing
          vec3 pMid = (p + pNext) * 0.5;
          float rMid = length(pMid.xz);
          float diskH = 0.068 + 0.038 * max(0.0, rMid - 2.15);
          bool crossed = (p.y * pNext.y <= 0.0);

          if ((abs(pMid.y) < diskH * 1.45 || crossed) && rMid > 2.12 && rMid < 16.5) {
            vec3 sampleP = pMid;
            if (crossed) {
              float denom = max(1e-5, abs(p.y) + abs(pNext.y));
              sampleP = mix(p, pNext, abs(p.y) / denom);
            }
            float hFrac = crossed ? 0.0 : clamp(abs(sampleP.y) / max(0.04, diskH), 0.0, 1.45);
            float slabFade = crossed ? 1.0 : smoothstep(1.45, 0.15, hFrac);

            vec3 pCol;
            float pDens, pDust;
            sampleDiskPlasma(sampleP, vNext, hFrac, pCol, pDens, pDust);

            float stepWeight = (crossed
              ? 0.68
              : clamp(ds / max(0.20, diskH * 2.0), 0.08, 0.30)) * slabFade;
            float emitAlpha = clamp(pDens * stepWeight, 0.0, 0.88);
            float dustAbsorb = clamp(pDust * stepWeight * 0.62, 0.0, 0.52);

            accumCol += transmittance * pCol * emitAlpha * (1.0 - dustAbsorb * 0.68);
            transmittance *= (1.0 - clamp(emitAlpha * 0.68 + dustAbsorb, 0.0, 0.90));
            if (transmittance < 0.014) break;
          }

          p = pNext;
          v = vNext;
          if (rNext > R_ENV + 0.30 && stepIdx > 4) break;
        }

        // Dual Razor Photon Ring
        float ring1 = (1.0 - absorbed) * exp(-pow((minR - 1.515) / 0.046, 2.0));
        float ring2 = (1.0 - absorbed) * exp(-pow((minR - 1.478) / 0.019, 2.0));
        vec3 ringTint = mix(vec3(3.15, 2.05, 0.86), vec3(1.45, 2.10, 2.95), uDoppler * 0.52);
        accumCol += ringTint * (ring1 * 2.15 + ring2 * 1.65 + photonAccum * (1.05 + uPulse * 1.25));

        // Real-Time Room Background Gravitational Lensing + Einstein Star Arcs
        float deflect = length(v - rdOrig);
        float roomLensAlpha = 0.0;
        if (absorbed < 0.5) {
          float lensMask = smoothstep(0.04, 0.55, deflect);
          vec3 lensedBg = sampleLensedStarfield(v, lensMask, deflect);
          if (uHasBg > 0.5) {
            vec3 vWorld = normalize(fromDiskFrame(v));
            vec3 farPt = uCamWorldPos + vWorld * 10.5;
            vec4 clipBg = uViewProj * vec4(farPt, 1.0);
            vec2 rawUv = clipBg.xy / max(0.001, clipBg.w) * 0.5 + 0.5;
            vec2 centerUv = vec2(0.5);
            vec2 safeUv = clamp(mix(rawUv, centerUv, 0.02 * step(clipBg.w, 0.05)), vec2(0.008), vec2(0.992));
            float inView = step(0.05, clipBg.w)
              * smoothstep(0.0, 0.06, safeUv.x) * (1.0 - smoothstep(0.94, 1.0, safeUv.x))
              * smoothstep(0.0, 0.06, safeUv.y) * (1.0 - smoothstep(0.94, 1.0, safeUv.y));
            // Subtle gravitational spectral dispersion + photon magnification along curved light paths
            vec2 disp = normalize(safeUv - centerUv + vec2(1e-4)) * clamp(deflect * 0.007, 0.0, 0.012);
            vec3 bgR = texture2D(uSceneBg, clamp(safeUv + disp, vec2(0.004), vec2(0.996))).rgb;
            vec3 bgG = texture2D(uSceneBg, safeUv).rgb;
            vec3 bgB = texture2D(uSceneBg, clamp(safeUv - disp, vec2(0.004), vec2(0.996))).rgb;
            vec3 bentRoom = clamp(vec3(bgR.r, bgG.g, bgB.b), vec3(0.0), vec3(3.4));
            float einsteinBoost = 1.0 + 0.55 * smoothstep(0.14, 0.90, deflect);
            bentRoom = mix(lensedBg * 0.65, bentRoom * einsteinBoost, inView);
            // Seamless boundary-free lensing blend: 0 outside 80% sphere radius so ZERO glass-marble outline ever appears!
            float sphereInterior = pow(smoothstep(R_ENV * 0.80, R_ENV * 0.38, impactB), 1.45);
            float roomVis = smoothstep(0.09, 0.42, deflect) * sphereInterior;
            accumCol += transmittance * (bentRoom + lensedBg * smoothstep(0.32, 0.85, deflect) * 0.55) * roomVis;
            roomLensAlpha = roomVis;
          } else {
            accumCol += transmittance * lensedBg * lensMask;
            roomLensAlpha = lensMask * 0.6;
          }
        }

        // Pure Pitch-Black Event Horizon Silhouette
        if (absorbed > 0.5) {
          accumCol *= (1.0 - transmittance * 0.996);
        }

        float lum = dot(accumCol, vec3(0.299, 0.587, 0.114));
        float diskAlpha = clamp(max(1.0 - transmittance, lum * 1.10), 0.0, 1.0);
        float finalAlpha = max(absorbed, max(diskAlpha, roomLensAlpha)) * edgeFade;

        vec3 finalCol = clamp(accumCol, vec3(0.0), vec3(4.8));
        if (finalAlpha < 0.004) discard;
        gl_FragColor = vec4(finalCol, finalAlpha);
        #include <colorspace_fragment>
      }
    `
  });

  const volumeMesh = new THREE.Mesh(volumeGeo, volumeMat);
  volumeMesh.name = 'BlackHole_Lensing_Volume';
  volumeMesh.renderOrder = 3;
  group.add(volumeMesh);

  // Subtle Soft Molten-Gold Volumetric Corona & Cinema Glint Billboard
  const coronaMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    depthTest: true,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uDoppler: uniforms.uDoppler,
      uPulse: uniforms.uPulse
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uDoppler;
      uniform float uPulse;
      varying vec2 vUv;
      void main() {
        vec2 p = (vUv - 0.5) * 2.0;
        float r = length(p);
        if (r > 1.0) discard;
        // Hollow core so event horizon shadow stays dead pitch black!
        float shadowCut = smoothstep(0.14, 0.34, r);
        float outerGlow = exp(-pow(r * 2.65, 2.0)) * shadowCut * 0.42;
        float glintY = exp(-abs(p.y) * 22.0) * exp(-pow((p.x + 0.14) * 2.1, 2.0)) * smoothstep(0.18, 0.36, r) * 0.24;
        vec3 colWarm = vec3(1.65, 0.72, 0.18);
        vec3 colDopp = vec3(0.95, 1.45, 2.05);
        vec3 tint = mix(colWarm, colDopp, uDoppler * 0.65);
        float strength = (outerGlow + glintY) * (1.0 + uPulse * 0.55);
        gl_FragColor = vec4(tint * strength, strength);
        #include <colorspace_fragment>
      }
    `
  });
  const coronaMesh = new THREE.Mesh(new THREE.PlaneGeometry(4.5, 4.5), coronaMat);
  coronaMesh.name = 'BlackHole_Corona';
  coronaMesh.renderOrder = 2;
  group.add(coronaMesh);

  // 2. 3D Geodesic Stardust Infall Stream (guarded outside black shadow radius!)
  const PARTICLE_COUNT = 72;
  const pPos = new Float32Array(PARTICLE_COUNT * 3);
  const pCol = new Float32Array(PARTICLE_COUNT * 3);
  const pSize = new Float32Array(PARTICLE_COUNT);
  const pAlpha = new Float32Array(PARTICLE_COUNT);

  const particles = [];
  let seed = 314159;
  const rand = () => {
    seed = (1664525 * seed + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < PARTICLE_COUNT; i++) {
    const isBurst = i >= 24;
    particles.push({
      isBurst,
      r: isBurst ? 1.62 : (0.82 + rand() * 0.78),
      theta: rand() * Math.PI * 2,
      yOff: (rand() - 0.5) * 0.036,
      speed: 0.8 + rand() * 0.5,
      active: !isBurst,
      age: 0,
      life: 1.85 + rand() * 0.65,
      size: isBurst ? (1.7 + rand() * 1.8) : (0.8 + rand() * 0.85)
    });
    pSize[i] = particles[i].size;
    pAlpha[i] = isBurst ? 0.0 : 0.68;
  }

  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
  pGeo.setAttribute('color', new THREE.BufferAttribute(pCol, 3));
  pGeo.setAttribute('aSize', new THREE.BufferAttribute(pSize, 1));
  pGeo.setAttribute('aAlpha', new THREE.BufferAttribute(pAlpha, 1));

  const stardustMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexColors: true,
    uniforms: { uScale: { value: dpr } },
    vertexShader: `
      attribute float aSize;
      attribute float aAlpha;
      varying vec3 vColor;
      varying float vAlpha;
      uniform float uScale;
      void main() {
        vColor = color;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vec4 centerMv = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        // Hide particles projected inside the dark Event Horizon shadow disc!
        float screenRad = length(mv.xy - centerMv.xy);
        float shadowGuard = smoothstep(0.30, 0.44, screenRad);
        vAlpha = aAlpha * shadowGuard;
        gl_PointSize = clamp(22.0 * aSize * uScale / max(1.0, -mv.z), 0.0, 18.0);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      varying vec3 vColor;
      varying float vAlpha;
      void main() {
        if (vAlpha <= 0.01) discard;
        float d = length(gl_PointCoord - vec2(0.5));
        if (d > 0.5) discard;
        float disc = exp(-d * d * 14.0);
        gl_FragColor = vec4(vColor, disc * vAlpha);
        #include <colorspace_fragment>
      }
    `
  });

  const stardustPoints = new THREE.Points(pGeo, stardustMat);
  stardustPoints.name = 'BlackHole_Stardust_Stream';
  stardustPoints.renderOrder = 4;
  group.add(stardustPoints);

  let targetDoppler = 0.0;
  let pulseStrength = 0.0;
  let pulseRadiusRs = 16.0;
  let timeOffset = 0.0;
  const _tmpCamLocal = new THREE.Vector3();
  const _tmpP = new THREE.Vector3();

  function setTimeOffset(sec = 0.0) {
    timeOffset = Number(sec) || 0.0;
  }

  function setDopplerMode(enabled) {
    targetDoppler = enabled ? 1.0 : 0.0;
  }

  function triggerStardustInfall() {
    pulseStrength = 1.0;
    pulseRadiusRs = 16.0;
    const baseAngle = Math.random() * Math.PI * 2;
    let bIdx = 0;
    for (const pt of particles) {
      if (!pt.isBurst) continue;
      pt.active = true;
      pt.age = -bIdx * 0.016;
      pt.r = 1.16 + (bIdx / 48) * 0.24;
      pt.theta = baseAngle + bIdx * 0.055 + (Math.random() - 0.5) * 0.14;
      pt.yOff = (Math.random() - 0.5) * 0.032;
      pt.speed = 1.15 + Math.random() * 0.45;
      bIdx++;
    }
  }

  function update(elapsed, dt, camera, prefersReducedMotion) {
    uniforms.uTime.value = elapsed + timeOffset;
    uniforms.uDoppler.value += (targetDoppler - uniforms.uDoppler.value) * Math.min(1, dt * 6.0);

    if (camera) {
      volumeMesh.worldToLocal(_tmpCamLocal.copy(camera.position));
      uniforms.uLocalCamPos.value.copy(_tmpCamLocal);
      coronaMesh.quaternion.copy(camera.quaternion);
    }

    if (pulseStrength > 0.001) {
      pulseRadiusRs = Math.max(2.25, pulseRadiusRs - dt * 5.8);
      pulseStrength = Math.max(0.0, pulseStrength - dt * 0.50);
    }
    uniforms.uPulse.value = pulseStrength;
    uniforms.uPulseR.value = pulseRadiusRs;

    const dopp = uniforms.uDoppler.value;
    const stepDt = prefersReducedMotion ? dt * 0.25 : dt;
    for (let i = 0; i < PARTICLE_COUNT; i++) {
      const pt = particles[i];
      if (pt.isBurst) {
        if (!pt.active) {
          pAlpha[i] = 0.0;
          continue;
        }
        pt.age += stepDt;
        if (pt.age < 0) {
          pAlpha[i] = 0.0;
          continue;
        }
        const prog = pt.age / pt.life;
        if (prog >= 1.0 || pt.r <= 0.34) {
          pt.active = false;
          pAlpha[i] = 0.0;
          continue;
        }
        const omega = 2.0 * Math.pow(0.76 / Math.max(0.30, pt.r), 1.35) * pt.speed;
        pt.theta += omega * stepDt;
        pt.r -= stepDt * (0.36 + 0.48 * prog) * pt.speed;
        pAlpha[i] = Math.sin(Math.min(1, prog) * Math.PI) * 0.90;
      } else {
        const omega = 0.52 * Math.pow(0.84 / Math.max(0.32, pt.r), 1.2) * pt.speed;
        pt.theta += omega * stepDt;
        pt.r -= stepDt * 0.052 * pt.speed;
        if (pt.r < 0.66) pt.r = 1.36;
        pAlpha[i] = Math.sin(((pt.r - 0.66) / 0.70) * Math.PI) * 0.42;
      }

      _tmpP.set(pt.r * Math.cos(pt.theta), pt.yOff, pt.r * Math.sin(pt.theta)).applyQuaternion(diskQuat);
      pPos[i * 3] = _tmpP.x;
      pPos[i * 3 + 1] = _tmpP.y;
      pPos[i * 3 + 2] = _tmpP.z;

      const hot = 1.0 - Math.min(1.0, (pt.r - 0.34) / 0.52);
      if (dopp > 0.2) {
        const approach = Math.max(0, Math.sin(pt.theta + 0.6));
        pCol[i * 3] = THREE.MathUtils.lerp(1.0, 0.72 + 0.55 * hot, approach * dopp);
        pCol[i * 3 + 1] = THREE.MathUtils.lerp(0.68, 0.92 + 0.3 * hot, approach * dopp);
        pCol[i * 3 + 2] = THREE.MathUtils.lerp(0.28, 1.35, approach * dopp);
      } else {
        pCol[i * 3] = 1.0 + 0.35 * hot;
        pCol[i * 3 + 1] = 0.68 + 0.38 * hot;
        pCol[i * 3 + 2] = 0.28 + 0.42 * hot;
      }
    }
    pGeo.attributes.position.needsUpdate = true;
    pGeo.attributes.color.needsUpdate = true;
    pGeo.attributes.aAlpha.needsUpdate = true;
  }

  const _viewProjMat = new THREE.Matrix4();
  function setSceneBackground(tex, cam) {
    uniforms.uSceneBg.value = tex || null;
    uniforms.uHasBg.value = tex ? 1.0 : 0.0;
    if (cam) {
      cam.updateMatrixWorld();
      _viewProjMat.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
      uniforms.uViewProj.value.copy(_viewProjMat);
      uniforms.uCamWorldPos.value.copy(cam.position);
    }
  }

  return {
    group,
    volumeMesh,
    coronaMesh,
    stardustPoints,
    setTimeOffset,
    setDopplerMode,
    triggerStardustInfall,
    setSceneBackground,
    getBloomTargets: () => [volumeMesh, coronaMesh, stardustPoints],
    update
  };
}
