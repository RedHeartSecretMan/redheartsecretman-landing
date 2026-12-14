import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import * as THREE from '../vendor/three.module.js';
import { attachCrtDisplay } from '../crt-display.mjs';
import { createCurvedCrtGeometry } from '../scene/macintosh.mjs';

function loadSourceMesh() {
  const base = new URL('../assets/television_02/', import.meta.url);
  const gltf = JSON.parse(readFileSync(new URL('television_02_1k.gltf', base)));
  const buffer = readFileSync(new URL(gltf.buffers[0].uri, base));
  const arrayBuffer = buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength);
  const attribute = (id) => {
    const accessor = gltf.accessors[id];
    const view = gltf.bufferViews[accessor.bufferView];
    const itemSize = { VEC3: 3, VEC2: 2, SCALAR: 1 }[accessor.type];
    const Type = accessor.componentType === 5126 ? Float32Array : Uint16Array;
    return new THREE.BufferAttribute(new Type(arrayBuffer, (view.byteOffset || 0) + (accessor.byteOffset || 0), accessor.count * itemSize), itemSize);
  };
  const source = gltf.meshes[0].primitives[0];
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', attribute(source.attributes.POSITION));
  geometry.setAttribute('normal', attribute(source.attributes.NORMAL));
  geometry.setAttribute('uv', attribute(source.attributes.TEXCOORD_0));
  geometry.setIndex(attribute(source.indices));
  const mesh = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial());
  mesh.name = gltf.nodes[0].name;
  const root = new THREE.Group(); root.add(mesh);
  return { root, mesh };
}

test('Macintosh curved CRT glass has smooth spherical dome bulge and upright 0..1 UVs', () => {
  const width = 0.76;
  const height = 0.57;
  const geometry = createCurvedCrtGeometry(width, height, 0.036, 28, 22);
  geometry.computeBoundingBox();
  const { position, normal, uv } = geometry.attributes;
  assert.ok(geometry.index.count / 3 === 28 * 22 * 2, 'subdivided curved glass triangle count');
  assert.ok(geometry.boundingBox.max.z - geometry.boundingBox.min.z > 0.02, 'real curved CRT dome depth');

  const mesh = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial());
  const ray = (x, y) => new THREE.Raycaster(new THREE.Vector3(x, y, 1), new THREE.Vector3(0, 0, -1)).intersectObject(mesh)[0];
  const centerHit = ray(0, 0);
  const cornerHit = ray(0.32, 0.24);
  assert.ok(centerHit && cornerHit, 'ray intersects both center and corner');
  assert.ok(centerHit.point.z > cornerHit.point.z, 'CRT dome bulges smoothly toward viewer');

  for (let i = 0; i < position.count; i += 1) {
    const expectedU = (position.getX(i) / width) + 0.5;
    const expectedV = (position.getY(i) / height) + 0.5;
    assert.ok(Math.abs(uv.getX(i) - expectedU) < 1e-5, 'left stays left');
    assert.ok(Math.abs(uv.getY(i) - expectedV) < 1e-5, 'top stays top');
    assert.ok(normal.getZ(i) > 0.85, 'normals face smoothly forward');
  }
});

test('legacy Television 02 glass partition contract remains intact', () => {
  const { root, mesh } = loadSourceMesh();
  const result = attachCrtDisplay(root, new THREE.CanvasTexture({}));
  assert.equal(result.triangleCount, 512);
  assert.equal(result.material.depthTest, true);
  assert.equal(result.material.depthWrite, true);
});
