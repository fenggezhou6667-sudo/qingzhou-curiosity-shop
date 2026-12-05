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

      // Dual-layer anisotropic domain-warped FBM with cross-canal capillary ripples
      float waveHeight(vec2 xz) {
        vec2 drift1 = xz * vec2(0.85, 2.55) + vec2(0.0, -uTime * 0.24);
        vec2 warp = vec2(
          vnoise(xz * vec2(0.45, 0.72) + vec2(uTime * 0.06, -uTime * 0.14)),
          vnoise(xz * vec2(0.38, 0.68) + vec2(-uTime * 0.05, uTime * 0.10) + vec2(4.7, 9.2))
        ) - 0.5;
        float n1 = fbm4(drift1 + warp * 0.55);
        float n2 = fbm4(xz * vec2(2.15, 5.20) + vec2(uTime * 0.08, -uTime * 0.42) - warp * 0.30);
        float ridge = 1.0 - abs(n1 * 2.0 - 1.0);
        float h = (n1 - 0.5) * 0.028 + (ridge - 0.5) * 0.012 + (n2 - 0.5) * 0.014;

        // Damped concentric ripples spawned when placing a floating wish lantern
        for (int i = 0; i < 4; i++) {
          vec4 rp = uRipples[i];
          if (rp.w > 0.5) {
            float age = max(0.0, uTime - rp.z);
            if (age < 4.5) {
              float d = length(xz - rp.xy);
              float radius = age * 2.6;
              float env = exp(-age * 0.72) * exp(-pow((d - radius) * 0.82, 2.0));
              h += sin((d - radius) * 6.8) * env * 0.032;
            }
          }
        }
        return h;
      }

      void main() {
        #include <clipping_planes_fragment>

        vec2 xz = vLocalPos.xz;
        float eps = 0.085;
        float hC = waveHeight(xz);
        float hX = waveHeight(xz + vec2(eps, 0.0));
        float hZ = waveHeight(xz + vec2(0.0, eps));
        vec3 N = normalize(vec3((hC - hX) * 3.4, 1.0, (hC - hZ) * 2.8));

        vec3 V = normalize(cameraPosition - vWorldPos);
        float NdotV = max(0.02, dot(N, V));
        float F0 = 0.028;
        float F = F0 + (1.0 - F0) * pow(clamp(1.0 - NdotV, 0.0, 1.0), 5.0);

        // Shallow/shore granite AO + dark bridge arch shadow
        float edgeMask = smoothstep(7.6, 5.2, abs(xz.x));
        float bridgeBand = 1.0 - 0.58 * exp(-pow((xz.y + 91.5) * 0.34, 2.0));
        float distantMist = smoothstep(-94.0, -124.0, xz.y);

        // Deep indigo-jade nocturnal river bed scatter
        vec3 deepWater = vec3(0.008, 0.018, 0.026);
        vec3 edgeWater = vec3(0.014, 0.034, 0.044);
        vec3 bodyCol = mix(edgeWater, deepWater, edgeMask) * mix(0.68, 1.0, bridgeBand);

        // Real planar reflection of bridges, Huizhou gables, weeping willows, cat & glowing lanterns
        float invW = 1.0 / max(1e-4, vReflectCoord.w);
        vec2 projUv = vReflectCoord.xy * invW;
        // Horizontal wave normal distortion + stretched vertical streak perturbation
        vec2 distort = vec2(N.x * 0.048, N.z * 0.135);
        vec2 refUv = clamp(projUv + distort, vec2(0.002), vec2(0.998));
        float uvValid = step(0.0, vReflectCoord.w)
          * smoothstep(0.0, 0.04, projUv.x) * (1.0 - smoothstep(0.96, 1.0, projUv.x))
          * smoothstep(0.0, 0.04, projUv.y) * (1.0 - smoothstep(0.96, 1.0, projUv.y));
        vec3 planarRaw = texture2D(uReflectMap, refUv).rgb;
        // Multi-tap vertical anisotropic shimmer blend for liquid silk reflections
        vec3 planarTapA = texture2D(uReflectMap, clamp(refUv + vec2(0.0, 0.010), vec2(0.002), vec2(0.998))).rgb;
        vec3 planarTapB = texture2D(uReflectMap, clamp(refUv - vec2(0.0, 0.010), vec2(0.002), vec2(0.998))).rgb;
        vec3 planarCol = (planarRaw * 0.56 + planarTapA * 0.22 + planarTapB * 0.22) * uHasReflect * uvValid;

        // Moonlight fallback sky glint where planar reflection nears horizon edges
        vec3 moonDir = normalize(vec3(-0.08, 0.38, -0.92));
        vec3 R = reflect(-V, N);
        float skyGrad = clamp(R.y * 0.5 + 0.5, 0.0, 1.0);
        vec3 fallbackSky = mix(vec3(0.016, 0.032, 0.048), vec3(0.048, 0.082, 0.122), skyGrad);
        vec3 reflCol = mix(fallbackSky, planarCol * 0.94 + fallbackSky * 0.10, uHasReflect * uvValid);

        float reflWeight = clamp(mix(0.24, 0.88, F), 0.0, 0.92) * mix(0.65, 1.0, bridgeBand);
        vec3 col = mix(bodyCol, reflCol, reflWeight);

        // Moonlight specular glints along anisotropic capillary ridges (tight crisp highlight)
        vec3 H = normalize(V + moonDir);
        float moonSpec = pow(max(0.0, dot(N, H)), 320.0) * 0.34 * bridgeBand;
        col += vec3(0.52, 0.68, 0.88) * moonSpec * mix(0.55, 1.0, edgeMask);

        // Warm silk reflection ribbons from boat lanterns & eave lantern
        for (int i = 0; i < 7; i++) {
          vec3 lp = uBoatLights[i];
          vec2 delta = xz - lp.xz;
          float dX = delta.x - N.x * 0.42;
          float dZ = delta.y - N.z * 0.52;
          float streak = exp(-(dX * dX) * 2.2 - (dZ * dZ) * 0.28);
          float specMask = 0.48 + 0.52 * smoothstep(0.02, 0.30, abs(N.x) + abs(N.z));
          float halo = exp(-dot(delta, delta) * 0.72);
          col += vec3(0.86, 0.42, 0.10) * (streak * specMask * 0.34 + halo * 0.18);
        }

        // Drifting golden wish lanterns + gentle halo on nearby canal surface
        for (int j = 0; j < 8; j++) {
          vec4 wl = uWishLights[j];
          if (wl.w > 0.5) {
            vec2 dW = xz - wl.xz;
            float wX = dW.x - N.x * 0.35;
            float wZ = dW.y - N.z * 0.42;
            float pool = exp(-(wX * wX) * 2.4 - (wZ * wZ) * 0.48);
            col += vec3(0.95, 0.48, 0.12) * pool * 0.44;
          }
        }

        // Expanding wish-lantern ripple highlight glint
        for (int k = 0; k < 4; k++) {
          vec4 rp = uRipples[k];
          if (rp.w > 0.5) {
            float age = max(0.0, uTime - rp.z);
            if (age < 4.5) {
              float d = length(xz - rp.xy);
              float ring = exp(-pow((d - age * 2.6) * 1.1, 2.0)) * exp(-age * 0.72);
              col += vec3(0.45, 0.62, 0.68) * ring * 0.34;
            }
          }
        }

        // Subtle mist fade at far north horizon (-124)
        col = mix(col, vec3(0.018, 0.032, 0.044), distantMist * 0.78);
        gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
      }
    `
  });
}

export function createMiniWishLanternMesh() {
  const g = new THREE.Group();
  const baseGeo = new THREE.CylinderGeometry(0.11, 0.085, 0.026, 8);
  const baseMat = new THREE.MeshStandardMaterial({ color: 0x3a2417, roughness: 0.78 });
  const base = new THREE.Mesh(baseGeo, baseMat);
  g.add(base);

  const cupGeo = new THREE.CylinderGeometry(0.095, 0.068, 0.145, 8, 1, false);
  const cupMat = new THREE.MeshStandardMaterial({
    color: 0xffd27a,
    emissive: new THREE.Color(0xff9b34),
    emissiveIntensity: 1.85,
    roughness: 0.42
  });
  const cup = new THREE.Mesh(cupGeo, cupMat);
  cup.position.y = 0.088;
  g.add(cup);

  g.scale.setScalar(0.18);
  return g;
}
