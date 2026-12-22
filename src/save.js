// Save-Fundament (Sonnet-5-Polish 1.0, Meilenstein A): reine, testbare
// Save-Logik ohne Browser-Bindung. localStorage wird nur als "storage"-
// Adapter hereingereicht (Objekt mit getItem/setItem/removeItem) — dadurch
// lässt sich alles Kritische mit `node --test` prüfen (Fake-Storage statt
// echtem Browser).
//
// SAVE_KEY behält bewusst die alte "v1"-Zeichenkette (Phase 0) — ein
// Umbenennen würde alle bestehenden Spielstände verwaisen lassen. Die
// eigentliche Versionierung läuft über SAVE_VERSION im `v`-Feld des
// gespeicherten Objekts, nicht über den Schlüsselnamen.
import { MOUNT_KINDS } from './mount-choice.js';

export const SAVE_KEY = 'hogwarts3d-save-v1';
export const SAVE_VERSION = 14; // v5 (S1-S12) + v6 (Sonnet-5-Polish) + v7 (E4: Aschenklamm/Siegel) + v8 (E5: Frostzinnen/Eisblitz) + v9 (E6: Silberhain/Einhorn) + v10 (E7: Schwarzwasser/Tiefenperle) + v11 (E10: Vier-Siegel-Finale) + v12 (PLAN-DER-DUNKLE-LORD: Schattenfeste/Endboss) + v13 (Perf-Runde: Bildraten-Begrenzung) + v14 (Reittier-Wahl)
export const EXPORT_FORMAT = 'hogwarts3d-save';
export const MAX_IMPORT_BYTES = 250_000;

export const DEFAULT_SAVE = {
  collected: [],
  art: [],
  pz: {},
  moor: { lichter: [], laterne: 0 },
  quests: {},
  besen: 0,
  bestzeit: 0,
  ace: 0,
  muted: false,
  music: false,
  peaceful: false,
  grafik: 'schoen',
  // v13 (Perf-Runde 2026-10-09): 60 = auf 60 Bilder/s begrenzt, 0 = unbegrenzt.
  maxFps: 60,
  t: undefined,
  gold: 0,
  ruf: 0,
  seenDeath: 0,
  wild: { aktivCamp: -1, befreit: 0, geerntet: 0, duellSiege: 0 },
  // v14: wahl = gewünschtes Reittier für Taste R ('' = Vorrang, mount-choice.js)
  mounts: { hippo: 0, thestral: 0, einhorn: 0, sattel: 0, wahl: '' },
  dunkel: { buch: 0, pfad: 'hell', male: 0 },
  heim: {
    kate: 0,
    // schuppe (E4): Drachenschuppe — fällt nur beim Sieg über Aschenschwinge ab.
    // frostkristall (E5): fällt nur beim Sieg über den Frostriesen ab.
    // mondsilber (E6): fällt nur beim Lösen des Feenlicht-Rätsels in Silberhain ab.
    // tiefenperle (E7): fällt nur beim Lösen des Tauch-Rätsels in Schwarzwasser ab.
    zutaten: { glitzer: 0, seide: 0, stern: 0, essenz: 0, leuchtkraut: 0, schuppe: 0, frostkristall: 0, mondsilber: 0, tiefenperle: 0 },
    trank: { id: '', restT: 0 },
  },
  begleiter: { aktiv: '', frei: [] },
  hallows: { stab: 0, umhang: 0, stein: 0, steinCd: 0 },
  animagus: { gelernt: 0, form: 'rabe' },
  // Sonnet-5-Polish (v6):
  tutorial: { seen: [] },
  map: { discovered: [] },
  ui: { mapHelpSeen: false },
  // PLAN-EPISCHE-WELT.md (v7): Aschenklamm-Region (E4) + "Vier Siegel"-Meta-
  // Strang-Grundgerüst (E10) — weitere Siegel-Felder kommen erst mit den
  // jeweiligen Regionen dazu (E5-E7), additiv wie immer.
  aschenklamm: { eggStolen: 0, dragonDefeated: 0, chestCollected: 0 },
  // PLAN-EPISCHE-WELT.md (v8): Frostzinnen-Region (E5) — eisblitzLearned
  // trackt den neuen Spruch separat vom SPELL_ORDER-Array (das lebt nur im
  // Speicher, siehe spells.js unlockEisblitz()-Muster wie unlockPatronum()).
  frostzinnen: { eisblitzLearned: 0, giantDefeated: 0, chestCollected: 0 },
  // PLAN-EPISCHE-WELT.md (v9): Silberhain-Region (E6) — keine Kampf-, sondern
  // eine Zahm-/Rätsel-Region; puzzleSolved (Feenlicht-Pilzring) und
  // chestCollected sind unabhängige Fortschritts-Flags. Ob das Einhorn
  // gezähmt ist, lebt bewusst NICHT hier, sondern in mounts.einhorn (gleiches
  // Muster wie mounts.hippo/thestral — kein Duplikat-Flag) — siegel.hain wird
  // beim Zähmen direkt gesetzt. zentaurinQuestDone (stille Zentaurin) prüft
  // mounts.einhorn selbst, statt einen eigenen Zähm-Zustand zu duplizieren.
  silberhain: { puzzleSolved: 0, chestCollected: 0, zentaurinQuestDone: 0 },
  // PLAN-EPISCHE-WELT.md (v10): Schwarzwasser-Region (E7) — echte
  // Wassertiefe (anders als Silberhain), daher WIEDER eine Kampf-Region wie
  // Aschenklamm/Frostzinnen (Grindeloh-Wassergeister + der Schwarze Schlund
  // als unbesiegbare, nur ausweichbare Gefahr) mit Herz-Upgrade-Belohnung.
  // keeperQuestDone (Leuchtturmwärter) ist rein an puzzleSolved gekoppelt
  // (Muster wie Selas Quest in E6 — kein eigener Fortschritts-Zwischenstand
  // nötig, ein Gespräch NACH dem gelösten Rätsel reicht).
  schwarzwasser: { puzzleSolved: 0, chestCollected: 0, keeperQuestDone: 0 },
  // finaleWon (v11, E10): "Die vier Siegel"-Meta-Strang — gesetzt, sobald das
  // Sternentor betreten wurde (erst möglich, wenn drache/frost/hain/tiefe
  // alle 1 sind). Bewusst im selben Objekt wie die 4 Einzel-Siegel, nicht in
  // einem eigenen finale.js-Save-Feld — es ist inhaltlich nur ihre Summe.
  siegel: { drache: 0, frost: 0, hain: 0, tiefe: 0, finaleWon: 0 },
  // PLAN-DER-DUNKLE-LORD.md (v12): der letzte Endboss in der Schattenfeste.
  // torOffen wird EINMAL gesetzt, sobald das Progressions-Gate erfüllt war —
  // bewusst persistent statt jedes Mal neu berechnet, damit ein späterer
  // Balancing-Eingriff am Gate niemandem sein bereits geöffnetes Tor wegnimmt.
  // phaseMax merkt die höchste je erreichte Phase (nur Anzeige am Prüfstein,
  // keine Spielmechanik — jeder Versuch startet bei Phase 1). versuche ist
  // reine Statistik für den Abschluss-Dialog.
  lord: { torOffen: 0, phaseMax: 0, besiegt: 0, versuche: 0 },
};

// ---------- kleine defensive Primitiv-Helfer ----------
// "akzeptiert nur erwartete Primitive/Arrays/bekannte Felder" (Plan A1) —
// jedes Feld wird einzeln typgeprüft, nie pauschal `raw.x || default`
// vertraut (ein Import könnte dort z.B. einen String statt Array anliefern).
function arr(v) { return Array.isArray(v) ? v : []; }
function strArr(v) { return arr(v).filter((x) => typeof x === 'string'); }
function num(v, fallback) { return typeof v === 'number' && Number.isFinite(v) ? v : fallback; }
function bool(v) { return v === true; }
function str(v, fallback) { return typeof v === 'string' ? v : fallback; }
function obj(v) { return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; }

// Reine Normalisierung — KEIN Browserzugriff, kein Werfen. Nimmt beliebigen
// (auch bösartigen/kaputten) Input entgegen und liefert IMMER ein
// vollständiges, sicheres Save-Objekt zurück. Wird von loadSave() (normaler
// Boot), parseImport() (Datei-Import) UND writeSave() (Sicherheitsnetz vor
// jedem Schreiben) genutzt — eine einzige Quelle der Wahrheit für "was ist
// ein gültiger Save".
export function normalizeSave(value) {
  const raw = obj(value);
  const heimRaw = obj(raw.heim);
  const zutatenRaw = obj(heimRaw.zutaten);
  const trankRaw = obj(heimRaw.trank);
  // Sonderregel (K7, S1): ein Troll-Sieg zählt rückwirkend als miterlebter
  // Tod, auch wenn `seenDeath` selbst noch nicht gesetzt war (Alt-Saves).
  const seenDeath = raw.seenDeath === 1 ? 1 : (obj(raw.pz).troll === true ? 1 : 0);

  return {
    collected: strArr(raw.collected),
    art: strArr(raw.art),
    pz: obj(raw.pz),
    moor: { lichter: arr(obj(raw.moor).lichter), laterne: num(obj(raw.moor).laterne, 0) },
    quests: obj(raw.quests),
    besen: num(raw.besen, 0),
    bestzeit: num(raw.bestzeit, 0),
    ace: num(raw.ace, 0),
    muted: bool(raw.muted),
    music: bool(raw.music),
    peaceful: bool(raw.peaceful),
    // 3 Stufen seit 2026-07-31 (Nutzerwunsch "Grafik wie ein AAA-Titel"):
    // 'schnell' = direkter Render ohne Post-FX, 'schoen' = Bloom/Grade/FXAA
    // (bisheriger Default), 'episch' = zusätzlich PBR-Materialien,
    // Umgebungslicht, Normal-Maps, SSAO und Godrays. Unbekannte Werte fallen
    // wie bisher auf 'schoen' zurück (alte Saves kennen 'episch' nicht).
    grafik: (raw.grafik === 'schnell' || raw.grafik === 'episch') ? raw.grafik : 'schoen',
    // v13: nur 60 (Standard, schont Akku/Lüfter auf 120-Hz-Bildschirmen) oder
    // 0 (unbegrenzt). Alles andere — inkl. alter Saves ohne das Feld — wird 60.
    maxFps: raw.maxFps === 0 ? 0 : 60,
    t: typeof raw.t === 'number' ? raw.t : undefined,
    gold: num(raw.gold, 0),
    ruf: num(raw.ruf, 0),
    seenDeath,
    wild: {
      aktivCamp: num(obj(raw.wild).aktivCamp, -1),
      befreit: num(obj(raw.wild).befreit, 0),
      geerntet: num(obj(raw.wild).geerntet, 0),
      duellSiege: num(obj(raw.wild).duellSiege, 0),
    },
    mounts: {
      hippo: num(obj(raw.mounts).hippo, 0),
      thestral: num(obj(raw.mounts).thestral, 0),
      einhorn: num(obj(raw.mounts).einhorn, 0),
      sattel: num(obj(raw.mounts).sattel, 0),
      wahl: MOUNT_KINDS.includes(obj(raw.mounts).wahl) ? obj(raw.mounts).wahl : '',
    },
    dunkel: {
      buch: num(obj(raw.dunkel).buch, 0),
      pfad: obj(raw.dunkel).pfad === 'dunkel' ? 'dunkel' : 'hell',
      male: num(obj(raw.dunkel).male, 0),
    },
    // heim.zutaten.leuchtkraut (S7) ist neuer als heim selbst — Feld für Feld
    // zusammensetzen, sonst bliebe es bei Alt-Saves für immer undefined.
    heim: {
      kate: num(heimRaw.kate, 0),
      zutaten: {
        glitzer: num(zutatenRaw.glitzer, 0),
        seide: num(zutatenRaw.seide, 0),
        stern: num(zutatenRaw.stern, 0),
        essenz: num(zutatenRaw.essenz, 0),
        leuchtkraut: num(zutatenRaw.leuchtkraut, 0),
        schuppe: num(zutatenRaw.schuppe, 0),
        frostkristall: num(zutatenRaw.frostkristall, 0),
        mondsilber: num(zutatenRaw.mondsilber, 0),
        tiefenperle: num(zutatenRaw.tiefenperle, 0),
      },
      trank: { id: str(trankRaw.id, ''), restT: num(trankRaw.restT, 0) },
    },
    begleiter: { aktiv: str(obj(raw.begleiter).aktiv, ''), frei: strArr(obj(raw.begleiter).frei) },
    hallows: {
      stab: num(obj(raw.hallows).stab, 0),
      umhang: num(obj(raw.hallows).umhang, 0),
      stein: num(obj(raw.hallows).stein, 0),
      steinCd: num(obj(raw.hallows).steinCd, 0),
    },
    animagus: {
      gelernt: num(obj(raw.animagus).gelernt, 0),
      form: ['rabe', 'katze', 'wolf'].includes(obj(raw.animagus).form) ? obj(raw.animagus).form : 'rabe',
    },
    tutorial: { seen: strArr(obj(raw.tutorial).seen) },
    map: { discovered: strArr(obj(raw.map).discovered) },
    ui: { mapHelpSeen: bool(obj(raw.ui).mapHelpSeen) },
    aschenklamm: {
      eggStolen: num(obj(raw.aschenklamm).eggStolen, 0),
      dragonDefeated: num(obj(raw.aschenklamm).dragonDefeated, 0),
      chestCollected: num(obj(raw.aschenklamm).chestCollected, 0),
    },
    frostzinnen: {
      eisblitzLearned: num(obj(raw.frostzinnen).eisblitzLearned, 0),
      giantDefeated: num(obj(raw.frostzinnen).giantDefeated, 0),
      chestCollected: num(obj(raw.frostzinnen).chestCollected, 0),
    },
    silberhain: {
      puzzleSolved: num(obj(raw.silberhain).puzzleSolved, 0),
      chestCollected: num(obj(raw.silberhain).chestCollected, 0),
      zentaurinQuestDone: num(obj(raw.silberhain).zentaurinQuestDone, 0),
    },
    schwarzwasser: {
      puzzleSolved: num(obj(raw.schwarzwasser).puzzleSolved, 0),
      chestCollected: num(obj(raw.schwarzwasser).chestCollected, 0),
      keeperQuestDone: num(obj(raw.schwarzwasser).keeperQuestDone, 0),
    },
    siegel: {
      drache: num(obj(raw.siegel).drache, 0),
      frost: num(obj(raw.siegel).frost, 0),
      hain: num(obj(raw.siegel).hain, 0),
      tiefe: num(obj(raw.siegel).tiefe, 0),
      finaleWon: num(obj(raw.siegel).finaleWon, 0),
    },
    lord: {
      torOffen: num(obj(raw.lord).torOffen, 0),
      phaseMax: num(obj(raw.lord).phaseMax, 0),
      besiegt: num(obj(raw.lord).besiegt, 0),
      versuche: num(obj(raw.lord).versuche, 0),
    },
  };
}

export function loadSave(storage) {
  let raw = {};
  try { raw = JSON.parse(storage.getItem(SAVE_KEY)) || {}; } catch { raw = {}; }
  return normalizeSave(raw);
}

// Normalisiert IMMER vor dem Schreiben (Sicherheitsnetz) — persist() in
// main.js baut das Objekt von Hand zusammen, ein Tippfehler dort darf nie
// einen kaputten Save erzeugen.
export function writeSave(storage, data) {
  try { storage.setItem(SAVE_KEY, JSON.stringify({ v: SAVE_VERSION, ...normalizeSave(data) })); } catch { /* privat-modus etc. */ }
}

export function createExport(data) {
  return {
    format: EXPORT_FORMAT,
    version: SAVE_VERSION,
    exportedAt: new Date().toISOString(),
    data: normalizeSave(data),
  };
}

// Nimmt rohen Dateitext entgegen, gibt { ok:true, data } oder
// { ok:false, error, code } zurück (code → übersetzte Meldung im Spiel) — wirft NIE (Aufrufer soll nie try/catch
// brauchen). Größenprüfung zuerst (billig), dann Parsen, dann Format.
export function parseImport(text) {
  if (typeof text !== 'string') return { ok: false, error: 'Keine lesbare Datei.', code: 'unreadable' };
  if (text.length > MAX_IMPORT_BYTES) {
    return { ok: false, error: `Datei zu groß (>${Math.round(MAX_IMPORT_BYTES / 1000)} KB) — das ist kein gültiger Spielstand.`, code: 'tooBig' };
  }
  let parsed;
  try { parsed = JSON.parse(text); } catch { return { ok: false, error: 'Datei ist kein gültiges JSON.', code: 'json' }; }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { ok: false, error: 'Unerwartetes Dateiformat.', code: 'shape' };
  }
  if (parsed.format !== EXPORT_FORMAT) {
    return { ok: false, error: 'Das ist keine Hogwarts-3D-Spielstand-Datei.', code: 'format' };
  }
  if (!parsed.data || typeof parsed.data !== 'object') {
    return { ok: false, error: 'Datei enthält keinen Spielstand.', code: 'nodata' };
  }
  // Ältere/neuere `version`-Werte werden akzeptiert (normalizeSave füllt
  // fehlende Felder ohnehin auf) — nur das Grundformat muss passen.
  return { ok: true, data: normalizeSave(parsed.data) };
}
