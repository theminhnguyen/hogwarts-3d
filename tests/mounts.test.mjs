// Verhaltenstests für die Reittiere (unicorn.js, mount.js). Regression zum
// Fehler vom 2026-12-22: das gezähmte Einhorn hing an der Silberhain-Region
// und war überall sonst unsichtbar bzw. nicht rufbar.
import { THREE, fakeGame } from './helpers/game-env.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const { buildUnicorn } = await import('../src/unicorn.js');
const { buildMount } = await import('../src/mount.js');

const FERN = { x: 0, z: 150 }; // weit weg vom Silberhain (-90, 410)

function unicornSetup() {
  const g = fakeGame();
  const mounts = { einhorn: 1, sattel: 0 };
  const unicorn = buildUnicorn(g.scene, { ...g, mounts, siegel: {}, dunkel: {}, onChange() {} });
  g.player.pos.set(FERN.x, 0, FERN.z);
  const run = (seconds) => { for (let i = 0; i < seconds * 30; i++) unicorn.update(1 / 30, g.player); };
  // das gerufene Tier: sichtbare Gruppe in der Szene, die nicht das wilde ist
  const pet = () => g.scene.children.filter((c) => c.visible && c.isGroup);
  const distance = (o) => Math.hypot(o.position.x - g.player.pos.x, o.position.z - g.player.pos.z);
  return { ...g, unicorn, run, pet, distance };
}

test('Einhorn: fern vom Silberhain rufen, aufsitzen, absitzen, wieder rufen', () => {
  const t = unicornSetup();
  t.run(0.1);
  t.unicorn.whistle();
  t.run(6);
  assert.equal(t.pet().length, 1, 'gerufenes Einhorn ist sichtbar');
  assert.ok(t.distance(t.pet()[0]) < 3, 'und bei der Spielfigur angekommen');
  t.unicorn.whistle();
  assert.equal(t.unicorn.riding, true);
  t.player.pos.set(300, 0, -100);
  t.run(1);
  t.unicorn.whistle();
  assert.equal(t.unicorn.riding, false);
  assert.equal(t.pet().length, 1, 'nach dem Absitzen sichtbar');
  assert.ok(t.distance(t.pet()[0]) < 0.5);
});

test('Einhorn: weit zurückgelassen erscheint es beim Rufen in der Nähe', () => {
  const t = unicornSetup();
  t.run(0.1);
  t.unicorn.whistle();
  t.run(6);
  const pet = t.pet()[0];
  t.player.pos.set(400, 0, -200);
  t.unicorn.whistle();
  assert.ok(t.distance(pet) <= 25, `Abstand ${t.distance(pet)}`);
});

test('Einhorn: im Gebäude nicht rufbar', () => {
  const t = unicornSetup();
  t.player.pos.set(-32, 0, 8); // Großer Saal
  t.run(0.1);
  t.unicorn.whistle();
  assert.equal(t.pet().length, 0);
  assert.equal(t.toasts.length, 1);
});

test('main.js hängt das Einhorn nicht wieder an eine Streaming-Region und aktualisiert es', async () => {
  const src = await readFile(new URL('../src/main.js', import.meta.url), 'utf8');
  assert.doesNotMatch(src, /key:\s*'einhorn'/);
  assert.match(src, /unicorn\.update\(dt, player\)/);
});

test('mount.js: R auf dem Besen lässt kein Flugtier erscheinen', () => {
  const g = fakeGame();
  const mounts = { hippo: 0, thestral: 0, einhorn: 0, sattel: 0, wahl: '' };
  const mount = buildMount(g.scene, g.camera, null, g.hud, g.audio, g.fx, {}, g.interact, g.player,
    { hippos: [], mounts, feroState: {}, save: { mounts, seenDeath: 0 } });
  const visibleBefore = g.scene.children.filter((c) => c.visible).length;
  g.player.flying = true;
  mount.whistle();
  assert.equal(g.player.flying, true);
  assert.equal(g.scene.children.filter((c) => c.visible).length, visibleBefore);
});
