// Spiegelung im Wasser (Grafik-Runde 2026-12-22): die Szene wird einmal
// zusätzlich aus einer an der Wasserfläche gespiegelten Kamera in ein
// halb aufgelöstes Bild gerechnet, das der Wasser-Shader abtastet. Rechnung
// wie three.js' Reflector-Beispiel, aber nur EIN Ziel für alle Gewässer und
// nur, wenn gerade eines in Sichtweite ist.
import * as THREE from 'three';

// So weit jenseits des Ufers wird noch gespiegelt (m).
const RANGE = 230;

export function createWaterReflection(renderer, scene) {
  const target = new THREE.WebGLRenderTarget(4, 4);
  const mirror = new THREE.PerspectiveCamera();
  const textureMatrix = new THREE.Matrix4();
  const normal = new THREE.Vector3(0, 1, 0);
  const planePoint = new THREE.Vector3();
  const camPos = new THREE.Vector3(), view = new THREE.Vector3(), look = new THREE.Vector3();
  const rotation = new THREE.Matrix4(), size = new THREE.Vector2();
  const plane = new THREE.Plane(), clip = new THREE.Vector4(), q = new THREE.Vector4();

  function aim(camera, waterY) {
    camPos.setFromMatrixPosition(camera.matrixWorld);
    planePoint.set(camPos.x, waterY, camPos.z);
    view.subVectors(planePoint, camPos).reflect(normal).negate().add(planePoint);
    rotation.extractRotation(camera.matrixWorld);
    look.set(0, 0, -1).applyMatrix4(rotation).add(camPos);
    look.subVectors(planePoint, look).reflect(normal).negate().add(planePoint);
    mirror.position.copy(view);
    mirror.up.set(0, 1, 0).applyMatrix4(rotation).reflect(normal);
    mirror.lookAt(look);
    mirror.far = camera.far;
    mirror.updateMatrixWorld();
    mirror.projectionMatrix.copy(camera.projectionMatrix);

    textureMatrix.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1)
      .multiply(mirror.projectionMatrix).multiply(mirror.matrixWorldInverse);

    // Schräge Nah-Ebene = Wasserfläche: nichts unterhalb taucht im Spiegelbild auf
    planePoint.y = waterY;
    plane.setFromNormalAndCoplanarPoint(normal, planePoint).applyMatrix4(mirror.matrixWorldInverse);
    clip.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant);
    const p = mirror.projectionMatrix.elements;
    q.x = (Math.sign(clip.x) + p[8]) / p[0];
    q.y = (Math.sign(clip.y) + p[9]) / p[5];
    q.z = -1;
    q.w = (1 + p[10]) / p[14];
    clip.multiplyScalar(2 / clip.dot(q));
    p[2] = clip.x; p[6] = clip.y; p[10] = clip.z + 1; p[14] = clip.w;
  }

  return {
    // waters: [{ mesh, uniforms, radius }]; hide: Objekte, die nicht
    // mitgespiegelt werden (Kamera-Anhänge wie der Stab, Grasteppich, Wasser).
    update(camera, waters, hide, enabled) {
      let best = null, bestD = Infinity;
      for (const w of waters) {
        w.uniforms.uReflectOn.value = 0;
        if (!enabled || !w.mesh.visible || !w.mesh.parent?.visible) continue;
        const d = Math.hypot(camera.position.x - w.mesh.position.x, camera.position.z - w.mesh.position.z) - w.radius;
        if (d < RANGE && camera.position.y > w.mesh.position.y + 0.2 && d < bestD) { best = w; bestD = d; }
      }
      if (!best) return false;

      renderer.getDrawingBufferSize(size);
      const width = Math.max(4, Math.floor(size.x / 2)), height = Math.max(4, Math.floor(size.y / 2));
      if (target.width !== width || target.height !== height) target.setSize(width, height);
      camera.updateMatrixWorld();
      aim(camera, best.mesh.position.y);

      const wasVisible = hide.map((o) => o.visible);
      for (const o of hide) o.visible = false;
      const prevTarget = renderer.getRenderTarget();
      const prevShadow = renderer.shadowMap.autoUpdate;
      renderer.shadowMap.autoUpdate = false; // Schattenkarte vom Hauptbild wiederverwenden
      renderer.setRenderTarget(target);
      renderer.clear();
      renderer.render(scene, mirror);
      renderer.setRenderTarget(prevTarget);
      renderer.shadowMap.autoUpdate = prevShadow;
      for (let i = 0; i < hide.length; i++) hide[i].visible = wasVisible[i];

      best.uniforms.tReflect.value = target.texture;
      best.uniforms.uReflectMatrix.value.copy(textureMatrix);
      best.uniforms.uReflectOn.value = 1;
      return true;
    },
  };
}
