// Procedural canvas textures for the stage, generated at load time.

export const createCanvas = (width, height) => {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
};

const hash2 = (x, y, seed) => {
  let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 982451653)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

export function valueNoise(seed = 1) {
  return (x, y) => {
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    const xf = x - xi;
    const yf = y - yi;
    const u = xf * xf * (3 - 2 * xf);
    const v = yf * yf * (3 - 2 * yf);
    const a = hash2(xi, yi, seed);
    const b = hash2(xi + 1, yi, seed);
    const c = hash2(xi, yi + 1, seed);
    const d = hash2(xi + 1, yi + 1, seed);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  };
}

export function fbm(noise, x, y, octaves = 5) {
  let sum = 0;
  let amplitude = 0.5;
  let frequency = 1;
  let norm = 0;
  for (let octave = 0; octave < octaves; octave += 1) {
    sum += amplitude * noise(x * frequency, y * frequency);
    norm += amplitude;
    amplitude *= 0.5;
    frequency *= 2.03;
  }
  return sum / norm;
}

const clamp01 = (value) => Math.min(1, Math.max(0, value));

// Soft white smoke puff with a radial falloff, tinted by the sprite material.
export function paintSmoke(canvas, seed = 7) {
  const { width, height } = canvas;
  const context = canvas.getContext('2d');
  const image = context.createImageData(width, height);
  const noise = valueNoise(seed);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const nx = x / width - 0.5;
      const ny = y / height - 0.5;
      const falloff = clamp01(1 - Math.sqrt(nx * nx + ny * ny) * 2);
      const density = clamp01((fbm(noise, (x / width) * 3.2, (y / height) * 3.2) - 0.3) * 2.1);
      const index = (y * width + x) * 4;
      image.data[index] = 255;
      image.data[index + 1] = 255;
      image.data[index + 2] = 255;
      image.data[index + 3] = density * falloff * falloff * 255;
    }
  }
  context.putImageData(image, 0, 0);
  return canvas;
}

// Subtle warm charcoal-obsidian studio backdrop texture (never cold muddy blue).
export function paintNebula(canvas, seed = 5) {
  const { width, height } = canvas;
  const context = canvas.getContext('2d');
  const gradient = context.createRadialGradient(width * 0.62, height * 0.56, width * 0.04, width * 0.52, height * 0.52, width * 0.72);
  gradient.addColorStop(0, '#1e191e');
  gradient.addColorStop(0.36, '#131015');
  gradient.addColorStop(0.74, '#0b0a0d');
  gradient.addColorStop(1, '#060608');
  context.fillStyle = gradient;
  context.fillRect(0, 0, width, height);
  return canvas;
}

// Soft elliptical contact ambient-occlusion shadow directly beneath the CRT cabinet.
export function paintContactShadow(canvas) {
  const { width, height } = canvas;
  const context = canvas.getContext('2d');
  context.clearRect(0, 0, width, height);
  const outer = context.createRadialGradient(width / 2, height / 2, width * 0.06, width / 2, height / 2, width * 0.48);
  outer.addColorStop(0, 'rgba(0, 0, 0, 0.94)');
  outer.addColorStop(0.42, 'rgba(0, 0, 0, 0.72)');
  outer.addColorStop(0.72, 'rgba(0, 0, 0, 0.25)');
  outer.addColorStop(1, 'rgba(0, 0, 0, 0)');
  context.fillStyle = outer;
  context.fillRect(0, 0, width, height);
  return canvas;
}

// Infinity-cove theater floor alpha mask: stays 100% solid across the foreground
// and workstation stage, then softly melts into pitch darkness behind the Macintosh
// so the floor NEVER creates a hard horizon edge or clips with background smoke!
export function paintFloorAlpha(canvas) {
  const { width, height } = canvas;
  const context = canvas.getContext('2d');
  const image = context.createImageData(width, height);
  for (let y = 0; y < height; y += 1) {
    // On PlaneGeometry rotated -PI/2 around X, v=0 (top of canvas, y=0) maps to
    // the FAR REAR edge (-Z) and v=1 (bottom, y=height) maps to the FOREGROUND (+Z).
    const v = y / (height - 1);
    // Smooth cyclorama/infinity-cove fade starting behind the Macintosh footprint (v < 0.44)
    const rearFade = clamp01((v - 0.16) / 0.30);
    const smoothRear = rearFade * rearFade * (3 - 2 * rearFade);
    // Soft far-front feather just past bottom viewport margin
    const frontFade = clamp01((1.0 - v) / 0.08);
    const smoothFront = frontFade * frontFade * (3 - 2 * frontFade);
    for (let x = 0; x < width; x += 1) {
      const u = x / (width - 1);
      const dx = (u - 0.52) * 2.0;
      const sideFade = clamp01(1.0 - Math.max(0, (Math.abs(dx) - 0.56) / 0.44));
      const smoothSide = sideFade * sideFade * (3 - 2 * sideFade);
      const val = Math.round(smoothRear * smoothFront * smoothSide * 255);
      const idx = (y * width + x) * 4;
      image.data[idx] = val;
      image.data[idx + 1] = val;
      image.data[idx + 2] = val;
      image.data[idx + 3] = 255;
    }
  }
  context.putImageData(image, 0, 0);
  return canvas;
}

// Grand opera-house / Cartier-salon honed Nero Marquina dark marble floor (tileable):
// monolithic deep obsidian-graphite stone with restrained natural mineral veining and
// silky satin polish (zero cheap small bathroom tile grids!).
export function paintFloorMaps(albedoCanvas, roughnessCanvas, seed = 31) {
  const { width, height } = albedoCanvas;
  const aCtx = albedoCanvas.getContext('2d');
  const rCtx = roughnessCanvas.getContext('2d');
  const aImg = aCtx.createImageData(width, height);
  const rImg = rCtx.createImageData(width, height);

  const nBroad = valueNoise(seed);
  const nMid = valueNoise(seed + 19);
  const nVein = valueNoise(seed + 47);

  const periodic = (noise, u, v, period) => {
    const x = u * period;
    const y = v * period;
    const x0 = Math.floor(x);
    const y0 = Math.floor(y);
    const fx = x - x0;
    const fy = y - y0;
    const sx = fx * fx * (3 - 2 * fx);
    const sy = fy * fy * (3 - 2 * fy);
    const ax = ((x0 % period) + period) % period;
    const bx = (ax + 1) % period;
    const ay = ((y0 % period) + period) % period;
    const by = (ay + 1) % period;
    const c00 = noise(ax, ay);
    const c10 = noise(bx, ay);
    const c01 = noise(ax, by);
    const c11 = noise(bx, by);
    return c00 + (c10 - c00) * sx + (c01 - c00) * sy + (c00 - c10 - c01 + c11) * sx * sy;
  };

  for (let y = 0; y < height; y += 1) {
    const v = y / height;
    for (let x = 0; x < width; x += 1) {
      const u = x / width;
      const broad = periodic(nBroad, u, v, 3) * 0.62 + periodic(nBroad, u, v, 6) * 0.38;
      const mid = periodic(nMid, u, v, 10) * 0.58 + periodic(nMid, u, v, 20) * 0.42;
      const fine = periodic(nVein, u, v, 40);

      // Subtle grand Nero Marquina natural diagonal marble veining (periodic so zero seams!)
      const warp = (broad - 0.5) * 1.45 + (mid - 0.5) * 0.55;
      const veinA = Math.pow(clamp01(1.0 - Math.abs(Math.sin((u * 2.0 + v * 1.0 + warp) * Math.PI))), 16.0);
      const veinB = Math.pow(clamp01(1.0 - Math.abs(Math.sin((u * 1.0 - v * 2.0 + warp * 1.3) * Math.PI))), 22.0);
      const vein = clamp01(veinA * 0.72 + veinB * 0.45);

      const lum = 18 + broad * 9.5 + mid * 4.5 + (fine - 0.5) * 3.0 + vein * 17.5;
      const idx = (y * width + x) * 4;
      aImg.data[idx] = clamp01((lum * 1.01) / 255) * 255;
      aImg.data[idx + 1] = clamp01((lum * 0.98) / 255) * 255;
      aImg.data[idx + 2] = clamp01((lum * 1.04) / 255) * 255;
      aImg.data[idx + 3] = 255;

      // Honed satin marble polish (0.18 along mineral veins .. 0.36 matte stone patches)
      const rough = clamp01(0.22 + broad * 0.11 + mid * 0.05 - vein * 0.06);
      const rVal = Math.round(rough * 255);
      rImg.data[idx] = rVal;
      rImg.data[idx + 1] = rVal;
      rImg.data[idx + 2] = rVal;
      rImg.data[idx + 3] = 255;
    }
  }
  aCtx.putImageData(aImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);
  return { albedo: albedoCanvas, roughness: roughnessCanvas };
}

// Luxury flush architectural Tiger-'王' Crest floor marquetry (1024x1024):
// Pure sculpted brushed champagne-titanium & deep obsidian carved relief with faceted
// dark ruby-bronze eye/diamond inlays — ZERO stiff outer circles or compass rings!
export function paintFloorInlayMaps(albedoCanvas, roughnessCanvas, bumpCanvas, alphaCanvas) {
  const size = albedoCanvas.width;
  const cx = size * 0.5;
  const cy = size * 0.5;

  const aCtx = albedoCanvas.getContext('2d');
  const rCtx = roughnessCanvas.getContext('2d');
  const bCtx = bumpCanvas.getContext('2d');
  const mCtx = alphaCanvas.getContext('2d');

  aCtx.clearRect(0, 0, size, size);
  rCtx.fillStyle = '#5a5a5a';
  rCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);
  mCtx.fillStyle = '#000000';
  mCtx.fillRect(0, 0, size, size);

  const earsLeft = [[11,10],[22,15.5],[20,22],[12.5,24.5],[15.5,18]];
  const earsRight = [[53,10],[42,15.5],[44,22],[51.5,24.5],[48.5,18]];
  const cheekLeft = [[11,27.5],[18,29.5],[16,35.5],[21.5,41.5],[28.5,52],[28.5,56],[16.5,44.5],[12.5,37],[15,33.5]];
  const cheekRight = [[53,27.5],[46,29.5],[48,35.5],[42.5,41.5],[35.5,52],[35.5,56],[47.5,44.5],[51.5,37],[49,33.5]];
  const eyeLeft = [[19.5,33.2],[29,36.2],[26.8,39.4],[20.8,36.8]];
  const eyeRight = [[44.5,33.2],[35,36.2],[37.2,39.4],[43.2,36.8]];
  const diamond = [[32,40.4],[37,44.4],[32,51.2],[27,44.4]];
  const wangRects = [
    [24.5, 14.5, 15.0, 3.2],
    [26.2, 21.2, 11.6, 3.0],
    [24.0, 27.8, 16.0, 3.2],
    [30.4, 14.5, 3.2, 16.5],
  ];

  const crestSpan = size * 0.78;
  const s = crestSpan / 64;

  const drawSculptedCrest = (ctx, { metalFill, rubyFill, bevelStroke, bevelWidth = 1.6, ox = 0, oy = 0, blur = 0 }) => {
    ctx.save();
    if (blur > 0) ctx.filter = `blur(${blur}px)`;
    ctx.translate(cx + ox, cy + oy);
    ctx.scale(s, s);
    ctx.translate(-32, -32);

    const drawPoly = (pts, fillStyle) => {
      ctx.beginPath();
      pts.forEach(([px, py], i) => (i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
      ctx.closePath();
      if (fillStyle) {
        ctx.fillStyle = fillStyle;
        ctx.fill();
      }
      if (bevelStroke) {
        ctx.strokeStyle = bevelStroke;
        ctx.lineWidth = bevelWidth / s;
        ctx.lineJoin = 'miter';
        ctx.stroke();
      }
    };

    drawPoly(earsLeft, metalFill);
    drawPoly(earsRight, metalFill);
    drawPoly(cheekLeft, metalFill);
    drawPoly(cheekRight, metalFill);

    for (const [rx, ry, rw, rh] of wangRects) {
      if (metalFill) {
        ctx.fillStyle = metalFill;
        ctx.fillRect(rx, ry, rw, rh);
      }
      if (bevelStroke) {
        ctx.strokeStyle = bevelStroke;
        ctx.lineWidth = bevelWidth / s;
        ctx.strokeRect(rx, ry, rw, rh);
      }
    }

    drawPoly(eyeLeft, rubyFill || metalFill);
    drawPoly(eyeRight, rubyFill || metalFill);
    drawPoly(diamond, rubyFill || metalFill);
    ctx.restore();
  };

  // Brushed directional antique champagne-titanium metal gradient for the sculpted inlay body
  const metalGrad = aCtx.createLinearGradient(0, 0, 64, 64);
  metalGrad.addColorStop(0, '#a8967c');
  metalGrad.addColorStop(0.32, '#cfc0a8');
  metalGrad.addColorStop(0.54, '#7d6e5a');
  metalGrad.addColorStop(0.78, '#b8a68c');
  metalGrad.addColorStop(1, '#685b4a');

  // Deep faceted ruby-crimson enamel gradient for tiger eyes & chin diamond
  const rubyGrad = aCtx.createLinearGradient(16, 30, 48, 54);
  rubyGrad.addColorStop(0, '#c24034');
  rubyGrad.addColorStop(0.45, '#962820');
  rubyGrad.addColorStop(1, '#5d1814');

  // 1) Albedo: recessed dark marble shadow bed -> sculpted brushed titanium inlay -> crisp bright top bevel
  drawSculptedCrest(aCtx, { metalFill: 'rgba(6, 5, 9, 0.92)', rubyFill: 'rgba(6, 5, 9, 0.92)', ox: 5, oy: 6, blur: 5 });
  drawSculptedCrest(aCtx, { metalFill: metalGrad, rubyFill: rubyGrad, bevelStroke: 'rgba(244, 232, 212, 0.42)', bevelWidth: 2.2 });
  // Subtle micro-brushed directional hairline texture across the metal inlay
  aCtx.save();
  aCtx.globalCompositeOperation = 'source-atop';
  aCtx.strokeStyle = 'rgba(255, 248, 236, 0.09)';
  aCtx.lineWidth = 1;
  for (let y = 0; y < size; y += 3) {
    aCtx.beginPath();
    aCtx.moveTo(0, y);
    aCtx.lineTo(size, y + 26);
    aCtx.stroke();
  }
  aCtx.restore();

  // 2) Roughness: gleaming low-roughness satin metal (0.16) & polished ruby enamel (0.12)
  drawSculptedCrest(rCtx, { metalFill: '#2c2c2c', rubyFill: '#1e1e1e', bevelStroke: '#141414', bevelWidth: 3.0 });

  // 3) Bump: recessed stone pocket rim + gently proud chamfered metal marquetry relief
  drawSculptedCrest(bCtx, { metalFill: '#282828', rubyFill: '#282828', ox: 0, oy: 0, blur: 4 });
  drawSculptedCrest(bCtx, { metalFill: '#c8c8c8', rubyFill: '#dcdcdc', bevelStroke: '#f0f0f0', bevelWidth: 2.4 });

  // 4) Alpha mask: strictly the sculpted crest + soft 5px recessed shadow halo (ZERO circles!)
  drawSculptedCrest(mCtx, { metalFill: 'rgba(205, 205, 205, 1)', rubyFill: 'rgba(205, 205, 205, 1)', ox: 4, oy: 5, blur: 6 });
  drawSculptedCrest(mCtx, { metalFill: '#ffffff', rubyFill: '#ffffff', bevelStroke: '#ffffff', bevelWidth: 2.0 });

  return { albedo: albedoCanvas, roughness: roughnessCanvas, bump: bumpCanvas, alpha: alphaCanvas };
}

export function paintGlow(canvas) {
  const { width, height } = canvas;
  const context = canvas.getContext('2d');
  const gradient = context.createRadialGradient(width / 2, height / 2, 0, width / 2, height / 2, width / 2);
  gradient.addColorStop(0, 'rgba(255,255,255,1)');
  gradient.addColorStop(0.22, 'rgba(255,255,255,0.42)');
  gradient.addColorStop(0.55, 'rgba(255,255,255,0.08)');
  gradient.addColorStop(1, 'rgba(255,255,255,0)');
  context.fillStyle = gradient;
  context.fillRect(0, 0, width, height);
  return canvas;
}

// Vertical gradient from [offset, colour] stops, top to bottom.
export function paintGradient(canvas, stops) {
  const context = canvas.getContext('2d');
  const gradient = context.createLinearGradient(0, 0, 0, canvas.height);
  for (const [offset, color] of stops) gradient.addColorStop(offset, color);
  context.fillStyle = gradient;
  context.fillRect(0, 0, canvas.width, canvas.height);
  return canvas;
}

// Authentic 35mm cinema celluloid tile with dense compact rounded sprocket perforations
// along both narrow edge tracks, matching real Kodak 35mm film proportions.
export function paintSprockets(canvas, { tileWidth, stripHeight, border, holesPerTile = 20 }) {
  const { width, height } = canvas;
  const context = canvas.getContext('2d');
  context.clearRect(0, 0, width, height);

  // Glossy obsidian celluloid base with subtle edge catchlights
  const baseGrad = context.createLinearGradient(0, 0, 0, height);
  baseGrad.addColorStop(0, '#1a1c26');
  baseGrad.addColorStop(0.05, '#06070c');
  baseGrad.addColorStop(0.5, '#040509');
  baseGrad.addColorStop(0.95, '#06070c');
  baseGrad.addColorStop(1, '#171a24');
  context.fillStyle = baseGrad;
  context.fillRect(0, 0, width, height);

  const edge = (border / stripHeight) * height;
  // Subtle outer celluloid edge catchlights only — zero inner hairline box around frames
  context.fillStyle = 'rgba(220, 232, 255, 0.18)';
  context.fillRect(0, 0, width, 1.5);
  context.fillRect(0, height - 1.5, width, 1.5);

  // Compact authentic 35mm sprocket proportions (~20 perforations per cinema frame)
  const pitch = width / holesPerTile;
  const holeHeight = edge * 0.54;
  const worldPerPxX = tileWidth / width;
  const worldPerPxY = stripHeight / height;
  const holeWorldH = holeHeight * worldPerPxY;
  const holeWidth = Math.min(pitch * 0.54, (holeWorldH * 1.12) / worldPerPxX);
  const radius = Math.min(holeWidth, holeHeight) * 0.2;

  const punchRect = (x, y, w, h, r) => {
    context.beginPath();
    context.moveTo(x + r, y);
    context.arcTo(x + w, y, x + w, y + h, r);
    context.arcTo(x + w, y + h, x, y + h, r);
    context.arcTo(x, y + h, x, y, r);
    context.arcTo(x, y, x + w, y, r);
    context.closePath();
    context.fill();
  };

  const tops = [
    (edge - holeHeight) * 0.5,
    height - edge + (edge - holeHeight) * 0.5,
  ];

  context.globalCompositeOperation = 'destination-out';
  context.fillStyle = '#000';
  for (let i = 0; i < holesPerTile; i += 1) {
    const cx = (i + 0.5) * pitch;
    const x = cx - holeWidth * 0.5;
    for (const top of tops) {
      punchRect(x, top, holeWidth, holeHeight, radius);
    }
  }
  context.globalCompositeOperation = 'source-over';
  return canvas;
}
