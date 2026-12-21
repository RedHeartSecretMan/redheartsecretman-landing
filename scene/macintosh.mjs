import * as THREE from '../vendor/three.module.js';
import { mergeStaticGeometries } from './gpu-utils.mjs';
import { createCanvas, valueNoise } from './textures.mjs';
import { SERIF } from './type.mjs';

// Sculptural 1984 Classic Macintosh 128K + M0110 Mechanical Keyboard + Coiled
// Helical Cord + M0100 Single-Button Mouse, built with beveled industrial-design
// geometry, procedural micro-pebble ABS PBR textures, embossed Tiger-'王' badge,
// batched static chassis geometry, instanced 60-key mechanical keyboard (2 draw
// calls total), and an analytical spherically-curved CRT glass mesh with upright 0..1 UVs.

// Rounded rectangle 2D THREE.Shape centered at (cx, cy)
function roundedRectShape(w, h, r, cx = 0, cy = 0) {
  const hw = w / 2;
  const hh = h / 2;
  const cr = Math.min(r, hw, hh);
  const shape = new THREE.Shape();
  shape.moveTo(cx - hw + cr, cy - hh);
  shape.lineTo(cx + hw - cr, cy - hh);
  shape.quadraticCurveTo(cx + hw, cy - hh, cx + hw, cy - hh + cr);
  shape.lineTo(cx + hw, cy + hh - cr);
  shape.quadraticCurveTo(cx + hw, cy + hh, cx + hw - cr, cy + hh);
  shape.lineTo(cx - hw + cr, cy + hh);
  shape.quadraticCurveTo(cx - hw, cy + hh, cx - hw, cy + hh - cr);
  shape.lineTo(cx - hw, cy - hh + cr);
  shape.quadraticCurveTo(cx - hw, cy - hh, cx - hw + cr, cy - hh);
  return shape;
}

// Fine injection-molded matte ABS pebble micro-grain texture for bump & roughness
function createPlasticGrainTexture() {
  const canvas = createCanvas(256, 256);
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(256, 256);
  const noise = valueNoise(41);
  for (let y = 0; y < 256; y += 1) {
    for (let x = 0; x < 256; x += 1) {
      const n1 = noise(x * 0.42, y * 0.42);
      const n2 = noise(x * 0.95 + 17, y * 0.95 + 31);
      const v = Math.round(128 + (n1 * 0.6 + n2 * 0.4 - 0.5) * 90);
      const idx = (y * 256 + x) * 4;
      img.data[idx] = v;
      img.data[idx + 1] = v;
      img.data[idx + 2] = v;
      img.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 6);
  return tex;
}

// Recessed bottom-left Macintosh nameplate with our bespoke Tiger-'王' Crest emblem
function createBadgeTexture() {
  const canvas = createCanvas(256, 256);
  const ctx = canvas.getContext('2d');

  // Satin brushed warm-putty metallic plate background
  const bg = ctx.createLinearGradient(0, 0, 256, 256);
  bg.addColorStop(0, '#c8c0af');
  bg.addColorStop(0.5, '#b6ae9c');
  bg.addColorStop(1, '#9e9584');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 256, 256);

  // Subtle recessed inner dark metallic inset frame
  ctx.fillStyle = '#19171d';
  ctx.fillRect(16, 16, 224, 224);
  ctx.strokeStyle = 'rgba(244, 237, 226, 0.25)';
  ctx.lineWidth = 4;
  ctx.strokeRect(20, 20, 216, 216);

  // Draw Architectural Tiger-'王' Crest centered inside the square badge
  ctx.save();
  ctx.translate(128, 128);
  ctx.scale(3.1, 3.1);
  ctx.translate(-32, -32);

  const drawPoly = (pts, fill) => {
    ctx.beginPath();
    pts.forEach(([x, y], idx) => (idx === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
  };

  // Pointed tiger ears
  drawPoly([[11,10],[22,15.5],[20,22],[12.5,24.5],[15.5,18]], '#f4ede2');
  drawPoly([[53,10],[42,15.5],[44,22],[51.5,24.5],[48.5,18]], '#f4ede2');
  // Faceted tiger cheeks & jawline
  drawPoly([[11,27.5],[18,29.5],[16,35.5],[21.5,41.5],[28.5,52],[28.5,56],[16.5,44.5],[12.5,37],[15,33.5]], '#f4ede2');
  drawPoly([[53,27.5],[46,29.5],[48,35.5],[42.5,41.5],[35.5,52],[35.5,56],[47.5,44.5],[51.5,37],[49,33.5]], '#f4ede2');

  // Tiger forehead '王' (Wang) architectural crown
  ctx.fillStyle = '#f4ede2';
  ctx.fillRect(24.5, 14.5, 15, 3.2);
  ctx.fillRect(26.2, 21.2, 11.6, 3.0);
  ctx.fillRect(24.0, 27.8, 16, 3.2);
  ctx.fillRect(30.4, 14.5, 3.2, 16.5);

  // Piercing vermilion-crimson tiger eyes & central RedCore nose prism
  drawPoly([[19.5,33.2],[29,36.2],[26.8,39.4],[20.8,36.8]], '#e6493b');
  drawPoly([[44.5,33.2],[35,36.2],[37.2,39.4],[43.2,36.8]], '#e6493b');
  drawPoly([[32,40.4],[37,44.4],[32,51.2],[27,44.4]], '#e6493b');

  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

// Crisp silkscreen nameplate strip for the Macintosh chin ("Macintosh WH-84")
function createSilkscreenTexture() {
  const canvas = createCanvas(512, 96);
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, 512, 96);
  ctx.fillStyle = 'rgba(46, 39, 32, 0.72)';
  ctx.font = 'italic 600 42px "STIX Two Text", Georgia, serif';
  ctx.textBaseline = 'middle';
  ctx.fillText('Macintosh', 12, 46);
  ctx.fillStyle = 'rgba(66, 56, 46, 0.56)';
  ctx.font = '500 22px "Helvetica Neue", Arial, sans-serif';
  ctx.letterSpacing = '4px';
  ctx.fillText('WH-84', 228, 49);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

// Spherically-bulged 3D CRT glass geometry with exact upright 0..1 UVs & normals
export function createCurvedCrtGeometry(width, height, bulge = 0.042, segX = 28, segY = 22) {
  const geom = new THREE.PlaneGeometry(width, height, segX, segY);
  const pos = geom.attributes.position;
  const uv = geom.attributes.uv;
  for (let i = 0; i < pos.count; i += 1) {
    const u = (pos.getX(i) / (width * 0.5)); // -1 .. +1
    const v = (pos.getY(i) / (height * 0.5)); // -1 .. +1
    // Authentic smooth pillowed CRT glass dome curvature
    const dome = (1 - u * u * 0.42) * (1 - v * v * 0.42);
    const z = (dome - 0.58) * bulge * 1.9;
    pos.setZ(i, z);
    uv.setXY(i, (u + 1) * 0.5, (v + 1) * 0.5);
  }
  pos.needsUpdate = true;
  geom.computeVertexNormals();
  return geom;
}

// Build beveled extruded mesh centered in X, Y, Z
function beveledBlock(w, h, depth, { radius = 0.03, bevel = 0.014, segments = 4 } = {}) {
  const shape = roundedRectShape(w - bevel * 2, h - bevel * 2, Math.max(0.004, radius - bevel));
  const geom = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.004, depth - bevel * 2),
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: segments,
    curveSegments: 8,
  });
  geom.center();
  return geom;
}

// Build unit sculpted tapered keycap geometry (scaled per instance via InstancedMesh!)
function createKeycapGeometry(w = 1, d = 1, h = 0.044) {
  const geom = new THREE.BoxGeometry(w, h, d, 2, 1, 2);
  const pos = geom.attributes.position;
  for (let i = 0; i < pos.count; i += 1) {
    const y = pos.getY(i);
    if (y > 0) {
      const x = pos.getX(i) * 0.78;
      const z = pos.getZ(i) * 0.76;
      const centerDip = (Math.abs(pos.getX(i)) < w * 0.15 && Math.abs(pos.getZ(i)) < d * 0.15) ? -0.006 : 0;
      pos.setXYZ(i, x, y + centerDip, z);
    }
  }
  pos.needsUpdate = true;
  geom.computeVertexNormals();
  return geom;
}

const makeMatrix = (pos, rot = null) => {
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  if (rot) q.setFromEuler(new THREE.Euler(rot[0], rot[1], rot[2]));
  m.compose(new THREE.Vector3(pos[0], pos[1], pos[2]), q, new THREE.Vector3(1, 1, 1));
  return m;
};

export function createMacintoshStation(screenTexture) {
  const disposables = [];
  const track = (obj) => {
    disposables.push(obj);
    return obj;
  };

  const grainTex = track(createPlasticGrainTexture());
  const badgeTex = track(createBadgeTexture());
  const silkTex = track(createSilkscreenTexture());

  // Signature 1984 Apple Snow-White / Warm Putty ABS Materials (calibrated for dramatic chiaroscuro)
  const bodyMat = track(new THREE.MeshStandardMaterial({
    color: 0xc2b9a7,
    roughness: 0.56,
    metalness: 0.05,
    bumpMap: grainTex,
    bumpScale: 0.0042,
    envMapIntensity: 0.58,
  }));

  const bodyWarmShadowMat = track(new THREE.MeshStandardMaterial({
    color: 0xa69d8b,
    roughness: 0.64,
    metalness: 0.05,
    bumpMap: grainTex,
    bumpScale: 0.0035,
    envMapIntensity: 0.48,
  }));

  const darkRecessMat = track(new THREE.MeshStandardMaterial({
    color: 0x141215,
    roughness: 0.78,
    metalness: 0.06,
    envMapIntensity: 0.35,
  }));

  const bezelInnerMat = track(new THREE.MeshStandardMaterial({
    color: 0x262220,
    roughness: 0.62,
    metalness: 0.08,
    bumpMap: grainTex,
    bumpScale: 0.0022,
    envMapIntensity: 0.5,
  }));

  const keyLightMat = track(new THREE.MeshStandardMaterial({
    color: 0xd0c6b3,
    roughness: 0.46,
    metalness: 0.04,
    bumpMap: grainTex,
    bumpScale: 0.002,
    envMapIntensity: 0.62,
  }));

  const keyModMat = track(new THREE.MeshStandardMaterial({
    color: 0x7c7467,
    roughness: 0.5,
    metalness: 0.05,
    bumpMap: grainTex,
    bumpScale: 0.0022,
    envMapIntensity: 0.58,
  }));

  const cableMat = track(new THREE.MeshStandardMaterial({
    color: 0xa29988,
    roughness: 0.48,
    metalness: 0.05,
    envMapIntensity: 0.55,
  }));

  const root = new THREE.Group();
  root.name = 'macintosh_station';

  // =========================================================================
  // 1. CLASSIC MACINTOSH 128K MAIN CHASSIS (Static parts merged per material!)
  // =========================================================================
  const mac = new THREE.Group();
  mac.name = 'macintosh_128k';

  const BASE_H = 0.145;
  const BODY_W = 1.06;
  const BODY_H = 1.32;
  const BODY_D = 0.98;
  const BODY_CENTER_Y = BASE_H + BODY_H * 0.5 - 0.02;
  const FRONT_Z = BODY_D * 0.42;
  const SCREEN_W = 0.76;
  const SCREEN_H = 0.57;
  const SCREEN_Y = 0.19;

  const shellGroup = new THREE.Group();
  shellGroup.position.set(0, BODY_CENTER_Y, 0);
  shellGroup.rotation.x = -0.055;
  mac.add(shellGroup);

  const shellMat4 = makeMatrix([0, BODY_CENTER_Y, 0], [-0.055, 0, 0]);
  const floppyMat4 = shellMat4.clone().multiply(makeMatrix([0.185, -0.275, FRONT_Z + 0.002]));

  const bodyEntries = [];
  const warmEntries = [];
  const darkEntries = [];
  const tempGeos = [];
  const pushGeo = (bucket, geo, matrix) => {
    tempGeos.push(geo);
    bucket.push({ geometry: geo, matrix });
  };

  // Plinth + rubber feet + reveal groove
  pushGeo(warmEntries, beveledBlock(BODY_W * 0.9, BASE_H, BODY_D * 0.88, { radius: 0.025, bevel: 0.01 }), makeMatrix([0, BASE_H * 0.5, -0.02]));
  pushGeo(darkEntries, new THREE.BoxGeometry(BODY_W * 0.93, 0.024, BODY_D * 0.91), makeMatrix([0, BASE_H + 0.006, -0.01]));
  const footGeo = new THREE.CylinderGeometry(0.042, 0.046, 0.02, 16);
  tempGeos.push(footGeo);
  for (const fx of [-0.38, 0.38]) {
    for (const fz of [-0.34, 0.3]) {
      darkEntries.push({ geometry: footGeo, matrix: makeMatrix([fx, 0.01, fz]) });
    }
  }

  // Rear shell
  pushGeo(
    warmEntries,
    beveledBlock(BODY_W * 0.96, BODY_H * 0.95, BODY_D * 0.62, { radius: 0.048, bevel: 0.022 }),
    shellMat4.clone().multiply(makeMatrix([0, 0.01, -BODY_D * 0.21])),
  );

  // Front main sculptural shell with real CRT aperture cutout
  const frontBevel = 0.022;
  const frontDepth = BODY_D * 0.34;
  const frontShape = roundedRectShape(BODY_W - frontBevel * 2, BODY_H - frontBevel * 2, 0.022);
  const crtAperture = roundedRectShape(SCREEN_W + 0.032, SCREEN_H + 0.032, 0.036, 0, SCREEN_Y);
  frontShape.holes.push(crtAperture);
  const frontGeom = new THREE.ExtrudeGeometry(frontShape, {
    depth: frontDepth - frontBevel * 2,
    bevelEnabled: true,
    bevelThickness: frontBevel,
    bevelSize: frontBevel,
    bevelSegments: 4,
    curveSegments: 10,
  });
  frontGeom.computeBoundingBox();
  const fzCenter = (frontGeom.boundingBox.min.z + frontGeom.boundingBox.max.z) * 0.5;
  frontGeom.translate(0, 0, -fzCenter);
  pushGeo(bodyEntries, frontGeom, shellMat4.clone().multiply(makeMatrix([0, 0, FRONT_Z - frontDepth * 0.5])));

  // Molded outer CRT frame collar
  const bezelFrameShape = roundedRectShape(SCREEN_W + 0.14, SCREEN_H + 0.14, 0.052);
  bezelFrameShape.holes.push(roundedRectShape(SCREEN_W + 0.022, SCREEN_H + 0.022, 0.036));
  const bezelCollarGeom = new THREE.ExtrudeGeometry(bezelFrameShape, {
    depth: 0.026,
    bevelEnabled: true,
    bevelThickness: 0.009,
    bevelSize: 0.009,
    bevelSegments: 4,
    curveSegments: 10,
  });
  bezelCollarGeom.center();
  pushGeo(bodyEntries, bezelCollarGeom, shellMat4.clone().multiply(makeMatrix([0, SCREEN_Y, FRONT_Z - 0.008])));

  // Seams, cooling vents, handle recess, tube backing
  pushGeo(darkEntries, new THREE.BoxGeometry(BODY_W + 0.004, BODY_H * 0.94, 0.012), shellMat4.clone().multiply(makeMatrix([0, 0, 0.075])));
  const sideVentGeo = new THREE.BoxGeometry(0.018, 0.016, 0.34);
  tempGeos.push(sideVentGeo);
  for (const side of [-1, 1]) {
    for (let i = 0; i < 6; i += 1) {
      darkEntries.push({ geometry: sideVentGeo, matrix: shellMat4.clone().multiply(makeMatrix([side * (BODY_W * 0.482), 0.32 + i * 0.042, -0.22])) });
    }
  }
  const topVentGeo = new THREE.BoxGeometry(0.56, 0.018, 0.018);
  tempGeos.push(topVentGeo);
  for (let i = 0; i < 5; i += 1) {
    darkEntries.push({ geometry: topVentGeo, matrix: shellMat4.clone().multiply(makeMatrix([0, BODY_H * 0.495, -0.14 - i * 0.044])) });
  }
  pushGeo(darkEntries, new THREE.PlaneGeometry(SCREEN_W + 0.06, SCREEN_H + 0.06), shellMat4.clone().multiply(makeMatrix([0, SCREEN_Y, FRONT_Z - 0.125])));
  pushGeo(darkEntries, new THREE.BoxGeometry(BODY_W * 0.992, BODY_H * 0.985, 0.008), shellMat4.clone().multiply(makeMatrix([0, 0.005, BODY_D * 0.092])));
  pushGeo(darkEntries, new THREE.BoxGeometry(0.42, 0.024, 0.095), shellMat4.clone().multiply(makeMatrix([0, BODY_H * 0.494, -0.02])));

  // Floppy surround, slot, notch, eject pinhole, power pocket, badge pocket, knob, jack port
  pushGeo(warmEntries, beveledBlock(0.39, 0.072, 0.018, { radius: 0.01, bevel: 0.005 }), floppyMat4.clone());
  pushGeo(darkEntries, new THREE.BoxGeometry(0.34, 0.021, 0.022), floppyMat4.clone().multiply(makeMatrix([0, 0.004, 0.004])));
  pushGeo(darkEntries, new THREE.BoxGeometry(0.088, 0.034, 0.022), floppyMat4.clone().multiply(makeMatrix([0, -0.011, 0.003])));
  pushGeo(darkEntries, new THREE.CylinderGeometry(0.0046, 0.0046, 0.02, 12), floppyMat4.clone().multiply(makeMatrix([0.176, -0.005, 0.004], [Math.PI / 2, 0, 0])));
  pushGeo(darkEntries, beveledBlock(0.102, 0.068, 0.014, { radius: 0.012, bevel: 0.003 }), shellMat4.clone().multiply(makeMatrix([0.32, -0.455, FRONT_Z + 0.001])));
  pushGeo(warmEntries, beveledBlock(0.128, 0.128, 0.014, { radius: 0.008, bevel: 0.003 }), shellMat4.clone().multiply(makeMatrix([-0.37, -0.455, FRONT_Z + 0.001])));
  pushGeo(warmEntries, new THREE.CylinderGeometry(0.024, 0.024, 0.032, 20), makeMatrix([-0.34, 0.075, BODY_D * 0.425], [0, 0, Math.PI / 2]));
  pushGeo(darkEntries, new THREE.BoxGeometry(0.048, 0.044, 0.03), makeMatrix([0.32, 0.072, BODY_D * 0.415]));

  // Emit 3 merged meshes instead of 38 individual draw calls!
  const macFrontMerged = new THREE.Mesh(track(mergeStaticGeometries(bodyEntries)), bodyMat);
  const macWarmMerged = new THREE.Mesh(track(mergeStaticGeometries(warmEntries)), bodyWarmShadowMat);
  const macDarkMerged = new THREE.Mesh(track(mergeStaticGeometries(darkEntries)), darkRecessMat);
  macFrontMerged.renderOrder = -1;
  macWarmMerged.renderOrder = -1;
  macDarkMerged.renderOrder = -1;
  mac.add(macFrontMerged, macWarmMerged, macDarkMerged);
  for (const g of tempGeos) g.dispose();

  // Dark deep recessed CRT bezel shroud walls
  const shroudShape = roundedRectShape(SCREEN_W + 0.056, SCREEN_H + 0.056, 0.04);
  shroudShape.holes.push(roundedRectShape(SCREEN_W - 0.016, SCREEN_H - 0.016, 0.026));
  const shroudGeom = track(new THREE.ExtrudeGeometry(shroudShape, {
    depth: 0.11,
    bevelEnabled: true,
    bevelThickness: 0.006,
    bevelSize: 0.006,
    bevelSegments: 3,
    curveSegments: 10,
  }));
  shroudGeom.center();
  const shroudMesh = new THREE.Mesh(shroudGeom, bezelInnerMat);
  shroudMesh.position.set(0, SCREEN_Y, FRONT_Z - 0.062);
  shroudMesh.renderOrder = -1;
  shellGroup.add(shroudMesh);

  // Genuine Spherically-Curved 3D CRT Glass Surface
  const glassGeom = track(createCurvedCrtGeometry(SCREEN_W + 0.006, SCREEN_H + 0.006, 0.036, 28, 22));
  screenTexture.flipY = true;
  screenTexture.colorSpace = THREE.SRGBColorSpace;
  screenTexture.needsUpdate = true;

  const screenMaterial = track(new THREE.MeshStandardMaterial({
    name: 'Macintosh curved CRT glass',
    color: 0x000000,
    emissiveMap: screenTexture,
    emissive: 0xffffff,
    emissiveIntensity: 1.18,
    roughness: 1.0,
    metalness: 0.0,
    envMapIntensity: 0.0,
    side: THREE.FrontSide,
    depthTest: true,
    depthWrite: true,
  }));

  const screenMesh = new THREE.Mesh(glassGeom, screenMaterial);
  screenMesh.name = 'macintosh_crt_glass';
  screenMesh.position.set(0, SCREEN_Y, FRONT_Z - 0.068);
  screenMesh.renderOrder = -1;
  shellGroup.add(screenMesh);

  // --- Interactive 3.5" Floppy Drive Shutter & Diskette ---
  const floppyGroup = new THREE.Group();
  floppyGroup.position.set(0.185, -0.275, FRONT_Z + 0.002);
  shellGroup.add(floppyGroup);

  const brushedMetalMat = track(new THREE.MeshStandardMaterial({
    color: 0x8e8b88,
    roughness: 0.34,
    metalness: 0.72,
  }));
  const floppyShutter = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.31, 0.01, 0.008)),
    brushedMetalMat,
  );
  floppyShutter.position.set(0, 0.004, 0.009);
  floppyGroup.add(floppyShutter);

  // Interactive 3.5" Floppy Diskette
  const floppyLabelCanvas = createCanvas(256, 256);
  const fCtx = floppyLabelCanvas.getContext('2d');
  fCtx.fillStyle = '#6c6358';
  fCtx.fillRect(0, 0, 256, 256);
  fCtx.fillStyle = '#8e2820';
  fCtx.fillRect(0, 0, 256, 44);
  fCtx.fillStyle = '#d4cabd';
  fCtx.font = '700 18px "Helvetica Neue", Arial, sans-serif';
  fCtx.fillText('WORK REEL  ·  WH-84', 18, 29);
  fCtx.fillStyle = '#181412';
  fCtx.font = `italic 700 34px ${SERIF}`;
  fCtx.fillText('Wang Hao', 18, 96);
  fCtx.fillStyle = '#2c2520';
  fCtx.font = '700 16px Menlo, monospace';
  fCtx.fillText('10 WORKS // 4K STUDIO', 18, 130);
  fCtx.strokeStyle = 'rgba(20, 16, 14, 0.38)';
  fCtx.lineWidth = 2.5;
  for (let ly = 158; ly <= 214; ly += 22) {
    fCtx.beginPath(); fCtx.moveTo(18, ly); fCtx.lineTo(238, ly); fCtx.stroke();
  }
  fCtx.fillStyle = '#2c2520';
  fCtx.font = '700 14px Menlo, monospace';
  fCtx.fillText('HD 1.44MB  ·  MACINTOSH', 18, 240);
  const floppyLabelTex = track(new THREE.CanvasTexture(floppyLabelCanvas));
  floppyLabelTex.colorSpace = THREE.SRGBColorSpace;
  floppyLabelTex.anisotropy = 4;

  const floppyDisk = new THREE.Group();
  floppyDisk.name = 'floppy_diskette';
  const DISK_INSERTED_Z = -0.158;
  const DISK_EJECTED_Z = 0.095;
  floppyDisk.position.set(0, 0.004, DISK_INSERTED_Z);
  floppyDisk.userData = { insertedZ: DISK_INSERTED_Z, ejectedZ: DISK_EJECTED_Z };

  const diskShellMat = track(new THREE.MeshStandardMaterial({ color: 0x262934, roughness: 0.42, metalness: 0.14 }));
  floppyDisk.add(new THREE.Mesh(track(new THREE.BoxGeometry(0.312, 0.0135, 0.318)), diskShellMat));
  const diskShutterMat = track(new THREE.MeshStandardMaterial({ color: 0xc2c6cc, roughness: 0.22, metalness: 0.86 }));
  const diskShutter = new THREE.Mesh(track(new THREE.BoxGeometry(0.118, 0.0152, 0.112)), diskShutterMat);
  diskShutter.position.set(0.022, 0, -0.098);
  floppyDisk.add(diskShutter);
  const diskLabelMat = track(new THREE.MeshStandardMaterial({ map: floppyLabelTex, roughness: 0.96, metalness: 0.0, envMapIntensity: 0.22 }));
  const diskLabel = new THREE.Mesh(track(new THREE.PlaneGeometry(0.244, 0.168)), diskLabelMat);
  diskLabel.rotation.x = -Math.PI / 2;
  diskLabel.position.set(0, 0.0074, 0.062);
  floppyDisk.add(diskLabel);
  const diskGrip = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.28, 0.0142, 0.016)),
    track(new THREE.MeshStandardMaterial({ color: 0x353946, roughness: 0.36, metalness: 0.22 })),
  );
  diskGrip.position.set(0, 0, 0.152);
  floppyDisk.add(diskGrip);
  floppyDisk.visible = false;
  floppyGroup.add(floppyDisk);

  const driveHitProxy = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.44, 0.12, 0.34)),
    track(new THREE.MeshBasicMaterial({ visible: false })),
  );
  driveHitProxy.position.set(0, 0, 0.10);
  floppyGroup.add(driveHitProxy);

  // --- Hardware Power Switch & Emerald LED ---
  const powerCanvas = createCanvas(128, 96);
  const pCtx = powerCanvas.getContext('2d');
  pCtx.fillStyle = '#383430';
  pCtx.fillRect(0, 0, 128, 96);
  pCtx.strokeStyle = '#d9cfbe';
  pCtx.lineWidth = 6.5;
  pCtx.lineCap = 'round';
  pCtx.beginPath();
  pCtx.arc(64, 52, 22, -Math.PI * 0.24, Math.PI * 1.24, false);
  pCtx.stroke();
  pCtx.beginPath();
  pCtx.moveTo(64, 24);
  pCtx.lineTo(64, 48);
  pCtx.stroke();
  const powerTex = track(new THREE.CanvasTexture(powerCanvas));
  powerTex.colorSpace = THREE.SRGBColorSpace;
  powerTex.anisotropy = 4;

  const powerSideMat = track(new THREE.MeshStandardMaterial({ color: 0x3b3733, roughness: 0.44, metalness: 0.18 }));
  const powerFaceMat = track(new THREE.MeshStandardMaterial({ map: powerTex, roughness: 0.36, metalness: 0.12 }));
  const powerButton = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.082, 0.050, 0.024)),
    [powerSideMat, powerSideMat, powerSideMat, powerSideMat, powerFaceMat, powerSideMat],
  );
  powerButton.name = 'power_button';
  powerButton.position.set(0.32, -0.455, FRONT_Z + 0.011);
  powerButton.userData = { restZ: FRONT_Z + 0.011 };
  shellGroup.add(powerButton);

  const powerLedMat = track(new THREE.MeshStandardMaterial({
    color: 0x0e2817,
    emissive: 0x34e878,
    emissiveIntensity: 1.55,
    roughness: 0.20,
  }));
  const powerLed = new THREE.Mesh(track(new THREE.CylinderGeometry(0.009, 0.009, 0.014, 14)), powerLedMat);
  powerLed.rotation.x = Math.PI / 2;
  powerLed.position.set(0.405, -0.455, FRONT_Z + 0.005);
  shellGroup.add(powerLed);

  const powerHitProxy = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.18, 0.13, 0.06)),
    track(new THREE.MeshBasicMaterial({ visible: false })),
  );
  powerHitProxy.position.set(0.35, -0.455, FRONT_Z + 0.015);
  shellGroup.add(powerHitProxy);

  // --- Bottom-Left Recessed Tiger-'王' Badge + Silkscreen ---
  const badgeEdgeMat = track(new THREE.MeshStandardMaterial({ color: 0x1c1b22, roughness: 0.42, metalness: 0.35, envMapIntensity: 0.7 }));
  const badgeFaceMat = track(new THREE.MeshStandardMaterial({ map: badgeTex, roughness: 0.34, metalness: 0.16, envMapIntensity: 0.85 }));
  const badgePlate = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.112, 0.112, 0.012)),
    [badgeEdgeMat, badgeEdgeMat, badgeEdgeMat, badgeEdgeMat, badgeFaceMat, badgeEdgeMat],
  );
  badgePlate.position.set(-0.37, -0.455, FRONT_Z + 0.006);
  shellGroup.add(badgePlate);

  silkTex.anisotropy = 8;
  const silkPlane = new THREE.Mesh(
    track(new THREE.PlaneGeometry(0.36, 0.068)),
    track(new THREE.MeshBasicMaterial({ map: silkTex, transparent: true, depthWrite: false })),
  );
  silkPlane.position.set(-0.11, -0.46, FRONT_Z + 0.012);
  shellGroup.add(silkPlane);

  root.add(mac);

  // =========================================================================
  // 2. CLASSIC M0110 MECHANICAL KEYBOARD (60 keys -> 2 InstancedMesh draw calls!)
  // =========================================================================
  const kb = new THREE.Group();
  kb.name = 'm0110_keyboard';
  kb.position.set(-0.08, 0, 0.94);
  kb.rotation.y = 0.06;

  const KB_W = 1.24;
  const KB_D = 0.46;
  const KB_H = 0.092;

  const kbBodyGroup = new THREE.Group();
  kbBodyGroup.position.set(0, KB_H * 0.56, 0);
  kbBodyGroup.rotation.x = 0.135;
  kb.add(kbBodyGroup);

  const kbChassis = new THREE.Mesh(
    track(beveledBlock(KB_W, KB_H, KB_D, { radius: 0.026, bevel: 0.013 })),
    bodyMat,
  );
  kbChassis.renderOrder = -1;
  kbBodyGroup.add(kbChassis);

  const keyBed = new THREE.Mesh(track(new THREE.BoxGeometry(KB_W - 0.08, 0.024, KB_D - 0.085)), darkRecessMat);
  keyBed.position.set(0, KB_H * 0.46, 0.008);
  kbBodyGroup.add(keyBed);

  // Invisible lightweight 12-triangle hit box covering the keycap bed for O(1) hover/click!
  const keyboardHitProxy = new THREE.Mesh(
    track(new THREE.BoxGeometry(KB_W - 0.04, 0.08, KB_D - 0.04)),
    track(new THREE.MeshBasicMaterial({ visible: false })),
  );
  keyboardHitProxy.position.set(0, KB_H * 0.62, 0.008);
  kbBodyGroup.add(keyboardHitProxy);

  const rows = [
    [[1, 1], [1, 0], [1, 0], [1, 0], [1, 0], [1, 0], [1, 0], [1, 0], [1, 0], [1, 0], [1, 0], [1, 0], [1, 0], [1.65, 1]],
    [[1.45, 1], [1, 0], [1, 0], [1, 0], [1, 0], [1, 0], [1, 0], [1, 0], [1, 0], [1, 0], [1, 0], [1, 0], [1, 0], [1.2, 1]],
    [[1.72, 1], [1, 0], [1, 0], [1, 0], [1, 0], [1, 0], [1, 0], [1, 0], [1, 0], [1, 0], [1, 0], [1, 0], [1.93, 1]],
    [[2.18, 1], [1, 0], [1, 0], [1, 0], [1, 0], [1, 0], [1, 0], [1, 0], [1, 0], [1, 0], [1, 0], [2.47, 1]],
    [[1.45, 1], [1.35, 1], [1.35, 1], [6.35, 0], [1.35, 1], [1.35, 1], [1.45, 1]],
  ];

  const unit = 0.0755;
  const gap = 0.008;
  const rowStep = 0.074;
  const startZ = -((rows.length - 1) * rowStep) * 0.5 + 0.008;
  const restY = KB_H * 0.62;

  const lightDefs = [];
  const modDefs = [];
  rows.forEach((row, rIdx) => {
    const totalUnits = row.reduce((acc, [u]) => acc + u, 0);
    const totalW = totalUnits * unit;
    let cursorX = -totalW * 0.5;
    const z = startZ + rIdx * rowStep;
    for (const [u, isMod] of row) {
      const kw = u * unit - gap;
      const kd = rowStep - gap;
      const cx = cursorX + (u * unit) * 0.5;
      const def = { x: cx, z, kw, kd, restY, row: rIdx, press: 0, lastDisp: 0 };
      if (isMod) modDefs.push(def);
      else lightDefs.push(def);
      cursorX += u * unit;
    }
  });

  const unitKeyGeom = track(createKeycapGeometry(1, 1, 0.044));
  const keyLightInst = track(new THREE.InstancedMesh(unitKeyGeom, keyLightMat, lightDefs.length));
  const keyModInst = track(new THREE.InstancedMesh(unitKeyGeom, keyModMat, modDefs.length));
  keyLightInst.renderOrder = -1;
  keyModInst.renderOrder = -1;

  const keyMatrix = new THREE.Matrix4();
  const keyPos = new THREE.Vector3();
  const keyQuat = new THREE.Quaternion();
  const keyScale = new THREE.Vector3();
  const keyMeshes = []; // Lightweight key descriptors (zero 3D object per key!)

  const writeKeyInstance = (key, disp = 0) => {
    keyPos.set(key.x, key.restY - disp, key.z);
    keyScale.set(key.kw, 1, key.kd);
    keyMatrix.compose(keyPos, keyQuat, keyScale);
    key.instMesh.setMatrixAt(key.instanceId, keyMatrix);
    key.lastDisp = disp;
  };

  lightDefs.forEach((def, idx) => {
    def.instMesh = keyLightInst;
    def.instanceId = idx;
    def.userData = def;
    writeKeyInstance(def, 0);
    keyMeshes.push(def);
  });
  modDefs.forEach((def, idx) => {
    def.instMesh = keyModInst;
    def.instanceId = idx;
    def.userData = def;
    writeKeyInstance(def, 0);
    keyMeshes.push(def);
  });
  keyLightInst.instanceMatrix.needsUpdate = true;
  keyModInst.instanceMatrix.needsUpdate = true;
  kbBodyGroup.add(keyLightInst, keyModInst);

  let keysDirty = false;
  let prevHoveredKey = null;
  const activeKeySet = new Set();

  const pressKey = (key) => {
    const target = key || keyMeshes[Math.floor(keyMeshes.length * 0.5)];
    if (!target) return;
    target.press = 1.0;
    activeKeySet.add(target);
    for (const k of keyMeshes) {
      if (k === target) continue;
      const dist = Math.hypot(k.x - target.x, (k.row - target.row) * 0.08);
      if (dist < 0.13) {
        k.press = Math.max(k.press, 0.36);
        activeKeySet.add(k);
      }
    }
    keysDirty = true;
  };

  const updateKeys = (dt, hoveredKey) => {
    if (hoveredKey !== prevHoveredKey) {
      if (prevHoveredKey) activeKeySet.add(prevHoveredKey);
      if (hoveredKey) activeKeySet.add(hoveredKey);
      prevHoveredKey = hoveredKey;
      keysDirty = true;
    }
    if (!keysDirty && activeKeySet.size === 0) return;

    let lightChanged = false;
    let modChanged = false;
    for (const key of activeKeySet) {
      const hoverDip = hoveredKey === key ? 0.22 : 0;
      key.press = Math.max(0, key.press - dt * 5.2);
      const clickDip = Math.sin(Math.min(1, key.press) * Math.PI);
      const disp = Math.max(clickDip, hoverDip) * 0.028;
      if (Math.abs(disp - key.lastDisp) > 1e-5) {
        writeKeyInstance(key, disp);
        if (key.instMesh === keyLightInst) lightChanged = true;
        else modChanged = true;
      }
      if (key.press <= 0 && hoverDip === 0 && key.lastDisp <= 1e-5) {
        activeKeySet.delete(key);
      }
    }
    if (lightChanged) keyLightInst.instanceMatrix.needsUpdate = true;
    if (modChanged) keyModInst.instanceMatrix.needsUpdate = true;
    keysDirty = activeKeySet.size > 0;
  };

  const tmpLocalPt = new THREE.Vector3();
  const findKeyAtWorldPoint = (worldPoint) => {
    tmpLocalPt.copy(worldPoint);
    kbBodyGroup.worldToLocal(tmpLocalPt);
    const lx = tmpLocalPt.x;
    const lz = tmpLocalPt.z;
    for (let i = 0; i < keyMeshes.length; i += 1) {
      const k = keyMeshes[i];
      if (Math.abs(lx - k.x) <= k.kw * 0.56 && Math.abs(lz - k.z) <= k.kd * 0.56) {
        return k;
      }
    }
    return null;
  };

  const kbBadgeFrame = new THREE.Mesh(track(new THREE.BoxGeometry(0.042, 0.004, 0.042)), badgeEdgeMat);
  kbBadgeFrame.position.set(-KB_W * 0.45, KB_H * 0.502, -KB_D * 0.42);
  kbBodyGroup.add(kbBadgeFrame);

  const kbBadge = new THREE.Mesh(track(new THREE.PlaneGeometry(0.036, 0.036)), track(new THREE.MeshBasicMaterial({ map: badgeTex })));
  kbBadge.rotation.x = -Math.PI / 2;
  kbBadge.position.set(-KB_W * 0.45, KB_H * 0.505, -KB_D * 0.42);
  kbBodyGroup.add(kbBadge);

  const kbGroove = new THREE.Mesh(track(new THREE.BoxGeometry(KB_W * 0.84, 0.005, 0.012)), bodyWarmShadowMat);
  kbGroove.position.set(0.04, KB_H * 0.498, -KB_D * 0.43);
  kbBodyGroup.add(kbGroove);

  const kbPlug = new THREE.Mesh(track(beveledBlock(0.032, 0.026, 0.034, { radius: 0.004, bevel: 0.002 })), cableMat);
  kbPlug.position.set(0.24, KB_H * 0.12, -KB_D * 0.505);
  kbBodyGroup.add(kbPlug);

  root.add(kb);

  // =========================================================================
  // 3. HELICAL COILED PHONE CORD + MOUSE CORD + RJ11 PLUG (Merged into 1 draw call!)
  // =========================================================================
  const coilPoints = [];
  const coilSteps = 128;
  const turns = 15;
  const spine = new THREE.CubicBezierCurve3(
    new THREE.Vector3(0.32, 0.07, 0.43),
    new THREE.Vector3(0.46, 0.045, 0.56),
    new THREE.Vector3(0.42, 0.042, 0.72),
    new THREE.Vector3(0.18, 0.055, 0.74),
  );
  const up = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i <= coilSteps; i += 1) {
    const t = i / coilSteps;
    const base = spine.getPoint(t);
    const tangent = spine.getTangent(t).normalize();
    const binormal = new THREE.Vector3().crossVectors(tangent, up).normalize();
    const normal = new THREE.Vector3().crossVectors(binormal, tangent).normalize();
    const env = Math.sin(Math.min(1, t * 7) * Math.PI * 0.5) * Math.sin(Math.min(1, (1 - t) * 7) * Math.PI * 0.5);
    const r = 0.017 * env;
    const angle = t * Math.PI * 2 * turns;
    base.addScaledVector(binormal, Math.cos(angle) * r);
    base.addScaledVector(normal, Math.sin(angle) * r);
    base.y = Math.max(0.014, base.y);
    coilPoints.push(base);
  }
  const coilGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(coilPoints), 160, 0.0062, 6, false);
  const mouseCordGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.66, 0.026, 0.70),
    new THREE.Vector3(0.65, 0.015, 0.50),
    new THREE.Vector3(0.58, 0.015, 0.22),
    new THREE.Vector3(0.40, 0.03, -0.16),
  ]), 28, 0.0055, 6, false);
  const rjPlugGeo = beveledBlock(0.034, 0.032, 0.036, { radius: 0.004, bevel: 0.002 });
  const cablesMerged = new THREE.Mesh(
    track(mergeStaticGeometries([
      { geometry: coilGeo },
      { geometry: mouseCordGeo },
      { geometry: rjPlugGeo, matrix: makeMatrix([0.32, 0.072, BODY_D * 0.435]) },
    ])),
    cableMat,
  );
  coilGeo.dispose();
  mouseCordGeo.dispose();
  rjPlugGeo.dispose();
  root.add(cablesMerged);

  // =========================================================================
  // 4. CLASSIC M0100 SINGLE-BUTTON MOUSE
  // =========================================================================
  const mouse = new THREE.Group();
  mouse.name = 'm0100_mouse';
  mouse.position.set(0.68, 0, 0.86);
  mouse.rotation.y = -0.14;

  const mouseBody = new THREE.Mesh(
    track(beveledBlock(0.21, 0.072, 0.31, { radius: 0.024, bevel: 0.012 })),
    bodyMat,
  );
  mouseBody.position.set(0, 0.038, 0);
  mouse.add(mouseBody);

  const mouseSeam = new THREE.Mesh(track(new THREE.BoxGeometry(0.212, 0.005, 0.304)), bodyWarmShadowMat);
  mouseSeam.position.set(0, 0.034, 0);
  mouse.add(mouseSeam);

  const mouseTrough = new THREE.Mesh(track(new THREE.BoxGeometry(0.156, 0.012, 0.122)), darkRecessMat);
  mouseTrough.position.set(0, 0.071, -0.072);
  mouse.add(mouseTrough);

  const mouseBtn = new THREE.Mesh(
    track(beveledBlock(0.145, 0.022, 0.11, { radius: 0.012, bevel: 0.005 })),
    keyModMat,
  );
  mouseBtn.position.set(0, 0.075, -0.072);
  mouseBtn.userData = { restY: 0.075 };
  mouse.add(mouseBtn);

  const mouseBoot = new THREE.Mesh(track(new THREE.CylinderGeometry(0.009, 0.012, 0.032, 10)), cableMat);
  mouseBoot.rotation.x = Math.PI / 2;
  mouseBoot.position.set(0, 0.026, -0.165);
  mouse.add(mouseBoot);

  root.add(mouse);

  // Compute exact glass local bounds on screenMesh for camera dolly lock
  glassGeom.computeBoundingBox();
  const bounds = glassGeom.boundingBox.clone();

  return {
    root,
    mac,
    keyboard: kb,
    keyboardChassis: kbChassis,
    keyboardHitProxy,
    keyMeshes,
    pressKey,
    updateKeys,
    findKeyAtWorldPoint,
    mouse,
    mouseBody,
    mouseBtn,
    powerButton,
    powerHitProxy,
    powerLedMat,
    floppyDisk,
    floppyShutter,
    driveHitProxy,
    mesh: screenMesh,
    material: screenMaterial,
    bounds,
    triangleCount: glassGeom.index.count / 3,
    dispose() {
      for (const d of disposables) d.dispose?.();
    },
  };
}
