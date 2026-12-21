// Three explicit quality tiers shared by every WebGL pipeline in the page:
// CRT stage + film wall, About paper envelope, and Contact titanium plaque.
// Because the rendering pipelines now use single-pass shared FBO smoke,
// progressive Dual-Kawase halation, static/dynamic card separation, and batched
// geometry, even the 1080p tier runs at crisp native sharpness with full
// 5-octave smoke, mipmaps, 60fps+ live cards, and full-clarity typography —
// never blurring mid- or low-end machines.
const LOGICAL_CARD_WIDTH = 1280;
const LOGICAL_CARD_HEIGHT = 800;

export const QUALITY_TIERS = ['4k', '2k', '1080p'];

export const QUALITY_PROFILES = {
  '4k': {
    label: '4K',
    cardWidth: 3840,
    cardHeight: 2400,
    livePanelWidth: 768,
    livePanelHeight: 704,
    pixelBudget: 3840 * 2160,
    maxPixelRatio: 2.5,
    msaaSamples: 4,
    bloomLevels: 4,
    cardUpdateMs: 34,
    anisotropy: 16,
    cardMipmaps: true,
    bootWidth: 1600,
    bootHeight: 1000,
    crtWidth: 1280,
    crtHeight: 960,
    smokeWidth: 480,
    smokeHeight: 300,
    fogOctaves: 5,
    envelopePixelRatio: 2.5,
    envelopeTextureScale: 1,
    envelopeShadowMap: 1024,
    plaquePixelRatio: 2.25,
    plaqueTextureScale: 1,
  },
  '2k': {
    label: '2K',
    cardWidth: 2560,
    cardHeight: 1600,
    livePanelWidth: 768,
    livePanelHeight: 704,
    pixelBudget: 3200 * 2000,
    maxPixelRatio: 2,
    msaaSamples: 4,
    bloomLevels: 3,
    cardUpdateMs: 38,
    anisotropy: 16,
    cardMipmaps: true,
    bootWidth: 1440,
    bootHeight: 900,
    crtWidth: 1152,
    crtHeight: 864,
    smokeWidth: 448,
    smokeHeight: 280,
    fogOctaves: 5,
    envelopePixelRatio: 2,
    envelopeTextureScale: 1,
    envelopeShadowMap: 1024,
    plaquePixelRatio: 2,
    plaqueTextureScale: 1,
  },
  '1080p': {
    label: '1080p',
    cardWidth: 1920,
    cardHeight: 1200,
    livePanelWidth: 704,
    livePanelHeight: 640,
    pixelBudget: 2880 * 1800,
    maxPixelRatio: 2,
    msaaSamples: 2,
    bloomLevels: 3,
    cardUpdateMs: 40,
    anisotropy: 8,
    cardMipmaps: true,
    bootWidth: 1280,
    bootHeight: 800,
    crtWidth: 1024,
    crtHeight: 768,
    smokeWidth: 384,
    smokeHeight: 240,
    fogOctaves: 5,
    envelopePixelRatio: 2,
    envelopeTextureScale: 1,
    envelopeShadowMap: 1024,
    plaquePixelRatio: 2,
    plaqueTextureScale: 1,
  },
};

const SOFTWARE_RENDERER = /SwiftShader|llvmpipe|softpipe|lavapipe|Software Renderer|Microsoft Basic Render|Basic Render Driver/i;
const APPLE_GPU = /Apple M\d|\bApple GPU\b|Metal Renderer: Apple/i;
const APPLE_PRO_GPU = /Apple M\d+\s*(Pro|Max|Ultra)/i;
const INTEGRATED_GPU = /Intel\(R\) (HD|UHD|Iris)|Iris\(R\) Xe|Iris\(TM\) Plus|UHD Graphics|HD Graphics|Radeon\(TM\) Graphics|Radeon Graphics|Radeon\s+\d{3}M|Vega \d+ Graphics|Mali|Adreno|PowerVR/i;
const NVIDIA_RTX = /\bRTX\b/i;
const NVIDIA_GTX = /\bGTX\b/i;
const NVIDIA_MX = /\bMX\s*\d{3}\b/i;
const AMD_RX = /\bRX\s*(\d{3,4})\b/i;
const AMD_PRO = /Radeon Pro/i;
const AMD_PRO_HIGH = /Radeon Pro (W|VII)\b/i;
const INTEL_ARC = /\bArc(?:\s*\((?:TM|R)\))?\s*([AB]\d{2,3})\b/i;
const INTEL_ARC_ANY = /\bIntel\s*(?:\(R\)\s*)?(?:Arc)\b/i;
const QUADRO_TESLA = /Quadro|Tesla/i;

export function gpuRendererFromGL(gl) {
  if (!gl) return '';
  try {
    const debugInfo = gl.getExtension('WEBGL_debug_renderer_info');
    const label = debugInfo
      ? gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL)
      : gl.getParameter(gl.RENDERER);
    return String(label || '');
  } catch {
    return '';
  }
}

// Best-effort hardware class from the WebGL renderer string. Browser strings
// vary across Chrome/Edge/Firefox/Safari and may be masked for privacy; callers
// fall back to CPU/RAM and platform when the result is 'unknown'.
export function classifyGpu(gpuRenderer = '') {
  const gpu = String(gpuRenderer || '');
  if (!gpu) return 'unknown';
  if (SOFTWARE_RENDERER.test(gpu)) return 'software';
  if (APPLE_GPU.test(gpu)) return APPLE_PRO_GPU.test(gpu) ? 'high' : 'apple';
  if (INTEGRATED_GPU.test(gpu)) return 'integrated';
  if (NVIDIA_MX.test(gpu)) return 'low';
  if (NVIDIA_RTX.test(gpu) || QUADRO_TESLA.test(gpu)) return 'high';
  if (INTEL_ARC.test(gpu)) {
    const model = gpu.match(INTEL_ARC)[1];
    return /^A3/i.test(model) ? 'mid' : 'high';
  }
  if (INTEL_ARC_ANY.test(gpu)) return 'mid';
  const rx = gpu.match(AMD_RX);
  if (rx) {
    const model = Number(rx[1]);
    if (rx[1].length === 4) return model >= 6000 ? 'high' : 'mid';
    return model >= 550 ? 'mid' : 'low';
  }
  if (AMD_PRO.test(gpu)) return AMD_PRO_HIGH.test(gpu) ? 'high' : 'mid';
  if (NVIDIA_GTX.test(gpu)) return 'mid';
  if (/\bNVIDIA\b|\bGeForce\b/i.test(gpu)) return 'mid';
  if (/\bIntel\b/i.test(gpu)) return 'integrated';
  return 'unknown';
}

function hasResources({ hardwareConcurrency = 0, deviceMemory = 0 } = {}) {
  const cores = Number(hardwareConcurrency) || 0;
  const memory = Number(deviceMemory) || 0;
  // Browser values are privacy-limited: 0 means unknown, deviceMemory is capped
  // at 8GB in Chromium. Unknown signals never block a lower tier.
  return {
    mid: (cores === 0 || cores >= 4) && (memory === 0 || memory >= 8),
    high: (cores === 0 || cores >= 8) && (memory === 0 || memory >= 8),
  };
}

export function normalizeQualityTier(value) {
  if (!value) return null;
  const tier = String(value).trim().toLowerCase();
  if (tier === '4k' || tier === '2160p' || tier === 'uhd') return '4k';
  if (tier === '2k' || tier === '1440p' || tier === 'qhd') return '2k';
  if (tier === '1080p' || tier === '1080' || tier === 'fhd') return '1080p';
  // 1080p is the floor: lower requests are raised to the minimum tier.
  if (tier === '720p' || tier === '720' || tier === 'hd') return '1080p';
  return null;
}

export function pickRenderTier({
  userAgent = '',
  platform = '',
  maxTouchPoints = 0,
  coarsePointer = false,
  viewportWidth = 1280,
  viewportHeight = 800,
  gpuRenderer = '',
  hardwareConcurrency = 0,
  deviceMemory = 0,
  requestedTier = null,
} = {}) {
  const forced = normalizeQualityTier(requestedTier);
  if (forced) return forced;

  const ua = String(userAgent);
  const plat = String(platform);
  const ipadOS = /Macintosh/i.test(ua) && maxTouchPoints > 1;
  const mobile = /Android|iPhone|iPad|iPod|Mobile|HarmonyOS/i.test(ua)
    || ipadOS
    || (coarsePointer && Math.min(viewportWidth, viewportHeight) <= 820);

  // Phones, tablets and software renderers use the crisp 1080p profile.
  if (mobile) return '1080p';

  const gpuClass = classifyGpu(gpuRenderer);
  if (gpuClass === 'software') return '1080p';

  const resources = hasResources({ hardwareConcurrency, deviceMemory });
  const isMac = /Mac/i.test(plat) || /Macintosh/i.test(ua);

  if (isMac) {
    if (gpuClass === 'high') return resources.high ? '4k' : resources.mid ? '2k' : '1080p';
    if (gpuClass === 'apple' || gpuClass === 'mid') return resources.mid ? '2k' : '1080p';
    if (gpuClass === 'integrated') return '1080p';
    // Masked GPU string on macOS: use CPU/RAM fallback and stay conservative.
    return resources.high ? '2k' : '1080p';
  }

  // Windows, Linux, ChromeOS and other desktops.
  if (gpuClass === 'high') return resources.high ? '4k' : resources.mid ? '2k' : '1080p';
  if (gpuClass === 'mid' || gpuClass === 'apple') return resources.mid ? '2k' : '1080p';
  // Unknown/masked desktop GPU: strong CPU/RAM earns 2K, otherwise minimum tier.
  if (gpuClass === 'unknown') return resources.high ? '2k' : '1080p';
  return '1080p';
}

export function resolveRenderQuality({
  userAgent = '',
  platform = '',
  maxTouchPoints = 0,
  coarsePointer = false,
  viewportWidth = 1280,
  viewportHeight = 800,
  maxTextureSize = 4096,
  gpuRenderer = '',
  hardwareConcurrency = 0,
  deviceMemory = 0,
  requestedTier = null,
} = {}) {
  const ua = String(userAgent);
  const plat = String(platform);
  const ipadOS = /Macintosh/i.test(ua) && maxTouchPoints > 1;
  const mobile = /Android|iPhone|iPad|iPod|Mobile|HarmonyOS/i.test(ua)
    || ipadOS
    || (coarsePointer && Math.min(viewportWidth, viewportHeight) <= 820);
  const windows = /Windows/i.test(plat) || /Windows NT/i.test(ua);

  const tier = pickRenderTier({
    userAgent,
    platform,
    maxTouchPoints,
    coarsePointer,
    viewportWidth,
    viewportHeight,
    gpuRenderer,
    hardwareConcurrency,
    deviceMemory,
    requestedTier,
  });
  const gpuClass = classifyGpu(gpuRenderer);
  const profile = QUALITY_PROFILES[tier];
  const viewportArea = Math.max(1, viewportWidth * viewportHeight);
  const maxPixelRatio = Math.round(
    Math.min(profile.maxPixelRatio, Math.sqrt(profile.pixelBudget / viewportArea)) * 1000,
  ) / 1000;

  let cardWidth = profile.cardWidth;
  let cardHeight = profile.cardHeight;

  // Keep film textures inside the GPU's max texture size (low-end phones).
  const limit = Number.isFinite(maxTextureSize) && maxTextureSize > 0 ? maxTextureSize : 4096;
  if (cardWidth > limit) {
    cardWidth = Math.max(640, Math.floor(limit));
    cardHeight = Math.round((cardWidth * LOGICAL_CARD_HEIGHT) / LOGICAL_CARD_WIDTH);
  }
  if (cardHeight > limit) {
    cardHeight = Math.max(400, Math.floor(limit));
    cardWidth = Math.round((cardHeight * LOGICAL_CARD_WIDTH) / LOGICAL_CARD_HEIGHT);
  }

  return {
    tier,
    label: profile.label,
    gpuClass,
    mobile,
    windows,
    cardWidth,
    cardHeight,
    livePanelWidth: profile.livePanelWidth,
    livePanelHeight: profile.livePanelHeight,
    maxPixelRatio,
    msaaSamples: profile.msaaSamples,
    bloomLevels: profile.bloomLevels,
    cardUpdateMs: profile.cardUpdateMs,
    anisotropy: profile.anisotropy,
    cardMipmaps: profile.cardMipmaps,
    bootWidth: profile.bootWidth,
    bootHeight: profile.bootHeight,
    crtWidth: profile.crtWidth,
    crtHeight: profile.crtHeight,
    smokeWidth: profile.smokeWidth,
    smokeHeight: profile.smokeHeight,
    fogOctaves: profile.fogOctaves,
    envelopePixelRatio: profile.envelopePixelRatio,
    envelopeTextureScale: profile.envelopeTextureScale,
    envelopeShadowMap: profile.envelopeShadowMap,
    plaquePixelRatio: profile.plaquePixelRatio,
    plaqueTextureScale: profile.plaqueTextureScale,
  };
}

export function detectRenderQuality({ maxTextureSize = 4096, gpuRenderer = '' } = {}) {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return resolveRenderQuality({ maxTextureSize, gpuRenderer });
  }
  const coarsePointer = Boolean(window.matchMedia?.('(pointer: coarse)')?.matches);
  let requestedTier = null;
  try {
    requestedTier = new URLSearchParams(window.location.search).get('quality');
  } catch {
    requestedTier = null;
  }
  return resolveRenderQuality({
    userAgent: navigator.userAgent || '',
    platform: navigator.platform || '',
    maxTouchPoints: navigator.maxTouchPoints || 0,
    coarsePointer,
    viewportWidth: window.innerWidth || 1280,
    viewportHeight: window.innerHeight || 800,
    maxTextureSize,
    gpuRenderer,
    hardwareConcurrency: navigator.hardwareConcurrency || 0,
    deviceMemory: navigator.deviceMemory || 0,
    requestedTier,
  });
}
