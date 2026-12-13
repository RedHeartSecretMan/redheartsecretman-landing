// Pure scroll and camera math shared by the stage and its tests.

export const clamp01 = (value) => Math.min(1, Math.max(0, value));

export const lerp = (from, to, amount) => from + (to - from) * amount;

export const smoothstep = (edge0, edge1, value) => {
  const t = clamp01((value - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
};

export const easeInOutCubic = (t) => (t < 0.5 ? 4 * t * t * t : 1 - ((-2 * t + 2) ** 3) / 2);

// Rises from 0 at `from` to 1 in the middle and returns to 0 at `to`.
export const bell = (value, from, to) => {
  const middle = (from + to) / 2;
  return smoothstep(from, middle, value) * (1 - smoothstep(middle, to, value));
};

// Frame-rate independent exponential approach towards a target.
export const damp = (current, target, lambda, dt) => current + (target - current) * (1 - Math.exp(-lambda * dt));

const halfTan = (fov) => Math.tan((fov * Math.PI) / 360);

// Camera distance at which the viewport sees `fill` of the glass along its limiting
// axis, so the curved glass covers the whole viewport at the end of the dolly.
export function coverDistance({ width, height, fov, aspect, fill = 0.86 }) {
  const slope = 2 * halfTan(fov);
  return Math.min((height * fill) / slope, (width * fill) / (slope * aspect));
}

// Vertical field of view for filming the Work scene onto the glass. `visibleFraction`
// is the share of the glass height inside the viewport at the end of the dolly; that
// share then shows exactly the frustum of the direct Work camera, so the hand-over
// from the room render to the direct render does not jump.
export function glassFrustum({ fovWork, visibleFraction }) {
  const half = halfTan(fovWork) / visibleFraction;
  return (Math.atan(half) * 360) / Math.PI;
}

export const wrapIndex = (value, count) => ((Math.round(value) % count) + count) % count;
