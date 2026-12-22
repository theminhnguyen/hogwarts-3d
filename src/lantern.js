// Laterne (Grafik-Runde 2026-12-22): Eisengehäuse mit Dach und Spitze um ein
// leuchtendes Glas — vorher stand auf den Pfosten nur ein Würfel. `frame` und
// `glass` sind GeoBatches (beleuchtet bzw. selbstleuchtend).
import * as THREE from 'three';

export function addLantern(frame, glass, x, y, z, iron, warm, size = 1) {
  const s = size;
  glass.add(new THREE.CylinderGeometry(0.17 * s, 0.12 * s, 0.4 * s, 4), warm, x, y, z, Math.PI / 4);
  frame.add(new THREE.CylinderGeometry(0.16 * s, 0.09 * s, 0.09 * s, 4), iron, x, y - 0.245 * s, z, Math.PI / 4);
  for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const rod = new THREE.BoxGeometry(0.035 * s, 0.44 * s, 0.035 * s);
    rod.rotateZ(-dx * 0.12);
    rod.rotateX(dz * 0.12);
    frame.add(rod, iron, x + dx * 0.148 * s, y, z + dz * 0.148 * s);
  }
  frame.add(new THREE.ConeGeometry(0.29 * s, 0.22 * s, 4), iron, x, y + 0.31 * s, z, Math.PI / 4);
  frame.add(new THREE.SphereGeometry(0.05 * s, 6, 5), iron, x, y + 0.45 * s, z);
}
