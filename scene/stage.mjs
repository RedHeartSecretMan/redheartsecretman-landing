import * as THREE from '../vendor/three.module.js';
import { createMacintoshStation } from './macintosh.mjs';
import { createPost } from './post.mjs';
import { CARD_HEIGHT, CARD_WIDTH, paintProjectCard } from './cards.mjs';
import {
  createCanvas,
  paintContactShadow,
  paintFloorAlpha,
  paintFloorInlayMaps,
  paintFloorMaps,
  paintGlow,
  paintGradient,
  paintSprockets,
} from './textures.mjs';
import { MACHINE, MONO, SERIF, fitStack, loadFonts } from './type.mjs';
import { detectRenderQuality, gpuRendererFromGL } from './quality.mjs';
import { clamp01, coverDistance, damp, easeInOutCubic, lerp, smoothstep } from './timeline.mjs';

// One fixed WebGL stage drives the Hero Classic Macintosh studio (with live
// cycling project reels projecting physical forward CRT light across the
// keyboard & rolling foreground mist), a silky seamless optical portal dolly
// straight through the curved glass, and the floating 10-slot 35mm cinema ring.
const ROOM_FOV = 37;
const WIDE_HERO_ANCHOR_ASPECT = 1.8;
const WORK_FOV = 38;
const GLASS_ASPECT = 4 / 3;

const SLOTS = 10;
const SLOT_ANGLE = (Math.PI * 2) / SLOTS;
const FRAME_HEIGHT = 1.96;
const FRAME_WIDTH = (FRAME_HEIGHT * CARD_WIDTH) / CARD_HEIGHT;
const FRAME_GAP = 0.16;
const FILM_BORDER = 0.165;
const STRIP_HEIGHT = FRAME_HEIGHT + FILM_BORDER * 2;
const STRIP_RADIUS = (FRAME_WIDTH + FRAME_GAP) / SLOT_ANGLE;
const FRAME_ANGLE = SLOT_ANGLE * (FRAME_WIDTH / (FRAME_WIDTH + FRAME_GAP));

const BOOT_MS = 1340;
const CRT_BOOT_MS = 1520;
const REEL_INTERVAL_MS = 5200;

// Vivid physical CRT emission colors projected forward onto the inner bezel,
// mechanical keyboard, reflective dark table, and foreground floor smoke ONLY
// (rear darkroom background smoke always stays calm dark charcoal-silver!)
const PROJECT_GLOWS = {
  'vllm-oxide': { light: 0xffa454, fog: 0xff8c38 },
  'vllm-dsf-rearguard': { light: 0x6ac4ff, fog: 0x4ca8f5 },
  'dag-skill': { light: 0x52f2cc, fog: 0x36e6bc },
  'dsh-plugins': { light: 0xf2c86c, fog: 0xe6b450 },
  'agent-recipes': { light: 0xe8c9a8, fog: 0xd4b28e },
  'a-share-research-skill': { light: 0xff6e58, fog: 0xf05644 },
  'clash-pooling': { light: 0x4aeab8, fog: 0x30d8a4 },
  'any-translate': { light: 0x868eff, fog: 0x6c74ff },
  'Speckle-Transformer': { light: 0x4ef0e4, fog: 0x36ded2 },
  'Aberration-PRDCNN': { light: 0xd882ff, fog: 0xc268f5 },
};
const BOOT_PHOSPHOR_GLOW = {
  light: new THREE.Color(0xefe2d0),
  fog: new THREE.Color(0xd2c4b6),
};
const PORTAL_GLOW = {
  light: new THREE.Color(0x6e88ff),
  fog: new THREE.Color(0x4c68e8),
};

function createStudioEnvironment(renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x09080c);

  const softbox = (w, h, color, pos, rot = [0, 0, 0]) => {
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide }),
    );
    mesh.position.set(...pos);
    mesh.rotation.set(...rot);
    envScene.add(mesh);
  };

  softbox(10, 6, new THREE.Color(2.2, 1.98, 1.74), [-2.4, 6.2, 3.2], [Math.PI * 0.42, 0.25, 0]);
  softbox(6, 5, new THREE.Color(0.95, 0.86, 0.84), [-7.0, 2.2, 4.0], [0, Math.PI * 0.4, 0]);
  softbox(4, 7, new THREE.Color(0.85, 0.94, 1.55), [7.2, 2.5, -2.5], [0, -Math.PI * 0.62, 0]);
  softbox(12, 8, new THREE.Color(0.28, 0.25, 0.32), [0, -5.0, 1.0], [-Math.PI / 2, 0, 0]);

  const rt = pmrem.fromScene(envScene, 0.04);
  pmrem.dispose();
  envScene.traverse((obj) => {
    if (obj.isMesh) {
      obj.geometry.dispose();
      obj.material.dispose();
    }
  });
  return rt;
}

// ---------------------------------------------------------------------------
// Volumetric Self-Shadowed Darkroom Studio Backdrop — steady, physically
// grounded dark charcoal-silver billowing smoke clouds using exact clip-space
// UVs and singularity-free directional lighting (zero radial pinch, zero
// unnatural whole-room hue flashing when the screen content changes!).
// ---------------------------------------------------------------------------
const STUDIO_BG_VERTEX = /* glsl */ `
varying vec4 vClipPos;
void main() {
  vec4 clip = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  vClipPos = clip;
  gl_Position = clip;
}`;

// One shared volumetric darkroom smoke field sampled by the full-screen
// backdrop and every floor / rear fog stratum. Keeping one noise function,
// one domain-warp evolution and one drift vector makes the clouds billow and
// travel as a single volume.
const SMOKE_FIELD_GLSL = /* glsl */ `
float hash(vec2 p) {
  p = fract(p * vec2(127.1, 311.7));
  p += dot(p, p + 34.23);
  return fract(p.x * p.y);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
    mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  mat2 rot = mat2(0.80, 0.60, -0.60, 0.80);
  for (int i = 0; i < 5; i++) {
    v += a * noise(p);
    p = rot * p * 2.03 + vec2(1.9, 7.3);
    a *= 0.5;
  }
  return v;
}

float smokeField(vec2 p, float t) {
  vec2 drift = vec2(t * 0.036, -t * 0.015);
  vec2 q = vec2(
    fbm(p + drift),
    fbm(p + vec2(4.7, 2.3) - drift * 0.72)
  );
  vec2 r = vec2(
    fbm(p + 1.55 * q + vec2(1.4, 8.2) + drift * 0.42),
    fbm(p + 1.55 * q + vec2(6.9, 3.1) - drift * 0.32)
  );
  return fbm(p + 1.38 * r);
}

float smokeBreathe(float t) {
  return 0.93 + 0.07 * sin(t * 0.95);
}

// Shared darkroom smoke screen mapping. Applied identically in the backdrop and
// every fog layer so clouds keep the established framing while aligning exactly
// pixel-for-pixel across backdrop, rear smoke and floor strata.
vec2 backdropSmokeUv(vec2 screenUv) {
  return vec2(
    screenUv.x * 0.982 + screenUv.y * 0.051 + 0.057,
    screenUv.x * 0.002 + screenUv.y * 1.041 + 0.090
  );
}
`;

const STUDIO_BG_FRAGMENT = /* glsl */ `
uniform float time;
uniform float intensity;
varying vec4 vClipPos;
${SMOKE_FIELD_GLSL}

void main() {
  vec2 screenUv = vClipPos.xy / vClipPos.w * 0.5 + 0.5;
  vec2 uv = backdropSmokeUv(screenUv);
  vec2 p = (uv - vec2(0.5, 0.46)) * vec2(3.35, 2.25);

  // Singularity-free directional darkroom key lighting (zero radial pole anywhere!)
  vec2 keyDir = normalize(vec2(0.24, 0.86));
  float d0 = smokeField(p, time);
  float dLit = smokeField(p + keyDir * 0.26, time);

  // High-contrast sculptural billowing darkroom smoke clouds clearly visible
  // framing the Macintosh silhouette & drifting behind the headline!
  float clouds = pow(smoothstep(0.24, 0.80, d0), 1.28);
  float ridgeLit = clamp((d0 - dLit) * 3.4 + 0.44, 0.0, 1.0);

  // Framing cloud envelope: curls prominently behind & around the Macintosh
  // and through the center-mid air while deep darkroom shadows hold top corners
  vec2 dMacRing = (uv - vec2(0.64, 0.48)) * vec2(0.95, 1.20);
  float macClouds = exp(-dot(dMacRing, dMacRing) * 1.45);

  vec2 dMid = (uv - vec2(0.42, 0.44)) * vec2(0.90, 1.35);
  float midClouds = exp(-dot(dMid, dMid) * 1.65);

  // Deep pitch-darkroom shadow valleys + clearly legible warm silver-taupe smoke crests
  vec3 shadowBase = vec3(0.0032, 0.0030, 0.0040);
  vec3 smokeBody = vec3(0.052, 0.047, 0.058);
  vec3 smokeCrest = vec3(0.145, 0.132, 0.156);

  float breathe = smokeBreathe(time);
  float topDarken = smoothstep(0.98, 0.56, uv.y);

  vec3 smoke = (
    smokeBody * clouds * (0.42 + macClouds * 0.65 + midClouds * 0.55)
    + smokeCrest * clouds * ridgeLit * (macClouds * 0.88 + midClouds * 0.58)
  ) * breathe;

  vec3 col = shadowBase + smoke * (0.18 + 0.82 * topDarken) * intensity;
  gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
}`;

const FOG_VERTEX = /* glsl */ `
uniform float time;
uniform float forwardCone;
uniform vec2 meshOriginXZ;
varying vec2 vUv;
varying vec2 vWorldXZ;
varying vec4 vClipPos;

void main() {
  vUv = uv;
  vec3 pos = position;
  vec2 worldXZ = vec2(0.0);

  if (forwardCone > 0.5) {
    // True world-meter floor coordinates (PlaneGeometry rotated -PI/2 around X: z = originZ - pos.y)
    worldXZ = vec2(meshOriginXZ.x + pos.x, meshOriginXZ.y - pos.y);
    float w = sin(pos.x * 0.65 + time * 0.30) * cos(pos.y * 0.58 - time * 0.22) * 0.5 + 0.5;
    // Gentle floor-hugging ripple that never lifts the strata above the hardware base.
    pos.z += 0.004 * w;
  }

  vWorldXZ = worldXZ;
  vec4 clip = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
  vClipPos = clip;
  gl_Position = clip;
}`;

const FOG_FRAGMENT = /* glsl */ `
uniform float time;
uniform float opacity;
uniform float forwardCone;
uniform vec2 glassWorldXZ;
uniform vec2 screenFwdXZ;
uniform float crtPower;
uniform vec3 screenTint;
uniform vec3 warmColor;
uniform vec2 deviceCenterXZ;
uniform vec2 deviceRightXZ;
uniform vec2 deviceFwdXZ;
uniform float stationScale;
varying vec2 vUv;
varying vec2 vWorldXZ;
varying vec4 vClipPos;
${SMOKE_FIELD_GLSL}

void main() {
  vec2 uv = vUv;
  vec2 screenUv = vClipPos.xy / vClipPos.w * 0.5 + 0.5;
  vec2 backdropUv = backdropSmokeUv(screenUv);
  // Unified screen-space smoke coordinates shared by every fog stratum and
  // matched to the darkroom backdrop's field. Because every layer samples the
  // same evolving field at the same screen coordinate, floor mist and rear /
  // backdrop clouds are one continuous volume with identical drift and shape.
  vec2 p = (backdropUv - vec2(0.5, 0.46)) * vec2(3.35, 2.25);
  vec2 keyDir = normalize(vec2(0.24, 0.86));
  float n0 = smokeField(p, time);
  float nLit = smokeField(p + keyDir * 0.26, time);
  float ridge = clamp((n0 - nLit) * 3.4 + 0.44, 0.0, 1.0);

  // Smooth, edge-free hardware base proximity (Mac chassis, keyboard, mouse) in
  // station-local XZ. The proximity coordinates are warped by the shared drifting
  // smoke field so thick plumes lift and thin out organically around the base.
  float cloudMask = smoothstep(0.14, 0.82, n0);
  vec2 localDelta = vWorldXZ - deviceCenterXZ;
  vec2 lp = vec2(dot(localDelta, deviceRightXZ), dot(localDelta, deviceFwdXZ)) / stationScale;
  vec2 flowWarp = vec2(n0 - 0.5, nLit - 0.5) * 0.86;
  vec2 lpFlow = lp + flowWarp;
  vec2 bMac = (lpFlow - vec2(0.0, -0.02)) / vec2(0.64, 0.56);
  vec2 bKb = (lpFlow - vec2(-0.08, 0.94)) / vec2(0.82, 0.44);
  vec2 bMouse = (lpFlow - vec2(0.68, 0.86)) / vec2(0.30, 0.32);
  float rawProx = exp(-dot(bMac, bMac)) + exp(-dot(bKb, bKb)) + exp(-dot(bMouse, bMouse));
  float baseProx = 1.0 - exp(-rawProx * 1.18);
  float contactEmission = baseProx * (0.12 + 0.88 * cloudMask);

  float billows = forwardCone > 0.5
    ? (0.46 + 0.20 * cloudMask + 0.62 * contactEmission)
    : pow(smoothstep(0.24, 0.80, n0), 1.28);

  vec2 d = (uv - 0.5) * 2.0;
  float radial = 1.0 - smoothstep(0.20, 0.94, length(d * vec2(0.90, 1.04)));

  // Infinity-cove anti-clipping envelope:
  // - Floor mist fades smoothly behind the dais before meeting background clouds
  // - Rear atmospheric smoke fades strictly to zero above the floor horizon
  float coveMask = forwardCone > 0.5
    ? smoothstep(0.88, 0.50, uv.y)
    : smoothstep(0.18, 0.50, uv.y);

  // Steady, natural darkroom silver-charcoal mist base lighting (NEVER dyed wholesale by screen hue!)
  vec2 dWarm = (uv - vec2(0.48, 0.48)) * vec2(0.84, 1.08);
  float warmPool = exp(-dot(dWarm, dWarm) * 2.0);
  float breathe = smokeBreathe(time);

  // REAL PHYSICAL LOCALIZED CRT LIGHT-SCATTER:
  // Only smoke passing inside the CRT glass's forward hemisphere cone receives
  // realistic inverse-square diffuse bounce light; outside the cone, smoke stays neutral!
  float crtScatter = 0.0;
  if (forwardCone > 0.5) {
    vec2 fromGlass = vWorldXZ - glassWorldXZ;
    float distM = length(fromGlass);
    float cosAngle = dot(fromGlass / (distM + 0.001), screenFwdXZ);
    float forwardLobe = pow(max(cosAngle, 0.0), 2.25);
    float invSq = 1.0 / (1.0 + distM * distM * 0.22);
    float nearStart = smoothstep(0.65, 1.65, distM);
    crtScatter = forwardLobe * invSq * nearStart * breathe * crtPower;
  }

  vec3 neutralMist = vec3(0.013, 0.012, 0.017)
    + warmColor * (forwardCone > 0.5 ? (0.295 * (0.50 + 0.50 * warmPool)) : (0.165 * warmPool))
      * (0.45 + 0.70 * ridge);

  // Keep the upper rear smoke consistent with the backdrop's dark top corners
  float topDark = forwardCone > 0.5 ? 1.0 : (0.30 + 0.70 * smoothstep(0.98, 0.56, backdropUv.y));
  vec3 bouncedCrt = mix(warmColor, screenTint, 0.72) * crtScatter * (0.42 + 0.85 * ridge) * 0.82;
  vec3 col = (neutralMist + bouncedCrt) * topDark;

  float mistAlpha = billows * radial * coveMask * opacity
    * (0.72 + warmPool * 0.36 + crtScatter * 0.58);
  gl_FragColor = vec4(col, clamp(mistAlpha, 0.0, 0.88));
}`;

const HERO_AIR_VERTEX = /* glsl */ `
uniform float time;
uniform float silk;
uniform float uBreathAmp;
uniform float uDissolve;
uniform float uSway;
varying vec2 vUv;
varying float vSilkSlope;
varying float vSilkDepth;

void main() {
  vUv = uv;
  vec3 pos = position;

  // Delicate 3D silk-in-the-breeze ripple — swells gracefully with physical momentum on condensation arrival
  // and billows into darkroom air currents as uDissolve turns the strokes into drifting cloud mist!
  float amp = silk * uBreathAmp;
  float pin = 0.44 + 0.56 * smoothstep(0.0, 1.0, uv.x);
  float p1 = uv.x * 3.15 - time * 1.00 + uv.y * 1.48;
  float p2 = uv.y * 2.55 - time * 0.68 - uv.x * 1.18;
  float p3 = uv.x * 5.20 + uv.y * 3.40 - time * 1.38;

  float dz = (sin(p1) * 0.068 + sin(p2) * 0.034 + sin(p3) * 0.010) * pin * amp;
  float dy = (cos(p1) * 0.0088 + sin(p2) * 0.0048) * pin * amp;
  float dx = (sin(p1 + 0.65) * 0.0040 + cos(p2) * 0.0022) * pin * amp;

  // Weighted low-frequency physical momentum sway when letters finish condensing out of the clouds
  float drape = 0.52 + 0.48 * sin(uv.x * 3.14159);
  dx += uSway * 0.042 * pin;
  dy += abs(uSway) * 0.014 * drape;
  dz += uSway * 0.095 * drape;

  // Buoyant 3D cloud-mist billowing drift during air dispersion & reverse condensation
  float d = clamp(uDissolve, 0.0, 1.0);
  float drift = pow(d, 1.32);
  float billowWave = sin(uv.x * 4.4 + uv.y * 3.2 - time * 0.72);
  pos.x += dx + drift * (0.055 * (uv.x - 0.35) + 0.025 * cos(uv.y * 3.8 - time * 0.55));
  pos.y += dy + drift * (0.095 * (0.35 + uv.y) + 0.020 * billowWave);
  pos.z += dz + drift * (0.16 * billowWave + 0.05);

  vSilkSlope = (cos(p1) * 0.66 - cos(p2) * 0.36) * pin * amp + uSway * 0.35;
  vSilkDepth = dz;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
}`;

const HERO_AIR_FRAGMENT = /* glsl */ `
uniform sampler2D tMap;
uniform sampler2D tVaporStack;
uniform float time;
uniform float opacity;
uniform float motion;
uniform float uDissolve;
uniform float uBreathAmp;
uniform vec4 uNoteRect;
varying vec2 vUv;
varying float vSilkSlope;
varying float vSilkDepth;

float heroHash(vec2 p) {
  p = fract(p * vec2(127.1, 311.7));
  p += dot(p, p + 34.23);
  return fract(p.x * p.y);
}

float heroNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(heroHash(i), heroHash(i + vec2(1.0, 0.0)), u.x),
    mix(heroHash(i + vec2(0.0, 1.0)), heroHash(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

float heroFbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
  for (int i = 0; i < 4; i++) {
    v += a * heroNoise(p);
    p = rot * p * 2.03 + vec2(1.7, 9.2);
    a *= 0.5;
  }
  return v;
}

void main() {
  vec2 uv = vUv;
  float d = clamp(uDissolve, 0.0, 1.0);

  // Fast path when fully condensed at rest on Home (pure razor-sharp silk typography!)
  if (d < 0.002) {
    vec4 baseTex = texture2D(tMap, uv);
    if (baseTex.a < 0.002) discard;
    vec3 col = pow(max(baseTex.rgb, vec3(0.0001)), vec3(2.2)) * 1.14;
    float surgeGlow = 1.0 + max(0.0, uBreathAmp - 1.0) * 0.075;
    float silkLight = 1.0 + vSilkSlope * 0.095 + vSilkDepth * 0.48;
    float breathe = 1.0 + (sin(time * 1.15) * 0.040 + sin(uv.x * 4.2 - time * 1.38 + uv.y * 2.3) * 0.042) * motion * uBreathAmp;
    gl_FragColor = vec4(col * silkLight * breathe * surgeGlow, baseTex.a * opacity);
    return;
  }

  // Divergence-free 2D curl-noise wind field matching darkroom dry-ice currents.
  // Curl eddies (dPsi/dy, -dPsi/dx) swirl the dissolving strokes smoothly.
  vec2 p = uv * vec2(3.9, 2.6);
  vec2 airFlow = vec2(time * 0.115, -time * 0.068);
  float eps = 0.065;
  float psi0 = heroFbm(p + airFlow);
  float psiX = heroFbm(p + vec2(eps, 0.0) + airFlow);
  float psiY = heroFbm(p + vec2(0.0, eps) + airFlow);
  vec2 curlVel = vec2((psiY - psi0) / eps, -(psiX - psi0) / eps);

  // Domain-warped darkroom cloud density (identical aesthetic kin to FOG_FRAGMENT)
  vec2 q = vec2(psi0, heroFbm(p + vec2(4.4, 2.1) - airFlow * 0.72));
  float cloud = heroFbm(p + (q - 0.5) * 1.48 + airFlow * 0.44);
  float wisps = heroFbm(p * 1.92 - (q - 0.5) * 0.92 + airFlow * 0.85);
  float billow = smoothstep(0.16, 0.82, mix(cloud, wisps, 0.30));

  // Small-print subtitle treatment mask: keep small glyphs from shearing into an
  // out-of-focus blur ghost while giving their smoke halo enough feather to
  // dissolve organically without a rectangular cutoff at the line ends.
  vec2 noteSize = max(uNoteRect.zw - uNoteRect.xy, vec2(0.0));
  float hasNote = step(0.0001, noteSize.x * noteSize.y);
  float noteDx = max(uNoteRect.x - uv.x, uv.x - uNoteRect.z);
  float noteMaskX = 1.0 - smoothstep(0.015, 0.085, noteDx);
  float noteMaskBelow = 1.0 - smoothstep(0.015, 0.062, max(uNoteRect.y - uv.y, 0.0));
  float noteMaskAbove = 1.0 - smoothstep(0.015, 0.040, max(uv.y - uNoteRect.w, 0.0));
  float noteMask = noteMaskX * noteMaskBelow * noteMaskAbove * hasNote;

  // Spatially staggered continuous wavefront: outer/right contours begin vaporizing first
  // while inner strokes follow seamlessly behind — and condense in exact reverse!
  float waveField = (1.0 - uv.x) * 0.24 + (1.0 - uv.y) * 0.10 + cloud * 0.66;
  float localD = clamp((d * 1.56 - waveField * 0.56) / 0.94, 0.0, 1.0);
  float headM = localD * localD * (3.0 - 2.0 * localD);
  // The subtitle wavefront starts slightly earlier and runs a little longer so
  // its warm-up, glyph erosion and smoke fade flow as one unhurried transition.
  float noteLocalD = clamp((d * 1.56 - waveField * 0.56 + 0.04) / 1.10, 0.0, 1.0);
  float noteM = noteLocalD * noteLocalD * (3.0 - 2.0 * noteLocalD);
  float m = mix(headM, noteM, noteMask);

  // Continuous fluid advection along the swirling curl vortex + gentle darkroom updraft
  vec2 driftDir = curlVel * 0.024 + vec2(-0.014, 0.028);
  vec2 noteFlow = vec2(cloud - 0.5, wisps - 0.5);
  float advScale = pow(m, 1.42) * mix(1.0, 0.42, noteMask);
  vec2 expandUv = (uv - 0.5) / (1.0 + m * mix(0.11, 0.025, noteMask)) + 0.5;
  vec2 sampleUv = clamp(expandUv - driftDir * advScale + noteFlow * (0.13 * m * noteMask), 0.0, 1.0);

  // ONE continuous 4-scale Gaussian diffusion morph (ZERO two-layer swap!):
  //   k in [0..1]: crisp glyph (s0) -> soft melting vapor edge (s1, sigma=5)
  //   k in [1..2]: soft vapor (s1)  -> curling smoke ribbons (s2, sigma=16)
  //   k in [2..3]: smoke ribbon (s2)-> wide billowing darkroom cloud (s3, sigma=38)
  vec4 sharpTex = texture2D(tMap, sampleUv);
  vec3 pyramid  = texture2D(tVaporStack, sampleUv).rgb;
  // Secondary slightly advected outer-cloud sample adds genuine volumetric wispy trailing
  vec2 tailUv   = clamp(expandUv - driftDir * (advScale * 1.65) + vec2(-0.006, 0.012) * m - noteFlow * (0.055 * m * noteMask), 0.0, 1.0);
  vec3 pyramidTail = texture2D(tVaporStack, tailUv).rgb;
  float s3Tail  = pyramidTail.b;

  float s0 = sharpTex.a;
  float s1 = pyramid.r * 1.08;
  float s2 = pyramid.g * 1.18;
  float s3 = mix(pyramid.b, s3Tail, 0.45) * 1.32;

  float k = pow(m, 0.88) * 3.0;
  float w01 = smoothstep(0.0, 1.0, k);
  float w12 = smoothstep(1.0, 2.0, k);
  float w23 = smoothstep(2.0, 3.0, k);
  float continuousAlpha = mix(mix(mix(s0, s1, w01), s2, w12), s3, w23);

  // Progressively carve billowing cloud texture as ink morphs from solid (k=0) -> gaseous cloud (k>=1.6)
  float cloudSculpt = mix(1.0, 0.22 + 1.38 * pow(billow, 1.04), smoothstep(0.32, 1.95, k));
  float thinOut = 1.0 - smoothstep(0.66, 1.0, m);
  float edgePad = smoothstep(0.0, 0.075, uv.x) * smoothstep(1.0, 0.925, uv.x)
                * smoothstep(0.0, 0.075, uv.y) * smoothstep(1.0, 0.925, uv.y);
  float finalAlpha = clamp(continuousAlpha * cloudSculpt * thinOut * mix(1.0, edgePad, smoothstep(0.06, 0.36, m)), 0.0, 1.0);

  // Continuous luminance & color morph: incandescent silk ivory -> ethereal warm vapor -> darkroom silver cloud
  vec3 warmInk = vec3(0.99, 0.96, 0.92);
  vec3 inkRgb = mix(warmInk, sharpTex.rgb, smoothstep(0.05, 0.55, s0));
  vec3 crispCol = pow(max(inkRgb, vec3(0.0001)), vec3(2.2)) * 1.14;
  float surgeGlow = 1.0 + max(0.0, uBreathAmp - 1.0) * 0.075;
  float silkLight = 1.0 + vSilkSlope * 0.095 + vSilkDepth * 0.48;
  float breathe = 1.0 + (sin(time * 1.15) * 0.040 + sin(uv.x * 4.2 - time * 1.38 + uv.y * 2.3) * 0.042) * motion * uBreathAmp;
  crispCol *= silkLight * breathe * surgeGlow;

  // Subtle luminous phase-change bloom right where strokes soften into curling mist ribbons (k ~ 0.9)
  float phaseHalo = exp(-pow((k - 0.95) * 1.45, 2.0)) * 0.24;
  vec3 deepSmoke = vec3(0.46, 0.44, 0.52);
  vec3 litRidge  = vec3(0.92, 0.85, 0.78);
  vec3 smokeCol  = mix(deepSmoke, litRidge, smoothstep(0.18, 0.84, billow) * (1.0 - m * 0.34));

  vec3 col = mix(crispCol, smokeCol, smoothstep(0.28, 1.90, k)) + vec3(0.96, 0.88, 0.78) * phaseHalo * billow;

  // Small-print subtitle: erode the crisp glyph along curling smoke grain and
  // build detached bright puffs from the softer diffusion channels (avoiding the
  // widest blur channel, which turns a small single line into a horizontal bar).
  float noteNoise = smoothstep(0.16, 0.82, mix(cloud, wisps, 0.55));
  float noteErodeNoise = smoothstep(0.16, 0.82, mix(cloud, wisps, 0.24));
  float notePuff = smoothstep(0.24, 0.62, noteNoise);
  float notePuffEase = mix(0.55, 1.0, smoothstep(0.32, 0.68, m));
  float noteLate = smoothstep(0.54, 0.82, m);
  float noteErode = mix(0.66, 1.58, smoothstep(0.08, 0.94, m));
  float noteCarve = smoothstep(0.02, 0.18, m);
  float noteKeep = mix(
    1.0,
    smoothstep(noteErode - 0.18, noteErode + 0.18, s0 + noteErodeNoise * 0.45),
    noteCarve
  );
  float noteGlyph = s0 * noteKeep;
  // Keep the crisp 5px diffusion as the main smoke body early, then hand the
  // tail over to wide, noise-carved cloud puffs so no blurry glyph grid survives
  // and the wider channel never merges into a continuous grey pill.
  float noteS1 = mix(s1, pyramidTail.r * 1.08, 0.42) * 2.85;
  float noteS2 = mix(s2, pyramidTail.g * 1.18, 0.38) * 1.75;
  float noteGlyphSmoke = mix(noteS1, noteS2, w12 * 0.35) * (0.05 + 1.35 * notePuffEase * notePuff);
  float noteCloudBody = mix(s2, pyramidTail.g * 1.18, 0.45) * 2.65;
  float noteCloud = noteCloudBody * (0.03 + 1.75 * notePuff * notePuff);
  float noteSmoke = mix(noteGlyphSmoke, noteCloud, noteLate * 0.86);
  float noteBlend = smoothstep(0.08, 0.66, m);
  float noteThin = 1.0 - smoothstep(0.68, 0.99, m);
  float noteEdge = mix(1.0, edgePad, smoothstep(0.30, 0.75, m));
  float noteAlpha = clamp(mix(noteGlyph, noteSmoke, noteBlend) * noteThin * noteEdge, 0.0, 1.0);
  // Warm the dim subtitle ink continuously across the dissolve wavefront so it
  // glows into mist rather than popping to white first and fading afterward.
  float noteLift = smoothstep(0.0, 0.58, m);
  vec3 warmCrisp = pow(warmInk, vec3(2.2)) * 1.14 * silkLight * breathe * surgeGlow;
  vec3 noteCoreCol = mix(crispCol, warmCrisp, noteLift);
  vec3 noteSmokeCol = mix(vec3(0.98, 0.86, 0.74), vec3(1.24, 1.12, 0.96), smoothstep(0.16, 0.66, notePuff));
  vec3 noteCol = mix(noteCoreCol, noteSmokeCol, smoothstep(0.10, 0.68, m))
    + vec3(1.0, 0.91, 0.80) * phaseHalo * noteBlend * (0.55 + 0.45 * notePuff);

  float outAlpha = mix(finalAlpha, noteAlpha, noteMask);
  if (outAlpha < 0.002) discard;
  vec3 outCol = mix(col, noteCol, noteMask);
  gl_FragColor = vec4(outCol, outAlpha * opacity);
}`;

const CRT_MIX_VERTEX = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}`;

const CRT_MIX_FRAGMENT = /* glsl */ `
uniform sampler2D tReelCurrent;
uniform sampler2D tReelNext;
uniform sampler2D tBoot;
uniform float reelBlend;
uniform float bootOverlay;
uniform float zap;
uniform float mixWork;
uniform float crtPower;
uniform float time;
varying vec2 vUv;

float hash(vec2 p) {
  p = fract(p * vec2(234.34, 435.345));
  p += dot(p, p + 34.23);
  return fract(p.x * p.y);
}

vec2 coverUv(vec2 uv) {
  return (uv - 0.5) * 0.985 + 0.5;
}

void main() {
  vec2 uv = vUv;
  // Authentic 1984 analog CRT implosion shutdown & warm-up deflection collapse!
  float offP = clamp(1.0 - crtPower, 0.0, 1.0);
  float collapseY = smoothstep(0.0, 0.54, offP);
  float collapseX = smoothstep(0.42, 0.88, offP);
  float scaleY = max(0.008, 1.0 - collapseY * 0.992);
  float scaleX = max(0.012, 1.0 - collapseX * 0.988);
  vec2 pUv = vec2((uv.x - 0.5) / scaleX + 0.5, (uv.y - 0.5) / scaleY + 0.5);
  float inMask = step(0.0, pUv.x) * step(pUv.x, 1.0) * step(0.0, pUv.y) * step(pUv.y, 1.0);

  float jitter = (hash(vec2(floor(pUv.y * 86.0), floor(time * 32.0))) - 0.5) * zap * 0.022;
  vec2 u = clamp(pUv + vec2(jitter, 0.0), 0.0, 1.0);

  vec2 reelUv = coverUv(u);
  vec3 r0 = texture2D(tReelCurrent, reelUv).rgb;
  vec3 r1 = texture2D(tReelNext, reelUv).rgb;
  vec3 heroCol = mix(r0, r1, smoothstep(0.0, 1.0, reelBlend));

  float dyBeam = (uv.y - (0.5 + sin(time * 19.0) * 0.12)) * 28.0;
  float beamLine = exp(-(dyBeam * dyBeam)) * zap;
  heroCol += vec3(0.42, 0.48, 0.62) * beamLine;

  float fy = 1.0 - uv.y;
  vec3 cTop = vec3(0.0022, 0.0042, 0.016);
  vec3 cMid1 = vec3(0.0058, 0.0125, 0.046);
  vec3 cMid2 = vec3(0.0145, 0.0320, 0.104);
  vec3 cMid3 = vec3(0.0300, 0.0620, 0.168);
  vec3 cLow = vec3(0.0460, 0.0880, 0.215);
  vec3 portalBg = mix(cTop, cMid1, smoothstep(0.0, 0.34, fy));
  portalBg = mix(portalBg, cMid2, smoothstep(0.34, 0.68, fy));
  portalBg = mix(portalBg, cMid3, smoothstep(0.68, 0.92, fy));
  portalBg = mix(portalBg, cLow, smoothstep(0.92, 1.0, fy));

  vec3 baseCol = mix(heroCol, portalBg, smoothstep(0.0, 1.0, mixWork));
  vec3 bootCol = texture2D(tBoot, u).rgb;
  vec3 col = mix(baseCol, bootCol, bootOverlay);

  // Incandescent phosphor line & center dot flash as beam coils collapse during power-off
  float flashBoost = 1.0 + collapseY * 1.45 * (1.0 - smoothstep(0.74, 0.98, offP));
  col = col * inMask * flashBoost;
  float lineGlow = exp(-abs(uv.y - 0.5) * 85.0) * smoothstep(0.18, 0.52, offP) * (1.0 - smoothstep(0.68, 0.92, offP))
    * smoothstep(0.0, 0.08, 0.5 * scaleX - abs(uv.x - 0.5) + 0.04);
  float dotGlow = exp(-dot((uv - 0.5) * vec2(18.0, 24.0), (uv - 0.5) * vec2(18.0, 24.0)))
    * smoothstep(0.42, 0.72, offP) * (1.0 - smoothstep(0.80, 1.0, offP));
  col += vec3(1.0, 0.95, 0.88) * (lineGlow * 1.1 + dotGlow * 1.85);
  col *= (1.0 - smoothstep(0.92, 1.0, offP));

  float scan = 0.94 + 0.06 * sin(uv.y * 230.0 * 6.2831853);
  col *= scan;

  vec2 e = (uv - 0.5) * 2.0;
  float edge = 1.0 - smoothstep(0.75, 1.08, max(abs(e.x), abs(e.y)) * 0.82 + length(e) * 0.26);
  col *= mix(mix(0.24, 1.0, mixWork), 1.0, edge);

  float gx = (uv.x - 0.14) * 5.2;
  float gy = (uv.y - 0.88) * 6.4;
  float glint = exp(-(gx * gx) - (gy * gy));
  col += vec3(0.18, 0.18, 0.22) * glint * (1.0 - mixWork) * 0.08 * crtPower;

  gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
}`;

// Unified continuous cylinder-to-flat 35mm celluloid filmstrip unrolling shader:
// BOTH the perforated 35mm sprocket band AND every project exposure unroll together
// along the exact same arc-length curve so project animations stay 100% physically
// welded onto the celluloid filmstrip at every scroll depth (ZERO detached flat card!).
const FILM_UNROLL_VERTEX = /* glsl */ `
uniform float uUnroll;
uniform float uRadius;
uniform float uRadialOffset;
uniform float uTotalAngle;
varying vec2 vUv;
varying float vFogDepth;

const float PI = 3.14159265359;
const float TWO_PI = 6.28318530718;

void main() {
  vUv = uv;
  vec3 pos = position;
  if (uUnroll > 0.0005) {
    float localTheta = atan(position.x, position.z);
    float slotCenter = mod(uTotalAngle + PI, TWO_PI) - PI;
    float theta = slotCenter + localTheta;
    float k = max(0.0, 1.0 - uUnroll);
    float alpha = k * theta;
    float arcX;
    float arcZ;
    if (k > 0.001) {
      arcX = (uRadius / k) * sin(alpha);
      arcZ = uRadius - (uRadius / k) * (1.0 - cos(alpha));
    } else {
      arcX = uRadius * theta;
      arcZ = uRadius;
    }
    float px = arcX + uRadialOffset * sin(alpha);
    float pz = arcZ + uRadialOffset * cos(alpha);
    float c = cos(uTotalAngle);
    float s = sin(uTotalAngle);
    pos = vec3(px * c - pz * s, position.y, px * s + pz * c);
  }
  vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
  vFogDepth = -mvPos.z;
  gl_Position = projectionMatrix * mvPos;
}`;

const FILM_UNROLL_FRAGMENT = /* glsl */ `
uniform sampler2D tMap;
uniform vec3 uTint;
uniform vec3 uFogColor;
uniform float uFogNear;
uniform float uFogFar;
uniform float uOpacity;
uniform float uAlphaTest;
varying vec2 vUv;
varying float vFogDepth;

void main() {
  vec4 tex = texture2D(tMap, vUv);
  if (tex.a < uAlphaTest) discard;
  vec3 col = tex.rgb * uTint;
  float fogFactor = smoothstep(uFogNear, uFogFar, vFogDepth);
  col = mix(col, uFogColor, fogFactor);
  gl_FragColor = vec4(col, tex.a * uOpacity);
}`;

const withSmokeOctaves = (shader, octaves) => (
  octaves >= 5 ? shader : shader.replace(/for \(int i = 0; i < 5; i\+\+\)/g, `for (int i = 0; i < ${octaves}; i++)`)
);

const texture = (canvas, { srgb = true, sharp = false, ...options } = {}) => {
  const map = new THREE.CanvasTexture(canvas);
  if (srgb) map.colorSpace = THREE.SRGBColorSpace;
  if (sharp) {
    map.generateMipmaps = false;
    map.minFilter = THREE.LinearFilter;
    map.magFilter = THREE.LinearFilter;
  } else {
    map.anisotropy = 8;
  }
  Object.assign(map, options);
  return map;
};

function overlay(camera, map, { distance, widthFraction, anchorX = 0, anchorY = 0, fov, segX = 1, segY = 1 }) {
  const height = 2 * Math.tan((fov * Math.PI) / 360) * distance;
  const width = height * camera.aspect;
  const planeWidth = width * widthFraction;
  const planeHeight = (planeWidth * map.image.height) / map.image.width;
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1, segX, segY),
    new THREE.MeshBasicMaterial({ map, transparent: true, depthTest: false, depthWrite: false, toneMapped: false }),
  );
  mesh.renderOrder = 10;
  mesh.scale.set(planeWidth, planeHeight, 1);
  mesh.position.set(anchorX * width * 0.5, anchorY * height * 0.5, -distance);
  camera.add(mesh);
  return mesh;
}

function paintBoot(canvas, language, progress) {
  const context = canvas.getContext('2d');
  const { width, height } = canvas;
  context.fillStyle = '#060508';
  context.fillRect(0, 0, width, height);

  if (progress < 0.24) {
    const p = clamp01(progress / 0.24);
    const beamWidth = width * smoothstep(0.0, 0.55, p);
    const beamHeight = Math.max(3, height * Math.pow(Math.max(0, (p - 0.32) / 0.68), 2.2));
    const grad = context.createRadialGradient(width / 2, height / 2, 4, width / 2, height / 2, Math.max(beamWidth * 0.55, 40));
    grad.addColorStop(0, '#fff7ed');
    grad.addColorStop(0.35, 'rgba(230, 73, 59, 0.72)');
    grad.addColorStop(1, 'rgba(24, 18, 34, 0)');
    context.fillStyle = grad;
    context.fillRect((width - beamWidth) / 2, (height - beamHeight) / 2, beamWidth, beamHeight);
    return;
  }

  const calP = clamp01((progress - 0.24) / 0.66);
  const bg = context.createRadialGradient(width / 2, height / 2, height * 0.05, width / 2, height / 2, width * 0.64);
  bg.addColorStop(0, '#1c1826');
  bg.addColorStop(0.65, '#0f0d15');
  bg.addColorStop(1, '#07060a');
  context.fillStyle = bg;
  context.fillRect(0, 0, width, height);

  const bootScale = height / 800;
  context.save();
  context.translate(width / 2, height * 0.25);
  context.scale(1.25 * bootScale, 1.25 * bootScale);
  context.translate(-32, -32);
  const poly = (pts, fill) => {
    context.beginPath();
    pts.forEach(([x, y], i) => (i === 0 ? context.moveTo(x, y) : context.lineTo(x, y)));
    context.closePath();
    context.fillStyle = fill;
    context.fill();
  };
  poly([[11,10],[22,15.5],[20,22],[12.5,24.5],[15.5,18]], '#f4ede2');
  poly([[53,10],[42,15.5],[44,22],[51.5,24.5],[48.5,18]], '#f4ede2');
  poly([[11,27.5],[18,29.5],[16,35.5],[21.5,41.5],[28.5,52],[28.5,56],[16.5,44.5],[12.5,37],[15,33.5]], '#f4ede2');
  poly([[53,27.5],[46,29.5],[48,35.5],[42.5,41.5],[35.5,52],[35.5,56],[47.5,44.5],[51.5,37],[49,33.5]], '#f4ede2');
  context.fillStyle = '#f4ede2';
  context.fillRect(24.5, 14.5, 15, 3.2);
  context.fillRect(26.2, 21.2, 11.6, 3.0);
  context.fillRect(24.0, 27.8, 16, 3.2);
  context.fillRect(30.4, 14.5, 3.2, 16.5);
  poly([[19.5,33.2],[29,36.2],[26.8,39.4],[20.8,36.8]], '#e6493b');
  poly([[44.5,33.2],[35,36.2],[37.2,39.4],[43.2,36.8]], '#e6493b');
  poly([[32,40.4],[37,44.4],[32,51.2],[27,44.4]], '#e6493b');
  context.restore();

  context.textAlign = 'center';
  context.fillStyle = '#f5efe6';
  context.font = `italic 500 ${Math.round(height * 0.088)}px ${SERIF}`;
  context.fillText('WANG HAO', width / 2, height * 0.44);

  // Match optical height and weight between VT323 Latin, the version label, and CJK serif
  context.fillStyle = 'rgba(232, 224, 218, 0.82)';
  const prefix = 'MACINTOSH WH-84  //  ';
  const suffix = language === 'zh' ? '信号同步中' : 'SIGNAL LOCK';
  const monoFont = `${Math.round(height * 0.038)}px ${MONO}`;
  const cjkFont = `400 ${Math.round(height * 0.0285)}px ${MACHINE}`;
  context.textAlign = 'left';
  context.font = monoFont;
  const wPrefix = context.measureText(prefix).width;
  context.font = language === 'zh' ? cjkFont : monoFont;
  const wSuffix = context.measureText(suffix).width;
  const startX = (width - (wPrefix + wSuffix)) * 0.5;
  const subY = height * 0.52;
  context.font = monoFont;
  context.fillText(prefix, startX, subY);
  context.font = language === 'zh' ? cjkFont : monoFont;
  context.fillText(suffix, startX + wPrefix, subY);

  const barWidth = width * 0.34;
  const barX = (width - barWidth) / 2;
  const barY = height * 0.6;
  const barHeight = Math.max(16 * bootScale, height * 0.036);
  const barPad = 5 * bootScale;
  context.strokeStyle = 'rgba(245, 239, 230, 0.56)';
  context.lineWidth = 2 * bootScale;
  context.strokeRect(barX, barY, barWidth, barHeight);
  const cells = 24;
  const cell = (barWidth - barPad * 2) / cells;
  const filled = Math.round(cells * easeInOutCubic(calP));
  for (let i = 0; i < filled; i += 1) {
    context.fillStyle = i > cells - 5 ? '#e6493b' : '#f3ece2';
    context.fillRect(barX + barPad + i * cell, barY + barPad, cell * 0.68, barHeight - barPad * 2);
  }

  // Release version readout centered beneath the calibration bar.
  context.textAlign = 'center';
  context.fillStyle = 'rgba(240, 198, 162, 0.70)';
  context.font = `${Math.round(height * 0.031)}px ${MONO}`;
  context.fillText('v0.1.1  ·  REDHEARTSECRETMAN.TOP', width / 2, height * 0.705);
  context.textAlign = 'left';
}

// Iconic 1984 Classic Macintosh blinking "?" 3.5" floppy prompt displayed right
// inside the 3D CRT monitor whenever the user ejects the physical floppy diskette!
function paintInsertDisk(canvas, language, time) {
  const context = canvas.getContext('2d');
  const { width, height } = canvas;
  const s = height / 800;

  const bg = context.createRadialGradient(width / 2, height / 2, height * 0.04, width / 2, height / 2, width * 0.62);
  bg.addColorStop(0, '#181822');
  bg.addColorStop(0.65, '#0e0e14');
  bg.addColorStop(1, '#07070b');
  context.fillStyle = bg;
  context.fillRect(0, 0, width, height);

  // Sculptural 3.5" floppy icon centered inside the CRT
  const cx = width * 0.5;
  const cy = height * 0.41;
  const dw = 158 * s;
  const dh = 166 * s;
  const x0 = cx - dw * 0.5;
  const y0 = cy - dh * 0.5;
  const cut = 22 * s;

  context.save();
  context.beginPath();
  context.moveTo(x0, y0);
  context.lineTo(x0 + dw - cut, y0);
  context.lineTo(x0 + dw, y0 + cut);
  context.lineTo(x0 + dw, y0 + dh);
  context.lineTo(x0, y0 + dh);
  context.closePath();
  context.fillStyle = 'rgba(244, 237, 226, 0.08)';
  context.fill();
  context.strokeStyle = '#f2eae0';
  context.lineWidth = 4 * s;
  context.stroke();

  // Top metallic shutter cutout
  context.fillStyle = 'rgba(244, 237, 226, 0.88)';
  context.fillRect(x0 + 34 * s, y0, 88 * s, 50 * s);
  context.fillStyle = '#0e0e14';
  context.fillRect(x0 + 92 * s, y0 + 8 * s, 18 * s, 32 * s);

  // Lower white archival label area with blinking classic Mac "?" prompt
  context.strokeStyle = 'rgba(244, 237, 226, 0.65)';
  context.lineWidth = 2.5 * s;
  context.strokeRect(x0 + 22 * s, y0 + 70 * s, dw - 44 * s, 82 * s);

  const blink = Math.sin(time * 4.2) > -0.25;
  if (blink) {
    context.textAlign = 'center';
    context.fillStyle = '#e6493b';
    context.font = `700 ${Math.round(58 * s)}px ${SERIF}`;
    context.fillText('?', cx, y0 + 132 * s);
  }
  context.restore();

  context.textAlign = 'center';
  context.fillStyle = '#f4ede2';
  context.font = `${Math.round(height * 0.062)}px ${MONO}`;
  context.fillText('WORK REEL EJECTED', cx, height * 0.66);

  context.fillStyle = 'rgba(232, 224, 214, 0.78)';
  if (language === 'zh') {
    context.font = `400 ${Math.round(height * 0.044)}px ${MACHINE}`;
    context.fillText('点击弹出软盘重新载入', cx, height * 0.75);
  } else {
    context.font = `${Math.round(height * 0.048)}px ${MONO}`;
    context.fillText('CLICK DISK TO INSERT & LOAD', cx, height * 0.75);
  }
  context.textAlign = 'left';
}

export async function createStage({ canvas, reduceMotion = false, onCarouselFrame = null, onHeroProjectChange = null }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  const maxTex = renderer.capabilities.maxTextureSize || 4096;
  const gpuRenderer = gpuRendererFromGL(renderer.getContext());
  const quality = detectRenderQuality({ maxTextureSize: maxTex, gpuRenderer });
  if (canvas?.dataset) canvas.dataset.quality = quality.tier;
  const basePixelRatio = Math.min(window.devicePixelRatio || 1, quality.maxPixelRatio);
  renderer.setPixelRatio(basePixelRatio);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const post = createPost(renderer, { samples: quality.msaaSamples });
  await loadFonts();

  const disposables = [];
  const track = (value) => {
    disposables.push(value);
    return value;
  };

  const studioEnv = track(createStudioEnvironment(renderer));

  const maxAniso = Math.min(quality.anisotropy, renderer.capabilities.getMaxAnisotropy?.() || quality.anisotropy);
  const cardW = quality.cardWidth;
  const cardH = quality.cardHeight;

  // --- Boot Splash (HiDPI crisp on 4K displays, lighter on phones) -------
  const bootCanvas = createCanvas(quality.bootWidth, quality.bootHeight);
  const bootTexture = track(texture(bootCanvas, { sharp: true }));
  const bootScene = new THREE.Scene();
  const bootCamera = new THREE.OrthographicCamera(-0.5, 0.5, 0.5, -0.5, 0, 1);
  bootScene.add(new THREE.Mesh(
    track(new THREE.PlaneGeometry(1, 1)),
    track(new THREE.MeshBasicMaterial({ map: bootTexture, toneMapped: false })),
  ));

  // --- Macintosh CRT Composite Render Targets (lighter on phones) --------
  const crtGlassTarget = track(new THREE.WebGLRenderTarget(quality.crtWidth, quality.crtHeight, { colorSpace: THREE.SRGBColorSpace }));
  const blankTex = track(texture(createCanvas(4, 4)));

  const crtMixScene = new THREE.Scene();
  const crtMixCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const crtMixMat = track(new THREE.ShaderMaterial({
    vertexShader: CRT_MIX_VERTEX,
    fragmentShader: CRT_MIX_FRAGMENT,
    uniforms: {
      tReelCurrent: { value: blankTex },
      tReelNext: { value: blankTex },
      tBoot: { value: bootTexture },
      reelBlend: { value: 0 },
      bootOverlay: { value: 0 },
      zap: { value: 0 },
      mixWork: { value: 0 },
      crtPower: { value: 1 },
      time: { value: 0 },
    },
    depthTest: false,
    depthWrite: false,
  }));
  const crtMixGeo = track(new THREE.BufferGeometry());
  crtMixGeo.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  crtMixGeo.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2));
  crtMixScene.add(new THREE.Mesh(crtMixGeo, crtMixMat));

  // --- Selected Work Floating 10-Slot 35mm Cinema Ring -------------------
  const workScene = new THREE.Scene();
  workScene.fog = new THREE.Fog(0x0d1736, 7.6, 23.2);
  const workCamera = new THREE.PerspectiveCamera(WORK_FOV, GLASS_ASPECT, 0.1, 120);
  workScene.add(workCamera);

  // Diegetic in-CRT boot overlay inside Work: when waking the Macintosh from OFF
  // while gliding/scrolling through the CRT glass, the calibration bar finishes
  // seamlessly right inside the monitor and dissolves directly into the film ring!
  const workBootMat = track(new THREE.ShaderMaterial({
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = vec4(position.xy, 0.0, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D tBoot;
      uniform float uOpacity;
      varying vec2 vUv;
      void main() {
        vec3 col = texture2D(tBoot, vUv).rgb;
        gl_FragColor = vec4(col, uOpacity);
      }`,
    uniforms: {
      tBoot: { value: bootTexture },
      uOpacity: { value: 0 },
    },
    transparent: true,
    depthTest: false,
    depthWrite: false,
  }));
  const workBootQuad = new THREE.Mesh(track(new THREE.PlaneGeometry(2, 2)), workBootMat);
  workBootQuad.frustumCulled = false;
  workBootQuad.renderOrder = 50;
  workBootQuad.visible = false;
  workScene.add(workBootQuad);

  const workBackdrop = new THREE.Mesh(
    track(new THREE.PlaneGeometry(115, 72)),
    track(new THREE.MeshBasicMaterial({
      map: track(texture(paintGradient(createCanvas(8, 512), [
        [0.0, '#070a18'],
        [0.34, '#101a3b'],
        [0.68, '#263d70'],
        [0.92, '#4f6fa5'],
        [1.0, '#6a89bd'],
      ]))),
      toneMapped: false,
      depthWrite: false,
      fog: false,
    })),
  );
  workBackdrop.position.set(0, 0, -28);
  workBackdrop.renderOrder = -10;
  workScene.add(workBackdrop);

  const stripTilt = new THREE.Group();
  stripTilt.position.set(0, -0.22, 0);
  stripTilt.rotation.z = 0.155;
  stripTilt.rotation.x = 0.024;
  workScene.add(stripTilt);

  const strip = new THREE.Group();
  stripTilt.add(strip);

  const sprocketTexture = track(texture(
    paintSprockets(createCanvas(768, 256), {
      tileWidth: FRAME_WIDTH + FRAME_GAP,
      stripHeight: STRIP_HEIGHT,
      border: FILM_BORDER,
      holesPerTile: 16,
    }),
    { wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping },
  ));

  const bandSegmentGeometry = track(new THREE.CylinderGeometry(
    STRIP_RADIUS,
    STRIP_RADIUS,
    STRIP_HEIGHT,
    36,
    1,
    true,
    -SLOT_ANGLE / 2,
    SLOT_ANGLE,
  ));
  const frameGeometry = track(new THREE.CylinderGeometry(
    STRIP_RADIUS + 0.005,
    STRIP_RADIUS + 0.005,
    FRAME_HEIGHT,
    48,
    1,
    true,
    -FRAME_ANGLE / 2,
    FRAME_ANGLE,
  ));
  const backFrameGeometry = track(new THREE.CylinderGeometry(
    STRIP_RADIUS - 0.005,
    STRIP_RADIUS - 0.005,
    FRAME_HEIGHT,
    36,
    1,
    true,
    -FRAME_ANGLE / 2,
    FRAME_ANGLE,
  ));
  const FLAT_FRAME_HEIGHT = FRAME_HEIGHT;
  const FLAT_FRAME_WIDTH = FRAME_WIDTH;
  const makeFilmUnrollMat = ({ map, tint = 0xffffff, radialOffset = 0, alphaTest = 0, side = THREE.FrontSide }) => track(new THREE.ShaderMaterial({
    vertexShader: FILM_UNROLL_VERTEX,
    fragmentShader: FILM_UNROLL_FRAGMENT,
    uniforms: {
      tMap: { value: map },
      uTint: { value: new THREE.Color(tint) },
      uUnroll: { value: 0 },
      uRadius: { value: STRIP_RADIUS },
      uRadialOffset: { value: radialOffset },
      uTotalAngle: { value: 0 },
      uFogColor: { value: new THREE.Color(0x0d1736) },
      uFogNear: { value: 7.6 },
      uFogFar: { value: 20.5 },
      uOpacity: { value: 1 },
      uAlphaTest: { value: alphaTest },
    },
    transparent: false,
    depthWrite: true,
    side,
  }));

  const slots = [];
  for (let index = 0; index < SLOTS; index += 1) {
    const slotAngle = index * SLOT_ANGLE;
    const bandMaterial = makeFilmUnrollMat({
      map: sprocketTexture,
      radialOffset: 0,
      alphaTest: 0.08,
      side: THREE.DoubleSide,
    });
    const bandMesh = new THREE.Mesh(bandSegmentGeometry, bandMaterial);
    bandMesh.rotation.y = slotAngle;
    bandMesh.frustumCulled = false;
    strip.add(bandMesh);

    const material = makeFilmUnrollMat({
      map: blankTex,
      radialOffset: 0.005,
      side: THREE.FrontSide,
    });
    const mesh = new THREE.Mesh(frameGeometry, material);
    mesh.rotation.y = slotAngle;
    mesh.frustumCulled = false;
    strip.add(mesh);

    const backMaterial = makeFilmUnrollMat({
      map: blankTex,
      tint: 0x8ea2cf,
      radialOffset: -0.005,
      side: THREE.BackSide,
    });
    const backMesh = new THREE.Mesh(backFrameGeometry, backMaterial);
    backMesh.rotation.y = slotAngle;
    backMesh.frustumCulled = false;
    strip.add(backMesh);

    slots.push({ slotAngle, bandMesh, bandMaterial, mesh, material, backMesh, backMaterial });
  }

  // --- Hero Warm Dark Studio Room + Dynamic Color-Projected Atmosphere ---
  const roomScene = new THREE.Scene();
  roomScene.background = new THREE.Color(0x07070a);
  roomScene.environment = studioEnv.texture;
  const camera = new THREE.PerspectiveCamera(ROOM_FOV, 1, 0.05, 160);
  roomScene.add(camera);

  // Full-viewport steady volumetric darkroom smoke backdrop (never shifts color)
  const studioBgMat = track(new THREE.ShaderMaterial({
    vertexShader: STUDIO_BG_VERTEX,
    fragmentShader: withSmokeOctaves(STUDIO_BG_FRAGMENT, quality.fogOctaves),
    uniforms: {
      time: { value: 0 },
      intensity: { value: 1.0 },
    },
    depthWrite: false,
  }));
  const backdrop = new THREE.Mesh(track(new THREE.PlaneGeometry(92, 54)), studioBgMat);
  backdrop.position.set(0, 1.2, -24);
  backdrop.renderOrder = -10;
  roomScene.add(backdrop);

  const station = track(createMacintoshStation(crtGlassTarget.texture));
  const STATION_SCALE = 1.56;
  station.root.scale.setScalar(STATION_SCALE);

  const HOME_X = 1.44;
  const HOME_Y = -1.24;
  const HOME_ROT_Y = -0.42;

  const INLAY_LOCAL_X = -0.34;
  const INLAY_LOCAL_Z = 2.27;

  const device = new THREE.Group();
  station.root.position.y = 0;
  device.add(station.root);

  // Luxury Ringless Brushed-Titanium & Ruby-Bronze Tiger-'王' Crest Inlaid Flush into Marble Floor
  const inlayMaps = paintFloorInlayMaps(
    createCanvas(1024, 1024),
    createCanvas(1024, 1024),
    createCanvas(1024, 1024),
    createCanvas(1024, 1024),
  );
  const inlayAlbedoTex = track(texture(inlayMaps.albedo));
  const inlayRoughTex = track(texture(inlayMaps.roughness, { srgb: false }));
  const inlayBumpTex = track(texture(inlayMaps.bump, { srgb: false }));
  const inlayAlphaTex = track(texture(inlayMaps.alpha, { srgb: false }));

  const floorInlayMat = track(new THREE.MeshStandardMaterial({
    map: inlayAlbedoTex,
    roughnessMap: inlayRoughTex,
    bumpMap: inlayBumpTex,
    bumpScale: 0.022,
    alphaMap: inlayAlphaTex,
    roughness: 0.84,
    metalness: 0.64,
    transparent: true,
    opacity: 0.94,
    depthWrite: false,
  }));
  const floorInlayMesh = new THREE.Mesh(track(new THREE.PlaneGeometry(0.92, 0.92)), floorInlayMat);
  floorInlayMesh.rotation.x = -Math.PI / 2;
  floorInlayMesh.rotation.z = -0.06;
  floorInlayMesh.position.set(INLAY_LOCAL_X, 0.0025, INLAY_LOCAL_Z);
  floorInlayMesh.renderOrder = 0;
  device.add(floorInlayMesh);

  const shadowTex = track(texture(paintContactShadow(createCanvas(256, 256))));
  const shadowMat = track(new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    opacity: 0.94,
    depthWrite: false,
  }));
  const addFootShadow = (w, d, x, z) => {
    const s = new THREE.Mesh(track(new THREE.PlaneGeometry(w, d)), shadowMat);
    s.rotation.x = -Math.PI / 2;
    s.position.set(x, 0.005, z);
    s.renderOrder = 1;
    station.root.add(s);
    return s;
  };
  addFootShadow(1.52, 1.48, 0.02, -0.02);
  addFootShadow(1.58, 0.72, -0.08, 0.96);
  addFootShadow(0.36, 0.46, 0.76, 0.95);

  device.position.set(HOME_X, HOME_Y, 0);
  device.rotation.y = HOME_ROT_Y;
  roomScene.add(device);

  const floorAlpha = track(texture(paintFloorAlpha(createCanvas(256, 256)), { srgb: false }));
  const floorCanvases = paintFloorMaps(createCanvas(512, 512), createCanvas(512, 512), 31);
  const floorMap = track(texture(floorCanvases.albedo, {
    wrapS: THREE.RepeatWrapping,
    wrapT: THREE.RepeatWrapping,
  }));
  floorMap.repeat.set(3.4, 2.6);
  const floorRough = track(texture(floorCanvases.roughness, {
    srgb: false,
    wrapS: THREE.RepeatWrapping,
    wrapT: THREE.RepeatWrapping,
  }));
  floorRough.repeat.set(3.4, 2.6);

  // Grand Opera-House / Cartier-salon monolithic dark Nero Marquina marble floor
  const floorMat = track(new THREE.MeshStandardMaterial({
    map: floorMap,
    roughnessMap: floorRough,
    bumpMap: floorRough,
    bumpScale: 0.008,
    roughness: 0.92,
    metalness: 0.24,
    alphaMap: floorAlpha,
    transparent: true,
    opacity: 0.99,
    depthWrite: false,
  }));
  const studioFloor = new THREE.Mesh(track(new THREE.PlaneGeometry(24, 18)), floorMat);
  studioFloor.rotation.x = -Math.PI / 2;
  studioFloor.position.set(0.5, HOME_Y - 0.004, 0.35);
  studioFloor.renderOrder = -1;
  roomScene.add(studioFloor);

  const createFogMat = ({ opacity, forwardCone, screenTint, warmColor }) => track(new THREE.ShaderMaterial({
    vertexShader: FOG_VERTEX,
    fragmentShader: withSmokeOctaves(FOG_FRAGMENT, quality.fogOctaves),
    uniforms: {
      time: { value: 0 },
      opacity: { value: opacity },
      forwardCone: { value: forwardCone },
      meshOriginXZ: { value: new THREE.Vector2(0.35, 1.25) },
      glassWorldXZ: { value: new THREE.Vector2(HOME_X, 0.5) },
      screenFwdXZ: { value: new THREE.Vector2(Math.sin(HOME_ROT_Y), Math.cos(HOME_ROT_Y)) },
      crtPower: { value: 1.0 },
      screenTint: { value: new THREE.Color(screenTint) },
      warmColor: { value: new THREE.Color(warmColor) },
      deviceCenterXZ: { value: new THREE.Vector2(HOME_X, 0) },
      deviceRightXZ: { value: new THREE.Vector2(Math.cos(HOME_ROT_Y), -Math.sin(HOME_ROT_Y)) },
      deviceFwdXZ: { value: new THREE.Vector2(Math.sin(HOME_ROT_Y), Math.cos(HOME_ROT_Y)) },
      stationScale: { value: STATION_SCALE },
    },
    transparent: true,
    depthWrite: false,
  }));

  // 3 low ground-hugging mist strata resting on the marble floor below the
  // hardware base so opaque chassis & keyboard occlusion is always natural.
  const groundFogGeo = track(new THREE.PlaneGeometry(22.0, 14.5, 48, 32));
  const groundMistSpecs = [
    { yOff: -0.006, baseOpacity: 0.33, warmColor: 0xc6bccb, order: 2 },
    { yOff: -0.005, baseOpacity: 0.24, warmColor: 0xccc2d1, order: 3 },
    { yOff: -0.004, baseOpacity: 0.17, warmColor: 0xd3cad8, order: 4 },
  ];
  const groundFogLayers = groundMistSpecs.map((spec) => {
    const mat = createFogMat({
      opacity: spec.baseOpacity,
      forwardCone: 1.0,
      screenTint: 0xff8c38,
      warmColor: spec.warmColor,
    });
    const mesh = new THREE.Mesh(groundFogGeo, mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(0.35, HOME_Y + spec.yOff, 1.25);
    mesh.renderOrder = spec.order;
    roomScene.add(mesh);
    return { ...spec, mat, mesh };
  });

  // High rear atmospheric smoke floating cleanly ABOVE the floor horizon (bottom feathered to
  // zero alpha above y = HOME_Y, so it NEVER clips or intersects the floor on mouse parallax!)
  const backFogMat = createFogMat({
    opacity: 0.88,
    forwardCone: 0.0,
    screenTint: 0xff8c38,
    warmColor: 0xc8bccb,
  });
  const backFog = new THREE.Mesh(track(new THREE.PlaneGeometry(24.0, 9.2)), backFogMat);
  backFog.position.set(0.75, HOME_Y + 3.45, -4.2);
  backFog.renderOrder = -4;
  roomScene.add(backFog);

  // Subtle darkroom rim separation halo framing the crisp fog-free Macintosh silhouette
  const backHalo = new THREE.Sprite(track(new THREE.SpriteMaterial({
    map: track(texture(paintGlow(createCanvas(256, 256)))),
    color: 0x8e8498,
    transparent: true,
    opacity: 0.16,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  })));
  backHalo.scale.set(8.4, 6.2, 1);
  roomScene.add(backHalo);

  // True Darkroom Chiaroscuro Key + Focused Physical CRT Forward SpotLight Projection!
  roomScene.add(new THREE.HemisphereLight(0x706870, 0x060609, 0.17));

  const keyLight = new THREE.DirectionalLight(0xffe8ce, 1.22);
  keyLight.position.set(1.8, 5.8, 3.2);
  roomScene.add(keyLight);

  const rimLight = new THREE.PointLight(0xbcc6ea, 14.0, 15.5, 2);
  rimLight.position.set(4.5, 2.5, -2.2);
  roomScene.add(rimLight);

  // Soft diffuse bounce light far in front of the chassis (zero circular hotspot on front chin!)
  const tubeLight = new THREE.PointLight(0xffa454, 1.35, 6.2, 1.6);
  roomScene.add(tubeLight);

  // Physically focused CRT projector SpotLight radiating forward from the glass
  // across the M0110 keyboard & front engraved Tiger-'王' dais without flooding the outer room!
  const screenSpot = new THREE.SpotLight(0xffa454, 21.0, 9.8, Math.PI * 0.28, 0.95, 1.9);
  const screenSpotTarget = new THREE.Object3D();
  roomScene.add(screenSpot);
  roomScene.add(screenSpotTarget);
  screenSpot.target = screenSpotTarget;

  // World-space floating Hero typography anchored physically beside the 1984 Macintosh
  // so dollying into the CRT approaches BOTH monitor & floating words together before
  // the letters gracefully dissolve into darkroom mist — and re-condense with a breath surge on return!
  const heroCanvas = createCanvas(2400, 1480);
  const heroTexture = track(texture(heroCanvas, { sharp: true }));
  // 3-scale continuous Gaussian diffusion pyramid packed into RGB (R=5px, G=16px, B=38px)
  // for seamless single-medium stroke <-> smoke ribbon <-> darkroom cloud morphing!
  const heroVaporCanvas = createCanvas(1024, 632);
  const heroVaporTexture = track(texture(heroVaporCanvas, { srgb: false }));
  const heroBlurScratch = createCanvas(1024, 632);
  const heroMat = track(new THREE.ShaderMaterial({
    vertexShader: HERO_AIR_VERTEX,
    fragmentShader: HERO_AIR_FRAGMENT,
    uniforms: {
      tMap: { value: heroTexture },
      tVaporStack: { value: heroVaporTexture },
      time: { value: 0 },
      opacity: { value: 1 },
      motion: { value: reduceMotion ? 0 : 1 },
      silk: { value: reduceMotion ? 0 : 1 },
      uDissolve: { value: reduceMotion ? 0 : 0.96 },
      uBreathAmp: { value: 1 },
      uSway: { value: 0 },
      uNoteRect: { value: new THREE.Vector4(0, 0, 0, 0) },
    },
    transparent: true,
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
  }));
  const hero = new THREE.Mesh(track(new THREE.PlaneGeometry(1, 1, 56, 36)), heroMat);
  hero.renderOrder = 10;
  roomScene.add(hero);

  device.updateMatrixWorld(true);
  const glassCenterLocal = station.bounds.getCenter(new THREE.Vector3());
  const glassSize = station.bounds.getSize(new THREE.Vector3()).multiplyScalar(STATION_SCALE);
  const glassCenter = station.mesh.localToWorld(glassCenterLocal.clone());

  const raycaster = new THREE.Raycaster();
  const ndcClick = new THREE.Vector2();

  const state = {
    projects: [],
    language: 'zh',
    index: 0,
    hero: null,
    dolly: 0,
    targetDolly: 0,
    workExit: 0,
    targetWorkExit: 0,
    rotation: 0,
    targetRotation: 0,
    drag: 0,
    velocity: 0,
    pointer: new THREE.Vector2(),
    pointerTarget: new THREE.Vector2(),
    fade: 1,
    glitch: 0,
    booting: !reduceMotion,
    active: true,
    bootStart: performance.now(),
    revealStart: reduceMotion ? -9999 : 0,
    reveal: reduceMotion ? 1 : 0,
    onBootComplete: null,
    crtBooting: false,
    crtBootStart: 0,
    crtBootDuration: CRT_BOOT_MS,
    diskInserted: true,
    diskPos: 0,
    diskVel: 0,
    diskActivity: 0,
    diskPromptMix: 0,
    pendingDiskNextReel: false,
    powered: true,
    crtPower: 1,
    powerButtonPress: 0,
    mousePress: 0,
    hoveredKey: null,
    heroReelIndex: 0,
    heroReelNext: 0,
    heroReelBlend: 1,
    heroReelZap: 0,
    reelPausedInDolly: false,
    lastReelSwitch: performance.now(),
    currentLightColor: new THREE.Color(0xe6985e),
    targetLightColor: new THREE.Color(0xe6985e),
    currentFogColor: new THREE.Color(0xc87f4a),
    targetFogColor: new THREE.Color(0xc87f4a),
    width: 1,
    height: 1,
    layoutAspect: 1,
    viewZoom: 1,
    heroBaseX: 0,
    heroBaseY: 0,
    heroBaseZ: 0.68,
    heroViewWidth: 1,
    heroVapor: reduceMotion ? 0 : 0.96,
    heroWasVaporized: !reduceMotion,
    heroBreathSurge: 0,
    heroSway: 0,
    heroSwayVel: 0,
    rotVel: 0,
  };

  const cardCanvases = new Map();
  const getProjectMap = (idx) => {
    if (!state.projects.length) return blankTex;
    const project = state.projects[((idx % state.projects.length) + state.projects.length) % state.projects.length];
    return cardCanvases.get(project.title) ?? blankTex;
  };

  const syncReelGlow = (idx) => {
    if (!state.projects.length) return;
    const project = state.projects[((idx % state.projects.length) + state.projects.length) % state.projects.length];
    const preset = PROJECT_GLOWS[project.title] ?? PROJECT_GLOWS['any-translate'];
    state.targetLightColor.setHex(preset.light);
    state.targetFogColor.setHex(preset.fog);
  };

  const visibleHeroReel = () => (state.heroReelBlend >= 0.5 ? state.heroReelNext : state.heroReelIndex);
  const applyHeroReelTextures = () => {
    crtMixMat.uniforms.tReelCurrent.value = getProjectMap(state.heroReelIndex);
    crtMixMat.uniforms.tReelNext.value = getProjectMap(state.heroReelNext);
    syncReelGlow(state.heroReelNext);
  };

  // Single source of truth for the screen reel: every transition (auto-cycle,
  // work selection, language refresh) keeps the CRT screen and the 35mm ring
  // centered on the exact same project frame.
  const switchHeroReel = (index, { instant = false, notify = false, now = performance.now() } = {}) => {
    const count = state.projects.length;
    if (!count) return false;
    const target = ((Math.trunc(index) % count) + count) % count;
    if (!instant && state.heroReelNext === target && state.heroReelBlend >= 0.999) return false;
    if (instant) {
      state.heroReelIndex = target;
      state.heroReelNext = target;
      state.heroReelBlend = 1;
      state.heroReelZap = 0;
    } else {
      state.heroReelIndex = visibleHeroReel();
      state.heroReelNext = target;
      state.heroReelBlend = 0;
      state.heroReelZap = Math.max(state.heroReelZap, 0.16);
      state.diskActivity = Math.max(state.diskActivity, 0.72);
    }
    state.lastReelSwitch = now;
    applyHeroReelTextures();
    if (notify && typeof onHeroProjectChange === 'function') onHeroProjectChange(target);
    return true;
  };

  const advanceHeroReel = (now = performance.now()) => {
    if (state.projects.length < 2) return;
    const next = (state.heroReelNext + 1) % state.projects.length;
    switchHeroReel(next, { notify: true, now });
  };

  const paintSlots = () => {
    if (!state.projects.length) return;
    for (const [slot, { material, backMaterial }] of slots.entries()) {
      const project = state.projects[slot % state.projects.length];
      let map = cardCanvases.get(project.title);
      if (!map) {
        map = track(texture(paintProjectCard(project, createCanvas(cardW, cardH), 0), { anisotropy: maxAniso, sharp: !quality.cardMipmaps }));
        cardCanvases.set(project.title, map);
      }
      material.uniforms.tMap.value = map;
      backMaterial.uniforms.tMap.value = map;
    }
    applyHeroReelTextures();
  };

  const repaintCards = (time = 0) => {
    for (const project of state.projects) {
      const map = cardCanvases.get(project.title);
      if (map) {
        paintProjectCard(project, map.image, time);
        map.needsUpdate = true;
      }
    }
  };

  const paintHero = () => {
    if (!state.hero) return;
    const stack = state.hero.lines.map((line) => ({
      text: line.text,
      color: line.accent ? '#fff4e6' : '#fcf6ee',
      style: line.accent && state.language === 'en' ? 'italic' : 'normal',
      weight: 400,
      size: state.hero.size,
      leading: state.hero.leading,
      tracking: state.language === 'en' ? -3 : 2,
      family: SERIF,
    }));
    if (state.hero.note) {
      // Unified subordinate scroll prompt painted on the same WebGL CRT canvas:
      // exact left edge, smaller refined scale, softer warm-ivory luminance & gentler halo!
      stack.push({
        text: state.hero.note,
        color: '#c9bfb5',
        style: 'normal',
        weight: 400,
        size: state.language === 'zh' ? 84 : 80,
        leading: 1.15,
        gap: state.language === 'zh' ? 104 : 94,
        tracking: state.language === 'en' ? 1 : 2,
        family: SERIF,
        glow: 6,
        glowAlpha: 0.34,
        glowColor: 'rgba(255, 212, 168, 0.38)',
      });
    }
    const layout = fitStack(heroCanvas, stack, heroCanvas.width - 280, {
      align: 'left',
      pad: 140,
      glow: 13,
      glowColor: 'rgba(255, 224, 178, 0.56)',
    });
    const noteBox = state.hero.note ? layout.boxes?.[state.hero.lines.length] : null;
    if (noteBox) {
      heroMat.uniforms.uNoteRect.value.set(
        noteBox.x / heroCanvas.width,
        1 - noteBox.bottom / heroCanvas.height,
        noteBox.right / heroCanvas.width,
        1 - noteBox.top / heroCanvas.height,
      );
    } else {
      heroMat.uniforms.uNoteRect.value.set(0, 0, 0, 0);
    }
    heroTexture.needsUpdate = true;

    // Pre-bake 3-channel continuous Gaussian scale-space pyramid (R=5px soft melt, G=16px smoke ribbon, B=38px cloud)
    const vw = heroVaporCanvas.width;
    const vh = heroVaporCanvas.height;
    const sctx = heroBlurScratch.getContext('2d', { willReadFrequently: true });
    const vctx = heroVaporCanvas.getContext('2d');
    const outImg = vctx.createImageData(vw, vh);
    const out = outImg.data;
    const blurRadii = [5, 16, 38];
    for (let ch = 0; ch < 3; ch += 1) {
      sctx.clearRect(0, 0, vw, vh);
      sctx.save();
      sctx.filter = `blur(${blurRadii[ch]}px)`;
      sctx.drawImage(heroCanvas, 0, 0, vw, vh);
      sctx.restore();
      const src = sctx.getImageData(0, 0, vw, vh).data;
      for (let i = 0; i < out.length; i += 4) {
        out[i + ch] = src[i + 3];
        if (ch === 0) out[i + 3] = 255;
      }
    }
    vctx.putImageData(outImg, 0, 0);
    heroVaporTexture.needsUpdate = true;
  };

  const portraitMix = () => 1 - smoothstep(0.88, 1.02, state.layoutAspect);

  // Position floating Hero typography in WORLD SPACE tightly beside the 1984 Macintosh
  // (generous inner canvas bleed pad = 140px gives swirling cloud-mist wisps plenty of room without quad clipping!)
  let lastHeroLayoutAspect = -1;
  const layoutHero = () => {
    const aspect = state.layoutAspect;
    if (Math.abs(aspect - lastHeroLayoutAspect) < 0.0001) return;
    lastHeroLayoutAspect = aspect;
    const pMix = portraitMix();
    const heroZ = lerp(0.68, 0.55, pMix);
    const camZ0 = lerp(6.62, 10.6, pMix);
    const dist = camZ0 - heroZ;
    const heroHeight = 2 * Math.tan((ROOM_FOV * Math.PI) / 360) * dist;
    const heroWidth = heroHeight * aspect;
    state.heroViewWidth = heroWidth;
    const planeWidth = lerp(Math.min(3.84, heroWidth * 0.58), heroWidth * 0.94, pMix);
    hero.scale.set(planeWidth, (planeWidth * heroCanvas.height) / heroCanvas.width, 1);
    const edgeInset = lerp(0.105, 0.03, pMix);
    // On viewports wider than a normal 16:9-ish display (phone landscape, 21:9 / 32:9
    // ultrawide monitors), cap the horizontal anchor width to the 16:9 reference so the
    // headline stays fixed in world space beside the Macintosh instead of drifting to the
    // far-left edge; the extra width becomes symmetric side breathing room.
    const anchorWidth = Math.min(heroWidth, heroHeight * WIDE_HERO_ANCHOR_ASPECT);
    state.heroBaseX = -anchorWidth * 0.5 + planeWidth * 0.5 + anchorWidth * edgeInset;
    state.heroBaseY = lerp(0.06, 1.66, pMix);
    state.heroBaseZ = heroZ;
    hero.position.set(state.heroBaseX, state.heroBaseY, heroZ);
    hero.rotation.set(0, 0.065 * (1 - pMix), 0);
  };

  // Viewport changes (mobile toolbars sliding away, rotation, window resize) are coalesced
  // into the next frame. The canvas always matches the real viewport; the scene absorbs the
  // height change as a temporary camera zoom compensation that gracefully eases back to 1,
  // while layoutAspect eases between portrait/landscape compositions. No abrupt size twitch.
  let pendingViewport = true;
  const applyCanvasSize = () => {
    // Measure the actual displayed canvas box: on mobile browsers the visual viewport,
    // window.innerHeight and a fixed full-screen canvas box can change on different ticks.
    const rect = typeof canvas.getBoundingClientRect === 'function' ? canvas.getBoundingClientRect() : null;
    const width = Math.max(1, rect && rect.width > 1 ? rect.width : (window.innerWidth || 1));
    const height = Math.max(1, rect && rect.height > 1 ? rect.height : (window.innerHeight || 1));
    const first = state.width <= 1 || state.height <= 1;
    if (!first && width === state.width && height === state.height) return false;
    if (!first) {
      const ratio = Math.min(1.45, Math.max(0.7, state.height / height));
      state.viewZoom = Math.min(1.55, Math.max(0.65, state.viewZoom * ratio));
    }
    state.width = width;
    state.height = height;
    renderer.setSize(width, height, false);
    post.setSize(Math.round(width * renderer.getPixelRatio()), Math.round(height * renderer.getPixelRatio()));
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    if (first) state.layoutAspect = camera.aspect;
    return true;
  };

  const applyRendererResolution = () => {
    renderer.setSize(state.width, state.height, false);
    post.setSize(Math.round(state.width * renderer.getPixelRatio()), Math.round(state.height * renderer.getPixelRatio()));
  };

  const heroCameraPosition = new THREE.Vector3();
  const heroCameraTarget = new THREE.Vector3();
  const dollyPosition = new THREE.Vector3();
  const dollyTarget = new THREE.Vector3();
  const lookTarget = new THREE.Vector3();

  // Smooth breathing entrance + continuous full-screen zoom into active 35mm film frame on workExit!
  const placeWorkCamera = (aspect, entranceEase = 1, exitZoom = 0) => {
    if (workCamera.aspect !== aspect || workCamera.zoom !== state.viewZoom) {
      workCamera.aspect = aspect;
      workCamera.zoom = state.viewZoom;
      workCamera.updateProjectionMatrix();
    }
    const halfTan = Math.tan((WORK_FOV * Math.PI) / 360);
    // Frame the ring through the eased layout aspect so rotation glides between the close
    // portrait framing and the wide landscape framing instead of jumping at aspect 1.
    const framingAspect = Math.max(0.25, state.layoutAspect || aspect);
    const portraitFraming = STRIP_RADIUS + Math.max(
      (FRAME_HEIGHT * 1.78) / (2 * halfTan),
      (FRAME_WIDTH * 1.15) / (2 * halfTan * framingAspect),
    );
    const landscapeFraming = Math.max(11.4, (STRIP_RADIUS * 1.18) / (halfTan * framingAspect));
    const baseDist = lerp(portraitFraming, landscapeFraming, smoothstep(0.9, 1.12, framingAspect));
    const zoomFactor = lerp(1.22, 1.0, easeInOutCubic(clamp01(entranceEase)));
    // Exact distance where the SINGLE morphed flat frame fills 100% of the viewport cleanly!
    const coverDist = Math.min(
      (FLAT_FRAME_WIDTH * 0.992) / (2 * halfTan * aspect),
      (FLAT_FRAME_HEIGHT * 0.992) / (2 * halfTan),
    );
    const fullScreenZ = STRIP_RADIUS + 0.005 + Math.max(1.05, coverDist);
    const zEase = easeInOutCubic(clamp01(exitZoom));
    workCamera.position.set(
      0,
      lerp(lerp(0.22, 0.18, smoothstep(0.9, 1.12, framingAspect)), 0.0, zEase),
      lerp(baseDist * zoomFactor, fullScreenZ, zEase),
    );
    workCamera.lookAt(0, lerp(-0.14, 0.0, zEase), 0);
  };

  const placeCamera = (dolly, revealEase = 1) => {
    const pMix = portraitMix();
    const eased = easeInOutCubic(clamp01(dolly / 0.78));
    // Gentle entrance settling glide + true 3D camera orbit parallax (so grounded hardware
    // & floor never tilt/clip into each other when the user moves their mouse!)
    const introOffset = (1 - revealEase) * 0.54;
    const parallax = reduceMotion ? 0 : 1 - eased;
    const camPx = state.pointer.x * 0.36 * parallax;
    const camPy = -state.pointer.y * 0.14 * parallax;
    heroCameraPosition.set(
      camPx,
      lerp(0.68 + introOffset * 0.14, 0.90, pMix) + camPy,
      lerp(6.62, 10.6, pMix) + introOffset,
    );
    heroCameraTarget.set(
      lerp(0.14, 0, pMix) + camPx * 0.16,
      lerp(-0.18, 0.02, pMix) + camPy * 0.12,
      0.14,
    );

    // Glide seamlessly past the curved CRT bezel (fill: 0.72) by dolly = 0.78
    const endDistance = coverDistance({
      width: glassSize.x,
      height: glassSize.y,
      fov: ROOM_FOV,
      aspect: camera.aspect,
      fill: 0.72,
    });
    dollyPosition.copy(glassCenter).add(new THREE.Vector3(0, 0.02, endDistance));
    dollyTarget.copy(glassCenter);

    const sway = (1 - eased) * 0.34;
    camera.position.lerpVectors(heroCameraPosition, dollyPosition, eased);
    camera.position.x += state.pointer.x * sway;
    camera.position.y += -state.pointer.y * sway * 0.52;
    lookTarget.lerpVectors(heroCameraTarget, dollyTarget, eased);
    camera.lookAt(lookTarget);
  };

  const liveLightColor = new THREE.Color();
  const liveFogColor = new THREE.Color();
  const portalFogColor = new THREE.Color(0x162652);
  const workFogColor = new THREE.Color(0x0d1736);

  let frameId = 0;
  let lastTime = performance.now();
  let lastCardTick = -1000;
  let renderScale = 1;
  let budgetFrames = 0;
  let budgetTotal = 0;

  const renderFrame = (now) => {
    const rawDt = Math.max(0.001, (now - lastTime) / 1000);
    const dt = Math.min(0.05, rawDt);
    lastTime = now;
    const time = now / 1000;

    if (pendingViewport) {
      pendingViewport = false;
      applyCanvasSize();
    }
    state.layoutAspect = reduceMotion ? camera.aspect : damp(state.layoutAspect, camera.aspect, 9.0, dt);
    state.viewZoom = reduceMotion ? 1 : damp(state.viewZoom, 1, 9.0, dt);
    if (Math.abs(state.viewZoom - 1) < 0.0005) state.viewZoom = 1;
    layoutHero();
    if (Math.abs(camera.zoom - state.viewZoom) > 0.0001) {
      camera.zoom = state.viewZoom;
      camera.updateProjectionMatrix();
    }

    // Adaptive render budget: if a weaker GPU (e.g. integrated Windows graphics)
    // stays below ~33fps for a sustained stretch, step the internal resolution down
    // slightly until interaction is fluid again. Fast machines stay at full DPR.
    if (!reduceMotion && !state.booting && rawDt < 0.12) {
      budgetFrames += 1;
      budgetTotal += rawDt;
      if (budgetFrames >= 45) {
        const avgFrame = budgetTotal / budgetFrames;
        budgetFrames = 0;
        budgetTotal = 0;
        if (avgFrame > 0.03 && renderScale > 0.68) {
          renderScale = Math.max(0.68, renderScale * 0.84);
          renderer.setPixelRatio(basePixelRatio * renderScale);
          applyRendererResolution();
        }
      }
    } else if (rawDt >= 0.12) {
      budgetFrames = 0;
      budgetTotal = 0;
    }

    // Smooth cinematic boot -> Hero dissolve: during the final 28% of boot,
    // cross-dissolve seamlessly from the calibration bar directly into the
    // warming-up darkroom via PORTAL_BLEND (zero hard cut, zero glitch jump!)
    let bootMix = 0;
    if (state.booting) {
      const elapsed = now - state.bootStart;
      const p = elapsed / BOOT_MS;
      paintBoot(bootCanvas, state.language, Math.min(1, p / 0.86));
      bootTexture.needsUpdate = true;
      if (p < 0.72) {
        renderer.setRenderTarget(post.sceneTarget);
        renderer.clear();
        renderer.render(bootScene, bootCamera);
        post.render({
          time,
          portal: 0,
          frame: 0.85,
          distortion: 0.055,
          aberration: 0.0026,
          bloom: 0.55,
          grain: 0.05,
          vignette: 0.5,
          scanlines: 0.45,
          roll: 0.035,
          glitch: 0,
          motionBlur: 0,
          fade: 1,
          threshold: 0.72,
        });
        frameId = requestAnimationFrame(renderFrame);
        return;
      }
      if (!state.revealStart) state.revealStart = now;
      bootMix = smoothstep(0.72, 1.0, p);
      if (elapsed >= BOOT_MS) {
        state.booting = false;
        state.lastReelSwitch = now;
        bootMix = 0;
        const done = state.onBootComplete;
        state.onBootComplete = null;
        if (typeof done === 'function') done();
      }
    }

    // Silky 1.25s darkroom reveal choreography (camera push-in + CRT tube warm-up + hero rise)
    const revealLinear = reduceMotion ? 1 : clamp01((now - (state.revealStart || now)) / 1250);
    const revealEase = 1 - Math.pow(1 - revealLinear, 4);
    const tubeWarmup = reduceMotion ? 1 : smoothstep(0.0, 0.72, revealLinear);
    const heroReveal = reduceMotion ? 1 : smoothstep(0.14, 0.92, revealLinear);
    state.reveal = revealEase;

    state.pointer.x = damp(state.pointer.x, state.pointerTarget.x, 3.2, dt);
    state.pointer.y = damp(state.pointer.y, state.pointerTarget.y, 3.2, dt);
    state.dolly = reduceMotion ? state.targetDolly : damp(state.dolly, state.targetDolly, 6.8, dt);
    state.workExit = reduceMotion ? state.targetWorkExit : damp(state.workExit, state.targetWorkExit, 7.0, dt);

    // True 2nd-order smooth fast-slow inertial filmstrip rotation:
    // graceful zero-jerk launch -> sweeping mid-glide -> weighted unhurried settle into center slot!
    const prevRot = state.rotation;
    const desiredRot = state.targetRotation + state.drag;
    if (reduceMotion) {
      state.rotation = desiredRot;
      state.rotVel = 0;
    } else if (Math.abs(state.drag) > 0.0005) {
      state.rotation = damp(state.rotation, desiredRot, 11.0, dt);
      state.rotVel = (state.rotation - prevRot) / dt;
    } else {
      const rotAccel = (desiredRot - state.rotation) * 28.0 - state.rotVel * 9.8;
      state.rotVel += rotAccel * dt;
      state.rotation += state.rotVel * dt;
    }
    const angularVel = (state.rotation - prevRot) / dt;
    state.velocity = damp(state.velocity, angularVel, 8.5, dt);

    state.glitch = Math.max(0, state.glitch - dt * 2.8);

    // Diegetic in-CRT power-on calibration (renders strictly inside the Macintosh
    // CRT glass on Home & continuously inside the monitor if zooming into Work!)
    let crtBootMix = 0;
    const diskPromptActive = state.powered && !state.diskInserted && state.dolly < 0.72;
    if (!state.booting && state.crtBooting) {
      const crtElapsed = now - state.crtBootStart;
      const cp = clamp01(crtElapsed / (state.crtBootDuration || CRT_BOOT_MS));
      paintBoot(bootCanvas, state.language, Math.min(1, cp / 0.80));
      bootTexture.needsUpdate = true;
      // With the floppy ejected, hold the cathode boot screen at full overlay through
      // the calibration tail and snap straight to the insert-disk prompt at completion;
      // fading out to the live reel first would flash normal content before the prompt.
      crtBootMix = cp < 0.78 || diskPromptActive ? 1.0 : 1.0 - smoothstep(0.78, 1.0, cp);
      if (cp >= 1.0) {
        state.crtBooting = false;
        crtBootMix = 0;
        if (diskPromptActive) state.diskPromptMix = 1;
        state.lastReelSwitch = now;
      }
    }

    // Hero Macintosh CRT auto-cycles live project reels every 5.2s only while resting on Home;
    // once the viewer starts travelling into the screen, the current frame locks so the
    // centered 35mm film slot always matches what the CRT was just showing.
    if (state.dolly >= 0.25) {
      state.reelPausedInDolly = true;
    } else if (state.reelPausedInDolly) {
      state.reelPausedInDolly = false;
      state.lastReelSwitch = now;
    }
    if (!reduceMotion && state.powered && state.diskInserted && !state.crtBooting && state.dolly < 0.02 && state.targetDolly < 0.02 && state.projects.length > 1) {
      if (now - state.lastReelSwitch > REEL_INTERVAL_MS) advanceHeroReel(now);
    }
    const heroBlendRate = state.targetDolly > 0.02 ? 18 : 3.4;
    state.heroReelBlend = Math.min(1, state.heroReelBlend + dt * heroBlendRate);
    state.heroReelZap = Math.max(0, state.heroReelZap - dt * 3.2);

    // Physical 3.5" Floppy Diskette spring-eject & magnetic-latch insert dynamics!
    const targetDiskPos = state.diskInserted ? 0 : 1;
    if (reduceMotion) {
      state.diskPos = targetDiskPos;
      state.diskVel = 0;
    } else {
      const stiffness = state.diskInserted ? 115 : 155;
      const damping = state.diskInserted ? 18 : 13.5; // crisp spring pop on eject, smooth latch on insert
      const accel = (targetDiskPos - state.diskPos) * stiffness - state.diskVel * damping;
      state.diskVel += accel * dt;
      state.diskPos = Math.max(0, Math.min(1.12, state.diskPos + state.diskVel * dt));
    }
    const dIns = station.floppyDisk.userData.insertedZ;
    const dEj = station.floppyDisk.userData.ejectedZ;
    station.floppyDisk.position.z = lerp(dIns, dEj, state.diskPos);
    station.floppyDisk.visible = state.diskPos > 0.008;
    // Clear internal dust shutter smoothly while the diskette slides through the mouth
    station.floppyShutter.position.z = lerp(0.009, 0.001, smoothstep(0.0, 0.15, state.diskPos));

    // When diskette finishes seating back into the drive, load the next reel with a crisp sync pulse!
    if (state.pendingDiskNextReel && state.diskInserted && state.diskPos < 0.18) {
      state.pendingDiskNextReel = false;
      if (state.powered && state.projects.length > 1) {
        advanceHeroReel(now);
        state.heroReelZap = 0.24;
      }
    }

    // Smoothly fade in the classic 1984 Macintosh "?" insert-disk screen while ejected & powered ON;
    // hold it through the CRT power-off collapse so shutdown implodes the prompt instead of the reel.
    const wantDiskPrompt = !state.diskInserted && !state.booting && !state.crtBooting && state.dolly < 0.72
      && (state.powered || state.crtPower > 0.001);
    state.diskPromptMix = reduceMotion
      ? (wantDiskPrompt ? 1 : 0)
      : damp(state.diskPromptMix, wantDiskPrompt ? 1 : 0, 7.5, dt);
    if (!state.booting && !state.crtBooting && state.diskPromptMix > 0.005) {
      paintInsertDisk(bootCanvas, state.language, time);
      bootTexture.needsUpdate = true;
    }

    // Authentic CRT power-off implosion & warm-up + physical hardware switch/key/mouse springs!
    const targetPower = state.powered ? 1 : 0;
    const powerRate = state.powered ? 3.2 : 3.2;
    if (reduceMotion) {
      state.crtPower = targetPower;
    } else if (state.crtPower < targetPower) {
      state.crtPower = Math.min(1, state.crtPower + dt * powerRate);
    } else if (state.crtPower > targetPower) {
      state.crtPower = Math.max(0, state.crtPower - dt * powerRate);
    }
    const powerLight = smoothstep(0.08, 0.75, state.crtPower);

    // Physical hardware power switch & emerald-green power status LED
    state.powerButtonPress = Math.max(0, state.powerButtonPress - dt * 6.5);
    const powerLatch = state.powered ? 0 : -0.0055;
    station.powerButton.position.z = station.powerButton.userData.restZ + powerLatch - Math.sin(state.powerButtonPress * Math.PI) * 0.011;
    station.powerLedMat.emissiveIntensity = lerp(0.0, 1.65, powerLight);
    state.diskActivity = Math.max(0, state.diskActivity - dt * 0.72);

    // Physical M0110 individual mechanical keycap depression & spring rebound
    for (const keyMesh of station.keyMeshes) {
      const ud = keyMesh.userData;
      const hoverDip = state.hoveredKey === keyMesh ? 0.22 : 0;
      ud.press = Math.max(0, ud.press - dt * 5.2);
      const clickDip = Math.sin(Math.min(1, ud.press) * Math.PI);
      const disp = Math.max(clickDip, hoverDip) * 0.028;
      keyMesh.position.y = ud.restY - disp;
    }

    // Physical M0100 single-button mouse click depression & tactile settle
    state.mousePress = Math.max(0, state.mousePress - dt * 5.8);
    const mDip = Math.sin(state.mousePress * Math.PI);
    station.mouseBtn.position.y = station.mouseBtn.userData.restY - mDip * 0.015;
    station.mouse.position.y = -mDip * 0.003;

    // Real 3D physical forward CRT projection: vivid screen light shoots forward-left
    // out of the curved glass onto the inner hood, M0110 keyboard, glossy dark floor &
    // foreground smoke — while the studio background smoke behind the Mac stays steady!
    const mixWork = smoothstep(0.14, 0.56, state.dolly);
    const colorLerp = 1 - Math.exp(-2.2 * dt);
    state.currentLightColor.lerp(state.targetLightColor, colorLerp);
    state.currentFogColor.lerp(state.targetFogColor, colorLerp);

    liveLightColor.copy(state.currentLightColor).lerp(PORTAL_GLOW.light, mixWork);
    liveFogColor.copy(state.currentFogColor).lerp(PORTAL_GLOW.fog, mixWork);
    const crtOverlayAmt = Math.max(crtBootMix, state.diskPromptMix);
    if (crtOverlayAmt > 0.001) {
      liveLightColor.lerp(BOOT_PHOSPHOR_GLOW.light, crtOverlayAmt * 0.78);
      liveFogColor.lerp(BOOT_PHOSPHOR_GLOW.fog, crtOverlayAmt * 0.78);
    }

    tubeLight.color.copy(liveLightColor);
    screenSpot.color.copy(liveLightColor);
    for (const layer of groundFogLayers) {
      layer.mat.uniforms.screenTint.value.copy(liveFogColor);
    }

    // Two-stage zero-double-vision optical portal:
    // 1) portal (0.54..0.78): invisible cobalt-to-cobalt handoff past the glass bezel
    // 2) stripReveal (0.60..0.98): 35mm cinema ring emerges smoothly out of cobalt depth fog!
    const portal = smoothstep(0.54, 0.78, state.dolly);
    const stripReveal = smoothstep(0.60, 0.98, state.dolly);
    const inside = portal >= 0.999;

    // 35mm floating cinema ring rotation + continuous zero-gap zoom into active 2K project frame!
    const exitZoom = clamp01(state.workExit);
    const entranceTurn = (1 - easeInOutCubic(stripReveal)) * 0.24;
    strip.rotation.y = -state.rotation + entranceTurn;
    const velClamp = Math.max(-1.4, Math.min(1.4, state.velocity));
    const tiltKeep = 1 - easeInOutCubic(clamp01(exitZoom / 0.65));
    stripTilt.position.y = lerp(-0.22, 0.0, easeInOutCubic(clamp01(exitZoom / 0.65)));
    stripTilt.rotation.z = (0.155 + velClamp * 0.018 + state.pointer.x * 0.012) * tiltKeep;
    stripTilt.rotation.x = (0.024 + state.pointer.y * 0.014) * tiltKeep;

    const dollySettle = easeInOutCubic(clamp01(state.dolly * 1.25));
    const roomFade = 1 - smoothstep(0.32, 0.76, state.dolly);
    const pMix = portraitMix();
    const activeHomeY = lerp(HOME_Y, -1.88, pMix);
    studioFloor.position.y = activeHomeY - 0.006;
    backFog.position.y = activeHomeY + 3.45;

    const smokeTime = reduceMotion ? 0 : time;
    studioBgMat.uniforms.time.value = smokeTime;
    backFogMat.uniforms.time.value = smokeTime;
    const studioBreath = reduceMotion ? 1 : 0.91 + 0.09 * Math.sin(time * 1.15);
    backFogMat.uniforms.opacity.value = 0.88 * roomFade;
    studioBgMat.uniforms.intensity.value = roomFade;
    floorMat.opacity = 0.99 * roomFade;
    floorInlayMat.opacity = 0.92 * roomFade;
    shadowMat.opacity = 0.98 * roomFade;
    backHalo.material.opacity = 0.16 * studioBreath * roomFade;

    const baseRotY = lerp(lerp(HOME_ROT_Y, -0.18, pMix), 0, dollySettle);
    // Keep Macintosh, keyboard & mouse rigidly grounded flat on the stage floor during Hero
    device.rotation.y = baseRotY;
    device.rotation.x = lerp(0.0, 0.055, dollySettle);
    device.position.x = lerp(HOME_X * (1 - pMix), 0, dollySettle);
    device.position.y = lerp(activeHomeY, -1.42, dollySettle);
    device.updateMatrixWorld(true);

    glassCenter.copy(station.mesh.localToWorld(glassCenterLocal.clone()));
    const fwdX = Math.sin(device.rotation.y);
    const fwdZ = Math.cos(device.rotation.y);

    // Keep all 3 natural floor mist strata synced with the raised dais & physical CRT light emitter
    const devRotY = device.rotation.y;
    const devRightX = Math.cos(devRotY);
    const devRightZ = -Math.sin(devRotY);
    const devFwdX = Math.sin(devRotY);
    const devFwdZ = Math.cos(devRotY);
    for (const layer of groundFogLayers) {
      layer.mesh.position.y = activeHomeY + layer.yOff;
      layer.mat.uniforms.time.value = smokeTime;
      layer.mat.uniforms.opacity.value = layer.baseOpacity * roomFade;
      layer.mat.uniforms.meshOriginXZ.value.set(layer.mesh.position.x, layer.mesh.position.z);
      layer.mat.uniforms.deviceCenterXZ.value.set(device.position.x, device.position.z);
      layer.mat.uniforms.deviceRightXZ.value.set(devRightX, devRightZ);
      layer.mat.uniforms.deviceFwdXZ.value.set(devFwdX, devFwdZ);
      layer.mat.uniforms.glassWorldXZ.value.set(glassCenter.x, glassCenter.z);
      layer.mat.uniforms.screenFwdXZ.value.set(fwdX, fwdZ);
      layer.mat.uniforms.crtPower.value = powerLight;
    }

    backHalo.position.set(device.position.x + 0.05, device.position.y + 1.38, -1.55);
    const tubePower = lerp(0.18, 1.0, tubeWarmup);
    station.material.emissiveIntensity = lerp(0.22, 1.28, tubeWarmup) * (0.04 + 0.96 * smoothstep(0.0, 0.25, state.crtPower));
    // Soft ambient desktop bounce well forward along the screen normal (zero hotspot on beige faceplate!)
    tubeLight.position.copy(glassCenter).add(new THREE.Vector3(-0.54, -0.14, 1.18));
    tubeLight.intensity = 1.25 * studioBreath * tubePower * powerLight * roomFade;
    // Focused physical SpotLight projecting out of the CRT glass onto keyboard & flush floor inlay
    screenSpot.position.copy(glassCenter).add(new THREE.Vector3(-0.06, -0.02, 0.14));
    screenSpotTarget.position.set(device.position.x - 1.02, activeHomeY, 1.65);
    screenSpotTarget.updateMatrixWorld();
    screenSpot.intensity = 22.0 * studioBreath * tubePower * powerLight * roomFade;

    // True world-space spatial coupling + genuine in-view cloud-mist dissolve on dolly-in +
    // expressive bidirectional cloud-mist re-condensation & physical silk momentum sway on return!
    const airFloat = reduceMotion ? 0 : 1 - smoothstep(0.0, 0.62, state.dolly);
    const introTarget = reduceMotion ? 0 : (1 - easeInOutCubic(heroReveal)) * 0.96;
    // Dissolve spans dolly 0.08 -> 0.42 right in the open darkroom sky beside the Macintosh!
    const dollyVaporTarget = smoothstep(0.08, 0.42, state.dolly);
    const targetVapor = Math.max(introTarget, dollyVaporTarget);

    if (reduceMotion) {
      state.heroVapor = targetVapor;
      state.heroBreathSurge = 0;
      state.heroSway = 0;
      state.heroSwayVel = 0;
    } else {
      // Asymmetric expressive fast-slow vapor kinetics:
      // - Dissolving into smoke (rising): responsive wispy peeling -> accelerating cloud dispersal
      // - Condensing back from smoke (falling): deliberate cinematic fast-slow gathering (~1.1s)
      //   so even a brisk scroll or Home-nav click visibly draws curling clouds back into solid words!
      if (targetVapor > state.heroVapor) {
        const dissolveRate = lerp(3.4, 6.2, state.heroVapor);
        state.heroVapor = damp(state.heroVapor, targetVapor, dissolveRate, dt);
      } else {
        // Expressive fast-slow condensation: unhurried cloud gathering -> accelerating swirl -> velvety settling brake!
        const gap = state.heroVapor - targetVapor;
        const settleBrake = smoothstep(0.0, 0.22, gap);
        const condenseSpeed = lerp(1.32, 0.56, state.heroVapor) * (0.26 + 0.74 * settleBrake);
        const step = Math.min(gap, condenseSpeed * dt);
        state.heroVapor = Math.max(targetVapor, state.heroVapor - step);
      }

      if (state.heroVapor > 0.36) {
        state.heroWasVaporized = true;
      } else if (state.heroWasVaporized && state.heroVapor < 0.16) {
        // Letters just crystallized out of the clouds -> inject smooth physical momentum & deeper calm breath!
        state.heroWasVaporized = false;
        state.heroBreathSurge = 1.0;
        state.heroSwayVel += 2.35;
      }
      state.heroBreathSurge = damp(state.heroBreathSurge, 0, 1.18, dt);

      // 2nd-order underdamped low-frequency silk sway (ω_n = 2.6 rad/s, ζ = 0.48: ONE graceful slow swell!)
      const swayAccel = -6.76 * state.heroSway - 2.50 * state.heroSwayVel;
      state.heroSwayVel += swayAccel * dt;
      state.heroSway += state.heroSwayVel * dt;
    }

    const totalDissolve = clamp01(state.heroVapor);
    const breathAmp = 1.0 + state.heroBreathSurge * 0.92;
    const floatY = Math.sin(time * 0.80) * 0.017 * breathAmp * airFloat;
    const floatX = Math.cos(time * 0.56) * 0.0075 * breathAmp * airFloat;
    // Stay coupled in 3D depth beside the Macintosh on early dolly (0..0.12), then gently keep
    // the dispersing/condensing cloud plume cleanly framed in the open left sky (NEVER overlapping the Mac!)
    const inViewShepherdX = (1 - pMix) * easeInOutCubic(smoothstep(0.08, 0.44, state.dolly)) * 0.22;
    const inViewShepherdZ = -easeInOutCubic(smoothstep(0.10, 0.44, state.dolly)) * 0.24;
    const heroOpacity = 1 - smoothstep(0.56, 0.68, state.dolly);

    hero.position.x = state.heroBaseX + inViewShepherdX + floatX;
    hero.position.y = state.heroBaseY + floatY + totalDissolve * 0.05;
    hero.position.z = state.heroBaseZ + inViewShepherdZ;
    hero.rotation.y = 0.065 * (1 - pMix) * (1 - dollySettle * 0.45);
    hero.rotation.z = 0;

    heroMat.uniforms.time.value = time;
    heroMat.uniforms.opacity.value = heroOpacity;
    heroMat.uniforms.silk.value = Math.max(0.24, airFloat);
    heroMat.uniforms.uDissolve.value = totalDissolve;
    heroMat.uniforms.uBreathAmp.value = breathAmp;
    heroMat.uniforms.uSway.value = state.heroSway;
    hero.visible = heroOpacity > 0.01 && totalDissolve < 0.992;

    if (onCarouselFrame) {
      onCarouselFrame({
        position: state.rotation / SLOT_ANGLE,
        velocity: state.velocity / SLOT_ANGLE,
        dolly: state.dolly,
        portal,
        inside,
        crtBoot: crtBootMix,
      });
    }

    // Cinematic 24fps True-4K live project card animations (paused as About paper covers CRT to keep scroll 120fps!)
    if (!reduceMotion && state.projects.length && state.fade > 0.72 && now - lastCardTick > quality.cardUpdateMs) {
      lastCardTick = now;
      const liveIndex = portal > 0.35 ? state.index : state.heroReelNext;
      const liveProject = state.projects[liveIndex];
      const map = liveProject && cardCanvases.get(liveProject.title);
      if (map) {
        paintProjectCard(liveProject, map.image, time);
        map.needsUpdate = true;
      }
    }

    // Render nocturnal room scene while outside/entering glass (portal < 0.999)
    if (!inside) {
      crtMixMat.uniforms.reelBlend.value = state.heroReelBlend;
      crtMixMat.uniforms.bootOverlay.value = Math.max(crtBootMix, state.diskPromptMix);
      crtMixMat.uniforms.zap.value = state.heroReelZap;
      crtMixMat.uniforms.mixWork.value = mixWork;
      crtMixMat.uniforms.crtPower.value = state.crtPower;
      crtMixMat.uniforms.time.value = time;
      renderer.setRenderTarget(crtGlassTarget);
      renderer.clear();
      renderer.render(crtMixScene, crtMixCamera);

      placeCamera(state.dolly, revealEase);
      if (state.booting && bootMix > 0) {
        // Cross-dissolve boot splash (sceneTarget) -> warming Hero room (portalTarget)!
        renderer.setRenderTarget(post.sceneTarget);
        renderer.clear();
        renderer.render(bootScene, bootCamera);
        renderer.setRenderTarget(post.portalTarget);
        renderer.clear();
        renderer.render(roomScene, camera);
      } else {
        renderer.setRenderTarget(post.sceneTarget);
        renderer.clear();
        renderer.render(roomScene, camera);
      }
    }

    // Unified 35mm celluloid filmstrip unrolling: BOTH perforated filmstock AND all project
    // frames uncurve together as ONE continuous welded ribbon — ZERO detached floating card!
    const flatten = easeInOutCubic(smoothstep(0.16, 0.88, exitZoom));
    if (!state.booting && portal > 0.001) {
      const fogNear = lerp(lerp(0.8, 7.6, stripReveal), 16.0, exitZoom);
      const fogFar = lerp(lerp(4.6, 23.2, stripReveal), 48.0, exitZoom);
      workScene.fog.near = fogNear;
      workScene.fog.far = fogFar;
      workScene.fog.color.copy(portalFogColor).lerp(workFogColor, stripReveal);

      const stripRotY = strip.rotation.y;
      const TWO_PI = Math.PI * 2;
      for (let i = 0; i < slots.length; i += 1) {
        const slot = slots[i];
        const totalAngle = slot.slotAngle + stripRotY;
        const wrappedCenter = ((((totalAngle + Math.PI) % TWO_PI) + TWO_PI) % TWO_PI) - Math.PI;
        // Hide only the rear-most seam slots behind the cylinder once the strip starts unrolling
        const visibleSlot = flatten < 0.015 || Math.abs(wrappedCenter) < 2.25;

        slot.bandMesh.visible = visibleSlot;
        slot.mesh.visible = visibleSlot;
        slot.backMesh.visible = visibleSlot && flatten < 0.45;

        if (!visibleSlot) continue;
        for (const mat of [slot.bandMaterial, slot.material, slot.backMaterial]) {
          mat.uniforms.uUnroll.value = flatten;
          mat.uniforms.uTotalAngle.value = totalAngle;
          mat.uniforms.uFogColor.value.copy(workScene.fog.color);
          mat.uniforms.uFogNear.value = fogNear;
          mat.uniforms.uFogFar.value = fogFar;
        }
      }

      workBootMat.uniforms.uOpacity.value = crtBootMix;
      workBootQuad.visible = crtBootMix > 0.002;

      placeWorkCamera(camera.aspect, stripReveal, exitZoom);
      renderer.setRenderTarget(post.portalTarget);
      renderer.clear();
      renderer.render(workScene, workCamera);
    }

    const dragGlide = portal > 0.5 ? Math.max(-0.018, Math.min(0.018, state.velocity * 0.006)) : 0;
    const activePortal = state.booting ? bootMix : portal;
    const bootFrame = state.booting ? lerp(0.85, 0.0, bootMix) : lerp(0.0, 1.0, smoothstep(0.46, 0.88, state.dolly));
    const baseDist = state.booting ? lerp(0.055, 0.012, bootMix) : lerp(0.012, 0.044, smoothstep(0.28, 0.92, state.dolly));
    // Dial CRT optics smoothly to optically flat True-4K reference clarity as the active frame flattens!
    const crisp = portal * flatten;

    post.render({
      time,
      portal: activePortal,
      frame: bootFrame,
      distortion: lerp(baseDist, 0.004, crisp),
      aberration: lerp(lerp(0.002, 0.0022, portal), 0.00005, crisp),
      bloom: lerp(lerp(0.62, 0.42, portal), 0.08, crisp),
      grain: lerp(lerp(0.052, 0.046, portal), 0.008, crisp),
      vignette: lerp(lerp(0.46, 0.42, portal), 0.14, crisp),
      scanlines: state.booting ? lerp(0.45, 0.18, bootMix) : lerp(lerp(0.18, 0.42, portal), 0.02, crisp),
      roll: lerp(lerp(0.012, 0.016, portal), 0.002, crisp),
      glitch: state.glitch,
      motionBlur: dragGlide,
      fade: state.fade,
      threshold: lerp(lerp(0.76, 0.86, portal), 0.92, crisp),
      knee: 0.36,
    });

    if (!reduceMotion && state.active) frameId = requestAnimationFrame(renderFrame);
  };

  const requestFrame = () => {
    if (!state.active || !reduceMotion) return;
    cancelAnimationFrame(frameId);
    frameId = requestAnimationFrame(renderFrame);
  };

  applyCanvasSize();
  layoutHero();
  pendingViewport = false;

  const syncViewportNow = () => {
    pendingViewport = true;
    if (!state.active) return;
    if (reduceMotion) {
      requestFrame();
      return;
    }
    pendingViewport = false;
    if (!applyCanvasSize()) return;
    // ResizeObserver runs after rAF and before paint; render the new canvas box right here
    // so mobile toolbar animations never stretch a stale drawing buffer for a frame.
    cancelAnimationFrame(frameId);
    frameId = 0;
    renderFrame(performance.now());
  };
  const scheduleViewportSync = () => {
    pendingViewport = true;
    requestFrame();
  };
  window.addEventListener('resize', scheduleViewportSync, { passive: true });
  // iOS Safari can animate the toolbar through the visual viewport as well.
  window.visualViewport?.addEventListener?.('resize', scheduleViewportSync, { passive: true });
  let resizeObs = null;
  if (typeof ResizeObserver !== 'undefined') {
    resizeObs = new ResizeObserver(() => {
      // Observe the displayed canvas box itself: toolbar-driven CSS box changes and
      // orientation changes both arrive here before the browser paints.
      syncViewportNow();
    });
    resizeObs.observe(canvas);
  }

  if (reduceMotion) {
    state.booting = false;
    requestFrame();
  } else {
    // Render frame 0 of the CRT boot splash synchronously so zero blank delay appears before rAF!
    state.bootStart = performance.now();
    renderFrame(state.bootStart);
  }

  return {
    canvas,
    setContent({ projects, language, hero: heroSpec }) {
      const changed = state.projects.length !== projects.length || state.language !== language;
      state.projects = projects;
      state.language = language;
      state.hero = heroSpec;
      if (changed || !cardCanvases.size) paintSlots();
      repaintCards(0);
      paintHero();
      requestFrame();
    },
    setSlot(slotCursor, activeIndex) {
      state.index = activeIndex;
      state.targetRotation = slotCursor * SLOT_ANGLE;
      // A Work selection also updates the CRT reel so scrolling back Home never
      // reveals a stale frame; when called during auto-cycle it is already synced.
      if (state.projects.length && activeIndex !== state.heroReelNext) {
        switchHeroReel(activeIndex, { instant: true });
      }
      requestFrame();
    },
    setDrag(fraction) {
      state.drag = fraction * SLOT_ANGLE;
      requestFrame();
    },
    setScroll(dolly) {
      const next = clamp01(dolly);
      // Leaving Home: snap the still-hidden film ring onto its already synced slot
      // so the frame revealed inside the portal is the exact CRT frame.
      if (state.targetDolly <= 0.001 && next > 0.001) {
        state.rotation = state.targetRotation;
        state.rotVel = 0;
      }
      state.targetDolly = next;
      requestFrame();
    },
    setWorkExit(progress) {
      state.targetWorkExit = clamp01(progress);
      requestFrame();
    },
    setFade(value) {
      state.fade = clamp01(value);
      requestFrame();
    },
    setPointer(x, y) {
      state.pointerTarget.set(x, y);
      requestFrame();
    },
    hitTestCrt(clientX, clientY) {
      if (state.dolly > 0.72 || state.booting) return false;
      camera.updateMatrixWorld();
      ndcClick.set((clientX / state.width) * 2 - 1, -(clientY / state.height) * 2 + 1);
      raycaster.setFromCamera(ndcClick, camera);
      return raycaster.intersectObject(station.mesh, false).length > 0;
    },
    hitTestHardware(clientX, clientY) {
      if (state.dolly > 0.72 || state.booting) {
        state.hoveredKey = null;
        return null;
      }
      camera.updateMatrixWorld();
      ndcClick.set((clientX / state.width) * 2 - 1, -(clientY / state.height) * 2 + 1);
      raycaster.setFromCamera(ndcClick, camera);

      if (raycaster.intersectObjects([station.powerHitProxy, station.powerButton], false).length > 0) {
        state.hoveredKey = null;
        return { part: 'power' };
      }
      if (raycaster.intersectObjects([station.driveHitProxy, station.floppyDisk], true).length > 0) {
        state.hoveredKey = null;
        return { part: 'drive' };
      }
      if (raycaster.intersectObject(station.mesh, false).length > 0) {
        state.hoveredKey = null;
        return { part: 'screen' };
      }
      const keyHit = raycaster.intersectObjects(station.keyMeshes, false)[0];
      if (keyHit) {
        return { part: 'keyboard', keyMesh: keyHit.object };
      }
      if (raycaster.intersectObject(station.keyboardChassis, false).length > 0) {
        return { part: 'keyboard', keyMesh: station.keyMeshes[Math.floor(station.keyMeshes.length * 0.5)] };
      }
      if (raycaster.intersectObjects([station.mouseBtn, station.mouseBody], false).length > 0) {
        state.hoveredKey = null;
        return { part: 'mouse' };
      }
      state.hoveredKey = null;
      return null;
    },
    setHoveredKey(keyMesh) {
      state.hoveredKey = keyMesh || null;
    },
    pressKey(keyMesh) {
      const target = keyMesh || station.keyMeshes[Math.floor(station.keyMeshes.length * 0.5)];
      if (!target) return;
      target.userData.press = 1.0;
      // Subtle sympathetic mechanical ripple across immediately adjacent keys
      for (const k of station.keyMeshes) {
        if (k === target) continue;
        const dist = Math.hypot(k.userData.x - target.userData.x, (k.userData.row - target.userData.row) * 0.08);
        if (dist < 0.13) k.userData.press = Math.max(k.userData.press, 0.36);
      }
      requestFrame();
    },
    pressMouse() {
      state.mousePress = 1.0;
      requestFrame();
    },
    togglePower(forceState) {
      state.powered = typeof forceState === 'boolean' ? forceState : !state.powered;
      state.powerButtonPress = 1.0;
      if (!state.powered) {
        state.crtBooting = false;
      } else {
        state.lastReelSwitch = performance.now();
        state.heroReelZap = 0.24;
      }
      requestFrame();
      return state.powered;
    },
    powerOnBoot(durationMs = CRT_BOOT_MS) {
      if (reduceMotion) {
        state.powered = true;
        state.crtPower = 1;
        state.crtBooting = false;
        requestFrame();
        return;
      }
      state.powered = true;
      state.powerButtonPress = 1.0;
      state.crtBooting = true;
      state.crtBootDuration = durationMs || CRT_BOOT_MS;
      state.crtBootStart = performance.now();
      state.lastReelSwitch = performance.now();
      requestFrame();
    },
    reboot() {
      this.powerOnBoot();
    },
    toggleDisk() {
      state.diskInserted = !state.diskInserted;
      state.diskActivity = 1.0;
      if (state.diskInserted) {
        state.pendingDiskNextReel = true;
      } else {
        state.pendingDiskNextReel = false;
      }
      requestFrame();
      return state.diskInserted;
    },
    ensureDiskInserted() {
      if (state.diskInserted) return;
      state.diskInserted = true;
      state.diskActivity = 1.0;
      state.pendingDiskNextReel = false;
      requestFrame();
    },
    get diskInserted() {
      return state.diskInserted;
    },
    get powered() {
      return state.powered;
    },
    get crtBooting() {
      return state.crtBooting;
    },
    hitTestFilmFrame(clientX, clientY) {
      if (state.dolly < 0.72 || state.booting || state.crtBooting || !state.projects.length) return null;
      ndcClick.set((clientX / state.width) * 2 - 1, -(clientY / state.height) * 2 + 1);
      raycaster.setFromCamera(ndcClick, workCamera);
      const meshes = slots.map((slot) => slot.mesh);
      const hits = raycaster.intersectObjects(meshes, false);
      const frontHit = hits.find((hit) => hit.point.z > 0.5);
      if (!frontHit) return null;
      const slotIndex = slots.findIndex((slot) => slot.mesh === frontHit.object);
      if (slotIndex < 0) return null;
      return {
        slotIndex,
        projectIndex: slotIndex % state.projects.length,
      };
    },
    cycleHeroReel() {
      advanceHeroReel(performance.now());
      requestFrame();
    },
    skipBoot() {
      if (!state.booting) return;
      state.booting = false;
      state.glitch = 0;
      if (!state.revealStart) state.revealStart = performance.now();
      state.lastReelSwitch = performance.now();
    },
    setActive(active) {
      if (state.active === active) return;
      state.active = active;
      cancelAnimationFrame(frameId);
      if (!active) {
        if (!reduceMotion && state.targetDolly > 0.5) {
          state.heroVapor = 1;
          state.heroWasVaporized = true;
        }
        return;
      }
      lastTime = performance.now();
      frameId = requestAnimationFrame(renderFrame);
    },
    get booting() {
      return state.booting;
    },
    dispose() {
      cancelAnimationFrame(frameId);
      resizeObs?.disconnect();
      for (const item of disposables) item.dispose?.();
      post.dispose();
      renderer.dispose();
    },
  };
}
