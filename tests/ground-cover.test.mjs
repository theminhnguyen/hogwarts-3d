// Grasteppich (src/ground-cover.js): wo nichts wachsen darf und dass nur beim
// Zellenwechsel neu belegt wird.
import { THREE } from './helpers/game-env.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';

const { coverAllowed, createGroundCover, CELL } = await import('../src/ground-cover.js');
const { terrainHeight, PATHS } = await import('../src/terrain.js');
const at = (x, z) => coverAllowed(x, z, terrainHeight(x, z));

test('nichts wächst im Innenhof, im Großen Saal, auf Wegen und im See', () => {
  assert.equal(at(0, 20), false);      // gepflasterter Innenhof
  assert.equal(at(-32, 8), false);     // Großer Saal
  assert.equal(at(-170, 230), false);  // Seemitte
  const [a, b] = PATHS[0];
  const p = Array.isArray(a) ? { x: (a[0] + b[0]) / 2, z: (a[1] + b[1]) / 2 } : a;
  assert.equal(at(p.x, p.z), false);
});

test('auf freier Wiese wächst Gras, und neu belegt wird nur beim Zellenwechsel', () => {
  const scene = new THREE.Scene();
  const cover = createGroundCover(scene);
  const [grass] = cover.layers;
  const used = () => {
    const a = grass.mesh.instanceMatrix.array;
    let n = 0;
    for (let i = 0; i < a.length; i += 16) if (a[i + 15] === 1) n++;
    return n;
  };
  const pos = new THREE.Vector3(1, 0, 162);
  cover.update(pos);
  assert.ok(used() > 1000, `nur ${used()} Büschel`);
  const version = grass.mesh.instanceMatrix.version;
  cover.update(pos.clone().setX(pos.x + 0.5));
  assert.equal(grass.mesh.instanceMatrix.version, version);
  cover.update(pos.clone().setX(pos.x + CELL));
  assert.equal(grass.mesh.instanceMatrix.version, version + 1);
});
