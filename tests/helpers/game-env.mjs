// Testumgebung für Spielmodule, die three.js brauchen: im Browser löst die
// Import-Map in index.html den Namen 'three' auf — unter node --test
// übernimmt das dieser Hook (keine npm-Abhängigkeit, dieselbe lib/-Datei).
// i18n.js liest beim Laden localStorage, deshalb zusätzlich ein Minimal-Stub.
// Module danach DYNAMISCH importieren (statische Importe liefen zu früh).
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';

// Dieselbe Zuordnung wie die Import-Map in index.html — direkt von dort
// gelesen, damit beide nicht auseinanderlaufen.
const html = readFileSync(new URL('../../index.html', import.meta.url), 'utf8');
const { imports } = JSON.parse(html.match(/<script type="importmap">([\s\S]*?)<\/script>/)[1]);
const resolved = new Map(Object.entries(imports)
  .map(([name, path]) => [name, new URL(path, new URL('../../index.html', import.meta.url)).href]));

registerHooks({
  resolve(specifier, context, nextResolve) {
    const url = resolved.get(specifier);
    if (url) return { url, shortCircuit: true };
    return nextResolve(specifier, context);
  },
});

// Node bringt ein eigenes, ohne --localstorage-file unbrauchbares localStorage
// mit — deshalb überschreiben statt nur ergänzen.
Object.defineProperty(globalThis, 'localStorage', {
  configurable: true,
  value: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
});

export const THREE = await import('three');

// Attrappen für die Systeme, die ein Reittier-Modul erwartet.
export function fakeGame() {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera();
  const toasts = [];
  const hud = { showToast: (text) => { toasts.push(text); return true; }, setTameRing() {} };
  const audio = { chime() {} };
  const fx = { burst() {}, trail() {} };
  const interact = { register: (spec) => spec };
  const player = { pos: new THREE.Vector3(), riding: false, flying: false, keys: new Set(), yaw: 0 };
  return { scene, camera, hud, audio, fx, interact, player, toasts };
}
