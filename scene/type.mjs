// Text painted onto high-DPI canvases so the WebGL stage can show razor-sharp
// editorial serif letterforms with controlled optical phosphor halation.
// Centralized stacks keep CSS/Canvas glyphs and the IPA fallback switch aligned.
const ipaFontSource = (() => {
  try {
    return typeof window !== 'undefined'
      && typeof window.localStorage !== 'undefined'
      && window.localStorage.getItem('landing-font-source') === 'ipa';
  } catch {
    return false;
  }
})();

const SERIF_CJK = ipaFontSource
  ? '"IPAexMincho", "IPAmjMincho"'
  : '"LXGW Neo ZhiSong"';

export const SERIF = `"STIX Two Text", ${SERIF_CJK}, "Songti SC", "Source Han Serif SC", Georgia, serif`;
export const SANS = '"Helvetica Neue", "PingFang SC", Arial, sans-serif';
export const MONO = '"VT323", "SFMono-Regular", Menlo, monospace';
export const MACHINE = '"Sarasa Mono SC", "SFMono-Regular", Menlo, monospace';

export const FONT_FACES = [
  `400 64px ${SERIF}`,
  `500 64px ${SERIF}`,
  `italic 400 64px ${SERIF}`,
  `400 64px ${MONO}`,
];

const CJK_FONT_FACES = [
  ...(ipaFontSource ? [] : [['400 64px "LXGW Neo ZhiSong"', '王昊上海欢迎']]),
  ['400 64px "Sarasa Mono SC"', '信号同步中点击弹出软盘重新载入'],
];

export async function loadFonts() {
  if (!document.fonts?.load) return;
  await Promise.all([
    ...FONT_FACES.map((face) => document.fonts.load(face).catch(() => {})),
    ...CJK_FONT_FACES.map(([face, text]) => document.fonts.load(face, text).catch(() => {})),
  ]);
}

const font = (line) => `${line.style ?? 'normal'} ${line.weight ?? 400} ${line.size}px ${line.family ?? SERIF}`;

// Draws a crisp stack of lines. Unlike a single smeared shadowBlur pass, we paint
// a tight faint warm halo first and then overpaint with a 100% razor-sharp core
// glyph so serifs stay crisp even after HDR post-processing bloom.
function paintStack(canvas, lines, { align = 'left', pad = 0, glow = 0, glowColor = 'rgba(255, 222, 184, 0.34)', valign = 'center' } = {}) {
  const context = canvas.getContext('2d');
  context.clearRect(0, 0, canvas.width, canvas.height);
  context.textBaseline = 'alphabetic';
  const steps = lines.map((line) => line.size * (line.leading ?? 1.05) + (line.gap ?? 0));
  const total = steps.reduce((sum, step) => sum + step, 0);

  let y = valign === 'top'
    ? pad + lines[0].size * 0.85
    : (canvas.height - total) / 2 + lines[0].size * 0.78;
  let widest = 0;
  const boxes = [];

  for (const [index, line] of lines.entries()) {
    context.font = font(line);
    context.letterSpacing = `${line.tracking ?? 0}px`;
    const metrics = context.measureText(line.text);
    const width = metrics.width;
    widest = Math.max(widest, width);
    const x = align === 'center' ? (canvas.width - width) / 2 : pad;
    if (index > 0) y += steps[index];
    else y += line.gap ?? 0;
    boxes.push({
      x,
      right: x + width,
      top: y - (metrics.actualBoundingBoxAscent || line.size * 0.82),
      bottom: y + (metrics.actualBoundingBoxDescent || line.size * 0.22),
    });

    // Pass 1: subtle tight warm phosphor halo behind the glyph
    const lineGlow = line.glow ?? glow;
    if (lineGlow > 0) {
      context.save();
      context.shadowColor = line.glowColor ?? glowColor;
      context.shadowBlur = lineGlow;
      context.fillStyle = line.color;
      context.globalAlpha = line.glowAlpha ?? 0.55;
      context.fillText(line.text, x, y);
      context.restore();
    }

    // Pass 2: 100% crisp unblurred editorial core stroke
    context.save();
    context.shadowBlur = 0;
    context.fillStyle = line.color;
    context.fillText(line.text, x, y);
    context.restore();
  }
  context.letterSpacing = '0px';
  return { width: widest, height: total, boxes };
}

// Shrinks every line proportionally until the widest one fits `maxWidth`.
export function fitStack(canvas, lines, maxWidth, options) {
  const context = canvas.getContext('2d');
  let scale = 1;
  for (let pass = 0; pass < 12; pass += 1) {
    let widest = 0;
    for (const line of lines) {
      context.font = font({ ...line, size: line.size * scale });
      context.letterSpacing = `${(line.tracking ?? 0) * scale}px`;
      widest = Math.max(widest, context.measureText(line.text).width);
    }
    if (widest <= maxWidth) break;
    scale *= maxWidth / widest;
  }
  const scaled = lines.map((line) => ({
    ...line,
    size: line.size * scale,
    tracking: (line.tracking ?? 0) * scale,
    gap: (line.gap ?? 0) * scale,
  }));
  return paintStack(canvas, scaled, options);
}
