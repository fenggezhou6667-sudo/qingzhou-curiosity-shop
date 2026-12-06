import * as THREE from './vendor/three/three.module.js';

/**
 * Real-Time Schwarzschild Gravitational-Lensing Black Hole & Geodesic Stardust Stream
 * - Physically integrates 3D null geodesics in Cartesian Schwarzschild spacetime (Velocity-Verlet)
 * - Features continuous Keplerian accretion filaments, razor-sharp photon sphere,
 *   toggleable Relativistic Doppler beaming (warm Gargantua vs cyan/crimson redshift),
 *   and interactive 3D geodesic stardust infall.
 */
export function buildBlackHoleAct(dpr = 1) {
  const group = new THREE.Group();
  group.name = 'QZ_Phase3_Schwarzschild_BlackHole';

  const R_WORLD = 1.32;
  const R_ENV = 17.5;
  const TILT_X = 0.24;
  const TILT_Z = -0.11;
  const diskEuler = new THREE.Euler(TILT_X, 0.0, TILT_Z, 'XYZ');
  const diskQuat = new THREE.Quaternion().setFromEuler(diskEuler);

  const uniforms = {
    uTime: { value: 0.0 },
    uLocalCamPos: { value: new THREE.Vector3(0.0, 0.34, 4.1) },
    uDoppler: { value: 0.0 },
    uPulse: { value: 0.0 },
    uPulseR: { value: 15.0 }
  };

  const volumeGeo = new THREE.SphereGeometry(R_WORLD, 64, 48);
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

      varying vec3 vLocalPos;

      const float R_WORLD = 1.32;
      const float R_ENV = 17.5;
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

      float fbm2(vec2 p) {
        float sum = 0.0;
        float amp = 0.54;
        mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
        for (int i = 0; i < 3; i++) {
          sum += amp * noise2(p);
          p = rot * p * 2.06 + vec2(3.7, 1.9);
          amp *= 0.48;
        }
        return sum;
      }

      // Apply exact inverse tilt (-TILT_Z -> -TILT_X) so accretion disk sits in y == 0 plane cleanly
      vec3 toDiskFrame(vec3 v) {
        float cz = cos(0.11), sz = sin(0.11);
        vec3 v1 = vec3(v.x * cz - v.y * sz, v.x * sz + v.y * cz, v.z);
        float cx = cos(-0.24), sx = sin(-0.24);
        return vec3(v1.x, v1.y * cx - v1.z * sx, v1.y * sx + v1.z * cx);
      }

      vec3 sampleLensedStarfield(vec3 dir, float lensWeight) {
        vec3 n = normalize(dir + vec3(1e-5));
        float band = exp(-pow(abs(n.y * 1.7 + n.x * 0.42), 1.6));
        float neb = fbm2(vec2(n.x * 3.8 + n.z * 2.2, n.y * 4.2));
        vec3 bg = mix(vec3(0.012, 0.018, 0.052), vec3(0.24, 0.14, 0.22), band * (0.45 + 0.55 * neb));
        bg += vec3(0.22, 0.12, 0.05) * exp(-pow((n.y + 0.08) * 5.0, 2.0)) * neb * lensWeight;
        vec3 cell = floor(n * 42.0);
        vec3 f = fract(n * 42.0) - 0.5;
        float h = hash31(cell);
        if (h > 0.915) {
          float pin = exp(-dot(f, f) * 30.0);
          vec3 stCol = mix(vec3(0.80, 0.90, 1.0), vec3(1.0, 0.84, 0.54), fract(h * 19.7));
          bg += stCol * pin * (1.35 + 0.75 * sin(uTime * 1.9 + h * 90.0));
        }
        return bg;
      }

      void main() {
        vec3 ro = toDiskFrame(uLocalCamPos * WORLD_TO_RS);
        vec3 backRs = toDiskFrame(vLocalPos * WORLD_TO_RS);
        vec3 rd = normalize(backRs - ro);
        vec3 rdOrig = rd;

        // Smooth silhouette fade strictly near outer integration sphere boundary
        float impactB = length(cross(ro, rd));
        float edgeFade = smoothstep(R_ENV * 0.988, R_ENV * 0.86, impactB);
        if (edgeFade <= 0.002) discard;

        // Intersect outer integration sphere if camera is outside R_ENV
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

        for (int stepIdx = 0; stepIdx < 96; stepIdx++) {
          float r2 = max(1e-4, dot(p, p));
          float r = sqrt(r2);
          minR = min(minR, r);

          float ds = clamp(0.052 * r, 0.026, 0.42);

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

          // Grazing photon-ring limb glow strictly outside critical capture radius (keeps shadow pitch-black!)
          float pShell = exp(-pow((r - 1.525) / 0.085, 2.0)) * smoothstep(2.46, 2.66, impactB);
          photonAccum += pShell * ds * 0.16 * transmittance;

          // Event Horizon Capture
          if (rNext < 1.03) {
            absorbed = 1.0;
            break;
          }

          // Sweeping 6x Wide Equatorial Accretion Disk + Tall Gravitational Lensing Arches
          if (p.y * pNext.y <= 0.0) {
            float denom = max(1e-5, abs(p.y) + abs(pNext.y));
            vec3 pHit = mix(p, pNext, abs(p.y) / denom);
            float rHit = length(pHit.xz);
            if (rHit > 2.22 && rHit < 16.0) {
              // Bounded-twist dual-speed Keplerian layers -> ZERO long-term moire shear!
              float innerHeat = exp(-max(0.0, rHit - 2.25) * 0.34);
              float angA = uTime * 0.28 + log(max(1.0, rHit)) * 2.05;
              float caA = cos(angA), saA = sin(angA);
              vec2 rotA = vec2(pHit.x * caA - pHit.z * saA, pHit.x * saA + pHit.z * caA);

              float angB = uTime * 0.56 + log(max(1.0, rHit)) * 2.85;
              float caB = cos(angB), saB = sin(angB);
              vec2 rotB = vec2(pHit.x * caB - pHit.z * saB, pHit.x * saB + pHit.z * caB);

              float grazing = smoothstep(0.04, 0.34, abs(v.y));
              float detail = mix(0.32, 1.0, grazing);

              float n1 = fbm2(rotA * 0.48);
              float n2 = fbm2(rotB * 0.96 + vec2(3.1, -1.4));
              float nMix = mix(n1, n2, clamp(innerHeat * 0.72 + 0.16, 0.0, 1.0));
              float rings = 0.58 + 0.42 * sin(rHit * 1.32 - uTime * 0.48 + n1 * 2.4) * detail;
              float plasma = smoothstep(0.10, 0.92, 0.62 * nMix + 0.26 * rings + 0.12 * n2 * detail);

              float radEnv = smoothstep(2.22, 3.05, rHit) * smoothstep(16.0, 7.6, rHit);

              // Relativistic Doppler Beaming Factor g (prograde approaching side vs receding ember side)
              vec3 velDir = normalize(vec3(-pHit.z, 0.0, pHit.x) + vec3(1e-5, 0.0, 0.0));
              float beta = clamp(sqrt(0.55 / max(0.85, rHit - 1.0)), 0.0, 0.62);
              float cosA = dot(velDir, -vNext);
              float g = sqrt(max(0.08, 1.0 - beta * beta)) / max(0.24, 1.0 - beta * cosA);

              // Interstellar Gargantua: Crimson outer ember -> Molten gold-orange -> Blinding white-gold ISCO
              float heat = clamp(plasma * 0.56 + innerHeat * 0.68, 0.0, 1.0);
              vec3 emberCol = vec3(0.72, 0.14, 0.025);
              vec3 moltenGold = vec3(2.15, 0.92, 0.18);
              vec3 whiteHot = vec3(2.95, 2.38, 1.58);
              vec3 warmGrad = mix(emberCol, moltenGold, smoothstep(0.06, 0.62, heat));
              warmGrad = mix(warmGrad, whiteHot, smoothstep(0.58, 0.96, heat));
              vec3 warmCol = warmGrad * pow(clamp(g, 0.48, 1.65), 1.55);

              // Physical Doppler shift toggle (Cyan-White approaching vs Crimson receding)
              vec3 dopplerBlue = vec3(1.35, 1.92, 2.55);
              vec3 dopplerRed = vec3(1.05, 0.16, 0.04);
              vec3 shiftTint = mix(dopplerRed, dopplerBlue, smoothstep(0.74, 1.34, g));
              vec3 dopplerCol = mix(shiftTint, vec3(2.25, 2.35, 2.55), innerHeat * smoothstep(0.95, 1.45, g) * 0.68)
                * pow(clamp(g, 0.42, 1.75), 2.15);

              vec3 diskCol = mix(warmCol, dopplerCol, clamp(uDoppler, 0.0, 1.0));
              diskCol *= (0.44 + 1.15 * plasma + 0.52 * innerHeat);

              // Interactive Stardust Infall Plasma Wave
              float flareDist = abs(rHit - uPulseR);
              float flare = exp(-flareDist * flareDist * 0.55) * uPulse * (0.65 + 0.65 * n2);
              vec3 flareCol = mix(vec3(2.6, 1.85, 0.85), vec3(1.30, 2.10, 2.55), uDoppler * 0.65);
              diskCol += flareCol * flare * 1.65;

              float dAlpha = clamp(radEnv * (0.28 + 0.72 * plasma + flare * 0.45) * 0.90, 0.0, 0.96);
              accumCol += transmittance * diskCol * dAlpha;
              transmittance *= (1.0 - dAlpha * 0.76);
              if (transmittance < 0.015) break;
            }
          }

          p = pNext;
          v = vNext;
          if (rNext > R_ENV + 0.30 && stepIdx > 4) {
            break;
          }
        }

        // Razor-Sharp Dual Photon Ring (n=1 primary fire edge + n=2 hairline inner blade)
        float ring1 = (1.0 - absorbed) * exp(-pow((minR - 1.525) / 0.058, 2.0));
        float ring2 = (1.0 - absorbed) * exp(-pow((minR - 1.485) / 0.024, 2.0));
        vec3 ringTint = mix(vec3(2.55, 1.75, 0.78), vec3(1.40, 1.95, 2.55), uDoppler * 0.50);
        accumCol += ringTint * (ring1 * 1.90 + ring2 * 1.45 + photonAccum * (1.0 + uPulse * 1.15));

        // Gravitational-Lensed Deep-Space Nebula & Einstein Ring Starfield
        if (absorbed < 0.5) {
          float deflect = length(v - rdOrig);
          float lensMask = smoothstep(0.08, 0.62, deflect);
          accumCol += transmittance * sampleLensedStarfield(v, lensMask) * lensMask;
        }

        // Preserve pure pitch-black event horizon silhouette while keeping foreground crossed disk bright
        if (absorbed > 0.5) {
          accumCol *= (1.0 - transmittance * 0.985);
        }

        float lum = dot(accumCol, vec3(0.299, 0.587, 0.114));
        float nonShadowAlpha = clamp(max(1.0 - transmittance, lum * 1.25), 0.0, 1.0) * edgeFade;
        float finalAlpha = max(absorbed, nonShadowAlpha);

        vec3 finalCol = clamp(accumCol, vec3(0.0), vec3(3.6));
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

  // 2. 3D Geodesic Stardust Infall Stream (24 Ambient + 48 Burst Comet-Spiral Particles)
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
      r: isBurst ? 1.26 : (0.36 + rand() * 0.84),
      theta: rand() * Math.PI * 2,
      yOff: (rand() - 0.5) * 0.036,
      speed: 0.8 + rand() * 0.5,
      active: !isBurst,
      age: 0,
      life: 1.85 + rand() * 0.65,
      size: isBurst ? (1.8 + rand() * 1.9) : (0.85 + rand() * 0.95)
    });
    pSize[i] = particles[i].size;
    pAlpha[i] = isBurst ? 0.0 : 0.72;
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
        vAlpha = aAlpha;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = clamp(24.0 * aSize * uScale / max(1.0, -mv.z), 0.0, 22.0);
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
  let pulseRadiusRs = 15.0;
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
    pulseRadiusRs = 15.0;
    const baseAngle = Math.random() * Math.PI * 2;
    let bIdx = 0;
    for (const pt of particles) {
      if (!pt.isBurst) continue;
      pt.active = true;
      pt.age = -bIdx * 0.016;
      pt.r = 1.05 + (bIdx / 48) * 0.22;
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
        if (prog >= 1.0 || pt.r <= 0.23) {
          pt.active = false;
          pAlpha[i] = 0.0;
          continue;
        }
        const omega = 2.2 * Math.pow(0.68 / Math.max(0.22, pt.r), 1.35) * pt.speed;
        pt.theta += omega * stepDt;
        pt.r -= stepDt * (0.36 + 0.48 * prog) * pt.speed;
        pAlpha[i] = Math.sin(Math.min(1, prog) * Math.PI) * 0.95;
      } else {
        const omega = 0.55 * Math.pow(0.75 / Math.max(0.24, pt.r), 1.2) * pt.speed;
        pt.theta += omega * stepDt;
        pt.r -= stepDt * 0.052 * pt.speed;
        if (pt.r < 0.34) pt.r = 1.20;
        pAlpha[i] = Math.sin(((pt.r - 0.34) / 0.86) * Math.PI) * 0.42;
      }

      _tmpP.set(pt.r * Math.cos(pt.theta), pt.yOff, pt.r * Math.sin(pt.theta)).applyQuaternion(diskQuat);
      pPos[i * 3] = _tmpP.x;
      pPos[i * 3 + 1] = _tmpP.y;
      pPos[i * 3 + 2] = _tmpP.z;

      const hot = 1.0 - Math.min(1.0, (pt.r - 0.19) / 0.48);
      if (dopp > 0.2) {
        const approach = Math.max(0, Math.sin(pt.theta + 0.6));
        pCol[i * 3] = THREE.MathUtils.lerp(1.0, 0.72 + 0.55 * hot, approach * dopp);
        pCol[i * 3 + 1] = THREE.MathUtils.lerp(0.68, 0.92 + 0.3 * hot, approach * dopp);
        pCol[i * 3 + 2] = THREE.MathUtils.lerp(0.28, 1.35, approach * dopp);
      } else {
        pCol[i * 3] = 1.0 + 0.35 * hot;
        pCol[i * 3 + 1] = 0.72 + 0.38 * hot;
        pCol[i * 3 + 2] = 0.34 + 0.45 * hot;
      }
    }
    pGeo.attributes.position.needsUpdate = true;
    pGeo.attributes.color.needsUpdate = true;
    pGeo.attributes.aAlpha.needsUpdate = true;
  }

  return {
    group,
    volumeMesh,
    stardustPoints,
    setTimeOffset,
    setDopplerMode,
    triggerStardustInfall,
    getBloomTargets: () => [volumeMesh, stardustPoints],
    update
  };
}
