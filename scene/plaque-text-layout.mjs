// Mixed CJK / Latin / symbol text layout for Canvas 2D plaque textures.
// With textBaseline = 'middle', Canvas places each fallback font using its own
// em metrics, so Latin letters, digits and parentheses can sit 1–2px higher
// than Chinese glyphs from LXGW Neo ZhiSong / Songti / PingFang on the same baseline. These helpers
// split mixed runs, measure actual ink bounds and align their optical centers.

export function splitMixedScriptRuns(text) {
  const runs = [];
  const isCjk = (ch) => {
    const cp = ch.codePointAt(0);
    return (cp >= 0x2e80 && cp <= 0x9fff)
      || (cp >= 0xf900 && cp <= 0xfaff)
      || (cp >= 0xff00 && cp <= 0xffef)
      || (cp >= 0x3000 && cp <= 0x303f);
  };
  let cur = '';
  let curKind = '';
  const push = () => {
    if (!cur) return;
    runs.push({ text: cur, kind: curKind });
    cur = '';
    curKind = '';
  };
  for (const ch of text) {
    const cp = ch.codePointAt(0);
    let kind;
    if (ch === ' ' || ch === '\u00a0' || ch === '\u3000') kind = 'space';
    else if (
      ch === '\u00b7' || ch === '\u2022' || ch === '\u2014' || ch === '\u2013'
      || (cp >= 0x2018 && cp <= 0x201f) || cp === 0x2026
      || (cp >= 0x2580 && cp <= 0x259f)
    ) kind = 'neutral';
    else if (isCjk(ch)) kind = 'cjk';
    else kind = 'latin';
    if (cur && kind !== curKind) push();
    cur += ch;
    curKind = kind;
  }
  push();
  return runs;
}

// ctx.textBaseline must be 'middle'.
// mode 'relative' keeps the primary CJK (or Latin) run on its native middle
// baseline and moves other scripts / individual neutral glyphs onto that center.
// mode 'center' centers every script's average ink bounds (and each neutral
// glyph) on y, so independent OLED lines share one optical center line.
export function measureMixedLayout(ctx, text, x, y, align = 'left', mode = 'relative') {
  const runs = splitMixedScriptRuns(text);
  const items = [];
  let totalWidth = 0;
  for (const run of runs) {
    const m = ctx.measureText(run.text);
    const hasInk = run.kind !== 'space' && (m.actualBoundingBoxAscent > 0 || m.actualBoundingBoxDescent > 0);
    const centerOffset = hasInk ? (m.actualBoundingBoxDescent - m.actualBoundingBoxAscent) / 2 : 0;
    items.push({ text: run.text, kind: run.kind, width: m.width, hasInk, centerOffset, x: 0, dy: 0 });
    totalWidth += m.width;
  }
  const kindTotals = new Map();
  for (const it of items) {
    if (!it.hasInk || it.kind === 'neutral') continue;
    const rec = kindTotals.get(it.kind) || { sum: 0, count: 0 };
    rec.sum += it.centerOffset;
    rec.count += 1;
    kindTotals.set(it.kind, rec);
  }
  const kindAvg = (kind) => {
    const rec = kindTotals.get(kind);
    return rec && rec.count ? rec.sum / rec.count : 0;
  };
  let refKind = null;
  if (kindTotals.has('cjk')) refKind = 'cjk';
  else if (kindTotals.has('latin')) refKind = 'latin';
  const refCenter = refKind ? kindAvg(refKind) : 0;
  for (const it of items) {
    if (!it.hasInk) { it.dy = 0; continue; }
    if (it.kind === 'neutral') {
      // Neutral glyphs (middle dot, em dash, block cursor) differ from each
      // other and are centered individually.
      it.dy = mode === 'center' ? -it.centerOffset : (refKind ? refCenter - it.centerOffset : 0);
    } else if (mode === 'center') {
      it.dy = -kindAvg(it.kind);
    } else {
      it.dy = it.kind === refKind ? 0 : refCenter - kindAvg(it.kind);
    }
  }
  let cursor = align === 'center' ? x - totalWidth / 2 : align === 'right' ? x - totalWidth : x;
  for (const it of items) {
    it.x = cursor;
    cursor += it.width;
  }
  const inkItems = items.filter((it) => it.hasInk);
  const nonSpaceKinds = new Set(inkItems.map((it) => it.kind));
  const direct = nonSpaceKinds.size === 1 && !nonSpaceKinds.has('neutral');
  let directDy = 0;
  if (direct) {
    const whole = ctx.measureText(text);
    const wholeHasInk = whole.actualBoundingBoxAscent > 0 || whole.actualBoundingBoxDescent > 0;
    const wholeOffset = wholeHasInk ? (whole.actualBoundingBoxDescent - whole.actualBoundingBoxAscent) / 2 : 0;
    directDy = mode === 'center' ? -wholeOffset : 0;
  }
  return { text, items, inkItems, totalWidth, x, y, align, mode, direct, directDy };
}

export function paintMixedLayout(ctx, layout, { stroke = false, dx = 0, dy = 0 } = {}) {
  if (!layout || !layout.inkItems.length) return;
  const draw = (text, px, py) => {
    if (stroke) ctx.strokeText(text, px, py);
    else ctx.fillText(text, px, py);
  };
  const prevAlign = ctx.textAlign;
  if (layout.direct) {
    ctx.textAlign = layout.align;
    draw(layout.text, layout.x + dx, layout.y + dy + layout.directDy);
    ctx.textAlign = prevAlign;
    return;
  }
  if (layout.inkItems.length === 1 && layout.items.length === 1) {
    ctx.textAlign = layout.align;
    draw(layout.inkItems[0].text, layout.x + dx, layout.y + dy + layout.inkItems[0].dy);
    ctx.textAlign = prevAlign;
    return;
  }
  ctx.textAlign = 'left';
  for (const it of layout.inkItems) draw(it.text, it.x + dx, layout.y + dy + it.dy);
  ctx.textAlign = prevAlign;
}
