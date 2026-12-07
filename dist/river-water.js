/**
 * v4.0 Phase 4 — Jiangnan Night Canal Shader & Real Planar Reflector
 * Replaces periodic sine swells with Dual-Layer Anisotropic Domain-Warped FBM ripples
 * and renders a real-time HalfFloat planar mirror pass reflected across the canal water plane.
 */
import * as THREE from './vendor/three/three.module.js';

const _camWorldPos = new THREE.Vector3();
const _camWorldQuat = new THREE.Quaternion();
const _lookTarget = new THREE.Vector3();
const _virtPos = new THREE.Vector3();
const _virtTarget = new THREE.Vector3();
const _virtUp = new THREE.Vector3();
const _waterCenter = new THREE.Vector3();
const _planeNormal = new THREE.Vector3(0, 1, 0);
const _clipPlane = new THREE.Plane();
const _clipVec = new THREE.Vector4();
const _qVec = new THREE.Vector4();
const _biasMatrix = new THREE.Matrix4().set(
  0.5, 0.0, 0.0, 0.5,
  0.0, 0.5, 0.0, 0.5,
  0.0, 0.0, 0.5, 0.5,
  0.0, 0.0, 0.0, 1.0
);

export function createCanalPlanarReflector(renderer, isMobile = false) {
  const size = isMobile ? 512 : 1024;
  const renderTarget = new THREE.WebGLRenderTarget(size, size, {
    type: THREE.HalfFloatType,
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    depthBuffer: true,
    stencilBuffer: false
  });
  renderTarget.texture.generateMipmaps = false;

  const virtualCamera = new THREE.PerspectiveCamera();
  virtualCamera.matrixAutoUpdate = true;
  const textureMatrix = new THREE.Matrix4();

  function render(scene, mainCamera, waterMesh) {
    if (!renderer || !scene || !mainCamera || !waterMesh || !waterMesh.visible) return;
    waterMesh.updateWorldMatrix(true, false);
    if (!waterMesh.geometry.boundingBox) waterMesh.geometry.computeBoundingBox();
    waterMesh.geometry.boundingBox.getCenter(_waterCenter).applyMatrix4(waterMesh.matrixWorld);
    const planeY = _waterCenter.y;

    mainCamera.updateWorldMatrix(true, false);
    mainCamera.matrixWorld.decompose(_camWorldPos, _camWorldQuat, _lookTarget);
    if (_camWorldPos.y <= planeY + 0.04) return;

    _lookTarget.set(0, 0, -1).applyQuaternion(_camWorldQuat).add(_camWorldPos);
    _virtPos.set(_camWorldPos.x, 2.0 * planeY - _camWorldPos.y, _camWorldPos.z);
    _virtTarget.set(_lookTarget.x, 2.0 * planeY - _lookTarget.y, _lookTarget.z);
    _virtUp.set(0, 1, 0).applyQuaternion(_camWorldQuat);
    _virtUp.y = -_virtUp.y;

    virtualCamera.fov = mainCamera.fov;
    virtualCamera.aspect = mainCamera.aspect;
    virtualCamera.near = mainCamera.near;
    virtualCamera.far = mainCamera.far;
    virtualCamera.position.copy(_virtPos);
    virtualCamera.up.copy(_virtUp);
    virtualCamera.lookAt(_virtTarget);
    virtualCamera.updateProjectionMatrix();
    virtualCamera.updateMatrixWorld(true);

    textureMatrix.copy(_biasMatrix)
      .multiply(virtualCamera.projectionMatrix)
      .multiply(virtualCamera.matrixWorldInverse);

    // Apply Lengyel oblique near-plane clip so underwater bed & boat keels never occlude reflections
    _clipPlane.setFromNormalAndCoplanarPoint(_planeNormal, _waterCenter);
    _clipPlane.applyMatrix4(virtualCamera.matrixWorldInverse);
    _clipVec.set(_clipPlane.normal.x, _clipPlane.normal.y, _clipPlane.normal.z, _clipPlane.constant);
    const pm = virtualCamera.projectionMatrix;
    const pe = pm.elements;
    _qVec.x = (Math.sign(_clipVec.x) + pe[8]) / Math.max(1e-5, Math.abs(pe[0])) * Math.sign(pe[0] || 1);
    _qVec.y = (Math.sign(_clipVec.y) + pe[9]) / Math.max(1e-5, Math.abs(pe[5])) * Math.sign(pe[5] || 1);
    _qVec.z = -1.0;
    _qVec.w = (1.0 + pe[10]) / (pe[14] || -1e-4);
    const clipDot = _clipVec.dot(_qVec);
    if (Math.abs(clipDot) > 1e-4) {
      _clipVec.multiplyScalar(2.0 / clipDot);
      pe[2] = _clipVec.x;
      pe[6] = _clipVec.y;
      pe[10] = _clipVec.z + 1.0 - 0.004;
      pe[14] = _clipVec.w;
    }

    const prevRt = renderer.getRenderTarget();
    const prevXr = renderer.xr.enabled;
    const prevShadowAuto = renderer.shadowMap.autoUpdate;
    const prevVisible = waterMesh.visible;
    try {
      renderer.xr.enabled = false;
      renderer.shadowMap.autoUpdate = false;
      waterMesh.visible = false;
      renderer.setRenderTarget(renderTarget);
      renderer.state.buffers.depth.setMask(true);
      if (renderer.autoClear === false) renderer.clear();
      else renderer.clear(true, true, false);
      renderer.render(scene, virtualCamera);
    } finally {
      waterMesh.visible = prevVisible;
      renderer.shadowMap.autoUpdate = prevShadowAuto;
      renderer.xr.enabled = prevXr;
      renderer.setRenderTarget(prevRt);
    }
  }

  function dispose() {
    renderTarget.dispose();
  }

  return {
    texture: renderTarget.texture,
    textureMatrix,
    render,
    dispose
  };
}

export function buildMiniRiverWaterMaterial(clipPlanes = []) {
  const boatLights = Array.from({ length: 7 }, () => new THREE.Vector3(0, -100, -100));
  const wishLights = Array.from({ length: 8 }, () => new THREE.Vector4(0, 0, 0, 0));
  const ripples = Array.from({ length: 4 }, () => new THREE.Vector4(0, 0, -99, 0));

  return new THREE.ShaderMaterial({
    clipping: clipPlanes.length > 0,
    clippingPlanes: clipPlanes,
    transparent: false,
    depthWrite: true,
    uniforms: {
      uTime: { value: 0 },
      uRainAmount: { value: 0.0 },
      uBoatLights: { value: boatLights },
      uWishLights: { value: wishLights },
      uRipples: { value: ripples },
      uReflectMap: { value: null },
      uReflectMatrix: { value: new THREE.Matrix4() },
      uHasReflect: { value: 0.0 }
    },
    vertexShader: /* glsl */ `
      #include <clipping_planes_pars_vertex>
      uniform mat4 uReflectMatrix;
      varying vec3 vLocalPos;
      varying vec3 vWorldPos;
      varying vec3 vViewPos;
      varying vec4 vReflectCoord;
      void main() {
        vLocalPos = position;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vReflectCoord = uReflectMatrix * wp;
        vec4 mvPosition = viewMatrix * wp;
        vViewPos = -mvPosition.xyz;
        gl_Position = projectionMatrix * mvPosition;
        #include <clipping_planes_vertex>
      }
    `,
    fragmentShader: /* glsl */ `
      #include <clipping_planes_pars_fragment>
      uniform float uTime;
      uniform float uRainAmount;
      uniform vec3 uBoatLights[7];
      uniform vec4 uWishLights[8];
      uniform vec4 uRipples[4];
      uniform sampler2D uReflectMap;
      uniform float uHasReflect;

      varying vec3 vLocalPos;
      varying vec3 vWorldPos;
      varying vec3 vViewPos;
      varying vec4 vReflectCoord;

      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      float vnoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        float a = hash21(i);
        float b = hash21(i + vec2(1.0, 0.0));
        float c = hash21(i + vec2(0.0, 1.0));
        float d = hash21(i + vec2(1.0, 1.0));
        return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
      }

      float fbm4(vec2 p) {
        float s = 0.0;
        float a = 0.5;
        mat2 m = mat2(0.84, -0.54, 0.54, 0.84);
        for (int i = 0; i < 4; i++) {
          s += a * vnoise(p);
          p = m * p * 2.04 + vec2(13.7, 27.3);
          a *= 0.5;
        }
        return s;
      }

      // 3-scale crisp anisotropic liquid waves (no frosted glass blur) + boat V-wake ripples
      float waveHeight(vec2 xz) {
        vec2 drift1 = xz * vec2(0.92, 2.85) + vec2(0.0, -uTime * 0.28);
        vec2 warp = vec2(
          vnoise(xz * vec2(0.48, 0.78) + vec2(uTime * 0.06, -uTime * 0.16)),
          vnoise(xz * vec2(0.42, 0.72) + vec2(-uTime * 0.05, uTime * 0.12) + vec2(4.7, 9.2))
        ) - 0.5;
        float n1 = fbm4(drift1 + warp * 0.55);
        float n2 = fbm4(xz * vec2(2.65, 6.80) + vec2(uTime * 0.10, -uTime * 0.48) - warp * 0.32);
        // Fine wind-driven cross-canal capillary shimmer slicing reflections cleanly
        float cap = vnoise(xz * vec2(5.40, 15.80) + vec2(-uTime * 0.18, -uTime * 0.76) + warp * 0.40);
        float ridge = 1.0 - abs(n1 * 2.0 - 1.0);
        float h = (n1 - 0.5) * 0.032 + (ridge - 0.5) * 0.015 + (n2 - 0.5) * 0.018 + (cap - 0.5) * 0.0085;

        // Subtle Kelvin V-wake ripples trailing behind each wupeng boat hull
        for (int b = 0; b < 6; b++) {
          vec3 lp = uBoatLights[b];
          vec2 bowCenter = lp.xz - vec2(0.0, 1.35);
          vec2 rel = xz - bowCenter;
          float aft = clamp(-rel.y, 0.0, 4.2);
          float sideDist = abs(abs(rel.x) - (0.38 + aft * 0.34));
          float wakeEnv = exp(-sideDist * sideDist * 4.5) * smoothstep(0.0, 0.35, aft) * exp(-aft * 0.55);
          h += sin(aft * 9.5 - uTime * 3.8 + sideDist * 6.0) * wakeEnv * 0.009;
        }

        // Damped concentric ripples spawned when placing a floating wish lantern
        for (int i = 0; i < 4; i++) {
          vec4 rp = uRipples[i];
          if (rp.w > 0.5) {
            float age = max(0.0, uTime - rp.z);
            if (age < 3.6) {
              float d = length(xz - rp.xy);
              float radius = age * 2.6;
              float env = exp(-age * 0.95) * exp(-pow((d - radius) * 1.45, 2.0));
              h += sin((d - radius) * 6.8) * env * 0.022;
            }
          }
        }

        // Fine scattered raindrop dimple rings across the canal during Rain weather
        if (uRainAmount > 0.01) {
          vec2 r1Uv = xz * 3.8;
          vec2 r1Cell = floor(r1Uv);
          vec2 r1F = fract(r1Uv);
          float r1T = fract(uTime * 1.45 + hash21(r1Cell));
          vec2 r1Center = vec2(0.22 + 0.56 * hash21(r1Cell + 3.1), 0.22 + 0.56 * hash21(r1Cell + 7.7));
          float r1D = length(r1F - r1Center);
          float r1Rad = r1T * 0.52;
          float r1Ring = sin((r1D - r1Rad) * 28.0) * exp(-pow((r1D - r1Rad) * 6.5, 2.0)) * (1.0 - r1T);

          vec2 r2Uv = xz * 5.7 + vec2(4.1, 2.3);
          vec2 r2Cell = floor(r2Uv);
          vec2 r2F = fract(r2Uv);
          float r2T = fract(uTime * 1.95 + 0.45 + hash21(r2Cell + 19.3));
          vec2 r2Center = vec2(0.22 + 0.56 * hash21(r2Cell + 5.4), 0.22 + 0.56 * hash21(r2Cell + 11.2));
          float r2D = length(r2F - r2Center);
          float r2Rad = r2T * 0.52;
          float r2Ring = sin((r2D - r2Rad) * 28.0) * exp(-pow((r2D - r2Rad) * 6.5, 2.0)) * (1.0 - r2T);

          h += (r1Ring + r2Ring * 0.85) * 0.011 * uRainAmount;
        }
        return h;
      }

      void main() {
        #include <clipping_planes_fragment>

        vec2 xz = vLocalPos.xz;
        float eps = 0.036;
        float hC = waveHeight(xz);
        float hX = waveHeight(xz + vec2(eps, 0.0));
        float hZ = waveHeight(xz + vec2(0.0, eps));
        vec3 N = normalize(vec3((hC - hX) * 7.2, 1.0, (hC - hZ) * 6.0));

        vec3 V = normalize(cameraPosition - vWorldPos);
        float NdotV = max(0.02, dot(N, V));
        float F0 = 0.020;
        float F = F0 + (1.0 - F0) * pow(clamp(1.0 - NdotV, 0.0, 1.0), 5.0);

        // Shallow/shore granite AO + dark bridge arch shadow + boat hull waterline AO
        float edgeMask = smoothstep(7.6, 5.2, abs(xz.x));
        float bridgeBand = 1.0 - 0.62 * exp(-pow((xz.y + 91.5) * 0.34, 2.0));
        float distantMist = smoothstep(-94.0, -124.0, xz.y);

        float boatShadowAO = 1.0;
        for (int b = 0; b < 6; b++) {
          vec2 hullCenter = uBoatLights[b].xz - vec2(0.0, 1.42);
          vec2 hd = xz - hullCenter;
          float hullMask = exp(-(hd.x * hd.x) * 2.8 - (hd.y * hd.y) * 1.15);
          boatShadowAO *= (1.0 - hullMask * 0.68);
        }

        // Deep liquid indigo-jade canal bed scatter (absorbs flat look beneath boats)
        vec3 deepWater = vec3(0.005, 0.013, 0.021);
        vec3 edgeWater = vec3(0.010, 0.026, 0.034);
        vec3 bodyCol = mix(edgeWater, deepWater, edgeMask) * mix(0.64, 1.0, bridgeBand) * boatShadowAO;

        // Crisp wave-sliced planar reflection (zero frosted multi-tap blur!)
        float invW = 1.0 / max(1e-4, vReflectCoord.w);
        vec2 projUv = vReflectCoord.xy * invW;
        vec2 distort = vec2(N.x * 0.082, N.z * 0.215);
        vec2 refUv = clamp(projUv + distort, vec2(0.002), vec2(0.998));
        float uvValid = step(0.0, vReflectCoord.w)
          * smoothstep(0.0, 0.04, projUv.x) * (1.0 - smoothstep(0.96, 1.0, projUv.x))
          * smoothstep(0.0, 0.04, projUv.y) * (1.0 - smoothstep(0.96, 1.0, projUv.y));
        vec3 planarCol = texture2D(uReflectMap, refUv).rgb * uHasReflect * uvValid * mix(0.45, 1.0, boatShadowAO);

        // Moonlight fallback sky glint near far horizon
        vec3 moonDir = normalize(vec3(-0.08, 0.38, -0.92));
        vec3 R = reflect(-V, N);
        float skyGrad = clamp(R.y * 0.5 + 0.5, 0.0, 1.0);
        vec3 fallbackSky = mix(vec3(0.012, 0.024, 0.038), vec3(0.040, 0.072, 0.112), skyGrad);
        vec3 reflCol = mix(fallbackSky, planarCol * 0.96 + fallbackSky * 0.08, uHasReflect * uvValid);

        // Strong Fresnel grazing contrast: dark deep ink underfoot, liquid mirror toward far bridge
        float reflWeight = clamp(mix(0.14, 0.86, F), 0.0, 0.88) * mix(0.60, 1.0, bridgeBand);
        vec3 col = mix(bodyCol, reflCol, reflWeight);

        // Shattered crisp silver moon glints along capillary ridges
        vec3 H = normalize(V + moonDir);
        float moonSpec = pow(max(0.0, dot(N, H)), 480.0) * 0.62 * bridgeBand * boatShadowAO;
        col += vec3(0.56, 0.72, 0.94) * moonSpec * mix(0.55, 1.0, edgeMask);

        // Warm vermilion-amber dancing silk ribbons & specular water glitter from boat/eave lanterns
        for (int i = 0; i < 7; i++) {
          vec3 lp = uBoatLights[i];
          vec2 delta = xz - lp.xz;
          float dX = delta.x - N.x * 0.78;
          float dZ = delta.y - N.z * 0.95;
          float streak = exp(-(dX * dX) * 2.6 - (dZ * dZ) * 0.30);
          float specSpark = pow(smoothstep(0.04, 0.42, abs(N.x) * 0.65 + abs(N.z)), 1.6);
          float halo = exp(-dot(delta, delta) * 0.85);
          col += vec3(1.08, 0.42, 0.09) * (streak * (0.28 + 0.95 * specSpark) * 0.38 + halo * 0.15) * boatShadowAO;
        }

        // Drifting golden wish lanterns + gentle halo fading smoothly with lantern visibility
        for (int j = 0; j < 8; j++) {
          vec4 wl = uWishLights[j];
          if (wl.w > 0.01) {
            vec2 dW = xz - wl.xz;
            float wX = dW.x - N.x * 0.35;
            float wZ = dW.y - N.z * 0.42;
            float pool = exp(-(wX * wX) * 2.8 - (wZ * wZ) * 0.56);
            col += vec3(0.95, 0.48, 0.12) * pool * 0.38 * clamp(wl.w, 0.0, 1.0);
          }
        }

        // Expanding wish-lantern ripple highlight glint
        for (int k = 0; k < 4; k++) {
          vec4 rp = uRipples[k];
          if (rp.w > 0.5) {
            float age = max(0.0, uTime - rp.z);
            if (age < 3.6) {
              float d = length(xz - rp.xy);
              float crest = smoothstep(0.025, 0.20, abs(N.x) + abs(N.z));
              float ring = exp(-pow((d - age * 2.6) * 2.3, 2.0)) * exp(-age * 1.05) * crest;
              col += vec3(0.34, 0.48, 0.56) * ring * 0.14;
            }
          }
        }

        if (uRainAmount > 0.01) {
          float rainCrest = smoothstep(0.02, 0.22, abs(N.x) + abs(N.z));
          col += vec3(0.42, 0.56, 0.72) * rainCrest * uRainAmount * 0.08 * bridgeBand;
        }

        // Subtle mist fade at far north horizon (-124)
        col = mix(col, vec3(0.018, 0.032, 0.044), distantMist * 0.78);
        gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
      }
    `
  });
}

function buildLotusPetalGeometry() {
  // Curved lotus petal blade extending from base (0,0,0) upward/outward in +Y/+Z
  const geo = new THREE.BufferGeometry();
  const rows = 5;
  const cols = 2;
  const verts = [];
  const indices = [];
  for (let r = 0; r <= rows; r++) {
    const t = r / rows;
    const width = Math.sin(Math.pow(t, 0.72) * Math.PI) * 0.030 + (1.0 - t) * 0.006;
    const y = t * 0.056;
    const z = Math.sin(t * Math.PI * 0.65) * 0.016 - t * t * 0.008;
    for (let c = 0; c <= cols; c++) {
      const u = (c / cols) * 2 - 1;
      const cup = (1.0 - u * u) * 0.007 * Math.sin(t * Math.PI);
      verts.push(u * width, y, z + cup);
    }
  }
  const stride = cols + 1;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const a = r * stride + c;
      const b = a + 1;
      const d = (r + 1) * stride + c;
      const e = d + 1;
      indices.push(a, d, b, b, d, e);
    }
  }
  geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export function createMiniWishLanternMesh() {
  const g = new THREE.Group();

  // Dark carved wooden lotus leaf float base (~0.17m diameter in miniRiverMount space)
  const baseGeo = new THREE.CylinderGeometry(0.068, 0.052, 0.012, 10);
  const baseMat = new THREE.MeshStandardMaterial({
    color: 0x2a1b12,
    roughness: 0.84,
    transparent: true,
    opacity: 1.0
  });
  const base = new THREE.Mesh(baseGeo, baseMat);
  g.add(base);

  const petalGeo = buildLotusPetalGeometry();
  const outerMat = new THREE.MeshStandardMaterial({
    color: 0xffe0cb,
    emissive: new THREE.Color(0xff8a36),
    emissiveIntensity: 0.36,
    roughness: 0.52,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.94
  });
  const innerMat = new THREE.MeshStandardMaterial({
    color: 0xfff2d8,
    emissive: new THREE.Color(0xffaa44),
    emissiveIntensity: 0.72,
    roughness: 0.42,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.96
  });

  // Two staggered tiers of 6 curved lotus petals
  for (let i = 0; i < 6; i++) {
    const aOut = (i / 6) * Math.PI * 2;
    const holderOut = new THREE.Group();
    holderOut.rotation.y = aOut;
    const pOut = new THREE.Mesh(petalGeo, outerMat);
    pOut.position.set(0, 0.005, 0.036);
    pOut.rotation.x = 0.78;
    holderOut.add(pOut);
    g.add(holderOut);

    const aIn = aOut + Math.PI / 6;
    const holderIn = new THREE.Group();
    holderIn.rotation.y = aIn;
    const pIn = new THREE.Mesh(petalGeo, innerMat);
    pIn.scale.set(0.84, 0.92, 0.84);
    pIn.position.set(0, 0.009, 0.024);
    pIn.rotation.x = 0.40;
    holderIn.add(pIn);
    g.add(holderIn);
  }

  // Warm wax core & flickering teardrop candle flame
  const waxGeo = new THREE.CylinderGeometry(0.011, 0.012, 0.018, 8);
  const waxMat = new THREE.MeshStandardMaterial({
    color: 0xf7e3be,
    emissive: new THREE.Color(0xff9d3b),
    emissiveIntensity: 0.45,
    roughness: 0.60,
    transparent: true,
    opacity: 0.96
  });
  const wax = new THREE.Mesh(waxGeo, waxMat);
  wax.position.y = 0.015;
  g.add(wax);

  const flameGeo = new THREE.SphereGeometry(0.013, 10, 8);
  const flameMat = new THREE.MeshStandardMaterial({
    color: 0xfff8df,
    emissive: new THREE.Color(0xffb84c),
    emissiveIntensity: 1.55,
    roughness: 0.2,
    transparent: true,
    opacity: 0.98
  });
  const flame = new THREE.Mesh(flameGeo, flameMat);
  flame.name = 'WishLantern_Flame';
  flame.scale.set(0.82, 1.55, 0.82);
  flame.position.y = 0.036;
  g.add(flame);

  g.userData.flameMesh = flame;
  g.userData.setLanternVisual = (fade, flicker) => {
    const f = Math.max(0, Math.min(1, fade));
    const flk = 0.88 + 0.24 * flicker;
    baseMat.opacity = f;
    outerMat.opacity = 0.92 * f;
    innerMat.opacity = 0.96 * f;
    waxMat.opacity = 0.96 * f;
    flameMat.opacity = f;
    outerMat.emissiveIntensity = 0.36 * flk * f;
    innerMat.emissiveIntensity = 0.72 * flk * f;
    waxMat.emissiveIntensity = 0.45 * flk * f;
    flameMat.emissiveIntensity = 1.55 * flk * f;
  };

  return g;
}

/**
 * Dynamic world-normal snow-dusting shader injection for MeshStandardMaterial.
 * Preserves clippingPlanes and vertexColors while accumulating subtle organic snow
 * on upward-facing roof tiles, stone caps, bridge arches, and cat fur.
 */
export function applyDynamicSnowShader(mat, uSnowAmount, opts = {}) {
  if (!mat || mat.userData?.__qzSnowPatched) return mat;
  const {
    cacheKey = 'default',
    strength = 0.78,
    maxCover = 0.72,
    minNy = 0.42,
    maxNy = 0.84,
    freq = 1.8,
    tint = [0.76, 0.83, 0.94]
  } = opts;
  const tintVec = new THREE.Vector3(tint[0], tint[1], tint[2]);
  const prevOnBeforeCompile = mat.onBeforeCompile;
  mat.userData = mat.userData || {};
  mat.userData.__qzSnowPatched = true;
  mat.customProgramCacheKey = () => `qz-snow-${cacheKey}`;
  mat.onBeforeCompile = (shader, rendererRef) => {
    if (typeof prevOnBeforeCompile === 'function') {
      prevOnBeforeCompile(shader, rendererRef);
    }
    shader.uniforms.uSnowAmount = uSnowAmount;
    shader.uniforms.uSnowTint = { value: tintVec };
    shader.uniforms.uSnowParams = { value: new THREE.Vector4(strength, maxCover, minNy, maxNy) };
    shader.uniforms.uSnowFreq = { value: freq };

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>\nvarying vec3 vSnowWorldPos;\nvarying vec3 vSnowWorldNorm;`
      )
      .replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
        vSnowWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
        vec3 qzWn = mat3(modelMatrix) * objectNormal;
        vSnowWorldNorm = length(qzWn) > 1e-5 ? normalize(qzWn) : vec3(0.0, 1.0, 0.0);`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uSnowAmount;
        uniform vec3 uSnowTint;
        uniform vec4 uSnowParams;
        uniform float uSnowFreq;
        varying vec3 vSnowWorldPos;
        varying vec3 vSnowWorldNorm;
        float qzSnowH(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
        }
        float qzSnowN(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          vec2 u = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(qzSnowH(i), qzSnowH(i + vec2(1.0, 0.0)), u.x),
            mix(qzSnowH(i + vec2(0.0, 1.0)), qzSnowH(i + vec2(1.0, 1.0)), u.x),
            u.y
          );
        }`
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float qzSnN = 0.62 * qzSnowN(vSnowWorldPos.xz * uSnowFreq) + 0.38 * qzSnowN(vSnowWorldPos.xz * (uSnowFreq * 2.7) + vec2(3.1, 7.4));
        float qzSnUp = smoothstep(uSnowParams.z, uSnowParams.w, vSnowWorldNorm.y + (qzSnN - 0.5) * 0.26);
        float qzSnPatch = smoothstep(0.22, 0.78, qzSnN + vSnowWorldNorm.y * 0.35);
        float qzSnowCover = clamp(qzSnUp * qzSnPatch * uSnowAmount * uSnowParams.x, 0.0, uSnowParams.y);
        diffuseColor.rgb = mix(diffuseColor.rgb, uSnowTint, qzSnowCover);`
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor, 0.88, qzSnowCover * 0.6);`
      );
  };
  mat.needsUpdate = true;
  return mat;
}
