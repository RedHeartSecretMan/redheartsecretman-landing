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

// Dream-like nebula: domain-warped noise in violet, rose and blue on near black.
export function paintNebula(canvas, seed = 5) {
  const { width, height } = canvas;
  const context = canvas.getContext('2d');
  const image = context.createImageData(width, height);
  const warp = valueNoise(seed);
  const cloud = valueNoise(seed + 9);
  const tint = valueNoise(seed + 17);
  const aspect = width / height;
  for (let y = 0; y < height; y += 1) {
    const v = y / height;
    const band = Math.exp(-((v - 0.4) ** 2) / 0.05);
    for (let x = 0; x < width; x += 1) {
      const u = (x / width) * aspect;
      const qx = fbm(warp, u * 1.6, v * 1.6, 4);
      const qy = fbm(warp, u * 1.6 + 5.2, v * 1.6 + 1.3, 4);
      const density = Math.max(0, fbm(cloud, u * 2.2 + qx * 1.8, v * 2.2 + qy * 1.8) - 0.36) * 2.6 * (0.3 + band);
      const t = fbm(tint, u * 1.3, v * 1.3, 3);
      const index = (y * width + x) * 4;
      image.data[index] = Math.min(255, 9 + density * (132 * t + 46 * (1 - t)));
      image.data[index + 1] = Math.min(255, 8 + density * (52 * t + 74 * (1 - t)));
      image.data[index + 2] = Math.min(255, 17 + density * (118 * t + 156 * (1 - t)));
      image.data[index + 3] = 255;
    }
  }
  context.putImageData(image, 0, 0);
  return canvas;
}

export function paintGlow(canvas) {
  const { width, height } = canvas;
  const context = canvas.getContext('2d');
  const gradient = context.createRadialGradient(width / 2, height / 2, 0, width / 2, height / 2, width / 2);
  gradient.addColorStop(0, 'rgba(255,255,255,1)');
  gradient.addColorStop(0.25, 'rgba(255,255,255,0.45)');
  gradient.addColorStop(0.6, 'rgba(255,255,255,0.1)');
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

// One repeatable tile of film base with a square sprocket hole in each edge band.
// `tileWidth`, `stripHeight` and `border` are world sizes, so holes stay square.
export function paintSprockets(canvas, { tileWidth, stripHeight, border }) {
  const { width, height } = canvas;
  const context = canvas.getContext('2d');
  context.fillStyle = '#0d0d14';
  context.fillRect(0, 0, width, height);
  const edge = (border / stripHeight) * height;
  context.fillStyle = 'rgba(255,255,255,0.08)';
  context.fillRect(0, edge - 3, width, 3);
  context.fillRect(0, height - edge, width, 3);
  const hole = Math.min(tileWidth * 0.52, border * 0.42);
  const holeWidth = (hole / tileWidth) * width;
  const holeHeight = (hole / stripHeight) * height;
  const x = (width - holeWidth) / 2;
  const radius = Math.min(holeWidth, holeHeight) * 0.18;
  context.globalCompositeOperation = 'destination-out';
  for (const top of [(edge - holeHeight) / 2, height - edge + (edge - holeHeight) / 2]) {
    context.beginPath();
    context.moveTo(x + radius, top);
    context.arcTo(x + holeWidth, top, x + holeWidth, top + holeHeight, radius);
    context.arcTo(x + holeWidth, top + holeHeight, x, top + holeHeight, radius);
    context.arcTo(x, top + holeHeight, x, top, radius);
    context.arcTo(x, top, x + holeWidth, top, radius);
    context.fill();
  }
  context.globalCompositeOperation = 'source-over';
  return canvas;
}
