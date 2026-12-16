import * as THREE from '../vendor/three.module.js';

// Full-viewport CRT & cinema film pipeline with seamless optical portal crossfade:
// linear HDR scene (plus optional portal destination target during dolly hand-over)
// -> soft-knee 3-tier optical phosphor halation -> barrel curve, silky drag chroma,
// radial edge-only RGB fringe, phase-locked micro-scanlines, superellipse CRT mask,
// filmic tone mapping, vignette & analog 35mm grain.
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

const BRIGHT_PASS = /* glsl */ `
uniform sampler2D tInput;
uniform vec2 texel;
uniform float threshold;
uniform float knee;
varying vec2 vUv;

void main() {
  vec3 c = max(texture2D(tInput, vUv + texel * vec2(-1.0, -1.0)).rgb, vec3(0.0));
  c += max(texture2D(tInput, vUv + texel * vec2(1.0, -1.0)).rgb, vec3(0.0));
  c += max(texture2D(tInput, vUv + texel * vec2(-1.0, 1.0)).rgb, vec3(0.0));
  c += max(texture2D(tInput, vUv + texel * vec2(1.0, 1.0)).rgb, vec3(0.0));
  c = min(c * 0.25, vec3(6.0));

  float br = max(c.r, max(c.g, c.b));
  float rq = clamp(br - threshold + knee, 0.0, 2.0 * knee);
  rq = (rq * rq) / max(4.0 * knee, 0.0001);
  float weight = max(rq, br - threshold) / max(br, 0.0001);
  gl_FragColor = vec4(c * weight, 1.0);
}`;

const DOWNSAMPLE = /* glsl */ `
uniform sampler2D tInput;
uniform vec2 texel;
varying vec2 vUv;

void main() {
  vec3 c = texture2D(tInput, vUv + texel * vec2(-1.0, -1.0)).rgb;
  c += texture2D(tInput, vUv + texel * vec2(1.0, -1.0)).rgb;
  c += texture2D(tInput, vUv + texel * vec2(-1.0, 1.0)).rgb;
  c += texture2D(tInput, vUv + texel * vec2(1.0, 1.0)).rgb;
  gl_FragColor = vec4(c * 0.25, 1.0);
}`;

const BLUR = /* glsl */ `
uniform sampler2D tInput;
uniform vec2 direction;
varying vec2 vUv;

void main() {
  vec3 color = texture2D(tInput, vUv).rgb * 0.2270270270;
  color += texture2D(tInput, vUv + direction * 1.3846153846).rgb * 0.3162162162;
  color += texture2D(tInput, vUv - direction * 1.3846153846).rgb * 0.3162162162;
  color += texture2D(tInput, vUv + direction * 3.2307692308).rgb * 0.0702702703;
  color += texture2D(tInput, vUv - direction * 3.2307692308).rgb * 0.0702702703;
  gl_FragColor = vec4(color, 1.0);
}`;

const COMPOSITE = /* glsl */ `
uniform sampler2D tScene;
uniform sampler2D tBloomTight;
uniform sampler2D tBloomMid;
uniform sampler2D tBloomWide;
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

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

vec2 curve(vec2 uv, float aspect) {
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

  vec2 centered = st - 0.5;
  float radiusSq = dot(centered * vec2(1.0, 0.85), centered * vec2(1.0, 0.85));
  vec2 abOffset = centered * (aberration * (0.24 + radiusSq * 2.6) + glitch * 0.012);
  abOffset.x += motionBlur * 0.2;

  vec3 color;
  color.r = texture2D(tScene, st + abOffset).r;
  color.g = texture2D(tScene, st).g;
  color.b = texture2D(tScene, st - abOffset).b;

  float speed = abs(motionBlur);
  if (speed > 0.001) {
    vec2 dir = vec2(motionBlur * 0.42, 0.0);
    vec3 soft = (texture2D(tScene, st + dir).rgb + texture2D(tScene, st - dir).rgb) * 0.5;
    color = mix(color, soft, clamp(speed * 13.0, 0.0, 0.3));
  }

  vec3 bTight = texture2D(tBloomTight, st).rgb;
  vec3 bMid = texture2D(tBloomMid, st).rgb;
  vec3 bWide = texture2D(tBloomWide, st).rgb;
  vec3 halation = (bTight * 0.56 + bMid * 0.32 + bWide * 0.18) * vec3(1.05, 0.99, 0.94);
  color += halation * bloom;

  if (scanlines > 0.001) {
    float lineFreq = min(resolution.y * 0.5, 420.0);
    float scan = 0.5 + 0.5 * sin(st.y * lineFreq * 6.2831853);
    color *= 1.0 - scanlines * (1.0 - scan) * 0.062;
  }

  float wave = fract(uv.y * 0.55 - time * 0.055);
  color *= 1.0 + roll * smoothstep(0.0, 0.05, wave) * (1.0 - smoothstep(0.05, 0.22, wave));

  if (frame > 0.02) {
    vec2 edgeDist = min(st, 1.0 - st);
    float rim = smoothstep(0.055, 0.014, min(edgeDist.x * aspect * 0.72, edgeDist.y)) *
                (1.0 - smoothstep(0.014, 0.003, min(edgeDist.x * aspect * 0.72, edgeDist.y)));
    color += vec3(0.06, 0.08, 0.14) * rim * frame * 0.5;
  }

  float tubeMask = crtTubeMask(st, aspect, frame);
  vec2 bounds = step(vec2(0.0), st) * step(st, vec2(1.0));
  color *= tubeMask * bounds.x * bounds.y * fade;

  gl_FragColor = vec4(color, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>

  gl_FragColor.rgb = max(gl_FragColor.rgb - vec3(0.004), 0.0);

  vec2 v = vUv - 0.5;
  float edge = 1.0 - smoothstep(0.28, 0.92, length(v * vec2(0.88, 1.06)));
  gl_FragColor.rgb *= mix(1.0, edge, vignette);

  float luma = dot(gl_FragColor.rgb, vec3(0.299, 0.587, 0.114));
  float grainWeight = mix(1.12, 0.42, smoothstep(0.35, 0.95, luma));
  float n = hash(floor(vUv * resolution * 0.85) + fract(time * 11.37) * 173.0) - 0.5;
  gl_FragColor.rgb += n * grain * grainWeight * tubeMask;
}`;

export function createPost(renderer, { samples = 4 } = {}) {
  const extensions = renderer.extensions;
  const hdr = extensions.has('EXT_color_buffer_half_float') || extensions.has('EXT_color_buffer_float');
  const type = hdr ? THREE.HalfFloatType : THREE.UnsignedByteType;
  const rtOpts = { type, samples, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter };
  const sceneTarget = new THREE.WebGLRenderTarget(1, 1, rtOpts);
  const portalTarget = new THREE.WebGLRenderTarget(1, 1, rtOpts);
  const mixTarget = new THREE.WebGLRenderTarget(1, 1, {
    type,
    depthBuffer: false,
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
  });
  const bloomTargets = [0, 1, 2, 3, 4, 5].map(() => new THREE.WebGLRenderTarget(1, 1, {
    type,
    depthBuffer: false,
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
  }));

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
  const brightPass = material(BRIGHT_PASS, {
    tInput: { value: null },
    texel: { value: new THREE.Vector2() },
    threshold: { value: 0.85 },
    knee: { value: 0.35 },
  });
  const downsample = material(DOWNSAMPLE, {
    tInput: { value: null },
    texel: { value: new THREE.Vector2() },
  });
  const blur = material(BLUR, {
    tInput: { value: null },
    direction: { value: new THREE.Vector2() },
  });
  const composite = material(COMPOSITE, {
    tScene: { value: sceneTarget.texture },
    tBloomTight: { value: bloomTargets[0].texture },
    tBloomMid: { value: bloomTargets[2].texture },
    tBloomWide: { value: bloomTargets[4].texture },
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

  const pass = (shader, target) => {
    quad.material = shader;
    renderer.setRenderTarget(target);
    renderer.render(scene, camera);
  };
  const blurInPlace = (target, scratch, spread) => {
    blur.uniforms.tInput.value = target.texture;
    blur.uniforms.direction.value.set(spread / target.width, 0);
    pass(blur, scratch);
    blur.uniforms.tInput.value = scratch.texture;
    blur.uniforms.direction.value.set(0, spread / scratch.height);
    pass(blur, target);
  };

  return {
    type,
    sceneTarget,
    portalTarget,
    setSize(width, height) {
      size.width = width;
      size.height = height;
      sceneTarget.setSize(width, height);
      portalTarget.setSize(width, height);
      mixTarget.setSize(width, height);
      const scaled = (divisor) => [Math.max(1, Math.round(width / divisor)), Math.max(1, Math.round(height / divisor))];
      bloomTargets[0].setSize(...scaled(2));
      bloomTargets[1].setSize(...scaled(2));
      bloomTargets[2].setSize(...scaled(4));
      bloomTargets[3].setSize(...scaled(4));
      bloomTargets[4].setSize(...scaled(8));
      bloomTargets[5].setSize(...scaled(8));
      composite.uniforms.resolution.value.set(width, height);
    },
    render({ threshold = 0.85, knee = 0.35, portal = 0, ...settings }) {
      let activeSource = sceneTarget.texture;
      if (portal >= 0.999) {
        activeSource = portalTarget.texture;
      } else if (portal > 0.001) {
        portalBlend.uniforms.blend.value = portal;
        pass(portalBlend, mixTarget);
        activeSource = mixTarget.texture;
      }

      brightPass.uniforms.tInput.value = activeSource;
      brightPass.uniforms.texel.value.set(1 / size.width, 1 / size.height);
      brightPass.uniforms.threshold.value = threshold;
      brightPass.uniforms.knee.value = knee;
      pass(brightPass, bloomTargets[0]);
      blurInPlace(bloomTargets[0], bloomTargets[1], 1.0);

      downsample.uniforms.tInput.value = bloomTargets[0].texture;
      downsample.uniforms.texel.value.set(1 / bloomTargets[0].width, 1 / bloomTargets[0].height);
      pass(downsample, bloomTargets[2]);
      blurInPlace(bloomTargets[2], bloomTargets[3], 1.35);

      downsample.uniforms.tInput.value = bloomTargets[2].texture;
      downsample.uniforms.texel.value.set(1 / bloomTargets[2].width, 1 / bloomTargets[2].height);
      pass(downsample, bloomTargets[4]);
      blurInPlace(bloomTargets[4], bloomTargets[5], 1.75);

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
      bloomTargets.forEach((target) => target.dispose());
      [portalBlend, brightPass, downsample, blur, composite].forEach((shader) => shader.dispose());
      geometry.dispose();
    },
  };
}
