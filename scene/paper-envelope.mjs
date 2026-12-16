// Real Three.js PBR 3D Archival Paper Envelope & Unfolding Letter Experience
// for the About ("Paper") page:
// - Procedural 300gsm cold-press cotton-rag fiber bump & roughness maps
// - Real 3D folded stationery envelope with pointed triangular V-flap & beveled creases
// - Real 3D sculpted glossy vermilion wax seal stamped with the Tiger-'王' crest
// - Real 3D tri-folded archival letter physically nested inside the envelope pocket
// - Continuous 120fps expressive fast-slow choreography on click: wax seal releases
//   -> pointed V-flap swings open in 3D -> letter glides smoothly out of pocket
//   -> top & bottom wings unfold in mid-air with a poised breath -> camera pushes in
//   -> warm obsidian sumi capillary ink-bleed into me.redheartsecretman.top (#070609).

import * as THREE from '../vendor/three.module.js';
import { detectRenderQuality, gpuRendererFromGL } from './quality.mjs';

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const smoothC2 = (s, a, b) => {
  const t = clamp01((s - a) / (b - a));
  return t * t * t * (t * (t * 6 - 15) + 10);
};
// Expressive fast-launch -> weightless floating settle (physical release & paper unfold!)
const easeOutExpoSoft = (s, a, b) => {
  const t = clamp01((s - a) / (b - a));
  return 1 - Math.pow(1 - t, 3.6);
};
// Asymmetric breathing S-curve: decisive lift -> unhurried velvety settle
const easeInOutBreath = (s, a, b) => {
  const t = clamp01((s - a) / (b - a));
  const u = Math.pow(t, 0.88);
  return u * u * u * (u * (u * 6 - 15) + 10);
};
// Organic Capillary Sumi Ink-Bleed Breath Curve (strictly monotonic C¹/C²):
//   1) Crisp droplet impact on cotton paper (0.00 -> 0.24)
//   2) Brief wet-fiber capillary soak hesitation / "inhale"
//   3) Accelerating organic sweeping surge outward across paper fibers (0.28 -> 0.78)
//   4) Long velvety deceleration into matte obsidian stillness (#070609)
const easeCapillaryBreath = (s, a, b) => {
  const t = clamp01((s - a) / (b - a));
  const dropTouch = 0.14 * (1 - Math.pow(1 - Math.min(1, t / 0.26), 3.0));
  const slowSoak = 0.08 * t;
  const surgeU = clamp01((t - 0.24) / 0.76);
  const surgeSmooth = surgeU * surgeU * (3 - 2 * surgeU);
  const surge = 0.78 * (1 - Math.pow(1 - surgeSmooth, 1.55));
  return clamp01(dropTouch + slowSoak + surge);
};

// Organic Procedural GLSL Archival Sumi / Warm Obsidian Capillary Ink-Bleed Shader:
// Simulates a drop of dense matte sumi-obsidian ink touching 300gsm cotton rag paper,
// soaking briefly into warm sepia-charcoal fibers, then surging organically across the page
// to match local me.redheartsecretman.top (--obsidian-deep: #070609, zero green/teal!).
const INK_BLEED_VERTEX = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}`;

const INK_BLEED_FRAGMENT = /* glsl */ `
uniform float uProgress;
uniform float uTime;
uniform float uAspect;
varying vec2 vUv;

float inkHash(vec2 p) {
  p = fract(p * vec2(127.1, 311.7));
  p += dot(p, p + 34.53);
  return fract(p.x * p.y);
}

float inkNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(inkHash(i), inkHash(i + vec2(1.0, 0.0)), u.x),
    mix(inkHash(i + vec2(0.0, 1.0)), inkHash(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

float inkFbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
  for (int i = 0; i < 5; i++) {
    v += a * inkNoise(p);
    p = rot * p * 2.04 + vec2(1.7, 9.2);
    a *= 0.5;
  }
  return v;
}

void main() {
  float pRaw = clamp(uProgress, 0.0, 1.0);
  if (pRaw <= 0.001) discard;

  vec2 p = (vUv - 0.5) * vec2(uAspect, 1.0);
  float r = length(p);
  float ang = atan(p.y, p.x);

  // Smoothly scale macro-lobes by radius r so the initial touch is a pure organic wet bead (ZERO polar pinch!)
  float radialLobeMask = smoothstep(0.02, 0.24, r);
  float lobes = (
    0.044 * sin(ang * 3.0 + 0.45) +
    0.030 * cos(ang * 5.0 - 1.15) +
    0.018 * sin(ang * 7.0 + 2.30) +
    0.011 * cos(ang * 9.0 - 0.65)
  ) * radialLobeMask;

  // Two-scale domain-warped cotton-paper capillary fiber seepage field
  vec2 drift = vec2(uTime * 0.035, -uTime * 0.025);
  vec2 warp = vec2(
    inkFbm(p * 3.3 + drift),
    inkFbm(p * 3.3 + vec2(5.2, 1.7) - drift * 0.8)
  );
  float macroBleed = inkFbm(p * 4.1 + warp * 0.85) - 0.5;
  float tendrils = inkFbm(p * 11.2 + warp * 1.25) - 0.5;
  float cottonTooth = inkNoise(p * 48.0 + warp * 0.4) - 0.5;

  // Driven directly by easeCapillaryBreath() so droplet impact -> soak pause -> sweeping surge -> velvety settle reads purely!
  float maxCorner = length(vec2(uAspect * 0.5, 0.5)) + 0.44;
  float spread = pRaw * maxCorner;
  float edgeScale = smoothstep(0.02, 0.22, spread) * (1.0 - smoothstep(0.86, 1.0, pRaw) * 0.45);

  // Effective organic distance from the active advancing capillary ink front
  float front = spread + (lobes + macroBleed * 0.28 + tendrils * 0.12 + cottonTooth * 0.03) * edgeScale;
  float signedD = r - front;

  // Softly fade-in the very first droplet touch so it blooms organically out of the paper grain
  float touchIn = smoothstep(0.0, 0.09, pRaw);
  float wetAura = (1.0 - smoothstep(0.0, 0.085 + edgeScale * 0.045, signedD)) * touchIn;
  float inkBody = (1.0 - smoothstep(-0.042, 0.030 + cottonTooth * 0.012, signedD)) * touchIn;
  float inkCore = (1.0 - smoothstep(-0.18, -0.022, signedD)) * touchIn;

  // Warm Obsidian Archival Sumi pigment separation along the wet cotton-paper frontier (ZERO green/teal!)
  vec3 dampPaperTint  = vec3(0.245, 0.212, 0.185);  // warm translucent ash-sepia damp cotton paper aura
  vec3 sumiUmberRim   = vec3(0.118, 0.094, 0.090);  // rich charcoal-walnut archival sumi ink frontier
  vec3 plumObsidian   = vec3(0.102, 0.084, 0.132);  // warm darkroom obsidian mid-wash (#1a1522 echoing résumé stage)
  vec3 crimsonWhisper = vec3(0.162, 0.078, 0.068);  // subtle archival seal-tannin warmth at the active bleeding edge
  vec3 obsidianDeep   = vec3(7.0, 6.0, 9.0) / 255.0; // EXACT local me.redheartsecretman.top --obsidian-deep #070609!

  // Internal organic sumi pigment pooling & warm charcoal granulation while bleeding across cotton grain
  float mottle = smoothstep(-0.28, 0.32, macroBleed + tendrils * 0.55) * (1.0 - smoothstep(0.74, 0.98, pRaw));
  vec3 activeEdgeCol = mix(plumObsidian, sumiUmberRim, clamp(0.46 + mottle * 0.62, 0.0, 1.0));
  activeEdgeCol = mix(activeEdgeCol, crimsonWhisper, clamp(mottle * 0.32 * (1.0 - inkCore), 0.0, 0.24));

  vec3 col = mix(dampPaperTint, activeEdgeCol, inkBody);
  // Subtle warm darkroom radial depth echoing local résumé's obsidian studio before settling to exact #070609
  float studioRadial = exp(-dot(p * vec2(0.85, 1.05), p * vec2(0.85, 1.05)) * 2.8) * (1.0 - smoothstep(0.78, 0.99, pRaw));
  vec3 coreCol = obsidianDeep + vec3(0.022, 0.017, 0.032) * studioRadial + vec3(0.012, 0.010, 0.015) * mottle;
  col = mix(col, coreCol, inkCore);

  // Authentic wet-sumi chromatographic drying halo right behind the advancing capillary front
  float ringBand = smoothstep(-0.068, -0.014, signedD) * (1.0 - smoothstep(-0.014, 0.022, signedD));
  col *= (1.0 - ringBand * 0.28 * (1.0 - smoothstep(0.82, 1.0, pRaw)));

  // Triangular dithering prevents any 8-bit gradient banding
  float d1 = inkHash(gl_FragCoord.xy + fract(uTime * 17.3));
  float d2 = inkHash(gl_FragCoord.xy * 1.41 + 9.7);
  col += (d1 + d2 - 1.0) / 210.0;

  float alpha = clamp(max(wetAura * 0.36, inkBody), 0.0, 1.0);
  alpha = mix(alpha, 1.0, smoothstep(0.88, 0.99, pRaw));
  if (alpha < 0.003) discard;

  gl_FragColor = vec4(max(col, vec3(0.0)), alpha);
}`;

// Draw Wang Hao's Tiger-'王' emblem onto any 2D canvas context
function drawTigerCrest(ctx, cx, cy, size, inkColor, coreColor) {
  const s = size / 48;
  const poly = (pts, fill) => {
    ctx.fillStyle = fill;
    ctx.beginPath();
    pts.forEach(([x, y], i) => {
      const px = cx + (x - 32) * s;
      const py = cy + (y - 32) * s;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.closePath();
    ctx.fill();
  };
  poly([[11, 10], [22, 15.5], [20, 22], [12.5, 24.5], [15.5, 18]], inkColor);
  poly([[53, 10], [42, 15.5], [44, 22], [51.5, 24.5], [48.5, 18]], inkColor);
  poly([[11, 27.5], [18, 29.5], [16, 35.5], [21.5, 41.5], [28.5, 52], [28.5, 56], [16.5, 44.5], [12.5, 37], [15, 33.5]], inkColor);
  poly([[53, 27.5], [46, 29.5], [48, 35.5], [42.5, 41.5], [35.5, 52], [35.5, 56], [47.5, 44.5], [51.5, 37], [49, 33.5]], inkColor);
  // '王' character strokes
  ctx.fillStyle = inkColor;
  const rect = (x, y, w, h) => ctx.fillRect(cx + (x - 32) * s, cy + (y - 32) * s, w * s, h * s);
  rect(24.5, 14.5, 15, 3.2);
  rect(26.2, 21.2, 11.6, 3.0);
  rect(24.0, 27.8, 16.0, 3.2);
  rect(30.4, 14.5, 3.2, 16.5);
  // Ruby gaze & heart core
  poly([[19.5, 33.2], [29, 36.2], [26.8, 39.4], [20.8, 36.8]], coreColor);
  poly([[44.5, 33.2], [35, 36.2], [37.2, 39.4], [43.2, 36.8]], coreColor);
  poly([[32, 40.4], [37, 44.4], [32, 51.2], [27, 44.4]], coreColor);
}

// Deterministic seeded PRNG for tactile cotton-paper fibers
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// High-resolution procedural 300gsm cold-press cotton-rag fiber bump & roughness map
function createCottonPaperMaps() {
  const size = 512;
  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bctx = bumpCanvas.getContext('2d');
  const rng = mulberry32(19840124);

  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, size, size);

  // Soft toothy paper pulp undulation
  for (let i = 0; i < 6500; i += 1) {
    const x = rng() * size;
    const y = rng() * size;
    const r = 0.8 + rng() * 3.2;
    const v = Math.round(112 + (rng() - 0.5) * 44);
    bctx.fillStyle = `rgba(${v},${v},${v},0.22)`;
    bctx.beginPath();
    bctx.arc(x, y, r, 0, Math.PI * 2);
    bctx.fill();
  }
  // Fine organic cotton fibers crisscrossing in all directions
  bctx.lineWidth = 0.85;
  for (let i = 0; i < 1600; i += 1) {
    const x = rng() * size;
    const y = rng() * size;
    const len = 5 + rng() * 14;
    const ang = rng() * Math.PI * 2;
    const light = rng() > 0.45 ? 168 : 92;
    bctx.strokeStyle = `rgba(${light},${light},${light},0.16)`;
    bctx.beginPath();
    bctx.moveTo(x, y);
    bctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    bctx.stroke();
  }

  const bumpTex = new THREE.CanvasTexture(bumpCanvas);
  bumpTex.wrapS = THREE.RepeatWrapping;
  bumpTex.wrapT = THREE.RepeatWrapping;
  bumpTex.repeat.set(3.2, 2.1);

  return { bumpTex };
}

// Sculpted vermilion wax seal texture & embossed Tiger-'王' normal/bump texture
function createWaxSealMaps() {
  const size = 512;
  const col = document.createElement('canvas');
  col.width = size;
  col.height = size;
  const cctx = col.getContext('2d');

  const bump = document.createElement('canvas');
  bump.width = size;
  bump.height = size;
  const bctx = bump.getContext('2d');

  const cx = size * 0.5;
  const cy = size * 0.5;

  // Deep vermilion wax base with organic radial warmth
  const grad = cctx.createRadialGradient(cx * 0.86, cy * 0.82, 16, cx, cy, size * 0.5);
  grad.addColorStop(0, '#c64334');
  grad.addColorStop(0.58, '#9b291e');
  grad.addColorStop(0.84, '#7d1e15');
  grad.addColorStop(1, '#5d140e');
  cctx.fillStyle = grad;
  cctx.fillRect(0, 0, size, size);

  // Subtle recessed inner dish & raised molded rim in bump map
  bctx.fillStyle = '#555555';
  bctx.fillRect(0, 0, size, size);
  const rimGrad = bctx.createRadialGradient(cx, cy, size * 0.28, cx, cy, size * 0.48);
  rimGrad.addColorStop(0, '#444444');
  rimGrad.addColorStop(0.62, '#4a4a4a');
  rimGrad.addColorStop(0.78, '#ececec');
  rimGrad.addColorStop(0.92, '#d4d4d4');
  rimGrad.addColorStop(1, '#303030');
  bctx.fillStyle = rimGrad;
  bctx.beginPath();
  bctx.arc(cx, cy, size * 0.49, 0, Math.PI * 2);
  bctx.fill();

  // Inner embossed gold-vermilion perimeter ring
  cctx.strokeStyle = 'rgba(244, 198, 152, 0.34)';
  cctx.lineWidth = 4;
  cctx.beginPath();
  cctx.arc(cx, cy, size * 0.34, 0, Math.PI * 2);
  cctx.stroke();

  bctx.strokeStyle = '#d8d8d8';
  bctx.lineWidth = 5;
  bctx.beginPath();
  bctx.arc(cx, cy, size * 0.34, 0, Math.PI * 2);
  bctx.stroke();

  // Embossed Tiger-'王' crest right in the center of the wax stamp
  drawTigerCrest(cctx, cx, cy, size * 0.44, 'rgba(248, 224, 194, 0.88)', 'rgba(255, 206, 152, 0.96)');
  drawTigerCrest(bctx, cx, cy, size * 0.44, '#f4f4f4', '#ffffff');

  const colorTex = new THREE.CanvasTexture(col);
  colorTex.colorSpace = THREE.SRGBColorSpace;
  colorTex.anisotropy = 8;
  const bumpTex = new THREE.CanvasTexture(bump);
  bumpTex.anisotropy = 8;
  return { colorTex, bumpTex };
}

// Paint tack-sharp 4K letterpress envelope front addressing (bilingual, zero texture blur!)
function createEnvelopeFrontTexture(copy, lang, maxAniso = 16, textureScale = 1) {
  const baseW = 2048;
  const baseH = 1220;
  const scale = 1.25 * textureScale; // tier-scaled supersampling for crisp letterpress front addressing
  const w = baseW;
  const h = baseH;
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(baseW * scale);
  canvas.height = Math.round(baseH * scale);
  const ctx = canvas.getContext('2d');
  ctx.scale(scale, scale);
  const rng = mulberry32(4211);

  // Warm heavy archival cotton paper gradient
  const bg = ctx.createLinearGradient(0, 0, w * 0.28, h);
  bg.addColorStop(0, '#faf4e7');
  bg.addColorStop(0.55, '#f4ecdc');
  bg.addColorStop(1, '#eae0cc');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Subtle organic paper speckles & cotton flecks
  for (let i = 0; i < 3600; i += 1) {
    const x = rng() * w;
    const y = rng() * h;
    ctx.fillStyle = rng() > 0.5 ? 'rgba(120, 98, 72, 0.05)' : 'rgba(255, 253, 248, 0.09)';
    ctx.fillRect(x, y, 1.5 + rng() * 2.4, 1.5 + rng() * 2.4);
  }

  // Realistic folded paper diagonal pocket seams (classic archival envelope craft!)
  ctx.save();
  ctx.strokeStyle = 'rgba(104, 86, 66, 0.16)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(0, h);
  ctx.lineTo(w * 0.44, h * 0.46);
  ctx.moveTo(w, h);
  ctx.lineTo(w * 0.56, h * 0.46);
  ctx.stroke();

  // Subtle folded flap soft ambient occlusion shadow along the V-line
  const vShadow = ctx.createLinearGradient(0, 0, 0, h * 0.52);
  vShadow.addColorStop(0, 'rgba(58, 44, 30, 0.085)');
  vShadow.addColorStop(1, 'rgba(58, 44, 30, 0)');
  ctx.fillStyle = vShadow;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(w, 0);
  ctx.lineTo(w * 0.5, h * 0.49);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Fine blind-debossed letterpress border inset
  ctx.strokeStyle = 'rgba(38, 30, 22, 0.13)';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(42, 42, w - 84, h - 84);

  // Delicate archival corner crop marks (bottom left & bottom right)
  ctx.strokeStyle = 'rgba(168, 55, 42, 0.52)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(74, h - 108); ctx.lineTo(74, h - 74); ctx.lineTo(108, h - 74);
  ctx.moveTo(w - 108, h - 74); ctx.lineTo(w - 74, h - 74); ctx.lineTo(w - 74, h - 108);
  ctx.stroke();

  // Bottom-left crisp archival addressing block (unified letterpress serif!)
  const serif = lang === 'zh'
    ? '"STIX Two Text", "Songti SC", "STSong", "Noto Serif SC", serif'
    : '"STIX Two Text", Georgia, serif';

  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = 'rgba(24, 18, 13, 0.96)';
  ctx.font = lang === 'zh' ? `500 80px ${serif}` : `500 80px ${serif}`;
  ctx.fillText(copy.title, 114, h - 308);

  ctx.fillStyle = 'rgba(30, 23, 17, 0.84)';
  ctx.font = lang === 'zh' ? `500 40px ${serif}` : `400 39px ${serif}`;
  const note = copy.note || '';
  const maxW = w - 236;
  let line1 = note;
  let line2 = '';
  if (ctx.measureText(note).width > maxW) {
    const splitAt = lang === 'zh'
      ? Math.floor(note.length * 0.56)
      : note.lastIndexOf(' ', Math.floor(note.length * 0.58));
    if (splitAt > 8) {
      line1 = note.slice(0, splitAt).trim();
      line2 = note.slice(splitAt).trim();
    }
  }
  ctx.fillText(line1, 114, h - 224);
  if (line2) ctx.fillText(line2, 114, h - 170);

  // Crisp horizontal ink baseline rule + destination domain
  ctx.strokeStyle = 'rgba(34, 27, 21, 0.30)';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(114, h - 108);
  ctx.lineTo(w - 114, h - 108);
  ctx.stroke();

  ctx.fillStyle = 'rgba(32, 24, 18, 0.78)';
  ctx.font = lang === 'zh' ? `500 35px ${serif}` : `500 30px ${serif}`;
  ctx.fillText(lang === 'zh' ? copy.field : copy.field.toUpperCase(), 114, h - 128);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#922419';
  ctx.font = `italic 500 40px "STIX Two Text", Georgia, serif`;
  ctx.fillText('me.redheartsecretman.top', w - 114, h - 128);
  ctx.textAlign = 'left';

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  return tex;
}

// Paint crisp high-DPI 3K letterpress inner face of the tri-folded archival letter (3 sections UV-mapped cleanly!)
function createLetterTextures(copy, aboutCopy, lang, maxAniso = 16, textureScale = 1) {
  const w = 1600;
  const h = 1080;
  const scale = 1.5 * textureScale; // tier-scaled letterpress sheet resolution
  const serif = lang === 'zh'
    ? '"STIX Two Text", "Songti SC", "STSong", "Noto Serif SC", serif'
    : '"STIX Two Text", Georgia, serif';

  // Build 3 crisp leaf textures (top, mid, bot) from one unified full-sheet artwork!
  const full = document.createElement('canvas');
  full.width = Math.round(w * scale);
  full.height = Math.round(h * scale);
  const ctx = full.getContext('2d');
  ctx.scale(scale, scale);
  const rng = mulberry32(9901);

  // Seamless ivory cotton rag sheet
  ctx.fillStyle = '#fcf8ef';
  ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 3200; i += 1) {
    ctx.fillStyle = rng() > 0.5 ? 'rgba(130, 108, 82, 0.032)' : 'rgba(255, 255, 255, 0.06)';
    ctx.fillRect(rng() * w, rng() * h, 2, 2);
  }

  // Continuous double letterpress archival border frame
  ctx.strokeStyle = 'rgba(34, 27, 21, 0.14)';
  ctx.lineWidth = 3;
  ctx.strokeRect(36, 36, w - 72, h - 72);
  ctx.strokeStyle = 'rgba(34, 27, 21, 0.08)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(52, 52, w - 104, h - 104);

  // Subtle pressed fold lines at 1/3 and 2/3 height
  for (const fy of [h / 3, (h * 2) / 3]) {
    const fg = ctx.createLinearGradient(0, fy - 12, 0, fy + 12);
    fg.addColorStop(0, 'rgba(34,27,21,0)');
    fg.addColorStop(0.48, 'rgba(34,27,21,0.045)');
    fg.addColorStop(0.54, 'rgba(255,255,255,0.65)');
    fg.addColorStop(1, 'rgba(34,27,21,0)');
    ctx.fillStyle = fg;
    ctx.fillRect(36, fy - 12, w - 72, 24);
  }

  // --- Top Leaf (0 .. h/3) ---
  drawTigerCrest(ctx, 134, 168, 60, '#221b15', '#b83226');
  ctx.fillStyle = '#221b15';
  ctx.font = `italic 600 38px "STIX Two Text", Georgia, serif`;
  ctx.textBaseline = 'middle';
  ctx.fillText('WANG HAO', 184, 168);

  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(34, 27, 21, 0.54)';
  ctx.font = lang === 'zh' ? `500 24px ${serif}` : `500 22px ${serif}`;
  ctx.fillText(copy.letterKicker, w - 104, 168);
  ctx.textAlign = 'left';

  // Double crimson/ink letterhead rule
  ctx.strokeStyle = 'rgba(34, 27, 21, 0.22)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(104, 242); ctx.lineTo(w - 104, 242);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(168, 55, 42, 0.34)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(104, 252); ctx.lineTo(w - 104, 252);
  ctx.stroke();

  // --- Middle Leaf (h/3 .. 2h/3) ---
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#221b15';
  ctx.font = `500 68px ${serif}`;
  ctx.fillText(copy.letterTitle, 104, 496);

  ctx.fillStyle = 'rgba(34, 27, 21, 0.76)';
  ctx.font = `400 33px ${serif}`;
  const body = copy.letterBody || '';
  const maxBodyW = w - 216;
  const words = lang === 'zh' ? [...body] : body.split(' ');
  const sep = lang === 'zh' ? '' : ' ';
  const lines = [];
  let cur = '';
  for (const token of words) {
    const test = cur ? `${cur}${sep}${token}` : token;
    if (ctx.measureText(test).width > maxBodyW && cur) {
      lines.push(cur);
      cur = token;
    } else {
      cur = test;
    }
  }
  if (cur) lines.push(cur);
  lines.slice(0, 3).forEach((ln, idx) => {
    ctx.fillText(ln, 104, 578 + idx * 54);
  });

  // --- Bottom Leaf (2h/3 .. h) ---
  const pillars = [aboutCopy.ch1, aboutCopy.ch2, aboutCopy.ch3].filter(Boolean).join('   ·   ');
  ctx.fillStyle = 'rgba(34, 27, 21, 0.6)';
  ctx.font = `500 25px ${serif}`;
  ctx.fillText(pillars, 104, 818);

  ctx.strokeStyle = 'rgba(34, 27, 21, 0.14)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(104, 858); ctx.lineTo(w - 104, 858);
  ctx.stroke();

  ctx.fillStyle = '#a8372a';
  ctx.font = `italic 500 34px "STIX Two Text", Georgia, serif`;
  ctx.fillText('me.redheartsecretman.top', 104, 944);

  // Stamped crimson Tiger-'王' chop seal in bottom-right
  const chopX = w - 166;
  const chopY = 900;
  ctx.strokeStyle = 'rgba(168, 55, 42, 0.78)';
  ctx.lineWidth = 3;
  ctx.strokeRect(chopX, chopY, 64, 64);
  drawTigerCrest(ctx, chopX + 32, chopY + 32, 42, '#a8372a', '#a8372a');

  // Slice into 3 individual high-DPI leaf textures (top, mid, bot)
  const sliceTex = (sy) => {
    const sh = Math.round((h * scale) / 3);
    const sw = full.width;
    const c = document.createElement('canvas');
    c.width = sw;
    c.height = sh;
    c.getContext('2d').drawImage(full, 0, Math.round(sy * scale), sw, sh, 0, 0, sw, sh);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = maxAniso;
    return t;
  };

  // Blind-embossed folded outer cover texture (visible as folded letter slides out of envelope!)
  const back = document.createElement('canvas');
  back.width = w;
  back.height = h / 3;
  const bk = back.getContext('2d');
  bk.fillStyle = '#f5eedf';
  bk.fillRect(0, 0, w, h / 3);
  bk.strokeStyle = 'rgba(34, 27, 21, 0.1)';
  bk.lineWidth = 2;
  bk.strokeRect(32, 24, w - 64, h / 3 - 48);
  drawTigerCrest(bk, w * 0.5, h / 6, 86, 'rgba(168, 55, 42, 0.24)', 'rgba(168, 55, 42, 0.34)');
  const backTex = new THREE.CanvasTexture(back);
  backTex.colorSpace = THREE.SRGBColorSpace;
  backTex.anisotropy = maxAniso;

  return {
    top: sliceTex(0),
    mid: sliceTex(h / 3),
    bot: sliceTex((h * 2) / 3),
    back: backTex,
  };
}

// Create classic pointed triangular envelope flap geometry with softly rounded tip
function createTriangularFlapGeometry(width, flapDrop) {
  const hw = width * 0.5;
  const r = 0.16;
  const shape = new THREE.Shape();
  // Hinged along y = 0 (top edge), extending downward to -flapDrop!
  shape.moveTo(-hw, 0);
  shape.lineTo(hw, 0);
  shape.lineTo(r * 1.15, -flapDrop + r * 0.55);
  shape.quadraticCurveTo(0, -flapDrop - r * 0.22, -r * 1.15, -flapDrop + r * 0.55);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.012,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.008,
    bevelSegments: 3,
    curveSegments: 16,
  });
  // Normalize UVs so paper grain maps cleanly
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i += 1) {
    uv.setXY(i, (pos.getX(i) + hw) / width, (pos.getY(i) + flapDrop) / flapDrop);
  }
  geo.computeVertexNormals();
  return geo;
}

// Organic uneven sculpted wax-seal disc geometry
function createWaxSealGeometry(radius) {
  const shape = new THREE.Shape();
  const segs = 48;
  for (let i = 0; i <= segs; i += 1) {
    const a = (i / segs) * Math.PI * 2;
    const wobble =
      1 +
      Math.sin(a * 3 + 0.5) * 0.045 +
      Math.cos(a * 5 - 1.1) * 0.028 +
      Math.sin(a * 7 + 2.0) * 0.014;
    const x = Math.cos(a) * radius * wobble;
    const y = Math.sin(a) * radius * wobble;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.036,
    bevelEnabled: true,
    bevelThickness: 0.024,
    bevelSize: 0.028,
    bevelSegments: 5,
    curveSegments: 24,
  });
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  const span = radius * 2.18;
  for (let i = 0; i < pos.count; i += 1) {
    uv.setXY(i, pos.getX(i) / span + 0.5, pos.getY(i) / span + 0.5);
  }
  geo.computeVertexNormals();
  return geo;
}

export function initPaperEnvelope({ hostLink, canvas, theater, getCopy, reduceMotion = false }) {
  if (!hostLink || !canvas) return null;

  let renderer = null;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
  } catch {
    return null;
  }
  const quality = detectRenderQuality({
    maxTextureSize: renderer.capabilities?.maxTextureSize || 4096,
    gpuRenderer: gpuRendererFromGL(renderer.getContext()),
  });
  if (canvas?.dataset) canvas.dataset.quality = quality.tier;
  renderer.setPixelRatio(Math.min(quality.envelopePixelRatio, window.devicePixelRatio || 1));
  const maxAniso = Math.min(quality.anisotropy, renderer.capabilities?.getMaxAnisotropy?.() || quality.anisotropy);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.06;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1.6, 0.1, 40);
  camera.position.set(0, 0.08, 6.4);
  camera.lookAt(0, 0, 0);

  // Warm museum gallery studio lighting (makes cotton paper grain & glossy vermilion wax pop!)
  const hemi = new THREE.HemisphereLight(0xfffaf0, 0xcabaa2, 1.45);
  scene.add(hemi);

  const keyLight = new THREE.DirectionalLight(0xfff5e4, 1.65);
  keyLight.position.set(-1.9, 3.2, 5.6);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(quality.envelopeShadowMap, quality.envelopeShadowMap);
  keyLight.shadow.radius = 8.5;
  keyLight.shadow.bias = -0.0005;
  keyLight.shadow.camera.near = 1;
  keyLight.shadow.camera.far = 14;
  keyLight.shadow.camera.left = -3.8;
  keyLight.shadow.camera.right = 3.8;
  keyLight.shadow.camera.top = 3.0;
  keyLight.shadow.camera.bottom = -3.0;
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight(0xffe6cc, 0.65);
  rimLight.position.set(3.2, -1.6, 3.4);
  scene.add(rimLight);

  // Subtle warm cotton-paper desk bounce light illuminating the underside & lower bevel as the envelope lifts
  const bounceLight = new THREE.DirectionalLight(0xf6ead6, 0.24);
  bounceLight.position.set(0.2, -3.4, 2.2);
  scene.add(bounceLight);

  // Physically coupled dual-layer cotton-paper desk shadow (safe behind max tilted envelope depth, ZERO clipping or boxy borders!):
  // Layer 1: Wide ultra-soft ambient penumbra (generous 28% margins so blur(56px) reaches 0% alpha long before texture edge!)
  const aoCanvas = document.createElement('canvas');
  aoCanvas.width = 1024;
  aoCanvas.height = 680;
  const aoCtx = aoCanvas.getContext('2d');
  aoCtx.clearRect(0, 0, 1024, 680);
  aoCtx.save();
  aoCtx.filter = 'blur(56px)';
  aoCtx.fillStyle = 'rgba(54, 40, 24, 0.24)';
  aoCtx.fillRect(246, 178, 532, 324);
  aoCtx.filter = 'blur(26px)';
  aoCtx.fillStyle = 'rgba(42, 31, 18, 0.16)';
  aoCtx.fillRect(262, 192, 500, 296);
  aoCtx.restore();
  const aoTex = new THREE.CanvasTexture(aoCanvas);
  const aoShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(7.6, 5.05),
    new THREE.MeshBasicMaterial({ map: aoTex, transparent: true, opacity: 0.76, depthWrite: false }),
  );
  aoShadow.position.set(0.05, -0.09, -0.88);
  aoShadow.renderOrder = -2;
  scene.add(aoShadow);

  // Layer 2: Tight crisp-soft paper-on-paper contact occlusion directly hugging the envelope when resting flat,
  // softening & releasing smoothly as the envelope lifts off the desk on hover!
  const ctCanvas = document.createElement('canvas');
  ctCanvas.width = 896;
  ctCanvas.height = 588;
  const ctCtx = ctCanvas.getContext('2d');
  ctCtx.clearRect(0, 0, 896, 588);
  ctCtx.save();
  ctCtx.filter = 'blur(18px)';
  ctCtx.fillStyle = 'rgba(38, 28, 16, 0.28)';
  ctCtx.fillRect(214, 152, 468, 284);
  ctCtx.restore();
  const ctTex = new THREE.CanvasTexture(ctCanvas);
  const contactShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(6.65, 4.36),
    new THREE.MeshBasicMaterial({ map: ctTex, transparent: true, opacity: 0.78, depthWrite: false }),
  );
  contactShadow.position.set(0.03, -0.05, -0.86);
  contactShadow.renderOrder = -1;
  scene.add(contactShadow);

  const { bumpTex: paperBump } = createCottonPaperMaps();
  const { colorTex: waxColorTex, bumpTex: waxBumpTex } = createWaxSealMaps();

  const initial = getCopy();
  let frontTex = createEnvelopeFrontTexture(initial.coupon, initial.language, maxAniso, quality.envelopeTextureScale);
  let letterTex = null; // Built lazily on envelope hover/click so scroll & startup never upload 46MB of hidden 3K textures!

  // Master interactive envelope rig
  const stageRoot = new THREE.Group();
  scene.add(stageRoot);

  const envelopeGroup = new THREE.Group();
  stageRoot.add(envelopeGroup);

  const ENV_W = 4.28;
  const ENV_H = 2.54;
  const FLAP_DROP = 1.1;

  // 1. Envelope back wall + shadowed dark kraft-lining interior
  const backMat = new THREE.MeshStandardMaterial({
    color: 0xe6dbc6,
    roughness: 0.92,
    metalness: 0.0,
    bumpMap: paperBump,
    bumpScale: 0.018,
  });
  const liningMat = new THREE.MeshStandardMaterial({
    color: 0x3b2f26,
    roughness: 0.95,
    metalness: 0.0,
    bumpMap: paperBump,
    bumpScale: 0.012,
  });
  const backMesh = new THREE.Mesh(new THREE.BoxGeometry(ENV_W, ENV_H, 0.036), [
    backMat, backMat, backMat, backMat, liningMat, backMat,
  ]);
  backMesh.position.z = -0.075;
  backMesh.castShadow = true;
  backMesh.receiveShadow = true;
  envelopeGroup.add(backMesh);

  // 2. Envelope front face with tack-sharp 4K letterpress addressing + subtle cotton paper grain
  const frontFaceMat = new THREE.MeshStandardMaterial({
    map: frontTex,
    roughness: 0.9,
    metalness: 0.0,
    bumpMap: paperBump,
    bumpScale: 0.008,
  });
  const edgePaperMat = new THREE.MeshStandardMaterial({
    color: 0xe9dfc9,
    roughness: 0.94,
    metalness: 0.0,
  });
  const frontMesh = new THREE.Mesh(new THREE.BoxGeometry(ENV_W, ENV_H, 0.038), [
    edgePaperMat, edgePaperMat, edgePaperMat, edgePaperMat, frontFaceMat, liningMat,
  ]);
  frontMesh.position.z = 0.055;
  frontMesh.castShadow = true;
  frontMesh.receiveShadow = true;
  envelopeGroup.add(frontMesh);

  // Side & bottom gusset walls sealing the 3D envelope pocket cleanly
  const gussetL = new THREE.Mesh(new THREE.BoxGeometry(0.038, ENV_H, 0.145), edgePaperMat);
  gussetL.position.set(-ENV_W * 0.5 + 0.019, 0, -0.01);
  gussetL.castShadow = true;
  const gussetR = gussetL.clone();
  gussetR.position.x = ENV_W * 0.5 - 0.019;
  const gussetB = new THREE.Mesh(new THREE.BoxGeometry(ENV_W, 0.038, 0.145), edgePaperMat);
  gussetB.position.set(0, -ENV_H * 0.5 + 0.019, -0.01);
  gussetB.castShadow = true;
  envelopeGroup.add(gussetL, gussetR, gussetB);

  // 3. Real 3D Pointed Triangular Top Flap hinged cleanly along the top edge (y = +ENV_H/2)
  const flapPivot = new THREE.Group();
  flapPivot.position.set(0, ENV_H * 0.5, 0.076);
  envelopeGroup.add(flapPivot);

  const flapMat = new THREE.MeshStandardMaterial({
    color: 0xf4ecdc,
    roughness: 0.89,
    metalness: 0.0,
    bumpMap: paperBump,
    bumpScale: 0.024,
  });
  const flapMesh = new THREE.Mesh(createTriangularFlapGeometry(ENV_W - 0.02, FLAP_DROP), flapMat);
  flapMesh.castShadow = true;
  flapMesh.receiveShadow = true;
  flapPivot.add(flapMesh);

  // 4. Real 3D Sculpted Glossy Vermilion Wax Seal mounted right on the tip of the triangular V-flap!
  const waxMat = new THREE.MeshPhysicalMaterial({
    map: waxColorTex,
    bumpMap: waxBumpTex,
    bumpScale: 0.052,
    roughness: 0.3,
    metalness: 0.04,
    clearcoat: 0.72,
    clearcoatRoughness: 0.24,
  });
  const waxSeal = new THREE.Mesh(createWaxSealGeometry(0.34), waxMat);
  waxSeal.position.set(0, -FLAP_DROP + 0.08, 0.024);
  waxSeal.castShadow = true;
  waxSeal.receiveShadow = true;
  flapPivot.add(waxSeal);

  // 5. Real 3D Tri-Folded Archival Letter nested PHYSICALLY INSIDE the envelope pocket (strictly within z: -0.05..+0.03)!
  const letterGroup = new THREE.Group();
  letterGroup.position.set(0, -0.06, -0.022);
  stageRoot.add(letterGroup);

  const LEAF_W = ENV_W * 0.91;
  const LEAF_H = 0.86; // 3 leaves unfolded = 2.58 total height!

  const makeLeafMaterials = (innerTex, outerTex) => {
    const edge = new THREE.MeshStandardMaterial({ color: 0xf6efe0, roughness: 0.92 });
    const inner = new THREE.MeshStandardMaterial({
      map: innerTex,
      roughness: 0.88,
      metalness: 0.0,
      bumpMap: paperBump,
      bumpScale: 0.014,
      transparent: true,
      opacity: 1,
    });
    const outer = new THREE.MeshStandardMaterial({
      map: outerTex,
      color: 0xf7f1e3,
      roughness: 0.91,
      metalness: 0.0,
      bumpMap: paperBump,
      bumpScale: 0.018,
    });
    return { mats: [edge, edge, edge, edge, inner, outer], inner, outer };
  };

  const blankBackMat = new THREE.MeshStandardMaterial({
    color: 0xf4ecdc,
    roughness: 0.91,
    bumpMap: paperBump,
    bumpScale: 0.018,
  });

  const midMats = makeLeafMaterials(null, null);
  const midMesh = new THREE.Mesh(new THREE.BoxGeometry(LEAF_W, LEAF_H, 0.008), midMats.mats);
  midMesh.castShadow = true;
  midMesh.receiveShadow = true;
  letterGroup.add(midMesh);

  // Top hinged leaf (pivots along top edge of midMesh: y = +LEAF_H/2)
  const topLeafPivot = new THREE.Group();
  topLeafPivot.position.set(0, LEAF_H * 0.5, 0.01);
  letterGroup.add(topLeafPivot);

  const topMats = makeLeafMaterials(null, null);
  const topMesh = new THREE.Mesh(new THREE.BoxGeometry(LEAF_W, LEAF_H, 0.007), [
    topMats.mats[0], topMats.mats[1], topMats.mats[2], topMats.mats[3], topMats.inner, blankBackMat,
  ]);
  topMesh.position.y = LEAF_H * 0.5;
  topMesh.castShadow = true;
  topMesh.receiveShadow = true;
  topLeafPivot.add(topMesh);

  // Bottom hinged leaf (pivots along bottom edge of midMesh: y = -LEAF_H/2)
  const botLeafPivot = new THREE.Group();
  botLeafPivot.position.set(0, -LEAF_H * 0.5, 0.02);
  letterGroup.add(botLeafPivot);

  const botMats = makeLeafMaterials(null, null);
  const botMesh = new THREE.Mesh(new THREE.BoxGeometry(LEAF_W, LEAF_H, 0.007), botMats.mats);
  botMesh.position.y = -LEAF_H * 0.5;
  botMesh.castShadow = true;
  botMesh.receiveShadow = true;
  botLeafPivot.add(botMesh);

  const ensureLetterTextures = () => {
    if (letterTex) return;
    const cur = getCopy();
    letterTex = createLetterTextures(cur.coupon, cur.about, cur.language, maxAniso, quality.envelopeTextureScale);
    topMats.inner.map = letterTex.top; topMats.inner.needsUpdate = true;
    midMats.inner.map = letterTex.mid; midMats.inner.needsUpdate = true;
    botMats.inner.map = letterTex.bot; botMats.inner.needsUpdate = true;
    midMats.outer.map = letterTex.back; midMats.outer.needsUpdate = true;
    botMats.outer.map = letterTex.back; botMats.outer.needsUpdate = true;
  };

  // Folded cleanly flat inside the envelope pocket initially — hidden until V-flap opens for zero Z-fighting!
  topLeafPivot.rotation.x = Math.PI * 0.994;
  botLeafPivot.rotation.x = -Math.PI * 0.994;
  letterGroup.visible = false;

  // Fullscreen organic GLSL sumi/indigo capillary ink-bleed quad rendered right over the unfolding cotton letter!
  const inkMat = new THREE.ShaderMaterial({
    vertexShader: INK_BLEED_VERTEX,
    fragmentShader: INK_BLEED_FRAGMENT,
    uniforms: {
      uProgress: { value: 0 },
      uTime: { value: 0 },
      uAspect: { value: 1.6 },
    },
    transparent: true,
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
  });
  const inkQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), inkMat);
  inkQuad.frustumCulled = false;
  inkQuad.renderOrder = 40;
  inkQuad.visible = false;
  scene.add(inkQuad);

  // Theater DOM nodes (soft darkroom backdrop + R=34 arrival ring handoff matching me.redheartsecretman.top)
  const diffBloom = theater?.querySelector?.('[data-diffusion-bloom]');
  const diffHorizon = theater?.querySelector?.('[data-diffusion-horizon]');
  const thArrival = theater?.querySelector?.('[data-theater-arrival]');
  const arrivalArc = theater?.querySelector?.('[data-arrival-arc]');
  const thBackdrop = theater?.querySelector?.('.theater-backdrop');

  let visible = false;
  let rafId = 0;
  let opening = false;
  let openStartMs = 0;
  let openDest = 'https://me.redheartsecretman.top/';
  let startOffsetX = 0;
  let startOffsetY = 0;
  let startScale = 1;

  const hover = { rx: 0, ry: 0, trx: 0, try: 0, lift: 0, tLift: 0, lx: -2.4, ly: 3.8, tlx: -2.4, tly: 3.8 };

  const sizeToHost = () => {
    if (opening) return;
    const rect = canvas.getBoundingClientRect();
    const fallbackRect = hostLink.getBoundingClientRect();
    const w = Math.max(280, Math.round(rect.width || fallbackRect.width));
    const h = Math.max(220, Math.round(rect.height || fallbackRect.height));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // Generous tilted-3D framing headroom so hovering, corner tilting & soft desk penumbra NEVER clip canvas bounds!
    const fovRad = THREE.MathUtils.degToRad(camera.fov);
    const distByH = 6.55;
    const distByW = (ENV_W * 0.70) / (Math.tan(fovRad * 0.5) * camera.aspect);
    camera.position.set(0, 0.04, Math.max(distByH, distByW));
    camera.lookAt(0, 0, 0);
    camera.updateProjectionMatrix();
    if (reduceMotion) renderer.render(scene, camera);
  };

  const promoteToFullscreen = () => {
    const rect = canvas.getBoundingClientRect();
    const vw = window.innerWidth || 1440;
    const vh = window.innerHeight || 900;

    // Preserve exact apparent size & position on screen on frame 0 of fullscreen promotion!
    const dist = 7.6;
    const fovRad = THREE.MathUtils.degToRad(camera.fov);
    const fullWorldH = 2 * Math.tan(fovRad * 0.5) * dist;
    const fullWorldW = fullWorldH * (vw / vh);

    const envCx = rect.left + rect.width * 0.5;
    const envCy = rect.top + rect.height * 0.5;
    startOffsetX = ((envCx - vw * 0.5) / vw) * fullWorldW;
    startOffsetY = -((envCy - vh * 0.5) / vh) * fullWorldH;
    // Match exact visual scale between resting host camera & fullscreen camera
    const hostWorldH = 2 * Math.tan(fovRad * 0.5) * camera.position.z;
    startScale = (rect.height / vh) * (fullWorldH / hostWorldH);

    // Reparent out of transformed .paper ancestor so fixed fullscreen stage anchors cleanly to viewport
    if (canvas.parentNode !== document.body) document.body.appendChild(canvas);
    canvas.classList.add('is-fullscreen-stage');
    renderer.setSize(vw, vh, false);
    camera.aspect = vw / vh;
    camera.position.set(0, 0.04, dist);
    camera.lookAt(0, 0, 0);
    camera.updateProjectionMatrix();
    inkMat.uniforms.uAspect.value = vw / vh;

    stageRoot.position.set(startOffsetX, startOffsetY, 0);
    stageRoot.scale.setScalar(startScale);
  };

  const resetAll = () => {
    opening = false;
    canvas.classList.remove('is-fullscreen-stage');
    if (canvas.parentNode !== hostLink) hostLink.appendChild(canvas);
    hostLink.classList.remove('is-opening');
    theater?.classList.remove('is-active');

    stageRoot.position.set(0, 0, 0);
    stageRoot.scale.setScalar(1);
    envelopeGroup.position.set(0, 0, 0);
    envelopeGroup.rotation.set(0, 0, 0);
    envelopeGroup.visible = true;
    flapPivot.rotation.set(0, 0, 0);
    waxSeal.position.set(0, -FLAP_DROP + 0.08, 0.024);
    waxSeal.rotation.set(0, 0, 0);
    waxSeal.scale.setScalar(1);
    waxSeal.visible = true;

    letterGroup.position.set(0, -0.06, -0.022);
    letterGroup.rotation.set(0, 0, 0);
    letterGroup.scale.setScalar(1);
    letterGroup.visible = false;
    topLeafPivot.rotation.x = Math.PI * 0.994;
    botLeafPivot.rotation.x = -Math.PI * 0.994;
    aoShadow.material.opacity = 0.76;
    aoShadow.visible = true;
    contactShadow.material.opacity = 0.78;
    contactShadow.visible = true;
    inkQuad.visible = false;
    inkMat.uniforms.uProgress.value = 0;

    if (thBackdrop) {
      thBackdrop.style.opacity = '';
      thBackdrop.style.backdropFilter = '';
      thBackdrop.style.webkitBackdropFilter = '';
    }
    if (diffBloom) { diffBloom.style.opacity = ''; diffBloom.style.background = ''; }
    if (diffHorizon) diffHorizon.style.opacity = '';
    if (thArrival) { thArrival.style.opacity = ''; thArrival.style.transform = ''; }
    if (arrivalArc) arrivalArc.style.strokeDashoffset = '213.63';

    sizeToHost();
  };

  const renderOpenSequence = (now) => {
    const s = (now - openStartMs) * 0.001;
    const TOTAL = 3.24;

    // Smoothly bring the 3D rig from its exact scroll rect to center screen with fast-slow poise!
    const centerIn = easeInOutBreath(s, 0.0, 0.68);
    const targetRigScale = 0.88;
    const rigScale = startScale + (targetRigScale - startScale) * centerIn;
    stageRoot.position.set(startOffsetX * (1 - centerIn), startOffsetY * (1 - centerIn), 0);
    stageRoot.scale.setScalar(rigScale);

    // Soft darkroom dim & optical blur behind the rising 3D letter
    const bgIn = easeInOutBreath(s, 0.12, 0.82);
    if (thBackdrop) {
      thBackdrop.style.opacity = (bgIn * 0.95).toFixed(3);
      const blurPx = (bgIn * 7).toFixed(2);
      thBackdrop.style.backdropFilter = `blur(${blurPx}px)`;
      thBackdrop.style.webkitBackdropFilter = `blur(${blurPx}px)`;
    }

    // Beat 1 — Crisp tactile wax-seal release & decisive V-flap swing (fast launch -> weightless settle)
    const sealPop = easeOutExpoSoft(s, 0.0, 0.30);
    const flapOpen = easeOutExpoSoft(s, 0.05, 0.54);
    waxSeal.position.set(0, -FLAP_DROP + 0.08, 0.024 + sealPop * 0.26);
    waxSeal.scale.setScalar(Math.max(0.001, 1 - smoothC2(s, 0.12, 0.34)));
    waxSeal.visible = s < 0.36;
    flapPivot.rotation.x = -flapOpen * (Math.PI * 0.96);

    // Beat 2 — Buoyant physical extraction of the tri-folded cotton letter out of the envelope pocket!
    letterGroup.visible = s > 0.14;
    const pullOut = easeOutExpoSoft(s, 0.20, 0.80);
    const bringFwd = easeInOutBreath(s, 0.54, 1.14);
    const envDrop = easeInOutBreath(s, 0.44, 1.04);

    // Subtle organic hover breath during the poised mid-air reading pause (1.15s -> 1.65s)
    const poiseHover = Math.sin(Math.max(0, s - 0.8) * 2.1) * 0.018 * smoothC2(s, 0.95, 1.32);
    const letterY = -0.14 + pullOut * 1.62 - bringFwd * 1.48 + poiseHover;
    const letterZ = -0.022 + easeInOutBreath(s, 0.56, 1.14) * 1.14;
    letterGroup.position.set(0, letterY, letterZ);
    letterGroup.rotation.x = (1 - bringFwd) * 0.1;

    // Emptied 3D envelope tilts & drifts downward smoothly out of frame
    envelopeGroup.position.set(0, -envDrop * 3.85, -envDrop * 1.25);
    envelopeGroup.rotation.x = envDrop * 0.46;
    envelopeGroup.visible = envDrop < 0.98;
    aoShadow.material.opacity = Math.max(0, 0.76 * (1 - envDrop * 1.6));
    aoShadow.visible = envDrop < 0.72;
    contactShadow.material.opacity = Math.max(0, 0.78 * (1 - envDrop * 2.0));
    contactShadow.visible = envDrop < 0.56;

    // Beat 3 — Expressive staggered mid-air tri-fold unfolding -> brief poised breathing pause! (0.58 -> 1.38s)
    const unfoldTop = easeOutExpoSoft(s, 0.58, 1.24);
    const unfoldBot = easeOutExpoSoft(s, 0.70, 1.38);
    topLeafPivot.rotation.x = Math.PI * 0.994 * (1 - unfoldTop);
    botLeafPivot.rotation.x = -Math.PI * 0.994 * (1 - unfoldBot);

    keyLight.position.set(-1.9 + unfoldTop * 2.8, 3.2 - unfoldBot * 0.9, 5.6);

    // Beat 4 — Unhurried optical push-in toward the open archival letter while sumi ink breathes outward
    const dive = easeInOutBreath(s, 1.32, 2.86);
    camera.position.z = 7.6 - dive * 2.90;

    // Beat 5 — Warm Obsidian Sumi Capillary Ink-Bleed:
    // Crisp droplet impact (1.44s) -> brief cotton-fiber soak inhale -> sweeping surge -> velvety #070609 settle!
    const inkProg = easeCapillaryBreath(s, 1.44, 2.98);
    inkQuad.visible = inkProg > 0.001;
    inkMat.uniforms.uProgress.value = inkProg;
    inkMat.uniforms.uTime.value = s;
    if (diffBloom) diffBloom.style.opacity = '0';
    if (diffHorizon) diffHorizon.style.opacity = '0';

    // Beat 6 — Quiet emergence of local me.redheartsecretman.top's R=34 #f0a888 ring + TigerCrest + Wang Hao!
    const arr = easeOutExpoSoft(s, 2.34, 3.04);
    if (thArrival) {
      thArrival.style.opacity = arr.toFixed(3);
      thArrival.style.transform = `scale(${(0.95 + 0.05 * arr).toFixed(4)})`;
    }
    if (arrivalArc) {
      const arcProg = easeInOutBreath(s, 2.36, 3.18);
      arrivalArc.style.strokeDashoffset = (213.63 - arcProg * 176).toFixed(2);
    }

    renderer.render(scene, camera);

    if (s >= TOTAL) {
      opening = false;
      window.location.href = openDest;
    }
  };

  const tick = (now) => {
    if (!visible && !opening) {
      rafId = 0;
      return;
    }
    if (opening) {
      renderOpenSequence(now);
    } else {
      const t = now * 0.001;
      hover.rx += (hover.trx - hover.rx) * 0.095;
      hover.ry += (hover.try - hover.ry) * 0.095;
      hover.lift += (hover.tLift - hover.lift) * 0.095;
      hover.lx += (hover.tlx - hover.lx) * 0.09;
      hover.ly += (hover.tly - hover.ly) * 0.09;

      // Calm organic paper breath + interactive 3D hover lift off the cotton-paper desk!
      const idleTiltX = Math.sin(t * 0.8) * 0.012;
      const idleTiltY = Math.cos(t * 0.6) * 0.016;
      envelopeGroup.rotation.x = hover.rx + idleTiltX;
      envelopeGroup.rotation.y = hover.ry + idleTiltY;
      envelopeGroup.position.y = hover.lift * 0.065 + Math.sin(t * 1.1) * 0.010;
      envelopeGroup.position.z = hover.lift * 0.28;

      // Sync nested folded letter with envelope while closed
      letterGroup.rotation.copy(envelopeGroup.rotation);
      letterGroup.position.set(0, envelopeGroup.position.y - 0.06, envelopeGroup.position.z - 0.022);

      // Subtle tactile invitation: triangular V-flap breathes slightly ajar on hover!
      flapPivot.rotation.x = -hover.lift * 0.10;

      // Physically coupled dual-layer desk shadow:
      // - Outer penumbra widens softly, dims gently & shifts subtly opposite to tilt as the envelope rises off the cotton sheet
      // - Inner tight contact shadow hugs the flat envelope at rest and recedes naturally as it lifts into the air!
      const lift = hover.lift;
      aoShadow.position.set(0.05 - hover.ry * 0.44, -0.09 - hover.rx * 0.34 - lift * 0.11, -0.88);
      aoShadow.scale.set(1 + lift * 0.11 + Math.abs(hover.ry) * 0.06, 1 + lift * 0.11 + Math.abs(hover.rx) * 0.06, 1);
      aoShadow.material.opacity = 0.76 - lift * 0.18;

      contactShadow.position.set(0.03 - hover.ry * 0.22, -0.05 - hover.rx * 0.18 - lift * 0.05, -0.86);
      contactShadow.scale.set(1 + lift * 0.06, 1 + lift * 0.06, 1);
      contactShadow.material.opacity = 0.78 * (1 - lift * 0.62);

      // Warm cotton-paper desk bounce subtly kisses the lifted envelope's lower bevel
      bounceLight.intensity = 0.24 + lift * 0.18;

      // Studio light glides softly across cotton fibers & glossy vermilion wax seal
      keyLight.position.set(hover.lx, hover.ly, 5.6);

      renderer.render(scene, camera);
    }
    rafId = requestAnimationFrame(tick);
  };

  const startLoop = () => {
    if (reduceMotion) {
      renderer.render(scene, camera);
      return;
    }
    if (!rafId && (visible || opening)) rafId = requestAnimationFrame(tick);
  };

  const onPointerMove = (event) => {
    if (opening || reduceMotion) return;
    if (!letterTex) ensureLetterTextures();
    const r = hostLink.getBoundingClientRect();
    if (!r.width || !r.height) return;
    const nx = clamp01((event.clientX - r.left) / r.width) * 2 - 1;
    const ny = clamp01((event.clientY - r.top) / r.height) * 2 - 1;
    hover.try = nx * 0.19;
    hover.trx = ny * 0.14;
    hover.tLift = 1;
    hover.tlx = -2.4 + nx * 3.8;
    hover.tly = 3.6 - ny * 2.2;
  };
  const onPointerLeave = () => {
    hover.trx = 0;
    hover.try = 0;
    hover.tLift = 0;
    hover.tlx = -2.4;
    hover.tly = 3.8;
  };

  const onClick = (event) => {
    if (reduceMotion || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
    event.preventDefault();
    if (opening) return;
    ensureLetterTextures();
    hostLink.blur?.();
    opening = true;
    openDest = hostLink.getAttribute('href') || 'https://me.redheartsecretman.top/';
    hostLink.classList.add('is-opening');
    theater?.classList.add('is-active');
    promoteToFullscreen();
    // Smoothly reset tilt to clean front angle on opening start
    envelopeGroup.rotation.set(0, 0, 0);
    envelopeGroup.position.set(0, 0, 0);
    openStartMs = performance.now();
    startLoop();
  };

  hostLink.addEventListener('pointermove', onPointerMove, { passive: true });
  hostLink.addEventListener('pointerleave', onPointerLeave, { passive: true });
  hostLink.addEventListener('click', onClick);
  window.addEventListener('resize', sizeToHost, { passive: true });
  window.addEventListener('pageshow', resetAll);
  window.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && opening) resetAll();
  });

  let resizeObs = null;
  if (typeof ResizeObserver !== 'undefined') {
    resizeObs = new ResizeObserver(() => sizeToHost());
    resizeObs.observe(hostLink);
  }
  sizeToHost();

  let warmedUp = false;
  const warmUp = () => {
    if (warmedUp) return;
    warmedUp = true;
    renderer.compile(scene, camera);
    renderer.render(scene, camera);
  };

  let observer = null;
  if (typeof IntersectionObserver !== 'undefined') {
    observer = new IntersectionObserver(
      (entries) => {
        visible = entries.some((entry) => entry.isIntersecting);
        if (visible) startLoop();
      },
      { rootMargin: '140px 0px' },
    );
    observer.observe(hostLink);
  } else {
    visible = true;
    startLoop();
  }

  return {
    resize: sizeToHost,
    warmUp,
    refreshLanguage() {
      const next = getCopy();
      const newFront = createEnvelopeFrontTexture(next.coupon, next.language, maxAniso, quality.envelopeTextureScale);
      frontFaceMat.map = newFront;
      frontFaceMat.needsUpdate = true;
      frontTex.dispose();
      frontTex = newFront;

      if (letterTex) {
        const nextLetter = createLetterTextures(next.coupon, next.about, next.language, maxAniso, quality.envelopeTextureScale);
        topMats.inner.map = nextLetter.top; topMats.inner.needsUpdate = true;
        midMats.inner.map = nextLetter.mid; midMats.inner.needsUpdate = true;
        botMats.inner.map = nextLetter.bot; botMats.inner.needsUpdate = true;
        midMats.outer.map = nextLetter.back; midMats.outer.needsUpdate = true;
        botMats.outer.map = nextLetter.back; botMats.outer.needsUpdate = true;
        letterTex.top.dispose(); letterTex.mid.dispose(); letterTex.bot.dispose(); letterTex.back.dispose();
        letterTex = nextLetter;
      }
      if (reduceMotion || (warmedUp && !visible)) renderer.render(scene, camera);
    },
    destroy() {
      opening = false;
      visible = false;
      if (rafId) cancelAnimationFrame(rafId);
      observer?.disconnect();
      resizeObs?.disconnect();
      renderer.dispose();
    },
  };
}
