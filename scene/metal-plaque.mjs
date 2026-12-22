// Full-Bleed Three.js PBR 3D Architectural CNC-Milled Grade-5 Titanium Gallery Stage
// for the Contact ("Metal") finale — echoing Home's sculpted obsidian-and-metal floor:
// - Dithered floating-point GLSL darkroom studio backdrop (ZERO 8-bit color banding, ZERO boxed canvas clip!)
// - Real 3D honed brushed-steel / obsidian architectural plinth floor catching contact shadow & specular bounce
// - Heavyweight CNC-milled Grade-5 Titanium Monoblock Ingot (real 12mm machined thickness, ribbed side walls,
//   45° diamond-cut mirror-chamfered platinum bevels, physically recessed milled bezel pocket on both faces)
// - Real 3D extruded solid-titanium & ruby-enamel Tiger-'王' sculptural reliefs (front emblem + monumental back!)
// - 4 real 3D countersunk titanium hex fasteners + recessed machined optical-emerald Macintosh status jewel
// - High-contrast Leica/Apple studio PMREM lightroom sweeping liquid anisotropic sheen across brushed titanium
// - Natural 3/4 sculptural resting poise, click-email to compose, elastic cord drag in any direction, drag the rim to rotate in 3D, click or swipe-fling to flip 180°!

import * as THREE from '../vendor/three.module.js';
import { detectRenderQuality, gpuRendererFromGL } from './quality.mjs';
import { createPlaqueCord } from './plaque-cord.mjs';
import { measureMixedLayout, paintMixedLayout } from './plaque-text-layout.mjs';
import { createNoiseLutTexture, IGN_DITHER_GLSL, NOISE_LUT_GLSL, mergeStaticGeometries } from './gpu-utils.mjs';
import { MACHINE, SERIF } from './type.mjs';

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

// Four channel accents follow the About paper stack colours (excluding ivory):
// indigo, gold, copper, vermilion — shared with the Contact ledger CSS.
const CHANNEL_LIGHTS = {
  idle: new THREE.Color(0xe6dfd4),
  email: new THREE.Color(0xf6d4aa),
  resume: new THREE.Color(0x3f527c),
  github: new THREE.Color(0xccb184),
  scholar: new THREE.Color(0xcd8651),
  location: new THREE.Color(0xb04035),
};

// Dithered floating-point GLSL darkroom studio cyclorama backdrop (100% immune to 8-bit banding!)
const STUDIO_BG_VERTEX = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.9999, 1.0);
}`;

const STUDIO_BG_FRAGMENT = /* glsl */ `
uniform float uTime;
uniform vec2 uAspect;
uniform vec2 uPointer;
uniform vec2 uSlotCenter;
uniform vec3 uAccent;
uniform sampler2D tNoise;
varying vec2 vUv;

${IGN_DITHER_GLSL}
${NOISE_LUT_GLSL}

float noise(vec2 p) {
  return noiseLut1(tNoise, p);
}

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
  for (int i = 0; i < 4; i++) {
    v += a * noise(p);
    p = rot * p * 2.02 + vec2(1.7, 9.2);
    a *= 0.5;
  }
  return v;
}

void main() {
  vec2 p = (vUv - 0.5) * uAspect;
  vec2 center = (uSlotCenter - 0.5) * uAspect;
  vec2 d = p - center;

  // Deep neutral slate-obsidian gallery darkroom (clean metallic architecture, zero muddy brown)
  vec3 baseDark = vec3(0.032, 0.034, 0.044);
  vec3 midSlate = vec3(0.072, 0.076, 0.094);
  float galleryWash = exp(-dot(d * vec2(0.68, 1.15), d * vec2(0.68, 1.15)) * 1.45);
  float topArchLight = exp(-pow(p.x * 0.72, 2.0) - pow((vUv.y - 0.92) * 1.65, 2.0)) * 0.55;
  vec3 col = mix(baseDark, midSlate, clamp(galleryWash * 0.92 + topArchLight, 0.0, 1.0));

  // Subtle living architectural vapor silk drifting calmly behind the titanium monolith (LUT-accelerated!)
  vec2 flow = vec2(uTime * 0.028, -uTime * 0.016);
  float n1 = fbm(p * 1.55 + flow);
  float n2 = fbm(p * 2.4 - flow * 0.7 + vec2(n1 * 0.85, -n1 * 0.65));
  float mist = smoothstep(0.32, 0.78, n2) * exp(-dot(d * vec2(0.55, 0.95), d * vec2(0.55, 0.95)) * 1.1);

  // Subtle soft gallery spotlight tracking cursor gently across the wall
  vec2 lightPos = center + uPointer * vec2(0.28, 0.16);
  vec2 dl = p - lightPos;
  float spot = exp(-dot(dl * vec2(0.85, 1.25), dl * vec2(0.85, 1.25)) * 2.4);

  col += mix(vec3(0.76, 0.80, 0.88), uAccent, 0.42) * (mist * 0.068 + spot * 0.048);

  // Subtle architectural dark vignette along outer screen edges
  float vig = 1.0 - smoothstep(0.45, 1.48, length((vUv - 0.5) * vec2(1.42, 1.25)));
  col *= mix(0.62, 1.0, vig);

  // Triangular-PDF IGN dithering eliminates ALL 8-bit gradient banding at 1/5th the ALU cost!
  col += ignTriDither(gl_FragCoord.xy + fract(uTime * 13.7) * 17.0) / 170.0;

  gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
}`;

// GPU Dot-Matrix VFD/OLED Shader: renders crisp pixel lattice, phosphor bloom, scanlines & inner well shadow
// at 120fps on GPU from a lightweight crisp text mask (ZERO CPU shadowBlur, ZERO mipmap rebuilds!)
const OLED_VERTEX = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const OLED_FRAGMENT = /* glsl */ `
uniform sampler2D tGlyph;
uniform vec3 uColor;
uniform vec2 uTexSize;
uniform vec2 uLightPos;
varying vec2 vUv;

void main() {
  // Subtle dark optical OLED substrate + top recessed bezel shadow well
  vec3 bg = mix(vec3(0.011, 0.016, 0.025), vec3(0.024, 0.034, 0.050), 1.0 - abs(vUv.y - 0.5) * 1.8);
  float topShadow = smoothstep(0.80, 1.0, vUv.y);
  bg *= (1.0 - topShadow * 0.72);

  // Unlit 4px micro-pixel OLED dot-matrix lattice
  vec2 cell = fract(vUv * vec2(340.0, 34.0));
  float dotMask = smoothstep(0.08, 0.22, cell.x) * (1.0 - smoothstep(0.72, 0.88, cell.x))
                * smoothstep(0.08, 0.22, cell.y) * (1.0 - smoothstep(0.72, 0.88, cell.y));
  bg += vec3(0.016, 0.020, 0.026) * dotMask;

  // Soft radial ambient phosphor wash inside the recessed OLED glass
  vec2 dc = (vUv - 0.5) * vec2(2.2, 1.8);
  float wash = exp(-dot(dc, dc) * 2.2) * 0.095;

  // Crisp glyph core + 8-tap isotropic GPU phosphor glow (replaces slow CPU shadowBlur!)
  float core = texture2D(tGlyph, vUv).r;
  vec2 px = 1.0 / uTexSize;
  float glow =
    texture2D(tGlyph, vUv + vec2( px.x * 2.4,  0.0)).r +
    texture2D(tGlyph, vUv + vec2(-px.x * 2.4,  0.0)).r +
    texture2D(tGlyph, vUv + vec2( 0.0,  px.y * 2.4)).r +
    texture2D(tGlyph, vUv + vec2( 0.0, -px.y * 2.4)).r +
    texture2D(tGlyph, vUv + vec2( px.x * 4.5,  px.y * 3.5)).r * 0.6 +
    texture2D(tGlyph, vUv + vec2(-px.x * 4.5,  px.y * 3.5)).r * 0.6 +
    texture2D(tGlyph, vUv + vec2( px.x * 4.5, -px.y * 3.5)).r * 0.6 +
    texture2D(tGlyph, vUv + vec2(-px.x * 4.5, -px.y * 3.5)).r * 0.6;
  glow /= 6.4;

  // Pointer-coupled diagonal anti-reflective sapphire glass specular sheen across the recessed OLED window
  float diag = (vUv.x - 0.5) * 1.15 + (vUv.y - 0.5) * 0.42 - uLightPos.x * 0.22 + uLightPos.y * 0.08;
  float glassSheen = exp(-diag * diag * 18.0) * 0.055 * (1.0 - topShadow * 0.65);

  // Authentic crisp horizontal OLED/VFD scanline modulation over lit phosphor
  float scan = 0.86 + 0.14 * smoothstep(0.18, 0.5, cell.y);
  vec3 lit = uColor * (core * 1.22 + glow * 0.55) * scan;
  vec3 col = bg + uColor * wash + lit + vec3(0.76, 0.86, 1.0) * glassSheen;
  gl_FragColor = vec4(col, 1.0);
}`;

// Build a rounded-rectangle THREE.Shape or THREE.Path centered at (0, 0)
function makeRoundedShape(w, h, r, asPath = false) {
  const hw = w * 0.5;
  const hh = h * 0.5;
  const s = asPath ? new THREE.Path() : new THREE.Shape();
  s.moveTo(-hw + r, -hh);
  s.lineTo(hw - r, -hh);
  s.quadraticCurveTo(hw, -hh, hw, -hh + r);
  s.lineTo(hw, hh - r);
  s.quadraticCurveTo(hw, hh, hw - r, hh);
  s.lineTo(-hw + r, hh);
  s.quadraticCurveTo(-hw, hh, -hw, hh - r);
  s.lineTo(-hw, -hh + r);
  s.quadraticCurveTo(-hw, -hh, -hw + r, -hh);
  return s;
}

function createRoundedFaceGeometry(w, h, radius) {
  const geo = new THREE.ShapeGeometry(makeRoundedShape(w, h, radius, false), 24);
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  const hw = w * 0.5;
  const hh = h * 0.5;
  for (let i = 0; i < pos.count; i += 1) {
    uv.setXY(i, (pos.getX(i) + hw) / w, (pos.getY(i) + hh) / h);
  }
  geo.computeVertexNormals();
  return geo;
}

// Heavy solid CNC-milled titanium monoblock with wide 45° diamond-cut chamfers
function createMonoblockGeometry(w, h, depth, radius) {
  const geo = new THREE.ExtrudeGeometry(makeRoundedShape(w, h, radius, false), {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.068,
    bevelSize: 0.068,
    bevelSegments: 8,
    curveSegments: 28,
  });
  geo.translate(0, 0, -depth * 0.5);
  geo.computeVertexNormals();
  return geo;
}

// Real 3D proud CNC-machined outer bezel lip framing a physically recessed inner chamber!
function createBezelCollarGeometry(outerW, outerH, outerR, lipWidth, depth) {
  const outer = makeRoundedShape(outerW, outerH, outerR, false);
  const innerW = outerW - lipWidth * 2;
  const innerH = outerH - lipWidth * 2;
  const innerR = Math.max(0.04, outerR - lipWidth * 0.55);
  outer.holes.push(makeRoundedShape(innerW, innerH, innerR, true));

  const geo = new THREE.ExtrudeGeometry(outer, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.015,
    bevelSize: 0.015,
    bevelSegments: 5,
    curveSegments: 24,
  });
  geo.computeVertexNormals();
  return geo;
}

// REAL 3D extruded solid-metal Tiger-'王' sculptural relief (actual beveled metallic geometry!)
function createTiger3DRelief({ scale, depth, bevel, titaniumMat, rubyMat }) {
  const group = new THREE.Group();
  const s = scale / 48;
  const toShape = (pts) => {
    const sh = new THREE.Shape();
    pts.forEach(([x, y], i) => {
      const px = (x - 32) * s;
      const py = -(y - 32) * s;
      if (i === 0) sh.moveTo(px, py);
      else sh.lineTo(px, py);
    });
    sh.closePath();
    return sh;
  };
  const rectShape = (x, y, w, h) => toShape([
    [x, y], [x + w, y], [x + w, y + h], [x, y + h],
  ]);

  const extrudeCfg = {
    depth,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel * 0.85,
    bevelSegments: 3,
  };
  const buildMerged = (shapes, mat) => {
    const entries = shapes.map((sh) => {
      const geo = new THREE.ExtrudeGeometry(sh, extrudeCfg);
      geo.computeVertexNormals();
      return { geometry: geo };
    });
    const merged = mergeStaticGeometries(entries);
    for (const e of entries) e.geometry.dispose();
    if (merged) group.add(new THREE.Mesh(merged, mat));
  };

  buildMerged([
    toShape([[11, 10], [22, 15.5], [20, 22], [12.5, 24.5], [15.5, 18]]),
    toShape([[53, 10], [42, 15.5], [44, 22], [51.5, 24.5], [48.5, 18]]),
    toShape([[11, 27.5], [18, 29.5], [16, 35.5], [21.5, 41.5], [28.5, 52], [28.5, 56], [16.5, 44.5], [12.5, 37], [15, 33.5]]),
    toShape([[53, 27.5], [46, 29.5], [48, 35.5], [42.5, 41.5], [35.5, 52], [35.5, 56], [47.5, 44.5], [51.5, 37], [49, 33.5]]),
    rectShape(24.5, 14.5, 15, 3.2),
    rectShape(26.2, 21.2, 11.6, 3.0),
    rectShape(24.0, 27.8, 16.0, 3.2),
    rectShape(30.4, 14.5, 3.2, 16.5),
  ], titaniumMat);

  buildMerged([
    toShape([[19.5, 33.2], [29, 36.2], [26.8, 39.4], [20.8, 36.8]]),
    toShape([[44.5, 33.2], [35, 36.2], [37.2, 39.4], [43.2, 36.8]]),
    toShape([[32, 40.4], [37, 44.4], [32, 51.2], [27, 44.4]]),
  ], rubyMat);

  return group;
}

// Batched 3D precision countersunk CNC titanium hex-socket fasteners (4 draw calls total for all 8 screws vs 40!)
function createBatchedCornerScrews(placements, pocketMat, flangeMat, headMat, recessMat) {
  const group = new THREE.Group();
  const basePocket = new THREE.CylinderGeometry(0.096, 0.096, 0.012, 24);
  const baseFlange = new THREE.TorusGeometry(0.072, 0.0105, 12, 28);
  const baseHead = new THREE.CylinderGeometry(0.062, 0.070, 0.024, 24);
  const baseInnerRim = new THREE.TorusGeometry(0.034, 0.0045, 8, 16);
  const baseHex = new THREE.CylinderGeometry(0.030, 0.028, 0.026, 6);

  const pocketEntries = [];
  const flangeEntries = [];
  const headEntries = [];
  const recessEntries = [];

  const parentMat = new THREE.Matrix4();
  const localMat = new THREE.Matrix4();
  const pos = new THREE.Vector3();
  const quat = new THREE.Quaternion();
  const scale = new THREE.Vector3(1, 1, 1);
  const euler = new THREE.Euler();

  for (const { x, y, z, rotY, torqueAng } of placements) {
    euler.set(0, rotY, 0);
    quat.setFromEuler(euler);
    pos.set(x, y, z);
    parentMat.compose(pos, quat, scale);

    // Pocket
    euler.set(Math.PI * 0.5, 0, 0);
    localMat.compose(new THREE.Vector3(0, 0, 0), new THREE.Quaternion().setFromEuler(euler), scale);
    pocketEntries.push({ geometry: basePocket, matrix: parentMat.clone().multiply(localMat) });

    // Outer flange + inner bevel ring (same diamond-turned material)
    localMat.makeTranslation(0, 0, 0.008);
    flangeEntries.push({ geometry: baseFlange, matrix: parentMat.clone().multiply(localMat) });
    localMat.makeTranslation(0, 0, 0.0235);
    flangeEntries.push({ geometry: baseInnerRim, matrix: parentMat.clone().multiply(localMat) });

    // Satin crown head
    euler.set(Math.PI * 0.5, 0, 0);
    localMat.compose(new THREE.Vector3(0, 0, 0.011), new THREE.Quaternion().setFromEuler(euler), scale);
    headEntries.push({ geometry: baseHead, matrix: parentMat.clone().multiply(localMat) });

    // 6-lobe hex socket rotated per-fastener
    euler.set(Math.PI * 0.5, torqueAng, 0);
    localMat.compose(new THREE.Vector3(0, 0, 0.013), new THREE.Quaternion().setFromEuler(euler), scale);
    recessEntries.push({ geometry: baseHex, matrix: parentMat.clone().multiply(localMat) });
  }

  for (const [entries, mat] of [
    [pocketEntries, pocketMat],
    [flangeEntries, flangeMat],
    [headEntries, headMat],
    [recessEntries, recessMat],
  ]) {
    const merged = mergeStaticGeometries(entries);
    if (merged) group.add(new THREE.Mesh(merged, mat));
  }

  basePocket.dispose();
  baseFlange.dispose();
  baseHead.dispose();
  baseInnerRim.dispose();
  baseHex.dispose();
  return group;
}

// High-Contrast Watchmaker / Leica Studio PMREM Lightroom:
// Alternating crisp bright silver-platinum softboxes & dark light-absorber flags give real metal unmistakable
// liquid specular contrast & razor-sharp 45° chamfer gleams!
function createTitaniumStudioEnvMap(renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x07080c);
  const disposables = [];

  const addStrip = (color, intensity, w, h, x, y, z) => {
    const geo = new THREE.PlaneGeometry(w, h);
    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(color).multiplyScalar(intensity),
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    mesh.lookAt(0, 0, 0);
    envScene.add(mesh);
    disposables.push(geo, mat);
  };

  // High-contrast watchmaker/Leica lightroom: bright silver-platinum ribbons separated by deep black-flag zones
  addStrip(0xffffff, 7.2, 24, 2.5, -1.6, 9.2, 5.4);
  addStrip(0xfff4e6, 5.4, 20, 0.95, 2.2, 7.6, 7.8);
  addStrip(0xe4eeff, 5.4, 2.9, 15, -10.5, 2.2, 5.8);
  addStrip(0xf9e2c8, 4.8, 3.1, 13, 10.8, -0.6, 5.2);
  addStrip(0xb0b8cc, 2.35, 18, 1.9, 2.6, 3.2, 10.6);
  addStrip(0x7c8290, 2.1, 22, 4.0, 0, -8.4, 5.0);
  addStrip(0xfaf6f0, 6.4, 22, 2.6, 1.0, 8.8, -6.4);
  addStrip(0xe2ecff, 4.8, 2.9, 14, 10.2, 1.8, -5.8);
  addStrip(0xf5d6b4, 4.4, 3.1, 13, -10.2, -0.8, -5.6);

  const rt = pmrem.fromScene(envScene, 0.022);
  for (const item of disposables) item.dispose();
  pmrem.dispose();
  return { texture: rt.texture, rt };
}

// Fine anisotropic horizontal CNC brushed-titanium grain + micro-fluted side-wall textures
function createBrushedTitaniumMaps({ textureScale = 1, anisotropy = 12 } = {}) {
  const w = Math.max(128, Math.round(1024 * textureScale));
  const h = Math.max(64, Math.round(512 * textureScale));
  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = w;
  bumpCanvas.height = h;
  const bctx = bumpCanvas.getContext('2d');

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = w;
  roughCanvas.height = h;
  const rctx = roughCanvas.getContext('2d');

  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, w, h);
  rctx.fillStyle = '#505050';
  rctx.fillRect(0, 0, w, h);

  let seed = 19842026;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let y = 0; y < h; y += 1) {
    const streak = 104 + Math.round((rand() - 0.5) * 62);
    bctx.fillStyle = `rgba(${streak},${streak},${streak},0.65)`;
    bctx.fillRect(0, y, w, 1);

    const rVal = 54 + Math.round(rand() * 58);
    rctx.fillStyle = `rgb(${rVal},${rVal},${rVal})`;
    rctx.fillRect(0, y, w, 1);
  }
  for (let i = 0; i < 640; i += 1) {
    const x = rand() * w;
    const y = rand() * h;
    const len = 35 + rand() * 260;
    const v = rand() > 0.5 ? 192 : 76;
    bctx.fillStyle = `rgba(${v},${v},${v},0.26)`;
    bctx.fillRect(x, y, len, 1);
  }

  const bumpTex = new THREE.CanvasTexture(bumpCanvas);
  bumpTex.wrapS = THREE.RepeatWrapping;
  bumpTex.wrapT = THREE.RepeatWrapping;
  bumpTex.anisotropy = anisotropy;

  const roughTex = new THREE.CanvasTexture(roughCanvas);
  roughTex.wrapS = THREE.RepeatWrapping;
  roughTex.wrapT = THREE.RepeatWrapping;
  roughTex.anisotropy = anisotropy;

  // Precision CNC lathe-milled fine groove bump map for thick solid metal side walls
  const sideCanvas = document.createElement('canvas');
  sideCanvas.width = 64;
  sideCanvas.height = 256;
  const sctx = sideCanvas.getContext('2d');
  for (let y = 0; y < 256; y += 1) {
    const v = Math.round(128 + Math.sin(y * 0.78) * 68);
    sctx.fillStyle = `rgb(${v},${v},${v})`;
    sctx.fillRect(0, y, 64, 1);
  }
  const sideBump = new THREE.CanvasTexture(sideCanvas);
  sideBump.wrapS = THREE.RepeatWrapping;
  sideBump.wrapT = THREE.RepeatWrapping;
  sideBump.anisotropy = anisotropy;
  sideBump.repeat.set(8, 3);

  return { bumpTex, roughTex, sideBump };
}

// Procedural seamless diagonal diamond-braid paracord / silk-nylon PBR maps (albedo, bump, roughness)
function createBraidedCordMaps({ anisotropy = 8 } = {}) {
  const w = 128;
  const h = 256;
  const col = document.createElement('canvas');
  col.width = w;
  col.height = h;
  const cctx = col.getContext('2d');

  const bump = document.createElement('canvas');
  bump.width = w;
  bump.height = h;
  const bctx = bump.getContext('2d');

  const rough = document.createElement('canvas');
  rough.width = w;
  rough.height = h;
  const rctx = rough.getContext('2d');

  const cImg = cctx.createImageData(w, h);
  const bImg = bctx.createImageData(w, h);
  const rImg = rctx.createImageData(w, h);

  const strands = 6;
  for (let y = 0; y < h; y += 1) {
    const v = y / h;
    for (let x = 0; x < w; x += 1) {
      const u = x / w;
      const a = (u * strands + v * strands * 2) * Math.PI * 2;
      const b = (u * strands - v * strands * 2) * Math.PI * 2;
      const sA = Math.sin(a);
      const sB = Math.sin(b);
      const overA = Math.cos(a * 0.5) * Math.cos(b * 0.5) > 0;
      const ridge = overA ? Math.max(0, sA * 0.5 + 0.5) : Math.max(0, sB * 0.5 + 0.5);
      const cross = overA ? Math.max(0, sB * 0.5 + 0.5) : Math.max(0, sA * 0.5 + 0.5);
      const height = Math.pow(ridge, 0.72) * 0.82 + cross * 0.18;
      // Fine twisted fiber micro-striations along each braided strand
      const fiber = Math.sin((overA ? a : b) * 4.0) * 0.08;
      const lum = Math.max(0, Math.min(1, height + fiber));

      // Subtle champagne-titanium tracer thread woven into every 3rd strand
      const tracer = overA && Math.abs(Math.sin((u * strands + v * strands * 2) * Math.PI / 3)) > 0.92 ? 1 : 0;
      const baseR = tracer ? 118 : 48;
      const baseG = tracer ? 102 : 50;
      const baseB = tracer ? 82 : 60;
      const boost = 0.48 + lum * 0.98;

      const idx = (y * w + x) * 4;
      cImg.data[idx] = Math.min(255, Math.round(baseR * boost));
      cImg.data[idx + 1] = Math.min(255, Math.round(baseG * boost));
      cImg.data[idx + 2] = Math.min(255, Math.round(baseB * boost));
      cImg.data[idx + 3] = 255;

      const bv = Math.round(lum * 255);
      bImg.data[idx] = bv;
      bImg.data[idx + 1] = bv;
      bImg.data[idx + 2] = bv;
      bImg.data[idx + 3] = 255;

      const rv = Math.round(220 - lum * 108);
      rImg.data[idx] = rv;
      rImg.data[idx + 1] = rv;
      rImg.data[idx + 2] = rv;
      rImg.data[idx + 3] = 255;
    }
  }
  cctx.putImageData(cImg, 0, 0);
  bctx.putImageData(bImg, 0, 0);
  rctx.putImageData(rImg, 0, 0);

  const setup = (canvasEl, isColor) => {
    const tex = new THREE.CanvasTexture(canvasEl);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(1, 14);
    tex.anisotropy = anisotropy;
    if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  };
  return {
    map: setup(col, true),
    bumpMap: setup(bump, false),
    roughnessMap: setup(rough, false),
  };
}

// Infinity-cove radial alpha fade mask for the 3D brushed dark-steel gallery stage floor
function createFloorAlphaTex() {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(size * 0.5, size * 0.52, size * 0.08, size * 0.5, size * 0.52, size * 0.49);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.42, '#c8c8c8');
  g.addColorStop(0.75, '#3a3a3a');
  g.addColorStop(1, '#000000');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return new THREE.CanvasTexture(c);
}

// Paint Front Brushed Space-Titanium Face with INLAID BACKLIT TRANSLUCENT ACRYLIC (PMMA) Typography!
// Generates 4 synchronized PBR maps ONCE per language: full-res diffuse & emissive (2048x1024),
// plus half-res bump & roughness (1024x512, 4x faster init, identical brushed micro-grain!).
function createFrontFacePainter({ textureScale = 1, anisotropy = 12 } = {}) {
  const w = 2048;
  const h = 1024;
  const pxW = Math.max(1, Math.round(w * textureScale));
  const pxH = Math.max(1, Math.round(h * textureScale));
  const mapScale = textureScale * 0.5;
  const mapW = Math.max(1, Math.round(w * mapScale));
  const mapH = Math.max(1, Math.round(h * mapScale));
  const makeCanvas = (cw = pxW, ch = pxH) => {
    const canvas = document.createElement('canvas');
    canvas.width = cw;
    canvas.height = ch;
    return canvas;
  };
  const diffCanvas = makeCanvas();
  const dctx = diffCanvas.getContext('2d');

  const bumpCanvas = makeCanvas(mapW, mapH);
  const bctx = bumpCanvas.getContext('2d');

  const roughCanvas = makeCanvas(mapW, mapH);
  const rctx = roughCanvas.getContext('2d');

  const emissiveCanvas = makeCanvas();
  const ectx = emissiveCanvas.getContext('2d');

  // Compact band-sized scratch canvas (2048x256 vs 2048x1024 -> 4x faster startup!)
  const bandCanvasH = 256;
  const glyphCanvas = makeCanvas(pxW, Math.max(1, Math.round(bandCanvasH * textureScale)));
  const gctx = glyphCanvas.getContext('2d');

  const diffTex = new THREE.CanvasTexture(diffCanvas);
  diffTex.colorSpace = THREE.SRGBColorSpace;
  diffTex.anisotropy = anisotropy;
  const bumpTex = new THREE.CanvasTexture(bumpCanvas);
  bumpTex.anisotropy = anisotropy;
  const roughTex = new THREE.CanvasTexture(roughCanvas);
  roughTex.anisotropy = anisotropy;
  const emissiveTex = new THREE.CanvasTexture(emissiveCanvas);
  emissiveTex.colorSpace = THREE.SRGBColorSpace;
  emissiveTex.anisotropy = anisotropy;

  const setTracking = (ctx, px) => {
    if ('letterSpacing' in ctx) ctx.letterSpacing = px;
  };

  const SERIF_EN = '"STIX Two Text", Georgia, serif';
  const SERIF_BI = SERIF;

  // Paints ONLY static CNC-milled titanium + neutral-white frosted PMMA acrylic luminance maps
  // (rebuilt ONLY on language change — channel/hover color shifts happen smoothly on GPU at 120fps,
  // and the live Shanghai clock runs on its own tiny 184 KB flush overlay strip!).
  const paintStatic = ({ noteText, lang }) => {
    dctx.setTransform(textureScale, 0, 0, textureScale, 0, 0);
    ectx.setTransform(textureScale, 0, 0, textureScale, 0, 0);
    bctx.setTransform(mapScale, 0, 0, mapScale, 0, 0);
    rctx.setTransform(mapScale, 0, 0, mapScale, 0, 0);

    // Cool architectural brushed space-titanium albedo + matching anisotropic roughness base
    const grad = dctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, '#626674');
    grad.addColorStop(0.24, '#444956');
    grad.addColorStop(0.48, '#30343f');
    grad.addColorStop(0.76, '#484d5b');
    grad.addColorStop(1, '#5e6371');
    dctx.fillStyle = grad;
    dctx.fillRect(0, 0, w, h);

    rctx.fillStyle = '#565656';
    rctx.fillRect(0, 0, w, h);

    let s = 271828;
    const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
    for (let y = 0; y < h; y += 2) {
      const bright = rnd() > 0.48;
      const v = bright ? 244 : 12;
      const a = 0.048 + rnd() * 0.062;
      dctx.fillStyle = `rgba(${v},${v},${Math.min(255, v + 8)},${a.toFixed(3)})`;
      dctx.fillRect(0, y, w, 1.5);

      const rv = 68 + Math.round(rnd() * 44);
      rctx.fillStyle = `rgb(${rv},${rv},${rv})`;
      rctx.fillRect(0, y, w, 2);
    }
    for (let i = 0; i < 420; i += 1) {
      const sx = rnd() * w;
      const sy = rnd() * h;
      const slen = 60 + rnd() * 340;
      dctx.fillStyle = rnd() > 0.5 ? 'rgba(255,255,255,0.055)' : 'rgba(6,8,12,0.065)';
      dctx.fillRect(sx, sy, slen, 1.2);
    }

    const drawEdgeAo = (x0, y0, x1, y1, rx, ry, rw, rh, alpha) => {
      const g = dctx.createLinearGradient(x0, y0, x1, y1);
      g.addColorStop(0, `rgba(4, 5, 8, ${alpha})`);
      g.addColorStop(0.35, `rgba(4, 5, 8, ${(alpha * 0.42).toFixed(3)})`);
      g.addColorStop(1, 'rgba(4, 5, 8, 0)');
      dctx.fillStyle = g;
      dctx.fillRect(rx, ry, rw, rh);
    };
    drawEdgeAo(0, 0, 0, 72, 0, 0, w, 72, 0.64);
    drawEdgeAo(0, h, 0, h - 56, 0, h - 56, w, 56, 0.48);
    drawEdgeAo(0, 0, 66, 0, 0, 0, 66, h, 0.54);
    drawEdgeAo(w, 0, w - 66, 0, w - 66, 0, 66, h, 0.46);

    bctx.fillStyle = '#808080';
    bctx.fillRect(0, 0, w, h);

    ectx.fillStyle = '#000000';
    ectx.fillRect(0, 0, w, h);

    // Helper: Precision CNC-milled titanium cavity + flush-inlaid frosted PMMA acrylic!
    const inlayAcrylicText = (text, x, y, font, {
      align = 'center',
      tracking = '0px',
      surfaceFill = '#ebe4d8',
      emissiveCore = '#ffffff',
      emissiveEdge = '#ded8ce',
      outerSpill = 0.14,
      spillBlur = 14,
      emissiveAlpha = 0.86,
      rimWidth = 2.6,
      bandH = 120,
    }) => {
      const bandTop = Math.max(0, Math.floor(y - bandH));
      const bandHeight = Math.min(bandCanvasH, Math.min(h - bandTop, Math.ceil(bandH * 2)));
      gctx.setTransform(textureScale, 0, 0, textureScale, 0, -bandTop * textureScale);

      for (const ctx of [dctx, bctx, rctx, ectx, gctx]) {
        ctx.textAlign = align;
        ctx.textBaseline = 'middle';
        ctx.font = font;
        setTracking(ctx, tracking);
      }

      const textLayout = measureMixedLayout(dctx, text, x, y, align, 'relative');

      dctx.save();
      dctx.lineJoin = 'round';
      dctx.lineWidth = rimWidth;
      dctx.strokeStyle = 'rgba(3, 4, 7, 0.96)';
      paintMixedLayout(dctx, textLayout, { stroke: true, dx: -1.1, dy: -1.2 });
      dctx.fillStyle = 'rgba(220, 226, 240, 0.34)';
      paintMixedLayout(dctx, textLayout, { dx: 1.4, dy: 1.6 });

      const sheen = dctx.createLinearGradient(x - 360, y - bandH * 0.5, x + 360, y + bandH * 0.5);
      sheen.addColorStop(0, surfaceFill);
      sheen.addColorStop(0.45, '#ffffff');
      sheen.addColorStop(0.68, surfaceFill);
      sheen.addColorStop(1, '#d8d0c4');
      dctx.fillStyle = sheen;
      paintMixedLayout(dctx, textLayout);
      dctx.restore();

      bctx.save();
      bctx.lineJoin = 'round';
      bctx.lineWidth = rimWidth + 1.8;
      bctx.strokeStyle = '#141414';
      paintMixedLayout(bctx, textLayout, { stroke: true });
      bctx.fillStyle = '#cfcfcf';
      paintMixedLayout(bctx, textLayout);
      bctx.restore();

      rctx.fillStyle = '#161616';
      paintMixedLayout(rctx, textLayout);

      if (outerSpill > 0.005) {
        ectx.save();
        ectx.globalAlpha = outerSpill;
        ectx.shadowColor = emissiveEdge;
        ectx.shadowBlur = spillBlur;
        ectx.fillStyle = emissiveEdge;
        paintMixedLayout(ectx, textLayout);
        ectx.restore();
      }

      gctx.clearRect(0, bandTop, w, bandHeight);
      gctx.save();
      gctx.globalCompositeOperation = 'source-over';
      gctx.fillStyle = '#ffffff';
      paintMixedLayout(gctx, textLayout);

      gctx.globalCompositeOperation = 'source-atop';
      const innerGrad = gctx.createLinearGradient(0, y - bandH * 0.44, 0, y + bandH * 0.44);
      innerGrad.addColorStop(0, emissiveEdge);
      innerGrad.addColorStop(0.24, emissiveCore);
      innerGrad.addColorStop(0.66, emissiveCore);
      innerGrad.addColorStop(1, emissiveEdge);
      gctx.fillStyle = innerGrad;
      gctx.fillRect(0, bandTop, w, bandHeight);

      gctx.strokeStyle = emissiveEdge;
      gctx.lineWidth = Math.max(1.8, rimWidth * 1.15);
      gctx.lineJoin = 'round';
      paintMixedLayout(gctx, textLayout, { stroke: true });

      gctx.strokeStyle = 'rgba(8, 10, 14, 0.28)';
      gctx.lineWidth = Math.max(1.2, rimWidth * 0.55);
      paintMixedLayout(gctx, textLayout, { stroke: true, dy: -1.3 });
      gctx.restore();

      ectx.save();
      ectx.globalAlpha = emissiveAlpha;
      const srcH = Math.min(glyphCanvas.height, Math.ceil(bandHeight * textureScale));
      const dstY = Math.floor(bandTop * textureScale);
      if (srcH > 0) {
        ectx.setTransform(1, 0, 0, 1, 0, 0);
        ectx.drawImage(glyphCanvas, 0, 0, glyphCanvas.width, srcH, 0, dstY, ectx.canvas.width, srcH);
      }
      ectx.restore();
    };

    // Top-left warm alabaster backlit acrylic signature beside the 3D Tiger-'王' metal relief
    inlayAcrylicText('WANG HAO', 244, 155, `italic 600 46px ${SERIF_EN}`, {
      align: 'left',
      tracking: '2px',
      surfaceFill: '#efe8dc',
      emissiveCore: '#fff8ee',
      emissiveEdge: '#d8cfc0',
      outerSpill: 0.14,
      spillBlur: 12,
      emissiveAlpha: 0.72,
      rimWidth: 2.2,
      bandH: 54,
    });

    // Precision CNC-milled horizontal datum grooves framing the central acrylic & lower ASCII screen zones
    for (const gy of [232, 742]) {
      dctx.fillStyle = 'rgba(0, 0, 0, 0.70)';
      dctx.fillRect(148, gy, w - 296, 3);
      dctx.fillStyle = 'rgba(255, 250, 242, 0.28)';
      dctx.fillRect(148, gy + 3, w - 296, 1.5);
      bctx.fillStyle = '#181818';
      bctx.fillRect(148, gy, w - 296, 4.5);
      rctx.fillStyle = '#262626';
      rctx.fillRect(148, gy, w - 296, 4.5);
    }

    // Centerpiece: Precision CNC-inlaid frosted translucent acrylic email (neutral luminance tinted live by GPU!)
    const email = 'wh18307094479@gmail.com';
    ectx.save();
    const grainGlint = ectx.createRadialGradient(w * 0.5, 452, 60, w * 0.5, 452, 700);
    grainGlint.addColorStop(0, '#f2eadc');
    grainGlint.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ectx.globalAlpha = 0.085;
    ectx.fillStyle = grainGlint;
    ectx.fillRect(240, 404, w - 480, 96);
    ectx.restore();

    inlayAcrylicText(email, w * 0.5, 452, `400 108px ${SERIF_EN}`, {
      align: 'center',
      tracking: '0px',
      surfaceFill: '#f2ebe0',
      emissiveCore: '#ffffff',
      emissiveEdge: '#e0d8cc',
      outerSpill: 0.17,
      spillBlur: 14,
      emissiveAlpha: 0.92,
      rimWidth: 3.4,
      bandH: 112,
    });

    // Recessed CNC channel groove for the live GPU-animated light-pipe filament beneath the email
    const lineW = 1080;
    const lx = w * 0.5 - lineW * 0.5;
    const ly = 532;
    const lh = 3.5;
    dctx.fillStyle = 'rgba(3, 4, 7, 0.92)';
    dctx.fillRect(lx - 2, ly - 2, lineW + 4, lh + 4);
    bctx.fillStyle = '#181818';
    bctx.fillRect(lx - 2, ly - 2, lineW + 4, lh + 4);
    rctx.fillStyle = '#161616';
    rctx.fillRect(lx, ly, lineW, lh);

    // Concise specialty smoked-acrylic inlay below email: crisp serif with generous tracking.
    inlayAcrylicText(noteText, w * 0.5, 622, lang === 'zh' ? `400 40px ${SERIF_BI}` : `400 39px ${SERIF_EN}`, {
      align: 'center',
      tracking: lang === 'zh' ? '3.8px' : '1.2px',
      surfaceFill: '#e6dfd3',
      emissiveCore: '#f8f2e8',
      emissiveEdge: '#cfc6b8',
      outerSpill: 0.05,
      spillBlur: 7,
      emissiveAlpha: 0.72,
      rimWidth: 1.7,
      bandH: 50,
    });

    // Recessed dark milled bay footprint in the lower zone where the real 3D ASCII OLED screen seats!
    dctx.fillStyle = 'rgba(4, 5, 8, 0.92)';
    dctx.fillRect(280, 796, w - 560, 152);

    for (const ctx of [dctx, bctx, rctx, ectx, gctx]) {
      ctx.textAlign = 'left';
      setTracking(ctx, '0px');
    }

    diffTex.needsUpdate = true;
    bumpTex.needsUpdate = true;
    roughTex.needsUpdate = true;
    emissiveTex.needsUpdate = true;
  };

  return { diffTex, bumpTex, roughTex, emissiveTex, paintStatic };
}

// Compact dedicated flush inlaid-acrylic Shanghai clock painter (184 KB upload vs 33.5 MB, 0 mipmap rebuilds!)
function createClockStripPainter({ anisotropy = 12 } = {}) {
  const w = 640;
  const h = 72;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = false;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = anisotropy;

  const setTracking = (c, px) => {
    if ('letterSpacing' in c) c.letterSpacing = px;
  };

  const paint = ({ clockText, cityText, lang }) => {
    ctx.clearRect(0, 0, w, h);
    const telemetryStr = `${cityText}  ·  ${clockText}`;
    const telemetryFont = `500 35px ${SERIF}`;
    const telemetryTrack = lang === 'zh' ? '2.5px' : '3px';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.font = telemetryFont;
    setTracking(ctx, telemetryTrack);

    const anchorX = w - 8;
    const anchorY = h * 0.5;
    const textLayout = measureMixedLayout(ctx, telemetryStr, anchorX, anchorY, 'right', 'relative');

    // Dark CNC titanium cavity outline + subtle jade-emerald acrylic backlight + crisp milky-jade face
    ctx.save();
    ctx.lineJoin = 'round';
    ctx.lineWidth = 2.4;
    ctx.strokeStyle = 'rgba(3, 4, 7, 0.94)';
    paintMixedLayout(ctx, textLayout, { stroke: true, dx: -1.0, dy: -1.0 });

    ctx.shadowColor = 'rgba(61, 224, 128, 0.65)';
    ctx.shadowBlur = 7;
    ctx.fillStyle = '#dcffea';
    paintMixedLayout(ctx, textLayout);

    ctx.shadowBlur = 0;
    ctx.fillStyle = '#f2fff7';
    paintMixedLayout(ctx, textLayout);
    ctx.restore();

    setTracking(ctx, '0px');
    tex.needsUpdate = true;

    // Return normalized position of the sapphire emerald LED jewel on the 2048x1024 front faceplate
    const ledCanvasX = (2048 - 166) - textLayout.totalWidth - 44;
    return { ledU: ledCanvasX / 2048, ledV: 1 - 155 / 1024 };
  };

  return { tex, paint, width: w, height: h };
}

// Lightweight crisp text mask painter for the GPU-shaded Recessed ASCII Dot-Matrix VFD/OLED Screen!
// Eliminates expensive per-frame CPU shadowBlur and mipmap generation (425 KB upload, 0 mipmap rebuilds).
function createAsciiScreenPainter() {
  const w = 1024;
  const h = 104;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  const tex = new THREE.CanvasTexture(canvas);
  tex.generateMipmaps = false;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;

  const SCRAMBLE_GLYPHS = '!#$%&*+-/:;<=>?@[]^~0123456789ABCDEF';
  const ASCII_TAGS = {
    idle: 'SYS::RDY',
    email: 'MAIL::TX',
    resume: '3D::FILE',
    github: 'GIT::SRC',
    scholar: 'OPT::PUB',
    location: 'LOC::SHA',
  };
  const METER_FRAMES = [
    '[|:::.]',
    '[||::.]',
    '[|||:.]',
    '[||||:]',
    '[.||||]',
    '[::|||]',
    '[:::||]',
    '[.::|.]',
  ];

  const paint = ({ channel, text, lang, time, decodeProg }) => {
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, w, h);

    const tag = ASCII_TAGS[channel] || 'SYS::RDY';
    const meter = METER_FRAMES[Math.floor(time * 5.2) % METER_FRAMES.length];
    const cursorOn = Math.floor(time * 2.2) % 2 === 0;

    // Crisp ASCII corner telemetry brackets
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.36)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(12, 23); ctx.lineTo(12, 12); ctx.lineTo(26, 12);
    ctx.moveTo(w - 26, 12); ctx.lineTo(w - 12, 12); ctx.lineTo(w - 12, 23);
    ctx.moveTo(12, h - 23); ctx.lineTo(12, h - 12); ctx.lineTo(26, h - 12);
    ctx.moveTo(w - 26, h - 12); ctx.lineTo(w - 12, h - 12); ctx.lineTo(w - 12, h - 23);
    ctx.stroke();
    ctx.restore();

    // Decode scramble transition: characters resolve left-to-right from ASCII glyph noise!
    const chars = [...(text || '')];
    const resolved = Math.floor(clamp(decodeProg, 0, 1) * (chars.length + 1));
    let shown = '';
    for (let i = 0; i < chars.length; i += 1) {
      if (i < resolved || chars[i] === ' ' || chars[i] === '·') {
        shown += chars[i];
      } else {
        const idx = Math.abs(Math.floor(time * 28) + i * 7) % SCRAMBLE_GLYPHS.length;
        shown += SCRAMBLE_GLYPHS[idx];
      }
    }

    ctx.save();
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffffff';

    // Left ASCII prompt tag
    ctx.textAlign = 'left';
    ctx.globalAlpha = 0.88;
    ctx.font = '400 29px "VT323", "SFMono-Regular", Menlo, monospace';
    const tagLayout = measureMixedLayout(ctx, `[${tag}] >`, 28, h * 0.52, 'left', 'center');
    paintMixedLayout(ctx, tagLayout);

    // Center live dot-matrix status message + blinking ASCII block cursor
    ctx.textAlign = 'center';
    ctx.globalAlpha = 1.0;
    ctx.font = lang === 'zh'
      ? `400 26px ${MACHINE}`
      : '400 31px "VT323", "SFMono-Regular", Menlo, monospace';
    const msgDisplay = `${shown}${cursorOn ? ' ▋' : '  '}`;
    const msgLayout = measureMixedLayout(ctx, msgDisplay, w * 0.515, h * 0.52, 'center', 'center');
    paintMixedLayout(ctx, msgLayout);

    // Right animated ASCII signal meter
    ctx.textAlign = 'right';
    ctx.globalAlpha = 0.86;
    ctx.font = '400 28px "VT323", "SFMono-Regular", Menlo, monospace';
    const meterLayout = measureMixedLayout(ctx, meter, w - 28, h * 0.52, 'right', 'center');
    paintMixedLayout(ctx, meterLayout);
    ctx.restore();

    tex.needsUpdate = true;
  };

  return { tex, paint, width: w, height: h };
}

// Paint laser-etched Back Brushed Titanium Chamber (hosts the monumental real 3D extruded Tiger-'王' metal relief!)
function createBackFaceTextures({ textureScale = 1, anisotropy = 12 } = {}) {
  const w = 2048;
  const h = 1024;
  const pxW = Math.max(1, Math.round(w * textureScale));
  const pxH = Math.max(1, Math.round(h * textureScale));
  const diff = document.createElement('canvas');
  diff.width = pxW;
  diff.height = pxH;
  const ctx = diff.getContext('2d');
  ctx.setTransform(textureScale, 0, 0, textureScale, 0, 0);

  const bumpScale = textureScale * 0.5;
  const bump = document.createElement('canvas');
  bump.width = Math.max(1, Math.round(w * bumpScale));
  bump.height = Math.max(1, Math.round(h * bumpScale));
  const bctx = bump.getContext('2d');
  bctx.setTransform(bumpScale, 0, 0, bumpScale, 0, 0);

  const grad = ctx.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, '#5a5e6a');
  grad.addColorStop(0.5, '#353842');
  grad.addColorStop(1, '#5e626e');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  let bs = 842026;
  const brnd = () => { bs = (bs * 1664525 + 1013904223) >>> 0; return bs / 4294967296; };
  for (let y = 0; y < h; y += 2) {
    const bright = brnd() > 0.48;
    const v = bright ? 240 : 14;
    ctx.fillStyle = `rgba(${v},${v},${v},${(0.04 + brnd() * 0.05).toFixed(3)})`;
    ctx.fillRect(0, y, w, 1.5);
  }

  // Subtle recessed inner-bezel AO on back chamber
  const aoTop = ctx.createLinearGradient(0, 0, 0, 56);
  aoTop.addColorStop(0, 'rgba(6, 7, 10, 0.52)');
  aoTop.addColorStop(1, 'rgba(6, 7, 10, 0)');
  ctx.fillStyle = aoTop;
  ctx.fillRect(0, 0, w, 56);

  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, w, h);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
  ctx.font = 'italic 600 56px "STIX Two Text", Georgia, serif';
  ctx.fillText('WANG HAO', w * 0.5, h * 0.74 + 3);
  ctx.fillStyle = '#f4f0e8';
  ctx.fillText('WANG HAO', w * 0.5, h * 0.74);

  ctx.fillStyle = 'rgba(236, 234, 228, 0.72)';
  ctx.font = '500 28px "STIX Two Text", Georgia, serif';
  if ('letterSpacing' in ctx) ctx.letterSpacing = '4.5px';
  ctx.fillText('GRADE-5 TITANIUM  ·  MODEL SYSTEMS  ·  SHANGHAI', w * 0.5, h * 0.84);
  if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';

  bctx.textAlign = 'center';
  bctx.textBaseline = 'middle';
  bctx.fillStyle = '#3a3a3a';
  bctx.font = 'italic 600 56px "STIX Two Text", Georgia, serif';
  bctx.fillText('WANG HAO', w * 0.5, h * 0.74);
  bctx.fillStyle = '#4a4a4a';
  bctx.font = '500 28px "STIX Two Text", Georgia, serif';
  if ('letterSpacing' in bctx) bctx.letterSpacing = '4.5px';
  bctx.fillText('GRADE-5 TITANIUM  ·  MODEL SYSTEMS  ·  SHANGHAI', w * 0.5, h * 0.84);
  if ('letterSpacing' in bctx) bctx.letterSpacing = '0px';

  const diffTex = new THREE.CanvasTexture(diff);
  diffTex.colorSpace = THREE.SRGBColorSpace;
  diffTex.anisotropy = anisotropy;
  const bumpTex = new THREE.CanvasTexture(bump);
  bumpTex.anisotropy = anisotropy;
  return { diffTex, bumpTex };
}

export function initMetalPlaque({ section, canvas, slotEl, getCopy, reduceMotion = false }) {
  if (!section || !canvas) return null;

  let renderer = null;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    });
    renderer.debug.checkShaderErrors = false;
  } catch {
    return null;
  }
  const quality = detectRenderQuality({
    maxTextureSize: renderer.capabilities?.maxTextureSize || 4096,
    gpuRenderer: gpuRendererFromGL(renderer.getContext()),
  });
  if (canvas?.dataset) canvas.dataset.quality = quality.tier;
  renderer.setPixelRatio(Math.min(quality.plaquePixelRatio, window.devicePixelRatio || 1));
  const maxAniso = Math.min(quality.anisotropy, renderer.capabilities?.getMaxAnisotropy?.() || quality.anisotropy);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.16;

  const scene = new THREE.Scene();
  const { texture: envMap, rt: envMapRt } = createTitaniumStudioEnvMap(renderer);
  const bgNoiseTex = createNoiseLutTexture(256, 3037);
  scene.environment = envMap;

  const camera = new THREE.PerspectiveCamera(28, 1.6, 0.1, 90);
  camera.position.set(0, 0.18, 9.8);
  camera.lookAt(0, 0, 0);

  // 1. Dithered Full-Bleed Architectural Darkroom Studio Cyclorama Backdrop (ZERO banding!)
  const bgMat = new THREE.ShaderMaterial({
    vertexShader: STUDIO_BG_VERTEX,
    fragmentShader: STUDIO_BG_FRAGMENT,
    uniforms: {
      uTime: { value: 0 },
      uAspect: { value: new THREE.Vector2(1.6, 1.0) },
      uPointer: { value: new THREE.Vector2(0, 0) },
      uSlotCenter: { value: new THREE.Vector2(0.5, 0.5) },
      uAccent: { value: new THREE.Color(0xe6dfd4) },
      tNoise: { value: bgNoiseTex },
    },
    depthTest: false,
    depthWrite: false,
  });
  const bgQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), bgMat);
  bgQuad.frustumCulled = false;
  bgQuad.renderOrder = -20;
  scene.add(bgQuad);

  // 2. Architectural Watchmaker Studio Lighting (broad overhead key + grazing directional specular strips!)
  const hemi = new THREE.HemisphereLight(0xf4f6fa, 0x1a1c22, 0.72);
  scene.add(hemi);

  const keyLight = new THREE.DirectionalLight(0xffffff, 2.35);
  keyLight.position.set(-4.6, 6.4, 5.8);
  scene.add(keyLight);

  const grazingLight = new THREE.DirectionalLight(0xffe8cc, 1.65);
  grazingLight.position.set(6.2, 2.8, 3.4);
  scene.add(grazingLight);

  const rimLight = new THREE.DirectionalLight(0xe6dfd4, 1.35);
  rimLight.position.set(3.2, -3.4, 2.6);
  scene.add(rimLight);

  // Back-side directional light so 180° flip showcases crisp 3D Tiger-'王' metal relief facets
  const backKey = new THREE.DirectionalLight(0xfff5ea, 1.9);
  backKey.position.set(3.8, 5.2, -6.0);
  scene.add(backKey);

  const { bumpTex: brushedBump, roughTex: brushedRough, sideBump } = createBrushedTitaniumMaps({
    textureScale: quality.plaqueTextureScale,
    anisotropy: maxAniso,
  });
  const frontPainter = createFrontFacePainter({
    textureScale: quality.plaqueTextureScale,
    anisotropy: maxAniso,
  });
  const clockPainter = createClockStripPainter({ anisotropy: maxAniso });
  const asciiPainter = createAsciiScreenPainter();
  const backTextures = createBackFaceTextures({
    textureScale: quality.plaqueTextureScale,
    anisotropy: maxAniso,
  });

  // Stage Root anchors the entire 3D titanium ingot + dark-steel architectural plinth to [data-metal-slot]!
  const stageRoot = new THREE.Group();
  scene.add(stageRoot);

  // 3. Real 3D Honed Brushed-Steel / Obsidian Plinth Floor beneath the hovering titanium ingot!
  const floorAlpha = createFloorAlphaTex();
  const floorBump = brushedBump.clone();
  floorBump.needsUpdate = true;
  floorBump.repeat.set(4, 3);
  const floorRough = brushedRough.clone();
  floorRough.needsUpdate = true;
  floorRough.repeat.set(4, 3);
  const floorMat = new THREE.MeshStandardMaterial({
    color: 0x1d2029,
    metalness: 0.76,
    roughness: 0.42,
    roughnessMap: floorRough,
    bumpMap: floorBump,
    bumpScale: 0.008,
    alphaMap: floorAlpha,
    transparent: true,
    opacity: 0.88,
    envMapIntensity: 1.1,
    depthWrite: false,
  });
  const studioFloor = new THREE.Mesh(new THREE.PlaneGeometry(18, 12), floorMat);
  studioFloor.rotation.x = -Math.PI * 0.5;
  studioFloor.position.set(0, -1.78, -0.2);
  studioFloor.renderOrder = -2;
  stageRoot.add(studioFloor);

  // Grounded elliptical contact shadow directly beneath the solid titanium ingot on the dark-steel floor
  const shCanvas = document.createElement('canvas');
  shCanvas.width = 512;
  shCanvas.height = 192;
  const shCtx = shCanvas.getContext('2d');
  const shGrad = shCtx.createRadialGradient(256, 96, 12, 256, 96, 240);
  shGrad.addColorStop(0, 'rgba(0, 0, 0, 0.82)');
  shGrad.addColorStop(0.45, 'rgba(0, 0, 0, 0.46)');
  shGrad.addColorStop(0.78, 'rgba(0, 0, 0, 0.14)');
  shGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  shCtx.fillStyle = shGrad;
  shCtx.fillRect(0, 0, 512, 192);
  const contactShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(6.8, 2.2),
    new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(shCanvas), transparent: true, opacity: 0.92, depthWrite: false }),
  );
  contactShadow.rotation.x = -Math.PI * 0.5;
  contactShadow.position.set(0, -1.77, 0.08);
  contactShadow.renderOrder = -1;
  stageRoot.add(contactShadow);

  // 4. Master Heavyweight CNC-Milled Grade-5 Titanium Monoblock Assembly
  // ZYX Euler order (R = Rz(swing) · Ry(swivel) · Rx(hinge)) mirrors the physical lanyard
  // kinematic chain: in-plane pendulum swing -> vertical rope swivel -> top bail hinge.
  // Because Ry acts outside Rx, rotating left/right while flipped orbits cleanly around the
  // vertical cord with ropeLocal.x === 0 instead of skewering sideways through solid titanium.
  const plaqueGroup = new THREE.Group();
  plaqueGroup.rotation.order = 'ZYX';
  stageRoot.add(plaqueGroup);

  const W = 5.42;
  const H = 2.66;
  const DEPTH = 0.24; // + 2 * 0.068 bevels = 0.376 total physical solid-metal thickness!
  const LIP_W = 0.13;

  // 4A. Core Solid CNC Monoblock: raw satin titanium side walls + 45° diamond-cut platinum-silver bevels!
  const monoblockFaceMat = new THREE.MeshStandardMaterial({
    color: 0x3b3e48,
    metalness: 0.88,
    roughness: 0.3,
    roughnessMap: brushedRough,
    bumpMap: brushedBump,
    bumpScale: 0.012,
    envMapIntensity: 1.65,
  });
  const diamondChamferMat = new THREE.MeshPhysicalMaterial({
    color: 0xd8d5ce,
    metalness: 0.98,
    roughness: 0.14,
    bumpMap: sideBump,
    bumpScale: 0.008,
    clearcoat: 0.34,
    clearcoatRoughness: 0.14,
    envMapIntensity: 2.1,
  });
  const slabMesh = new THREE.Mesh(
    createMonoblockGeometry(W, H, DEPTH, 0.18),
    [monoblockFaceMat, diamondChamferMat],
  );
  plaqueGroup.add(slabMesh);

  // 4B. Real 3D Proud CNC Machined Outer Bezel Lip on Front (+Z) & Back (-Z) framing the recessed chambers!
  const bezelTopMat = new THREE.MeshPhysicalMaterial({
    color: 0xc2c0ba,
    metalness: 0.96,
    roughness: 0.22,
    roughnessMap: brushedRough,
    bumpMap: brushedBump,
    bumpScale: 0.01,
    clearcoat: 0.22,
    clearcoatRoughness: 0.2,
    envMapIntensity: 1.9,
  });
  const bezelGeo = createBezelCollarGeometry(W - 0.02, H - 0.02, 0.16, LIP_W, 0.032);
  const frontBezel = new THREE.Mesh(bezelGeo, [bezelTopMat, diamondChamferMat]);
  frontBezel.position.z = DEPTH * 0.5 + 0.056;
  plaqueGroup.add(frontBezel);

  // Precision hairline inner diamond-turned micro-step collar catching bright specular glints around the pocket!
  const innerStepGeo = createBezelCollarGeometry(W - LIP_W * 2 + 0.028, H - LIP_W * 2 + 0.028, 0.095, 0.026, 0.014);
  const frontInnerStep = new THREE.Mesh(innerStepGeo, [diamondChamferMat, diamondChamferMat]);
  frontInnerStep.position.z = DEPTH * 0.5 + 0.068;
  plaqueGroup.add(frontInnerStep);

  const backBezel = new THREE.Mesh(bezelGeo, [bezelTopMat, diamondChamferMat]);
  backBezel.position.z = -(DEPTH * 0.5 + 0.056);
  backBezel.rotation.y = Math.PI;
  plaqueGroup.add(backBezel);

  const backInnerStep = new THREE.Mesh(innerStepGeo, [diamondChamferMat, diamondChamferMat]);
  backInnerStep.position.z = -(DEPTH * 0.5 + 0.068);
  backInnerStep.rotation.y = Math.PI;
  plaqueGroup.add(backInnerStep);

  // 4C. Recessed Anodized Brushed Space-Titanium Faceplates seated inside the milled 3D bezels!
  const faceW = W - LIP_W * 2 + 0.02;
  const faceH = H - LIP_W * 2 + 0.02;
  const faceGeo = createRoundedFaceGeometry(faceW, faceH, 0.09);

  const frontMat = new THREE.MeshPhysicalMaterial({
    map: frontPainter.diffTex,
    bumpMap: frontPainter.bumpTex,
    bumpScale: 0.032,
    roughnessMap: frontPainter.roughTex,
    roughness: 0.96,
    metalness: 0.84,
    emissive: new THREE.Color(0xffe9cc),
    emissiveMap: frontPainter.emissiveTex,
    emissiveIntensity: 1.06,
    clearcoat: 0.22,
    clearcoatRoughness: 0.22,
    envMapIntensity: 1.92,
  });
  const frontPlate = new THREE.Mesh(faceGeo, frontMat);
  frontPlate.position.z = DEPTH * 0.5 + 0.07;
  plaqueGroup.add(frontPlate);

  // Dedicated flush inlaid-acrylic Shanghai clock overlay (184 KB upload/s vs 33.5 MB/s!)
  const clockWorldW = (clockPainter.width / 2048) * faceW;
  const clockWorldH = (clockPainter.height / 1024) * faceH;
  const clockRightU = (2048 - 166 + 8) / 2048;
  const clockCenterU = clockRightU - (clockPainter.width * 0.5) / 2048;
  const clockCenterV = 1 - 155 / 1024;
  const clockPlate = new THREE.Mesh(
    new THREE.PlaneGeometry(clockWorldW, clockWorldH),
    new THREE.MeshBasicMaterial({
      map: clockPainter.tex,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      toneMapped: false,
    }),
  );
  clockPlate.position.set((clockCenterU - 0.5) * faceW, (clockCenterV - 0.5) * faceH, DEPTH * 0.5 + 0.073);
  plaqueGroup.add(clockPlate);

  // Flush GPU-animated inlaid acrylic light-pipe filament beneath the email (tapered horizontal glow, zero Canvas2D repaint on hover!)
  const filCanvas = document.createElement('canvas');
  filCanvas.width = 256;
  filCanvas.height = 16;
  const fctx = filCanvas.getContext('2d');
  const fGrad = fctx.createLinearGradient(0, 0, 256, 0);
  fGrad.addColorStop(0, 'rgba(255,255,255,0.08)');
  fGrad.addColorStop(0.18, 'rgba(255,244,228,0.78)');
  fGrad.addColorStop(0.5, 'rgba(255,255,255,1.0)');
  fGrad.addColorStop(0.82, 'rgba(255,244,228,0.78)');
  fGrad.addColorStop(1, 'rgba(255,255,255,0.08)');
  const vGrad = fctx.createLinearGradient(0, 0, 0, 16);
  vGrad.addColorStop(0, 'rgba(255,255,255,0)');
  vGrad.addColorStop(0.32, 'rgba(255,255,255,0.45)');
  vGrad.addColorStop(0.5, 'rgba(255,255,255,1)');
  vGrad.addColorStop(0.68, 'rgba(255,255,255,0.45)');
  vGrad.addColorStop(1, 'rgba(255,255,255,0)');
  fctx.fillStyle = vGrad;
  fctx.fillRect(0, 0, 256, 16);
  fctx.globalCompositeOperation = 'source-in';
  fctx.fillStyle = fGrad;
  fctx.fillRect(0, 0, 256, 16);
  const filTex = new THREE.CanvasTexture(filCanvas);
  filTex.generateMipmaps = false;
  filTex.minFilter = THREE.LinearFilter;
  const filamentMat = new THREE.MeshBasicMaterial({
    map: filTex,
    color: new THREE.Color(0xffe9cc),
    transparent: true,
    opacity: 0.92,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    toneMapped: false,
  });
  const emailFilamentMesh = new THREE.Mesh(
    new THREE.PlaneGeometry((1080 / 2048) * faceW, (14 / 1024) * faceH),
    filamentMat,
  );
  emailFilamentMesh.position.set(0, (1 - 534 / 1024 - 0.5) * faceH, DEPTH * 0.5 + 0.0745);
  plaqueGroup.add(emailFilamentMesh);

  // Ultra-fast invisible raycast proxies (16 triangles TOTAL vs ~9,000 extruded bevel triangles!)
  const proxyMat = new THREE.MeshBasicMaterial({ visible: false });
  const frontFaceProxy = new THREE.Mesh(new THREE.PlaneGeometry(faceW, faceH), proxyMat);
  frontFaceProxy.position.z = DEPTH * 0.5 + 0.076;
  plaqueGroup.add(frontFaceProxy);

  const backFaceProxy = new THREE.Mesh(new THREE.PlaneGeometry(faceW, faceH), proxyMat);
  backFaceProxy.position.z = -(DEPTH * 0.5 + 0.076);
  backFaceProxy.rotation.y = Math.PI;
  plaqueGroup.add(backFaceProxy);

  const plaqueRimProxy = new THREE.Mesh(new THREE.BoxGeometry(W + 0.136, H + 0.136, DEPTH + 0.144), proxyMat);
  plaqueGroup.add(plaqueRimProxy);
  const plaqueRaycastTargets = [frontFaceProxy, backFaceProxy, plaqueRimProxy];

  const backMat = new THREE.MeshPhysicalMaterial({
    map: backTextures.diffTex,
    bumpMap: backTextures.bumpTex,
    bumpScale: 0.026,
    roughnessMap: brushedRough,
    roughness: 0.3,
    metalness: 0.86,
    clearcoat: 0.16,
    clearcoatRoughness: 0.3,
    envMapIntensity: 1.8,
  });
  const backPlate = new THREE.Mesh(faceGeo, backMat);
  backPlate.position.z = -(DEPTH * 0.5 + 0.07);
  backPlate.rotation.y = Math.PI;
  plaqueGroup.add(backPlate);

  // 4D. REAL 3D EXTRUDED SOLID-TITANIUM & RUBY-ENAMEL TIGER-'王' SCULPTURAL RELIEFS!
  const reliefTitaniumMat = new THREE.MeshPhysicalMaterial({
    color: 0xe6e1d8,
    metalness: 0.96,
    roughness: 0.16,
    clearcoat: 0.3,
    clearcoatRoughness: 0.16,
    envMapIntensity: 2.0,
  });
  const reliefRubyMat = new THREE.MeshPhysicalMaterial({
    color: 0xc93a2e,
    metalness: 0.25,
    roughness: 0.14,
    clearcoat: 0.9,
    clearcoatRoughness: 0.1,
    envMapIntensity: 1.6,
  });

  // Front upper-left precision 3D Tiger-'王' metal badge
  const frontBadge = createTiger3DRelief({
    scale: 0.23,
    depth: 0.015,
    bevel: 0.004,
    titaniumMat: reliefTitaniumMat,
    rubyMat: reliefRubyMat,
  });
  frontBadge.position.set(-faceW * 0.5 + 0.44, faceH * 0.5 - 0.365, DEPTH * 0.5 + 0.072);
  plaqueGroup.add(frontBadge);

  // Back monumental 3D sculpted solid-titanium & ruby-enamel Tiger-'王' centerpiece!
  const backCrest = createTiger3DRelief({
    scale: 0.98,
    depth: 0.036,
    bevel: 0.01,
    titaniumMat: reliefTitaniumMat,
    rubyMat: reliefRubyMat,
  });
  backCrest.position.set(0, 0.24, -(DEPTH * 0.5 + 0.074));
  backCrest.rotation.y = Math.PI;
  plaqueGroup.add(backCrest);

  // 4E. 8 Real 3D Countersunk Machined Titanium Hex-Socket Fasteners batched into 4 draw calls!
  const screwPocketMat = new THREE.MeshStandardMaterial({ color: 0x0c0e14, metalness: 0.72, roughness: 0.52 });
  const screwHeadMat = new THREE.MeshPhysicalMaterial({
    color: 0xdcd9d2,
    metalness: 0.98,
    roughness: 0.14,
    clearcoat: 0.28,
    envMapIntensity: 2.25,
  });
  const screwRecessMat = new THREE.MeshStandardMaterial({ color: 0x07080c, metalness: 0.35, roughness: 0.88 });
  const pinOffX = faceW * 0.5 - 0.19;
  const pinOffY = faceH * 0.5 - 0.18;
  const screwPlacements = [];
  let screwIdx = 0;
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      const torqueAng = screwIdx * 0.42 + 0.18;
      screwIdx += 1;
      screwPlacements.push(
        { x: sx * pinOffX, y: sy * pinOffY, z: DEPTH * 0.5 + 0.071, rotY: 0, torqueAng },
        { x: sx * pinOffX, y: sy * pinOffY, z: -(DEPTH * 0.5 + 0.071), rotY: Math.PI, torqueAng },
      );
    }
  }
  plaqueGroup.add(createBatchedCornerScrews(
    screwPlacements,
    screwPocketMat,
    diamondChamferMat,
    screwHeadMat,
    screwRecessMat,
  ));

  // 4F. Horological Recessed Sapphire Jewel Lens + Machined Platinum Collar + Anisotropic Grain Bleed!
  const ledGroup = new THREE.Group();
  const ledWell = new THREE.Mesh(
    new THREE.CylinderGeometry(0.056, 0.056, 0.008, 24),
    screwPocketMat,
  );
  ledWell.rotation.x = Math.PI * 0.5;
  ledWell.position.z = 0.001;
  ledGroup.add(ledWell);

  const ledCollar = new THREE.Mesh(
    new THREE.TorusGeometry(0.049, 0.011, 14, 32),
    diamondChamferMat,
  );
  ledCollar.position.z = 0.007;
  ledGroup.add(ledCollar);

  const ledMat = new THREE.MeshPhysicalMaterial({
    color: 0x38f084,
    emissive: 0x2ce672,
    emissiveIntensity: 2.35,
    roughness: 0.14,
    metalness: 0.04,
    clearcoat: 1.0,
  });
  const ledJewel = new THREE.Mesh(new THREE.SphereGeometry(0.036, 20, 14), ledMat);
  ledJewel.scale.set(1, 1, 0.48);
  ledJewel.position.z = 0.004;
  ledGroup.add(ledJewel);

  // Refractive optical sapphire cabochon catching crisp white studio catchlight above emerald die
  const sapphireLens = new THREE.Mesh(
    new THREE.SphereGeometry(0.043, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.52),
    new THREE.MeshPhysicalMaterial({
      color: 0xeafff4,
      roughness: 0.03,
      metalness: 0.0,
      clearcoat: 1.0,
      clearcoatRoughness: 0.02,
      transparent: true,
      opacity: 0.36,
      envMapIntensity: 2.8,
      depthWrite: false,
    }),
  );
  sapphireLens.rotation.x = Math.PI * 0.5;
  sapphireLens.scale.set(1, 0.62, 1);
  sapphireLens.position.z = 0.006;
  ledGroup.add(sapphireLens);

  // Subtle horizontal anisotropic emerald reflection streaking softly along brushed titanium grain!
  const glowCanvas = document.createElement('canvas');
  glowCanvas.width = 256;
  glowCanvas.height = 96;
  const gctx = glowCanvas.getContext('2d');
  const gGrad = gctx.createRadialGradient(128, 48, 4, 128, 48, 124);
  gGrad.addColorStop(0, 'rgba(62, 245, 138, 0.42)');
  gGrad.addColorStop(0.32, 'rgba(42, 224, 114, 0.16)');
  gGrad.addColorStop(1, 'rgba(42, 224, 114, 0)');
  gctx.fillStyle = gGrad;
  gctx.fillRect(0, 0, 256, 96);
  const ledStreak = new THREE.Mesh(
    new THREE.PlaneGeometry(0.46, 0.15),
    new THREE.MeshBasicMaterial({
      map: new THREE.CanvasTexture(glowCanvas),
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      opacity: 0.78,
    }),
  );
  ledStreak.position.z = 0.004;
  ledGroup.add(ledStreak);

  const ledHalo = new THREE.PointLight(0x34e878, 0.65, 1.0, 2.0);
  ledHalo.position.z = 0.14;
  ledGroup.add(ledHalo);

  ledGroup.position.set(1.0, 0.86, DEPTH * 0.5 + 0.072);
  plaqueGroup.add(ledGroup);

  // 4G. Real 3D Recessed Miniature Glass-Covered ASCII Dot-Matrix OLED Telemetry Screen!
  const asciiGroup = new THREE.Group();
  const ASCII_W = 3.74;
  const ASCII_H = 0.365;
  const asciiBezelMat = new THREE.MeshStandardMaterial({
    color: 0x4e525e,
    metalness: 0.90,
    roughness: 0.34,
    envMapIntensity: 1.5,
  });
  const asciiBezelGeo = createBezelCollarGeometry(ASCII_W + 0.085, ASCII_H + 0.085, 0.052, 0.042, 0.018);
  const asciiBezel = new THREE.Mesh(asciiBezelGeo, [asciiBezelMat, asciiBezelMat]);
  asciiBezel.position.z = 0.0;
  asciiGroup.add(asciiBezel);

  // Recessed live ASCII dot-matrix display plane with GPU pixel lattice & phosphor bloom shader
  const asciiOledMat = new THREE.ShaderMaterial({
    vertexShader: OLED_VERTEX,
    fragmentShader: OLED_FRAGMENT,
    uniforms: {
      tGlyph: { value: asciiPainter.tex },
      uColor: { value: new THREE.Color(0xf2c48c) },
      uTexSize: { value: new THREE.Vector2(asciiPainter.width, asciiPainter.height) },
      uLightPos: { value: new THREE.Vector2(0, 0) },
    },
    toneMapped: false,
  });
  const asciiPlane = new THREE.Mesh(
    createRoundedFaceGeometry(ASCII_W, ASCII_H, 0.024),
    asciiOledMat,
  );
  asciiPlane.position.z = 0.008;
  asciiGroup.add(asciiPlane);

  // Flush optical protective glass cover catching angled studio reflections over the ASCII display
  const asciiGlass = new THREE.Mesh(
    createRoundedFaceGeometry(ASCII_W + 0.01, ASCII_H + 0.01, 0.028),
    new THREE.MeshPhysicalMaterial({
      color: 0xdce6f4,
      roughness: 0.03,
      metalness: 0.02,
      clearcoat: 1.0,
      clearcoatRoughness: 0.02,
      transparent: true,
      opacity: 0.12,
      envMapIntensity: 2.6,
      depthWrite: false,
    }),
  );
  asciiGlass.position.z = 0.019;
  asciiGroup.add(asciiGlass);

  asciiGroup.position.set(0, -0.835, DEPTH * 0.5 + 0.068);
  plaqueGroup.add(asciiGroup);

  // --- Live Shanghai Clock + Non-Redundant Channel Status Painting --------
  let clockFormatter = null;
  try {
    clockFormatter = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Shanghai',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    });
  } catch {
    clockFormatter = null;
  }
  const getShanghaiTime = () => {
    const now = new Date();
    if (clockFormatter) return clockFormatter.format(now);
    const utc = now.getTime() + now.getTimezoneOffset() * 60000;
    const sh = new Date(utc + 8 * 3600000);
    const pad = (n) => String(n).padStart(2, '0');
    return `${pad(sh.getHours())}:${pad(sh.getMinutes())}:${pad(sh.getSeconds())}`;
  };

  let activeChannel = 'idle';
  let emailHovered = false;
  let lastStaticLang = '';
  let lastClockKey = '';
  let asciiSwitchAt = performance.now() * 0.001 - 1;
  let lastAsciiChannel = 'idle';
  let lastAsciiTick = -1;

  // Color-matched internal acrylic backlight & recessed ASCII OLED phosphor palette per channel (driven smoothly on GPU!)
  const CHANNEL_ACRYLIC = {
    idle: { emissive: new THREE.Color(0xffe9cc), phosphor: new THREE.Color(0xf2c48c) },
    email: { emissive: new THREE.Color(0xffdfa8), phosphor: new THREE.Color(0xffe0a4) },
    resume: { emissive: new THREE.Color(0xc5d3f5), phosphor: new THREE.Color(0x8fa5d8) },
    github: { emissive: new THREE.Color(0xfff0d4), phosphor: new THREE.Color(0xe8cfa2) },
    scholar: { emissive: new THREE.Color(0xffe0c4), phosphor: new THREE.Color(0xf0ae7a) },
    location: { emissive: new THREE.Color(0xffd0c6), phosphor: new THREE.Color(0xe67a6c) },
  };
  const STATUS_KEYS = {
    idle: 'statusIdle',
    email: 'statusEmail',
    resume: 'statusResume',
    github: 'statusGithub',
    scholar: 'statusScholar',
    location: 'statusLocation',
  };

  const repaintAscii = (tSec, force = false) => {
    const c = getCopy();
    const ch = emailHovered ? 'email' : activeChannel;
    if (ch !== lastAsciiChannel) {
      lastAsciiChannel = ch;
      asciiSwitchAt = tSec;
    }
    const elapsed = Math.max(0, tSec - asciiSwitchAt);
    const decodeProg = reduceMotion ? 1 : Math.min(1, elapsed / 0.34);
    const minInterval = decodeProg < 1 ? 0.036 : 0.18;
    if (!force && tSec - lastAsciiTick < minInterval) return;
    lastAsciiTick = tSec;
    const statusText = c.contact[STATUS_KEYS[ch] || 'statusIdle'] || '';
    asciiPainter.paint({
      channel: ch,
      text: statusText,
      lang: c.language,
      time: tSec,
      decodeProg,
    });
  };

  const repaintClock = (force = false) => {
    const c = getCopy();
    const clockText = getShanghaiTime();
    const key = `${c.language}|${clockText}`;
    if (!force && key === lastClockKey) return;
    lastClockKey = key;
    const metrics = clockPainter.paint({
      clockText,
      cityText: c.contact.studioCity || 'SHANGHAI',
      lang: c.language,
    });
    if (metrics) {
      ledGroup.position.x = (metrics.ledU - 0.5) * faceW;
      ledGroup.position.y = (metrics.ledV - 0.5) * faceH;
    }
  };

  // Static full-res titanium faceplate only paints on init & language switch (0 hover/1s repaints!)
  const repaintStaticFace = (force = false) => {
    const c = getCopy();
    if (!force && c.language === lastStaticLang) return;
    lastStaticLang = c.language;
    frontPainter.paintStatic({
      noteText: c.contact.cardNote || '',
      lang: c.language,
    });
    repaintClock(true);
    repaintAscii(performance.now() * 0.001, true);
  };

  repaintStaticFace(true);
  const clockInterval = setInterval(() => {
    if (visible && !document.hidden) {
      repaintClock();
      if (reduceMotion) renderAll();
    }
  }, 1000);

  // Bind channel hover/focus reactivity on the 4 open lineless links below (100% GPU color transition!)
  const channelNodes = [...section.querySelectorAll('[data-contact-channel]')];
  const channelCleanups = [];
  const clearChannel = (node) => {
    node.classList.remove('is-channel-active');
    if (activeChannel === (node.dataset.contactChannel || 'idle')) {
      activeChannel = 'idle';
      delete section.dataset.activeChannel;
      repaintAscii(performance.now() * 0.001, true);
    }
  };
  for (const node of channelNodes) {
    const key = node.dataset.contactChannel || 'idle';
    const enter = () => {
      for (const other of channelNodes) other.classList.remove('is-channel-active');
      node.classList.add('is-channel-active');
      section.dataset.activeChannel = key;
      activeChannel = key;
      repaintAscii(performance.now() * 0.001, true);
    };
    const leave = () => clearChannel(node);
    node.addEventListener('pointerenter', enter, { passive: true });
    node.addEventListener('focus', enter, { passive: true });
    node.addEventListener('pointerleave', leave, { passive: true });
    node.addEventListener('blur', leave, { passive: true });
    channelCleanups.push(() => {
      node.removeEventListener('pointerenter', enter);
      node.removeEventListener('focus', enter);
      node.removeEventListener('pointerleave', leave);
      node.removeEventListener('blur', leave);
    });
  }

  // 4F. Machined Top-Center Titanium Suspension Bail & Split Ring (anchors the physical Verlet lanyard cord!)
  const bailGroup = new THREE.Group();
  bailGroup.position.set(0, H * 0.5 + 0.032, 0);
  plaqueGroup.add(bailGroup);

  const bailBase = new THREE.Mesh(
    new THREE.BoxGeometry(0.44, 0.11, DEPTH + 0.06),
    monoblockFaceMat,
  );
  bailGroup.add(bailBase);

  const bailCollar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.066, 0.084, 0.10, 20),
    diamondChamferMat,
  );
  bailCollar.position.set(0, 0.085, 0);
  bailGroup.add(bailCollar);

  const bailRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.118, 0.027, 14, 32),
    diamondChamferMat,
  );
  bailRing.position.set(0, 0.21, 0);
  bailGroup.add(bailRing);

  // World-space anchor at the top inside apex of the plaque's titanium bail ring
  const bailAnchor = new THREE.Object3D();
  bailAnchor.position.set(0, 0.31, 0);
  bailGroup.add(bailAnchor);

  // 4G. Real 3D Physically Simulated Braided Lanyard Cord
  // An elastic tether drives the plaque's titanium bail in the XY plane while a
  // flexible Verlet/PBD chain renders the braided cord between clip and bail.
  const cordMaps = createBraidedCordMaps({ anisotropy: maxAniso });
  const cordMat = new THREE.MeshStandardMaterial({
    map: cordMaps.map,
    bumpMap: cordMaps.bumpMap,
    bumpScale: 0.038,
    roughnessMap: cordMaps.roughnessMap,
    roughness: 1.0,
    metalness: 0.24,
    envMapIntensity: 1.4,
  });
  const ferruleMat = new THREE.MeshPhysicalMaterial({
    color: 0x8d94a1,
    metalness: 0.92,
    roughness: 0.3,
    clearcoat: 0.22,
    clearcoatRoughness: 0.22,
    envMapIntensity: 1.6,
  });

  // Top swivel shackle + brushed titanium crimp ferrule tucked right into the lower jaw of .folio-clip
  const topShackleGroup = new THREE.Group();
  const topShackleRing = new THREE.Mesh(new THREE.TorusGeometry(0.098, 0.023, 12, 28), diamondChamferMat);
  topShackleRing.rotation.y = Math.PI * 0.5;
  topShackleGroup.add(topShackleRing);
  const topFerrule = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.058, 0.19, 18), ferruleMat);
  topFerrule.position.set(0, -0.145, 0);
  topShackleGroup.add(topFerrule);
  scene.add(topShackleGroup);

  // Bottom brushed titanium crimp ferrule pivoting dynamically along the incoming rope tangent into the bail ring
  const botFerruleGroup = new THREE.Group();
  const botFerrule = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.045, 0.19, 18), ferruleMat);
  botFerrule.position.set(0, 0.095, 0);
  botFerruleGroup.add(botFerrule);
  scene.add(botFerruleGroup);

  // Zero-allocation dynamic tubular BufferGeometry for the braided cord
  const ROPE_NODES = 24;
  const ROPE_TUBE_SEGS = 52;
  const ROPE_RADIAL = 10;
  const ROPE_RADIUS = 0.042;
  const ROPE_COS = new Float32Array(ROPE_RADIAL + 1);
  const ROPE_SIN = new Float32Array(ROPE_RADIAL + 1);
  for (let j = 0; j <= ROPE_RADIAL; j += 1) {
    const phi = (j / ROPE_RADIAL) * Math.PI * 2;
    ROPE_COS[j] = Math.cos(phi);
    ROPE_SIN[j] = Math.sin(phi);
  }
  const ropePosAttr = new THREE.BufferAttribute(new Float32Array((ROPE_TUBE_SEGS + 1) * (ROPE_RADIAL + 1) * 3), 3);
  const ropeNormAttr = new THREE.BufferAttribute(new Float32Array((ROPE_TUBE_SEGS + 1) * (ROPE_RADIAL + 1) * 3), 3);
  const ropeUvArr = new Float32Array((ROPE_TUBE_SEGS + 1) * (ROPE_RADIAL + 1) * 2);
  const ropeIndices = [];
  for (let i = 0; i <= ROPE_TUBE_SEGS; i += 1) {
    const v = i / ROPE_TUBE_SEGS;
    for (let j = 0; j <= ROPE_RADIAL; j += 1) {
      const u = j / ROPE_RADIAL;
      const idx = i * (ROPE_RADIAL + 1) + j;
      ropeUvArr[idx * 2] = u;
      ropeUvArr[idx * 2 + 1] = v;
      if (i < ROPE_TUBE_SEGS && j < ROPE_RADIAL) {
        const a = i * (ROPE_RADIAL + 1) + j;
        const b = (i + 1) * (ROPE_RADIAL + 1) + j;
        const c = (i + 1) * (ROPE_RADIAL + 1) + (j + 1);
        const d = i * (ROPE_RADIAL + 1) + (j + 1);
        ropeIndices.push(a, b, d, b, c, d);
      }
    }
  }
  const ropeGeo = new THREE.BufferGeometry();
  ropeGeo.setAttribute('position', ropePosAttr);
  ropeGeo.setAttribute('normal', ropeNormAttr);
  ropeGeo.setAttribute('uv', new THREE.BufferAttribute(ropeUvArr, 2));
  ropeGeo.setIndex(ropeIndices);
  const ropeMesh = new THREE.Mesh(ropeGeo, cordMat);
  ropeMesh.frustumCulled = false;
  scene.add(ropeMesh);

  const cord = createPlaqueCord({ nodeCount: ROPE_NODES });
  const ropeNodes = Array.from({ length: ROPE_NODES }, () => new THREE.Vector3(0, 2, 0));
  const ropeTopAnchor = new THREE.Vector3(0, 3.6, 0);
  const ropeCurve = new THREE.CatmullRomCurve3(ropeNodes, false, 'centripetal', 0.5);
  let restBailWorldX = 0;
  let restBailWorldY = 0;
  let restBailWorldZ = 0;

  const BAIL_LOCAL = new THREE.Vector3(0, bailGroup.position.y + bailAnchor.position.y, 0);
  const restQuat = new THREE.Quaternion();
  const restBailOffset = new THREE.Vector3();
  const tmpBailOffset = new THREE.Vector3();
  const tmpPointerWorld = new THREE.Vector3();
  const tmpLocalHit = new THREE.Vector3();
  const tmpPlaqueWorldPos = new THREE.Vector3();
  const tmpInvQuat = new THREE.Quaternion();
  const tmpLocalNode = new THREE.Vector3();

  const tmpVecA = new THREE.Vector3();
  const tmpVecB = new THREE.Vector3();
  const tmpTan = new THREE.Vector3();
  const tmpNorm = new THREE.Vector3();
  const tmpBinorm = new THREE.Vector3();
  const tmpPrevTan = new THREE.Vector3();
  const tmpUp = new THREE.Vector3(0, 1, 0);
  const tmpQuat = new THREE.Quaternion();
  const rayOrigin = new THREE.Vector3();
  const rayDir = new THREE.Vector3();

  const screenNormToWorldZ0 = (nx, ny, out) => {
    tmpVecA.set(nx * 2 - 1, -(ny * 2 - 1), 0.5).unproject(camera);
    rayOrigin.copy(camera.position);
    rayDir.copy(tmpVecA).sub(rayOrigin).normalize();
    const dist = Math.abs(rayDir.z) > 1e-4 ? -rayOrigin.z / rayDir.z : 10;
    return out.copy(rayOrigin).addScaledVector(rayDir, dist);
  };

  let cachedCanvasRect = null;
  let cachedSectionRect = null;
  let rectsDirty = true;
  const getCanvasRect = () => {
    if (rectsDirty || !cachedCanvasRect) {
      cachedCanvasRect = canvas.getBoundingClientRect();
      cachedSectionRect = section.getBoundingClientRect();
      rectsDirty = false;
    }
    return cachedCanvasRect;
  };
  const getSectionRect = () => {
    if (rectsDirty || !cachedSectionRect) {
      cachedCanvasRect = canvas.getBoundingClientRect();
      cachedSectionRect = section.getBoundingClientRect();
      rectsDirty = false;
    }
    return cachedSectionRect;
  };

  const clientToWorldZ0 = (clientX, clientY, out) => {
    const rect = getCanvasRect();
    if (!rect.width || !rect.height) return out.set(0, 0, 0);
    return screenNormToWorldZ0(
      (clientX - rect.left) / rect.width,
      (clientY - rect.top) / rect.height,
      out,
    );
  };

  const clipCordOverlay = document.querySelector('.clip-cord-overlay');
  const clipCordSwivel = clipCordOverlay?.querySelector('.clip-cord-swivel') || null;
  const clipRopeCanvas = document.querySelector('.clip-rope-foreground');

  // Real 3D rope rendered into a small transparent canvas above the clip SVG.
  // The clip is DOM above the main Contact canvas, so the upper segment of the
  // same rope mesh is drawn here with a matching camera tile and lighting.
  let clipRopeRenderer = null;
  let clipRopeScene = null;
  let clipRopeCamera = null;
  let clipRopeMesh = null;
  let clipRopeEnvMap = null;
  let clipRopeEnvRt = null;
  let clipRopeHemi = null;
  let clipRopeKey = null;
  let clipRopeGrazing = null;
  let clipRopeRim = null;
  let clipRopeBackKey = null;
  if (clipRopeCanvas) {
    try {
      clipRopeRenderer = new THREE.WebGLRenderer({
        canvas: clipRopeCanvas,
        antialias: true,
        alpha: true,
        premultipliedAlpha: true,
        powerPreference: 'high-performance',
      });
      clipRopeRenderer.debug.checkShaderErrors = false;
      clipRopeRenderer.setPixelRatio(Math.min(quality.plaquePixelRatio, window.devicePixelRatio || 1));
      clipRopeRenderer.outputColorSpace = THREE.SRGBColorSpace;
      clipRopeRenderer.toneMapping = THREE.ACESFilmicToneMapping;
      clipRopeRenderer.toneMappingExposure = renderer.toneMappingExposure;
      clipRopeRenderer.setClearColor(0x000000, 0);
      const clipEnv = createTitaniumStudioEnvMap(clipRopeRenderer);
      clipRopeEnvMap = clipEnv.texture;
      clipRopeEnvRt = clipEnv.rt;
      clipRopeScene = new THREE.Scene();
      clipRopeScene.environment = clipRopeEnvMap;
      clipRopeHemi = new THREE.HemisphereLight(0xf4f6fa, 0x1a1c22, 0.72);
      clipRopeScene.add(clipRopeHemi);
      clipRopeKey = new THREE.DirectionalLight(0xffffff, 2.35);
      clipRopeScene.add(clipRopeKey);
      clipRopeGrazing = new THREE.DirectionalLight(0xffe8cc, 1.65);
      clipRopeScene.add(clipRopeGrazing);
      clipRopeRim = new THREE.DirectionalLight(0xe6dfd4, 1.35);
      clipRopeScene.add(clipRopeRim);
      clipRopeBackKey = new THREE.DirectionalLight(0xfff5ea, 1.9);
      clipRopeScene.add(clipRopeBackKey);
      clipRopeMesh = new THREE.Mesh(ropeGeo, cordMat.clone());
      clipRopeMesh.frustumCulled = false;
      clipRopeScene.add(clipRopeMesh);
      clipRopeCamera = new THREE.PerspectiveCamera(camera.fov, 1, camera.near, camera.far);
    } catch {
      clipRopeRenderer = null;
      clipRopeScene = null;
      clipRopeMesh = null;
      clipRopeCamera = null;
    }
  }
  const resizeClipForeground = () => {
    if (!clipRopeRenderer || !clipRopeCanvas) return;
    const lw = Math.max(1, Math.round(clipRopeCanvas.clientWidth || 304));
    const lh = Math.max(1, Math.round(clipRopeCanvas.clientHeight || 126));
    clipRopeRenderer.setSize(lw, lh, false);
  };
  const tmpOverlayPoint = new THREE.Vector3();
  const tmpProj = new THREE.Vector3();
  const tmpCorner = new THREE.Vector3();
  const ropeScreenPts = new Float32Array(ROPE_NODES * 2);
  const tmpWorldCornerA = new THREE.Vector3();
  const tmpWorldCornerB = new THREE.Vector3();
  const CLIP_VB_W = 320;
  const CLIP_VB_H = 132;
  const CLIP_ANCHOR_VB_X = 160;
  const CLIP_ANCHOR_VB_Y = 94;
  const tmpOverlayAnchor = new THREE.Vector3();
  let clipOverlayMap = null;
  let clipBottomPx = 0;
  let clipDirty = true;
  let viewW = 320;
  let viewH = 420;
  let wellMetrics = { left: 0, right: 1, bottom: 1 };
  let cameraZ = 17;
  let restCenterX = 0;
  let restCenterY = 0;
  let innerWellLeft = -4;
  let innerWellRight = 4;
  let innerWellTop = 3;
  let innerWellBottom = -4;
  const EDGE_MARGIN_WORLD = 0.14;
  const PLAQUE_HALF_W = W * 0.5 + 0.12;
  const PLAQUE_HALF_H = H * 0.5 + 0.1;
  const PLAQUE_HALF_D = DEPTH * 0.5 + 0.18;
  let lastPlaqueHalfY = PLAQUE_HALF_H;

  // Real 3D Rope-vs-Plaque OBB collision volumes (padded by rope radius + proud bezel/relief clearance)
  const ROPE_COLLIDE_HX = W * 0.5 + ROPE_RADIUS + 0.036;
  const ROPE_COLLIDE_HY = H * 0.5 + ROPE_RADIUS + 0.036;
  const ROPE_COLLIDE_HZ = DEPTH * 0.5 + 0.095 + ROPE_RADIUS + 0.024;
  const ROPE_COLLIDE_BOUND_R = Math.hypot(ROPE_COLLIDE_HX, ROPE_COLLIDE_HY, ROPE_COLLIDE_HZ) + 0.1;
  const BAIL_COLLIDE_HX = 0.25 + ROPE_RADIUS;
  const BAIL_COLLIDE_Y_MIN = H * 0.5;
  const BAIL_COLLIDE_Y_MAX = H * 0.5 + 0.175;
  const BAIL_COLLIDE_HZ = DEPTH * 0.5 + 0.04 + ROPE_RADIUS;

  const syncRopeNodes = (bailZ = 0) => {
    const src = cord.nodes;
    const bottomZ = Number.isFinite(bailZ) ? bailZ : restBailWorldZ;
    for (let i = 0; i < ROPE_NODES; i += 1) {
      const idx = i * 3;
      const f = i / (ROPE_NODES - 1);
      ropeNodes[i].set(src[idx], src[idx + 1], bottomZ * f);
    }
  };

  // Hoisted zero-allocation OBB projection helper (0 closures/frame in 120Hz+ tick)
  const projectRopeNodeOutside = (node, fallbackSignZ) => {
    tmpLocalNode.copy(node).sub(tmpPlaqueWorldPos).applyQuaternion(tmpInvQuat);
    let moved = false;
    if (Math.abs(tmpLocalNode.x) < ROPE_COLLIDE_HX
      && Math.abs(tmpLocalNode.y) < ROPE_COLLIDE_HY
      && Math.abs(tmpLocalNode.z) < ROPE_COLLIDE_HZ) {
      const penX = ROPE_COLLIDE_HX - Math.abs(tmpLocalNode.x);
      const penY = ROPE_COLLIDE_HY - Math.abs(tmpLocalNode.y);
      const penZ = ROPE_COLLIDE_HZ - Math.abs(tmpLocalNode.z);
      if (penZ <= penY * 1.45 && penZ <= penX) {
        const sz = Math.abs(tmpLocalNode.z) > 1e-4 ? Math.sign(tmpLocalNode.z) : fallbackSignZ;
        tmpLocalNode.z = sz * ROPE_COLLIDE_HZ;
      } else if (penY <= penX) {
        tmpLocalNode.y = (tmpLocalNode.y >= 0 ? 1 : -1) * ROPE_COLLIDE_HY;
      } else {
        tmpLocalNode.x = (tmpLocalNode.x >= 0 ? 1 : -1) * ROPE_COLLIDE_HX;
      }
      moved = true;
    }
    if (Math.abs(tmpLocalNode.x) < BAIL_COLLIDE_HX
      && tmpLocalNode.y > BAIL_COLLIDE_Y_MIN
      && tmpLocalNode.y < BAIL_COLLIDE_Y_MAX
      && Math.abs(tmpLocalNode.z) < BAIL_COLLIDE_HZ) {
      const sz = Math.abs(tmpLocalNode.z) > 1e-4 ? Math.sign(tmpLocalNode.z) : fallbackSignZ;
      tmpLocalNode.z = sz * BAIL_COLLIDE_HZ;
      moved = true;
    }
    if (moved) {
      node.copy(tmpLocalNode).applyQuaternion(plaqueGroup.quaternion).add(tmpPlaqueWorldPos);
    }
    return moved;
  };

  const resolveRopePlaqueCollision = (poseRx) => {
    // Direct world center without traversing scene graph (stageRoot has identity rotation & scale)
    tmpPlaqueWorldPos.copy(plaqueGroup.position).add(stageRoot.position);
    const maxY = tmpPlaqueWorldPos.y + ROPE_COLLIDE_BOUND_R;
    const minY = tmpPlaqueWorldPos.y - ROPE_COLLIDE_BOUND_R;
    tmpInvQuat.copy(plaqueGroup.quaternion).invert();
    const fallbackSignZ = Math.sin(poseRx) >= 0 ? -1 : 1;
    let hitAny = false;
    for (let i = 1; i < ROPE_NODES - 1; i += 1) {
      const node = ropeNodes[i];
      if (node.y > maxY || node.y < minY) continue;
      if (projectRopeNodeOutside(node, fallbackSignZ)) hitAny = true;
    }
    if (hitAny) {
      for (let pass = 0; pass < 2; pass += 1) {
        for (let i = 1; i < ROPE_NODES - 1; i += 1) {
          const node = ropeNodes[i];
          node.x = node.x * 0.65 + (ropeNodes[i - 1].x + ropeNodes[i + 1].x) * 0.175;
          node.y = node.y * 0.65 + (ropeNodes[i - 1].y + ropeNodes[i + 1].y) * 0.175;
          node.z = node.z * 0.65 + (ropeNodes[i - 1].z + ropeNodes[i + 1].z) * 0.175;
          if (node.y <= maxY && node.y >= minY) projectRopeNodeOutside(node, fallbackSignZ);
        }
      }
    }
  };

  let lastSwivelAngle = NaN;
  const updateClipCordOverlay = () => {
    if (!clipOverlayMap) return;
    const {
      offsetX: mapX,
      offsetY: mapY,
      scale: mapScale,
      padX: mapPadX,
      padY: mapPadY,
      canvasW,
      canvasH,
    } = clipOverlayMap;
    // Measure the rope's outgoing direction just below the swivel pivot so the
    // metal crimp collar turns with the real 3D rope. The clasp hardware
    // itself stays fixed so its braided wrap never warps while dragging.
    let anchorVx = 0;
    let anchorVy = 0;
    let dirVx = 0;
    let dirVy = 1;
    let haveDir = false;
    for (let i = 0; i <= 8; i += 1) {
      const u = (i / 8) * 0.14;
      ropeCurve.getPoint(u, tmpOverlayPoint);
      tmpOverlayPoint.project(camera);
      const px = (tmpOverlayPoint.x * 0.5 + 0.5) * canvasW;
      const py = (-tmpOverlayPoint.y * 0.5 + 0.5) * canvasH;
      const vx = (px - mapX - mapPadX) / mapScale;
      const vy = (py - mapY - mapPadY) / mapScale;
      if (i === 0) {
        anchorVx = vx;
        anchorVy = vy;
      } else if (!haveDir && vy - anchorVy > 6) {
        dirVx = vx - anchorVx;
        dirVy = vy - anchorVy;
        haveDir = true;
        break;
      }
    }
    const angle = haveDir ? (-Math.atan2(dirVx, dirVy) * 180) / Math.PI : 0;
    if (clipCordSwivel && (!Number.isFinite(lastSwivelAngle) || Math.abs(angle - lastSwivelAngle) > 0.06)) {
      lastSwivelAngle = angle;
      clipCordSwivel.setAttribute('transform', `rotate(${angle.toFixed(1)} 160 94)`);
    }
  };

  const renderClipForeground = () => {
    if (!clipRopeRenderer || !clipRopeCamera || !clipRopeScene || !clipOverlayMap) return;
    const { offsetX, offsetY, width, height, canvasW: cw, canvasH: ch } = clipOverlayMap;
    clipRopeCamera.fov = camera.fov;
    clipRopeCamera.near = camera.near;
    clipRopeCamera.far = camera.far;
    clipRopeCamera.position.copy(camera.position);
    clipRopeCamera.quaternion.copy(camera.quaternion);
    clipRopeCamera.aspect = cw / ch;
    clipRopeCamera.setViewOffset(cw, ch, offsetX, offsetY, width, height);
    clipRopeCamera.updateMatrixWorld(true);
    // Mirror every main-scene studio light (including the rear rim light and
    // pointer-driven key/grazing positions) so the upper rope segment shades
    // identically to the rope on the main Contact canvas.
    if (clipRopeHemi) {
      clipRopeHemi.color.copy(hemi.color);
      clipRopeHemi.groundColor.copy(hemi.groundColor);
      clipRopeHemi.intensity = hemi.intensity;
    }
    if (clipRopeKey) {
      clipRopeKey.position.copy(keyLight.position);
      clipRopeKey.color.copy(keyLight.color);
      clipRopeKey.intensity = keyLight.intensity;
    }
    if (clipRopeGrazing) {
      clipRopeGrazing.position.copy(grazingLight.position);
      clipRopeGrazing.color.copy(grazingLight.color);
      clipRopeGrazing.intensity = grazingLight.intensity;
    }
    if (clipRopeRim) {
      clipRopeRim.position.copy(rimLight.position);
      clipRopeRim.color.copy(rimLight.color);
      clipRopeRim.intensity = rimLight.intensity;
    }
    if (clipRopeBackKey) {
      clipRopeBackKey.position.copy(backKey.position);
      clipRopeBackKey.color.copy(backKey.color);
      clipRopeBackKey.intensity = backKey.intensity;
    }
    clipRopeRenderer.render(clipRopeScene, clipRopeCamera);
  };

  const renderAll = () => {
    renderer.render(scene, camera);
    renderClipForeground();
  };

  // Measure the clip overlay from its live client rect. The clip sits inside
  // #about, whose scroll-driven CSS scale changes its on-screen rect without
  // firing window resize or ResizeObserver.
  const measureClip = () => {
    if (!clipCordOverlay) return null;
    const sRect = section.getBoundingClientRect();
    const overlayRect = clipCordOverlay.getBoundingClientRect();
    if (overlayRect.width < 10 || overlayRect.height < 10) return null;
    const cw = Math.max(320, Math.round(sRect.width));
    const ch = Math.max(420, Math.round(sRect.height));
    const scale = Math.max(0.01, Math.min(overlayRect.width / CLIP_VB_W, overlayRect.height / CLIP_VB_H));
    const padX = (overlayRect.width - CLIP_VB_W * scale) * 0.5;
    const padY = (overlayRect.height - CLIP_VB_H * scale) * 0.5;
    const anchorClientX = overlayRect.left + padX + CLIP_ANCHOR_VB_X * scale;
    const anchorClientY = overlayRect.top + padY + CLIP_ANCHOR_VB_Y * scale;
    const nx = (anchorClientX - sRect.left) / Math.max(1, sRect.width);
    const ny = (anchorClientY - sRect.top) / Math.max(1, sRect.height);
    screenNormToWorldZ0(nx, ny, tmpOverlayAnchor);
    return {
      clipBottom: Math.max(0, overlayRect.bottom - sRect.top),
      anchorX: tmpOverlayAnchor.x,
      anchorY: tmpOverlayAnchor.y,
      map: {
        offsetX: overlayRect.left - sRect.left,
        offsetY: overlayRect.top - sRect.top,
        width: overlayRect.width,
        height: overlayRect.height,
        scale,
        padX,
        padY,
        canvasW: cw,
        canvasH: ch,
      },
    };
  };

  const applyWellBounds = () => {
    const wellTopPx = Math.max(0, clipBottomPx > 0 ? clipBottomPx + 2 : 4);
    const wellTopNorm = clamp(wellTopPx / viewH, 0, 1);
    screenNormToWorldZ0(wellMetrics.left, wellTopNorm, tmpWorldCornerA);
    screenNormToWorldZ0(wellMetrics.right, wellMetrics.bottom, tmpWorldCornerB);
    innerWellLeft = Math.min(tmpWorldCornerA.x, tmpWorldCornerB.x);
    innerWellRight = Math.max(tmpWorldCornerA.x, tmpWorldCornerB.x);
    innerWellTop = Math.max(tmpWorldCornerA.y, tmpWorldCornerB.y);
    innerWellBottom = Math.min(tmpWorldCornerA.y, tmpWorldCornerB.y);
    restCenterX = stageRoot.position.x;
    restCenterY = stageRoot.position.y;

    contactWorldBounds.minX = innerWellLeft + 0.08;
    contactWorldBounds.maxX = innerWellRight - 0.08;
    contactWorldBounds.minY = innerWellBottom + 0.08;
    contactWorldBounds.maxY = innerWellTop - 0.08;
    cord.setWorldBounds(contactWorldBounds);

    // Generous rope length envelope so every reachable corner of the well can
    // be reached before physical bounds take over.
    const envelopeMinX = innerWellLeft - restCenterX - 0.85;
    const envelopeMaxX = innerWellRight - restCenterX + 0.85;
    const envelopeMinY = innerWellBottom - restCenterY - 0.45;
    const envelopeMaxY = innerWellTop - restCenterY + 0.45;
    const restBailRelY = restBailWorldY - ropeTopAnchor.y;
    const maxNeeded = Math.max(
      Math.hypot(envelopeMinX, restBailRelY + envelopeMinY),
      Math.hypot(envelopeMinX, restBailRelY + envelopeMaxY),
      Math.hypot(envelopeMaxX, restBailRelY + envelopeMinY),
      Math.hypot(envelopeMaxX, restBailRelY + envelopeMaxY),
    );
    cord.setBounds({
      minX: envelopeMinX,
      maxX: envelopeMaxX,
      minY: envelopeMinY,
      maxY: envelopeMaxY,
      maxLength: Math.max(cord.restLength * 1.6, maxNeeded * 1.04),
    });
  };

  const syncClipGeometry = () => {
    clipDirty = false;
    const measured = measureClip();
    if (!measured) return false;
    clipOverlayMap = measured.map;
    viewW = measured.map.canvasW;
    viewH = measured.map.canvasH;
    const moved = Math.abs(measured.anchorX - ropeTopAnchor.x) > 1e-4
      || Math.abs(measured.anchorY - ropeTopAnchor.y) > 1e-4;
    if (moved) {
      ropeTopAnchor.set(measured.anchorX, measured.anchorY, 0);
      cord.setAnchor(ropeTopAnchor.x, ropeTopAnchor.y);
    }
    if (moved || Math.abs(measured.clipBottom - clipBottomPx) > 0.2) {
      clipBottomPx = measured.clipBottom;
      applyWellBounds();
    }
    return true;
  };

  const updateRopeGeometry = () => {
    const posArr = ropePosAttr.array;
    const normArr = ropeNormAttr.array;
    const radius = ROPE_RADIUS * clamp(1 - cord.stretchRatio * 0.55, 0.74, 1);

    ropeCurve.getTangent(0, tmpPrevTan).normalize();
    tmpNorm.set(1, 0, 0);
    if (Math.abs(tmpPrevTan.dot(tmpNorm)) > 0.92) tmpNorm.set(0, 0, 1);
    tmpBinorm.crossVectors(tmpPrevTan, tmpNorm).normalize();
    tmpNorm.crossVectors(tmpBinorm, tmpPrevTan).normalize();

    for (let i = 0; i <= ROPE_TUBE_SEGS; i += 1) {
      const u = i / ROPE_TUBE_SEGS;
      ropeCurve.getPoint(u, tmpVecA);
      ropeCurve.getTangent(u, tmpTan).normalize();
      if (i > 0) {
        tmpVecB.crossVectors(tmpPrevTan, tmpTan);
        const sinA = tmpVecB.length();
        if (sinA > 1e-5) {
          tmpVecB.divideScalar(sinA);
          const angle = Math.asin(Math.min(1, sinA));
          tmpQuat.setFromAxisAngle(tmpVecB, angle);
          tmpNorm.applyQuaternion(tmpQuat).normalize();
          tmpBinorm.crossVectors(tmpTan, tmpNorm).normalize();
        }
        tmpPrevTan.copy(tmpTan);
      }

      for (let j = 0; j <= ROPE_RADIAL; j += 1) {
        const c = ROPE_COS[j];
        const s = ROPE_SIN[j];
        const nx = tmpNorm.x * c + tmpBinorm.x * s;
        const ny = tmpNorm.y * c + tmpBinorm.y * s;
        const nz = tmpNorm.z * c + tmpBinorm.z * s;
        const idx = (i * (ROPE_RADIAL + 1) + j) * 3;
        posArr[idx] = tmpVecA.x + nx * radius;
        posArr[idx + 1] = tmpVecA.y + ny * radius;
        posArr[idx + 2] = tmpVecA.z + nz * radius;
        normArr[idx] = nx;
        normArr[idx + 1] = ny;
        normArr[idx + 2] = nz;
      }
    }
    ropePosAttr.needsUpdate = true;
    ropeNormAttr.needsUpdate = true;

    topShackleGroup.position.copy(ropeNodes[0]);
    tmpVecA.subVectors(ropeNodes[1], ropeNodes[0]).normalize().negate();
    tmpQuat.setFromUnitVectors(tmpUp, tmpVecA);
    topShackleGroup.quaternion.copy(tmpQuat);

    botFerruleGroup.position.copy(ropeNodes[ROPE_NODES - 1]);
    tmpVecB.subVectors(ropeNodes[ROPE_NODES - 2], ropeNodes[ROPE_NODES - 1]).normalize();
    tmpQuat.setFromUnitVectors(tmpUp, tmpVecB);
    botFerruleGroup.quaternion.copy(tmpQuat);
  };

  // --- Full-Bleed Spatial Framing + Elastic Hanging Physics / Flip ---
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();

  let visible = false;
  let disposed = false;
  let rafId = 0;
  let flipped = true; // patterned titanium face (crest) is the default view
  let freeSpin = false; // true while bezel-flicked plaque spins freely around its swivel axis
  let caughtFreeSpin = false; // true if the current press caught a freely spinning plaque mid-air
  let dragKind = null; // null | 'plaque' | 'rope' | 'plaque-rotate'
  let activePointerId = -1;
  let dragMoved = false;
  let dragStartClientX = 0;
  let dragStartClientY = 0;
  let dragStartWorldX = 0;
  let dragStartWorldY = 0;
  let dragStartCenterX = 0;
  let dragStartCenterY = 0;
  let grabRopeOffsetX = 0;
  let grabRopeOffsetY = 0;
  let dragVelX = 0;
  let dragVelY = 0;
  let lastDragMoveTime = 0;
  let lastResizedW = 0;
  let lastResizedH = 0;
  let dragSamples = [];
  let rotateStartSpinY = 0;
  let rotateStartSpinX = 0;
  let rotateStartCenterX = 0;
  let rotateStartCenterY = 0;
  let rotateGrabTop = false;
  let rotatePitchDir = 1;
  let rotatePxPerRadY = 150;
  let rotatePxPerRadX = 85;
  // Unobstructed 1:1 bail-hinge pitch freedom through ±123° (±2.15 rad), then a smooth
  // C¹ tanh cushion to ±137° (±2.39 rad) matching exact CAD contact between the titanium
  // crimp ferrule / top bezel and the vertical braided lanyard.
  const PITCH_LINEAR_MAX = 2.15;
  const PITCH_SOFT_SPAN = 0.24;
  const PITCH_DYNAMIC_MAX = 2.42;
  const softClampPitch = (raw) => {
    const abs = Math.abs(raw);
    if (abs <= PITCH_LINEAR_MAX) return raw;
    return Math.sign(raw) * (PITCH_LINEAR_MAX + Math.tanh((abs - PITCH_LINEAR_MAX) / PITCH_SOFT_SPAN) * PITCH_SOFT_SPAN);
  };
  const DRAG_VEL_WINDOW_MS = 85;
  const sampleContactDragVel = (nowMs, scaleX, scaleY) => {
    if (!dragSamples.length) return { vx: 0, vy: 0 };
    const last = dragSamples[dragSamples.length - 1];
    if (nowMs - last.t > 90) return { vx: 0, vy: 0 };
    let oldest = dragSamples[0];
    for (let i = dragSamples.length - 1; i >= 0; i -= 1) {
      oldest = dragSamples[i];
      if (last.t - oldest.t >= 24) break;
    }
    const dt = (last.t - oldest.t) / 1000;
    if (dt < 0.012) return { vx: 0, vy: 0 };
    return {
      vx: (last.x - oldest.x) / Math.max(1, scaleX) / dt,
      vy: (last.y - oldest.y) / Math.max(1, scaleY) / dt,
    };
  };
  const centerBounds = { minX: -4, maxX: 4, minY: -2, maxY: 2 };
  const contactWorldBounds = { minX: -8, maxX: 8, minY: -7, maxY: 4 };

  // Sculptural 3/4 default resting poise so real 12mm CNC titanium side thickness & diamond chamfers show immediately!
  const BASE_RX = 0.068;
  const BASE_RY = -0.145;

  const state = {
    rx: BASE_RX, ry: BASE_RY,
    trx: BASE_RX, try: BASE_RY,
    flipY: 0,
    spinY: 0, spinVelY: 0,
    spinX: 0, spinVelX: 0,
    pressZ: 0, tPressZ: 0,
    swing: 0, swingVel: 0,
    px: 0, py: 0, tpx: 0, tpy: 0,
    emailGlow: 0,
    rimColor: new THREE.Color(0xe6dfd4),
    emissiveColor: new THREE.Color(0xffe9cc),
    phosphorColor: new THREE.Color(0xf2c48c),
  };

  const syncPlaquePose = (bailZ, rx = state.rx, ry = state.ry + state.flipY, rz = state.swing) => {
    const bx = restBailWorldX + cord.offsetX;
    const by = restBailWorldY + cord.offsetY;
    plaqueGroup.rotation.set(rx, ry, rz, 'ZYX');
    tmpBailOffset.copy(BAIL_LOCAL).applyQuaternion(plaqueGroup.quaternion);
    plaqueGroup.position.set(
      bx - stageRoot.position.x - tmpBailOffset.x,
      by - stageRoot.position.y - tmpBailOffset.y,
      bailZ - stageRoot.position.z - tmpBailOffset.z,
    );
    stageRoot.updateMatrixWorld(true);
  };

  const measurePlaqueExtents = (quat) => {
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    let maxZ = 0;
    for (let sx = -1; sx <= 1; sx += 2) {
      for (let sy = -1; sy <= 1; sy += 2) {
        for (let sz = -1; sz <= 1; sz += 2) {
          tmpCorner.set(sx * PLAQUE_HALF_W, sy * PLAQUE_HALF_H, sz * PLAQUE_HALF_D).applyQuaternion(quat);
          if (tmpCorner.x < minX) minX = tmpCorner.x;
          if (tmpCorner.x > maxX) maxX = tmpCorner.x;
          if (tmpCorner.y < minY) minY = tmpCorner.y;
          if (tmpCorner.y > maxY) maxY = tmpCorner.y;
          if (tmpCorner.z > maxZ) maxZ = tmpCorner.z;
        }
      }
    }
    const perspective = cameraZ / Math.max(1, cameraZ - maxZ);
    return {
      halfX: Math.max(-minX, maxX) * perspective * 1.01,
      halfY: Math.max(-minY, maxY) * perspective * 1.01,
    };
  };

  // Recompute the plaque's safe center box and the matching bail bounds from
  // its current 3D orientation so the titanium body never slides behind the
  // folder frame or clip hardware on any side.
  const updatePlaqueBounds = () => {
    const { halfX: rawHalfX, halfY } = measurePlaqueExtents(plaqueGroup.quaternion);
    lastPlaqueHalfY = halfY;
    // While translating the plaque, keep a conservative horizontal footprint so
    // brief lateral yaw tilts near the folder rim never sneak behind the frame and pop on release.
    const halfX = dragKind === 'plaque' ? Math.max(rawHalfX, PLAQUE_HALF_W * 0.86) : rawHalfX;
    tmpBailOffset.copy(BAIL_LOCAL).applyQuaternion(plaqueGroup.quaternion);
    const rotDevX = tmpBailOffset.x - restBailOffset.x;
    const rotDevY = tmpBailOffset.y - restBailOffset.y;
    let left = innerWellLeft + halfX + EDGE_MARGIN_WORLD;
    let right = innerWellRight - halfX - EDGE_MARGIN_WORLD;
    let bottom = innerWellBottom + halfY + EDGE_MARGIN_WORLD;
    let top = innerWellTop - halfY - EDGE_MARGIN_WORLD;
    if (left > right) {
      const mid = (left + right) * 0.5;
      left = mid;
      right = mid;
    }
    if (bottom > top) {
      const mid = (bottom + top) * 0.5;
      bottom = mid;
      top = mid;
    }
    centerBounds.minX = left - restCenterX;
    centerBounds.maxX = right - restCenterX;
    centerBounds.minY = bottom - restCenterY;
    centerBounds.maxY = top - restCenterY;
    cord.setBounds({
      minX: centerBounds.minX + rotDevX,
      maxX: centerBounds.maxX + rotDevX,
      minY: centerBounds.minY + rotDevY,
      maxY: centerBounds.maxY + rotDevY,
    });
    return { rotDevX, rotDevY };
  };

  const resize = () => {
    const sRect = section.getBoundingClientRect();
    cachedSectionRect = sRect;
    cachedCanvasRect = canvas.getBoundingClientRect();
    rectsDirty = false;
    const w = Math.max(320, Math.round(sRect.width));
    const h = Math.max(420, Math.round(sRect.height));
    lastResizedW = w;
    lastResizedH = h;
    renderer.setSize(w, h, false);
    resizeClipForeground();
    camera.aspect = w / h;
    bgMat.uniforms.uAspect.value.set(w / h, 1.0);

    // Measure exact visual slot between headline & 4-channel row so the 3D titanium ingot frames cleanly!
    const anchorRect = slotEl?.getBoundingClientRect?.() || sRect;
    const slotW = Math.max(240, anchorRect.width);
    const slotH = Math.max(200, anchorRect.height);
    const slotFracW = clamp(slotW / w, 0.35, 0.94);
    const slotFracH = clamp(slotH / h, 0.25, 0.65);

    const fovTan = Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5));
    const distByH = (H * 0.72) / (fovTan * slotFracH);
    const distByW = (W * 0.63) / (fovTan * camera.aspect * slotFracW);
    const camZ = clamp(Math.max(distByH, distByW), 7.4, 34.0);

    camera.position.set(0, 0.18, camZ);
    camera.lookAt(0, 0, 0);
    camera.updateProjectionMatrix();
    cameraZ = camZ;

    // Align stageRoot Y directly to the exact vertical center of [data-metal-slot]!
    const slotCenterYNorm = clamp((anchorRect.top + anchorRect.height * 0.5 - sRect.top) / h, 0.25, 0.78);
    const worldHAtZero = 2 * fovTan * camZ;
    stageRoot.position.set(0, (0.5 - slotCenterYNorm) * worldHAtZero, 0);
    bgMat.uniforms.uSlotCenter.value.set(0.5, 1.0 - slotCenterYNorm);

    // Resting suspension geometry: take the bail offset from the sculptural base
    // pose, then hang the physical cord straight down from the clip rod.
    restQuat.setFromEuler(new THREE.Euler(BASE_RX, BASE_RY, 0, 'ZYX'));
    restBailOffset.copy(BAIL_LOCAL).applyQuaternion(restQuat);
    stageRoot.updateMatrixWorld(true);
    restBailWorldY = stageRoot.position.y + restBailOffset.y;
    restBailWorldZ = restBailOffset.z;
    camera.updateMatrixWorld(true);

    // Safe well inside the lower folder shell: keep the plaque clear of the
    // left/right bookcloth rims, bottom board edge, and overlapping clip jaw.
    const frameEl = document.querySelector('.contact-folio-frame');
    let wellLeftNorm = 0;
    let wellRightNorm = 1;
    let wellBottomNorm = 1;
    if (frameEl) {
      const fr = frameEl.getBoundingClientRect();
      const fs = getComputedStyle(frameEl);
      const borderLeft = parseFloat(fs.borderLeftWidth) || 0;
      const borderRight = parseFloat(fs.borderRightWidth) || 0;
      const borderBottom = parseFloat(fs.borderBottomWidth) || 0;
      wellLeftNorm = clamp((fr.left + borderLeft - sRect.left) / w, 0, 1);
      wellRightNorm = clamp((fr.right - borderRight - sRect.left) / w, 0, 1);
      wellBottomNorm = clamp((fr.bottom - borderBottom - sRect.top) / h, 0, 1);
    }
    wellMetrics = { left: wellLeftNorm, right: wellRightNorm, bottom: wellBottomNorm };
    viewW = w;
    viewH = h;

    // Measure the clip overlay in its live transformed position before
    // configuring the cord anchor and the safe well.
    const measuredClip = measureClip();
    if (measuredClip) {
      clipOverlayMap = measuredClip.map;
      viewW = measuredClip.map.canvasW;
      viewH = measuredClip.map.canvasH;
      ropeTopAnchor.set(measuredClip.anchorX, measuredClip.anchorY, 0);
      clipBottomPx = measuredClip.clipBottom;
    } else {
      clipOverlayMap = null;
      clipBottomPx = 0;
    }
    restBailWorldX = ropeTopAnchor.x;
    cord.configure({
      anchorX: ropeTopAnchor.x,
      anchorY: ropeTopAnchor.y,
      restBailX: restBailWorldX,
      restBailY: restBailWorldY,
    });
    applyWellBounds();
    clipDirty = false;

    if (dragKind) {
      dragKind = null;
      activePointerId = -1;
      dragMoved = false;
      caughtFreeSpin = false;
      cord.release();
      setCursor('');
      canvas.style.touchAction = '';
    }
    state.flipY = flipped ? Math.PI : 0;
    freeSpin = false;
    state.spinY = 0;
    state.spinVelY = 0;
    state.spinX = 0;
    state.spinVelX = 0;
    dragVelX = 0;
    dragVelY = 0;
    lastDragMoveTime = 0;
    state.rx = BASE_RX;
    state.ry = BASE_RY;
    state.trx = BASE_RX;
    state.try = BASE_RY;
    state.pressZ = 0;
    state.tPressZ = 0;
    state.swing = 0;
    state.swingVel = 0;

    syncPlaquePose(restBailWorldZ, BASE_RX * Math.cos(state.flipY), BASE_RY + state.flipY, 0);
    updatePlaqueBounds();
    syncRopeNodes(restBailWorldZ);
    resolveRopePlaqueCollision(BASE_RX * Math.cos(state.flipY));
    updateRopeGeometry();
    updateClipCordOverlay();

    if (reduceMotion) renderAll();
  };

  const hitTestEmail = (clientX, clientY) => {
    // Check live front-facing angle so catching a free-spinning plaque on the email face is immediately clickable
    if (Math.cos(state.flipY + state.spinY) * Math.cos(state.spinX) <= 0.35) return false;
    const rect = getCanvasRect();
    if (!rect.width || !rect.height) return false;
    ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(ndc, camera);
    const hits = raycaster.intersectObject(frontFaceProxy, false);
    if (!hits.length || !hits[0].uv) return false;
    const { x, y } = hits[0].uv;
    return x >= 0.13 && x <= 0.87 && y >= 0.36 && y <= 0.64;
  };

  // Returns null when the pointer is off the titanium body; otherwise reports
  // whether the grab is on the outer rim (which rotates the plaque in 3D) or
  // the central face (which translates it in the page XY plane).
  // Raycasts 16-triangle proxy meshes instead of ~9,000 extruded bevel triangles!
  const probePlaque = (clientX, clientY) => {
    const rect = getCanvasRect();
    if (!rect.width || !rect.height) return null;
    ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(ndc, camera);
    const hits = raycaster.intersectObjects(plaqueRaycastTargets, false);
    if (!hits.length) return null;
    const hit = hits[0];
    const hitObj = hit.object;
    // The rim grab zone covers the CNC titanium bezel collar and outer chamfer/screw frame around the center face
    // while staying cleanly outside the central email link (x: 0.13..0.87, y: 0.36..0.64) and crest.
    const onRimUv = hit.uv && (hit.uv.x < 0.115 || hit.uv.x > 0.885 || hit.uv.y < 0.135 || hit.uv.y > 0.865);
    const onMetalFrame = (hitObj !== frontFaceProxy && hitObj !== backFaceProxy) || Boolean(onRimUv);
    tmpLocalHit.copy(hit.point);
    plaqueGroup.worldToLocal(tmpLocalHit);
    const onTopEdge = onMetalFrame && tmpLocalHit.y > H * 0.32;
    return { edge: onMetalFrame, topEdge: onTopEdge, rect };
  };

  const hitTestPlaque = (clientX, clientY) => Boolean(probePlaque(clientX, clientY));

  const measurePlaqueScreenExtents = () => {
    const rect = getCanvasRect();
    if (!rect.width || !rect.height) return { halfW: 140, halfH: 70 };
    // Use true unrotated physical dimensions at cameraZ so rim-drag lever arm stays
    // 1:1 consistent even when grabbing the bezel near edge-on angles.
    const worldH = 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5)) * Math.max(1, cameraZ);
    const pxPerWorld = rect.height / Math.max(0.1, worldH);
    return {
      halfW: W * 0.5 * pxPerWorld,
      halfH: H * 0.5 * pxPerWorld,
    };
  };

  const hitTestRope = (clientX, clientY, threshold = 18) => {
    const rect = getCanvasRect();
    if (!rect.width || !rect.height) return -1;
    camera.updateMatrixWorld();
    for (let i = 0; i < ROPE_NODES; i += 1) {
      tmpProj.copy(ropeNodes[i]).project(camera);
      ropeScreenPts[i * 2] = rect.left + (tmpProj.x * 0.5 + 0.5) * rect.width;
      ropeScreenPts[i * 2 + 1] = rect.top + (-tmpProj.y * 0.5 + 0.5) * rect.height;
    }
    let bestSq = threshold * threshold;
    let bestIdx = -1;
    for (let i = 0; i < ROPE_NODES - 1; i += 1) {
      const ax = ropeScreenPts[i * 2];
      const ay = ropeScreenPts[i * 2 + 1];
      const bx = ropeScreenPts[i * 2 + 2];
      const by = ropeScreenPts[i * 2 + 3];
      const abx = bx - ax;
      const aby = by - ay;
      const lenSq = abx * abx + aby * aby || 1e-6;
      const t = clamp(((clientX - ax) * abx + (clientY - ay) * aby) / lenSq, 0, 1);
      const px = ax + abx * t;
      const py = ay + aby * t;
      const dx = clientX - px;
      const dy = clientY - py;
      const distSq = dx * dx + dy * dy;
      if (distSq <= bestSq) {
        bestSq = distSq;
        bestIdx = Math.max(1, t < 0.5 ? i : i + 1);
      }
    }
    return bestIdx;
  };

  let lastCursorStyle = '';
  const setCursor = (style) => {
    if (lastCursorStyle === style) return;
    lastCursorStyle = style;
    canvas.style.cursor = style;
    section.style.cursor = style;
  };
  // Coalesce high-frequency hover raycasts/projections to at most once per animation frame
  let hoverTestRaf = 0;
  let hoverClientX = 0;
  let hoverClientY = 0;
  let hoverOverDom = false;
  const runHoverHitTest = () => {
    hoverTestRaf = 0;
    if (dragKind) return;
    const overMail = !hoverOverDom && hitTestEmail(hoverClientX, hoverClientY);
    const probe = !hoverOverDom ? probePlaque(hoverClientX, hoverClientY) : null;
    const overPlaque = Boolean(probe);
    const overRope = !hoverOverDom && !overPlaque && hitTestRope(hoverClientX, hoverClientY) >= 0;
    setCursor(overMail ? 'pointer' : (overPlaque || overRope) ? 'grab' : '');
    if (overMail !== emailHovered) {
      emailHovered = overMail;
      repaintAscii(performance.now() * 0.001, true);
    }
  };

  const onSectionPointerEnter = () => { rectsDirty = true; };
  const onSectionPointerMove = (event) => {
    if (reduceMotion) return;
    const sRect = getSectionRect();
    if (!sRect.width || !sRect.height) return;
    const sx = clamp((event.clientX - sRect.left) / sRect.width, 0, 1) * 2 - 1;
    const sy = clamp((event.clientY - sRect.top) / sRect.height, 0, 1) * 2 - 1;

    if (dragKind) {
      if (activePointerId >= 0 && event.pointerId !== activePointerId) return;
      if (Math.hypot(event.clientX - dragStartClientX, event.clientY - dragStartClientY) > 5) dragMoved = true;
      if (dragMoved) {
        const nowMs = performance.now();
        dragSamples.push({ x: event.clientX, y: event.clientY, t: nowMs });
        while (dragSamples.length > 2 && nowMs - dragSamples[0].t > DRAG_VEL_WINDOW_MS) {
          dragSamples.shift();
        }
        clientToWorldZ0(event.clientX, event.clientY, tmpPointerWorld);
        if (dragKind === 'plaque-rotate') {
          const dx = event.clientX - dragStartClientX;
          const dy = event.clientY - dragStartClientY;
          const pxVel = sampleContactDragVel(nowMs, 1, 1);
          const downPullSpeed = rotateGrabTop ? 460 : 680;
          const maxPitchForYank = rotateGrabTop ? 1.15 : 0.72;
          const isFastDownwardPull = dy >= 14
            && pxVel.vy >= downPullSpeed
            && pxVel.vy > Math.abs(pxVel.vx) * 1.35
            && dy > Math.abs(dx) * 1.15
            && Math.abs(state.spinX) < maxPitchForYank;
          if (isFastDownwardPull) {
            // Fast downward yank on the top bezel (or straight down on the rim) seamlessly hands
            // off into full elastic lanyard cord pull with zero frame delay or pose jump.
            dragKind = 'plaque';
            dragStartCenterX = rotateStartCenterX;
            dragStartCenterY = rotateStartCenterY;
            const rawDeltaY = tmpPointerWorld.y - dragStartWorldY;
            if (rawDeltaY < -0.55) dragStartWorldY = tmpPointerWorld.y + 0.55;
            const rawDeltaX = tmpPointerWorld.x - dragStartWorldX;
            if (Math.abs(rawDeltaX) > 0.35) dragStartWorldX = tmpPointerWorld.x - Math.sign(rawDeltaX) * 0.35;
            cord.beginDrag();
            state.tPressZ = -0.16;
            const { rotDevX, rotDevY } = updatePlaqueBounds();
            const rawCenterX = dragStartCenterX + (tmpPointerWorld.x - dragStartWorldX);
            const rawCenterY = dragStartCenterY + (tmpPointerWorld.y - dragStartWorldY);
            const desiredCenterX = clamp(rawCenterX, centerBounds.minX, centerBounds.maxX);
            const desiredCenterY = clamp(rawCenterY, centerBounds.minY, centerBounds.maxY);
            if (rawCenterX !== desiredCenterX) dragStartWorldX += rawCenterX - desiredCenterX;
            if (rawCenterY !== desiredCenterY) dragStartWorldY += rawCenterY - desiredCenterY;
            cord.dragToOffset(desiredCenterX + rotDevX, desiredCenterY + rotDevY);
            const { vx, vy } = sampleContactDragVel(nowMs, sRect.width, sRect.height);
            dragVelX = clamp(vx, -5.5, 5.5);
            dragVelY = clamp(vy, -5.5, 5.5);
            state.spinVelY *= 0.25;
            state.spinVelX *= 0.35;
            lastDragMoveTime = nowMs;
          } else {
            // Unbounded continuous Y-swivel rotation around vertical lanyard + generous bail-hinge pitch (±123° 1:1, cushioned to ±137°)
            state.spinY = rotateStartSpinY + dx / rotatePxPerRadY;
            state.spinX = softClampPitch(rotateStartSpinX + (rotatePitchDir * dy) / rotatePxPerRadX);
            const { vx, vy } = sampleContactDragVel(nowMs, rotatePxPerRadY, rotatePxPerRadX);
            state.spinVelY = clamp(vx, -36, 36);
            state.spinVelX = clamp(rotatePitchDir * vy, -12, 12);
            lastDragMoveTime = nowMs;
          }
        } else if (dragKind === 'plaque') {
          const { rotDevX, rotDevY } = updatePlaqueBounds();
          const rawCenterX = dragStartCenterX + (tmpPointerWorld.x - dragStartWorldX);
          const rawCenterY = dragStartCenterY + (tmpPointerWorld.y - dragStartWorldY);
          const desiredCenterX = clamp(rawCenterX, centerBounds.minX, centerBounds.maxX);
          const desiredCenterY = clamp(rawCenterY, centerBounds.minY, centerBounds.maxY);
          // Slide grab anchor along the frame wall when pushing past bounds so pulling back has zero dead zone!
          if (rawCenterX !== desiredCenterX) dragStartWorldX += rawCenterX - desiredCenterX;
          if (rawCenterY !== desiredCenterY) dragStartWorldY += rawCenterY - desiredCenterY;
          cord.dragToOffset(desiredCenterX + rotDevX, desiredCenterY + rotDevY);
          const { vx, vy } = sampleContactDragVel(nowMs, sRect.width, sRect.height);
          dragVelX += (clamp(vx, -5.5, 5.5) - dragVelX) * 0.42;
          dragVelY += (clamp(vy, -5.5, 5.5) - dragVelY) * 0.42;
          lastDragMoveTime = nowMs;
        } else {
          cord.dragRopeTo(
            tmpPointerWorld.x + grabRopeOffsetX,
            tmpPointerWorld.y + grabRopeOffsetY,
          );
        }
      }
      return;
    }

    // Restrained solid-titanium parallax perspective: heavy ingot turns calmly instead of whipping ±20°
    state.try = BASE_RY * 0.65 + sx * 0.155;
    state.trx = BASE_RX * 0.65 + sy * 0.105;
    state.tpx = sx;
    state.tpy = -sy;

    hoverClientX = event.clientX;
    hoverClientY = event.clientY;
    hoverOverDom = Boolean(event.target?.closest?.('a, button'));
    if (!hoverTestRaf && typeof requestAnimationFrame === 'function') {
      hoverTestRaf = requestAnimationFrame(runHoverHitTest);
    }
  };

  const onCanvasPointerDown = (event) => {
    if (event.button !== 0) return;
    if (event.target?.closest?.('a, button')) return;
    // Keep plaque flip & email link accessible under prefers-reduced-motion: reduce
    if (reduceMotion) {
      if (hitTestEmail(event.clientX, event.clientY)) {
        window.location.href = 'mailto:wh18307094479@gmail.com';
      } else if (hitTestPlaque(event.clientX, event.clientY)) {
        flipped = !flipped;
        state.flipY = flipped ? Math.PI : 0;
        syncPlaquePose(restBailWorldZ);
        renderAll();
      }
      return;
    }
    if (dragKind) return;
    const probe = probePlaque(event.clientX, event.clientY);
    const overPlaque = Boolean(probe);
    const ropeNode = overPlaque ? -1 : hitTestRope(event.clientX, event.clientY);
    if (!overPlaque && ropeNode < 0) return;
    event.preventDefault();
    if (hoverTestRaf) {
      cancelAnimationFrame(hoverTestRaf);
      hoverTestRaf = 0;
    }
    const nowDown = performance.now();
    activePointerId = event.pointerId;
    dragMoved = false;
    caughtFreeSpin = freeSpin;
    dragStartClientX = event.clientX;
    dragStartClientY = event.clientY;
    dragSamples = [{ x: event.clientX, y: event.clientY, t: nowDown }];
    clientToWorldZ0(event.clientX, event.clientY, tmpPointerWorld);
    dragStartWorldX = tmpPointerWorld.x;
    dragStartWorldY = tmpPointerWorld.y;
    // Catching a freely spinning plaque mid-air seamlessly preserves its exact visual angle with zero jump
    if (freeSpin || Math.abs(state.spinY) > Math.PI) {
      freeSpin = false;
      let wrapped = state.spinY;
      while (wrapped > Math.PI) wrapped -= Math.PI * 2;
      while (wrapped < -Math.PI) wrapped += Math.PI * 2;
      state.spinY = wrapped;
      state.spinVelY = 0;
    }
    tmpBailOffset.copy(BAIL_LOCAL).applyQuaternion(plaqueGroup.quaternion);
    if (overPlaque && probe.edge) {
      dragKind = 'plaque-rotate';
      rotateGrabTop = Boolean(probe.topEdge);
      rotatePitchDir = Math.cos(state.flipY + state.spinY) >= 0 ? 1 : -1;
      rotateStartSpinY = state.spinY;
      rotateStartSpinX = clamp(state.spinX, -PITCH_LINEAR_MAX, PITCH_LINEAR_MAX);
      rotateStartCenterX = cord.offsetX - (tmpBailOffset.x - restBailOffset.x);
      rotateStartCenterY = cord.offsetY - (tmpBailOffset.y - restBailOffset.y);
      const { halfW, halfH } = measurePlaqueScreenExtents();
      rotatePxPerRadY = clamp((halfW * 2) / Math.PI, 70, 420);
      rotatePxPerRadX = clamp((halfH * 2) / Math.PI, 45, 280);
      dragVelX = 0;
      dragVelY = 0;
      lastDragMoveTime = 0;
      state.tPressZ = -0.1;
    } else if (overPlaque) {
      dragKind = 'plaque';
      dragStartCenterX = cord.offsetX - (tmpBailOffset.x - restBailOffset.x);
      dragStartCenterY = cord.offsetY - (tmpBailOffset.y - restBailOffset.y);
      dragVelX = 0;
      dragVelY = 0;
      lastDragMoveTime = performance.now();
      cord.beginDrag();
      state.tPressZ = -0.16;
    } else {
      dragKind = 'rope';
      grabRopeOffsetX = cord.nodes[ropeNode * 3] - tmpPointerWorld.x;
      grabRopeOffsetY = cord.nodes[ropeNode * 3 + 1] - tmpPointerWorld.y;
      cord.beginRopeDrag(ropeNode);
      cord.dragRopeTo(cord.nodes[ropeNode * 3], cord.nodes[ropeNode * 3 + 1]);
      state.tPressZ = 0;
    }
    setCursor('grabbing');
    canvas.style.touchAction = 'none';
    try { section.setPointerCapture?.(event.pointerId); } catch { /* ignore */ }
  };

  const settlePlaqueSpinFace = () => {
    const spin = state.spinY;
    const oldTotal = state.flipY + spin;
    flipped = !flipped;
    const newFace = flipped ? Math.PI : 0;
    let residual = oldTotal - newFace;
    while (residual > Math.PI) residual -= Math.PI * 2;
    while (residual < -Math.PI) residual += Math.PI * 2;
    state.flipY = newFace;
    state.spinY = residual;
    if (flipped && emailHovered) {
      emailHovered = false;
      repaintAscii(performance.now() * 0.001, true);
    }
  };

  const finishPlaqueDragSpin = () => {
    const spin = state.spinY;
    const nowMs = performance.now();
    // If the hand already braked to rest before releasing, bleed off spin velocity so slow placement never flips
    if (nowMs - lastDragMoveTime > 75) state.spinVelY *= 0.2;
    dragVelX = 0;
    dragVelY = 0;
    dragSamples = [];
    lastDragMoveTime = 0;
    const spinMomentum = Math.abs(spin) + Math.abs(state.spinVelY) * 0.16;
    if (spinMomentum > Math.PI * 0.46) {
      settlePlaqueSpinFace();
    }
  };

  // Fold any multi-turn total angle smoothly onto the canonical nearest/forward face (0 or π)
  // with 100% visual pose continuity (zero angular pop!).
  const captureSpinToFace = (coastAheadRad = 0) => {
    const oldTotal = state.flipY + state.spinY;
    const k = Math.round((oldTotal + coastAheadRad) / Math.PI);
    flipped = (Math.abs(k) % 2) === 1;
    const newFace = flipped ? Math.PI : 0;
    let residual = oldTotal - k * Math.PI;
    while (residual > Math.PI) residual -= Math.PI * 2;
    while (residual < -Math.PI) residual += Math.PI * 2;
    state.flipY = newFace;
    state.spinY = residual;
    freeSpin = false;
    if (flipped && emailHovered) {
      emailHovered = false;
      repaintAscii(performance.now() * 0.001, true);
    }
  };

  const finishPlaqueRotateDrag = () => {
    const nowMs = performance.now();
    if (nowMs - lastDragMoveTime > 85) {
      state.spinVelY = 0;
      state.spinVelX = 0;
    }
    dragVelX = 0;
    dragVelY = 0;
    dragSamples = [];
    lastDragMoveTime = 0;
    // Fast bezel flick -> launch true free multi-turn swivel spin that decelerates monotonically as energy dissipates!
    if (Math.abs(state.spinVelY) >= 2.2) {
      freeSpin = true;
      if (emailHovered) {
        emailHovered = false;
        repaintAscii(nowMs * 0.001, true);
      }
      return;
    }
    // Slow manual bezel turn -> settle smoothly onto whichever flat face it was turned toward
    captureSpinToFace(state.spinVelY * 0.14);
  };

  const onCanvasPointerUp = (event) => {
    if (!dragKind) return;
    if (activePointerId >= 0 && event.pointerId !== activePointerId) return;
    const kind = dragKind;
    const moved = dragMoved;
    const wasCaughtSpin = caughtFreeSpin;
    dragKind = null;
    activePointerId = -1;
    caughtFreeSpin = false;
    cord.release();
    state.tPressZ = 0;
    setCursor('');
    canvas.style.touchAction = '';
    if (!moved && (kind === 'plaque' || kind === 'plaque-rotate')) {
      dragVelX = 0;
      dragVelY = 0;
      lastDragMoveTime = 0;
      if (wasCaughtSpin) {
        // Stopping a free-spinning plaque with a tap settles it cleanly onto whichever face is visible
        captureSpinToFace(0);
      } else if (hitTestEmail(event.clientX, event.clientY)) {
        window.location.href = 'mailto:wh18307094479@gmail.com';
      } else if (hitTestPlaque(event.clientX, event.clientY)) {
        flipped = !flipped;
        if (flipped && emailHovered) {
          emailHovered = false;
          repaintAscii(performance.now() * 0.001, true);
        }
      }
    } else if (kind === 'plaque') {
      finishPlaqueDragSpin();
    } else if (kind === 'plaque-rotate') {
      finishPlaqueRotateDrag();
    } else {
      dragVelX = 0;
      dragVelY = 0;
      lastDragMoveTime = 0;
    }
  };

  const cancelDrag = (event) => {
    if (!dragKind) return;
    if (event && activePointerId >= 0 && event.pointerId !== activePointerId) return;
    dragKind = null;
    activePointerId = -1;
    dragMoved = false;
    caughtFreeSpin = false;
    dragVelX = 0;
    dragVelY = 0;
    dragSamples = [];
    lastDragMoveTime = 0;
    cord.release();
    state.tPressZ = 0;
    setCursor('');
    canvas.style.touchAction = '';
  };

  const onSectionPointerLeave = () => {
    if (hoverTestRaf) {
      cancelAnimationFrame(hoverTestRaf);
      hoverTestRaf = 0;
    }
    if (dragKind) return;
    state.trx = BASE_RX;
    state.try = BASE_RY;
    state.tpx = 0;
    state.tpy = 0;
    setCursor('');
    if (emailHovered) {
      emailHovered = false;
      repaintAscii(performance.now() * 0.001, true);
    }
  };

  const onWindowResize = () => {
    const sRect = section.getBoundingClientRect();
    const nextW = Math.max(320, Math.round(sRect.width));
    const nextH = Math.max(420, Math.round(sRect.height));
    // Skip destructive reset when section dimensions did not change (e.g. mobile address-bar bounce mid-drag)
    if (nextW === lastResizedW && nextH === lastResizedH) {
      markClipDirty();
      return;
    }
    resize();
  };
  section.addEventListener('pointerenter', onSectionPointerEnter, { passive: true });
  section.addEventListener('pointermove', onSectionPointerMove, { passive: true });
  section.addEventListener('pointerleave', onSectionPointerLeave, { passive: true });
  section.addEventListener('pointerdown', onCanvasPointerDown);
  window.addEventListener('pointerup', onCanvasPointerUp);
  window.addEventListener('pointercancel', cancelDrag);
  window.addEventListener('resize', onWindowResize, { passive: true });

  // Hoisted nonlinear gravity pendulum restoration around the top bail hinge (0 closures/frame)
  const stepPitchPendulum = (stepDt) => {
    const pitchTorque = -(24 * Math.sin(state.spinX) + 5.5 * state.spinX) - 7.6 * state.spinVelX;
    state.spinVelX = clamp(state.spinVelX + pitchTorque * stepDt, -14.0, 14.0);
    state.spinX = clamp(state.spinX + state.spinVelX * stepDt, -PITCH_DYNAMIC_MAX, PITCH_DYNAMIC_MAX);
  };

  let lastFrameMs = performance.now();
  const tick = (now) => {
    if (!visible || document.hidden) {
      rafId = 0;
      return;
    }
    const dt = Math.min(0.05, Math.max(0.001, (now - lastFrameMs) / 1000));
    lastFrameMs = now;
    const t = now * 0.001;

    // Heavyweight inertial spring-damped solid-titanium orientation with angular slew-rate caps
    // so rapid cursor sweeps across the section never jerk a solid metal ingot
    const targetFlipY = flipped ? Math.PI : 0;
    state.flipY += (targetFlipY - state.flipY) * (1 - Math.exp(-5.1 * dt));
    const maxTiltStep = 1.15 * dt;
    const maxLightStep = 3.8 * dt;
    const nextRx = state.rx + (state.trx - state.rx) * (1 - Math.exp(-4.2 * dt));
    const nextRy = state.ry + (state.try - state.ry) * (1 - Math.exp(-4.2 * dt));
    state.rx += clamp(nextRx - state.rx, -maxTiltStep, maxTiltStep);
    state.ry += clamp(nextRy - state.ry, -maxTiltStep, maxTiltStep);
    state.pressZ += (state.tPressZ - state.pressZ) * (1 - Math.exp(-12 * dt));
    const nextPx = state.px + (state.tpx - state.px) * (1 - Math.exp(-4.5 * dt));
    const nextPy = state.py + (state.tpy - state.py) * (1 - Math.exp(-4.5 * dt));
    state.px += clamp(nextPx - state.px, -maxLightStep, maxLightStep);
    state.py += clamp(nextPy - state.py, -maxLightStep, maxLightStep);

    // Unified slow-to-fast rotational drag physics:
    // - Slow drags produce a calm aerodynamic lean that untwists immediately on pause;
    // - Deliberate fast horizontal whips saturate smoothly past edge-on (~96° max, never ±135° spasms)
    //   and carry rotational momentum cleanly onto the opposite face on release.
    const draggingPlaque = dragKind === 'plaque' && dragMoved;
    const rotatingPlaque = dragKind === 'plaque-rotate' && dragMoved;
    if (draggingPlaque && now - lastDragMoveTime > 26) {
      const decay = Math.exp(-15 * dt);
      dragVelX *= decay;
      dragVelY *= decay;
    }
    const facePitchSign = Math.cos(state.flipY + state.spinY);
    const targetSpinY = draggingPlaque ? Math.tanh(dragVelX * 0.62) * 1.68 : 0;
    const targetSpinX = draggingPlaque ? Math.tanh(-dragVelY * 0.65) * 0.36 * facePitchSign : 0;
    if (rotatingPlaque) {
      // Direct 1:1 rim drag controls yaw/pitch while bleeding off stale flick velocity if held still
      if (now - lastDragMoveTime > 32) {
        const decay = Math.exp(-16 * dt);
        state.spinVelY *= decay;
        state.spinVelX *= decay;
      }
    } else if (freeSpin) {
      // True multi-turn swivel spin: rotational kinetic energy decays strictly monotonically via
      // linear bearing friction + quadratic aerodynamic drag (fast at first, smoothly slower turn by turn!).
      const spd = Math.abs(state.spinVelY);
      const decel = spd * 0.92 + spd * spd * 0.042;
      const nextSpd = Math.max(0, spd - decel * dt);
      state.spinVelY = Math.sign(state.spinVelY) * nextSpd;
      state.spinY += state.spinVelY * dt;
      stepPitchPendulum(dt);
      // Once kinetic energy drops below the gentle alignment well, glide seamlessly onto the next flat face!
      if (nextSpd <= 2.2) {
        captureSpinToFace(state.spinVelY * 0.24);
      }
    } else if (draggingPlaque) {
      // Critically-damped heavy titanium yaw/pitch response during drag (ζ ≈ 1.02 -> zero wild oscillation!)
      state.spinVelY = clamp(state.spinVelY + ((targetSpinY - state.spinY) * 38 - state.spinVelY * 12.6) * dt, -6.5, 6.5);
      state.spinY = clamp(state.spinY + state.spinVelY * dt, -1.78, 1.78);
      state.spinVelX = clamp(state.spinVelX + ((targetSpinX - state.spinX) * 32 - state.spinVelX * 11.4) * dt, -8.5, 8.5);
      state.spinX = clamp(state.spinX + state.spinVelX * dt, -PITCH_DYNAMIC_MAX, PITCH_DYNAMIC_MAX);
    } else {
      state.spinVelY = clamp(state.spinVelY + ((0 - state.spinY) * 26 - state.spinVelY * 9.8) * dt, -7.5, 7.5);
      state.spinY = clamp(state.spinY + state.spinVelY * dt, -Math.PI, Math.PI);
      stepPitchPendulum(dt);
    }

    if (clipDirty) syncClipGeometry();

    const prevBailX = restBailWorldX + cord.offsetX;
    const prevBailY = restBailWorldY + cord.offsetY;
    const ropeDx = prevBailX - ropeTopAnchor.x;
    const ropeDy = Math.max(0.35, ropeTopAnchor.y - prevBailY);
    const ropeAngle = Math.atan2(ropeDx, ropeDy);
    const swingTarget = clamp(
      ropeAngle * 0.42 + clamp(cord.velocityX * 0.028, -0.18, 0.18),
      -0.3,
      0.3,
    );
    state.swingVel += ((swingTarget - state.swing) * 46 - state.swingVel * 8.5) * dt;
    state.swing = clamp(state.swing + state.swingVel * dt, -0.36, 0.36);

    const idleX = Math.sin(t * 0.55) * 0.022;
    const idleY = Math.cos(t * 0.44) * 0.036;
    const poseRx = clamp((state.rx + idleX) * facePitchSign + state.spinX, -PITCH_DYNAMIC_MAX, PITCH_DYNAMIC_MAX);
    const poseRy = state.ry + state.flipY + idleY + state.spinY;
    plaqueGroup.rotation.set(poseRx, poseRy, state.swing, 'ZYX');
    updatePlaqueBounds();

    // Unified XPBD rope + heavy plaque: dragging either the plaque or a rope
    // node lets gravity, elasticity and damping settle the system continuously.
    const bailZ = restBailWorldZ + state.pressZ;
    cord.step(dt);

    // Pivot the plaque around its simulated bail point so the cord always meets
    // the titanium bail ring while the body swings and tilts naturally.
    syncPlaquePose(bailZ, poseRx, poseRy, state.swing);
    syncRopeNodes(bailZ);
    resolveRopePlaqueCollision(poseRx);
    updateRopeGeometry();
    updateClipCordOverlay();

    // Keep the studio plinth floor and grounded shadow cleanly beneath the plaque even during deep downward pulls
    const floorY = Math.min(-1.78, plaqueGroup.position.y - lastPlaqueHalfY - 0.18);
    studioFloor.position.y = floorY;
    contactShadow.position.y = floorY + 0.01;
    // Sync contact shadow softly with ingot tilt, pitch swing, flip thickness and displacement
    const faceSin = Math.abs(Math.cos(state.ry + state.flipY + state.spinY));
    const pitchCos = Math.abs(Math.cos(poseRx));
    const pitchSin = Math.abs(Math.sin(poseRx));
    contactShadow.position.x = plaqueGroup.position.x - state.ry * 0.25;
    contactShadow.position.z = 0.08 + plaqueGroup.position.z * 0.32;
    const shadowSpread = 1 + Math.min(0.45, Math.hypot(cord.offsetX, cord.offsetY) * 0.14);
    contactShadow.scale.set(
      (0.55 + 0.45 * faceSin) * shadowSpread,
      (0.85 + 0.45 * pitchSin + 0.15 * pitchCos) * shadowSpread,
      1,
    );

    // Update dithered GLSL studio backdrop, reactive rim accents & smooth GPU acrylic/OLED glow (dt-invariant!)
    const ch = emailHovered ? 'email' : activeChannel;
    const targetCol = CHANNEL_LIGHTS[ch] || CHANNEL_LIGHTS.idle;
    const pal = CHANNEL_ACRYLIC[ch] || CHANNEL_ACRYLIC.idle;
    const colorBlend = 1 - Math.exp(-5.4 * dt);
    state.rimColor.lerp(targetCol, 1 - Math.exp(-3.8 * dt));
    state.emissiveColor.lerp(pal.emissive, colorBlend);
    state.phosphorColor.lerp(pal.phosphor, colorBlend);
    state.emailGlow += ((emailHovered ? 1 : 0) - state.emailGlow) * (1 - Math.exp(-9.0 * dt));

    rimLight.color.copy(state.rimColor);
    bgMat.uniforms.uTime.value = t;
    bgMat.uniforms.uPointer.value.set(state.px, state.py);
    bgMat.uniforms.uAccent.value.copy(state.rimColor);

    // Sweep broad studio grazing lights cleanly across brushed grain & 45° diamond chamfers
    grazingLight.position.set(6.0 + state.px * 3.8, 2.8 + state.py * 2.4, 3.8);
    keyLight.position.set(-4.6 + state.px * 2.4, 6.4 - state.py * 1.4, 5.8);

    // Subtle living backlight breath + GPU hover widen/brighten across inlaid acrylic & filament
    frontMat.emissive.copy(state.emissiveColor);
    frontMat.emissiveIntensity = (1.04 + state.emailGlow * 0.28) + Math.sin(t * 1.25) * 0.06;
    filamentMat.color.copy(state.emissiveColor);
    filamentMat.opacity = 0.78 + state.emailGlow * 0.22;
    emailFilamentMesh.scale.set(1 + state.emailGlow * 0.11, 1 + state.emailGlow * 0.35, 1);

    // Live animated ASCII dot-matrix telemetry readout & GPU phosphor tint + optical glass specular sweep
    asciiOledMat.uniforms.uColor.value.copy(state.phosphorColor);
    asciiOledMat.uniforms.uLightPos.value.set(state.px, state.py);
    repaintAscii(t, false);

    // Emerald Macintosh power jewel breathing pulse
    const ledPulse = 0.8 + Math.sin(t * 1.85) * 0.2;
    ledMat.emissiveIntensity = 1.9 + ledPulse * 0.95;
    ledHalo.intensity = 0.5 + ledPulse * 0.3;

    renderAll();
    rafId = requestAnimationFrame(tick);
  };

  const startLoop = () => {
    clipDirty = true;
    rectsDirty = true;
    if (reduceMotion) {
      renderAll();
      return;
    }
    if (!rafId && visible && !document.hidden) {
      lastFrameMs = performance.now();
      rafId = requestAnimationFrame(tick);
    }
  };

  const markClipDirty = () => {
    if (!visible) return;
    clipDirty = true;
    rectsDirty = true;
  };
  const onVisibilityChange = () => {
    if (!document.hidden && visible) startLoop();
  };
  window.addEventListener('scroll', markClipDirty, { passive: true });
  document.addEventListener('visibilitychange', onVisibilityChange);
  let clipObs = null;
  if (typeof MutationObserver !== 'undefined') {
    const aboutEl = document.getElementById('about');
    if (aboutEl) {
      clipObs = new MutationObserver(markClipDirty);
      clipObs.observe(aboutEl, { attributes: true, attributeFilter: ['style'] });
    }
  }

  let resizeObs = null;
  if (typeof ResizeObserver !== 'undefined') {
    resizeObs = new ResizeObserver(() => resize());
    resizeObs.observe(section);
    if (slotEl) resizeObs.observe(slotEl);
  }
  resize();

  let warmedUp = false;
  const warmUp = () => {
    if (warmedUp || disposed) return;
    warmedUp = true;
    const compileClipAsync = () => {
      if (!clipRopeRenderer || !clipRopeScene || !clipRopeCamera) return Promise.resolve();
      if (typeof clipRopeRenderer.compileAsync === 'function') {
        return clipRopeRenderer.compileAsync(clipRopeScene, clipRopeCamera).catch(() => {
          if (!disposed) clipRopeRenderer.compile(clipRopeScene, clipRopeCamera);
        });
      }
      clipRopeRenderer.compile(clipRopeScene, clipRopeCamera);
      return Promise.resolve();
    };
    if (!visible && typeof renderer.compileAsync === 'function') {
      return Promise.all([
        renderer.compileAsync(scene, camera),
        compileClipAsync(),
      ])
        .then(() => { if (!disposed) renderAll(); })
        .catch(() => {
          if (disposed) return;
          renderer.compile(scene, camera);
          if (clipRopeRenderer && clipRopeScene && clipRopeCamera) clipRopeRenderer.compile(clipRopeScene, clipRopeCamera);
          renderAll();
        });
    }
    renderer.compile(scene, camera);
    if (clipRopeRenderer && clipRopeScene && clipRopeCamera) clipRopeRenderer.compile(clipRopeScene, clipRopeCamera);
    renderAll();
  };

  let observer = null;
  if (typeof IntersectionObserver !== 'undefined') {
    observer = new IntersectionObserver(
      (entries) => {
        visible = entries.some((entry) => entry.isIntersecting);
        if (visible) startLoop();
      },
      { rootMargin: '40px 0px' },
    );
    observer.observe(section);
  } else {
    visible = true;
    startLoop();
  }

  return {
    resize,
    warmUp,
    refreshLanguage() { clipDirty = true; repaintStaticFace(true); if (reduceMotion || (warmedUp && !visible)) renderAll(); },
    flip() { flipped = !flipped; },
    destroy() {
      disposed = true;
      visible = false;
      clearInterval(clockInterval);
      if (rafId) cancelAnimationFrame(rafId);
      if (hoverTestRaf) cancelAnimationFrame(hoverTestRaf);
      observer?.disconnect();
      resizeObs?.disconnect();
      for (const cleanup of channelCleanups) cleanup();
      section.removeEventListener('pointerenter', onSectionPointerEnter);
      section.removeEventListener('pointermove', onSectionPointerMove);
      section.removeEventListener('pointerleave', onSectionPointerLeave);
      section.removeEventListener('pointerdown', onCanvasPointerDown);
      window.removeEventListener('pointerup', onCanvasPointerUp);
      window.removeEventListener('pointercancel', cancelDrag);
      window.removeEventListener('resize', onWindowResize);
      window.removeEventListener('scroll', markClipDirty);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      clipObs?.disconnect();
      scene.traverse((obj) => {
        if (obj.geometry) obj.geometry.dispose?.();
        if (Array.isArray(obj.material)) obj.material.forEach((m) => m?.dispose?.());
        else obj.material?.dispose?.();
      });
      clipRopeEnvMap?.dispose();
      clipRopeEnvRt?.dispose?.();
      clipRopeMesh?.material?.dispose?.();
      clipRopeRenderer?.dispose();
      brushedBump.dispose();
      brushedRough.dispose();
      sideBump.dispose();
      floorAlpha.dispose();
      floorBump.dispose();
      floorRough.dispose();
      frontPainter.tex?.dispose?.();
      frontPainter.emissiveTex?.dispose?.();
      frontPainter.bumpTex?.dispose?.();
      asciiPainter.tex?.dispose?.();
      backTextures.tex?.dispose?.();
      backTextures.bumpTex?.dispose?.();
      backTextures.roughTex?.dispose?.();
      cordMaps.diffTex?.dispose?.();
      cordMaps.bumpTex?.dispose?.();
      bgNoiseTex.dispose();
      clockPainter.tex.dispose();
      filTex.dispose();
      envMap.dispose();
      envMapRt?.dispose?.();
      renderer.dispose();
    },
  };
}
