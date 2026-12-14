import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from '../vendor/three.module.js';
import { createCurvedCrtGeometry } from '../scene/macintosh.mjs';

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
