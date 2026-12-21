// Elastic cord physics for the Contact titanium plaque.
//
// All particles live in one XY constraint system:
//   - node 0 is fixed to the lower clip rod above the Contact page;
//   - nodes 1..N-2 are small rope beads;
//   - node N-1 is the plaque bail.
// Natural segment lengths are pre-tensioned from the weight below each segment
// so the hanging pose starts in equilibrium. Gravity, air drag and page bounds
// act on every particle. Dragging the plaque pulls the bail through a hand
// spring; dragging the rope pulls one bead with a soft grip and lets the
// constraint solver pass force along the chain. Release leaves momentum,
// gravity and elasticity to keep the rope swinging and settle naturally.
//
// Coordinates: world XY (x right, y up). The top anchor and rest bail are
// configured in world coordinates. `nodes` is a Float32Array (N * 3) with x, y
// and z=0 so the renderer can copy it without allocating.

const DEFAULTS = {
  gravity: 16,
  stiffness: 24,
  ropeNodeMass: 0.03,
  nodeCount: 24,
  linearDrag: 0.85,
  quadraticDrag: 0.055,
  handStiffness: 900,
  handDamping: 60,
  handMaxAccel: 460,
  maxRopeSpeed: 24,
  maxPlaqueSpeed: 18,
  grabStiffness: 0.06,
  grabSpread: 0.45,
  grabSpreadOuter: 0.16,
  grabSmoothing: 24,
  bendStiffness: 0.05,
  wallRestitution: 0.28,
  wallBounceThreshold: 0.8,
  constraintIterations: 8,
  maxSubstep: 1 / 180,
  maxStretch: 2.2,
  seedOffset: 0.012,
};

const clampNumber = (value, min, max) => Math.min(max, Math.max(min, value));

export function createPlaqueCord(options = {}) {
  const cfg = { ...DEFAULTS, ...options };
  const nodeCount = Math.max(4, Math.round(cfg.nodeCount));
  const nodes = new Float32Array(nodeCount * 3);
  const posX = new Float64Array(nodeCount);
  const posY = new Float64Array(nodeCount);
  const oldX = new Float64Array(nodeCount);
  const oldY = new Float64Array(nodeCount);
  const velX = new Float64Array(nodeCount);
  const velY = new Float64Array(nodeCount);
  const invMass = new Float64Array(nodeCount);
  const restSeg = new Float64Array(nodeCount);
  const lambda = new Float64Array(nodeCount);

  let anchorX = 0;
  let anchorY = 0;
  let restBailX = 0;
  let restBailY = -3.6;
  let relRestX = 0;
  let relRestY = -3.6;
  let restLength = 3.6;
  let kSeg = 1;
  let compliance = 1;
  let maxLength = restLength * cfg.maxStretch;
  let maxLengthLimit = null;

  const refreshMaxLength = () => {
    maxLength = maxLengthLimit && maxLengthLimit > 0
      ? Math.max(restLength * 1.05, maxLengthLimit)
      : restLength * cfg.maxStretch;
  };

  const refreshRestGeometry = () => {
    relRestX = restBailX - anchorX;
    relRestY = restBailY - anchorY;
    restLength = Math.max(0.4, Math.hypot(relRestX, relRestY));
    refreshMaxLength();
  };

  const bounds = { minX: -Infinity, maxX: Infinity, minY: -Infinity, maxY: Infinity };
  const worldBounds = { minX: -Infinity, maxX: Infinity, minY: -Infinity, maxY: Infinity };

  let dragKind = null; // null | 'plaque' | 'rope'
  let dragNode = -1;
  let targetOffsetX = 0;
  let targetOffsetY = 0;
  let targetWorldX = 0;
  let targetWorldY = 0;
  let grabSmoothX = 0;
  let grabSmoothY = 0;

  let offsetX = 0;
  let offsetY = 0;
  let velocityX = 0;
  let velocityY = 0;
  let lengthRatio = 1;
  let stretchRatio = 0;

  const rebuildMasses = () => {
    invMass[0] = 0;
    for (let i = 1; i < nodeCount - 1; i += 1) invMass[i] = 1 / cfg.ropeNodeMass;
    invMass[nodeCount - 1] = 1;
  };

  const rebuildSegments = () => {
    kSeg = cfg.stiffness * (nodeCount - 1);
    compliance = 1 / kSeg;
    const leq = restLength / (nodeCount - 1);
    for (let i = 1; i < nodeCount; i += 1) {
      // Segment i supports the plaque plus all rope beads below it. Natural
      // lengths are shortened so the straight vertical pose at `restLength`
      // carries exactly the static weight of everything underneath.
      const belowMass = 1 + (nodeCount - 1 - i) * cfg.ropeNodeMass;
      restSeg[i] = leq - (cfg.gravity * belowMass) / kSeg;
    }
  };

  const writeNodes = () => {
    for (let i = 0; i < nodeCount; i += 1) {
      const idx = i * 3;
      nodes[idx] = posX[i];
      nodes[idx + 1] = posY[i];
      nodes[idx + 2] = 0;
    }
  };

  const reset = () => {
    const dx = restBailX - anchorX;
    const dy = restBailY - anchorY;
    for (let i = 0; i < nodeCount; i += 1) {
      const f = i / (nodeCount - 1);
      posX[i] = anchorX + dx * f + (i > 0 && i < nodeCount - 1 ? Math.sin(Math.PI * f) * cfg.seedOffset : 0);
      posY[i] = anchorY + dy * f;
      velX[i] = 0;
      velY[i] = 0;
      oldX[i] = posX[i];
      oldY[i] = posY[i];
    }
    lambda.fill(0);
    dragKind = null;
    dragNode = -1;
    targetOffsetX = 0;
    targetOffsetY = 0;
    offsetX = 0;
    offsetY = 0;
    velocityX = 0;
    velocityY = 0;
    lengthRatio = 1;
    stretchRatio = 0;
    writeNodes();
  };

  const configure = ({
    anchorX: ax = 0,
    anchorY: ay = 0,
    restBailX: bx = 0,
    restBailY: by = -3.6,
  } = {}) => {
    anchorX = ax;
    anchorY = ay;
    restBailX = bx;
    restBailY = by;
    maxLengthLimit = null;
    refreshRestGeometry();
    rebuildMasses();
    rebuildSegments();
    reset();
  };

  // Move the pinned top anchor (e.g. when layout or scroll transforms shift the
  // clip) without resetting the live simulation: the chain simply follows the
  // new anchor and the resting segment lengths re-equilibrate around it.
  const setAnchor = (ax = anchorX, ay = anchorY) => {
    const nextAx = Number(ax);
    const nextAy = Number(ay);
    if (!Number.isFinite(nextAx) || !Number.isFinite(nextAy)) return;
    if (Math.abs(nextAx - anchorX) < 1e-5 && Math.abs(nextAy - anchorY) < 1e-5) return;
    anchorX = nextAx;
    anchorY = nextAy;
    refreshRestGeometry();
    rebuildSegments();
    posX[0] = anchorX;
    posY[0] = anchorY;
    velX[0] = 0;
    velY[0] = 0;
    oldX[0] = anchorX;
    oldY[0] = anchorY;
  };

  const setBounds = ({ minX = -Infinity, maxX = Infinity, minY = -Infinity, maxY = Infinity, maxLength: limit = null } = {}) => {
    bounds.minX = minX;
    bounds.maxX = maxX;
    bounds.minY = minY;
    bounds.maxY = maxY;
    maxLengthLimit = Number.isFinite(limit) && limit > 0 ? limit : null;
    refreshMaxLength();
  };

  const setWorldBounds = ({ minX = -Infinity, maxX = Infinity, minY = -Infinity, maxY = Infinity } = {}) => {
    worldBounds.minX = minX;
    worldBounds.maxX = maxX;
    worldBounds.minY = minY;
    worldBounds.maxY = maxY;
  };

  const clampOffset = (ox, oy) => {
    let x = clampNumber(ox, bounds.minX, bounds.maxX);
    let y = clampNumber(oy, bounds.minY, bounds.maxY);
    const wx = relRestX + x;
    const wy = relRestY + y;
    const dist = Math.hypot(wx, wy) || 1e-6;
    if (dist > maxLength) {
      const scale = maxLength / dist;
      x = wx * scale - relRestX;
      y = wy * scale - relRestY;
      x = clampNumber(x, bounds.minX, bounds.maxX);
      y = clampNumber(y, bounds.minY, bounds.maxY);
    }
    return { x, y };
  };

  const beginDrag = () => {
    dragKind = 'plaque';
    dragNode = nodeCount - 1;
    targetOffsetX = offsetX;
    targetOffsetY = offsetY;
  };

  const dragToOffset = (nextX, nextY) => {
    if (dragKind !== 'plaque') return;
    const clamped = clampOffset(Number(nextX) || 0, Number(nextY) || 0);
    targetOffsetX = clamped.x;
    targetOffsetY = clamped.y;
  };

  const beginRopeDrag = (index) => {
    const i = clampNumber(Math.round(index), 1, nodeCount - 1);
    dragKind = 'rope';
    dragNode = i;
    targetWorldX = posX[i];
    targetWorldY = posY[i];
    grabSmoothX = posX[i];
    grabSmoothY = posY[i];
  };

  const dragRopeTo = (worldX, worldY) => {
    if (dragKind !== 'rope') return;
    targetWorldX = clampNumber(Number(worldX) || 0, worldBounds.minX, worldBounds.maxX);
    targetWorldY = clampNumber(Number(worldY) || 0, worldBounds.minY, worldBounds.maxY);
  };

  const release = () => {
    dragKind = null;
    dragNode = -1;
  };

  const step = (dt) => {
    const frameDt = clampNumber(Number(dt) || 0, 0, 0.04);
    if (frameDt <= 0) return;

    const substeps = Math.max(1, Math.min(10, Math.ceil(frameDt / cfg.maxSubstep)));
    const h = frameDt / substeps;
    const h2 = h * h;
    const alpha = compliance / h2;
    const bail = nodeCount - 1;
    const plaqueTargetX = restBailX + targetOffsetX;
    const plaqueTargetY = restBailY + targetOffsetY;

    const grabSmoothFactor = 1 - Math.exp(-cfg.grabSmoothing * h);

    for (let s = 0; s < substeps; s += 1) {
      if (dragKind === 'rope') {
        grabSmoothX += (targetWorldX - grabSmoothX) * grabSmoothFactor;
        grabSmoothY += (targetWorldY - grabSmoothY) * grabSmoothFactor;
      }

      for (let i = 1; i < nodeCount; i += 1) {
        let ax = 0;
        let ay = -cfg.gravity;
        const speed = Math.hypot(velX[i], velY[i]);
        ax -= cfg.linearDrag * velX[i] + cfg.quadraticDrag * speed * velX[i];
        ay -= cfg.linearDrag * velY[i] + cfg.quadraticDrag * speed * velY[i];
        if (dragKind === 'plaque' && i === bail) {
          let hax = (plaqueTargetX - posX[i]) * cfg.handStiffness - velX[i] * cfg.handDamping;
          let hay = (plaqueTargetY - posY[i]) * cfg.handStiffness - velY[i] * cfg.handDamping;
          const hMag = Math.hypot(hax, hay);
          if (hMag > cfg.handMaxAccel) {
            const s = cfg.handMaxAccel / hMag;
            hax *= s;
            hay *= s;
          }
          ax += hax;
          ay += hay;
        }
        velX[i] += ax * h;
        velY[i] += ay * h;
        oldX[i] = posX[i];
        oldY[i] = posY[i];
        posX[i] += velX[i] * h;
        posY[i] += velY[i] * h;
      }

      posX[0] = anchorX;
      posY[0] = anchorY;
      velX[0] = 0;
      velY[0] = 0;
      lambda.fill(0);

      for (let iter = 0; iter < cfg.constraintIterations; iter += 1) {
        if (dragKind === 'rope') {
          const n = dragNode;
          const gripDx = (grabSmoothX - posX[n]) * cfg.grabStiffness;
          const gripDy = (grabSmoothY - posY[n]) * cfg.grabStiffness;
          posX[n] += gripDx;
          posY[n] += gripDy;
          if (n > 1) {
            posX[n - 1] += gripDx * cfg.grabSpread;
            posY[n - 1] += gripDy * cfg.grabSpread;
          }
          if (n < nodeCount - 1) {
            posX[n + 1] += gripDx * cfg.grabSpread;
            posY[n + 1] += gripDy * cfg.grabSpread;
          }
          if (n > 2) {
            posX[n - 2] += gripDx * cfg.grabSpreadOuter;
            posY[n - 2] += gripDy * cfg.grabSpreadOuter;
          }
          if (n < nodeCount - 2) {
            posX[n + 2] += gripDx * cfg.grabSpreadOuter;
            posY[n + 2] += gripDy * cfg.grabSpreadOuter;
          }
        }

        if (cfg.bendStiffness > 0) {
          for (let i = 1; i < nodeCount - 1; i += 1) {
            const midX = (posX[i - 1] + posX[i + 1]) * 0.5;
            const midY = (posY[i - 1] + posY[i + 1]) * 0.5;
            posX[i] += (midX - posX[i]) * cfg.bendStiffness;
            posY[i] += (midY - posY[i]) * cfg.bendStiffness;
          }
        }

        for (let i = 1; i < nodeCount; i += 1) {
          const a = i - 1;
          const b = i;
          const dx = posX[b] - posX[a];
          const dy = posY[b] - posY[a];
          const len = Math.hypot(dx, dy) || 1e-9;
          const nx = dx / len;
          const ny = dy / len;
          const C = len - restSeg[i];
          const w0 = invMass[a];
          const w1 = invMass[b];
          const dl = (-C - alpha * lambda[i]) / (w0 + w1 + alpha);
          lambda[i] += dl;
          posX[a] -= w0 * nx * dl;
          posY[a] -= w0 * ny * dl;
          posX[b] += w1 * nx * dl;
          posY[b] += w1 * ny * dl;
        }

        posX[0] = anchorX;
        posY[0] = anchorY;
      }

      // Keep the plaque bail inside the Contact page envelope. The bounds are
      // generous enough for the full page and sized for the plaque's swing.
      let ox = posX[bail] - restBailX;
      let oy = posY[bail] - restBailY;
      const clampedOx = clampNumber(ox, bounds.minX, bounds.maxX);
      const clampedOy = clampNumber(oy, bounds.minY, bounds.maxY);
      let hitX = 0;
      let hitY = 0;
      if (clampedOx !== ox) {
        posX[bail] = restBailX + clampedOx;
        hitX = ox > 0 ? 1 : -1;
      }
      if (clampedOy !== oy) {
        posY[bail] = restBailY + clampedOy;
        hitY = oy > 0 ? 1 : -1;
      }

      for (let i = 1; i < nodeCount; i += 1) {
        let vx = (posX[i] - oldX[i]) / h;
        let vy = (posY[i] - oldY[i]) / h;
        // Soft physical speed ceiling prevents 0.03-mass rope beads from kinking or exploding on rapid mouse whips
        const maxSpd = i === bail ? cfg.maxPlaqueSpeed : cfg.maxRopeSpeed;
        const spd = Math.hypot(vx, vy);
        if (spd > maxSpd) {
          const scale = maxSpd / spd;
          vx *= scale;
          vy *= scale;
        }
        velX[i] = vx;
        velY[i] = vy;
      }

      if (hitX && velX[bail] * hitX > 0) {
        velX[bail] = Math.abs(velX[bail]) > cfg.wallBounceThreshold
          ? -velX[bail] * cfg.wallRestitution
          : 0;
      }
      if (hitY && velY[bail] * hitY > 0) {
        velY[bail] = Math.abs(velY[bail]) > cfg.wallBounceThreshold
          ? -velY[bail] * cfg.wallRestitution
          : 0;
      }

      // Absolute stretch guard, generous enough to cover every corner of the
      // Contact page; it only catches numerical extremes.
      const relX = posX[bail] - anchorX;
      const relY = posY[bail] - anchorY;
      const dist = Math.hypot(relX, relY);
      if (dist > maxLength) {
        const scale = maxLength / dist;
        posX[bail] = anchorX + relX * scale;
        posY[bail] = anchorY + relY * scale;
        const outward = (velX[bail] * relX + velY[bail] * relY) / dist;
        if (outward > 0) {
          velX[bail] -= (relX / dist) * outward;
          velY[bail] -= (relY / dist) * outward;
        }
      }
    }

    offsetX = posX[bail] - restBailX;
    offsetY = posY[bail] - restBailY;
    velocityX = velX[bail];
    velocityY = velY[bail];
    lengthRatio = Math.hypot(posX[bail] - anchorX, posY[bail] - anchorY) / restLength;
    stretchRatio = Math.max(0, lengthRatio - 1);
    writeNodes();
  };

  configure();

  return {
    configure,
    setAnchor,
    reset,
    setBounds,
    setWorldBounds,
    beginDrag,
    dragToOffset,
    beginRopeDrag,
    dragRopeTo,
    release,
    step,
    get nodeCount() { return nodeCount; },
    get nodes() { return nodes; },
    get restLength() { return restLength; },
    get maxLength() { return maxLength; },
    get offsetX() { return offsetX; },
    get offsetY() { return offsetY; },
    get velocityX() { return velocityX; },
    get velocityY() { return velocityY; },
    get lengthRatio() { return lengthRatio; },
    get stretchRatio() { return stretchRatio; },
    get dragKind() { return dragKind; },
    get dragNode() { return dragNode; },
    get dragging() { return dragKind !== null; },
  };
}
