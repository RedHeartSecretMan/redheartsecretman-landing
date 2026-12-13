import * as THREE from '../vendor/three.module.js';

// Full-viewport CRT output: linear HDR scene -> two-level bloom -> barrel curve,
// RGB fringe, rolling band, tone mapping, vignette and grain. `frame` blends from a
// full-bleed view (0) to looking through the tube with dark curved edges (1).
const VERTEX = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}`;

const DOWNSAMPLE = /* glsl */ `
uniform sampler2D tInput;
uniform vec2 texel;
uniform float threshold;
varying vec2 vUv;
void main() {
  vec3 color = texture2D(tInput, vUv + texel * vec2(-1.0, -1.0)).rgb;
  color += texture2D(tInput, vUv + texel * vec2(1.0, -1.0)).rgb;
  color += texture2D(tInput, vUv + texel * vec2(-1.0, 1.0)).rgb;
  color += texture2D(tInput, vUv + texel * vec2(1.0, 1.0)).rgb;
  color *= 0.25;
  float peak = max(color.r, max(color.g, color.b));
  color *= max(peak - threshold, 0.0) / max(peak, 0.0001);
  gl_FragColor = vec4(color, 1.0);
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
uniform sampler2D tBloomNear;
uniform sampler2D tBloomFar;
uniform vec2 resolution;
uniform float time;
uniform float distortion;
uniform float aberration;
uniform float bloom;
uniform float grain;
uniform float vignette;
uniform float roll;
uniform float glitch;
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
  float corner = 0.25 * (aspect * aspect + 1.0);
  p *= (1.0 + distortion * dot(p, p)) / (1.0 + distortion * corner * (1.0 - frame));
  p.x /= aspect;
  return p + 0.5;
}

void main() {
  float aspect = resolution.x / resolution.y;
  vec2 uv = vUv;
  float band = floor(uv.y * 90.0);
  uv.x += glitch * (hash(vec2(band, floor(time * 30.0))) - 0.5) * 0.05;
  vec2 st = curve(uv, aspect);
  vec2 offset = (st - 0.5) * (aberration + glitch * 0.025);
  vec3 color;
  color.r = texture2D(tScene, st + offset).r;
  color.g = texture2D(tScene, st).g;
  color.b = texture2D(tScene, st - offset).b;
  color += (texture2D(tBloomNear, st).rgb * 0.9 + texture2D(tBloomFar, st).rgb * 0.7) * bloom;
  float wave = fract(uv.y * 0.6 - time * 0.07);
  color *= 1.0 + roll * smoothstep(0.0, 0.06, wave) * (1.0 - smoothstep(0.06, 0.24, wave));
  vec2 edges = min(st, 1.0 - st);
  edges.x *= aspect;
  color *= smoothstep(0.0, 0.002 + 0.018 * frame, min(edges.x, edges.y)) * fade;
  gl_FragColor = vec4(color, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  vec2 v = vUv - 0.5;
  float edge = 1.0 - smoothstep(0.22, 0.9, length(v * vec2(0.92, 1.1)));
  gl_FragColor.rgb *= mix(1.0, edge, vignette);
  gl_FragColor.rgb += (hash(vUv * resolution + fract(time * 7.13) * 91.0) - 0.5) * grain;
}`;

export function createPost(renderer) {
  const extensions = renderer.extensions;
  const hdr = extensions.has('EXT_color_buffer_half_float') || extensions.has('EXT_color_buffer_float');
  const type = hdr ? THREE.HalfFloatType : THREE.UnsignedByteType;
  const sceneTarget = new THREE.WebGLRenderTarget(1, 1, { type, samples: 4 });
  const bloomTargets = [0, 1, 2, 3].map(() => new THREE.WebGLRenderTarget(1, 1, { type, depthBuffer: false }));
  const material = (fragmentShader, uniforms, toneMapped = false) => new THREE.ShaderMaterial({
    vertexShader: VERTEX, fragmentShader, uniforms, depthTest: false, depthWrite: false, toneMapped,
  });
  const downsample = material(DOWNSAMPLE, {
    tInput: { value: null }, texel: { value: new THREE.Vector2() }, threshold: { value: 0.8 },
  });
  const blur = material(BLUR, { tInput: { value: null }, direction: { value: new THREE.Vector2() } });
  const composite = material(COMPOSITE, {
    tScene: { value: sceneTarget.texture },
    tBloomNear: { value: bloomTargets[0].texture },
    tBloomFar: { value: bloomTargets[2].texture },
    resolution: { value: new THREE.Vector2(1, 1) },
    time: { value: 0 },
    distortion: { value: 0.05 },
    aberration: { value: 0.0025 },
    bloom: { value: 0.6 },
    grain: { value: 0.04 },
    vignette: { value: 0.4 },
    roll: { value: 0.03 },
    glitch: { value: 0 },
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
    setSize(width, height) {
      size.width = width;
      size.height = height;
      sceneTarget.setSize(width, height);
      const scaled = (divisor) => [Math.max(1, Math.round(width / divisor)), Math.max(1, Math.round(height / divisor))];
      bloomTargets[0].setSize(...scaled(4));
      bloomTargets[1].setSize(...scaled(4));
      bloomTargets[2].setSize(...scaled(8));
      bloomTargets[3].setSize(...scaled(8));
      composite.uniforms.resolution.value.set(width, height);
    },
    // Settings are composite uniform names; `threshold` drives the bright pass.
    render({ threshold = 0.8, ...settings }) {
      downsample.uniforms.tInput.value = sceneTarget.texture;
      downsample.uniforms.texel.value.set(1 / size.width, 1 / size.height);
      downsample.uniforms.threshold.value = threshold;
      pass(downsample, bloomTargets[0]);
      blurInPlace(bloomTargets[0], bloomTargets[1], 1.2);
      downsample.uniforms.tInput.value = bloomTargets[0].texture;
      downsample.uniforms.texel.value.set(1 / bloomTargets[0].width, 1 / bloomTargets[0].height);
      downsample.uniforms.threshold.value = 0;
      pass(downsample, bloomTargets[2]);
      blurInPlace(bloomTargets[2], bloomTargets[3], 1.6);
      for (const [name, value] of Object.entries(settings)) {
        if (composite.uniforms[name]) composite.uniforms[name].value = value;
      }
      pass(composite, null);
    },
    dispose() {
      sceneTarget.dispose();
      bloomTargets.forEach((target) => target.dispose());
      [downsample, blur, composite].forEach((shader) => shader.dispose());
      geometry.dispose();
    },
  };
}
