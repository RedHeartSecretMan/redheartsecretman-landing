import { createCanvas } from './textures.mjs';
import { MONO, SANS, SERIF } from './type.mjs';

// Full-bleed True 4K Ultra-HD dark luminous cinema film-frame artwork (3840x2400 backing
// super-sampled 3.0x on a 1280x800 logical artboard for tack-sharp 4K large-screen clarity!).
const BASE_WIDTH = 1280;
const BASE_HEIGHT = 800;
export const CARD_WIDTH = 3840;
export const CARD_HEIGHT = 2400;

// Bounding box of the animated right-hand instrument panel in 1280x800 logical
// artboard coordinates. Every project's live telemetry sits inside this rect so
// we can bake the full-res editorial card ONCE (with mipmaps) and only repaint
// & upload this compact live panel at 60fps — ~18x less GPU bandwidth!
export const LIVE_PANEL_RECT = { x: 504, y: 64, w: 744, h: 680 };
let skipEditorialPass = false;

// Precomputed 22x22 optical aperture envelope for Speckle-Transformer
const SPECKLE_N = 22;
const SPECKLE_AP = new Float32Array(SPECKLE_N * SPECKLE_N);
for (let r = 0; r < SPECKLE_N; r += 1) {
  const dy = (r / (SPECKLE_N - 1) - 0.5) * 2;
  for (let c = 0; c < SPECKLE_N; c += 1) {
    const dx = (c / (SPECKLE_N - 1) - 0.5) * 2;
    SPECKLE_AP[r * SPECKLE_N + c] = Math.max(0, 1 - Math.pow(dx * dx + dy * dy, 1.4) * 0.42);
  }
}
let cachedSubEnSize = 0;
let cachedSubZhSize = 0;

const roundRect = (context, x, y, width, height, radius) => {
  context.beginPath();
  context.moveTo(x + radius, y);
  context.arcTo(x + width, y, x + width, y + height, radius);
  context.arcTo(x + width, y + height, x, y + height, radius);
  context.arcTo(x, y + height, x, y, radius);
  context.arcTo(x, y, x + width, y, radius);
  context.closePath();
};

function cinemaFinish(context, { vignette = 0.44 } = {}) {
  const width = BASE_WIDTH;
  const height = BASE_HEIGHT;
  const v = context.createRadialGradient(width * 0.5, height * 0.5, width * 0.24, width * 0.5, height * 0.5, width * 0.68);
  v.addColorStop(0, 'rgba(0,0,0,0)');
  v.addColorStop(1, `rgba(0,0,0,${vignette})`);
  context.fillStyle = v;
  context.fillRect(0, 0, width, height);
}

// Shared editorial left column: identical title baselines, divider and 4-row
// specification grid across all ten reels so every frame has the same optical scale.
const EDITORIAL_X = 72;
const SPEC_VALUE_X = 206;
const EDITORIAL_MAX_WIDTH = 432;

function fitCanvasText(context, text, { style = 'normal', weight = 500, size = 84, family = SERIF, tracking = '0px' }, maxWidth) {
  let next = size;
  for (let pass = 0; pass < 8; pass += 1) {
    context.font = `${style} ${weight} ${next}px ${family}`;
    context.letterSpacing = tracking;
    const width = context.measureText(text).width;
    if (width <= maxWidth) break;
    next *= maxWidth / width;
  }
  return { size: next };
}

function drawEditorialColumn(context, {
  titleLines,
  accentIndex = 1,
  titleColor,
  accentColor,
  labelColor,
  valueColor,
  dividerColor,
  specs,
}) {
  if (skipEditorialPass) return;
  const multiLine = titleLines.length >= 3;
  let fontSize = multiLine ? 68 : 84;
  const lineHeight = multiLine ? 72 : 86;
  const firstBaseline = multiLine ? 216 : 246;
  for (let pass = 0; pass < 6; pass += 1) {
    let widest = 0;
    titleLines.forEach((line, idx) => {
      context.font = `${idx === accentIndex ? 'italic 500' : '500'} ${fontSize}px ${SERIF}`;
      context.letterSpacing = '0px';
      widest = Math.max(widest, context.measureText(line).width);
    });
    if (widest <= EDITORIAL_MAX_WIDTH) break;
    fontSize *= EDITORIAL_MAX_WIDTH / widest;
  }
  context.textAlign = 'left';
  titleLines.forEach((line, idx) => {
    context.fillStyle = idx === accentIndex ? accentColor : titleColor;
    context.font = `${idx === accentIndex ? 'italic 500' : '500'} ${fontSize}px ${SERIF}`;
    context.letterSpacing = '0px';
    context.fillText(line, EDITORIAL_X - 4, firstBaseline + idx * lineHeight);
  });
  context.fillStyle = dividerColor;
  context.fillRect(EDITORIAL_X, 384, 120, 2);
  specs.forEach(([key, value], idx) => {
    const baseline = 448 + idx * 56;
    context.fillStyle = labelColor;
    context.font = `400 25px ${MONO}`;
    context.letterSpacing = '0px';
    context.fillText(key, EDITORIAL_X, baseline);
    const fitted = fitCanvasText(context, value, { weight: 400, size: 25, family: SERIF }, 316);
    context.fillStyle = valueColor;
    context.font = `400 ${fitted.size}px ${SERIF}`;
    context.fillText(value, SPEC_VALUE_X, baseline);
  });
}

// Precision milled dark-glass panel with subtle hairline top specular catchlight
function glassPanel(context, x, y, w, h, r, {
  fill = 'rgba(10, 9, 12, 0.84)',
  border = 'rgba(255, 255, 255, 0.2)',
  specular = 'rgba(255, 255, 255, 0.22)',
  lineWidth = 1.5,
} = {}) {
  roundRect(context, x, y, w, h, r);
  context.fillStyle = fill;
  context.fill();
  context.strokeStyle = border;
  context.lineWidth = lineWidth;
  context.stroke();

  const specGrad = context.createLinearGradient(x + r, y, x + w - r, y);
  specGrad.addColorStop(0, 'rgba(255,255,255,0)');
  specGrad.addColorStop(0.5, specular);
  specGrad.addColorStop(1, 'rgba(255,255,255,0)');
  context.strokeStyle = specGrad;
  context.lineWidth = 1.2;
  context.beginPath();
  context.moveTo(x + r + 8, y + 1);
  context.lineTo(x + w - r - 8, y + 1);
  context.stroke();
}

function glowOrb(context, x, y, radius, core, mid) {
  const g = context.createRadialGradient(x, y, 0.5, x, y, radius);
  g.addColorStop(0, core);
  g.addColorStop(0.42, mid);
  g.addColorStop(1, 'rgba(0, 0, 0, 0)');
  context.fillStyle = g;
  context.beginPath();
  context.arc(x, y, radius, 0, Math.PI * 2);
  context.fill();
}

// ---------------------------------------------------------------------------
// 01 / vllm-oxide — Obsidian & Molten Copper-Amber Paged KV-Cache Matrix
// ---------------------------------------------------------------------------
function drawInference(context, project, t) {
  const width = BASE_WIDTH;
  const height = BASE_HEIGHT;

  const bg = context.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, '#140b09');
  bg.addColorStop(0.55, '#1d100b');
  bg.addColorStop(1, '#080608');
  context.fillStyle = bg;
  context.fillRect(0, 0, width, height);

  // Smoothly breathing ember ambient light
  const breathe = 0.24 + 0.05 * Math.sin(t * 1.4);
  const ember = context.createRadialGradient(width * 0.72, height * 0.48, 20, width * 0.72, height * 0.48, width * 0.56);
  ember.addColorStop(0, `rgba(242, 126, 64, ${breathe})`);
  ember.addColorStop(0.52, 'rgba(180, 74, 42, 0.09)');
  ember.addColorStop(1, 'rgba(0, 0, 0, 0)');
  context.fillStyle = ember;
  context.fillRect(0, 0, width, height);

  // Smoothly travelling Gaussian attention heatwave across Paged KV-Cache blocks
  const gridX = 540;
  const gridY = 108;
  const cols = 10;
  const rows = 6;
  const cellW = 58;
  const cellH = 58;
  const gap = 9;

  const sweepCol = (t * 2.1) % (cols + 3) - 1.5;
  const sweepRow = 2.0 + Math.sin(t * 0.9) * 1.6;

  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      const idx = r * cols + c;
      const active = r < 4 || (r === 4 && c < 7);
      const x = gridX + c * (cellW + gap);
      const y = gridY + r * (cellH + gap);

      const dc = c - sweepCol;
      const dr = r - sweepRow;
      const heat = Math.exp(-(dc * dc * 0.42 + dr * dr * 0.55));
      const shimmer = 0.5 + 0.5 * Math.sin(t * 1.9 + c * 0.48 + r * 0.85);

      roundRect(context, x, y, cellW, cellH, 8);
      if (active) {
        const intensity = Math.min(1, 0.14 + shimmer * 0.22 + heat * 0.72);
        const rr = Math.round(224 + heat * 31);
        const gg = Math.round(112 + heat * 84);
        const bb = Math.round(62 + heat * 78);
        context.fillStyle = `rgba(${rr}, ${gg}, ${bb}, ${intensity.toFixed(3)})`;
      } else {
        context.fillStyle = 'rgba(255, 220, 200, 0.038)';
      }
      context.fill();
      context.strokeStyle = active
        ? `rgba(255, 206, 168, ${(0.18 + heat * 0.55).toFixed(3)})`
        : 'rgba(255, 220, 200, 0.075)';
      context.lineWidth = 1.5;
      context.stroke();

      if (active) {
        context.fillStyle = heat > 0.65 ? '#1a0c08' : 'rgba(255, 234, 218, 0.62)';
        context.font = `400 20px ${MONO}`;
        context.fillText(`B${String(idx).padStart(2, '0')}`, x + 12, y + 34);
      }
    }
  }

  // Subtle ivory-gold shared-prefix cache arcs bridging reused prefix blocks B00..B07
  for (let p = 0; p < 3; p += 1) {
    const sx = gridX + (p * 2) * (cellW + gap) + cellW * 0.5;
    const ex = gridX + (p * 2 + 3) * (cellW + gap) + cellW * 0.5;
    const sy = gridY + cellH * 0.5;
    const ey = gridY + (p + 1) * (cellH + gap) + cellH * 0.5;
    context.strokeStyle = 'rgba(255, 224, 184, 0.16)';
    context.lineWidth = 1.4;
    context.beginPath();
    context.moveTo(sx, sy);
    context.quadraticCurveTo((sx + ex) * 0.5, sy - 26, ex, ey);
    context.stroke();
    const prog = (t * 0.5 + p * 0.31) % 1;
    const inv = 1 - prog;
    const ox = inv * inv * sx + 2 * inv * prog * ((sx + ex) * 0.5) + prog * prog * ex;
    const oy = inv * inv * sy + 2 * inv * prog * (sy - 26) + prog * prog * ey;
    glowOrb(context, ox, oy, 8, 'rgba(255, 246, 226, 0.92)', 'rgba(248, 168, 96, 0.42)');
  }

  // Silky continuous token stream bar wave + luminous copper throughput ribbon
  const waveY = 532;
  const waveW = cols * (cellW + gap) - gap;
  const waveH = 172;
  const waveBase = waveY + waveH - 24;
  glassPanel(context, gridX, waveY, waveW, waveH, 12, {
    fill: 'rgba(10, 7, 7, 0.84)',
    border: 'rgba(240, 152, 102, 0.24)',
    specular: 'rgba(255, 214, 180, 0.32)',
  });

  context.fillStyle = 'rgba(255, 204, 174, 0.62)';
  context.font = `400 22px ${MONO}`;
  context.fillText('$ cargo run -p vllm_oxide_cli --features cuda -- Qwen3-0.6B', gridX + 22, waveY + 34);

  const barCount = 36;
  const barStep = (waveW - 44) / barCount;
  const ribbonPts = [];
  for (let i = 0; i < barCount; i += 1) {
    const phase = i * 0.28 - t * 2.8;
    const h = 16 + (Math.sin(phase) * 0.5 + 0.5) * 42 + (Math.cos(phase * 1.7 + 0.8) * 0.5 + 0.5) * 20;
    const bx = gridX + 22 + i * barStep;
    const by = waveBase - h;
    ribbonPts.push([bx + barStep * 0.31, by - 4]);
    const glowAmt = Math.pow(i / (barCount - 1), 2.0);
    context.fillStyle = `rgba(${Math.round(232 + glowAmt * 22)}, ${Math.round(118 + glowAmt * 64)}, ${Math.round(72 + glowAmt * 52)}, ${(0.42 + glowAmt * 0.48).toFixed(3)})`;
    context.fillRect(bx, by, barStep * 0.62, h);
  }
  context.beginPath();
  ribbonPts.forEach(([rx, ry], idx) => (idx === 0 ? context.moveTo(rx, ry) : context.lineTo(rx, ry)));
  context.strokeStyle = 'rgba(255, 224, 182, 0.58)';
  context.lineWidth = 2;
  context.stroke();

  // Left editorial column
  drawEditorialColumn(context, {
    titleLines: ['vllm-', 'oxide'],
    accentIndex: 1,
    titleColor: '#f2e5d8',
    accentColor: '#f4a97c',
    labelColor: 'rgba(255, 214, 190, 0.5)',
    valueColor: '#f0e2d6',
    dividerColor: 'rgba(242, 169, 126, 0.45)',
    specs: [
      ['ENGINE', 'Rust + Candle'],
      ['MODEL', 'Qwen3-0.6B'],
      ['MEMORY', 'Paged KV + Prefix'],
      ['BATCH', 'Chunked Prefill · CoW'],
    ],
  });

  cinemaFinish(context, { vignette: 0.46, border: 'rgba(255, 185, 145, 0.14)' });
}

// ---------------------------------------------------------------------------
// 02 / dag-skill — Deep Emerald Blueprint & Smooth Flowing Topological Graph
// ---------------------------------------------------------------------------
function drawGraph(context, project, t) {
  const width = BASE_WIDTH;
  const height = BASE_HEIGHT;

  const bg = context.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, '#071713');
  bg.addColorStop(0.55, '#0b221b');
  bg.addColorStop(1, '#040c0a');
  context.fillStyle = bg;
  context.fillRect(0, 0, width, height);

  const glow = context.createRadialGradient(width * 0.62, height * 0.48, 30, width * 0.62, height * 0.48, width * 0.54);
  glow.addColorStop(0, `rgba(84, 218, 174, ${(0.20 + 0.05 * Math.sin(t * 1.3)).toFixed(3)})`);
  glow.addColorStop(0.55, 'rgba(34, 120, 96, 0.08)');
  glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  context.fillStyle = glow;
  context.fillRect(0, 0, width, height);

  const nodes = [
    { x: 600, y: 210, id: 'T01', label: 'SPEC', state: 'done' },
    { x: 600, y: 500, id: 'T02', label: 'SCHEMA', state: 'done' },
    { x: 790, y: 170, id: 'T03', label: 'CORE', state: 'done' },
    { x: 790, y: 380, id: 'T04', label: 'AGENT', state: 'run' },
    { x: 790, y: 580, id: 'T05', label: 'TESTS', state: 'done' },
    { x: 980, y: 285, id: 'T06', label: 'VERIFY', state: 'run' },
    { x: 980, y: 510, id: 'T07', label: 'REVIEW', state: 'wait' },
    { x: 1140, y: 395, id: 'MAIN', label: 'MERGE', state: 'wait' },
  ];
  const edges = [
    [0, 2], [0, 3], [1, 3], [1, 4], [2, 5], [3, 5], [3, 6], [4, 6], [5, 7], [6, 7],
  ];

  const evalBezier = (a, b, p) => {
    const mx = (a.x + b.x) * 0.5;
    const inv = 1 - p;
    return [
      inv * inv * inv * a.x + 3 * inv * inv * p * mx + 3 * inv * p * p * mx + p * p * p * b.x,
      inv * inv * inv * a.y + 3 * inv * inv * p * a.y + 3 * inv * p * p * b.y + p * p * p * b.y,
    ];
  };

  edges.forEach(([fromIdx, toIdx], edgeIndex) => {
    const a = nodes[fromIdx];
    const b = nodes[toIdx];
    const mx = (a.x + b.x) * 0.5;
    context.beginPath();
    context.moveTo(a.x, a.y);
    context.bezierCurveTo(mx, a.y, mx, b.y, b.x, b.y);
    const activeEdge = a.state !== 'wait';
    context.strokeStyle = activeEdge ? 'rgba(98, 224, 182, 0.36)' : 'rgba(170, 225, 210, 0.14)';
    context.lineWidth = activeEdge ? 3 : 2;
    context.stroke();

    // Silky luminous comet trail flowing continuously along active Bezier edges
    if (activeEdge) {
      const head = (t * 0.36 + edgeIndex * 0.17) % 1;
      for (let step = 0; step < 6; step += 1) {
        const p = head - step * 0.022;
        if (p < 0 || p > 1) continue;
        const [px, py] = evalBezier(a, b, p);
        const alpha = (1 - step / 6) * 0.88;
        context.beginPath();
        context.arc(px, py, 5.5 - step * 0.65, 0, Math.PI * 2);
        context.fillStyle = `rgba(180, 255, 228, ${alpha.toFixed(3)})`;
        context.fill();
      }
    }
  });

  nodes.forEach((n, idx) => {
    const w = 112;
    const h = 68;
    const rx = n.x - w / 2;
    const ry = n.y - h / 2;

    // Gentle expanding dual orbital breathing halo on currently running agent nodes
    if (n.state === 'run') {
      const pulse = 0.5 + 0.5 * Math.sin(t * 2.4 + idx);
      const pad = 4 + pulse * 7;
      roundRect(context, rx - pad, ry - pad, w + pad * 2, h + pad * 2, 18);
      context.strokeStyle = `rgba(244, 202, 114, ${(0.32 * (1 - pulse * 0.55)).toFixed(3)})`;
      context.lineWidth = 2;
      context.stroke();

      const pad2 = 10 + ((t * 14 + idx * 5) % 14);
      const alpha2 = Math.max(0, 1 - (pad2 - 10) / 14) * 0.22;
      roundRect(context, rx - pad2, ry - pad2, w + pad2 * 2, h + pad2 * 2, 22);
      context.strokeStyle = `rgba(244, 202, 114, ${alpha2.toFixed(3)})`;
      context.lineWidth = 1.2;
      context.stroke();
    }
    if (n.id === 'MAIN') {
      glowOrb(context, n.x, n.y, 76, 'rgba(98, 224, 182, 0.14)', 'rgba(54, 180, 144, 0.05)');
    }

    roundRect(context, rx, ry, w, h, 14);
    if (n.state === 'done') {
      context.fillStyle = 'rgba(18, 62, 48, 0.94)';
      context.strokeStyle = '#5ee0b4';
    } else if (n.state === 'run') {
      context.fillStyle = 'rgba(52, 42, 16, 0.94)';
      context.strokeStyle = '#f4ca72';
    } else {
      context.fillStyle = 'rgba(10, 24, 20, 0.88)';
      context.strokeStyle = 'rgba(180, 232, 216, 0.26)';
    }
    context.lineWidth = 2.5;
    context.fill();
    context.stroke();

    context.fillStyle = n.state === 'run' ? '#f5cf82' : n.state === 'done' ? '#8ff2cf' : 'rgba(215, 242, 232, 0.55)';
    context.font = `400 28px ${MONO}`;
    context.textAlign = 'center';
    context.fillText(n.id, n.x, n.y - 2);
    context.fillStyle = 'rgba(225, 248, 240, 0.68)';
    context.font = `500 13px ${SANS}`;
    context.letterSpacing = '2px';
    context.fillText(n.label, n.x, n.y + 20);
    context.letterSpacing = '0px';
  });
  context.textAlign = 'left';

  // Sleek bottom Run Receipt CAS lifecycle spine grounding the topological graph
  const spineX = 560;
  const spineY = 664;
  const spineW = 636;
  const stages = ['verify.py', 'publish.py', 'commit.py', 'promote.py'];
  context.strokeStyle = 'rgba(111, 224, 186, 0.18)';
  context.lineWidth = 1.5;
  context.beginPath();
  context.moveTo(spineX, spineY);
  context.lineTo(spineX + spineW, spineY);
  context.stroke();
  const sPulseX = spineX + ((t * 160) % spineW);
  const sGrad = context.createLinearGradient(sPulseX - 70, spineY, sPulseX + 70, spineY);
  sGrad.addColorStop(0, 'rgba(120, 245, 205, 0)');
  sGrad.addColorStop(0.5, 'rgba(180, 255, 228, 0.9)');
  sGrad.addColorStop(1, 'rgba(120, 245, 205, 0)');
  context.strokeStyle = sGrad;
  context.lineWidth = 2.6;
  context.beginPath();
  context.moveTo(Math.max(spineX, sPulseX - 65), spineY);
  context.lineTo(Math.min(spineX + spineW, sPulseX + 65), spineY);
  context.stroke();
  stages.forEach((st, si) => {
    const sx = spineX + (si / (stages.length - 1)) * (spineW - 104) + 52;
    const hit = Math.exp(-Math.pow((sx - sPulseX) / 68, 2));
    context.beginPath();
    context.arc(sx, spineY, 4 + hit * 2, 0, Math.PI * 2);
    context.fillStyle = hit > 0.35 ? '#c6ffec' : 'rgba(111, 224, 186, 0.55)';
    context.fill();
    context.textAlign = 'center';
    context.fillStyle = `rgba(180, 242, 220, ${(0.48 + hit * 0.45).toFixed(3)})`;
    context.font = `400 18px ${MONO}`;
    context.fillText(st, sx, spineY + 26);
  });
  context.textAlign = 'left';

  drawEditorialColumn(context, {
    titleLines: ['dag-', 'skill'],
    accentIndex: 1,
    titleColor: '#e4f7ef',
    accentColor: '#6fe0ba',
    labelColor: 'rgba(176, 236, 216, 0.5)',
    valueColor: '#dff5ec',
    dividerColor: 'rgba(111, 224, 186, 0.45)',
    specs: [
      ['GRAPH', 'Approved Ticket DAG'],
      ['DISPATCH', 'Isolated Execution'],
      ['GATE', 'Run Receipt · Git CAS'],
      ['REWORK', 'Bounded by Evidence'],
    ],
  });

  cinemaFinish(context, { vignette: 0.46, border: 'rgba(110, 232, 190, 0.14)' });
}

// ---------------------------------------------------------------------------
// 03 / a-share-research-skill — Unified Dark Crimson-Obsidian & Gold Quant Terminal
// ---------------------------------------------------------------------------
function drawResearch(context, project, t) {
  const width = BASE_WIDTH;
  const height = BASE_HEIGHT;

  // Cohesive obsidian-crimson dark terminal matching the other 3 cinema reels!
  const bg = context.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, '#160a0d');
  bg.addColorStop(0.55, '#1d0d11');
  bg.addColorStop(1, '#08060a');
  context.fillStyle = bg;
  context.fillRect(0, 0, width, height);

  const glow = context.createRadialGradient(width * 0.68, height * 0.46, 24, width * 0.68, height * 0.46, width * 0.56);
  glow.addColorStop(0, `rgba(232, 82, 70, ${(0.22 + 0.05 * Math.sin(t * 1.2)).toFixed(3)})`);
  glow.addColorStop(0.45, 'rgba(218, 168, 92, 0.09)');
  glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  context.fillStyle = glow;
  context.fillRect(0, 0, width, height);

  // Left editorial typography column (unified rhythm with all other reels)
  drawEditorialColumn(context, {
    titleLines: ['a-share', 'research', 'skill'],
    accentIndex: 1,
    titleColor: '#f5ebe0',
    accentColor: '#f07462',
    labelColor: 'rgba(245, 198, 178, 0.5)',
    valueColor: '#f4e6da',
    dividerColor: 'rgba(240, 116, 98, 0.45)',
    specs: [
      ['IDENTITY', 'SSE / SZSE Code'],
      ['AS-OF', 'Fixed Timestamp'],
      ['SOURCES', 'Audited Primary'],
      ['LEDGER', 'Reproducible CLI'],
    ],
  });

  // Right dark-glass institutional quant chart panel with top specular bevel
  const cx = 540;
  const cy = 108;
  const cw = 668;
  const ch = 596;
  glassPanel(context, cx, cy, cw, ch, 14, {
    fill: 'rgba(9, 7, 10, 0.80)',
    border: 'rgba(242, 162, 128, 0.24)',
    specular: 'rgba(255, 212, 182, 0.30)',
  });

  // Horizontal price reference lines
  context.strokeStyle = 'rgba(245, 214, 184, 0.075)';
  context.lineWidth = 1;
  for (let gy = cy + 44; gy < cy + ch - 110; gy += 76) {
    context.beginPath(); context.moveTo(cx + 26, gy); context.lineTo(cx + cw - 26, gy); context.stroke();
  }

  // Generate smooth deterministic candles + continuous moving-average spline
  const candleCount = 20;
  const stepX = (cw - 84) / candleCount;
  const baseChartY = cy + ch - 118;
  let price = cy + 312;
  const maPts = [];

  // Continuous floating-point sweeping scanner across the candles (silky, zero discrete snapping!)
  const scanNorm = (t * 0.22) % 1;
  const scanX = cx + 44 + scanNorm * ((candleCount - 1) * stepX) + 9;

  for (let i = 0; i < candleCount; i += 1) {
    const swing = Math.sin(i * 0.92 + 0.4) * 32 + Math.cos(i * 0.42) * 20 - 3;
    const open = price;
    const close = Math.min(baseChartY - 24, Math.max(cy + 102, price - swing));
    const up = close < open;
    const x = cx + 44 + i * stepX;
    const midX = x + 9;
    const proximity = Math.exp(-Math.pow((midX - scanX) / 48, 2));

    // Breathing bottom volume bars
    const volH = 16 + (Math.abs(close - open) * 0.7 + 14) * (0.85 + 0.15 * Math.sin(t * 2.0 + i * 0.6));
    context.fillStyle = up
      ? `rgba(240, 88, 74, ${(0.22 + proximity * 0.45).toFixed(3)})`
      : `rgba(64, 206, 146, ${(0.2 + proximity * 0.4).toFixed(3)})`;
    context.fillRect(x + 2, cy + ch - 26 - volH, 14, volH);

    // Candle wick & body (A-share convention: crimson up, jade green down)
    const wickTop = Math.min(open, close) - 18 - (i % 3) * 6;
    const wickBot = Math.max(open, close) + 16 + ((i + 1) % 3) * 6;
    context.strokeStyle = up
      ? (proximity > 0.4 ? '#ff7d6b' : '#df4b3e')
      : (proximity > 0.4 ? '#68efb4' : '#39a876');
    context.fillStyle = context.strokeStyle;
    context.lineWidth = 2.4;
    context.beginPath();
    context.moveTo(midX, wickTop);
    context.lineTo(midX, wickBot);
    context.stroke();
    context.fillRect(x, Math.min(open, close), 18, Math.max(8, Math.abs(close - open)));

    const maY = close - 12 + Math.sin(i * 0.35) * 14;
    maPts.push([midX, maY]);
    price = close;
  }

  // Smooth champagne-gold moving-average spline + subtle luminous under-curve area wash
  context.beginPath();
  maPts.forEach(([x, y], i) => {
    if (i === 0) context.moveTo(x, y);
    else {
      const [px, py] = maPts[i - 1];
      context.quadraticCurveTo(px, py, (px + x) * 0.5, (py + y) * 0.5);
    }
  });
  const lastPt = maPts[maPts.length - 1];
  context.lineTo(lastPt[0], lastPt[1]);
  context.save();
  context.lineTo(lastPt[0], baseChartY);
  context.lineTo(maPts[0][0], baseChartY);
  context.closePath();
  const areaGrad = context.createLinearGradient(0, cy + 120, 0, baseChartY);
  areaGrad.addColorStop(0, 'rgba(244, 204, 134, 0.14)');
  areaGrad.addColorStop(1, 'rgba(244, 204, 134, 0)');
  context.fillStyle = areaGrad;
  context.fill();
  context.restore();

  context.beginPath();
  maPts.forEach(([x, y], i) => {
    if (i === 0) context.moveTo(x, y);
    else {
      const [px, py] = maPts[i - 1];
      context.quadraticCurveTo(px, py, (px + x) * 0.5, (py + y) * 0.5);
    }
  });
  context.lineTo(lastPt[0], lastPt[1]);
  context.strokeStyle = 'rgba(244, 204, 134, 0.90)';
  context.lineWidth = 3;
  context.stroke();

  // Interpolate exact Y along MA curve at continuous scanX for silky tracking orb
  const fIdx = scanNorm * (candleCount - 1);
  const i0 = Math.floor(fIdx);
  const i1 = Math.min(candleCount - 1, i0 + 1);
  const frac = fIdx - i0;
  const scanY = maPts[i0][1] + (maPts[i1][1] - maPts[i0][1]) * frac;

  // Soft vertical observation beam + glowing tracking orb
  const beamGrad = context.createLinearGradient(scanX - 24, 0, scanX + 24, 0);
  beamGrad.addColorStop(0, 'rgba(244, 204, 134, 0)');
  beamGrad.addColorStop(0.5, 'rgba(244, 204, 134, 0.14)');
  beamGrad.addColorStop(1, 'rgba(244, 204, 134, 0)');
  context.fillStyle = beamGrad;
  context.fillRect(scanX - 24, cy + 56, 48, ch - 84);

  context.strokeStyle = 'rgba(244, 204, 134, 0.42)';
  context.lineWidth = 1.5;
  context.setLineDash([5, 5]);
  context.beginPath(); context.moveTo(scanX, cy + 58); context.lineTo(scanX, cy + ch - 28); context.stroke();
  context.setLineDash([]);

  glowOrb(context, scanX, scanY, 24, 'rgba(255, 244, 214, 0.96)', 'rgba(244, 196, 120, 0.45)');
  context.strokeStyle = 'rgba(255, 224, 166, 0.52)';
  context.lineWidth = 1.4;
  context.beginPath();
  context.arc(scanX, scanY, 12 + Math.sin(t * 3.0) * 2, 0, Math.PI * 2);
  context.stroke();

  cinemaFinish(context, { vignette: 0.46, border: 'rgba(240, 128, 110, 0.15)' });
}

// ---------------------------------------------------------------------------
// 04 / any-translate — Moody Anamorphic Cinema Frame + Silky Live Subtitles
// ---------------------------------------------------------------------------
function drawSubtitles(context, project, t) {
  const width = BASE_WIDTH;
  const height = BASE_HEIGHT;

  const bg = context.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, '#0f0e28');
  bg.addColorStop(0.5, '#191542');
  bg.addColorStop(1, '#080716');
  context.fillStyle = bg;
  context.fillRect(0, 0, width, height);

  // Soft breathing violet ambient + anamorphic lens streak
  const glow = context.createRadialGradient(width * 0.72, height * 0.46, 20, width * 0.72, height * 0.46, width * 0.52);
  glow.addColorStop(0, `rgba(126, 112, 255, ${(0.22 + 0.05 * Math.sin(t * 0.9)).toFixed(3)})`);
  glow.addColorStop(0.55, 'rgba(96, 78, 196, 0.09)');
  glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  context.fillStyle = glow;
  context.fillRect(0, 0, width, height);

  // Unified right-column glass player panel (same bounds as every other reel)
  const panelX = 540;
  const panelY = 104;
  const panelW = 668;
  const panelH = 600;
  glassPanel(context, panelX, panelY, panelW, panelH, 14, {
    fill: 'rgba(8, 7, 24, 0.82)',
    border: 'rgba(165, 155, 255, 0.26)',
    specular: 'rgba(214, 206, 255, 0.34)',
  });

  // Subtle anamorphic indigo-violet lens streak inside the frame
  const flareShift = Math.sin(t * 0.7) * 0.04;
  const flare = context.createLinearGradient(panelX + 20, panelY + 120, panelX + panelW - 20, panelY + 190 + flareShift * 120);
  flare.addColorStop(0, 'rgba(130, 118, 245, 0)');
  flare.addColorStop(0.35, 'rgba(154, 138, 255, 0.18)');
  flare.addColorStop(0.56, 'rgba(240, 178, 165, 0.10)');
  flare.addColorStop(1, 'rgba(130, 118, 245, 0)');
  context.fillStyle = flare;
  context.fillRect(panelX + 14, panelY + 110, panelW - 28, 120);

  // Delicate anamorphic cinema corner crop reticles
  context.strokeStyle = 'rgba(204, 198, 255, 0.20)';
  context.lineWidth = 1.5;
  const rx1 = panelX + 24;
  const rx2 = panelX + panelW - 24;
  const ry1 = panelY + 24;
  const ry2 = panelY + panelH - 24;
  [[rx1, ry1, 1, 1], [rx2, ry1, -1, 1], [rx1, ry2, 1, -1], [rx2, ry2, -1, -1]].forEach(([px, py, dx, dy]) => {
    context.beginPath();
    context.moveTo(px + dx * 18, py);
    context.lineTo(px, py);
    context.lineTo(px, py + dy * 18);
    context.stroke();
  });

  // Silky 5-strand iridescent acoustic-to-subtitle waves
  const waveLeft = panelX + 40;
  const waveRight = panelX + panelW - 40;
  const waveSpan = waveRight - waveLeft;
  const midY = panelY + 168;
  for (let layer = 0; layer < 5; layer += 1) {
    context.beginPath();
    for (let x = 0; x <= 96; x += 1) {
      const nx = x / 96;
      const env = Math.sin(nx * Math.PI);
      const amp = (17 + layer * 9.5) * env * (0.86 + 0.16 * Math.sin(t * 1.15 + layer * 0.8));
      const y = midY + Math.sin(nx * (11 + layer * 1.3) + t * (1.45 + layer * 0.34) + layer * 1.15) * amp;
      const xPos = waveLeft + nx * waveSpan;
      if (x === 0) context.moveTo(xPos, y);
      else context.lineTo(xPos, y);
    }
    const palette = [
      'rgba(220, 212, 255, 0.88)',
      'rgba(245, 192, 162, 0.56)',
      'rgba(162, 152, 255, 0.44)',
      'rgba(126, 178, 255, 0.28)',
      'rgba(242, 170, 210, 0.22)',
    ];
    context.strokeStyle = palette[layer];
    context.lineWidth = layer === 0 ? 3 : layer === 1 ? 2.2 : 1.5;
    context.stroke();
  }

  // Live translated subtitle pair centered inside the player panel
  const cx = panelX + panelW * 0.5;
  context.textAlign = 'center';
  const lineEn = '“Every frame translated in real time through any LLM.”';
  const lineZh = '「每一帧对白，经由大语言模型实时转译。」';
  if (!cachedSubEnSize) {
    cachedSubEnSize = fitCanvasText(context, lineEn, { weight: 400, size: 30, family: SERIF }, panelW - 84).size;
  }
  context.fillStyle = 'rgba(248, 246, 255, 0.94)';
  context.font = `400 ${cachedSubEnSize}px ${SERIF}`;
  context.fillText(lineEn, cx, panelY + 338);
  if (!cachedSubZhSize) {
    cachedSubZhSize = fitCanvasText(context, lineZh, { weight: 400, size: 28, family: SERIF }, panelW - 96).size;
  }
  context.fillStyle = '#f2d394';
  context.font = `400 ${cachedSubZhSize}px ${SERIF}`;
  context.fillText(lineZh, cx, panelY + 394);
  context.textAlign = 'left';

  // Hairline divider + live playback progress rail
  context.fillStyle = 'rgba(220, 212, 255, 0.12)';
  context.fillRect(panelX + 40, panelY + 448, panelW - 80, 1.5);
  const barX = panelX + 40;
  const barW = panelW - 80;
  const barY = panelY + 512;
  context.fillStyle = 'rgba(255, 255, 255, 0.14)';
  context.fillRect(barX, barY, barW, 4);
  const progress = 0.2 + ((t * 0.028) % 0.62);
  context.fillStyle = '#b4a8ff';
  context.fillRect(barX, barY, barW * progress, 4);
  glowOrb(context, barX + barW * progress, barY + 2, 22, 'rgba(255, 250, 245, 0.96)', 'rgba(180, 168, 255, 0.5)');
  context.beginPath();
  context.arc(barX + barW * progress, barY + 2, 5.5, 0, Math.PI * 2);
  context.fillStyle = '#fff9f2';
  context.fill();

  drawEditorialColumn(context, {
    titleLines: ['any-', 'translate'],
    accentIndex: 1,
    titleColor: '#f4f0ff',
    accentColor: '#c8bcff',
    labelColor: 'rgba(204, 198, 255, 0.5)',
    valueColor: '#ece8ff',
    dividerColor: 'rgba(165, 155, 255, 0.45)',
    specs: [
      ['FORMAT', 'Single .as File'],
      ['ENGINE', 'Any LLM / JSON API'],
      ['PRESETS', '5 Protocols · 17 Presets'],
      ['LANG', '82 Languages'],
    ],
  });

  cinemaFinish(context, { vignette: 0.44 });
}

// ---------------------------------------------------------------------------
// 02 / vllm-dsf-rearguard — Electric Sapphire 8x A100 SXM4 NVLink Serving Mesh
// ---------------------------------------------------------------------------
function drawClusterServing(context, project, t) {
  const width = BASE_WIDTH;
  const height = BASE_HEIGHT;

  const bg = context.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, '#070c16');
  bg.addColorStop(0.55, '#0b1526');
  bg.addColorStop(1, '#05070e');
  context.fillStyle = bg;
  context.fillRect(0, 0, width, height);

  const breathe = 0.22 + 0.05 * Math.sin(t * 1.3);
  const glow = context.createRadialGradient(width * 0.72, height * 0.46, 20, width * 0.72, height * 0.46, width * 0.52);
  glow.addColorStop(0, `rgba(72, 168, 255, ${breathe})`);
  glow.addColorStop(0.55, 'rgba(32, 92, 178, 0.09)');
  glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  context.fillStyle = glow;
  context.fillRect(0, 0, width, height);

  // Right panel: 8x A100 SXM4 80GB NVLink Mesh (2 rows x 4 GPUs)
  const panelX = 540;
  const panelY = 104;
  const panelW = 668;

  const gW = 146;
  const gH = 152;
  const gGapX = 28;
  const gGapY = 58;
  const gpus = [];
  for (let r = 0; r < 2; r += 1) {
    for (let c = 0; c < 4; c += 1) {
      const gx = panelX + c * (gW + gGapX);
      const gy = panelY + r * (gH + gGapY);
      gpus.push({ x: gx, y: gy, cx: gx + gW * 0.5, cy: gy + gH * 0.5, id: r * 4 + c });
    }
  }

  // Subtle architectural DP0·TP4 & DP1·TP4 sapphire replica enclosure halos
  for (let r = 0; r < 2; r += 1) {
    const ry = panelY + r * (gH + gGapY) - 10;
    roundRect(context, panelX - 10, ry, panelW + 20, gH + 20, 14);
    context.fillStyle = 'rgba(56, 134, 228, 0.045)';
    context.fill();
    context.strokeStyle = 'rgba(108, 192, 255, 0.14)';
    context.lineWidth = 1.2;
    context.stroke();
  }

  // Draw glowing NVSwitch EP8 AllReduce cross-fabric links with smooth comet trails
  const links = [
    [0, 1], [1, 2], [2, 3], [4, 5], [5, 6], [6, 7],
    [0, 4], [1, 5], [2, 6], [3, 7], [0, 5], [1, 4], [2, 7], [3, 6],
  ];
  links.forEach(([a, b], idx) => {
    const pA = gpus[a];
    const pB = gpus[b];
    context.strokeStyle = 'rgba(92, 182, 255, 0.22)';
    context.lineWidth = 1.8;
    context.beginPath();
    context.moveTo(pA.cx, pA.cy);
    context.lineTo(pB.cx, pB.cy);
    context.stroke();

    const head = (t * 0.55 + idx * 0.13) % 1;
    for (let s = 0; s < 5; s += 1) {
      const p = head - s * 0.032;
      if (p < 0 || p > 1) continue;
      const px = pA.cx + (pB.cx - pA.cx) * p;
      const py = pA.cy + (pB.cy - pA.cy) * p;
      const alpha = (1 - s / 5) * 0.92;
      glowOrb(context, px, py, 11 - s * 1.4, `rgba(210, 242, 255, ${alpha.toFixed(3)})`, `rgba(82, 178, 255, ${(alpha * 0.45).toFixed(3)})`);
    }
  });

  // Render each A100 SXM4 node card with live HBM fill & active tensor core pulse
  gpus.forEach((g) => {
    const wave = Math.sin(t * 2.1 - g.id * 0.65) * 0.5 + 0.5;
    roundRect(context, g.x, g.y, gW, gH, 10);
    context.fillStyle = `rgba(${Math.round(12 + wave * 12)}, ${Math.round(24 + wave * 24)}, ${Math.round(44 + wave * 34)}, 0.92)`;
    context.fill();
    context.strokeStyle = `rgba(116, 204, 255, ${(0.24 + wave * 0.42).toFixed(3)})`;
    context.lineWidth = 1.6;
    context.stroke();

    context.fillStyle = '#dff2ff';
    context.font = `400 22px ${MONO}`;
    context.fillText(`GPU 0${g.id}`, g.x + 14, g.y + 30);

    context.fillStyle = 'rgba(130, 206, 255, 0.62)';
    context.font = `400 18px ${MONO}`;
    context.fillText('A100-80G', g.x + 14, g.y + 54);

    // 4x2 micro SM activity indicator squares
    for (let k = 0; k < 8; k += 1) {
      const act = Math.sin(t * 3.4 + g.id * 1.1 + k * 0.7) * 0.5 + 0.5;
      const sx = g.x + 14 + (k % 4) * 30;
      const sy = g.y + 72 + Math.floor(k / 4) * 20;
      context.fillStyle = `rgba(92, 194, 255, ${(0.18 + act * 0.68).toFixed(3)})`;
      context.fillRect(sx, sy, 22, 12);
    }

    // HBM memory bar
    const hbm = 0.82 + 0.08 * Math.sin(t * 1.1 + g.id);
    context.fillStyle = 'rgba(255, 255, 255, 0.08)';
    context.fillRect(g.x + 14, g.y + 126, gW - 28, 8);
    context.fillStyle = 'rgba(104, 206, 255, 0.82)';
    context.fillRect(g.x + 14, g.y + 126, (gW - 28) * hbm, 8);
  });

  // Bottom guarded serving console strip with specular glass bevel & luminous area wave
  const conY = 530;
  glassPanel(context, panelX, conY, panelW, 174, 12, {
    fill: 'rgba(6, 10, 18, 0.86)',
    border: 'rgba(104, 192, 255, 0.26)',
    specular: 'rgba(170, 224, 255, 0.34)',
  });

  context.fillStyle = 'rgba(164, 218, 255, 0.68)';
  context.font = `400 22px ${MONO}`;
  context.fillText('DEEPSEEK-V4.1-FLASH // 1M CTX · FP8 KV · 723/723 TESTS PASS', panelX + 20, conY + 34);

  // Smooth sapphire throughput curve + glowing under-curve fill + riding beacon orb
  const wavePts = [];
  for (let i = 0; i <= 56; i += 1) {
    const f = i / 56;
    const x = panelX + 20 + f * (panelW - 40);
    const y = conY + 122 - (32 + Math.sin(f * 6.5 - t * 2.4) * 18 + Math.cos(f * 13.0 - t * 3.6) * 9);
    wavePts.push([x, y]);
  }
  context.beginPath();
  wavePts.forEach(([x, y], i) => (i === 0 ? context.moveTo(x, y) : context.lineTo(x, y)));
  context.lineTo(panelX + panelW - 20, conY + 136);
  context.lineTo(panelX + 20, conY + 136);
  context.closePath();
  const sArea = context.createLinearGradient(0, conY + 54, 0, conY + 136);
  sArea.addColorStop(0, 'rgba(92, 192, 255, 0.24)');
  sArea.addColorStop(1, 'rgba(92, 192, 255, 0)');
  context.fillStyle = sArea;
  context.fill();

  context.beginPath();
  wavePts.forEach(([x, y], i) => (i === 0 ? context.moveTo(x, y) : context.lineTo(x, y)));
  context.strokeStyle = '#78ceff';
  context.lineWidth = 2.6;
  context.stroke();
  const rideIdx = Math.floor(((t * 0.24) % 1) * (wavePts.length - 1));
  glowOrb(context, wavePts[rideIdx][0], wavePts[rideIdx][1], 16, 'rgba(232, 248, 255, 0.96)', 'rgba(98, 198, 255, 0.5)');

  // Left editorial column
  drawEditorialColumn(context, {
    titleLines: ['vllm-dsf-', 'rearguard'],
    accentIndex: 1,
    titleColor: '#eaf4ff',
    accentColor: '#74c4ff',
    labelColor: 'rgba(166, 214, 255, 0.52)',
    valueColor: '#e5f2ff',
    dividerColor: 'rgba(116, 196, 255, 0.45)',
    specs: [
      ['CLUSTER', '8× A100 SXM4 80G'],
      ['CONTEXT', '1M Tokens · Sparse MLA'],
      ['PARALLEL', 'TP4 · DP2 · EP8'],
      ['GUARD', 'SHA-256 Pinned Launch'],
    ],
  });

  cinemaFinish(context, { vignette: 0.44, border: 'rgba(116, 196, 255, 0.16)' });
}

// ---------------------------------------------------------------------------
// 04 / dsh-plugins — Burnished Gold-Brass Modular Agent Harness Cartridge Bay
// ---------------------------------------------------------------------------
function drawPlugins(context, project, t) {
  const width = BASE_WIDTH;
  const height = BASE_HEIGHT;

  const bg = context.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, '#120e08');
  bg.addColorStop(0.55, '#19130b');
  bg.addColorStop(1, '#090706');
  context.fillStyle = bg;
  context.fillRect(0, 0, width, height);

  const glow = context.createRadialGradient(width * 0.72, height * 0.48, 20, width * 0.72, height * 0.48, width * 0.50);
  glow.addColorStop(0, `rgba(232, 188, 92, ${(0.20 + 0.04 * Math.sin(t * 1.4)).toFixed(3)})`);
  glow.addColorStop(0.55, 'rgba(170, 126, 48, 0.08)');
  glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  context.fillStyle = glow;
  context.fillRect(0, 0, width, height);

  // Right panel: SCULPTURAL TWIN BRUSHED-GOLD PRECISION HARNESS MODULES
  // docked via glowing gold PCB fingers onto the DeepSeek Harness Core Backplane!
  // Zero walls of text — pure Leica / Teenage-Engineering tactile instrument art!
  const rackX = 540;
  const rackY = 104;
  const rackW = 668;

  const focusMix = Math.sin(t * 0.85) * 0.5 + 0.5;
  const f1 = 1 - focusMix;
  const f2 = focusMix;

  const modW = 318;
  const modH = 418;
  const modGap = 32;
  const m1X = rackX;
  const m2X = rackX + modW + modGap;
  const modY = rackY + 8;

  // Helper: Draw a milled brushed-obsidian & anodized-gold precision hardware monolith
  const drawModuleBody = (mx, focus, badgeIdx, title, patchTag) => {
    const lift = -focus * 7;
    const my = modY + lift;

    // Soft warm champagne aura behind the active spotlighted module
    if (focus > 0.15) {
      const aura = context.createRadialGradient(mx + modW * 0.5, my + modH * 0.45, 24, mx + modW * 0.5, my + modH * 0.45, modW * 0.78);
      aura.addColorStop(0, `rgba(242, 198, 106, ${(focus * 0.16).toFixed(3)})`);
      aura.addColorStop(1, 'rgba(242, 198, 106, 0)');
      context.fillStyle = aura;
      context.fillRect(mx - 40, my - 40, modW + 80, modH + 80);
    }

    // Milled metallic cartridge housing
    const bodyGrad = context.createLinearGradient(mx, my, mx + modW, my + modH);
    bodyGrad.addColorStop(0, `rgba(${Math.round(30 + focus * 14)}, ${Math.round(24 + focus * 11)}, ${Math.round(16 + focus * 6)}, 0.96)`);
    bodyGrad.addColorStop(1, 'rgba(13, 10, 8, 0.96)');
    glassPanel(context, mx, my, modW, modH, 16, {
      fill: bodyGrad,
      border: `rgba(242, 200, 112, ${(0.24 + focus * 0.56).toFixed(3)})`,
      specular: `rgba(255, 232, 174, ${(0.28 + focus * 0.48).toFixed(3)})`,
      lineWidth: 1.6 + focus * 0.7,
    });

    // Precision top slot index & glowing amber jewel LED
    context.fillStyle = 'rgba(242, 204, 122, 0.54)';
    context.font = `400 18px ${MONO}`;
    context.fillText(`BUNDLE ${badgeIdx}`, mx + 22, my + 32);

    const ledX = mx + modW - 26;
    const ledY = my + 26;
    glowOrb(context, ledX, ledY, 14, `rgba(255, 236, 178, ${(0.55 + focus * 0.45).toFixed(3)})`, `rgba(240, 190, 88, ${(0.25 + focus * 0.4).toFixed(3)})`);
    context.beginPath();
    context.arc(ledX, ledY, 4.2, 0, Math.PI * 2);
    context.fillStyle = focus > 0.4 ? '#fff2cc' : 'rgba(232, 188, 98, 0.65)';
    context.fill();

    // Recessed dark sapphire-glass optical instrument aperture
    const winX = mx + 20;
    const winY = my + 50;
    const winW = modW - 40;
    const winH = 248;
    roundRect(context, winX, winY, winW, winH, 11);
    const winGrad = context.createRadialGradient(winX + winW * 0.5, winY + winH * 0.45, 10, winX + winW * 0.5, winY + winH * 0.5, winW * 0.72);
    winGrad.addColorStop(0, 'rgba(22, 18, 13, 0.96)');
    winGrad.addColorStop(1, 'rgba(7, 6, 5, 0.98)');
    context.fillStyle = winGrad;
    context.fill();
    context.strokeStyle = 'rgba(240, 198, 112, 0.22)';
    context.lineWidth = 1.2;
    context.stroke();

    // Engraved minimalist nameplate below the optical aperture
    context.fillStyle = '#fcf4e4';
    context.font = `400 24px ${MONO}`;
    context.fillText(title, mx + 22, my + 334);

    context.fillStyle = `rgba(238, 202, 132, ${(0.48 + focus * 0.32).toFixed(3)})`;
    context.font = `400 17px ${MONO}`;
    context.fillText(patchTag, mx + 22, my + 362);

    // 6 precision gold-plated PCB edge-connector fingers along the bottom
    const pinCount = 6;
    const pinSpan = modW - 64;
    const pinStep = pinSpan / (pinCount - 1);
    const pinBottomY = my + modH - 22;
    for (let p = 0; p < pinCount; p += 1) {
      const px = mx + 32 + p * pinStep - 8;
      const pWave = Math.sin(t * 2.6 - p * 0.55) * 0.5 + 0.5;
      roundRect(context, px, pinBottomY, 16, 14, 3);
      context.fillStyle = `rgba(246, 208, 122, ${(0.34 + focus * 0.42 + pWave * 0.22).toFixed(3)})`;
      context.fill();
    }

    return { my, winX, winY, winW, winH };
  };

  // --- MODULE 01: session-title-template (Swiss Typographic Alignment Viewfinder) ---
  const m1 = drawModuleBody(m1X, f1, '01', 'session-title-template', 'cordis.patch.yml · CJK + vocab');
  {
    const { winX, winY, winW, winH } = m1;
    // Swiss typographic baseline & golden-ratio column hairlines
    context.strokeStyle = 'rgba(242, 202, 118, 0.08)';
    context.lineWidth = 1;
    for (let gy = winY + 34; gy < winY + winH - 20; gy += 36) {
      context.beginPath(); context.moveTo(winX + 14, gy); context.lineTo(winX + winW - 14, gy); context.stroke();
    }
    for (let gx = winX + 44; gx < winX + winW - 20; gx += 46) {
      context.beginPath(); context.moveTo(gx, winY + 14); context.lineTo(gx, winY + winH - 14); context.stroke();
    }

    // Sweeping vertical golden vernier alignment laser
    const scanP = (Math.sin(t * 1.15) * 0.5 + 0.5);
    const calX = winX + 28 + scanP * (winW - 56);
    const beam = context.createLinearGradient(calX - 24, 0, calX + 24, 0);
    beam.addColorStop(0, 'rgba(246, 208, 122, 0)');
    beam.addColorStop(0.5, 'rgba(246, 208, 122, 0.16)');
    beam.addColorStop(1, 'rgba(246, 208, 122, 0)');
    context.fillStyle = beam;
    context.fillRect(calX - 24, winY + 12, 48, winH - 24);
    context.strokeStyle = 'rgba(255, 224, 148, 0.58)';
    context.lineWidth = 1.2;
    context.beginPath(); context.moveTo(calX, winY + 16); context.lineTo(calX, winY + winH - 16); context.stroke();

    // Sculptural animated typographic template bars (prefix badge + CJK spacing cadence)
    const tags = ['feat', 'fix', 'docs'];
    const rowY0 = winY + 48;
    tags.forEach((tag, ri) => {
      const ry = rowY0 + ri * 62;
      const isLit = ri === Math.floor((t * 0.65) % 3);
      // Preset prefix capsule
      roundRect(context, winX + 22, ry, 62, 30, 6);
      context.fillStyle = isLit ? 'rgba(244, 200, 108, 0.24)' : 'rgba(244, 200, 108, 0.08)';
      context.fill();
      context.strokeStyle = isLit ? 'rgba(255, 224, 148, 0.85)' : 'rgba(240, 198, 112, 0.24)';
      context.lineWidth = isLit ? 1.5 : 1;
      context.stroke();
      context.fillStyle = isLit ? '#fff0c4' : 'rgba(240, 204, 134, 0.62)';
      context.font = `400 18px ${MONO}`;
      context.fillText(tag, winX + 36, ry + 21);

      // Rhythmic golden-ratio CJK / Latin spacing alignment glyphs
      const segs = [44, 14, 58, 22];
      let sx = winX + 98;
      segs.forEach((sw, si) => {
        const breath = isLit ? (0.65 + 0.35 * Math.sin(t * 2.8 + si * 0.9)) : 0.26;
        roundRect(context, sx, ry + 9, sw, 12, 4);
        context.fillStyle = si % 2 === 1
          ? `rgba(255, 232, 170, ${(breath * 0.95).toFixed(3)})`
          : `rgba(238, 194, 106, ${(breath * 0.62).toFixed(3)})`;
        context.fill();
        sx += sw + 9;
      });
    });

    glowOrb(context, calX, rowY0 + 15 + Math.floor((t * 0.65) % 3) * 62, 16, 'rgba(255, 246, 214, 0.95)', 'rgba(244, 196, 102, 0.45)');
  }

  // --- MODULE 02: session-video-intake (Optical Capability Prism & Storyboard Synthesizer) ---
  const m2 = drawModuleBody(m2X, f2, '02', 'session-video-intake', 'dsh.bundle.patch · video / frames');
  {
    const { winX, winY, winW, winH } = m2;
    const pcx = winX + winW * 0.44;
    const pcy = winY + winH * 0.44;

    // Incoming coherent cinema light beam entering the left facet of the optical prism
    const inGrad = context.createLinearGradient(winX + 16, pcy, pcx - 24, pcy);
    inGrad.addColorStop(0, 'rgba(255, 236, 184, 0.12)');
    inGrad.addColorStop(1, 'rgba(255, 236, 184, 0.88)');
    context.strokeStyle = inGrad;
    context.lineWidth = 3;
    context.beginPath();
    context.moveTo(winX + 16, pcy);
    context.lineTo(pcx - 26, pcy);
    context.stroke();

    // Moving light photon entering the prism
    const inP = (t * 0.8) % 1;
    glowOrb(context, winX + 16 + inP * (pcx - 42 - winX), pcy, 12, 'rgba(255, 248, 224, 0.96)', 'rgba(244, 196, 102, 0.45)');

    // Two adaptive outgoing optical routing beams (upper: native video_url, lower: storyboard frames)
    const routeMix = Math.sin(t * 0.95) * 0.5 + 0.5;
    const upperY = winY + 52;
    const lowerY = winY + 156;

    // Upper bypass optical arc (native video_url)
    context.strokeStyle = `rgba(255, 226, 152, ${(0.18 + (1 - routeMix) * 0.68).toFixed(3)})`;
    context.lineWidth = 1.6 + (1 - routeMix) * 1.4;
    context.beginPath();
    context.moveTo(pcx + 22, pcy - 8);
    context.quadraticCurveTo(pcx + 62, upperY, winX + winW - 24, upperY);
    context.stroke();
    context.fillStyle = `rgba(255, 232, 174, ${(0.36 + (1 - routeMix) * 0.58).toFixed(3)})`;
    context.font = `400 16px ${MONO}`;
    context.fillText('video_url', winX + winW - 92, upperY - 10);

    // Lower refractive beam feeding the 4-frame cinema storyboard strip
    context.strokeStyle = `rgba(244, 198, 106, ${(0.18 + routeMix * 0.68).toFixed(3)})`;
    context.lineWidth = 1.6 + routeMix * 1.4;
    context.beginPath();
    context.moveTo(pcx + 22, pcy + 8);
    context.quadraticCurveTo(pcx + 56, lowerY - 12, winX + winW - 34, lowerY);
    context.stroke();

    // Central luminous optical capability prism (sculptural faceted diamond)
    const pr = 34;
    context.beginPath();
    context.moveTo(pcx, pcy - pr);
    context.lineTo(pcx + pr * 0.92, pcy);
    context.lineTo(pcx, pcy + pr);
    context.lineTo(pcx - pr * 0.92, pcy);
    context.closePath();
    const pFill = context.createLinearGradient(pcx - pr, pcy - pr, pcx + pr, pcy + pr);
    pFill.addColorStop(0, 'rgba(255, 232, 168, 0.34)');
    pFill.addColorStop(0.5, 'rgba(232, 182, 86, 0.14)');
    pFill.addColorStop(1, 'rgba(255, 224, 146, 0.28)');
    context.fillStyle = pFill;
    context.fill();
    context.strokeStyle = 'rgba(255, 228, 160, 0.85)';
    context.lineWidth = 1.8;
    context.stroke();
    glowOrb(context, pcx, pcy, 22, 'rgba(255, 246, 218, 0.85)', 'rgba(240, 192, 92, 0.32)');

    // 4-frame illuminated miniature storyboard contact sheet along bottom of aperture!
    const sbY = winY + 178;
    const sbW = 54;
    const sbH = 44;
    const sbGap = 11;
    const sbStart = winX + (winW - (sbW * 4 + sbGap * 3)) * 0.5;
    const activeFrame = (t * 1.5) % 4;
    for (let fi = 0; fi < 4; fi += 1) {
      const fx = sbStart + fi * (sbW + sbGap);
      const dist = Math.min(Math.abs(fi - activeFrame), 4 - Math.abs(fi - activeFrame));
      const lit = Math.exp(-(dist * dist) * 1.8) * (0.35 + routeMix * 0.65);
      roundRect(context, fx, sbY, sbW, sbH, 5);
      context.fillStyle = `rgba(${Math.round(28 + lit * 44)}, ${Math.round(22 + lit * 34)}, ${Math.round(14 + lit * 14)}, 0.94)`;
      context.fill();
      context.strokeStyle = `rgba(250, 212, 126, ${(0.24 + lit * 0.68).toFixed(3)})`;
      context.lineWidth = 1.2 + lit * 0.6;
      context.stroke();

      // Tiny abstract scene horizon & motion arc inside each storyboard thumbnail
      context.strokeStyle = `rgba(255, 234, 178, ${(0.26 + lit * 0.64).toFixed(3)})`;
      context.lineWidth = 1.4;
      context.beginPath();
      context.moveTo(fx + 7, sbY + 29 - fi * 2);
      context.quadraticCurveTo(fx + sbW * 0.5, sbY + 16 + Math.sin(t * 2 + fi) * 4, fx + sbW - 7, sbY + 26 + fi * 1.5);
      context.stroke();
    }
  }

  // --- Sculptural Bottom DSH Core Docking Backplane Spine ----------------
  const dockY = 556;
  const dockH = 148;
  glassPanel(context, rackX, dockY, rackW, dockH, 14, {
    fill: 'rgba(13, 10, 7, 0.90)',
    border: 'rgba(240, 198, 108, 0.30)',
    specular: 'rgba(255, 228, 166, 0.38)',
  });

  // Glowing vertical power/data traces descending from both docked modules into the DSH Core bus!
  const coreX = rackX + rackW * 0.5;
  const coreY = dockY + 46;
  const traceStarts = [m1X + modW * 0.5, m2X + modW * 0.5];
  traceStarts.forEach((tx, idx) => {
    const startY = modY + modH - (idx === 0 ? f1 : f2) * 7;
    context.strokeStyle = 'rgba(244, 202, 114, 0.34)';
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(tx, startY);
    context.lineTo(tx, coreY);
    context.lineTo(coreX, coreY);
    context.stroke();

    const p = (t * 0.65 + idx * 0.5) % 1;
    const leg1 = coreY - startY;
    const leg2 = Math.abs(coreX - tx);
    const total = leg1 + leg2;
    const d = p * total;
    const px = d < leg1 ? tx : tx + Math.sign(coreX - tx) * (d - leg1);
    const py = d < leg1 ? startY + d : coreY;
    glowOrb(context, px, py, 13, 'rgba(255, 246, 214, 0.96)', 'rgba(244, 198, 104, 0.5)');
  });

  // Central pulsing DSH CORE gold diamond emblem
  glowOrb(context, coreX, coreY, 26, 'rgba(255, 240, 194, 0.55)', 'rgba(238, 190, 92, 0.22)');
  context.beginPath();
  context.moveTo(coreX, coreY - 14);
  context.lineTo(coreX + 16, coreY);
  context.lineTo(coreX, coreY + 14);
  context.lineTo(coreX - 16, coreY);
  context.closePath();
  context.fillStyle = '#f5cb70';
  context.fill();

  context.textAlign = 'center';
  context.fillStyle = 'rgba(248, 218, 152, 0.72)';
  context.font = `400 20px ${MONO}`;
  context.fillText('DSH CORE  //  INSTALL_BUNDLE · ZERO SHARED RUNTIME · PER-PLUGIN RELEASE', coreX, dockY + 86);
  context.textAlign = 'left';

  // Left editorial column
  drawEditorialColumn(context, {
    titleLines: ['dsh-', 'plugins'],
    accentIndex: 1,
    titleColor: '#fbf3e4',
    accentColor: '#ecc066',
    labelColor: 'rgba(242, 214, 154, 0.52)',
    valueColor: '#f8eedc',
    dividerColor: 'rgba(236, 192, 102, 0.45)',
    specs: [
      ['FORMAT', 'Self-Contained Bundles'],
      ['PATCH', 'dsh.bundle.patch'],
      ['INSTALL', 'plugin_manager CLI'],
      ['RELEASE', 'Per-Plugin Tags'],
    ],
  });

  cinemaFinish(context, { vignette: 0.44, border: 'rgba(238, 196, 106, 0.16)' });
}

// ---------------------------------------------------------------------------
// 07 / Speckle-Transformer — Laser Cyan Scattering Imaging & Non-Local SpT-UNet
// ---------------------------------------------------------------------------
function drawSpeckleOptics(context, project, t) {
  const width = BASE_WIDTH;
  const height = BASE_HEIGHT;

  const bg = context.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, '#051014');
  bg.addColorStop(0.55, '#091b22');
  bg.addColorStop(1, '#04080b');
  context.fillStyle = bg;
  context.fillRect(0, 0, width, height);

  const glow = context.createRadialGradient(width * 0.72, height * 0.48, 20, width * 0.72, height * 0.48, width * 0.50);
  glow.addColorStop(0, `rgba(66, 226, 216, ${(0.20 + 0.05 * Math.sin(t * 1.4)).toFixed(3)})`);
  glow.addColorStop(0.55, 'rgba(30, 140, 148, 0.09)');
  glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  context.fillStyle = glow;
  context.fillRect(0, 0, width, height);

  // Right optical reconstruction pipeline: Speckle Field -> SpT-UNet Attention -> Reconstructed Target
  const stageX = 540;
  const stageY = 104;
  const stageW = 668;

  // Box 1: High-resolution 22x22 coherent laser speckle interference field inside optical aperture
  const b1x = stageX;
  const b1y = stageY + 10;
  const boxS = 228;
  glassPanel(context, b1x, b1y, boxS, boxS, 12, {
    fill: 'rgba(5, 14, 18, 0.94)',
    border: 'rgba(84, 228, 218, 0.36)',
    specular: 'rgba(156, 252, 244, 0.32)',
  });

  const cell = 9;
  const nGrid = SPECKLE_N;
  const pad1 = (boxS - nGrid * cell) * 0.5;
  const cellDraw = cell - 1.5;
  const t1 = t * 0.85;
  const t2 = t * 0.65;
  const t3 = t * 0.45;
  for (let r = 0; r < nGrid; r += 1) {
    const ry = b1y + pad1 + r * cell;
    const rowOff = r * nGrid;
    const r21 = r * 2.1 + t1;
    const r13 = -r * 1.3 - t2;
    for (let c = 0; c < nGrid; c += 1) {
      const ap = SPECKLE_AP[rowOff + c];
      const s1 = Math.sin(c * 1.4 + r21);
      const s2 = Math.cos(c * 2.5 + r13);
      const s3 = Math.sin((c + r) * 1.7 + Math.cos(c * r * 0.28 + t3));
      const base = (s1 * s2 + s3 * 0.65 + 0.85) * 0.4;
      const inten = base > 0 ? (base * base) * ap : 0;
      const alpha = 0.10 + inten * 0.88;
      context.fillStyle = `rgba(${(48 + inten * 195) | 0},${(182 + inten * 73) | 0},${(178 + inten * 76) | 0},${alpha.toFixed(2)})`;
      context.fillRect(b1x + pad1 + c * cell, ry, cellDraw, cellDraw);
    }
  }
  context.fillStyle = 'rgba(148, 236, 230, 0.65)';
  context.font = `400 18px ${MONO}`;
  context.fillText('RAW DIFFUSER SPECKLE', b1x + 18, b1y + boxS + 26);

  // Center Stage: Non-Local Multi-Head Self-Attention Transformer Bridge
  const midX = b1x + boxS + 26;
  const midW = 160;
  glassPanel(context, midX, b1y + 24, midW, boxS - 48, 12, {
    fill: 'rgba(10, 28, 36, 0.90)',
    border: 'rgba(92, 236, 224, 0.48)',
    specular: 'rgba(176, 255, 248, 0.38)',
  });

  for (let i = 0; i < 6; i += 1) {
    const yL = b1y + 48 + i * 26;
    const targetIdx = (i * 2 + 1) % 6;
    const yR = b1y + 48 + targetIdx * 26;
    const pulse = Math.sin(t * 2.6 + i * 1.1) * 0.5 + 0.5;
    context.strokeStyle = `rgba(116, 248, 236, ${(0.20 + pulse * 0.62).toFixed(3)})`;
    context.lineWidth = 1.4 + pulse * 1.1;
    context.beginPath();
    context.moveTo(midX + 18, yL);
    context.bezierCurveTo(midX + midW * 0.5, yL, midX + midW * 0.5, yR, midX + midW - 18, yR);
    context.stroke();

    const ap = (t * 0.62 + i * 0.17) % 1;
    const inv = 1 - ap;
    const ax = inv * inv * inv * (midX + 18) + 3 * inv * inv * ap * (midX + midW * 0.5) + 3 * inv * ap * ap * (midX + midW * 0.5) + ap * ap * ap * (midX + midW - 18);
    const ay = inv * inv * inv * yL + 3 * inv * inv * ap * yL + 3 * inv * ap * ap * yR + ap * ap * ap * yR;
    glowOrb(context, ax, ay, 8, 'rgba(220, 255, 252, 0.95)', 'rgba(92, 240, 228, 0.42)');
  }
  context.textAlign = 'center';
  context.fillStyle = '#c8fff9';
  context.font = `400 21px ${MONO}`;
  context.fillText('SpT-UNet', midX + midW * 0.5, b1y + boxS + 26);
  context.textAlign = 'left';

  // Box 3: Crisp reconstructed non-local wavefront contour target
  const b3x = midX + midW + 26;
  roundRect(context, b3x, b1y, boxS, boxS, 12);
  context.fillStyle = 'rgba(5, 14, 18, 0.92)';
  context.fill();
  context.strokeStyle = 'rgba(116, 248, 236, 0.55)';
  context.lineWidth = 1.8;
  context.stroke();

  const rcx = b3x + boxS * 0.5;
  const rcy = b1y + boxS * 0.5;
  // Concentric reconstructed geometric wavefront & clean anatomical silhouette contours
  for (let ring = 1; ring <= 5; ring += 1) {
    const rr = ring * 18 + Math.sin(t * 1.6 - ring * 0.6) * 2.2;
    context.strokeStyle = `rgba(118, 248, 238, ${(0.72 - ring * 0.11).toFixed(3)})`;
    context.lineWidth = 2.0;
    context.beginPath();
    context.ellipse(rcx, rcy, rr * 0.86, rr * 1.05, 0, 0, Math.PI * 2);
    context.stroke();
  }
  // Crisp reconstructed inner cross-reticle & phase lock dot
  const lockGrad = context.createRadialGradient(rcx, rcy, 2, rcx, rcy, 38);
  lockGrad.addColorStop(0, 'rgba(218, 255, 252, 0.95)');
  lockGrad.addColorStop(0.5, 'rgba(72, 232, 220, 0.35)');
  lockGrad.addColorStop(1, 'rgba(72, 232, 220, 0)');
  context.fillStyle = lockGrad;
  context.beginPath();
  context.arc(rcx, rcy, 38, 0, Math.PI * 2);
  context.fill();

  context.fillStyle = 'rgba(148, 236, 230, 0.72)';
  context.font = `400 18px ${MONO}`;
  context.fillText('RECONSTRUCTED TARGET', b3x + 22, b1y + boxS + 26);

  // Bottom Optical Correlation Telemetry Strip
  const metY = 438;
  roundRect(context, stageX, metY, stageW, 266, 12);
  context.fillStyle = 'rgba(5, 13, 17, 0.84)';
  context.fill();
  context.strokeStyle = 'rgba(84, 228, 218, 0.24)';
  context.lineWidth = 1.5;
  context.stroke();

  context.fillStyle = 'rgba(154, 242, 234, 0.72)';
  context.font = `400 22px ${MONO}`;
  context.fillText('NON-LOCAL CORRELATION // MEMORY EFFECT EXTENSION', stageX + 22, metY + 36);

  // Dual animated optical MTF curves (SpT-UNet vs traditional local CNN)
  const plotX = stageX + 26;
  const plotW = stageW - 52;
  const plotBase = metY + 210;
  // Traditional CNN baseline (dashed dim)
  context.save();
  context.setLineDash([6, 6]);
  context.strokeStyle = 'rgba(160, 192, 198, 0.36)';
  context.lineWidth = 2;
  context.beginPath();
  for (let i = 0; i <= 40; i += 1) {
    const f = i / 40;
    const x = plotX + f * plotW;
    const y = plotBase - Math.exp(-f * 3.1) * 118;
    if (i === 0) context.moveTo(x, y); else context.lineTo(x, y);
  }
  context.stroke();
  context.restore();

  // SpT-UNet high-generalization non-local curve + glowing cyan area fill + verified metrics
  const sptPts = [];
  for (let i = 0; i <= 48; i += 1) {
    const f = i / 48;
    const x = plotX + f * plotW;
    const wave = Math.sin(f * 5.0 - t * 1.8) * 4;
    const y = plotBase - (Math.exp(-f * 1.15) * 136 + wave);
    sptPts.push([x, y]);
  }
  context.beginPath();
  sptPts.forEach(([x, y], i) => (i === 0 ? context.moveTo(x, y) : context.lineTo(x, y)));
  context.lineTo(plotX + plotW, plotBase);
  context.lineTo(plotX, plotBase);
  context.closePath();
  const cArea = context.createLinearGradient(0, metY + 60, 0, plotBase);
  cArea.addColorStop(0, 'rgba(92, 240, 228, 0.22)');
  cArea.addColorStop(1, 'rgba(92, 240, 228, 0)');
  context.fillStyle = cArea;
  context.fill();

  context.strokeStyle = '#62f6ea';
  context.lineWidth = 3;
  context.beginPath();
  sptPts.forEach(([x, y], i) => (i === 0 ? context.moveTo(x, y) : context.lineTo(x, y)));
  context.stroke();

  context.fillStyle = 'rgba(136, 248, 240, 0.9)';
  context.font = `400 20px ${MONO}`;
  context.fillText('SpT-UNet · PCC > 0.989 · SSIM > 0.950', plotX + plotW - 356, metY + 78);
  context.fillStyle = 'rgba(160, 192, 198, 0.52)';
  context.fillText('LOCAL CNN BASELINE', plotX + plotW - 220, metY + 188);

  // Left editorial column
  drawEditorialColumn(context, {
    titleLines: ['Speckle-', 'Transformer'],
    accentIndex: 1,
    titleColor: '#e6faf8',
    accentColor: '#5eece0',
    labelColor: 'rgba(154, 236, 228, 0.52)',
    valueColor: '#e2f8f6',
    dividerColor: 'rgba(94, 236, 224, 0.48)',
    specs: [
      ['JOURNAL', 'Opto-Electronic Adv.'],
      ['YEAR', '2023 · Vol. 6 (2)'],
      ['MODEL', 'SpT-UNet Architecture'],
      ['AUTHORS', 'Y. Wang, H. Wang, M. Gu'],
    ],
  });

  cinemaFinish(context, { vignette: 0.44, border: 'rgba(94, 236, 224, 0.16)' });
}

// ---------------------------------------------------------------------------
// 08 / Aberration-PRDCNN — Prismatic Amethyst Zernike Wavefront Compensation
// ---------------------------------------------------------------------------
function drawAberrationOptics(context, project, t) {
  const width = BASE_WIDTH;
  const height = BASE_HEIGHT;

  const bg = context.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, '#0f0816');
  bg.addColorStop(0.55, '#180d24');
  bg.addColorStop(1, '#08050c');
  context.fillStyle = bg;
  context.fillRect(0, 0, width, height);

  const glow = context.createRadialGradient(width * 0.72, height * 0.46, 20, width * 0.72, height * 0.46, width * 0.52);
  glow.addColorStop(0, `rgba(212, 122, 255, ${(0.20 + 0.05 * Math.sin(t * 1.35)).toFixed(3)})`);
  glow.addColorStop(0.55, 'rgba(138, 66, 188, 0.09)');
  glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  context.fillStyle = glow;
  context.fillRect(0, 0, width, height);

  // Smooth continuous aberration-compensation cycle (0 = distorted -> 1 = diffraction-limited!)
  const compCycle = Math.sin(t * 0.95) * 0.5 + 0.5;
  const residual = 1.0 - compCycle * 0.88;

  const stageX = 540;
  const stageY = 104;
  const stageW = 668;

  // Left Pupil Disc: Distorted Wavefront Interferogram Fringe Field
  const discR = 124;
  const p1x = stageX + 148;
  const p1y = stageY + 148;
  context.save();
  context.beginPath();
  context.arc(p1x, p1y, discR, 0, Math.PI * 2);
  context.fillStyle = 'rgba(14, 7, 22, 0.94)';
  context.fill();
  context.strokeStyle = 'rgba(214, 134, 255, 0.45)';
  context.lineWidth = 1.8;
  context.stroke();
  context.clip();

  // Optical reticle crosshairs inside Pupil Wavefront disc
  context.strokeStyle = 'rgba(218, 148, 255, 0.14)';
  context.lineWidth = 1;
  context.beginPath();
  context.moveTo(p1x - discR, p1y); context.lineTo(p1x + discR, p1y);
  context.moveTo(p1x, p1y - discR); context.lineTo(p1x, p1y + discR);
  context.stroke();

  // Animated Zernike phase contours morphing as aberration is compensated
  for (let k = -6; k <= 6; k += 1) {
    context.beginPath();
    for (let s = 0; s <= 40; s += 1) {
      const f = (s / 40) * 2 - 1;
      const x = p1x + f * discR;
      const coma = (f * f * f - f) * 44 * residual;
      const astig = (f * f - 0.5) * 26 * residual;
      const y = p1y + k * 24 + coma + astig + Math.sin(f * 3.0 + t * 1.4) * 8 * residual;
      if (s === 0) context.moveTo(x, y); else context.lineTo(x, y);
    }
    context.strokeStyle = `rgba(218, 134, 255, ${(0.24 + (1 - Math.abs(k) / 7) * 0.56).toFixed(3)})`;
    context.lineWidth = 2.0;
    context.stroke();
  }
  context.restore();

  context.textAlign = 'center';
  context.fillStyle = 'rgba(222, 174, 255, 0.68)';
  context.font = `400 18px ${MONO}`;
  context.fillText('PUPIL WAVEFRONT PHASE', p1x, p1y + discR + 28);

  // Right Focal Plane Disc: Aberrated PSF tightening smoothly into a sharp Airy Disc!
  const p2x = stageX + stageW - 148;
  const p2y = p1y;
  context.beginPath();
  context.arc(p2x, p2y, discR, 0, Math.PI * 2);
  context.fillStyle = 'rgba(12, 6, 18, 0.94)';
  context.fill();
  context.strokeStyle = 'rgba(214, 134, 255, 0.45)';
  context.lineWidth = 1.8;
  context.stroke();

  // Animated PSF rings converging from asymmetrical blur to crisp diffraction-limited spot
  for (let ring = 4; ring >= 1; ring -= 1) {
    const spread = 14 + ring * (10 + residual * 18);
    const skewX = residual * ring * 6.5;
    const skewY = -residual * ring * 3.5;
    context.strokeStyle = `rgba(224, 146, 255, ${(0.18 + (5 - ring) * 0.14).toFixed(3)})`;
    context.lineWidth = 2.2 - ring * 0.25;
    context.beginPath();
    context.ellipse(p2x + skewX, p2y + skewY, spread, spread * (1.0 - residual * 0.22), 0.35, 0, Math.PI * 2);
    context.stroke();
  }
  const coreR = 14 + residual * 26;
  const psfGrad = context.createRadialGradient(p2x, p2y, 1, p2x, p2y, coreR * 1.8);
  psfGrad.addColorStop(0, `rgba(255, 240, 255, ${(0.55 + compCycle * 0.45).toFixed(3)})`);
  psfGrad.addColorStop(0.35, `rgba(218, 128, 255, ${(0.45 + compCycle * 0.35).toFixed(3)})`);
  psfGrad.addColorStop(1, 'rgba(218, 128, 255, 0)');
  context.fillStyle = psfGrad;
  context.beginPath();
  context.arc(p2x, p2y, coreR * 1.8, 0, Math.PI * 2);
  context.fill();

  const strehl = (0.42 + compCycle * 0.54).toFixed(2);
  context.fillStyle = 'rgba(232, 184, 255, 0.78)';
  context.fillText(`FOCAL PSF · STREHL ${strehl}`, p2x, p2y + discR + 28);
  context.textAlign = 'left';

  // Bottom Zernike Mode Spectrum (Z4..Z15) damping down cleanly under PRDCNN feedback
  const zY = 436;
  roundRect(context, stageX, zY, stageW, 268, 12);
  context.fillStyle = 'rgba(11, 6, 17, 0.86)';
  context.fill();
  context.strokeStyle = 'rgba(214, 134, 255, 0.26)';
  context.lineWidth = 1.5;
  context.stroke();

  context.fillStyle = 'rgba(228, 178, 255, 0.72)';
  context.font = `400 22px ${MONO}`;
  const rmsText = (0.34 * residual + 0.04).toFixed(2);
  context.fillText(`ZERNIKE MODE COEFFICIENTS (Z4..Z15) // RMS ${rmsText}λ`, stageX + 22, zY + 36);

  const modes = [0.78, -0.62, 0.92, -0.48, 0.66, -0.74, 0.52, -0.38, 0.44, -0.56, 0.34, -0.28];
  const zeroY = zY + 138;
  context.strokeStyle = 'rgba(218, 152, 255, 0.24)';
  context.lineWidth = 1;
  context.beginPath();
  context.moveTo(stageX + 24, zeroY);
  context.lineTo(stageX + stageW - 24, zeroY);
  context.stroke();

  const barStep = (stageW - 64) / modes.length;
  modes.forEach((amp, i) => {
    const val = amp * (0.12 + residual * 0.88) + Math.sin(t * 2.2 + i) * 0.05;
    const h = val * 74;
    const bx = stageX + 34 + i * barStep;
    context.fillStyle = val >= 0 ? 'rgba(216, 128, 255, 0.84)' : 'rgba(132, 166, 255, 0.78)';
    if (h >= 0) context.fillRect(bx, zeroY - h, barStep * 0.58, h);
    else context.fillRect(bx, zeroY, barStep * 0.58, -h);

    context.fillStyle = 'rgba(218, 184, 240, 0.56)';
    context.font = `400 16px ${MONO}`;
    context.fillText(`Z${i + 4}`, bx + 2, zY + 222);
  });

  // Left editorial column
  drawEditorialColumn(context, {
    titleLines: ['Aberration-', 'PRDCNN'],
    accentIndex: 1,
    titleColor: '#f8ecff',
    accentColor: '#d682ff',
    labelColor: 'rgba(222, 174, 255, 0.52)',
    valueColor: '#f3e6ff',
    dividerColor: 'rgba(214, 130, 255, 0.48)',
    specs: [
      ['JOURNAL', 'Journal of Microscopy'],
      ['YEAR', '2022 · Vol. 286 (1)'],
      ['METHOD', 'Self-Attention PRDCNN'],
      ['AUTHORS', 'Y. Wang, H. Wang, M. Gu'],
    ],
  });

  cinemaFinish(context, { vignette: 0.44, border: 'rgba(214, 130, 255, 0.16)' });
}

// ---------------------------------------------------------------------------
// 05 / agent-recipes — Brushed Champagne-Bronze Multi-Client Sync Architecture
// ---------------------------------------------------------------------------
function drawAgentRecipes(context, project, t) {
  const width = BASE_WIDTH;
  const height = BASE_HEIGHT;

  const bg = context.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, '#120f0d');
  bg.addColorStop(0.55, '#1a1511');
  bg.addColorStop(1, '#090707');
  context.fillStyle = bg;
  context.fillRect(0, 0, width, height);

  const glow = context.createRadialGradient(width * 0.70, height * 0.46, 24, width * 0.70, height * 0.46, width * 0.52);
  glow.addColorStop(0, `rgba(226, 186, 142, ${(0.20 + 0.04 * Math.sin(t * 1.25)).toFixed(3)})`);
  glow.addColorStop(0.55, 'rgba(156, 118, 82, 0.08)');
  glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  context.fillStyle = glow;
  context.fillRect(0, 0, width, height);

  // Right panel: Source manifests -> animated braided sync bus -> 4 AI client terminals
  const stageX = 540;
  const stageY = 104;
  const stageW = 668;

  const sources = [
    { name: 'AGENTS.md', sub: 'GLOBAL RULES', sha: 'HEAD · SYNC', y: stageY + 26 },
    { name: 'skills.json', sub: 'PINNED REFS', sha: 'SHA-256 LOCK', y: stageY + 158 },
    { name: 'mcps.json', sub: 'MCP SERVERS', sha: 'LOCAL CREDS', y: stageY + 290 },
  ];
  const clients = [
    { name: 'Codex CLI', tag: 'RULES + SKILLS', y: stageY + 12 },
    { name: 'Claude Code', tag: 'SKILLS + MCP', y: stageY + 114 },
    { name: 'DSH Harness', tag: 'BUNDLES + MCP', y: stageY + 216 },
    { name: 'Cursor IDE', tag: 'RULES + TOOLS', y: stageY + 318 },
  ];

  const srcW = 216;
  const srcH = 104;
  const dstX = stageX + 430;
  const dstW = 238;
  const dstH = 84;

  // Draw braided Bezier sync cables + glowing moving sync packets
  const evalCubic = (x0, y0, cx1, cy1, cx2, cy2, x1, y1, p) => {
    const i = 1 - p;
    return [
      i * i * i * x0 + 3 * i * i * p * cx1 + 3 * i * p * p * cx2 + p * p * p * x1,
      i * i * i * y0 + 3 * i * i * p * cy1 + 3 * i * p * p * cy2 + p * p * p * y1,
    ];
  };

  const routes = [
    [0, 0], [0, 1], [0, 2], [0, 3],
    [1, 0], [1, 1], [1, 2],
    [2, 1], [2, 2], [2, 3],
  ];
  routes.forEach(([si, di], idx) => {
    const x0 = stageX + srcW;
    const y0 = sources[si].y + srcH * 0.5;
    const x1 = dstX;
    const y1 = clients[di].y + dstH * 0.5;
    const mx = (x0 + x1) * 0.5;

    context.strokeStyle = 'rgba(232, 196, 156, 0.16)';
    context.lineWidth = 1.6;
    context.beginPath();
    context.moveTo(x0, y0);
    context.bezierCurveTo(mx, y0, mx, y1, x1, y1);
    context.stroke();

    const head = (t * 0.42 + idx * 0.19) % 1;
    for (let s = 0; s < 5; s += 1) {
      const p = head - s * 0.028;
      if (p < 0 || p > 1) continue;
      const [px, py] = evalCubic(x0, y0, mx, y0, mx, y1, x1, y1, p);
      const a = (1 - s / 5) * 0.92;
      glowOrb(context, px, py, 9.5 - s * 1.3, `rgba(255, 242, 218, ${a.toFixed(3)})`, `rgba(226, 182, 132, ${(a * 0.45).toFixed(3)})`);
    }
  });

  // Render source manifest cards
  sources.forEach((s, idx) => {
    const pulse = Math.sin(t * 1.8 - idx * 0.9) * 0.5 + 0.5;
    roundRect(context, stageX, s.y, srcW, srcH, 10);
    context.fillStyle = `rgba(${Math.round(28 + pulse * 14)}, ${Math.round(23 + pulse * 11)}, ${Math.round(19 + pulse * 8)}, 0.94)`;
    context.fill();
    context.strokeStyle = `rgba(232, 194, 152, ${(0.28 + pulse * 0.42).toFixed(3)})`;
    context.lineWidth = 1.6;
    context.stroke();

    context.fillStyle = '#faf1e4';
    context.font = `400 25px ${MONO}`;
    context.fillText(s.name, stageX + 16, s.y + 36);

    context.fillStyle = 'rgba(228, 194, 156, 0.62)';
    context.font = `500 12px ${SANS}`;
    context.letterSpacing = '1.8px';
    context.fillText(s.sub, stageX + 16, s.y + 62);
    context.letterSpacing = '0px';

    context.fillStyle = 'rgba(244, 212, 170, 0.8)';
    context.font = `400 17px ${MONO}`;
    context.fillText(s.sha, stageX + 16, s.y + 88);
  });

  // Render target client cards lighting up with synced status
  const activeClient = (t * 0.9) % clients.length;
  clients.forEach((c, idx) => {
    const dist = Math.min(Math.abs(idx - activeClient), clients.length - Math.abs(idx - activeClient));
    const focus = Math.exp(-(dist * dist) * 1.6);
    roundRect(context, dstX, c.y, dstW, dstH, 10);
    context.fillStyle = `rgba(${Math.round(22 + focus * 24)}, ${Math.round(18 + focus * 19)}, ${Math.round(16 + focus * 12)}, 0.94)`;
    context.fill();
    context.strokeStyle = `rgba(236, 200, 158, ${(0.22 + focus * 0.58).toFixed(3)})`;
    context.lineWidth = 1.5 + focus * 0.8;
    context.stroke();

    context.beginPath();
    context.arc(dstX + dstW - 22, c.y + 24, 4.5, 0, Math.PI * 2);
    context.fillStyle = focus > 0.35 ? '#f5d9a8' : 'rgba(218, 186, 148, 0.5)';
    context.fill();

    context.fillStyle = '#faf2e6';
    context.font = `400 24px ${MONO}`;
    context.fillText(c.name, dstX + 16, c.y + 36);

    context.fillStyle = 'rgba(228, 198, 166, 0.6)';
    context.font = `500 12px ${SANS}`;
    context.letterSpacing = '1.6px';
    context.fillText(c.tag, dstX + 16, c.y + 64);
    context.letterSpacing = '0px';
  });

  // Bottom deterministic SHA-256 verification waveform rail (clean, zero boxed clutter!)
  const conY = 534;
  glassPanel(context, stageX, conY, stageW, 170, 12, {
    fill: 'rgba(11, 9, 8, 0.88)',
    border: 'rgba(232, 194, 152, 0.28)',
    specular: 'rgba(252, 224, 192, 0.34)',
  });

  context.fillStyle = 'rgba(242, 214, 180, 0.76)';
  context.font = `400 22px ${MONO}`;
  context.fillText('$ ./setup --verify // PINNED SHA · SAFE BACKUP · ZERO DRIFT', stageX + 22, conY + 36);

  // Flowing champagne-gold harmonic integrity wave + synced phase beacons
  const wY = conY + 96;
  context.beginPath();
  for (let i = 0; i <= 64; i += 1) {
    const f = i / 64;
    const wx = stageX + 24 + f * (stageW - 48);
    const env = Math.sin(f * Math.PI);
    const wy = wY + Math.sin(f * 16 - t * 2.6) * 18 * env + Math.cos(f * 7 + t * 1.4) * 7 * env;
    if (i === 0) context.moveTo(wx, wy); else context.lineTo(wx, wy);
  }
  context.strokeStyle = 'rgba(234, 194, 148, 0.78)';
  context.lineWidth = 2.4;
  context.stroke();

  const beaconLabels = ['AGENTS.md', 'skills.json', 'packages', 'mcps.json'];
  beaconLabels.forEach((lbl, i) => {
    const f = 0.14 + (i / (beaconLabels.length - 1)) * 0.72;
    const bx = stageX + 24 + f * (stageW - 48);
    const env = Math.sin(f * Math.PI);
    const by = wY + Math.sin(f * 16 - t * 2.6) * 18 * env + Math.cos(f * 7 + t * 1.4) * 7 * env;
    glowOrb(context, bx, by, 13, 'rgba(255, 244, 224, 0.96)', 'rgba(232, 188, 136, 0.45)');
    context.textAlign = 'center';
    context.fillStyle = 'rgba(238, 210, 178, 0.68)';
    context.font = `400 16px ${MONO}`;
    context.fillText(lbl, bx, conY + 130);
  });
  context.textAlign = 'left';

  // Left editorial column
  drawEditorialColumn(context, {
    titleLines: ['agent-', 'recipes'],
    accentIndex: 1,
    titleColor: '#f8f0e6',
    accentColor: '#e4be92',
    labelColor: 'rgba(234, 204, 172, 0.52)',
    valueColor: '#f5ebe0',
    dividerColor: 'rgba(228, 190, 146, 0.45)',
    specs: [
      ['RULES', 'Global AGENTS.md'],
      ['MANIFEST', 'skills.json · mcps.json'],
      ['CLIENTS', 'Codex · Claude · DSH'],
      ['SAFETY', 'Pinned SHA + Backup'],
    ],
  });

  cinemaFinish(context, { vignette: 0.44, border: 'rgba(232, 196, 156, 0.16)' });
}

// ---------------------------------------------------------------------------
// 07 / clash-pooling — Deep Ocean-Teal & Electric Mint Exit-IP Region Pools
// ---------------------------------------------------------------------------
function drawClashPooling(context, project, t) {
  const width = BASE_WIDTH;
  const height = BASE_HEIGHT;

  const bg = context.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, '#061213');
  bg.addColorStop(0.55, '#091d1d');
  bg.addColorStop(1, '#040a0b');
  context.fillStyle = bg;
  context.fillRect(0, 0, width, height);

  const glow = context.createRadialGradient(width * 0.72, height * 0.46, 20, width * 0.72, height * 0.46, width * 0.52);
  glow.addColorStop(0, `rgba(56, 228, 176, ${(0.20 + 0.05 * Math.sin(t * 1.35)).toFixed(3)})`);
  glow.addColorStop(0.55, 'rgba(24, 128, 110, 0.09)');
  glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  context.fillStyle = glow;
  context.fillRect(0, 0, width, height);

  // Right panel: Live Exit-IP Probe -> Verified Regional Pools -> url-test Selection
  const stageX = 540;
  const stageY = 104;
  const stageW = 668;

  // Left Probe Radar Disc
  const radarR = 92;
  const rcx = stageX + 106;
  const rcy = stageY + 196;
  context.beginPath();
  context.arc(rcx, rcy, radarR, 0, Math.PI * 2);
  context.fillStyle = 'rgba(6, 18, 20, 0.92)';
  context.fill();
  context.strokeStyle = 'rgba(78, 232, 186, 0.42)';
  context.lineWidth = 1.6;
  context.stroke();

  for (let ring = 1; ring <= 3; ring += 1) {
    context.beginPath();
    context.arc(rcx, rcy, (radarR * ring) / 3, 0, Math.PI * 2);
    context.strokeStyle = 'rgba(78, 232, 186, 0.16)';
    context.lineWidth = 1;
    context.stroke();
  }
  // Precision azimuth degree bezel ticks + glowing detected exit-IP radar contact blips!
  for (let deg = 0; deg < 24; deg += 1) {
    const a = (deg / 24) * Math.PI * 2;
    const len = deg % 6 === 0 ? 8 : 4;
    context.strokeStyle = deg % 6 === 0 ? 'rgba(118, 246, 206, 0.45)' : 'rgba(78, 232, 186, 0.2)';
    context.lineWidth = 1.2;
    context.beginPath();
    context.moveTo(rcx + Math.cos(a) * (radarR - len), rcy + Math.sin(a) * (radarR - len));
    context.lineTo(rcx + Math.cos(a) * radarR, rcy + Math.sin(a) * radarR);
    context.stroke();
  }
  const sweep = t * 1.85;
  const blips = [
    [0.55, 0.4], [1.42, 0.72], [2.35, 0.56], [3.18, 0.78], [4.22, 0.46], [5.15, 0.68], [5.85, 0.34],
  ];
  blips.forEach(([ang, rad]) => {
    const delta = (((sweep - ang) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
    const fade = Math.exp(-delta * 1.45);
    if (fade > 0.06) {
      const bx = rcx + Math.cos(ang) * radarR * rad;
      const by = rcy + Math.sin(ang) * radarR * rad;
      glowOrb(context, bx, by, 10 * fade + 3, `rgba(218, 255, 242, ${fade.toFixed(3)})`, `rgba(68, 238, 188, ${(fade * 0.5).toFixed(3)})`);
    }
  });
  // Sweeping probe radar sector
  context.save();
  context.beginPath();
  context.moveTo(rcx, rcy);
  context.arc(rcx, rcy, radarR - 2, sweep - 0.72, sweep);
  context.closePath();
  const sweepGrad = context.createRadialGradient(rcx, rcy, 4, rcx, rcy, radarR);
  sweepGrad.addColorStop(0, 'rgba(92, 246, 200, 0.42)');
  sweepGrad.addColorStop(1, 'rgba(56, 214, 170, 0.08)');
  context.fillStyle = sweepGrad;
  context.fill();
  context.restore();

  context.strokeStyle = 'rgba(160, 255, 226, 0.85)';
  context.lineWidth = 2;
  context.beginPath();
  context.moveTo(rcx, rcy);
  context.lineTo(rcx + Math.cos(sweep) * (radarR - 2), rcy + Math.sin(sweep) * (radarR - 2));
  context.stroke();

  context.textAlign = 'center';
  context.fillStyle = 'rgba(138, 242, 210, 0.74)';
  context.font = `400 18px ${MONO}`;
  context.fillText('LIVE EXIT PROBE', rcx, rcy + radarR + 28);
  context.textAlign = 'left';

  // 4 Verified Regional Pools + 1 Quarantined AI-Excluded Region on the right
  const pools = [
    { code: 'JP POOL', nodes: '7 NODES', ms: 26, ok: true },
    { code: 'SG POOL', nodes: '5 NODES', ms: 34, ok: true },
    { code: 'US POOL', nodes: '9 NODES', ms: 118, ok: true },
    { code: 'EU POOL', nodes: '4 NODES', ms: 162, ok: true },
    { code: 'HK EXIT', nodes: 'AI EXCLUDED', ms: 0, ok: false },
  ];
  const poolX = stageX + 258;
  const poolW = 410;
  const poolH = 62;
  const poolGap = 14;
  const activePool = Math.floor((t * 0.55) % 4);

  pools.forEach((pool, idx) => {
    const py = stageY + 12 + idx * (poolH + poolGap);
    const isBest = pool.ok && idx === activePool;

    // Animated route fiber from radar to pool
    const x0 = rcx + radarR;
    const y0 = rcy;
    const x1 = poolX;
    const y1 = py + poolH * 0.5;
    const mx = (x0 + x1) * 0.5;
    context.strokeStyle = pool.ok
      ? (isBest ? 'rgba(104, 248, 206, 0.62)' : 'rgba(78, 224, 182, 0.18)')
      : 'rgba(232, 110, 102, 0.22)';
    context.lineWidth = isBest ? 2.4 : 1.4;
    context.beginPath();
    context.moveTo(x0, y0);
    context.bezierCurveTo(mx, y0, mx, y1, x1, y1);
    context.stroke();

    if (pool.ok) {
      const p = (t * 0.62 + idx * 0.23) % 1;
      const i = 1 - p;
      const px = i * i * i * x0 + 3 * i * i * p * mx + 3 * i * p * p * mx + p * p * p * x1;
      const pyDot = i * i * i * y0 + 3 * i * i * p * y0 + 3 * i * p * p * y1 + p * p * p * y1;
      context.beginPath();
      context.arc(px, pyDot, isBest ? 4.5 : 3, 0, Math.PI * 2);
      context.fillStyle = isBest ? '#ccffef' : 'rgba(116, 240, 204, 0.72)';
      context.fill();
    }

    roundRect(context, poolX, py, poolW, poolH, 10);
    if (!pool.ok) {
      context.fillStyle = 'rgba(30, 14, 16, 0.82)';
      context.strokeStyle = 'rgba(234, 114, 106, 0.34)';
    } else if (isBest) {
      context.fillStyle = 'rgba(14, 52, 46, 0.94)';
      context.strokeStyle = 'rgba(108, 250, 206, 0.82)';
    } else {
      context.fillStyle = 'rgba(9, 24, 25, 0.90)';
      context.strokeStyle = 'rgba(84, 224, 184, 0.24)';
    }
    context.lineWidth = isBest ? 2.0 : 1.4;
    context.fill();
    context.stroke();

    context.fillStyle = !pool.ok ? 'rgba(242, 148, 140, 0.85)' : isBest ? '#e6fff7' : '#d2f5ea';
    context.font = `400 24px ${MONO}`;
    context.fillText(pool.code, poolX + 18, py + 38);

    context.fillStyle = !pool.ok ? 'rgba(240, 134, 126, 0.68)' : 'rgba(148, 232, 206, 0.62)';
    context.font = `500 13px ${SANS}`;
    context.letterSpacing = '1.6px';
    context.fillText(pool.nodes, poolX + 148, py + 37);
    context.letterSpacing = '0px';

    context.textAlign = 'right';
    if (pool.ok) {
      const liveMs = Math.round(pool.ms + Math.sin(t * 2.4 + idx) * 3);
      context.fillStyle = isBest ? '#74ffd2' : 'rgba(148, 232, 206, 0.74)';
      context.font = `400 22px ${MONO}`;
      context.fillText(`${liveMs}ms`, poolX + poolW - 18, py + 38);
    } else {
      context.fillStyle = 'rgba(242, 132, 124, 0.82)';
      context.font = `400 19px ${MONO}`;
      context.fillText('FILTERED', poolX + poolW - 18, py + 38);
    }
    context.textAlign = 'left';
  });

  // Bottom url-test latency telemetry & active failover lock strip
  const conY = 536;
  roundRect(context, stageX, conY, stageW, 168, 12);
  context.fillStyle = 'rgba(5, 13, 14, 0.86)';
  context.fill();
  context.strokeStyle = 'rgba(84, 228, 186, 0.26)';
  context.lineWidth = 1.5;
  context.stroke();

  const chosen = pools[activePool];
  context.fillStyle = 'rgba(142, 244, 214, 0.76)';
  context.font = `400 22px ${MONO}`;
  context.fillText(`AI-SERVICE -> ${chosen.code} // URL-TEST AUTO-SELECT · VERIFIED`, stageX + 20, conY + 34);

  const bars = 32;
  const bStep = (stageW - 44) / bars;
  for (let i = 0; i < bars; i += 1) {
    const wave = Math.sin(i * 0.34 - t * 2.6) * 0.5 + 0.5;
    const h = 14 + wave * 54 + (Math.cos(i * 0.72 + t * 1.4) * 0.5 + 0.5) * 18;
    const bx = stageX + 22 + i * bStep;
    const by = conY + 130 - h;
    context.fillStyle = `rgba(${Math.round(52 + wave * 54)}, ${Math.round(204 + wave * 48)}, ${Math.round(166 + wave * 44)}, ${(0.35 + wave * 0.55).toFixed(3)})`;
    context.fillRect(bx, by, bStep * 0.62, h);
  }

  // Left editorial column
  drawEditorialColumn(context, {
    titleLines: ['clash-', 'pooling'],
    accentIndex: 1,
    titleColor: '#e6faf5',
    accentColor: '#52ebb8',
    labelColor: 'rgba(146, 234, 208, 0.52)',
    valueColor: '#e2f7f1',
    dividerColor: 'rgba(82, 235, 184, 0.45)',
    specs: [
      ['PIPELINE', 'Probe · Manifest · Pool'],
      ['FILTER', 'Verified Exit-IP Regions'],
      ['POLICY', 'AI Pool · Excludes HK'],
      ['CRON', 'Hourly + 01:00 Full'],
    ],
  });

  cinemaFinish(context, { vignette: 0.44, border: 'rgba(84, 232, 188, 0.16)' });
}

const DESIGNS = {
  'vllm-oxide': drawInference,
  'vllm-dsf-rearguard': drawClusterServing,
  'dag-skill': drawGraph,
  'dsh-plugins': drawPlugins,
  'agent-recipes': drawAgentRecipes,
  'a-share-research-skill': drawResearch,
  'clash-pooling': drawClashPooling,
  'any-translate': drawSubtitles,
  'Speckle-Transformer': drawSpeckleOptics,
  'Aberration-PRDCNN': drawAberrationOptics,
};

export function paintProjectCard(project, canvas = createCanvas(CARD_WIDTH, CARD_HEIGHT), time = 0) {
  const draw = DESIGNS[project.title];
  if (!draw) return canvas;
  const context = canvas.getContext('2d');
  context.save();
  context.setTransform(canvas.width / BASE_WIDTH, 0, 0, canvas.height / BASE_HEIGHT, 0, 0);
  draw(context, project, time);
  context.restore();
  return canvas;
}

// Fast partial live-panel renderer: paints ONLY LIVE_PANEL_RECT into a compact
// reusable canvas while skipping static editorial typography & fitCanvasText loops.
export function paintProjectCardLive(project, canvas, time = 0) {
  const draw = DESIGNS[project.title];
  if (!draw || !canvas) return canvas;
  const context = canvas.getContext('2d');
  const sx = canvas.width / LIVE_PANEL_RECT.w;
  const sy = canvas.height / LIVE_PANEL_RECT.h;
  context.save();
  context.setTransform(sx, 0, 0, sy, -LIVE_PANEL_RECT.x * sx, -LIVE_PANEL_RECT.y * sy);
  skipEditorialPass = true;
  try {
    draw(context, project, time);
  } finally {
    skipEditorialPass = false;
    context.restore();
  }
  return canvas;
}
