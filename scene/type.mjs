// Text painted onto canvases so the WebGL stage can show it through the CRT
// treatment. The DOM keeps the same wording for reading and assistive tools.
export const SERIF = '"STIX Two Text", "Songti SC", Georgia, serif';
export const SANS = '"Helvetica Neue", "PingFang SC", Arial, sans-serif';
export const MONO = '"VT323", "SFMono-Regular", Menlo, monospace';

export const FONT_FACES = [`400 64px ${SERIF}`, `500 64px ${SERIF}`, `400 64px ${MONO}`];

// Waits for the self-hosted faces so the first paint is not a fallback font.
export async function loadFonts() {
  if (!document.fonts?.load) return;
  await Promise.all(FONT_FACES.map((face) => document.fonts.load(face).catch(() => {})));
}

const font = (line) => `${line.weight ?? 400} ${line.size}px ${line.family ?? SERIF}`;

// Draws a centred stack of lines and returns the painted block size in canvas
// pixels. Each line is { text, size, color, weight, family, tracking, leading,
// gap }; `leading` multiplies the size to give the baseline-to-baseline step and
// `gap` adds space above the line.
export function paintStack(canvas, lines, { align = 'left', pad = 0, glow = 0 } = {}) {
  const context = canvas.getContext('2d');
  context.clearRect(0, 0, canvas.width, canvas.height);
  context.textBaseline = 'alphabetic';
  const steps = lines.map((line) => line.size * (line.leading ?? 1.1) + (line.gap ?? 0));
  const total = steps.reduce((sum, step) => sum + step, 0);
  // Baselines sit on the step grid, nudged up so the block looks optically centred.
  let y = (canvas.height - total) / 2 + lines[0].size * 0.74;
  let widest = 0;
  for (const [index, line] of lines.entries()) {
    context.font = font(line);
    context.letterSpacing = `${line.tracking ?? 0}px`;
    const width = context.measureText(line.text).width;
    widest = Math.max(widest, width);
    const x = align === 'center' ? (canvas.width - width) / 2 : pad;
    if (index > 0) y += steps[index];
    else y += line.gap ?? 0;
    context.save();
    if (glow) {
      context.shadowColor = line.color;
      context.shadowBlur = glow;
    }
    context.fillStyle = line.color;
    context.fillText(line.text, x, y);
    context.restore();
  }
  context.letterSpacing = '0px';
  return { width: widest, height: total };
}

// Shrinks every line by the same factor until the widest one fits `maxWidth`.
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
