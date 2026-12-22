// Grasteppich, Blumen und Kiesel rund um den Spieler (Grafik-Runde
// 2026-12-22). Die Welt ist zu groß, um überall dicht zu bewachsen — deshalb
// wandert ein Feld aus Zellen mit: betritt der Spieler eine neue Zelle,
// werden nur die frei gewordenen Plätze neu belegt. Die Belegung hängt nur an
// der Zelle (fester Zufall), dieselbe Wiese sieht also immer gleich aus.
import * as THREE from 'three';
import {
  terrainHeight, terrainColor, distToPaths, distToPolyline, TRASSE,
  MOOR, DORF, FAHLHOLZ, KATE, ASCHENKLAMM, FROSTZINNEN, SCHATTENFESTE, QUIDDITCH,
} from './terrain.js';
import { fbm, mulberry32 } from './noise.js';
import { platformGround, pointBlocked } from './geo.js';
import { isIndoors } from './indoor.js';

export const CELL = 8;
const SPAN = 11;               // 11×11 Zellen ≈ 44 m Radius
const FADE_END = 42;
const GRASS_PER_CELL = 170;
const FLOWERS_PER_CELL = 24;
const PEBBLES_PER_CELL = 3;
// Gepflasterter Innenhof (castle.js "Innenhof": Kreis r19 um 0/12)
const PAVED = [{ x: 0, z: 12, r: 19.4 }];
const NO_COVER = [MOOR, DORF, FAHLHOLZ, KATE, ASCHENKLAMM, FROSTZINNEN, SCHATTENFESTE];

// Darf an dieser Stelle etwas wachsen? (h = Geländehöhe dort)
export function coverAllowed(x, z, h) {
  if (h < 1.3 || h > 34) return false;              // Wasser/Ufer bzw. Fels
  if (distToPaths(x, z) < 3.2) return false;
  if (distToPolyline(x, z, TRASSE) < 5) return false;
  for (const a of NO_COVER) if (Math.hypot(x - a.x, z - a.z) < a.r + 4) return false;
  if (Math.hypot(x - QUIDDITCH.x, z - QUIDDITCH.z) < 20) return false;
  for (const a of PAVED) if (Math.hypot(x - a.x, z - a.z) < a.r) return false;
  if (isIndoors(x, z)) return false;
  if (platformGround(x, z, h + 1) > h - 0.1) return false; // Boden/Brücke darüber
  if (pointBlocked(x, h + 0.3, z)) return false;    // Mauer, Stamm, Fels
  return true;
}

function paint(geo, colorAt) {
  const pos = geo.attributes.position;
  const col = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) col.set(colorAt(pos.getY(i)), i * 3);
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return geo;
}

// Büschel aus 6 schmalen, leicht geneigten Halmen; unten dunkel, oben hell.
// Normalen zeigen nach oben → gleiche Beleuchtung wie der Boden darunter.
function tuftGeo() {
  const rng = mulberry32(91);
  const pos = [];
  for (let k = 0; k < 6; k++) {
    const a = rng() * Math.PI * 2, r = 0.04 + rng() * 0.14;
    const bx = Math.cos(a) * r, bz = Math.sin(a) * r;
    const h = 0.16 + rng() * 0.22, w = 0.03;
    const lean = 0.05 + rng() * 0.1;
    const sx = -Math.sin(a) * w, sz = Math.cos(a) * w;
    pos.push(bx - sx, 0, bz - sz, bx + sx, 0, bz + sz, bx + Math.cos(a) * lean, h, bz + Math.sin(a) * lean);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  const nrm = new Float32Array(pos.length);
  for (let i = 1; i < nrm.length; i += 3) nrm[i] = 1;
  geo.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
  return paint(geo, (y) => { const v = 0.62 + y * 2.3; return [v, v, v * 0.9]; });
}

function flowerGeo() {
  const head = new THREE.OctahedronGeometry(0.065, 0).toNonIndexed();
  head.scale(1, 0.6, 1);
  head.translate(0, 0.3, 0);
  const stem = new THREE.BoxGeometry(0.012, 0.3, 0.012).toNonIndexed();
  stem.translate(0, 0.15, 0);
  const geo = new THREE.BufferGeometry();
  for (const name of ['position', 'normal']) {
    const a = head.attributes[name].array, b = stem.attributes[name].array;
    const merged = new Float32Array(a.length + b.length);
    merged.set(a); merged.set(b, a.length);
    geo.setAttribute(name, new THREE.BufferAttribute(merged, 3));
  }
  return paint(geo, (y) => (y > 0.25 ? [1, 1, 1] : [0.12, 0.22, 0.08]));
}

// Wind wie beim übrigen Bewuchs (updateSway setzt uTime/uWind) plus weiches
// Verschwinden am Rand des Felds, damit nichts aufploppt.
function coverMaterial(key, amp, side) {
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, side });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = { value: 0 };
    shader.uniforms.uWind = { value: 0.2 };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uTime;\nuniform float uWind;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
  vec3 root = instanceMatrix[3].xyz;
  float fade = 1.0 - smoothstep(${(FADE_END * 0.7).toFixed(1)}, ${FADE_END.toFixed(1)}, distance(root.xz, cameraPosition.xz));
  float bend = sin(uTime * 1.9 + root.x * 0.7 + root.z * 0.9) * uWind * ${amp.toFixed(3)} * transformed.y * 3.0;
  transformed.x += bend;
  transformed.z += bend * 0.6;
  transformed *= fade;`);
    // Halme sind zweiseitig: Rückseiten sonst schwarz (Normale gespiegelt)
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <normal_fragment_begin>',
      '#include <normal_fragment_begin>\n  normal = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);',
    );
    mat.userData.shader = shader;
  };
  mat.customProgramCacheKey = () => `ground-cover-${key}`;
  return mat;
}

function makeLayer(scene, geo, mat, perCell) {
  const mesh = new THREE.InstancedMesh(geo, mat, SPAN * SPAN * perCell);
  mesh.frustumCulled = false;
  mesh.receiveShadow = true;
  mesh.matrixAutoUpdate = false;
  mesh.setColorAt(0, new THREE.Color()); // legt instanceColor an
  mesh.instanceMatrix.array.fill(0);     // unbelegt = unsichtbar (Skala 0)
  scene.add(mesh);
  return { mesh, perCell };
}

const FLOWER_COLORS = [0xf4f1e6, 0xffd84a, 0xb48ae0, 0xe8645a, 0x8fb8f0];
const mod = (n, m) => ((n % m) + m) % m;

export function createGroundCover(scene) {
  const grass = makeLayer(scene, tuftGeo(), coverMaterial('grass', 0.12, THREE.DoubleSide), GRASS_PER_CELL);
  const flowers = makeLayer(scene, flowerGeo(), coverMaterial('flower', 0.09, THREE.FrontSide), FLOWERS_PER_CELL);
  const pebbleGeo = paint(new THREE.IcosahedronGeometry(0.09, 0), () => [1, 1, 1]);
  const pebbles = makeLayer(scene, pebbleGeo, coverMaterial('pebble', 0, THREE.FrontSide), PEBBLES_PER_CELL);
  const layers = [grass, flowers, pebbles];
  const slots = new Array(SPAN * SPAN).fill(null);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  const pos = new THREE.Vector3(), scl = new THREE.Vector3(), col = new THREE.Color();
  let lastKey = '';
  let enabled = true;

  function put(layer, index, x, y, z, angle, s, color) {
    q.setFromAxisAngle(up, angle);
    m.compose(pos.set(x, y, z), q, scl.set(s, s, s));
    layer.mesh.setMatrixAt(index, m);
    layer.mesh.setColorAt(index, color);
  }

  function fill(slot, i, j) {
    const rng = mulberry32(((i * 73856093) ^ (j * 19349663)) >>> 0);
    for (const layer of layers) {
      const base = slot * layer.perCell;
      layer.mesh.instanceMatrix.array.fill(0, base * 16, (base + layer.perCell) * 16);
    }
    const spot = () => {
      const x = (i + rng()) * CELL, z = (j + rng()) * CELL;
      const y = terrainHeight(x, z);
      return { x, y, z, ok: coverAllowed(x, z, y) };
    };
    for (let k = 0; k < GRASS_PER_CELL; k++) {
      const p = spot();
      const angle = rng() * 6.28, size = 0.7 + rng() * 0.8;
      if (!p.ok) continue;
      const v = terrainColor(col, p.x, p.y, p.z);
      col.multiplyScalar(v * (0.9 + rng() * 0.25));
      put(grass, slot * GRASS_PER_CELL + k, p.x, p.y - 0.02, p.z, angle, size, col);
    }
    // Blumen nur in Flecken, je Fleck überwiegend eine Farbe
    for (let k = 0; k < FLOWERS_PER_CELL; k++) {
      const p = spot();
      const angle = rng() * 6.28, size = 0.7 + rng() * 0.6;
      if (!p.ok || fbm(p.x * 0.06 + 5, p.z * 0.06 + 9, 2) < 0.51) continue;
      const pick = Math.floor(fbm(p.x * 0.025 - 8, p.z * 0.025 + 2, 2) * 17) % FLOWER_COLORS.length;
      put(flowers, slot * FLOWERS_PER_CELL + k, p.x, p.y - 0.02, p.z, angle, size, col.setHex(FLOWER_COLORS[pick]));
    }
    for (let k = 0; k < PEBBLES_PER_CELL; k++) {
      const p = spot();
      const angle = rng() * 6.28, size = 0.4 + rng() * rng() * 1.6, shade = 0.3 + rng() * 0.2;
      if (!p.ok) continue;
      put(pebbles, slot * PEBBLES_PER_CELL + k, p.x, p.y, p.z, angle, size, col.setRGB(shade, shade * 0.97, shade * 0.9));
    }
  }

  return {
    materials: [grass.mesh.material, flowers.mesh.material],
    layers,
    setEnabled(on) {
      enabled = on;
      for (const l of layers) l.mesh.visible = on;
    },
    update(playerPos) {
      if (!enabled) return;
      const ci = Math.floor(playerPos.x / CELL), cj = Math.floor(playerPos.z / CELL);
      const key = `${ci},${cj}`;
      if (key === lastKey) return;
      lastKey = key;
      const half = (SPAN - 1) / 2;
      let changed = false;
      for (let i = ci - half; i <= ci + half; i++) {
        for (let j = cj - half; j <= cj + half; j++) {
          const slot = mod(i, SPAN) * SPAN + mod(j, SPAN);
          const cell = `${i},${j}`;
          if (slots[slot] === cell) continue;
          slots[slot] = cell;
          fill(slot, i, j);
          changed = true;
        }
      }
      if (!changed) return;
      for (const l of layers) {
        l.mesh.instanceMatrix.needsUpdate = true;
        l.mesh.instanceColor.needsUpdate = true;
      }
    },
  };
}
