import * as THREE from '../vendor/three.module.js';
import { IGN_DITHER_GLSL } from './gpu-utils.mjs';

// Full-viewport CRT & cinema film post-processing pipeline:
// linear HDR scene (plus optional portal destination target during dolly hand-over)
// -> energy-conserving 4-octave Karis-averaged Progressive Dual-Kawase / Tent
//    optical phosphor halation (starting at 1/4 res: ~5.6x fewer bloom pixel-ops
//    and wider, cleaner cinema glow with zero ringing)
// -> barrel curve, fast single-sample path when optically flat, silky drag chroma,
//    radial edge-only RGB fringe, phase-locked micro-scanlines, superellipse CRT mask,
//    filmic tone mapping, vignette, IGN anti-banding dither & 35mm analog grain.
const VERTEX = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}`;

const PORTAL_BLEND = /* glsl */ `
uniform sampler2D tRoom;
uniform sampler2D tWork;
uniform float blend;
varying vec2 vUv;

void main() {
  // Subtle optical zoom-in on the outgoing room frame as the camera passes the bezel
  float b = smoothstep(0.0, 1.0, blend);
  vec2 roomUv = (vUv - 0.5) * mix(1.0, 0.91, b) + 0.5;
  vec3 roomCol = texture2D(tRoom, clamp(roomUv, 0.0, 1.0)).rgb;
  vec3 workCol = texture2D(tWork, vUv).rgb;
  gl_FragColor = vec4(mix(roomCol, workCol, b), 1.0);
}`;

// Karis-averaged 5-tap wide box bright-pass downsample directly to 1/4 res:
// suppresses single-pixel firefly aliasing on thin serif strokes & CRT scanlines.
const BRIGHT_DOWN = /* glsl */ `
uniform sampler2D tInput;
uniform vec2 texel;
uniform float threshold;
uniform float knee;
varying vec2 vUv;

vec3 safeSample(vec2 uv) {
  return min(max(texture2D(tInput, uv).rgb, vec3(0.0)), vec3(6.0));
}

float karisWeight(vec3 c) {
  float luma = max(c.r, max(c.g, c.b));
  return 1.0 / (1.0 + luma);
}

void main() {
  vec3 c0 = safeSample(vUv);
  vec3 c1 = safeSample(vUv + texel * vec2(-1.5, -1.5));
  vec3 c2 = safeSample(vUv + texel * vec2( 1.5, -1.5));
  vec3 c3 = safeSample(vUv + texel * vec2(-1.5,  1.5));
  vec3 c4 = safeSample(vUv + texel * vec2( 1.5,  1.5));

  float w0 = karisWeight(c0) * 0.5;
  float w1 = karisWeight(c1) * 0.125;
  float w2 = karisWeight(c2) * 0.125;
  float w3 = karisWeight(c3) * 0.125;
  float w4 = karisWeight(c4) * 0.125;
  vec3 c = (c0 * w0 + c1 * w1 + c2 * w2 + c3 * w3 + c4 * w4) / max(w0 + w1 + w2 + w3 + w4, 0.0001);

  float br = max(c.r, max(c.g, c.b));
  float rq = clamp(br - threshold + knee, 0.0, 2.0 * knee);
  rq = (rq * rq) / max(4.0 * knee, 0.0001);
  float weight = max(rq, br - threshold) / max(br, 0.0001);
  gl_FragColor = vec4(c * weight, 1.0);
}`;

// Dual-Kawase 5-tap downsample (energy-conserving smooth optical falloff)
const KAWASE_DOWN = /* glsl */ `
uniform sampler2D tInput;
uniform vec2 texel;
varying vec2 vUv;

void main() {
  vec3 c = texture2D(tInput, vUv).rgb * 0.5;
  c += texture2D(tInput, vUv + texel * vec2(-1.0, -1.0)).rgb * 0.125;
  c += texture2D(tInput, vUv + texel * vec2( 1.0, -1.0)).rgb * 0.125;
  c += texture2D(tInput, vUv + texel * vec2(-1.0,  1.0)).rgb * 0.125;
  c += texture2D(tInput, vUv + texel * vec2( 1.0,  1.0)).rgb * 0.125;
  gl_FragColor = vec4(c, 1.0);
}`;

// Jimenez 9-tap Tent upsample combined with the higher-resolution pyramid octave
const TENT_UP_ADD = /* glsl */ `
uniform sampler2D tLow;
uniform sampler2D tHigh;
uniform vec2 texel;
uniform float lowWeight;
uniform float highWeight;
varying vec2 vUv;

void main() {
  vec4 d = texel.xyxy * vec4(1.0, 1.0, -1.0, 0.0);
  vec3 s = texture2D(tLow, vUv - d.xy).rgb;
  s += texture2D(tLow, vUv - d.wy).rgb * 2.0;
  s += texture2D(tLow, vUv - d.zy).rgb;
  s += texture2D(tLow, vUv + d.zw).rgb * 2.0;
  s += texture2D(tLow, vUv).rgb * 4.0;
  s += texture2D(tLow, vUv + d.xw).rgb * 2.0;
  s += texture2D(tLow, vUv + d.zy).rgb;
  s += texture2D(tLow, vUv + d.wy).rgb * 2.0;
  s += texture2D(tLow, vUv + d.xy).rgb;
  vec3 up = s * (1.0 / 16.0);
  vec3 hi = texture2D(tHigh, vUv).rgb;
  gl_FragColor = vec4(hi * highWeight + up * lowWeight, 1.0);
}`;

const COMPOSITE = /* glsl */ `
uniform sampler2D tScene;
uniform sampler2D tBloom;
uniform vec2 resolution;
uniform float time;
uniform float distortion;
uniform float aberration;
uniform float bloom;
uniform float grain;
uniform float vignette;
uniform float scanlines;
uniform float roll;
uniform float glitch;
uniform float motionBlur;
uniform float frame;
uniform float fade;
varying vec2 vUv;
${IGN_DITHER_GLSL}

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

vec2 curve(vec2 uv, float aspect) {
  if (distortion <= 0.0005 && frame <= 0.001) return uv;
  vec2 p = uv - 0.5;
  p.x *= aspect;
  float r2 = dot(p, p);
  float corner = 0.25 * (aspect * aspect + 1.0);
  p *= (1.0 + distortion * r2) / (1.0 + distortion * corner * (1.0 - frame * 0.92));
  p.x /= aspect;
  return p + 0.5;
}

float crtTubeMask(vec2 st, float aspect, float frameAmt) {
  if (frameAmt <= 0.001) return 1.0;
  vec2 p = (st - 0.5) * 2.0;
  vec2 b = vec2(0.968, 0.962);
  float radius = 0.075;
  vec2 d = abs(p) - b + vec2(radius / aspect, radius);
  d.x *= aspect;
  float dist = length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - radius;
  float hardMask = 1.0 - smoothstep(-0.018, 0.006, dist);
  return mix(1.0, hardMask, smoothstep(0.0, 1.0, frameAmt));
}

void main() {
  float aspect = resolution.x / resolution.y;
  vec2 uv = vUv;

  if (glitch > 0.001) {
    float band = floor(uv.y * 110.0);
    float jitter = hash(vec2(band, floor(time * 36.0))) - 0.5;
    uv.x += glitch * jitter * 0.032;
  }

  vec2 st = curve(uv, aspect);
  float speed = abs(motionBlur);

  vec3 color;
  if (aberration <= 0.00015 && glitch <= 0.001 && speed <= 0.001) {
    color = texture2D(tScene, st).rgb;
  } else {
    vec2 centered = st - 0.5;
    float radiusSq = dot(centered * vec2(1.0, 0.85), centered * vec2(1.0, 0.85));
    vec2 abOffset = centered * (aberration * (0.24 + radiusSq * 2.6) + glitch * 0.012);
    abOffset.x += motionBlur * 0.2;

    color.r = texture2D(tScene, st + abOffset).r;
    color.g = texture2D(tScene, st).g;
    color.b = texture2D(tScene, st - abOffset).b;

    if (speed > 0.001) {
      vec2 dir = vec2(motionBlur * 0.42, 0.0);
      vec3 soft = (texture2D(tScene, st + dir).rgb + texture2D(tScene, st - dir).rgb) * 0.5;
      color = mix(color, soft, clamp(speed * 13.0, 0.0, 0.3));
    }
  }

  if (bloom > 0.001) {
    // Authentic 35mm Kodak photographic halation: warm amber-crimson scattering halo around bright highlights
    vec3 rawBloom = texture2D(tBloom, st).rgb;
    float bLuma = dot(rawBloom, vec3(0.299, 0.587, 0.114));
    vec3 halationTint = mix(vec3(1.10, 0.96, 0.88), vec3(1.04, 1.00, 0.95), smoothstep(0.05, 0.55, bLuma));
    color += rawBloom * halationTint * bloom;
  }

  if (scanlines > 0.001) {
    float lineFreq = min(resolution.y * 0.5, 420.0);
    float scan = 0.5 + 0.5 * sin(st.y * lineFreq * 6.2831853);
    color *= 1.0 - scanlines * (1.0 - scan) * 0.062;
  }

  if (roll > 0.0005) {
    float wave = fract(uv.y * 0.55 - time * 0.055);
    color *= 1.0 + roll * smoothstep(0.0, 0.05, wave) * (1.0 - smoothstep(0.05, 0.22, wave));
  }

  if (frame > 0.02) {
    vec2 edgeDist = min(st, 1.0 - st);
    float minEdge = min(edgeDist.x * aspect * 0.72, edgeDist.y);
    float rim = smoothstep(0.055, 0.014, minEdge) * (1.0 - smoothstep(0.014, 0.003, minEdge));
    color += vec3(0.065, 0.088, 0.155) * rim * frame * 0.55;
  }

  float tubeMask = crtTubeMask(st, aspect, frame);
  vec2 bounds = step(vec2(0.0), st) * step(st, vec2(1.0));
  color *= tubeMask * bounds.x * bounds.y * fade;

  gl_FragColor = vec4(color, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>

  // Subtle 35mm velvety shadow polish + gentle highlight roll-off (preserves pure blacks & creamy crests)
  gl_FragColor.rgb = max(gl_FragColor.rgb - vec3(0.0032), 0.0);
  gl_FragColor.rgb = mix(gl_FragColor.rgb, gl_FragColor.rgb * gl_FragColor.rgb * (3.0 - 2.0 * gl_FragColor.rgb), 0.065);

  vec2 v = vUv - 0.5;
  float edge = 1.0 - smoothstep(0.28, 0.92, length(v * vec2(0.88, 1.06)));
  gl_FragColor.rgb *= mix(1.0, edge, vignette);

  float luma = dot(gl_FragColor.rgb, vec3(0.299, 0.587, 0.114));
  float grainWeight = mix(1.08, 0.38, smoothstep(0.35, 0.95, luma));
  float phase = fract(time * 11.37) * 64.0;
  float n1 = ignDither(gl_FragCoord.xy, phase);
  float n2 = ignDither(gl_FragCoord.yx + vec2(13.7, 29.3), phase + 17.0);
  // Triangular-PDF film grain + 8-bit shadow anti-banding dither (zero gradient steps!)
  float triNoise = n1 + n2 - 1.0;
  gl_FragColor.rgb += triNoise * (grain * 0.58 * grainWeight * tubeMask + (1.0 / 255.0));
}`;

export function createPost(renderer, { samples = 4, bloomLevels = 4 } = {}) {
  const levels = bloomLevels === 3 ? 3 : 4;
  const extensions = renderer.extensions;
  const hdr = extensions.has('EXT_color_buffer_half_float') || extensions.has('EXT_color_buffer_float');
  const type = hdr ? THREE.HalfFloatType : THREE.UnsignedByteType;
  const sceneTarget = new THREE.WebGLRenderTarget(1, 1, {
    type,
    samples,
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
  });
  // portalTarget is only used during the brief 0.3s optical crossfade (samples: 0 saves
  // ~260MB of MSAA VRAM and an entire resolve pass; steady-state Work renders into sceneTarget!).
  const portalTarget = new THREE.WebGLRenderTarget(1, 1, {
    type,
    samples: 0,
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
  });
  const mixTarget = new THREE.WebGLRenderTarget(1, 1, {
    type,
    depthBuffer: false,
    stencilBuffer: false,
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
  });

  const makeBloomRt = () => new THREE.WebGLRenderTarget(1, 1, {
    type,
    depthBuffer: false,
    stencilBuffer: false,
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
  });
  // Downsample pyramid: 1/4, 1/8, 1/16 (, 1/32 when levels === 4)
  const downTargets = Array.from({ length: levels }, makeBloomRt);
  // Upsample pyramid: (1/16,) 1/8, 1/4
  const upTargets = Array.from({ length: levels - 1 }, makeBloomRt);
  const finalBloomTarget = upTargets[upTargets.length - 1];

  const material = (fragmentShader, uniforms, toneMapped = false) => new THREE.ShaderMaterial({
    vertexShader: VERTEX,
    fragmentShader,
    uniforms,
    depthTest: false,
    depthWrite: false,
    toneMapped,
  });

  const portalBlend = material(PORTAL_BLEND, {
    tRoom: { value: sceneTarget.texture },
    tWork: { value: portalTarget.texture },
    blend: { value: 0 },
  });
  const brightDown = material(BRIGHT_DOWN, {
    tInput: { value: null },
    texel: { value: new THREE.Vector2() },
    threshold: { value: 0.85 },
    knee: { value: 0.35 },
  });
  const kawaseDown = material(KAWASE_DOWN, {
    tInput: { value: null },
    texel: { value: new THREE.Vector2() },
  });
  const tentUpAdd = material(TENT_UP_ADD, {
    tLow: { value: null },
    tHigh: { value: null },
    texel: { value: new THREE.Vector2() },
    lowWeight: { value: 1 },
    highWeight: { value: 1 },
  });
  const composite = material(COMPOSITE, {
    tScene: { value: sceneTarget.texture },
    tBloom: { value: finalBloomTarget.texture },
    resolution: { value: new THREE.Vector2(1, 1) },
    time: { value: 0 },
    distortion: { value: 0.03 },
    aberration: { value: 0.0024 },
    bloom: { value: 0.55 },
    grain: { value: 0.055 },
    vignette: { value: 0.42 },
    scanlines: { value: 0.45 },
    roll: { value: 0.018 },
    glitch: { value: 0 },
    motionBlur: { value: 0 },
    frame: { value: 0 },
    fade: { value: 1 },
  }, true);

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2));
  const quad = new THREE.Mesh(geometry, composite);
  quad.frustumCulled = false;
  const scene = new THREE.Scene();
  scene.add(quad);
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const size = { width: 1, height: 1 };
  let portalAllocated = false;

  // Keep autoClear enabled so Apple Silicon & mobile TBDR GPUs use zero-bandwidth
  // MTLLoadActionClear instead of loading the prior frame's HalfFloat target from DRAM!
  const pass = (shader, target) => {
    quad.material = shader;
    renderer.setRenderTarget(target);
    renderer.render(scene, camera);
  };

  const ensurePortalTargets = () => {
    if (portalAllocated) return;
    portalAllocated = true;
    portalTarget.setSize(size.width, size.height);
    mixTarget.setSize(size.width, size.height);
  };

  const warmUp = () => {
    ensurePortalTargets();
    portalBlend.uniforms.blend.value = 0.5;
    pass(portalBlend, mixTarget);
    renderer.setRenderTarget(null);
  };

  return {
    type,
    sceneTarget,
    portalTarget,
    ensurePortalTargets,
    warmUp,
    setSize(width, height) {
      size.width = Math.max(1, width);
      size.height = Math.max(1, height);
      sceneTarget.setSize(size.width, size.height);
      if (portalAllocated) {
        portalTarget.setSize(size.width, size.height);
        mixTarget.setSize(size.width, size.height);
      }
      const scaled = (divisor) => [
        Math.max(1, Math.round(size.width / divisor)),
        Math.max(1, Math.round(size.height / divisor)),
      ];
      downTargets[0].setSize(...scaled(4));
      downTargets[1].setSize(...scaled(8));
      downTargets[2].setSize(...scaled(16));
      if (levels === 4) {
        downTargets[3].setSize(...scaled(32));
        upTargets[0].setSize(...scaled(16));
        upTargets[1].setSize(...scaled(8));
        upTargets[2].setSize(...scaled(4));
      } else {
        upTargets[0].setSize(...scaled(8));
        upTargets[1].setSize(...scaled(4));
      }
      composite.uniforms.resolution.value.set(size.width, size.height);
    },
    render({ threshold = 0.85, knee = 0.35, portal = 0, ...settings }) {
      let activeSource = sceneTarget.texture;
      if (portal >= 0.999) {
        activeSource = portalTarget.texture;
      } else if (portal > 0.001) {
        ensurePortalTargets();
        portalBlend.uniforms.blend.value = portal;
        pass(portalBlend, mixTarget);
        activeSource = mixTarget.texture;
      }

      const bloomStrength = settings.bloom ?? composite.uniforms.bloom.value;
      if (bloomStrength > 0.001) {
        // 1/4 res Karis-averaged bright-pass downsample
        brightDown.uniforms.tInput.value = activeSource;
        brightDown.uniforms.texel.value.set(1 / size.width, 1 / size.height);
        brightDown.uniforms.threshold.value = threshold;
        brightDown.uniforms.knee.value = knee;
        pass(brightDown, downTargets[0]);

        // Progressive Dual-Kawase downsample: 1/4 -> 1/8 -> 1/16 (-> 1/32 on 4K)
        for (let i = 0; i < levels - 1; i += 1) {
          const src = downTargets[i];
          kawaseDown.uniforms.tInput.value = src.texture;
          kawaseDown.uniforms.texel.value.set(1 / src.width, 1 / src.height);
          pass(kawaseDown, downTargets[i + 1]);
        }

        if (levels === 4) {
          // Progressive 9-tap Tent upsample & energy-weighted 4-octave recombination
          tentUpAdd.uniforms.tLow.value = downTargets[3].texture;
          tentUpAdd.uniforms.tHigh.value = downTargets[2].texture;
          tentUpAdd.uniforms.texel.value.set(1 / downTargets[3].width, 1 / downTargets[3].height);
          tentUpAdd.uniforms.lowWeight.value = 0.58;
          tentUpAdd.uniforms.highWeight.value = 0.62;
          pass(tentUpAdd, upTargets[0]);

          tentUpAdd.uniforms.tLow.value = upTargets[0].texture;
          tentUpAdd.uniforms.tHigh.value = downTargets[1].texture;
          tentUpAdd.uniforms.texel.value.set(1 / upTargets[0].width, 1 / upTargets[0].height);
          tentUpAdd.uniforms.lowWeight.value = 0.64;
          tentUpAdd.uniforms.highWeight.value = 0.56;
          pass(tentUpAdd, upTargets[1]);

          tentUpAdd.uniforms.tLow.value = upTargets[1].texture;
          tentUpAdd.uniforms.tHigh.value = downTargets[0].texture;
          tentUpAdd.uniforms.texel.value.set(1 / upTargets[1].width, 1 / upTargets[1].height);
          tentUpAdd.uniforms.lowWeight.value = 0.54;
          tentUpAdd.uniforms.highWeight.value = 0.48;
          pass(tentUpAdd, upTargets[2]);
        } else {
          // Fast 3-octave Dual-Kawase / wide Tent upsample (5 passes total, matching cinema radius!)
          tentUpAdd.uniforms.tLow.value = downTargets[2].texture;
          tentUpAdd.uniforms.tHigh.value = downTargets[1].texture;
          tentUpAdd.uniforms.texel.value.set(1.28 / downTargets[2].width, 1.28 / downTargets[2].height);
          tentUpAdd.uniforms.lowWeight.value = 0.72;
          tentUpAdd.uniforms.highWeight.value = 0.58;
          pass(tentUpAdd, upTargets[0]);

          tentUpAdd.uniforms.tLow.value = upTargets[0].texture;
          tentUpAdd.uniforms.tHigh.value = downTargets[0].texture;
          tentUpAdd.uniforms.texel.value.set(1.18 / upTargets[0].width, 1.18 / upTargets[0].height);
          tentUpAdd.uniforms.lowWeight.value = 0.62;
          tentUpAdd.uniforms.highWeight.value = 0.48;
          pass(tentUpAdd, upTargets[1]);
        }
      }

      composite.uniforms.tScene.value = activeSource;
      for (const [name, value] of Object.entries(settings)) {
        if (composite.uniforms[name]) composite.uniforms[name].value = value;
      }
      pass(composite, null);
    },
    dispose() {
      sceneTarget.dispose();
      portalTarget.dispose();
      mixTarget.dispose();
      downTargets.forEach((target) => target.dispose());
      upTargets.forEach((target) => target.dispose());
      [portalBlend, brightDown, kawaseDown, tentUpAdd, composite].forEach((shader) => shader.dispose());
      geometry.dispose();
    },
  };
}
