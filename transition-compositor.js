import * as THREE from './vendor/three/three.module.js';

const MODE_INDEX = {
  radial_star_bridge: 0,
  cloud_wisps_dissolve: 1,
  doorway_iris_bloom: 2,
  gallery_vignette_dissolve: 3
};

/**
 * GPU Dual-RenderTarget Optical Transition Compositor:
 * Renders outgoing & incoming 3D scenes concurrently during short crossfade windows
 * and fuses them optically via custom GLSL shaders — ZERO opaque DOM blindspots!
 */
export function createTransitionCompositor(renderer, width = window.innerWidth, height = window.innerHeight, dpr = 1) {
  const canHalfFloat = Boolean(
    renderer?.capabilities?.isWebGL2 &&
    (renderer.extensions?.has('EXT_color_buffer_float') || renderer.extensions?.has('EXT_color_buffer_half_float'))
  );
  const rtType = canHalfFloat ? THREE.HalfFloatType : THREE.UnsignedByteType;

  const computeSize = (w, h, nextDpr) => {
    const scale = Math.min(nextDpr || 1, 1.35);
    return {
      rtW: Math.max(1, Math.round(Math.max(1, w) * scale)),
      rtH: Math.max(1, Math.round(Math.max(1, h) * scale))
    };
  };

  const makeTarget = (rtW, rtH) => new THREE.WebGLRenderTarget(rtW, rtH, {
    type: rtType,
    format: THREE.RGBAFormat,
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    depthBuffer: true,
    stencilBuffer: false
  });

  const initSz = computeSize(width, height, dpr);
  const rtFrom = makeTarget(initSz.rtW, initSz.rtH);
  const rtTo = makeTarget(initSz.rtW, initSz.rtH);

  const compScene = new THREE.Scene();
  const compCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

  const compMat = new THREE.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    transparent: false,
    toneMapped: true,
    uniforms: {
      uFromTex: { value: rtFrom.texture },
      uToTex: { value: rtTo.texture },
      uMode: { value: 0.0 },
      uMix: { value: 0.0 },
      uTime: { value: 0.0 },
      uAspect: { value: Math.max(0.25, width / Math.max(1, height)) },
      uCenter: { value: new THREE.Vector2(0.5, 0.5) },
      uIntensity: { value: 1.0 },
      uWarmTint: { value: 0.0 },
      uBloomBoost: { value: 0.35 }
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = vec4(position.xy, 0.0, 1.0);
      }
    `,
    fragmentShader: `
      uniform sampler2D uFromTex;
      uniform sampler2D uToTex;
      uniform float uMode;
      uniform float uMix;
      uniform float uTime;
      uniform float uAspect;
      uniform vec2 uCenter;
      uniform float uIntensity;
      uniform float uWarmTint;
      uniform float uBloomBoost;
      varying vec2 vUv;

      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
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

      float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.52;
        for (int i = 0; i < 4; i++) {
          v += a * noise2(p);
          p = p * 2.08 + vec2(1.7, -1.3);
          a *= 0.5;
        }
        return v;
      }

      vec3 sampleHighlightGlow(sampler2D tex, vec2 uv, float radius) {
        vec3 acc = vec3(0.0);
        float wSum = 0.0;
        for (int i = 0; i < 5; i++) {
          float ang = float(i) * 1.256637 + 0.35;
          vec2 off = (i == 0) ? vec2(0.0) : vec2(cos(ang), sin(ang)) * radius;
          vec3 s = texture2D(tex, clamp(uv + off, vec2(0.002), vec2(0.998))).rgb;
          float lum = dot(s, vec3(0.2126, 0.7152, 0.0722));
          float hi = smoothstep(0.48, 1.25, lum);
          float w = (i == 0) ? 1.4 : 1.0;
          acc += s * hi * w;
          wSum += w;
        }
        return acc / max(0.001, wSum);
      }

      vec3 sampleCircularDefocus(sampler2D tex, vec2 uv, float radius) {
        vec3 baseCol = texture2D(tex, uv).rgb;
        vec2 texelAspect = vec2(1.0 / max(0.35, uAspect), 1.0);
        vec3 acc = baseCol * 2.2;
        float wSum = 2.2;
        float rActive = step(0.0004, radius) * radius;
        // 12-tap dual-ring Vogel golden-angle bokeh disc (smooth creamy defocus, zero octagonal rings!)
        for (int i = 0; i < 12; i++) {
          float fi = float(i);
          float ang = fi * 2.3999632 + 0.35;
          float frac = sqrt((fi + 0.5) / 12.0);
          vec2 off = vec2(cos(ang), sin(ang)) * texelAspect * (rActive * frac);
          float w = mix(1.0, 0.65, frac);
          acc += texture2D(tex, clamp(uv + off, vec2(0.002), vec2(0.998))).rgb * w;
          wSum += w;
        }
        return mix(baseCol, acc / wSum, step(0.0004, radius));
      }

      vec3 sampleRadialBlur(sampler2D tex, vec2 uv, vec2 center, float strength) {
        vec3 baseCol = texture2D(tex, uv).rgb;
        vec2 dir = uv - center;
        vec3 acc = vec3(0.0);
        float sActive = step(0.0005, strength) * strength;
        for (int i = 0; i < 8; i++) {
          float f = float(i) / 7.0;
          vec2 suv = clamp(uv - dir * f * sActive, vec2(0.002), vec2(0.998));
          acc += texture2D(tex, suv).rgb;
        }
        return mix(baseCol, acc / 8.0, step(0.0005, strength));
      }

      void main() {
        float t = clamp(uMix, 0.0, 1.0);
        float sBlend = smoothstep(0.0, 1.0, t);
        float peak = sin(t * 3.14159265);
        vec2 ar = vec2(uAspect, 1.0);
        vec2 pCentered = (vUv - uCenter) * ar;
        float dCenter = length(pCentered);
        vec3 col = vec3(0.0);

        if (uMode < 0.5) {
          // Mode 0: Radial Star Bridge (Galaxy -> Horizon, or Meadow Sky -> Galaxy)
          float blurFrom = peak * 0.14 * uIntensity;
          float blurTo = (1.0 - sBlend) * 0.07 * uIntensity;
          vec3 cFrom = sampleRadialBlur(uFromTex, vUv, uCenter, blurFrom);
          vec3 cTo = sampleRadialBlur(uToTex, vUv, uCenter, blurTo);

          float irisDist = dCenter + (fbm(pCentered * 3.5 + uTime * 0.06) - 0.5) * 0.12;
          float irisMask = smoothstep(t * 1.45 - 0.36, t * 1.45 + 0.18, irisDist);
          float blendMask = mix(1.0 - sBlend, irisMask, 0.38);
          col = mix(cTo, cFrom, clamp(blendMask, 0.0, 1.0));

          // Controlled champagne-gold starlight shimmer (keeps stars & horizon crisp without blowing out!)
          vec3 hi = mix(
            sampleHighlightGlow(uFromTex, vUv, 0.009),
            sampleHighlightGlow(uToTex, vUv, 0.009),
            sBlend
          );
          float starGlow = exp(-dCenter * dCenter * mix(16.0, 5.5, peak)) * peak * 0.14 * uIntensity;
          col += hi * (uBloomBoost * (0.40 + peak * 0.45));
          col += vec3(1.0, 0.86, 0.60) * starGlow;
        } else if (uMode < 1.5) {
          // Mode 1: Cloud Wisps Dissolve (Orbital Horizon -> Sunflower Meadow)
          vec2 nUv = (vUv - 0.5) * ar * 2.8 + vec2(uTime * 0.035, -t * 0.45);
          float n = fbm(nUv) * 0.72 + fbm(nUv * 2.2 - vec2(0.0, uTime * 0.04)) * 0.28;
          float radialPart = dCenter * 0.65;
          float field = n * 0.62 + radialPart * 0.48;
          float thr = mix(-0.16, 1.22, sBlend);
          float revealTo = 1.0 - smoothstep(thr - 0.24, thr + 0.22, field);
          revealTo = mix(sBlend, revealTo, 0.55);

          vec3 cFrom = sampleCircularDefocus(uFromTex, vUv, peak * 0.003 * uIntensity);
          vec3 cTo = sampleCircularDefocus(uToTex, vUv, (1.0 - sBlend) * 0.003 * uIntensity);
          col = mix(cFrom, cTo, clamp(revealTo, 0.0, 1.0));

          // Delicate twilight wisp rim strictly along moving cloud edge
          float wispBand = clamp(revealTo * (1.0 - revealTo) * 4.0, 0.0, 1.0);
          vec3 wispTint = mix(vec3(0.42, 0.22, 0.40), vec3(0.96, 0.70, 0.46), smoothstep(0.35, 0.85, n));
          col = mix(col, max(col, wispTint * 0.64), wispBand * 0.18 * peak * uIntensity);
          col += sampleHighlightGlow(uToTex, vUv, 0.008) * uBloomBoost * 0.35;
        } else if (uMode < 2.5) {
          // Mode 2: Doorway Iris Bloom (Open Cottage Threshold -> Curiosity Room)
          float defocus = peak * 0.0062 * uIntensity;
          vec3 cFrom = sampleCircularDefocus(uFromTex, vUv, defocus * 1.05);
          vec3 cTo = sampleCircularDefocus(uToTex, vUv, defocus * 0.85);

          float edgeNoise = (fbm((vUv - uCenter) * ar * 3.0 + uTime * 0.05) - 0.5) * 0.09;
          float irisRadius = sBlend * 1.38;
          float irisTo = smoothstep(irisRadius + 0.26, irisRadius - 0.28, dCenter + edgeNoise);
          float toWeight = clamp(mix(sBlend, irisTo, 0.56), 0.0, 1.0);
          col = mix(cFrom, cTo, toWeight);

          // Luminous warm ivory-amber highlight bloom (pure glowing optics, zero muddy yellow!)
          vec3 hi = mix(
            sampleHighlightGlow(uFromTex, vUv, 0.010),
            sampleHighlightGlow(uToTex, vUv, 0.010),
            sBlend
          );
          float warmFeather = exp(-dCenter * dCenter * 2.4) * pow(max(1e-5, peak), 1.15) * 0.18 * uIntensity;
          col += hi * (uBloomBoost * (0.55 + peak * 0.90));
          col += vec3(1.0, 0.84, 0.56) * warmFeather;
        } else {
          // Mode 3: Gallery Vignette Dissolve (Symmetrical I <-> III & Clean III -> II)
          float warmGate = step(0.5, uWarmTint);
          float defocus = mix(peak * 0.0044, peak * 0.026, warmGate) * uIntensity;
          vec3 cFrom = sampleCircularDefocus(uFromTex, vUv, defocus);
          vec3 cTo = sampleCircularDefocus(uToTex, vUv, defocus);
          col = mix(cFrom, cTo, sBlend);

          vec3 hi = mix(
            sampleHighlightGlow(uFromTex, vUv, 0.008),
            sampleHighlightGlow(uToTex, vUv, 0.008),
            sBlend
          );
          col += hi * (uBloomBoost * 0.40) * (1.0 - warmGate * peak * 0.75);

          // Subtle deep midnight-indigo peripheral vignette breath harmonizing with nocturnal house
          float vigMask = smoothstep(0.18, 0.92, dCenter);
          vec3 inkCol = mix(vec3(0.018, 0.026, 0.056), vec3(0.030, 0.038, 0.070), clamp(uWarmTint, 0.0, 1.0));
          float breath = pow(max(1e-5, peak), 1.15);
          col = mix(col, inkCol, vigMask * breath * 0.56 * uIntensity);
          col *= 1.0 - breath * 0.18 * uIntensity;

          // Deep midnight-indigo threshold vestibule shadow dip during doorway crossing
          vec3 compCol = col / (1.0 + col * 0.35 * warmGate);
          vec3 vestibule = vec3(0.018, 0.024, 0.044);
          col = mix(compCol, vestibule, pow(max(1e-5, peak), 0.78) * 0.96 * uIntensity * warmGate);
        }

        col = clamp(col, vec3(0.0), vec3(6.0));
        // ACES Filmic tone mapping matching pmndrs ToneMappingMode.ACES_FILMIC seamlessly
        vec3 x = col * 0.85;
        vec3 mapped = (x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14);
        gl_FragColor = vec4(clamp(mapped, 0.0, 1.0), 1.0);
        #include <colorspace_fragment>
      }
    `
  });

  const compQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), compMat);
  compQuad.frustumCulled = false;
  compScene.add(compQuad);

  function setSize(w, h, nextDpr = dpr) {
    const { rtW, rtH } = computeSize(w, h, nextDpr);
    rtFrom.setSize(rtW, rtH);
    rtTo.setSize(rtW, rtH);
    compMat.uniforms.uAspect.value = Math.max(0.25, w / Math.max(1, h));
  }

  function renderInto(targetKey, renderFn) {
    const rt = targetKey === 'to' ? rtTo : rtFrom;
    const prevTarget = renderer.getRenderTarget();
    const prevAutoClear = renderer.autoClear;
    renderer.setRenderTarget(rt);
    renderer.autoClear = true;
    renderer.clear(true, true, true);
    renderFn();
    renderer.setRenderTarget(prevTarget);
    renderer.autoClear = prevAutoClear;
  }

  function warmUp(renderFn) {
    renderInto('from', renderFn);
    renderInto('to', renderFn);
  }

  function composite({
    mode = 'gallery_vignette_dissolve',
    mix = 0.5,
    time = 0,
    aspect = compMat.uniforms.uAspect.value,
    center = null,
    intensity = 1.0,
    warmTint = 0.0,
    bloomBoost = 0.34
  } = {}) {
    const mIdx = typeof mode === 'number' ? mode : (MODE_INDEX[mode] ?? 3);
    compMat.uniforms.uMode.value = mIdx;
    compMat.uniforms.uMix.value = Math.max(0, Math.min(1, mix));
    compMat.uniforms.uTime.value = time;
    compMat.uniforms.uAspect.value = Math.max(0.25, aspect);
    if (center) {
      compMat.uniforms.uCenter.value.set(center.x, center.y);
    } else {
      compMat.uniforms.uCenter.value.set(0.5, 0.5);
    }
    compMat.uniforms.uIntensity.value = intensity;
    compMat.uniforms.uWarmTint.value = warmTint;
    compMat.uniforms.uBloomBoost.value = bloomBoost;

    const prevTarget = renderer.getRenderTarget();
    const prevAutoClear = renderer.autoClear;
    renderer.setRenderTarget(null);
    renderer.autoClear = true;
    renderer.render(compScene, compCam);
    renderer.setRenderTarget(prevTarget);
    renderer.autoClear = prevAutoClear;
  }

  function dispose() {
    rtFrom.dispose();
    rtTo.dispose();
    compQuad.geometry.dispose();
    compMat.dispose();
  }

  return {
    rtFrom,
    rtTo,
    setSize,
    renderInto,
    warmUp,
    composite,
    dispose
  };
}
