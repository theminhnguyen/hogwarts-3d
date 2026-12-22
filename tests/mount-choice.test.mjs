// Welches Reittier holt Taste R (src/mount-choice.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chosenMount, chosenFlyingMount, nextMountChoice, ownedMounts } from '../src/mount-choice.js';
import { normalizeSave } from '../src/save.js';

const all = { hippo: 1, thestral: 1, einhorn: 1, wahl: '' };

test('ohne Wahl: Einhorn vor Thestral vor Hippogreif; ohne Tiere null', () => {
  assert.equal(chosenMount(all), 'einhorn');
  assert.equal(chosenMount({ ...all, einhorn: 0 }), 'thestral');
  assert.equal(chosenMount({ hippo: 1 }), 'hippo');
  assert.equal(chosenMount({}), null);
});

test('Wahl gilt nur für gezähmte Tiere, der Knopf wechselt reihum', () => {
  assert.equal(chosenMount({ ...all, wahl: 'hippo' }), 'hippo');
  assert.equal(chosenMount({ ...all, hippo: 0, wahl: 'hippo' }), 'einhorn');
  const m = { ...all };
  const seen = [];
  for (let i = 0; i < 3; i++) { m.wahl = nextMountChoice(m); seen.push(m.wahl); }
  assert.deepEqual(seen, ['thestral', 'hippo', 'einhorn']);
  assert.equal(ownedMounts(all).length, 3);
});

test('Flugtier: gewähltes, sonst Thestral vor Hippogreif, auch wenn Einhorn gewählt', () => {
  assert.equal(chosenFlyingMount(all), 'thestral');
  assert.equal(chosenFlyingMount({ ...all, wahl: 'hippo' }), 'hippo');
  assert.equal(chosenFlyingMount({ einhorn: 1 }), null);
});

test('normalizeSave: mounts.wahl lässt nur bekannte Tiere zu', () => {
  assert.equal(normalizeSave({ mounts: { wahl: 'hippo' } }).mounts.wahl, 'hippo');
  assert.equal(normalizeSave({ mounts: { wahl: 'besen' } }).mounts.wahl, '');
  assert.equal(normalizeSave({}).mounts.wahl, '');
});
