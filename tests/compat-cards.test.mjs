import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { resolveRenderQuality, classifyGpu, QUALITY_TIERS, QUALITY_PROFILES, normalizeQualityTier } from '../scene/quality.mjs';
import { createPlaqueCord } from '../scene/plaque-cord.mjs';
import { splitMixedScriptRuns, measureMixedLayout, paintMixedLayout } from '../scene/plaque-text-layout.mjs';
import { createNoiseLutTexture, IGN_DITHER_GLSL, mergeStaticGeometries } from '../scene/gpu-utils.mjs';
import { LIVE_PANEL_RECT, paintProjectCardLive } from '../scene/cards.mjs';
import * as THREE from '../vendor/three.module.js';

const read = (name) => readFileSync(new URL(`../${name}`, import.meta.url), 'utf8');

test('three quality tiers cover 4K, 2K and 1080p minimum with automatic selection and URL override', () => {
  assert.deepEqual(QUALITY_TIERS, ['4k', '2k', '1080p']);
  assert.deepEqual(
    Object.fromEntries(QUALITY_TIERS.map((tier) => [tier, [QUALITY_PROFILES[tier].cardWidth, QUALITY_PROFILES[tier].cardHeight]])),
    { '4k': [3840, 2400], '2k': [2560, 1600], '1080p': [1920, 1200] },
  );
  assert.equal(normalizeQualityTier('1440p'), '2k');
  assert.equal(normalizeQualityTier('2160p'), '4k');
  assert.equal(normalizeQualityTier('fhd'), '1080p');
  assert.equal(normalizeQualityTier('720p'), '1080p');
  assert.equal(normalizeQualityTier('720'), '1080p');
  assert.equal(normalizeQualityTier('nonsense'), null);

  const phone = resolveRenderQuality({
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1',
    platform: 'iPhone',
    maxTouchPoints: 5,
    viewportWidth: 390,
    viewportHeight: 844,
    maxTextureSize: 4096,
  });
  assert.equal(phone.tier, '1080p');
  assert.deepEqual([phone.cardWidth, phone.cardHeight], [1920, 1200]);
  assert.equal(phone.msaaSamples, 2);
  assert.equal(phone.maxPixelRatio, 2);
  assert.equal(phone.envelopePixelRatio, 2);
  assert.equal(phone.plaquePixelRatio, 2);
  assert.equal(phone.cardMipmaps, true);
  assert.equal(phone.envelopeTextureScale, 1);
  assert.equal(phone.plaqueTextureScale, 1);

  const windowsIntegrated = resolveRenderQuality({
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/140',
    platform: 'Win32',
    gpuRenderer: 'ANGLE (Intel, Intel(R) Iris(R) Xe Graphics, OpenGL 3.0)',
    viewportWidth: 1440,
    viewportHeight: 900,
    maxTextureSize: 8192,
    hardwareConcurrency: 8,
    deviceMemory: 8,
  });
  assert.equal(windowsIntegrated.tier, '1080p');
  assert.deepEqual([windowsIntegrated.cardWidth, windowsIntegrated.cardHeight], [1920, 1200]);
  assert.equal(windowsIntegrated.msaaSamples, 2);
  assert.equal(windowsIntegrated.fogOctaves, 5);
  assert.equal(windowsIntegrated.cardMipmaps, true);
  assert.ok(windowsIntegrated.cardUpdateMs <= 40);
  assert.equal(windowsIntegrated.maxPixelRatio, 2);

  const windowsDedicated = resolveRenderQuality({
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/140',
    platform: 'Win32',
    gpuRenderer: 'ANGLE (NVIDIA, NVIDIA GeForce RTX 3060 Laptop GPU, Direct3D11 vs_5_0 ps_5_0)',
    viewportWidth: 1440,
    viewportHeight: 900,
    maxTextureSize: 8192,
    hardwareConcurrency: 12,
    deviceMemory: 16,
  });
  assert.equal(windowsDedicated.tier, '4k');
  assert.deepEqual([windowsDedicated.cardWidth, windowsDedicated.cardHeight], [3840, 2400]);
  assert.equal(windowsDedicated.msaaSamples, 4);
  assert.equal(windowsDedicated.fogOctaves, 5);
  assert.equal(windowsDedicated.envelopeTextureScale, 1);
  assert.equal(windowsDedicated.plaqueTextureScale, 1);

  const windowsMidDedicated = resolveRenderQuality({
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/140',
    platform: 'Win32',
    gpuRenderer: 'ANGLE (NVIDIA, NVIDIA GeForce GTX 1660 SUPER Direct3D11 vs_5_0 ps_5_0)',
    viewportWidth: 1440,
    viewportHeight: 900,
    maxTextureSize: 8192,
    hardwareConcurrency: 8,
    deviceMemory: 8,
  });
  assert.equal(windowsMidDedicated.tier, '2k');
  assert.deepEqual([windowsMidDedicated.cardWidth, windowsMidDedicated.cardHeight], [2560, 1600]);
  assert.equal(windowsMidDedicated.msaaSamples, 4);
  assert.equal(windowsMidDedicated.fogOctaves, 5);
  assert.equal(windowsMidDedicated.envelopeTextureScale, 1);
  assert.equal(windowsMidDedicated.plaqueTextureScale, 1);

  const mac = resolveRenderQuality({
    userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Chrome/140',
    platform: 'MacIntel',
    gpuRenderer: 'ANGLE (Apple, ANGLE Metal Renderer: Apple M2 Max, Unspecified Version)',
    viewportWidth: 1440,
    viewportHeight: 900,
    maxTextureSize: 16384,
  });
  assert.equal(mac.tier, '4k');
  assert.deepEqual([mac.cardWidth, mac.cardHeight], [3840, 2400]);
  assert.equal(mac.msaaSamples, 4);
  assert.equal(mac.maxPixelRatio, 2.5);
  assert.equal(mac.envelopePixelRatio, 2.5);
  assert.equal(mac.plaquePixelRatio, 2.25);

  const intelMac = resolveRenderQuality({
    userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Chrome/140',
    platform: 'MacIntel',
    gpuRenderer: 'ANGLE (Intel, Intel(R) Iris(TM) Plus Graphics, OpenGL 3.0)',
    viewportWidth: 1440,
    viewportHeight: 900,
    maxTextureSize: 8192,
  });
  assert.equal(intelMac.tier, '1080p');

  const forced = resolveRenderQuality({
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Mobile/15E148',
    platform: 'iPhone',
    maxTouchPoints: 5,
    viewportWidth: 390,
    viewportHeight: 844,
    maxTextureSize: 4096,
    requestedTier: '4k',
  });
  assert.equal(forced.tier, '4k');
  assert.deepEqual([forced.cardWidth, forced.cardHeight], [3840, 2400]);

  const clamped = resolveRenderQuality({
    userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Chrome/140',
    platform: 'MacIntel',
    viewportWidth: 1440,
    viewportHeight: 900,
    requestedTier: '720p',
  });
  assert.equal(clamped.tier, '1080p');

  const lowEnd = resolveRenderQuality({
    userAgent: 'Android Mobile',
    platform: 'Linux armv8l',
    coarsePointer: true,
    viewportWidth: 360,
    viewportHeight: 740,
    maxTextureSize: 1024,
  });
  assert.equal(lowEnd.tier, '1080p');
  assert.ok(lowEnd.cardWidth <= 1024 && lowEnd.cardHeight <= 1024);

  for (const tier of QUALITY_TIERS) {
    const p = QUALITY_PROFILES[tier];
    assert.ok(p.envelopePixelRatio >= 2 && p.envelopeTextureScale === 1 && p.envelopeShadowMap >= 1024);
    assert.ok(p.plaquePixelRatio >= 2 && p.plaqueTextureScale === 1);
    assert.ok(p.livePanelWidth >= 700 && p.livePanelHeight >= 640);
    assert.ok(p.smokeWidth >= 320 && p.smokeHeight >= 200);
    assert.ok(p.bloomLevels === 3 || p.bloomLevels === 4);
    assert.equal(p.cardMipmaps, true);
    assert.equal(p.fogOctaves, 5);
  }
  assert.equal(QUALITY_PROFILES['4k'].bloomLevels, 4);
  assert.equal(QUALITY_PROFILES['2k'].bloomLevels, 3);
  assert.equal(QUALITY_PROFILES['1080p'].bloomLevels, 3);
  assert.ok(QUALITY_PROFILES['4k'].cardWidth > QUALITY_PROFILES['2k'].cardWidth);
  assert.ok(QUALITY_PROFILES['2k'].cardWidth > QUALITY_PROFILES['1080p'].cardWidth);
});

test('GPU classification and resource fallbacks cover common desktop and mobile setups', () => {
  assert.equal(classifyGpu('ANGLE (Apple, ANGLE Metal Renderer: Apple M2 Max, Unspecified Version)'), 'high');
  assert.equal(classifyGpu('Apple M2'), 'apple');
  assert.equal(classifyGpu('ANGLE (NVIDIA, NVIDIA GeForce RTX 4070 Direct3D11 vs_5_0 ps_5_0)'), 'high');
  assert.equal(classifyGpu('ANGLE (NVIDIA, NVIDIA GeForce GTX 1660 SUPER Direct3D11 vs_5_0 ps_5_0)'), 'mid');
  assert.equal(classifyGpu('ANGLE (NVIDIA, NVIDIA GeForce MX450 Direct3D11 vs_5_0 ps_5_0)'), 'low');
  assert.equal(classifyGpu('ANGLE (AMD, AMD Radeon RX 7800 XT Direct3D11 vs_5_0 ps_5_0)'), 'high');
  assert.equal(classifyGpu('ANGLE (AMD, AMD Radeon RX 580 Direct3D11 vs_5_0 ps_5_0)'), 'mid');
  assert.equal(classifyGpu('ANGLE (AMD, AMD Radeon(TM) Graphics, OpenGL 3.0)'), 'integrated');
  assert.equal(classifyGpu('ANGLE (Intel, Intel(R) Arc(TM) A770 Graphics, OpenGL 4.6)'), 'high');
  assert.equal(classifyGpu('ANGLE (Intel, Intel(R) Arc(TM) A380 Graphics, OpenGL 4.6)'), 'mid');
  assert.equal(classifyGpu('ANGLE (Intel, Intel(R) Iris(R) Xe Graphics, OpenGL 3.0)'), 'integrated');
  assert.equal(classifyGpu('ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero), OpenGL 4.5))'), 'software');
  assert.equal(classifyGpu('llvmpipe (LLVM 15.0.7, 256 bits)'), 'software');
  assert.equal(classifyGpu('WebKit WebGL'), 'unknown');
  assert.equal(classifyGpu(''), 'unknown');

  const windows = (gpu, extra = {}) => resolveRenderQuality({
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/140',
    platform: 'Win32',
    gpuRenderer: gpu,
    hardwareConcurrency: 12,
    deviceMemory: 8,
    viewportWidth: 1440,
    viewportHeight: 900,
    maxTextureSize: 8192,
    ...extra,
  }).tier;
  const mac = (gpu, extra = {}) => resolveRenderQuality({
    userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Chrome/140',
    platform: 'MacIntel',
    gpuRenderer: gpu,
    hardwareConcurrency: 12,
    viewportWidth: 1440,
    viewportHeight: 900,
    maxTextureSize: 16384,
    ...extra,
  }).tier;
  const linux = (gpu, extra = {}) => resolveRenderQuality({
    userAgent: 'Mozilla/5.0 (X11; Linux x86_64) Chrome/140',
    platform: 'Linux x86_64',
    gpuRenderer: gpu,
    hardwareConcurrency: 8,
    deviceMemory: 8,
    viewportWidth: 1440,
    viewportHeight: 900,
    maxTextureSize: 8192,
    ...extra,
  }).tier;

  assert.equal(windows('ANGLE (NVIDIA, NVIDIA GeForce RTX 4070 Direct3D11 vs_5_0 ps_5_0)'), '4k');
  assert.equal(windows('ANGLE (AMD, AMD Radeon RX 7800 XT Direct3D11 vs_5_0 ps_5_0)'), '4k');
  assert.equal(windows('ANGLE (Intel, Intel(R) Arc(TM) A770 Graphics, OpenGL 4.6)'), '4k');
  assert.equal(windows('ANGLE (Intel, Intel(R) Arc(TM) A380 Graphics, OpenGL 4.6)'), '2k');
  assert.equal(windows('ANGLE (NVIDIA, NVIDIA GeForce GTX 1660 SUPER Direct3D11 vs_5_0 ps_5_0)'), '2k');
  assert.equal(windows('ANGLE (AMD, AMD Radeon RX 580 Direct3D11 vs_5_0 ps_5_0)'), '2k');
  assert.equal(windows('ANGLE (NVIDIA, NVIDIA GeForce MX450 Direct3D11 vs_5_0 ps_5_0)'), '1080p');
  assert.equal(windows('ANGLE (Intel, Intel(R) Iris(R) Xe Graphics, OpenGL 3.0)'), '1080p');
  assert.equal(windows('ANGLE (NVIDIA, NVIDIA GeForce RTX 4070 Direct3D11 vs_5_0 ps_5_0)', { hardwareConcurrency: 4 }), '2k');
  assert.equal(windows('ANGLE (NVIDIA, NVIDIA GeForce RTX 4070 Direct3D11 vs_5_0 ps_5_0)', { deviceMemory: 4 }), '1080p');
  assert.equal(windows(''), '2k');
  assert.equal(windows('', { hardwareConcurrency: 4, deviceMemory: 4 }), '1080p');
  assert.equal(windows('ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero), OpenGL 4.5))'), '1080p');
  assert.equal(windows('ANGLE (Intel, Intel(R) Iris(R) Xe Graphics, OpenGL 3.0)', { requestedTier: '4k' }), '4k');
  assert.equal(windows('ANGLE (NVIDIA, NVIDIA GeForce RTX 4070 Direct3D11 vs_5_0 ps_5_0)', { requestedTier: '1080p' }), '1080p');

  assert.equal(mac('ANGLE (Apple, ANGLE Metal Renderer: Apple M2 Max, Unspecified Version)'), '4k');
  assert.equal(mac('Apple M3 Pro'), '4k');
  assert.equal(mac('Apple M1'), '2k');
  assert.equal(mac('ANGLE (AMD, AMD Radeon Pro 5500M, OpenGL 4.1)'), '2k');
  assert.equal(mac('ANGLE (Intel, Intel(R) Iris(TM) Plus Graphics, OpenGL 3.0)'), '1080p');
  assert.equal(mac('WebKit WebGL', { hardwareConcurrency: 8 }), '2k');
  assert.equal(mac('WebKit WebGL', { hardwareConcurrency: 4 }), '1080p');

  assert.equal(linux('ANGLE (NVIDIA, NVIDIA GeForce RTX 3060 Direct3D11 vs_5_0 ps_5_0)', { hardwareConcurrency: 8 }), '4k');
  assert.equal(linux('ANGLE (NVIDIA, NVIDIA GeForce GTX 1060 Direct3D11 vs_5_0 ps_5_0)', { hardwareConcurrency: 4 }), '2k');
  assert.equal(linux('ANGLE (Intel, Intel(R) UHD Graphics 620, OpenGL 3.0)'), '1080p');
  assert.equal(linux('llvmpipe (LLVM 15.0.7, 256 bits)'), '1080p');
  assert.equal(linux(''), '2k');
  assert.equal(linux('', { hardwareConcurrency: 4, deviceMemory: 4 }), '1080p');

  const ipad = resolveRenderQuality({
    userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1',
    platform: 'MacIntel',
    maxTouchPoints: 5,
    gpuRenderer: 'Apple M2 Max',
    hardwareConcurrency: 8,
    viewportWidth: 1024,
    viewportHeight: 1366,
    maxTextureSize: 16384,
  });
  assert.equal(ipad.tier, '1080p');
});

test('all ten film cards share one editorial grid and omit decorative headers', () => {
  const cards = read('scene/cards.mjs');
  assert.doesNotMatch(cards, /drawLeftKicker/);
  assert.equal((cards.match(/^  drawEditorialColumn\(context, \{/gm) || []).length, 10);
  for (const phrase of [
    'PAGED KV-CACHE // BLOCK TABLE',
    '8x A100 SXM4 80GB //',
    'MODULAR BUNDLE BAY',
    'SCATTERING SPECKLE',
    'DIRECT PHASE RETRIEVAL',
    'UNIFIED MANIFEST',
    'EXIT-IP PROBE PIPELINE',
    'OBSERVATION TRACE',
    'DETERMINISTIC CLI',
  ]) {
    assert.ok(!cards.includes(phrase), `removed redundant header: ${phrase}`);
  }
  assert.doesNotMatch(cards, /REEL \$\{project\.number\}/);
  assert.doesNotMatch(cards, /BF16/);
  assert.match(cards, /'Qwen3-0\.6B'/);
});

test('the spine paper clamp uses restrained steel springs instead of gold', () => {
  const html = read('index.html');
  assert.match(html, /clip-steel-coil/);
  assert.match(html, /clip-steel-inlay/);
  assert.doesNotMatch(html, /clip-brass-coil|clip-gold-inlay/);
  assert.doesNotMatch(html, /#e8cc9e|#e8cfa2/);
});

test('the unified plaque rope simulates elastic stretching, rope flicks and full-page reach', () => {
  const cord = createPlaqueCord();
  const restLength = 3.67;
  cord.configure({ anchorX: 0, anchorY: 4.5, restBailX: 0, restBailY: 4.5 - restLength });
  cord.setBounds({ minX: -5.7, maxX: 5.7, minY: -3.0, maxY: 3.0, maxLength: 9.2 });
  cord.setWorldBounds({ minX: -8, maxX: 8, minY: -7, maxY: 4 });
  const dt = 1 / 60;
  const stepFor = (seconds) => {
    const count = Math.round(seconds / dt);
    for (let i = 0; i < count; i += 1) cord.step(dt);
  };

  stepFor(1.5);
  assert.equal(cord.nodeCount, 24);
  assert.ok(Math.abs(cord.offsetX) < 0.02 && Math.abs(cord.offsetY) < 0.02);
  assert.ok(Math.abs(cord.lengthRatio - 1) < 0.02);

  // The plaque can be lifted far up the Contact page and the rope goes slack.
  cord.beginDrag();
  cord.dragToOffset(0, 2.8);
  stepFor(1.2);
  assert.ok(cord.offsetY > 2.5, 'plaque should drag far upward');
  assert.ok(cord.lengthRatio < 0.5, 'lifted plaque should leave the cord slack');
  let maxBow = 0;
  let minY = Infinity;
  const p = cord.nodes;
  const n = cord.nodeCount;
  for (let i = 1; i < n - 1; i += 1) {
    maxBow = Math.max(maxBow, Math.abs(p[i * 3]));
    minY = Math.min(minY, p[i * 3 + 1]);
  }
  assert.ok(maxBow > 0.08, 'slack rope should bow sideways');
  assert.ok(minY < 4.5 - 1.0, 'slack rope should sag under gravity');
  cord.release();
  stepFor(6.5);
  assert.ok(Math.hypot(cord.offsetX, cord.offsetY) < 0.2);

  // Full-page corner reach and a continuous pendulum return after release.
  cord.beginDrag();
  cord.dragToOffset(4.6, -2.6);
  stepFor(1.2);
  assert.ok(cord.offsetX > 4.0 && cord.offsetY < -2.2, 'Contact page corner should be reachable');
  assert.ok(cord.lengthRatio > 1.7, 'cord should stretch strongly at the corner');
  cord.release();
  stepFor(0.4);
  assert.ok(Math.hypot(cord.velocityX, cord.velocityY) > 0.2 || Math.abs(cord.offsetX) > 0.5);
  let crossed = false;
  for (let i = 0; i < 720; i += 1) {
    cord.step(dt);
    if (cord.offsetX < 0.2 && Math.hypot(cord.velocityX, cord.velocityY) > 0.1) crossed = true;
  }
  assert.ok(crossed, 'released plaque should swing through instead of snapping to rest');

  // Dragging the rope itself moves the chain node and pulls the plaque with it.
  cord.reset();
  stepFor(1.0);
  const node = 11;
  cord.beginRopeDrag(node);
  cord.dragRopeTo(1.8, cord.nodes[node * 3 + 1]);
  stepFor(0.8);
  assert.ok(Math.abs(cord.nodes[node * 3] - 1.8) < 0.15, 'rope node should follow the pointer');
  assert.ok(cord.offsetX > 1.2, 'dragging the rope should pull the plaque sideways');
  cord.release();
  let maxPlaqueX = 0;
  for (let i = 0; i < 240; i += 1) {
    cord.step(dt);
    maxPlaqueX = Math.max(maxPlaqueX, Math.abs(cord.offsetX));
  }
  assert.ok(maxPlaqueX > 0.8, 'released rope should transmit momentum to the plaque');

  // Drag targets respect bounds and the stretch guard.
  cord.beginDrag();
  cord.dragToOffset(20, 20);
  stepFor(0.8);
  assert.ok(cord.offsetX <= 5.7 + 0.05 && cord.offsetY <= 3.0 + 0.05);
  assert.ok(cord.lengthRatio * restLength <= cord.maxLength + 0.25);

  // Moving the anchor live (e.g. the scroll-scaled clip) keeps the chain alive.
  cord.reset();
  stepFor(0.8);
  cord.setAnchor(0, 4.5 - 0.6);
  cord.step(dt);
  assert.equal(cord.nodes[0], 0);
  assert.ok(Math.abs(cord.nodes[1] - 3.9) < 0.5, 'top rope node should follow the moved anchor');
  assert.ok(Math.abs(cord.restLength - (3.9 - (4.5 - restLength))) < 0.05);
  stepFor(4.0);
  assert.ok(Math.hypot(cord.offsetX, cord.offsetY) < 0.3, 'plaque should settle under the moved anchor');

  // Violent rapid back-and-forth whips stay physically bounded without exploding speeds or NaNs.
  cord.reset();
  cord.beginDrag();
  for (let i = 0; i < 30; i += 1) {
    cord.dragToOffset(i % 2 === 0 ? 5.5 : -5.5, i % 3 === 0 ? 2.6 : -2.6);
    cord.step(dt);
    assert.ok(Number.isFinite(cord.velocityX) && Number.isFinite(cord.velocityY));
    assert.ok(Math.hypot(cord.velocityX, cord.velocityY) <= 18.5, 'plaque speed stays physically bounded');
  }
  cord.release();
  stepFor(0.5);
  for (let i = 0; i < cord.nodeCount * 3; i += 1) {
    assert.ok(Number.isFinite(cord.nodes[i]), 'rope nodes stay finite after rapid whip');
  }
});

test('the plaque scene wires the XPBD cord, full-page drag and clip-rod overlay', () => {
  const plaque = read('scene/metal-plaque.mjs');
  const cord = read('scene/plaque-cord.mjs');
  const html = read('index.html');
  const css = read('styles.css');
  assert.match(plaque, /createPlaqueCord/);
  assert.match(plaque, /plaque-text-layout\.mjs/);
  assert.match(plaque, /measureMixedLayout/);
  assert.match(plaque, /paintMixedLayout/);
  assert.match(plaque, /cord\.beginDrag\(\)/);
  assert.match(plaque, /cord\.dragToOffset\(/);
  assert.match(plaque, /cord\.beginRopeDrag\(/);
  assert.match(plaque, /cord\.dragRopeTo\(/);
  assert.match(plaque, /cord\.setWorldBounds/);
  assert.match(plaque, /hitTestRope/);
  assert.match(plaque, /section\.addEventListener\('pointerdown'/);
  assert.match(plaque, /setWorldBounds/);
  assert.match(plaque, /CLIP_ANCHOR_VB_Y = 94/);
  assert.match(plaque, /measureClip/);
  assert.match(plaque, /syncClipGeometry/);
  assert.match(cord, /setAnchor/);
  assert.match(plaque, /updateClipCordOverlay/);
  assert.match(plaque, /state\.swingVel/);
  assert.match(plaque, /state\.spinY/);
  assert.match(plaque, /state\.spinVelY/);
  assert.match(plaque, /finishPlaqueDragSpin/);
  assert.match(plaque, /spinMomentum/);
  assert.match(plaque, /probePlaque/);
  assert.match(plaque, /plaque-rotate/);
  assert.match(plaque, /rotatePxPerRadY/);
  assert.match(plaque, /finishPlaqueRotateDrag/);
  assert.match(plaque, /onMetalFrame/);
  assert.doesNotMatch(plaque, /resetRopeStraight|dragMode = dy > 0|pullTarget|stepRopePhysics/);
  assert.match(plaque, /let flipped = true/);
  assert.match(plaque, /contact-folio-frame/);
  assert.match(plaque, /measurePlaqueExtents/);
  assert.match(plaque, /updatePlaqueBounds/);
  assert.match(plaque, /innerWellBottom/);
  assert.match(plaque, /clip-cord-swivel/);
  assert.match(plaque, /dataset\.activeChannel/);
  assert.match(plaque, /clip-rope-foreground/);
  assert.match(plaque, /setViewOffset/);
  assert.match(plaque, /createTitaniumStudioEnvMap\(clipRopeRenderer\)/);
  assert.match(plaque, /clipRopeBackKey/);
  assert.match(plaque, /clipRopeKey\.position\.copy\(keyLight\.position\)/);
  assert.doesNotMatch(plaque, /patternTransform/);
  assert.match(html, /clip-rope-foreground/);
  assert.match(html, /clip-cord-overlay/);
  assert.doesNotMatch(html, /data-cord-path/);
  assert.doesNotMatch(html, /clip-cord-mask/);
  assert.match(html, /clip-cord-swivel/);
  assert.match(html, /clip-cord-hook/);
  assert.match(html, /class="ledger-location"[^>]*href="https:\/\/zh\.wikipedia\.org\/wiki\/%E4%B8%8A%E6%B5%B7"/);
  assert.doesNotMatch(html, /x="52" y="45\.6"|x="52" y="80\.4"|x="262"/);
  assert.match(html, /x="64" y="45\.6" width="5"/);
  assert.match(html, /x="251" y="45\.6" width="5"/);
  assert.match(html, /clip-cord-knot/);
  assert.match(html, /clip-cord-lock/);
  assert.match(html, /clip-cord-rod/);
  assert.match(html, /class="clip-crest"/);
  assert.match(html, /class="clip-crest" transform="translate\(160 65\.4\)"/);
  assert.match(html, /rotate\(90\) scale\(0\.23\) translate\(-32 -33\)/);
  assert.match(html, /id="clip-crest-glyph"/);
  assert.match(html, /class="crest-metal" href="#clip-crest-glyph"/);
  assert.match(html, /id="clip-crest-metal"/);
  assert.doesNotMatch(html, /points="160,62\.4 164\.5,66 160,69\.6 155\.5,66"/);
  assert.match(css, /\.clip-crest \.crest-shadow/);
  assert.match(css, /\.clip-crest \.crest-metal/);
  assert.doesNotMatch(css, /\.clip-crest \.crest-(ink|core)/);
  assert.doesNotMatch(html, /clip-cord-yarn/);
  assert.doesNotMatch(html, /<filter id="clip-shadow/);
  assert.match(html, /clip-shadow-soft/);
  assert.match(css, /\.clip-cord-overlay/);
  assert.match(css, /\.clip-rope-foreground/);
  assert.match(css, /clip-path:\s*inset\(71\.2% 0 1\.1% 0\)/);
  assert.match(css, /is-channel-active/);
  for (const [channel, hex] of [
    ['resume', '#3f527c'],
    ['github', '#ccb184'],
    ['scholar', '#cd8651'],
    ['location', '#b04035'],
  ]) {
    assert.match(css, new RegExp(`data-contact-channel='${channel}'[\\s\\S]*?--channel-color: ${hex}`));
    assert.match(plaque, new RegExp(`new THREE\\.Color\\(0x${hex.slice(1)}\\)`));
  }
  assert.doesNotMatch(plaque, /5ae296|e67b66|7ac8f8|dcd6cc|4ce88f|6ec4ff/);
  assert.match(cord, /grabSpread/);
  assert.match(cord, /bendStiffness/);
  assert.match(cord, /grabSmoothing/);
  assert.match(cord, /wallRestitution/);
  assert.match(cord, /constraintIterations/);
  assert.match(cord, /beginRopeDrag/);
  assert.match(cord, /quadraticDrag/);
  assert.doesNotMatch(cord, /speedSq\s*<\s*1e-5|offsetSq\s*<\s*4e-6/);
});
test('mixed Chinese, Latin and numeric plaque text aligns on optical ink centers', () => {
  assert.deepEqual(splitMixedScriptRuns('随时欢迎来信交流 · 上海 (UTC+8) ▋'), [
    { text: '随时欢迎来信交流', kind: 'cjk' },
    { text: ' ', kind: 'space' },
    { text: '·', kind: 'neutral' },
    { text: ' ', kind: 'space' },
    { text: '上海', kind: 'cjk' },
    { text: ' ', kind: 'space' },
    { text: '(UTC+8)', kind: 'latin' },
    { text: ' ', kind: 'space' },
    { text: '▋', kind: 'neutral' },
  ]);
  assert.deepEqual(
    splitMixedScriptRuns('可复现 AI 工具链（8 篇）').map((run) => [run.text, run.kind]),
    [
      ['可复现', 'cjk'],
      [' ', 'space'],
      ['AI', 'latin'],
      [' ', 'space'],
      ['工具链（', 'cjk'],
      ['8', 'latin'],
      [' ', 'space'],
      ['篇）', 'cjk'],
    ],
  );

  const charWidth = (ch) => {
    if (ch === ' ') return 6;
    if (ch === '·') return 6;
    if (ch === '▋') return 10;
    return ch.codePointAt(0) >= 0x2e80 ? 12 : 8;
  };
  const inkMetrics = (text) => {
    const width = [...text].reduce((sum, ch) => sum + charWidth(ch), 0);
    if (/^\s+$/.test(text)) return { width, actualBoundingBoxAscent: -9, actualBoundingBoxDescent: 9 };
    if (text.includes('上海')) return { width, actualBoundingBoxAscent: 19, actualBoundingBoxDescent: 16 };
    if (/^[\u4e00-\u9fff]+$/.test(text)) return { width, actualBoundingBoxAscent: 20, actualBoundingBoxDescent: 15 };
    if (text === '·') return { width, actualBoundingBoxAscent: 4, actualBoundingBoxDescent: -3 };
    if (text === '▋') return { width, actualBoundingBoxAscent: 16, actualBoundingBoxDescent: 16 };
    if (text === '(UTC+8)') return { width, actualBoundingBoxAscent: 17, actualBoundingBoxDescent: 9.4 };
    if (text === '13:48:39') return { width, actualBoundingBoxAscent: 17, actualBoundingBoxDescent: 9 };
    if (text === 'AI') return { width, actualBoundingBoxAscent: 20, actualBoundingBoxDescent: 11.6 };
    if (text === '[SYS::RDY] >') return { width, actualBoundingBoxAscent: 19, actualBoundingBoxDescent: 12.6 };
    if (text === 'WANG HAO') return { width, actualBoundingBoxAscent: 20, actualBoundingBoxDescent: 14.8 };
    return { width, actualBoundingBoxAscent: 18, actualBoundingBoxDescent: 12 };
  };
  const makeCtx = () => {
    const calls = [];
    const ctx = {
      textAlign: 'left',
      calls,
      measureText: inkMetrics,
      fillText(text, x, y) { calls.push({ op: 'fill', text, x, y, align: ctx.textAlign }); },
      strokeText(text, x, y) { calls.push({ op: 'stroke', text, x, y, align: ctx.textAlign }); },
    };
    return ctx;
  };

  // Relative mode: keep CJK on its native middle baseline, align digits and the
  // middle dot onto the CJK optical center instead of their own font metrics.
  const teleCtx = makeCtx();
  teleCtx.textAlign = 'right';
  const tele = measureMixedLayout(teleCtx, '上海  ·  13:48:39', 1000, 155, 'right', 'relative');
  assert.equal(tele.direct, false);
  assert.equal(tele.totalWidth, 118);
  assert.deepEqual(tele.inkItems.map((it) => [it.text, it.x, it.dy]), [
    ['上海', 882, 0],
    ['·', 918, 2],
    ['13:48:39', 936, 2.5],
  ]);
  paintMixedLayout(teleCtx, tele);
  assert.equal(teleCtx.textAlign, 'right');
  assert.deepEqual(teleCtx.calls, [
    { op: 'fill', text: '上海', x: 882, y: 155, align: 'left' },
    { op: 'fill', text: '·', x: 918, y: 157, align: 'left' },
    { op: 'fill', text: '13:48:39', x: 936, y: 157.5, align: 'left' },
  ]);

  const noteCtx = makeCtx();
  const note = measureMixedLayout(noteCtx, '可复现 AI 工具链', 1024, 622, 'center', 'relative');
  assert.equal(note.totalWidth, 100);
  assert.deepEqual(note.inkItems.map((it) => [it.text, it.x, +(it.dy.toFixed(3))]), [
    ['可复现', 974, 0],
    ['AI', 1016, 1.7],
    ['工具链', 1038, 0],
  ]);
  paintMixedLayout(noteCtx, note, { stroke: true, dx: -1.1, dy: -1.2 });
  assert.equal(noteCtx.calls.length, 3);
  assert.ok(noteCtx.calls.every((call) => call.op === 'stroke' && call.align === 'left'));
  assert.ok(Math.abs(noteCtx.calls[1].x - (1016 - 1.1)) < 1e-9);
  assert.ok(Math.abs(noteCtx.calls[1].y - (622 + 1.7 - 1.2)) < 1e-9);

  // OLED center mode: every script averages on y, while distinct neutral glyphs
  // (middle dot vs block cursor) are centered individually rather than pooled.
  const oledCtx = makeCtx();
  const oled = measureMixedLayout(oledCtx, '随时欢迎来信交流 · 上海 (UTC+8) ▋', 693.6, 70.72, 'center', 'center');
  assert.equal(oled.direct, false);
  assert.deepEqual(oled.inkItems.map((it) => [it.text, it.kind, +(it.dy.toFixed(3))]), [
    ['随时欢迎来信交流', 'cjk', 2],
    ['·', 'neutral', 3.5],
    ['上海', 'cjk', 2],
    ['(UTC+8)', 'latin', 3.8],
    ['▋', 'neutral', 0],
  ]);
  const cjkRuns = oled.inkItems.filter((it) => it.kind === 'cjk');
  const cjkCenter = cjkRuns.reduce((sum, it) => sum + it.dy + it.centerOffset, 0) / cjkRuns.length;
  assert.ok(Math.abs(cjkCenter) < 1e-9);
  for (const it of oled.inkItems) {
    if (it.kind === 'neutral') assert.ok(Math.abs(it.dy + it.centerOffset) < 1e-9);
  }
  assert.ok(Math.abs(oled.inkItems[3].dy + oled.inkItems[3].centerOffset) < 1e-9);
  assert.equal(oled.items[0].x, 693.6 - oled.totalWidth / 2);

  // Pure single-script lines stay as one draw call with original alignment;
  // center mode shifts the whole line as a unit for OLED tag / meter alignment.
  const nameCtx = makeCtx();
  nameCtx.textAlign = 'right';
  const name = measureMixedLayout(nameCtx, 'WANG HAO', 244, 155, 'left', 'relative');
  assert.equal(name.direct, true);
  assert.equal(name.directDy, 0);
  paintMixedLayout(nameCtx, name);
  assert.equal(nameCtx.textAlign, 'right');
  assert.deepEqual(nameCtx.calls, [{ op: 'fill', text: 'WANG HAO', x: 244, y: 155, align: 'left' }]);

  const tagCtx = makeCtx();
  const tag = measureMixedLayout(tagCtx, '[SYS::RDY] >', 42, 70.72, 'left', 'center');
  assert.equal(tag.direct, true);
  assert.ok(Math.abs(tag.directDy - 3.2) < 1e-9);
  paintMixedLayout(tagCtx, tag);
  assert.equal(tagCtx.calls.length, 1);
  assert.equal(tagCtx.calls[0].text, '[SYS::RDY] >');
  assert.ok(Math.abs(tagCtx.calls[0].y - (70.72 + 3.2)) < 1e-9);

  const emptyCtx = makeCtx();
  paintMixedLayout(emptyCtx, measureMixedLayout(emptyCtx, '   ', 0, 0, 'left', 'relative'));
  assert.equal(emptyCtx.calls.length, 0);
});

test('homepage backdrop and floor fog sample one synchronized smoke field', () => {
  const stage = read('scene/stage.mjs');
  assert.match(stage, /const SMOKE_FIELD_GLSL = \/\* glsl \*\/ `[\s\S]*?float smokeField\(/);
  // Smoke field is evaluated ONCE into shared smokeFieldTarget FBO, then sampled by backdrop, rear fog & floor mist
  assert.equal((stage.match(/\$\{SMOKE_FIELD_GLSL\}/g) || []).length, 1);
  assert.equal((stage.match(/\$\{SMOKE_MAPPING_GLSL\}/g) || []).length, 3);
  assert.equal((stage.match(/float fbm\(vec2 p\)/g) || []).length, 1);
  assert.equal((stage.match(/float noise\(vec2 p\)/g) || []).length, 1);
  assert.match(stage, /smokeFieldTarget/);
  assert.match(stage, /uniform sampler2D tSmokeField;/);
  assert.doesNotMatch(stage, /smokeDensity/);
  assert.doesNotMatch(stage, /uniform float seed|seed:\s*\{|layer\.speed|time \* 0\.85/);
  assert.match(stage, /const smokeTime = reduceMotion \? 0 : time;/);
  assert.match(stage, /smokePassMat\.uniforms\.time\.value = smokeTime;/);
  assert.match(stage, /studioBgMat\.uniforms\.time\.value = smokeTime;/);
  assert.match(stage, /backFogMat\.uniforms\.time\.value = smokeTime;/);
  assert.match(stage, /layer\.mat\.uniforms\.time\.value = smokeTime;/);
  assert.match(stage, /vec2 backdropSmokeUv\(vec2 screenUv\)/);
  assert.equal((stage.match(/backdropSmokeUv\(screenUv\)/g) || []).length, 2);
  assert.match(stage, /vec2 p = \(uv - vec2\(0\.5, 0\.46\)\) \* vec2\(3\.35, 2\.25\);/);
  assert.doesNotMatch(stage, /screenUv\.x \* 1\.013|vWorldXZ\.x \* 0\.29|layerOffset|daisClearRange|contactClear|sdBox2|footMask|contactSource/);
  assert.match(stage, /float cloudMask = smoothstep\(0\.14, 0\.82, n0\);/);
  assert.match(stage, /vec2 flowWarp = vec2\(n0 - 0\.5, nLit - 0\.5\) \* 0\.86;/);
  assert.match(stage, /float baseProx = 1\.0 - exp\(-rawProx \* 1\.18\);/);
  assert.match(stage, /float contactEmission = baseProx \* \(0\.12 \+ 0\.88 \* cloudMask\);/);
  assert.match(stage, /pos\.z \+= 0\.004 \* w;/);
  assert.match(stage, /layer\.mat\.uniforms\.deviceCenterXZ\.value\.set/);
});

test('shared GPU acceleration utilities build periodic noise LUTs, IGN dither and merged static meshes', () => {
  const lut = createNoiseLutTexture(64, 1984);
  assert.equal(lut.image.width, 64);
  assert.equal(lut.image.height, 64);
  assert.equal(lut.image.data.length, 64 * 64 * 4);
  assert.equal(lut.wrapS, THREE.RepeatWrapping);
  assert.equal(lut.wrapT, THREE.RepeatWrapping);
  assert.equal(lut.generateMipmaps, false);

  assert.match(IGN_DITHER_GLSL, /float ignDither\(vec2 coord, float phase\)/);
  assert.match(IGN_DITHER_GLSL, /float ignTriDither\(vec2 coord\)/);

  const boxA = new THREE.BoxGeometry(1, 1, 1);
  const boxB = new THREE.BoxGeometry(2, 1, 1);
  const nonIndexed = boxB.toNonIndexed();
  const mat = new THREE.Matrix4().makeTranslation(3, 0, 0);
  const merged = mergeStaticGeometries([
    { geometry: boxA },
    { geometry: nonIndexed, matrix: mat },
  ]);
  assert.equal(
    merged.attributes.position.count,
    boxA.attributes.position.count + nonIndexed.attributes.position.count,
  );
  assert.equal(
    merged.index.count,
    boxA.index.count + nonIndexed.attributes.position.count,
  );
  assert.ok(merged.boundingSphere.radius > 2);
  boxA.dispose();
  boxB.dispose();
  nonIndexed.dispose();
  merged.dispose();

  assert.equal(typeof paintProjectCardLive, 'function');
  assert.ok(LIVE_PANEL_RECT.x > 0 && LIVE_PANEL_RECT.w > 500 && LIVE_PANEL_RECT.h > 500);
});

test('home hero subtitle dissolves into luminous noise-worn mist', () => {
  const stage = read('scene/stage.mjs');
  const type = read('scene/type.mjs');
  assert.match(type, /const boxes = \[\];/);
  assert.match(type, /return \{ width: widest, height: total, boxes \};/);
  assert.match(stage, /uNoteRect: \{ value: new THREE\.Vector4\(0, 0, 0, 0\) \}/);
  assert.match(stage, /const layout = fitStack\(heroCanvas/);
  assert.match(stage, /const noteBox = state\.hero\.note \? layout\.boxes\?\.\[state\.hero\.lines\.length\] : null;/);
  assert.match(stage, /heroMat\.uniforms\.uNoteRect\.value\.set\(/);
  assert.match(stage, /uniform vec4 uNoteRect;/);
  assert.match(stage, /float noteLocalD = clamp\(\(d \* 1\.56 - waveField \* 0\.56 \+ 0\.04\) \/ 1\.10, 0\.0, 1\.0\);/);
  assert.match(stage, /float notePuff = smoothstep\(0\.24, 0\.62, noteNoise\);/);
  assert.match(stage, /float notePuffEase = mix\(0\.55, 1\.0, smoothstep\(0\.32, 0\.68, m\)\);/);
  assert.match(stage, /float noteLate = smoothstep\(0\.54, 0\.82, m\);/);
  assert.match(stage, /float noteCloud = noteCloudBody \* \(0\.03 \+ 1\.75 \* notePuff \* notePuff\);/);
  assert.match(stage, /float noteLift = smoothstep\(0\.0, 0\.58, m\);/);
  assert.match(stage, /vec3 noteSmokeCol = mix\(vec3\(0\.98, 0\.86, 0\.74\), vec3\(1\.24, 1\.12, 0\.96\)/);
  assert.doesNotMatch(stage, /noteS3/);
});

test('the CRT reel and centered Work film slot stay on the same project', () => {
  const stage = read('scene/stage.mjs');
  const script = read('redirect.js');
  assert.match(stage, /switchHeroReel/);
  assert.match(stage, /onHeroProjectChange/);
  assert.match(script, /syncProjectFromStage/);
  assert.match(script, /onHeroProjectChange: syncProjectFromStage/);
  assert.match(stage, /setScroll\(dolly\)[\s\S]*state\.rotation = state\.targetRotation/);
  assert.match(stage, /detectRenderQuality/);
  assert.match(stage, /withSmokeOctaves/);
});

test('every WebGL pipeline consumes the shared three-tier render quality', () => {
  const stage = read('scene/stage.mjs');
  const paper = read('scene/paper-envelope.mjs');
  const plaque = read('scene/metal-plaque.mjs');
  for (const source of [stage, paper, plaque]) {
    assert.match(source, /detectRenderQuality/);
    assert.match(source, /gpuRendererFromGL/);
    assert.match(source, /dataset\.quality = quality\.tier/);
  }
  assert.match(stage, /quality\.cardWidth/);
  assert.match(paper, /quality\.envelopePixelRatio/);
  assert.match(paper, /quality\.envelopeTextureScale/);
  assert.match(paper, /quality\.envelopeShadowMap/);
  assert.match(plaque, /quality\.plaquePixelRatio/);
  assert.match(plaque, /quality\.plaqueTextureScale/);
  assert.doesNotMatch(paper, /handheld \?/);
  assert.doesNotMatch(plaque, /handheld \?/);
  assert.doesNotMatch(read('scene/quality.mjs'), /'720p': \{/);
});

test('0.1.2 interaction physics, interruptible glide, viewport envelope and C1 noise LUT stay wired', async () => {
  const { NOISE_LUT_GLSL } = await import('../scene/gpu-utils.mjs');
  const script = read('redirect.js');
  const stage = read('scene/stage.mjs');
  const paper = read('scene/paper-envelope.mjs');
  const plaque = read('scene/metal-plaque.mjs');

  assert.match(NOISE_LUT_GLSL, /float noiseLut1\(/);
  assert.match(paper, /NOISE_LUT_GLSL/);
  assert.match(plaque, /NOISE_LUT_GLSL/);
  assert.match(stage, /releaseDrag\(/);
  assert.match(stage, /coastImpulse\(/);
  assert.match(stage, /const activeSlot = projCount \? \(liveIndex % projCount\) : -1;/);
  assert.match(plaque, /let freeSpin = false;/);
  assert.match(plaque, /const captureSpinToFace =/);
  assert.match(plaque, /const softClampPitch =/);
  assert.match(plaque, /isFastDownwardPull/);
  assert.match(plaque, /stepPitchPendulum/);
  assert.match(plaque, /plaqueGroup\.rotation\.order = 'ZYX'/);
  assert.match(plaque, /resolveRopePlaqueCollision/);
  assert.match(plaque, /clipRopeRenderer\.debug\.checkShaderErrors = false;/);
  assert.match(paper, /is-viewport-stage/);
  assert.match(paper, /camera\.setViewOffset\(/);
  assert.match(paper, /placementDirty/);
  assert.match(paper, /computeEnvelopePixelRatio/);
  assert.match(paper, /isCompactViewport/);
  assert.match(paper, /const baseW = 2048;/);
  assert.match(script, /let cinemaToken = 0;/);
  assert.match(script, /isWebglReady\(/);
  assert.match(script, /setSilkActive\(wrap, workUiWasVisible && ease > 0\.02\)/);
});
