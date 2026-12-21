import * as THREE from '../vendor/three.module.js';

// Shared GPU acceleration primitives used across every 3D scene:
// 1) A 4-channel seamless periodic 256x256 value-noise LUT DataTexture so
//    domain-warped smoke, ink-bleed and gallery backdrop shaders replace dozens
//    of per-pixel ALU hash instructions with 1 hardware bilinear texture fetch.
// 2) A zero-dependency static BufferGeometry merger that collapses dozens of
//    static chassis/screw/relief meshes into single batched draw calls.
// 3) Interleaved Gradient Noise (IGN) dithering GLSL for banding-free shadows.

const hashInt = (x, y, seed) => {
  let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 982451653)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) & 255;
};

// Build a seamless periodic 4-channel 256x256 RGBA8 noise lookup texture.
// Sampling at (floor(p) + smoothstep(0,1,fract(p)) + 0.5) / 256.0 with
// LinearFilter + RepeatWrapping yields mathematically exact C1 Hermite value
// noise across 4 independent channels in a single hardware texture fetch.
export function createNoiseLutTexture(size = 256, seed = 1984) {
  const data = new Uint8Array(size * size * 4);
  const mask = size - 1;
  const isPow2 = (size & mask) === 0;
  for (let y = 0; y < size; y += 1) {
    const wy = isPow2 ? (y & mask) : (y % size);
    const row = y * size;
    for (let x = 0; x < size; x += 1) {
      const wx = isPow2 ? (x & mask) : (x % size);
      const idx = (row + x) * 4;
      data[idx] = hashInt(wx, wy, seed);
      data[idx + 1] = hashInt(wx, wy, seed + 131);
      data[idx + 2] = hashInt(wx, wy, seed + 577);
      data[idx + 3] = hashInt(wx, wy, seed + 1093);
    }
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat, THREE.UnsignedByteType);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  tex.colorSpace = THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

// Fast 3-instruction Interleaved Gradient Noise (Jimenez) for banding-free 8-bit output.
export const IGN_DITHER_GLSL = /* glsl */ `
float ignDither(vec2 coord, float phase) {
  vec2 p = coord + vec2(phase * 5.588238, phase * 3.172641);
  return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715))));
}
float ignTriDither(vec2 coord) {
  float a = fract(52.9829189 * fract(dot(coord, vec2(0.06711056, 0.00583715))));
  float b = fract(52.9829189 * fract(dot(coord + vec2(5.588238, 3.172641), vec2(0.06711056, 0.00583715))));
  return a + b - 1.0;
}
`;

// Shared C1 Hermite periodic noise lookup GLSL matching createNoiseLutTexture(256).
// Eliminates bilinear grid creases across ink-bleed and studio backdrop shaders in 1 texture fetch.
export const NOISE_LUT_GLSL = /* glsl */ `
vec4 noiseLut4(sampler2D lut, vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return texture2D(lut, (i + u + 0.5) * (1.0 / 256.0));
}
float noiseLut1(sampler2D lut, vec2 p) {
  return noiseLut4(lut, p).r;
}
`;

// Merge an array of { geometry, matrix } entries (or raw BufferGeometries) into
// one single indexed BufferGeometry sharing position, normal and uv attributes.
// Handles both indexed and non-indexed input geometries seamlessly.
export function mergeStaticGeometries(entries) {
  const prepared = [];
  let totalVerts = 0;
  let totalIndices = 0;

  for (const entry of entries) {
    const rawGeo = entry.isBufferGeometry ? entry : entry.geometry;
    if (!rawGeo || !rawGeo.attributes?.position) continue;
    const geo = rawGeo.clone();
    if (entry.matrix) {
      geo.applyMatrix4(entry.matrix);
    }
    if (!geo.attributes.normal) {
      geo.computeVertexNormals();
    }
    const pos = geo.attributes.position;
    const count = pos.count;
    const idxAttr = geo.index;
    const idxCount = idxAttr ? idxAttr.count : count;
    prepared.push({ geo, count, idxAttr, idxCount });
    totalVerts += count;
    totalIndices += idxCount;
  }

  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const uvs = new Float32Array(totalVerts * 2);
  const indices = totalVerts > 65535 ? new Uint32Array(totalIndices) : new Uint16Array(totalIndices);

  let vertOffset = 0;
  let idxOffset = 0;
  for (const { geo, count, idxAttr, idxCount } of prepared) {
    const pos = geo.attributes.position;
    const norm = geo.attributes.normal;
    const uv = geo.attributes.uv;

    positions.set(pos.array, vertOffset * 3);
    if (norm) {
      normals.set(norm.array, vertOffset * 3);
    }
    if (uv) {
      uvs.set(uv.array, vertOffset * 2);
    }
    if (idxAttr) {
      const src = idxAttr.array;
      for (let i = 0; i < idxCount; i += 1) {
        indices[idxOffset + i] = src[i] + vertOffset;
      }
    } else {
      for (let i = 0; i < count; i += 1) {
        indices[idxOffset + i] = vertOffset + i;
      }
    }
    vertOffset += count;
    idxOffset += idxCount;
    geo.dispose();
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  merged.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  merged.setIndex(new THREE.BufferAttribute(indices, 1));
  merged.computeBoundingSphere();
  return merged;
}
