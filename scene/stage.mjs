import * as THREE from '../vendor/three.module.js';
import { GLTFLoader } from '../vendor/loaders/GLTFLoader.js';
import { attachCrtDisplay } from '../crt-display.mjs';
import { createPost } from './post.mjs';
import { CARD_HEIGHT, CARD_WIDTH, paintProjectCard } from './cards.mjs';
import { createCanvas, paintGlow, paintGradient, paintNebula, paintSmoke, paintSprockets } from './textures.mjs';
import { MONO, SANS, SERIF, fitStack, loadFonts, paintStack } from './type.mjs';
import { clamp01, coverDistance, damp, easeInOutCubic, lerp, smoothstep } from './timeline.mjs';

// One fixed WebGL stage drives the whole page. Scroll moves a camera from the hero
// room into the CRT glass; past DOLLY_CUT the Work scene is rendered directly at
// full resolution instead of through the tube, and a short burst of static covers
// the hand-over. Section copy also exists in the DOM for reading and assistive tools.
const DOLLY_CUT = 0.97;
const ROOM_FOV = 38;
const WORK_FOV = 42;
const GLASS_ASPECT = 4 / 3;

const SLOTS = 12;
const SLOT_ANGLE = (Math.PI * 2) / SLOTS;
const FRAME_HEIGHT = 2;
const FRAME_WIDTH = (FRAME_HEIGHT * CARD_WIDTH) / CARD_HEIGHT;
const FRAME_GAP = 0.16;
const FILM_BORDER = 0.3;
const STRIP_HEIGHT = FRAME_HEIGHT + FILM_BORDER * 2;
const STRIP_RADIUS = (FRAME_WIDTH + FRAME_GAP) / SLOT_ANGLE;
const FRAME_ANGLE = SLOT_ANGLE * (FRAME_WIDTH / (FRAME_WIDTH + FRAME_GAP));

const BOOT_MS = 2600;

const texture = (canvas, { srgb = true, ...options } = {}) => {
  const map = new THREE.CanvasTexture(canvas);
  if (srgb) map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  Object.assign(map, options);
  return map;
};

// A camera-parented plane keeps copy at a fixed place on screen while the camera moves.
function overlay(camera, map, { distance, widthFraction, anchorX = 0, anchorY = 0, fov }) {
  const height = 2 * Math.tan((fov * Math.PI) / 360) * distance;
  const width = height * camera.aspect;
  const planeWidth = width * widthFraction;
  const planeHeight = (planeWidth * map.image.height) / map.image.width;
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.MeshBasicMaterial({ map, transparent: true, depthTest: false, depthWrite: false, toneMapped: false }),
  );
  mesh.renderOrder = 10;
  mesh.scale.set(planeWidth, planeHeight, 1);
  mesh.position.set(anchorX * width * 0.5, anchorY * height * 0.5, -distance);
  camera.add(mesh);
  return mesh;
}

function paintBoot(canvas, language, progress) {
  const context = canvas.getContext('2d');
  const { width, height } = canvas;
  context.fillStyle = '#241a4e';
  context.fillRect(0, 0, width, height);
  context.fillStyle = '#f2ece2';
  context.font = `400 ${Math.round(height * 0.13)}px ${SERIF}`;
  context.textAlign = 'center';
  context.fillText('WANG HAO', width / 2, height * 0.26);
  context.font = `${Math.round(height * 0.052)}px ${MONO}`;
  const lines = language === 'zh'
    ? ['\u738b\u660a\u7684\u4e2a\u4eba\u4e3b\u9875', 'AI \u5e94\u7528\u6d4b\u8bd5\u5de5\u7a0b\u5e08']
    : ['PERSONAL HOMEPAGE', 'AI APPLICATION TEST ENGINEER'];
  lines.forEach((line, index) => context.fillText(line, width / 2, height * (0.4 + index * 0.075)));
  const barWidth = width * 0.42;
  const barX = (width - barWidth) / 2;
  const barY = height * 0.62;
  const barHeight = height * 0.062;
  context.strokeStyle = '#f2ece2';
  context.lineWidth = Math.max(2, height * 0.005);
  context.strokeRect(barX, barY, barWidth, barHeight);
  const cells = 24;
  const cell = (barWidth - 10) / cells;
  for (let index = 0; index < Math.round(cells * clamp01(progress)); index += 1) {
    context.fillRect(barX + 5 + index * cell, barY + 5, cell * 0.66, barHeight - 10);
  }
  context.font = `${Math.round(height * 0.042)}px ${MONO}`;
  context.fillStyle = '#cfc6ff';
  context.fillText('(C) 2026 REDHEARTSECRETMAN.TOP', width / 2, height * 0.84);
  context.textAlign = 'left';
}

export async function createStage({ canvas, reduceMotion = false }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const post = createPost(renderer);
  await loadFonts();

  const disposables = [];
  const track = (value) => {
    disposables.push(value);
    return value;
  };

  // --- boot splash -------------------------------------------------------
  const bootCanvas = createCanvas(1280, 800);
  const bootTexture = track(texture(bootCanvas));
  const bootScene = new THREE.Scene();
  const bootCamera = new THREE.OrthographicCamera(-0.5, 0.5, 0.5, -0.5, 0, 1);
  const bootQuad = new THREE.Mesh(
    track(new THREE.PlaneGeometry(1, 1)),
    track(new THREE.MeshBasicMaterial({ map: bootTexture, toneMapped: false })),
  );
  bootScene.add(bootQuad);

  // --- work scene --------------------------------------------------------
  const workTarget = new THREE.WebGLRenderTarget(1024, 768, { colorSpace: THREE.SRGBColorSpace });
  const workScene = new THREE.Scene();
  const workCamera = new THREE.PerspectiveCamera(WORK_FOV, GLASS_ASPECT, 0.1, 120);
  workCamera.position.set(0, 0.5, STRIP_RADIUS + 7.6);
  workCamera.lookAt(0, -0.2, 0);
  workScene.add(workCamera);

  const workBackdrop = new THREE.Mesh(
    track(new THREE.PlaneGeometry(90, 56)),
    track(new THREE.MeshBasicMaterial({
      map: track(texture(paintGradient(createCanvas(8, 512), [
        [0, '#05060f'], [0.42, '#141a4a'], [0.78, '#2a3a86'], [1, '#4a63b8'],
      ]))),
      toneMapped: false,
      depthWrite: false,
    })),
  );
  workBackdrop.position.set(0, 0, -26);
  workBackdrop.renderOrder = -10;
  workScene.add(workBackdrop);
  workScene.add(new THREE.AmbientLight(0xdfe6ff, 1.6));
  const workKey = new THREE.DirectionalLight(0xfff0dd, 2.4);
  workKey.position.set(2.5, 4, 9);
  workScene.add(workKey);

  const strip = new THREE.Group();
  workScene.add(strip);
  const sprocketTexture = track(texture(
    paintSprockets(createCanvas(256, 256), { tileWidth: FRAME_WIDTH + FRAME_GAP, stripHeight: STRIP_HEIGHT, border: FILM_BORDER }),
    { wrapS: THREE.RepeatWrapping, wrapT: THREE.ClampToEdgeWrapping },
  ));
  sprocketTexture.repeat.set(SLOTS, 1);
  const stripBand = new THREE.Mesh(
    track(new THREE.CylinderGeometry(STRIP_RADIUS, STRIP_RADIUS, STRIP_HEIGHT, 192, 1, true)),
    track(new THREE.MeshBasicMaterial({ map: sprocketTexture, transparent: true, side: THREE.DoubleSide, toneMapped: false })),
  );
  strip.add(stripBand);

  const frameGeometry = track(new THREE.CylinderGeometry(
    STRIP_RADIUS + 0.012, STRIP_RADIUS + 0.012, FRAME_HEIGHT, 48, 1, true, -FRAME_ANGLE / 2, FRAME_ANGLE,
  ));
  const slots = [];
  for (let index = 0; index < SLOTS; index += 1) {
    const material = track(new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, toneMapped: false }));
    const mesh = new THREE.Mesh(frameGeometry, material);
    mesh.rotation.y = index * SLOT_ANGLE;
    strip.add(mesh);
    slots.push({ mesh, material });
  }

  const titleCanvas = createCanvas(1600, 420);
  const titleTexture = track(texture(titleCanvas));
  const workTitle = overlay(workCamera, titleTexture, { distance: 4, widthFraction: 0.74, anchorY: 0.6, fov: WORK_FOV });

  // --- room scene --------------------------------------------------------
  const roomScene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(ROOM_FOV, 1, 0.05, 160);
  roomScene.add(camera);

  const nebula = new THREE.Mesh(
    track(new THREE.PlaneGeometry(110, 62)),
    track(new THREE.MeshBasicMaterial({ map: track(texture(paintNebula(createCanvas(1024, 576)))), toneMapped: false, depthWrite: false })),
  );
  nebula.position.set(0, 1.5, -34);
  nebula.renderOrder = -10;
  roomScene.add(nebula);

  const starGeometry = track(new THREE.BufferGeometry());
  const starCount = 900;
  const starPositions = new Float32Array(starCount * 3);
  for (let index = 0; index < starCount; index += 1) {
    const radius = 18 + Math.random() * 26;
    const angle = Math.random() * Math.PI * 2;
    starPositions[index * 3] = Math.cos(angle) * radius;
    starPositions[index * 3 + 1] = (Math.random() - 0.35) * 26;
    starPositions[index * 3 + 2] = -6 - Math.abs(Math.sin(angle)) * radius;
  }
  starGeometry.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
  const stars = new THREE.Points(starGeometry, track(new THREE.PointsMaterial({
    size: 0.085, color: 0xd8d2ff, transparent: true, opacity: 0.7, sizeAttenuation: true, depthWrite: false,
  })));
  roomScene.add(stars);

  const smokeTexture = track(texture(paintSmoke(createCanvas(256, 256))));
  const smoke = new THREE.Group();
  roomScene.add(smoke);
  const puffs = [];
  for (let index = 0; index < 16; index += 1) {
    const material = track(new THREE.SpriteMaterial({
      map: smokeTexture,
      color: index % 3 === 0 ? 0xffc39a : 0x9f8fd8,
      transparent: true,
      opacity: 0.16 + Math.random() * 0.12,
      depthWrite: false,
    }));
    const sprite = new THREE.Sprite(material);
    const scale = 5 + Math.random() * 7;
    sprite.scale.set(scale, scale * 0.62, 1);
    sprite.position.set((Math.random() - 0.5) * 20, -2.6 + Math.random() * 1.6, -4 + Math.random() * 7);
    smoke.add(sprite);
    puffs.push({ sprite, speed: 0.04 + Math.random() * 0.06, phase: Math.random() * Math.PI * 2 });
  }

  const screenGlow = new THREE.Sprite(track(new THREE.SpriteMaterial({
    map: track(texture(paintGlow(createCanvas(256, 256)))),
    color: 0xffb27a,
    transparent: true,
    opacity: 0.5,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  })));
  screenGlow.scale.set(9, 7, 1);
  roomScene.add(screenGlow);

  roomScene.add(new THREE.HemisphereLight(0x9f8fd8, 0x120b14, 1.1));
  const keyLight = new THREE.DirectionalLight(0xffe2c4, 2.4);
  keyLight.position.set(-4, 4.5, 5);
  roomScene.add(keyLight);
  const rimLight = new THREE.PointLight(0x8f9dff, 26, 22, 2);
  rimLight.position.set(3.6, 1.8, -3.2);
  roomScene.add(rimLight);
  const tubeLight = new THREE.PointLight(0xff9c62, 14, 10, 2);
  roomScene.add(tubeLight);

  const heroCanvas = createCanvas(1800, 900);
  const heroTexture = track(texture(heroCanvas));
  const hero = overlay(camera, heroTexture, { distance: 4, widthFraction: 0.52, anchorX: -0.44, fov: ROOM_FOV });
  hero.position.x = -hero.scale.x * 0.5 - 0.1;

  const gltf = await new GLTFLoader().loadAsync('./assets/television_02/television_02_1k.gltf');
  const model = gltf.scene;
  const modelBounds = new THREE.Box3().setFromObject(model);
  const modelSize = modelBounds.getSize(new THREE.Vector3());
  const modelCenter = modelBounds.getCenter(new THREE.Vector3());
  const fit = 2.75 / Math.max(modelSize.x, modelSize.y, modelSize.z);
  model.scale.setScalar(fit);
  model.position.set(-modelCenter.x * fit, -modelCenter.y * fit, -modelCenter.z * fit);
  model.traverse((node) => {
    if (!node.isMesh) return;
    const map = node.material?.map;
    if (map && 'colorSpace' in map) map.colorSpace = THREE.SRGBColorSpace;
    if (node.material) node.material.envMapIntensity = 0.6;
  });
  const display = attachCrtDisplay(model, track(texture(createCanvas(4, 4))));
  display.material.map = workTarget.texture;
  display.material.emissiveMap = workTarget.texture;
  display.material.emissiveIntensity = 1.5;
  display.material.roughness = 0.34;
  display.material.needsUpdate = true;
  track(display.material);

  const device = new THREE.Group();
  device.add(model);
  // The hero keeps the tube on the right half; the dolly pulls it back to centre.
  const HOME_X = 1.75;
  device.position.set(HOME_X, -0.2, 0);
  roomScene.add(device);

  // Glass placement in world space drives where the dolly ends.
  device.updateMatrixWorld(true);
  const glassCenterLocal = display.bounds.getCenter(new THREE.Vector3());
  const glassSize = display.bounds.getSize(new THREE.Vector3()).multiplyScalar(fit);
  const glassCenter = display.mesh.localToWorld(glassCenterLocal.clone());
  screenGlow.position.copy(glassCenter).add(new THREE.Vector3(0, 0, 0.6));
  tubeLight.position.copy(glassCenter).add(new THREE.Vector3(0, 0, 1.1));

  const state = {
    projects: [],
    language: 'zh',
    index: 0,
    hero: null,
    dolly: 0,
    targetDolly: 0,
    rotation: 0,
    targetRotation: 0,
    drag: 0,
    pointer: new THREE.Vector2(),
    pointerTarget: new THREE.Vector2(),
    fade: 1,
    glitch: 0,
    booting: !reduceMotion,
    active: true,
    bootStart: performance.now(),
    width: 1,
    height: 1,
  };

  const cardCanvases = new Map();
  const paintSlots = () => {
    if (!state.projects.length) return;
    for (const [slot, { material }] of slots.entries()) {
      const project = state.projects[slot % state.projects.length];
      let map = cardCanvases.get(project.title);
      if (!map) {
        map = track(texture(paintProjectCard(project, createCanvas(CARD_WIDTH, CARD_HEIGHT))));
        cardCanvases.set(project.title, map);
      }
      material.map = map;
      material.needsUpdate = true;
    }
  };
  const repaintCards = () => {
    for (const project of state.projects) {
      const map = cardCanvases.get(project.title);
      if (map) {
        paintProjectCard(project, map.image);
        map.needsUpdate = true;
      }
    }
  };

  const paintHero = () => {
    if (!state.hero) return;
    fitStack(heroCanvas, state.hero.lines.map((line) => ({
      text: line.text,
      color: line.accent ? '#ffd9c2' : '#f6efe6',
      size: state.hero.size,
      leading: state.hero.leading,
      family: SERIF,
    })), heroCanvas.width - 40, { align: 'left', pad: 20, glow: 18 });
    heroTexture.needsUpdate = true;
  };

  const paintTitle = () => {
    const project = state.projects[state.index];
    if (!project) return;
    fitStack(titleCanvas, [
      { text: project.title, color: '#f8f2e8', size: 150, leading: 1.1, family: SERIF },
      { text: `${project.type}  \u00b7  ${project.tags.join('  \u00b7  ')}`, color: 'rgba(238,230,255,.78)', size: 44, leading: 1, gap: 26, family: SANS, tracking: 3 },
    ], titleCanvas.width - 60, { align: 'center', glow: 22 });
    titleTexture.needsUpdate = true;
  };

  const resize = () => {
    const width = Math.max(1, window.innerWidth);
    const height = Math.max(1, window.innerHeight);
    state.width = width;
    state.height = height;
    renderer.setSize(width, height, false);
    post.setSize(Math.round(width * renderer.getPixelRatio()), Math.round(height * renderer.getPixelRatio()));
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    const heroHeight = 2 * Math.tan((ROOM_FOV * Math.PI) / 360) * 4;
    const heroWidth = heroHeight * camera.aspect;
    const planeWidth = heroWidth * (portrait() ? 0.9 : 0.52);
    hero.scale.set(planeWidth, (planeWidth * heroCanvas.height) / heroCanvas.width, 1);
    hero.position.set(-heroWidth * 0.5 + planeWidth * 0.5 + heroWidth * 0.045, portrait() ? heroHeight * 0.26 : 0, -4);
  };

  // Narrow viewports stack the copy over the tube, so the camera pulls back and
  // the device sits lower and centred instead of filling the right half.
  const portrait = () => camera.aspect < 0.95;
  const heroCameraPosition = new THREE.Vector3();
  const heroCameraTarget = new THREE.Vector3();
  const dollyPosition = new THREE.Vector3();
  const dollyTarget = new THREE.Vector3();

  // Pulls the Work camera back until one film frame fits the current aspect, so a
  // tall phone viewport shows the whole card instead of cropping it.
  const placeWorkCamera = (aspect) => {
    if (workCamera.aspect !== aspect) {
      workCamera.aspect = aspect;
      workCamera.updateProjectionMatrix();
    }
    const slope = 2 * Math.tan((WORK_FOV * Math.PI) / 360);
    // Portrait viewports frame the card by width; landscape leaves room above it.
    const distance = Math.max((FRAME_HEIGHT * (aspect < 1 ? 1.5 : 2.1)) / slope, (FRAME_WIDTH * 1.12) / (slope * aspect));
    workCamera.position.set(0, 0.45, STRIP_RADIUS + distance);
    workCamera.lookAt(0, -0.15, 0);
    const viewHeight = slope * 4;
    const titleWidth = viewHeight * aspect * (aspect < 1 ? 0.92 : 0.72);
    workTitle.scale.set(titleWidth, (titleWidth * titleCanvas.height) / titleCanvas.width, 1);
    workTitle.position.set(0, viewHeight * (aspect < 1 ? 0.34 : 0.3), -4);
  };

  const placeCamera = (dolly) => {
    const eased = easeInOutCubic(clamp01(dolly));
    heroCameraPosition.set(0, portrait() ? 0.9 : 0.15, portrait() ? 10.6 : 7.2);
    heroCameraTarget.set(portrait() ? 0 : 0.5, portrait() ? 0.5 : -0.1, 0);
    const endDistance = coverDistance({
      width: glassSize.x, height: glassSize.y, fov: ROOM_FOV, aspect: camera.aspect, fill: 0.96,
    });
    dollyPosition.copy(glassCenter).add(new THREE.Vector3(0, 0, endDistance));
    dollyTarget.copy(glassCenter);
    const sway = (1 - eased) * 0.4;
    camera.position.lerpVectors(heroCameraPosition, dollyPosition, eased);
    camera.position.x += state.pointer.x * sway;
    camera.position.y += -state.pointer.y * sway * 0.6;
    const look = new THREE.Vector3().lerpVectors(heroCameraTarget, dollyTarget, eased);
    camera.lookAt(look);
  };

  let frameId = 0;
  let lastTime = performance.now();
  let cutAt = 0;

  const renderFrame = (now) => {
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;
    const time = now / 1000;

    if (state.booting) {
      const elapsed = now - state.bootStart;
      paintBoot(bootCanvas, state.language, elapsed / (BOOT_MS * 0.82));
      bootTexture.needsUpdate = true;
      renderer.setRenderTarget(post.sceneTarget);
      renderer.clear();
      renderer.render(bootScene, bootCamera);
      post.render({
        time, frame: 1, distortion: 0.1, aberration: 0.0035, bloom: 0.5, grain: 0.05,
        vignette: 0.55, roll: 0.05, glitch: elapsed > BOOT_MS - 260 ? 0.5 : 0, fade: 1, threshold: 0.75,
      });
      if (elapsed > BOOT_MS) {
        state.booting = false;
        state.glitch = 0.45;
      }
      frameId = requestAnimationFrame(renderFrame);
      return;
    }

    state.pointer.x = damp(state.pointer.x, state.pointerTarget.x, 3, dt);
    state.pointer.y = damp(state.pointer.y, state.pointerTarget.y, 3, dt);
    state.dolly = reduceMotion ? state.targetDolly : damp(state.dolly, state.targetDolly, 9, dt);
    state.rotation = reduceMotion
      ? state.targetRotation + state.drag
      : damp(state.rotation, state.targetRotation + state.drag, 7, dt);
    state.glitch = Math.max(0, state.glitch - dt * 2.4);

    strip.rotation.y = -state.rotation;
    if (!reduceMotion) {
      for (const { sprite, speed, phase } of puffs) {
        sprite.position.x += Math.sin(time * speed + phase) * dt * 0.5;
        sprite.position.y += Math.cos(time * speed * 0.7 + phase) * dt * 0.12;
      }
      stars.rotation.y = time * 0.006;
      nebula.position.x = state.pointer.x * 1.2;
    }
    device.rotation.y = -0.26 + state.pointer.x * 0.12 * (1 - state.dolly);
    device.rotation.x = state.pointer.y * 0.05 * (1 - state.dolly);
    const settle = easeInOutCubic(clamp01(state.dolly * 1.15));
    device.position.x = lerp(portrait() ? 0 : HOME_X, 0, settle);
    device.position.y = lerp(portrait() ? -1.5 : -0.2, 0, settle);
    device.updateMatrixWorld(true);
    glassCenter.copy(display.mesh.localToWorld(glassCenterLocal.clone()));
    screenGlow.position.copy(glassCenter).add(new THREE.Vector3(0, 0, 0.7));
    tubeLight.position.copy(glassCenter).add(new THREE.Vector3(0, 0, 1.1));

    const inside = state.dolly >= DOLLY_CUT;
    if (inside !== Boolean(cutAt)) {
      cutAt = inside ? now : 0;
      state.glitch = 0.4;
    }

    hero.material.opacity = 1 - smoothstep(0.02, 0.4, state.dolly);
    hero.visible = hero.material.opacity > 0.01;

    if (inside) {
      placeWorkCamera(camera.aspect);
      renderer.setRenderTarget(post.sceneTarget);
      renderer.clear();
      renderer.render(workScene, workCamera);
    } else {
      placeWorkCamera(GLASS_ASPECT);
      renderer.setRenderTarget(workTarget);
      renderer.clear();
      renderer.render(workScene, workCamera);
      placeCamera(state.dolly);
      renderer.setRenderTarget(post.sceneTarget);
      renderer.clear();
      renderer.render(roomScene, camera);
    }

    post.render({
      time,
      frame: inside ? 1 : lerp(0.25, 1, state.dolly),
      distortion: inside ? 0.085 : lerp(0.035, 0.085, state.dolly),
      aberration: 0.0022,
      bloom: inside ? 0.52 : 0.68,
      grain: 0.035,
      vignette: inside ? 0.46 : 0.5,
      roll: 0.022,
      glitch: state.glitch,
      fade: state.fade,
      threshold: 0.78,
    });

    if (!reduceMotion && state.active) frameId = requestAnimationFrame(renderFrame);
  };

  // Continuous motion drives its own loop; otherwise each change paints one frame.
  const requestFrame = () => {
    if (!state.active || !reduceMotion) return;
    cancelAnimationFrame(frameId);
    frameId = requestAnimationFrame(renderFrame);
  };

  resize();
  window.addEventListener('resize', () => {
    resize();
    requestFrame();
  }, { passive: true });

  if (reduceMotion) {
    state.booting = false;
    requestFrame();
  } else {
    frameId = requestAnimationFrame(renderFrame);
  }

  return {
    canvas,
    setContent({ projects, language, hero }) {
      const changed = state.projects.length !== projects.length || state.language !== language;
      state.projects = projects;
      state.language = language;
      state.hero = hero;
      if (changed || !cardCanvases.size) paintSlots();
      repaintCards();
      paintHero();
      paintTitle();
      requestFrame();
    },
    setProject(index, { wrapped = 0 } = {}) {
      state.index = index;
      state.targetRotation = (index + wrapped * state.projects.length) * SLOT_ANGLE;
      paintTitle();
      requestFrame();
    },
    setDrag(fraction) {
      state.drag = fraction * SLOT_ANGLE;
      requestFrame();
    },
    setScroll(dolly) {
      state.targetDolly = clamp01(dolly);
      requestFrame();
    },
    setFade(value) {
      state.fade = clamp01(value);
      requestFrame();
    },
    setPointer(x, y) {
      state.pointerTarget.set(x, y);
      requestFrame();
    },
    // Paused while opaque page sections cover the stage.
    setActive(active) {
      if (state.active === active) return;
      state.active = active;
      cancelAnimationFrame(frameId);
      if (!active) return;
      lastTime = performance.now();
      frameId = requestAnimationFrame(renderFrame);
    },
    get booting() {
      return state.booting;
    },
    dispose() {
      cancelAnimationFrame(frameId);
      for (const item of disposables) item.dispose?.();
      workTarget.dispose();
      post.dispose();
      renderer.dispose();
    },
  };
}
