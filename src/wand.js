// Zauberstab in Ego-Perspektive: prozedurales Modell als Kind der Kamera,
// Animations-Zustandsmaschine (Idle/Gehen/Sprint/Cast/Spruchwechsel),
// Spitzen-Glow & -Licht, Spruchwahl. Alle Offsets sind additiv auf die
// Grundpose — nie die Basis überschreiben, immer Basis + Offset rechnen.

import * as THREE from 'three';
import { PoolPointLight } from './light-pool.js';
import { GeoBatch } from './geo.js';
import { t } from './i18n.js';

export const SPELLS = {
  stupor:   { name: 'Stupor',   emoji: '⚡', color: 0xff4a4a, cooldown: 0.45 },
  incendio: { name: 'Incendio', emoji: '🔥', color: 0xff9a2e, cooldown: 0.9 },
  leviosa:  { name: 'Leviosa',  emoji: '🪄', color: 0xb08cff, cooldown: 0.2 },
  lumos:    { name: 'Lumos',    emoji: '💡', color: 0x9fc4ff, cooldown: 0.3 },
  patronum: { name: 'Expecto Patronum', emoji: '🦌', color: 0xcfe8ff, cooldown: 8 },
  // E5 (PLAN-EPISCHE-WELT.md): neue Mechanik, freigeschaltet am Eisaltar in
  // den Frostzinnen (spells.unlockEisblitz(), Muster wie unlockPatronum()).
  // Eigene Taste 'I' statt einer weiteren Ziffer — alle Digits 1-9 sind
  // bereits an stupor..mal vergeben (siehe main.js DIGIT_SPELLS).
  eisblitz: { get name() { return t('wand.spell.eisblitz'); }, emoji: '❄️', color: 0x9fe0ff, cooldown: 1.1, key: 'I' },
  // Verbotene Sprüche (S8): eigene dunkelgrüne/violette Chips, feste Taste
  // 6/7/8 (siehe Plan Abschnitt 3) — der `key` überschreibt die sonst aus
  // der SPELL_ORDER-Position abgeleitete Chip-Nummer (hud.js buildSpellbar),
  // damit die Anzeige unabhängig davon stimmt, ob Patronum schon frei ist.
  avada:    { name: 'Avada Kedavra', emoji: '💀', color: 0x2ecc55, cooldown: 8, key: 6 },
  crucio:   { name: 'Crucio',        emoji: '⛓️', color: 0x9a1030, cooldown: 6, key: 7 },
  imperio:  { name: 'Imperio',       emoji: '🌀', color: 0x8a3fd1, cooldown: 12, key: 8 },
  mal:      { get name() { return t('wand.spell.mal'); },   emoji: '☠️', color: 0x1a5a2a, cooldown: 60, key: 9 },
  // S10 Heiligtümer des Todes: wie Patronum/die verbotenen Sprüche erst per
  // SPELL_ORDER.push() sichtbar, sobald besessen (spells.unlockHallowsSpell()).
  // Elderstab/Stein haben keinen eigenen Cast-Effekt (reine Dauer-Boni) —
  // ihr "key" ist deshalb bewusst KEINE echte Taste (nur Mausrad/Klick),
  // ein Mittelpunkt statt einer Ziffer verhindert die falsche Erwartung.
  umhang:   { get name() { return t('wand.spell.umhang'); }, emoji: '🧥', color: 0x4a4030, cooldown: 0, key: 'U' },
  stab:     { get name() { return t('wand.spell.stab'); },   emoji: '👑', color: 0xd4c060, cooldown: 2, key: '·' },
  stein:    { get name() { return t('wand.spell.stein'); },  emoji: '💎', color: 0x5ab0e0, cooldown: 2, key: '·' },
};
// 'patronum' ist bewusst NICHT von Anfang an dabei — der Chip existiert erst
// nach dem Hauspokal (spells.unlockPatronum() erweitert dieses Array live,
// buildSpellbar wird danach neu aufgerufen). Dieselbe Lazy-Erweiterung nutzt
// dark.js für avada/crucio/imperio, sobald das Aschene Grimoire gefunden ist
// (dark.js Z. unlockDarkSpells() — bleibt sichtbar, auch nach Läuterung, nur
// nicht mehr wirksam: „Grimoire-Wissen bleibt").
export const SPELL_ORDER = ['stupor', 'incendio', 'leviosa', 'lumos'];
// Unveränderliche Kopie des Startzustands — „Fortschritt zurücksetzen"
// (main.js performReset -> spells.lockAllUnlockedSpells()) baut SPELL_ORDER
// hierauf zurück. Ohne diese Referenz bliebe ein zurückgesetzter Spielstand
// mit allen bereits gelernten Sprüchen (Patronum/Eisblitz/dunkle Sprüche/
// Heiligtümer) im Spruchrad stehen, bis die Seite neu geladen wird.
export const SPELL_ORDER_BASE = Object.freeze([...SPELL_ORDER]);

const BASE_POS = new THREE.Vector3(0.23, -0.095, -0.56);
const BASE_ROT = new THREE.Euler(-0.75, 0.2, 0.28);

const CAST_OUT = 0.18;   // Flick nach vorn
const CAST_BACK = 0.22;  // zurück in Ruhepose
const SWITCH_DUR = 0.15;

function lerp(a, b, t) { return a + (b - a) * t; }
function easeOutCubic(t) { return 1 - Math.pow(1 - t, 3); }
function easeInCubic(t) { return t * t * t; }

// Rechte Hand um den Griff (bei y≈-0.19) plus Robenärmel, der unten rechts
// aus dem Bild läuft. Koordinaten im Stab-System: +x rechts, +z zum Auge.
const SKIN = 0xd9a47e, SKIN_DARK = 0xc08a66, ROBE = 0x1c1a26, CUFF = 0x6e1f2a;
const UP = new THREE.Vector3(0, 1, 0);

// Kapsel/Kegelstumpf von a nach b
function limb(batch, a, b, r1, r2, color, capsule = true) {
  const from = new THREE.Vector3(...a), dir = new THREE.Vector3(...b).sub(from);
  const len = dir.length();
  const geo = capsule
    ? new THREE.CapsuleGeometry(r1, len, 3, 8)
    : new THREE.CylinderGeometry(r2, r1, len, 9, 1);
  geo.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, dir.normalize()));
  geo.translate(from.x + dir.x * len / 2, from.y + dir.y * len / 2, from.z + dir.z * len / 2);
  batch.addRaw(geo, color);
}

function addHand(batch) {
  // vier gekrümmte Finger: außen rechts entspringend, vorn um den Griff
  for (let i = 0; i < 4; i++) {
    const y = -0.158 - i * 0.022;
    const r = 0.0105 - i * 0.0006;
    limb(batch, [0.034, y, -0.004], [0.012, y, 0.027], r, r, SKIN);
    limb(batch, [0.012, y, 0.027], [-0.021, y - 0.002, 0.013], r * 0.92, r, SKIN);
    limb(batch, [-0.021, y - 0.002, 0.013], [-0.022, y - 0.004, -0.010], r * 0.85, r, SKIN_DARK);
  }
  // Handballen und Daumen
  limb(batch, [0.036, -0.165, -0.008], [0.040, -0.225, -0.002], 0.021, 0.021, SKIN_DARK);
  limb(batch, [0.038, -0.205, 0.004], [0.014, -0.158, -0.022], 0.012, 0.012, SKIN);
  limb(batch, [0.014, -0.158, -0.022], [-0.010, -0.135, -0.014], 0.010, 0.010, SKIN);
  // Handgelenk, Manschette, Ärmel
  limb(batch, [0.040, -0.220, 0.000], [0.075, -0.285, 0.030], 0.024, 0.024, SKIN);
  limb(batch, [0.066, -0.268, 0.022], [0.086, -0.305, 0.042], 0.038, 0.040, CUFF, false);
  limb(batch, [0.083, -0.299, 0.039], [0.22, -0.52, 0.17], 0.038, 0.07, ROBE, false);
}

export class WandSystem {
  constructor(camera, glowTex) {
    this.camera = camera;
    this.activeSpell = 'stupor';
    this.t = 0;
    this.castT = -1;     // -1 = keine Cast-Animation aktiv
    this.switchT = -1;   // -1 = kein Spruchwechsel-Dreher aktiv
    this.sprintBlend = 0;
    this.holdBlend = 0;

    this.root = new THREE.Group();
    this.root.position.copy(BASE_POS);
    this.root.rotation.copy(BASE_ROT);
    camera.add(this.root);

    // ---------- Modell (~200 Dreiecke) ----------
    const batch = new GeoBatch();
    // Griff + Zierringe
    batch.add(new THREE.CylinderGeometry(0.019, 0.021, 0.12, 7), 0x2e1d12, 0, -0.19, 0);
    const ring1 = new THREE.TorusGeometry(0.0205, 0.004, 5, 8);
    ring1.rotateX(Math.PI / 2); ring1.translate(0, -0.145, 0);
    batch.addRaw(ring1, 0x2e1d12);
    const ring2 = new THREE.TorusGeometry(0.0205, 0.004, 5, 8);
    ring2.rotateX(Math.PI / 2); ring2.translate(0, -0.235, 0);
    batch.addRaw(ring2, 0x2e1d12);
    // Schaft: EIN durchgehend verjüngtes Holz mit zwei Astknoten (vorher zwei
    // seitlich versetzte Stücke — sah aus wie ein zerbrochener Stock).
    const shaft = new THREE.CylinderGeometry(0.006, 0.016, 0.44, 8, 1);
    shaft.translate(0, 0.085, 0);
    batch.addRaw(shaft, 0x4a3020);
    for (const [y, r] of [[-0.11, 0.0185], [0.06, 0.0125]]) {
      const knot = new THREE.SphereGeometry(r, 7, 5);
      knot.scale(1, 0.7, 1);
      knot.translate(0, y, 0);
      batch.addRaw(knot, 0x3a2416);
    }
    addHand(batch);

    const mat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
    this.mesh = batch.build(mat, { castShadow: false, receiveShadow: false });
    this.mesh.frustumCulled = false;
    this.root.add(this.mesh);

    // ---------- Spitze ----------
    this.tip = new THREE.Object3D();
    this.tip.position.set(0.007, 0.31, 0);
    this.root.add(this.tip);
    const tipBall = new THREE.Mesh(
      new THREE.SphereGeometry(0.007, 6, 5),
      new THREE.MeshBasicMaterial({ color: 0xe8dfc8 })
    );
    this.tip.add(tipBall);

    // Spitzen-Glow (Farbe des aktiven Zaubers, pulsiert, ×2.2 beim Cast)
    this.glow = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glowTex, color: SPELLS.stupor.color, transparent: true,
      opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false,
    }));
    this.glow.scale.setScalar(0.06);
    this.tip.add(this.glow);

    // Spitzen-Licht: 0 im Idle, blitzt beim Cast auf, klingt in 0.25s ab.
    // Lumos-Dauerglühen wird in Phase 4 hier angeschlossen (Migration).
    this.tipLight = new PoolPointLight(SPELLS.stupor.color, 0, 6, 2.0);
    this.tip.add(this.tipLight);
  }

  // Weltposition der Stabspitze (für Bolzen-Abschuss)
  get tipWorldPos() {
    const v = new THREE.Vector3();
    this.tip.getWorldPosition(v);
    return v;
  }

  selectSpell(id) {
    if (id === this.activeSpell || !SPELLS[id]) return;
    this.activeSpell = id;
    this.switchT = 0;
  }

  cycleSpell(dir) {
    const i = SPELL_ORDER.indexOf(this.activeSpell);
    const next = SPELL_ORDER[(i + dir + SPELL_ORDER.length) % SPELL_ORDER.length];
    this.selectSpell(next);
  }

  playCast() {
    this.castT = 0;
  }

  // player: liefert bobPhase/grounded; move: { hSpeed, sprinting } von player.update()
  update(dt, player, move, lumosOn = false, holding = false) {
    this.t += dt;
    const hSpeed = move ? move.hSpeed : 0;
    const sprinting = move ? move.sprinting : false;
    const grounded = player ? player.grounded : true;
    const bobPhase = player ? player.bobPhase : 0;

    // Idle-Atmen (immer aktiv) + Gehen (additiv, nutzt player.bobPhase)
    let offX = 0;
    let offY = Math.sin(this.t * 1.6) * 0.004;
    let offRotZ = Math.sin(this.t * 1.1) * 0.01;
    let offRotX = 0;
    if (grounded && hSpeed > 0.5) {
      offY += Math.sin(bobPhase * 2) * 0.012;
      offX += Math.cos(bobPhase) * 0.008;
    }

    // Sprint: Stab neigt sich nach vorn-unten (sanft eingeblendet)
    const sprintTarget = sprinting && hSpeed > 7 ? 1 : 0;
    this.sprintBlend += (sprintTarget - this.sprintBlend) * Math.min(1, dt * 4);
    offRotX += -0.35 * this.sprintBlend;
    offY += -0.05 * this.sprintBlend;

    // Leviosa-Halten: Stab zeigt leicht nach oben, Spitze kreist minimal
    this.holdBlend += ((holding ? 1 : 0) - this.holdBlend) * Math.min(1, dt * 5);
    offRotX += 0.2 * this.holdBlend;
    if (this.holdBlend > 0.01) {
      const cr = 0.005 * this.holdBlend;
      this.glow.position.x = Math.cos(this.t * 2) * cr;
      this.glow.position.z = Math.sin(this.t * 2) * cr;
    } else {
      this.glow.position.x = 0;
      this.glow.position.z = 0;
    }

    // Cast-Flick: 180ms hin (easeOut), 220ms zurück (easeIn)
    let castFlash = 0;
    let castScale = 1;
    // Expecto Patronum bekommt einen deutlich größeren/helleren Cast-Blitz
    // als die übrigen Sprüche — er ist die mächtigste Geste im Spiel.
    const castScaleMax = this.activeSpell === 'patronum' ? 3.5 : 2.2;
    if (this.castT >= 0) {
      this.castT += dt;
      const elapsed = this.castT; // vor einem möglichen Reset auf -1 sichern
      if (elapsed < CAST_OUT) {
        offRotX += lerp(-0.5, 0.15, easeOutCubic(elapsed / CAST_OUT));
        castScale = lerp(1, castScaleMax, easeOutCubic(elapsed / CAST_OUT));
      } else if (elapsed < CAST_OUT + CAST_BACK) {
        offRotX += lerp(0.15, 0, easeInCubic((elapsed - CAST_OUT) / CAST_BACK));
      } else {
        this.castT = -1;
      }
      castFlash = Math.max(0, 1 - elapsed / 0.4);
    }

    // Spruchwechsel: kleiner Dreher um Z
    if (this.switchT >= 0) {
      this.switchT += dt;
      if (this.switchT < SWITCH_DUR) {
        offRotZ += Math.sin((this.switchT / SWITCH_DUR) * Math.PI) * 0.4;
      } else {
        this.switchT = -1;
      }
    }

    this.root.position.set(BASE_POS.x + offX, BASE_POS.y + offY, BASE_POS.z);
    this.root.rotation.set(BASE_ROT.x + offRotX, BASE_ROT.y, BASE_ROT.z + offRotZ);

    // Glow: Grundfarbe des aktiven Spruchs, leichtes Pulsieren, Cast-Aufblitzen
    const spell = SPELLS[this.activeSpell];
    const pulse = 0.9 + Math.sin(this.t * 3) * 0.1;
    this.glow.scale.setScalar(0.06 * pulse * castScale);
    this.glow.material.color.setHex(spell.color);
    this.glow.material.opacity = 0.55 + castFlash * 0.4;

    // Spitzen-Licht: Cast-Blitz klingt in 0.25s ab; Lumos leuchtet währenddessen
    // dauerhaft (ersetzt das alte separate Lumos-Licht am Spieler aus Phase 1-3).
    // Ein frischer Cast-Blitz ist kurz heller als das Lumos-Grundglühen und
    // überstrahlt dessen Farbe für seine Dauer.
    const castLiMax = this.activeSpell === 'patronum' ? 12 : 8;
    const castLi = this.castT >= 0 ? castLiMax * Math.max(0, 1 - this.castT / 0.25) : 0;
    const lumosLi = lumosOn ? 14 : 0;
    this.tipLight.intensity = Math.max(castLi, lumosLi);
    this.tipLight.color.setHex(castLi >= lumosLi ? spell.color : SPELLS.lumos.color);
    this.tipLight.distance = lumosOn ? 20 : 6;
  }
}
