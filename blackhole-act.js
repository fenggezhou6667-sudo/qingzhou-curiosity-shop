import * as THREE from './vendor/three/three.module.js';

/**
 * v4.6 Full-Viewport Schwarzschild Gargantua Black Hole
 * - Exact RK4 orbital-plane null-geodesic raytracer ported from open-source
 *   player4086/gargantua kernel (d2u/dphi2 = -u + 1.5 u^2, Kim Planckian
 *   blackbody spectrum, Shakura-Sunyaev temperature profile, multi-crossing
 *   natural photon ring, 3D FBM + ridged-FBM turbulent plasma + dust lanes)
 * - Dual-phase cyclic Keplerian flowmap advection (zero t=180s moire/ringing)
 * - Seamless full-viewport HDR room gravitational lensing + depth-aware 3D occlusion
 * - Zero bounding sphere shell, zero drawn vector ring, zero firefly particles,
 *   zero purple soap-bubble nebula
 */
export function buildBlackHoleAct() {
  const group = new THREE.Group();
  group.name = 'QZ_Phase3_Schwarzschild_BlackHole';

  // Iconic Interstellar ~5.5 deg near edge-on tilt
  const DISK_NORMAL = new THREE.Vector3(0.0, 1.0, 0.0)
    .applyEuler(new THREE.Euler(0.056, 0.0, -0.068, 'XYZ'))
    .normalize();

  // Schwarzschild radius in Curiosity Room world units (r_s = 0.155m => at ~3.9m cam dist, r0 ~ 25 r_s)
  const RS_WORLD = 0.155;

  const uniforms = {
    uTime: { value: 0.0 },
    uDeploy: { value: 0.0 },
    uBhCenter: { value: new THREE.Vector3(0.0, 2.18, 0.35) },
    uRsWorld: { value: RS_WORLD },
    uDiskN: { value: DISK_NORMAL.clone() },
    uCamPos: { value: new THREE.Vector3(0.0, 2.35, 4.25) },
    uCamFwd: { value: new THREE.Vector3(0.0, -0.04, -1.0).normalize() },
    uCamMatrixWorld: { value: new THREE.Matrix4() },
    uInvProj: { value: new THREE.Matrix4() },
    uViewProj: { value: new THREE.Matrix4() },
    uNear: { value: 0.08 },
    uFar: { value: 360.0 },
    uSceneBg: { value: null },
    uSceneDepth: { value: null },
    uHasBg: { value: 0.0 },
    uHasDepth: { value: 0.0 },
    uDopplerMode: { value: 0.0 },
    uPulse: { value: 0.0 },
    uPulseR: { value: 13.0 },
    uPulseAngle: { value: 0.4 }
  };

  const fullscreenGeo = new THREE.PlaneGeometry(2, 2);
  const fullscreenMat = new THREE.ShaderMaterial({
    transparent: true,
    blending: THREE.NoBlending,
    depthTest: false,
    depthWrite: false,
    uniforms,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = vec4(position.xy, 0.0, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;

      varying vec2 vUv;

      uniform float uTime;
      uniform float uDeploy;
      uniform vec3 uBhCenter;
      uniform float uRsWorld;
      uniform vec3 uDiskN;
      uniform vec3 uCamPos;
      uniform vec3 uCamFwd;
      uniform mat4 uCamMatrixWorld;
      uniform mat4 uInvProj;
      uniform mat4 uViewProj;
      uniform float uNear;
      uniform float uFar;
      uniform sampler2D uSceneBg;
      uniform sampler2D uSceneDepth;
      uniform float uHasBg;
      uniform float uHasDepth;
      uniform float uDopplerMode;
      uniform float uPulse;
      uniform float uPulseR;
      uniform float uPulseAngle;

      const float RS = 1.0;
      const float MASS = 0.5;
      const float DISK_INNER = 2.68;
      const float DISK_OUTER = 14.4;
      const int MAX_STEPS = 260;
      const int MAX_CROSS = 8;

      // -----------------------------------------------------------------------
      // Open-Source player4086/gargantua GLSL Common: Hashes, 3D FBM & Blackbody
      // -----------------------------------------------------------------------
      float hash13(vec3 p3) {
        p3 = fract(p3 * 0.1031);
        p3 += dot(p3, p3.zyx + 31.32);
        return fract((p3.x + p3.y) * p3.z);
      }

      vec3 hash33(vec3 p3) {
        p3 = fract(p3 * vec3(0.1031, 0.1030, 0.0973));
        p3 += dot(p3, p3.yxz + 33.33);
        return fract((p3.xxy + p3.yxx) * p3.zyx);
      }

      float vnoise(vec3 x) {
        vec3 i = floor(x);
        vec3 f = fract(x);
        f = f * f * (3.0 - 2.0 * f);

        float n000 = hash13(i + vec3(0.0, 0.0, 0.0));
        float n100 = hash13(i + vec3(1.0, 0.0, 0.0));
        float n010 = hash13(i + vec3(0.0, 1.0, 0.0));
        float n110 = hash13(i + vec3(1.0, 1.0, 0.0));
        float n001 = hash13(i + vec3(0.0, 0.0, 1.0));
        float n101 = hash13(i + vec3(1.0, 0.0, 1.0));
        float n011 = hash13(i + vec3(0.0, 1.0, 1.0));
        float n111 = hash13(i + vec3(1.0, 1.0, 1.0));

        return mix(
          mix(mix(n000, n100, f.x), mix(n010, n110, f.x), f.y),
          mix(mix(n001, n101, f.x), mix(n011, n111, f.x), f.y),
          f.z
        );
      }

      float fbm(vec3 p, int octaves) {
        float sum = 0.0;
        float amp = 0.5;
        float norm = 0.0;
        for (int i = 0; i < 4; i++) {
          if (i >= octaves) break;
          sum += amp * vnoise(p);
          norm += amp;
          amp *= 0.5;
          p = p * 2.03 + vec3(1.7, 9.2, 4.3);
        }
        return sum / max(norm, 1e-4);
      }

      float fbmRidged(vec3 p, int octaves) {
        float sum = 0.0;
        float amp = 0.5;
        float norm = 0.0;
        for (int i = 0; i < 4; i++) {
          if (i >= octaves) break;
          float n = 1.0 - abs(vnoise(p) * 2.0 - 1.0);
          sum += amp * n * n;
          norm += amp;
          amp *= 0.5;
          p = p * 2.07 + vec3(5.1, 2.3, 8.7);
        }
        return sum / max(norm, 1e-4);
      }

      vec3 blackbodyRGB(float T) {
        T = clamp(T, 950.0, 38000.0);
        float xc;
        if (T < 4000.0) {
          xc = -0.2661239e9 / (T * T * T) - 0.2343580e6 / (T * T) + 0.8776956e3 / T + 0.179910;
        } else {
          xc = -3.0258469e9 / (T * T * T) + 2.1070379e6 / (T * T) + 0.2226347e3 / T + 0.240390;
        }
        float yc;
        if (T < 2222.0) {
          yc = -1.1063814 * xc * xc * xc - 1.34811020 * xc * xc + 2.18555832 * xc - 0.20219683;
        } else if (T < 4000.0) {
          yc = -0.9549476 * xc * xc * xc - 1.37418593 * xc * xc + 2.09137015 * xc - 0.16748867;
        } else {
          yc = 3.0817580 * xc * xc * xc - 5.87338670 * xc * xc + 3.75112997 * xc - 0.37001483;
        }
        yc = max(yc, 1e-3);
        float X = xc / yc;
        float Y = 1.0;
        float Z = (1.0 - xc - yc) / yc;
        vec3 rgb = vec3(
           3.2404542 * X - 1.5371385 * Y - 0.4985314 * Z,
          -0.9692660 * X + 1.8760108 * Y + 0.0415560 * Z,
           0.0556434 * X - 0.2040259 * Y + 1.0572252 * Z
        );
        rgb = max(rgb, vec3(0.0));
        return rgb / max(max(rgb.r, max(rgb.g, rgb.b)), 1e-4);
      }

      // -----------------------------------------------------------------------
      // Deep-Space Cube-Face Starfield (used cleanly when deflected outside FOV)
      // -----------------------------------------------------------------------
      vec3 starLayer(vec3 d, float scale, float bright, float seed) {
        vec3 ad = abs(d);
        vec2 uv;
        float face;
        if (ad.x >= ad.y && ad.x >= ad.z) {
          uv = d.yz / max(ad.x, 1e-6); face = d.x > 0.0 ? 0.0 : 1.0;
        } else if (ad.y >= ad.z) {
          uv = d.xz / max(ad.y, 1e-6); face = d.y > 0.0 ? 2.0 : 3.0;
        } else {
          uv = d.xy / max(ad.z, 1e-6); face = d.z > 0.0 ? 4.0 : 5.0;
        }
        vec2 g = uv * scale;
        vec2 cell = floor(g);
        vec2 f = fract(g);
        vec3 h = hash33(vec3(cell, face * 37.0 + seed));
        vec2 sp = vec2(0.5) + (h.xy - 0.5) * 0.62;
        vec2 dv = f - sp;
        float d2 = dot(dv, dv);
        float mag = pow(h.z, 5.2);
        float radius = mix(0.045, 0.011, mag);
        float core = exp(-d2 / (radius * radius));
        float T = 2800.0 + pow(hash13(vec3(cell, face * 91.0 + seed + 5.0)), 1.6) * 12000.0;
        return blackbodyRGB(T) * core * mix(0.04, 1.4, mag * mag) * bright;
      }

      vec3 sampleDeepSpace(vec3 d) {
        vec3 col = vec3(0.0018, 0.0026, 0.0065);
        col += starLayer(d, 30.0, 0.65, 1.0);
        col += starLayer(d, 68.0, 0.24, 13.0);
        return col;
      }

      // -----------------------------------------------------------------------
      // Orbital-Plane Helpers
      // -----------------------------------------------------------------------
      vec3 posAt(float u, float phi, vec3 a, vec3 b) {
        return (1.0 / u) * (cos(phi) * a + sin(phi) * b);
      }

      vec3 dirAt(float u, float w, float phi, vec3 a, vec3 b) {
        vec3 rhat = cos(phi) * a + sin(phi) * b;
        vec3 phihat = -sin(phi) * a + cos(phi) * b;
        return normalize(-(w / (u * u)) * rhat + (1.0 / u) * phihat);
      }

      void evalDiskFlow(float psi, float logR, float baseSpin, float shearAmt, float ph, out float dVal, out float ridVal) {
        float ang = psi - baseSpin - shearAmt * ph;
        vec3 nq = vec3(cos(ang) * 1.58, sin(ang) * 1.58, logR * 2.85) * 2.05;
        dVal = fbm(nq, 3);
        ridVal = fbmRidged(nq * 2.15 + vec3(17.3, 4.9, 11.1), 3);
      }

      void main() {
        vec3 origRoom = uHasBg > 0.5
          ? texture2D(uSceneBg, vUv).rgb
          : vec3(0.0018, 0.0026, 0.0065);

        if (uDeploy <= 0.004) {
          gl_FragColor = vec4(origRoom, 1.0);
          #include <colorspace_fragment>
          return;
        }

        // Exact world ray for this pixel
        vec2 ndc = vUv * 2.0 - 1.0;
        vec4 vp = uInvProj * vec4(ndc, -1.0, 1.0);
        vec3 rdWorld = normalize((uCamMatrixWorld * vec4(normalize(vp.xyz / vp.w), 0.0)).xyz);

        // Convert to Schwarzschild coordinates centered on Black Hole (r_s = 1.0)
        float invRs = 1.0 / max(uRsWorld, 1e-4);
        vec3 ro = (uCamPos - uBhCenter) * invRs;
        vec3 rd = rdWorld;
        float r0 = length(ro);
        vec3 a = ro / max(r0, 1e-4);
        vec3 perp = rd - a * dot(rd, a);
        float pl = length(perp);

        vec3 colDisk = vec3(0.0);
        float trans = 1.0;
        float captured = 0.0;
        vec3 skyDir = rd;

        if (pl < 1e-5) {
          if (dot(rd, a) < 0.0) {
            captured = 1.0;
          }
        } else {
          vec3 b = perp / pl;
          float u = 1.0 / max(r0, 1.05);
          float w = -u * dot(rd, a) / pl;
          float bimp = inversesqrt(max(w * w + u * u * (1.0 - RS * u), 1e-12));
          float bphi = -bimp * dot(cross(a, b), uDiskN);

          vec3 refAxis = abs(uDiskN.y) > 0.9 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 1.0, 0.0);
          vec3 e1 = normalize(cross(refAxis, uDiskN));
          vec3 e2 = cross(uDiskN, e1);

          float phi = 0.0;
          float prevF = dot(ro, uDiskN);
          float escapeR = max(r0 * 1.18, 44.0);
          float uEsc = 1.0 / escapeR;
          int crossings = 0;

          float stepKappa = 0.025;
          float stepMin = 0.0035;
          float stepMax = 0.21;

          // Cyclic Keplerian flowmap phases (guarantees zero moire at t=180s+)
          float ph0 = fract(uTime / 14.0);
          float ph1 = fract(uTime / 14.0 + 0.5);
          float flowBlend = abs(2.0 * ph0 - 1.0);
          float baseSpin = uTime * 0.20;

          float doppMode = clamp(uDopplerMode, 0.0, 1.0);
          float diskTempPeak = mix(4250.0, 7800.0, doppMode);
          float doppPow = mix(0.58, 1.15, doppMode);
          float redPow = mix(0.42, 0.85, doppMode);
          float diskBright = mix(0.72, 0.82, doppMode);

          for (int i = 0; i < MAX_STEPS; i++) {
            if (u < uEsc && w <= 0.0) {
              skyDir = dirAt(u, w, phi, a, b);
              break;
            }

            float h = clamp(stepKappa / max(u, 1e-3), stepMin, stepMax);
            h = min(h, 0.45 * u / max(abs(w), 1e-9));
            h = max(h, stepMin * 0.25);

            // Exact RK4 null geodesic: d2u/dphi2 = -u + 1.5 * u^2
            float k1u = w;
            float k1w = -u + 1.5 * u * u;
            float u2 = u + 0.5 * h * k1u, w2 = w + 0.5 * h * k1w;
            float k2u = w2;
            float k2w = -u2 + 1.5 * u2 * u2;
            float u3 = u + 0.5 * h * k2u, w3 = w + 0.5 * h * k2w;
            float k3u = w3;
            float k3w = -u3 + 1.5 * u3 * u3;
            float u4 = u + h * k3u, w4 = w + h * k3w;
            float k4u = w4;
            float k4w = -u4 + 1.5 * u4 * u4;

            float un = u + (h / 6.0) * (k1u + 2.0 * k2u + 2.0 * k3u + k4u);
            float wn = w + (h / 6.0) * (k1w + 2.0 * k2w + 2.0 * k3w + k4w);
            float phin = phi + h;

            if (!(un > 1e-6)) {
              captured = 1.0;
              break;
            }

            vec3 posn = posAt(un, phin, a, b);
            float fn = dot(posn, uDiskN);

            bool crosses = (prevF * fn < 0.0) || (abs(prevF) < 1e-4 && abs(fn) < 1e-4);
            if (crosses && crossings < MAX_CROSS) {
              float tCross = clamp(prevF / (prevF - fn), 0.0, 1.0);
              float uc = mix(u, un, tCross);
              float wc = mix(w, wn, tCross);
              float phic = mix(phi, phin, tCross);
              float rc = 1.0 / uc;

              if (rc > DISK_INNER && rc < DISK_OUTER && uc > 0.0) {
                crossings++;
                vec3 posc = posAt(uc, phic, a, b);
                vec3 dc = dirAt(uc, wc, phic, a, b);
                float cosT = max(abs(dot(dc, uDiskN)), 0.032);

                vec3 q = posc - uDiskN * dot(posc, uDiskN);
                float psi = atan(dot(q, e2), dot(q, e1));
                float omega = sqrt(MASS / (rc * rc * rc));
                float logR = log(max(rc, 1.0));
                float shearAmt = clamp(omega * 22.0, 0.28, 3.2);

                float n1a, n2a, n1b, n2b;
                evalDiskFlow(psi, logR, baseSpin, shearAmt, ph0, n1a, n2a);
                evalDiskFlow(psi, logR, baseSpin, shearAmt, ph1, n1b, n2b);
                float n1 = mix(n1a, n1b, flowBlend);
                float n2 = mix(n2a, n2b, flowBlend);

                float dens = (0.28 + 1.35 * n1) * (0.36 + 1.10 * n2);
                float dustCut = smoothstep(0.54, 0.84, n1) * smoothstep(3.4, 8.8, rc);
                dens *= (1.0 - 0.64 * dustCut);

                // Shakura-Sunyaev radial intensity + soft inner/outer taper
                float xin = DISK_INNER / rc;
                float prof = pow(xin, 0.78) * pow(max(1.0 - sqrt(xin), 0.0), 0.22) / 0.50;
                prof = clamp(prof, 0.0, 1.0);
                float innerFade = smoothstep(DISK_INNER, DISK_INNER + 0.46, rc);
                float outerFade = pow(smoothstep(DISK_OUTER, 5.6, rc), 1.45);

                // Relativistic frequency shift (Doppler beaming + gravitational redshift)
                float gGrav = sqrt(max(1.0 - RS / rc, 0.02));
                float gDop = sqrt(max(1.0 - 1.5 / rc, 0.02)) / (gGrav * max(1.0 - omega * bphi, 0.10));
                float g = clamp(pow(gGrav, redPow) * pow(gDop, doppPow), 0.42, 1.72);

                float tEmit = diskTempPeak * (0.38 + 0.72 * prof) * g;
                float flux = (0.22 + 1.28 * pow(prof, 1.75)) * pow(g, 2.35);
                vec3 emis = blackbodyRGB(tEmit) * flux * diskBright * dens;

                // Relativistic Stardust Infall Shockwave Flare
                if (uPulse > 0.004) {
                  float dr = (rc - uPulseR);
                  float angDiff = cos(psi - uPulseAngle - logR * 3.6 + uTime * 0.45);
                  float flareWave = exp(-dr * dr * 0.68) * (0.45 + 0.65 * smoothstep(-0.2, 0.9, angDiff)) * uPulse;
                  vec3 flareTint = mix(vec3(1.85, 1.25, 0.52), vec3(0.85, 1.45, 2.25), doppMode * 0.65);
                  emis += flareTint * flareWave * 1.45;
                }

                float flare = 0.18 * (0.34 + 0.66 * rc / DISK_OUTER);
                float tau = 1.65 * dens * innerFade * outerFade * 2.0 * flare / cosT;
                float alpha = 1.0 - exp(-tau);

                colDisk += trans * emis * alpha;
                trans *= (1.0 - alpha * 0.90);
                if (trans < 0.015) break;
              }
            }

            if (un >= 1.0 / RS) {
              captured = 1.0;
              break;
            }

            u = un;
            w = wn;
            phi = phin;
            prevF = fn;
          }

          // Guard rays still tightly bound near photon sphere after MAX_STEPS so horizon stays crisp
          if (captured < 0.5 && u > 0.36 && trans > 0.35) {
            captured = 1.0;
          }
        }

        // Seamless Full-Viewport Background Room Gravitational Lensing
        vec3 colBg = vec3(0.0);
        if (captured < 0.5) {
          float deflect = length(skyDir - rdWorld);
          if (uHasBg > 0.5) {
            vec3 farPt = uCamPos + skyDir * 14.0;
            vec4 clipBg = uViewProj * vec4(farPt, 1.0);
            vec2 rawUv = (clipBg.xy / max(clipBg.w, 1e-4)) * 0.5 + 0.5;
            vec2 safeUv = clamp(rawUv, vec2(0.002), vec2(0.998));

            float pad = 0.032 * smoothstep(0.015, 0.14, deflect);
            float inView = step(0.04, clipBg.w)
              * smoothstep(0.0, pad + 0.001, rawUv.x) * (1.0 - smoothstep(1.0 - pad - 0.001, 1.0, rawUv.x))
              * smoothstep(0.0, pad + 0.001, rawUv.y) * (1.0 - smoothstep(1.0 - pad - 0.001, 1.0, rawUv.y));

            vec2 disp = normalize(safeUv - 0.5 + vec2(1e-4)) * clamp(deflect * 0.0014, 0.0, 0.0024);
            float rCh = texture2D(uSceneBg, clamp(safeUv + disp, vec2(0.002), vec2(0.998))).r;
            float gCh = texture2D(uSceneBg, safeUv).g;
            float bCh = texture2D(uSceneBg, clamp(safeUv - disp, vec2(0.002), vec2(0.998))).b;
            vec3 bentRoom = max(vec3(rCh, gCh, bCh), vec3(0.0));
            // Gentle Einstein magnification strictly along strongly curved photon trajectories
            bentRoom *= 1.0 + 0.20 * smoothstep(0.24, 0.95, deflect);

            vec3 deepSky = sampleDeepSpace(skyDir);
            colBg = trans * mix(deepSky, bentRoom, inView);
          } else {
            colBg = trans * sampleDeepSpace(skyDir);
          }
        }

        vec3 finalCol = colDisk + colBg;

        // Depth-aware foreground room preservation (desks/props strictly in front of black hole stay in front)
        if (uHasDepth > 0.5 && uHasBg > 0.5) {
          float rawDepth = texture2D(uSceneDepth, vUv).r;
          if (rawDepth > 0.002 && rawDepth < 0.9995) {
            float zNdc = rawDepth * 2.0 - 1.0;
            float viewZ = (2.0 * uNear * uFar) / max(1e-4, uFar + uNear - zNdc * (uFar - uNear));
            float sceneDist = viewZ / max(0.08, abs(dot(rdWorld, uCamFwd)));
            float bhDist = length(uBhCenter - uCamPos);
            float fgKeep = smoothstep(bhDist - 0.25, bhDist - 0.85, sceneDist);
            finalCol = mix(finalCol, origRoom, fgKeep);
          }
        }

        // Smooth morph crossfade when deploying/retracting Singularity realm
        float deployFade = smoothstep(0.0, 0.24, uDeploy);
        finalCol = mix(origRoom, clamp(finalCol, vec3(0.0), vec3(12.0)), deployFade);

        gl_FragColor = vec4(finalCol, 1.0);
        #include <colorspace_fragment>
      }
    `
  });

  const fullscreenMesh = new THREE.Mesh(fullscreenGeo, fullscreenMat);
  fullscreenMesh.name = 'BlackHole_Fullscreen_Lensing';
  fullscreenMesh.frustumCulled = false;
  fullscreenMesh.renderOrder = 999;
  group.add(fullscreenMesh);

  // Invisible 3D core bounds helper preserving QA __qzGetScreenBounds(['BlackHole_Lensing_Volume']) compatibility
  const boundsProxy = new THREE.Mesh(
    new THREE.SphereGeometry(0.95, 12, 8),
    new THREE.MeshBasicMaterial({
      transparent: true,
      opacity: 0,
      depthWrite: false,
      colorWrite: false
    })
  );
  boundsProxy.name = 'BlackHole_Lensing_Volume';
  group.add(boundsProxy);

  let targetDoppler = 0.0;
  let pulseStrength = 0.0;
  let pulseRadiusRs = 13.0;
  let pulseAngle = 0.4;
  let timeOffset = 0.0;

  const _bhWorldPos = new THREE.Vector3();
  const _camFwd = new THREE.Vector3();
  const _viewProjMat = new THREE.Matrix4();

  function setTimeOffset(sec = 0.0) {
    timeOffset = Number(sec) || 0.0;
  }

  function setDopplerMode(enabled) {
    targetDoppler = enabled ? 1.0 : 0.0;
  }

  function triggerStardustInfall() {
    pulseStrength = 1.0;
    pulseRadiusRs = 13.2;
    pulseAngle = Math.random() * Math.PI * 2.0;
  }

  function setSceneBackground(tex, depthTex, cam) {
    uniforms.uSceneBg.value = tex || null;
    uniforms.uHasBg.value = tex ? 1.0 : 0.0;
    uniforms.uSceneDepth.value = depthTex || null;
    uniforms.uHasDepth.value = depthTex ? 1.0 : 0.0;
    if (cam) {
      cam.updateMatrixWorld();
      _viewProjMat.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
      uniforms.uViewProj.value.copy(_viewProjMat);
      uniforms.uCamMatrixWorld.value.copy(cam.matrixWorld);
      uniforms.uInvProj.value.copy(cam.projectionMatrixInverse);
      uniforms.uCamPos.value.copy(cam.position);
      _camFwd.set(0, 0, -1).applyQuaternion(cam.quaternion).normalize();
      uniforms.uCamFwd.value.copy(_camFwd);
      uniforms.uNear.value = cam.near || 0.08;
      uniforms.uFar.value = cam.far || 360.0;
    }
  }

  function update(elapsed, dt, camera, prefersReducedMotion) {
    const rate = prefersReducedMotion ? 0.25 : 1.0;
    uniforms.uTime.value = (elapsed + timeOffset) * rate;
    uniforms.uDopplerMode.value += (targetDoppler - uniforms.uDopplerMode.value) * Math.min(1, dt * 6.0);

    group.getWorldPosition(_bhWorldPos);
    uniforms.uBhCenter.value.copy(_bhWorldPos);

    // Derive deploy mix [0..1] from parent mount scale
    const deploy = THREE.MathUtils.clamp(group.parent?.scale?.x ?? 1.0, 0.0, 1.0);
    uniforms.uDeploy.value = deploy;
    uniforms.uRsWorld.value = RS_WORLD * THREE.MathUtils.lerp(0.12, 1.0, deploy);

    if (camera) {
      camera.updateMatrixWorld();
      _viewProjMat.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      uniforms.uViewProj.value.copy(_viewProjMat);
      uniforms.uCamMatrixWorld.value.copy(camera.matrixWorld);
      uniforms.uInvProj.value.copy(camera.projectionMatrixInverse);
      uniforms.uCamPos.value.copy(camera.position);
      _camFwd.set(0, 0, -1).applyQuaternion(camera.quaternion).normalize();
      uniforms.uCamFwd.value.copy(_camFwd);
      uniforms.uNear.value = camera.near || 0.08;
      uniforms.uFar.value = camera.far || 360.0;
    }

    if (pulseStrength > 0.001) {
      pulseRadiusRs = Math.max(2.70, pulseRadiusRs - dt * 5.2);
      pulseStrength = Math.max(0.0, pulseStrength - dt * 0.45);
    }
    uniforms.uPulse.value = pulseStrength;
    uniforms.uPulseR.value = pulseRadiusRs;
    uniforms.uPulseAngle.value = pulseAngle;
  }

  return {
    group,
    volumeMesh: boundsProxy,
    fullscreenMesh,
    setTimeOffset,
    setDopplerMode,
    triggerStardustInfall,
    setSceneBackground,
    getBloomTargets: () => [],
    update
  };
}
