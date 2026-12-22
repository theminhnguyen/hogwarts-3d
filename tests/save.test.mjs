// Regressionstests für src/save.js (Sonnet-5-Polish, Meilenstein D2).
// Läuft mit dem in Node eingebauten Testrunner — keine neue Abhängigkeit
// (`npm test` -> `node --test`).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  SAVE_KEY, SAVE_VERSION, EXPORT_FORMAT, MAX_IMPORT_BYTES,
  DEFAULT_SAVE, normalizeSave, loadSave, writeSave, createExport, parseImport,
} from '../src/save.js';

// Einfacher Fake-Storage (kein echter Browser/localStorage nötig).
function fakeStorage() {
  const data = new Map();
  return {
    getItem: (k) => (data.has(k) ? data.get(k) : null),
    setItem: (k, v) => { data.set(k, String(v)); },
    removeItem: (k) => { data.delete(k); },
  };
}

// Ein vollständiger, "aktueller" Spielstand mit von den Defaults abweichenden
// Werten in JEDEM bekannten Feld — prüft, dass normalizeSave() nichts verliert.
function fullSave() {
  return {
    collected: ['schnatz-1', 'schnatz-2'],
    art: ['flamme', 'krone'],
    pz: { feuer: 1, garten: 1, lied: 0, sterne: 0, hauspokal: 0 },
    moor: { lichter: ['licht-1'], laterne: 1 },
    quests: { katze: 1, kraeuter: 2, kraeuterDone: 0, kraeuterStarted: 1 },
    besen: 1,
    bestzeit: 42.5,
    ace: 1,
    muted: true,
    music: true,
    peaceful: true,
    grafik: 'schnell',
    maxFps: 0,
    t: 12.3,
    gold: 250,
    ruf: 15,
    seenDeath: 1,
    wild: { aktivCamp: 2, befreit: 3, geerntet: 4, duellSiege: 5 },
    mounts: { hippo: 1, thestral: 1, einhorn: 1, sattel: 1, wahl: 'hippo' },
    dunkel: { buch: 1, pfad: 'dunkel', male: 2 },
    heim: {
      kate: 1,
      zutaten: { glitzer: 3, seide: 2, stern: 1, essenz: 4, leuchtkraut: 5, schuppe: 2, frostkristall: 1, mondsilber: 2, tiefenperle: 3 },
      trank: { id: 'animagus', restT: 30 },
    },
    begleiter: { aktiv: 'musch', frei: ['musch', 'piniva'] },
    hallows: { stab: 1, umhang: 1, stein: 1, steinCd: 5 },
    animagus: { gelernt: 1, form: 'wolf' },
    tutorial: { seen: ['start', 'interact'] },
    map: { discovered: ['schloss', 'saal'] },
    ui: { mapHelpSeen: true },
    aschenklamm: { eggStolen: 1, dragonDefeated: 1, chestCollected: 1 },
    frostzinnen: { eisblitzLearned: 1, giantDefeated: 1, chestCollected: 1 },
    silberhain: { puzzleSolved: 1, chestCollected: 1, zentaurinQuestDone: 1 },
    schwarzwasser: { puzzleSolved: 1, chestCollected: 1, keeperQuestDone: 1 },
    siegel: { drache: 1, frost: 1, hain: 1, tiefe: 1, finaleWon: 1 },
    lord: { torOffen: 1, phaseMax: 3, besiegt: 1, versuche: 4 },
  };
}

// Sammelt alle Objekt-Pfade rekursiv ("wild.duellSiege" statt nur "wild") —
// Arrays zählen als Blattwert, nicht als weiter aufzuschlüsselnde Struktur
// (z. B. tutorial.seen: [] hat keine "Unter-Schlüssel").
function collectPaths(obj, prefix = '') {
  const paths = new Set();
  if (obj && typeof obj === 'object' && !Array.isArray(obj)) {
    for (const key of Object.keys(obj)) {
      const path = prefix ? `${prefix}.${key}` : key;
      paths.add(path);
      for (const sub of collectPaths(obj[key], path)) paths.add(sub);
    }
  }
  return paths;
}

test('normalizeSave bewahrt alle Felder eines vollständigen aktuellen Saves', () => {
  const result = normalizeSave(fullSave());
  assert.deepEqual(result, fullSave());
});

test('normalizeSave liefert bei leerem/fehlendem Input sichere Defaults ohne Ausnahme', () => {
  for (const input of [{}, null, undefined, 'kaputter string', 42, [], true]) {
    assert.doesNotThrow(() => normalizeSave(input));
    const result = normalizeSave(input);
    assert.deepEqual(result.collected, []);
    assert.deepEqual(result.tutorial, { seen: [] });
    assert.deepEqual(result.map, { discovered: [] });
    assert.equal(result.gold, 0);
    assert.equal(result.animagus.form, 'rabe');
  }
});

test('normalizeSave ergänzt tutorial/map/ui bei einem alten Save ohne diese Felder', () => {
  const oldSave = { collected: ['a'], gold: 5, art: ['flamme'] };
  const result = normalizeSave(oldSave);
  assert.deepEqual(result.tutorial, { seen: [] });
  assert.deepEqual(result.map, { discovered: [] });
  assert.deepEqual(result.ui, { mapHelpSeen: false });
  // Alte Felder bleiben erhalten, nicht durch den neuen Default ersetzt.
  assert.deepEqual(result.collected, ['a']);
  assert.equal(result.gold, 5);
  assert.deepEqual(result.art, ['flamme']);
});

test('normalizeSave ergänzt aschenklamm/siegel/heim.zutaten.schuppe bei einem alten Save ohne diese Felder (v7)', () => {
  const oldSave = {
    collected: ['a'], gold: 5, tutorial: { seen: ['start'] },
    heim: { kate: 1, zutaten: { glitzer: 2, seide: 1, stern: 0, essenz: 0, leuchtkraut: 3 } },
  };
  const result = normalizeSave(oldSave);
  assert.deepEqual(result.aschenklamm, { eggStolen: 0, dragonDefeated: 0, chestCollected: 0 });
  assert.deepEqual(result.siegel, { drache: 0, frost: 0, hain: 0, tiefe: 0, finaleWon: 0 });
  assert.equal(result.heim.zutaten.schuppe, 0);
  // Alte Felder bleiben erhalten, nicht durch den neuen Default ersetzt.
  assert.deepEqual(result.collected, ['a']);
  assert.equal(result.gold, 5);
  assert.deepEqual(result.tutorial, { seen: ['start'] });
  assert.equal(result.heim.zutaten.glitzer, 2);
  assert.equal(result.heim.zutaten.leuchtkraut, 3);
});

test('normalizeSave ergänzt frostzinnen/siegel.frost/heim.zutaten.frostkristall bei einem alten Save ohne diese Felder (v8)', () => {
  const oldSave = {
    collected: ['a'], gold: 5,
    aschenklamm: { eggStolen: 1, dragonDefeated: 1, chestCollected: 1 },
    siegel: { drache: 1 },
    heim: { kate: 1, zutaten: { glitzer: 2, seide: 1, stern: 0, essenz: 0, leuchtkraut: 3, schuppe: 2 } },
  };
  const result = normalizeSave(oldSave);
  assert.deepEqual(result.frostzinnen, { eisblitzLearned: 0, giantDefeated: 0, chestCollected: 0 });
  assert.deepEqual(result.siegel, { drache: 1, frost: 0, hain: 0, tiefe: 0, finaleWon: 0 });
  assert.equal(result.heim.zutaten.frostkristall, 0);
  // Alte v7-Felder bleiben erhalten, nicht durch den neuen Default ersetzt.
  assert.deepEqual(result.aschenklamm, { eggStolen: 1, dragonDefeated: 1, chestCollected: 1 });
  assert.equal(result.heim.zutaten.schuppe, 2);
  assert.deepEqual(result.collected, ['a']);
  assert.equal(result.gold, 5);
});

test('normalizeSave ergänzt silberhain/siegel.hain/mounts.einhorn/heim.zutaten.mondsilber bei einem alten Save ohne diese Felder (v9)', () => {
  const oldSave = {
    collected: ['a'], gold: 5,
    mounts: { hippo: 1, thestral: 1, sattel: 1 },
    aschenklamm: { eggStolen: 1, dragonDefeated: 1, chestCollected: 1 },
    frostzinnen: { eisblitzLearned: 1, giantDefeated: 1, chestCollected: 1 },
    siegel: { drache: 1, frost: 1 },
    heim: { kate: 1, zutaten: { glitzer: 2, seide: 1, stern: 0, essenz: 0, leuchtkraut: 3, schuppe: 2, frostkristall: 1 } },
  };
  const result = normalizeSave(oldSave);
  assert.deepEqual(result.silberhain, { puzzleSolved: 0, chestCollected: 0, zentaurinQuestDone: 0 });
  assert.deepEqual(result.siegel, { drache: 1, frost: 1, hain: 0, tiefe: 0, finaleWon: 0 });
  assert.equal(result.mounts.einhorn, 0);
  assert.equal(result.heim.zutaten.mondsilber, 0);
  // Alte v7/v8-Felder bleiben erhalten, nicht durch den neuen Default ersetzt.
  assert.deepEqual(result.aschenklamm, { eggStolen: 1, dragonDefeated: 1, chestCollected: 1 });
  assert.deepEqual(result.frostzinnen, { eisblitzLearned: 1, giantDefeated: 1, chestCollected: 1 });
  assert.equal(result.mounts.hippo, 1);
  assert.equal(result.heim.zutaten.frostkristall, 1);
  assert.deepEqual(result.collected, ['a']);
  assert.equal(result.gold, 5);
});

test('normalizeSave ergänzt schwarzwasser/siegel.tiefe/heim.zutaten.tiefenperle bei einem alten Save ohne diese Felder (v10)', () => {
  const oldSave = {
    collected: ['a'], gold: 5,
    mounts: { hippo: 1, thestral: 1, einhorn: 1, sattel: 1 },
    aschenklamm: { eggStolen: 1, dragonDefeated: 1, chestCollected: 1 },
    frostzinnen: { eisblitzLearned: 1, giantDefeated: 1, chestCollected: 1 },
    silberhain: { puzzleSolved: 1, chestCollected: 1, zentaurinQuestDone: 1 },
    siegel: { drache: 1, frost: 1, hain: 1 },
    heim: { kate: 1, zutaten: { glitzer: 2, seide: 1, stern: 0, essenz: 0, leuchtkraut: 3, schuppe: 2, frostkristall: 1, mondsilber: 2 } },
  };
  const result = normalizeSave(oldSave);
  assert.deepEqual(result.schwarzwasser, { puzzleSolved: 0, chestCollected: 0, keeperQuestDone: 0 });
  assert.deepEqual(result.siegel, { drache: 1, frost: 1, hain: 1, tiefe: 0, finaleWon: 0 });
  assert.equal(result.heim.zutaten.tiefenperle, 0);
  // Alte v7-v9-Felder bleiben erhalten, nicht durch den neuen Default ersetzt.
  assert.deepEqual(result.aschenklamm, { eggStolen: 1, dragonDefeated: 1, chestCollected: 1 });
  assert.deepEqual(result.frostzinnen, { eisblitzLearned: 1, giantDefeated: 1, chestCollected: 1 });
  assert.deepEqual(result.silberhain, { puzzleSolved: 1, chestCollected: 1, zentaurinQuestDone: 1 });
  assert.equal(result.mounts.einhorn, 1);
  assert.equal(result.heim.zutaten.mondsilber, 2);
  assert.deepEqual(result.collected, ['a']);
  assert.equal(result.gold, 5);
});

test('normalizeSave ergänzt siegel.finaleWon bei einem alten Save ohne dieses Feld (v11)', () => {
  const oldSave = {
    collected: ['a'], gold: 5,
    mounts: { hippo: 1, thestral: 1, einhorn: 1, sattel: 1 },
    aschenklamm: { eggStolen: 1, dragonDefeated: 1, chestCollected: 1 },
    frostzinnen: { eisblitzLearned: 1, giantDefeated: 1, chestCollected: 1 },
    silberhain: { puzzleSolved: 1, chestCollected: 1, zentaurinQuestDone: 1 },
    schwarzwasser: { puzzleSolved: 1, chestCollected: 1, keeperQuestDone: 1 },
    siegel: { drache: 1, frost: 1, hain: 1, tiefe: 1 },
    heim: { kate: 1, zutaten: { glitzer: 2, seide: 1, stern: 0, essenz: 0, leuchtkraut: 3, schuppe: 2, frostkristall: 1, mondsilber: 2, tiefenperle: 3 } },
  };
  const result = normalizeSave(oldSave);
  assert.deepEqual(result.siegel, { drache: 1, frost: 1, hain: 1, tiefe: 1, finaleWon: 0 });
  // Alte v7-v10-Felder bleiben erhalten, nicht durch den neuen Default ersetzt.
  assert.deepEqual(result.schwarzwasser, { puzzleSolved: 1, chestCollected: 1, keeperQuestDone: 1 });
  assert.equal(result.heim.zutaten.tiefenperle, 3);
  assert.deepEqual(result.collected, ['a']);
  assert.equal(result.gold, 5);
});

test('normalizeSave ergänzt lord bei einem alten Save ohne dieses Feld (v12)', () => {
  const oldSave = {
    collected: ['a', 'b'], gold: 42,
    siegel: { drache: 1, frost: 1, hain: 1, tiefe: 1, finaleWon: 1 },
    hallows: { stab: 1, umhang: 1, stein: 1, steinCd: 0 },
  };
  const result = normalizeSave(oldSave);
  assert.deepEqual(result.lord, { torOffen: 0, phaseMax: 0, besiegt: 0, versuche: 0 });
  // v11-Felder bleiben erhalten, nicht durch den neuen Default verdrängt.
  assert.deepEqual(result.siegel, { drache: 1, frost: 1, hain: 1, tiefe: 1, finaleWon: 1 });
  assert.deepEqual(result.hallows, { stab: 1, umhang: 1, stein: 1, steinCd: 0 });
  assert.deepEqual(result.collected, ['a', 'b']);
  assert.equal(result.gold, 42);
});

test('normalizeSave bewahrt einen bereits vorhandenen lord-Fortschritt (Roundtrip)', () => {
  const result = normalizeSave({ lord: { torOffen: 1, phaseMax: 3, besiegt: 1, versuche: 7 } });
  assert.deepEqual(result.lord, { torOffen: 1, phaseMax: 3, besiegt: 1, versuche: 7 });
});

test('normalizeSave lehnt falsche Typen pro Feld ab, statt sie zu übernehmen', () => {
  const result = normalizeSave({
    collected: 'kein-array',
    gold: 'kein-number',
    muted: 'kein-boolean',
    grafik: 'ungueltiger-wert',
    animagus: { form: 'katze-oder-nicht?' },
  });
  assert.deepEqual(result.collected, []);
  assert.equal(result.gold, 0);
  assert.equal(result.muted, false);
  assert.equal(result.grafik, 'schoen');
  assert.equal(result.animagus.form, 'rabe');
});

test('normalizeSave akzeptiert alle drei Grafik-Stufen (episch seit 2026-07-31)', () => {
  assert.equal(normalizeSave({ grafik: 'schnell' }).grafik, 'schnell');
  assert.equal(normalizeSave({ grafik: 'schoen' }).grafik, 'schoen');
  assert.equal(normalizeSave({ grafik: 'episch' }).grafik, 'episch');
  // Alte Saves ohne das Feld und Müllwerte landen weiterhin auf 'schoen'
  assert.equal(normalizeSave({}).grafik, 'schoen');
  assert.equal(normalizeSave({ grafik: 'ultra' }).grafik, 'schoen');
});

test('normalizeSave: maxFps (v13) — 60 als Standard, 0 = unbegrenzt bleibt erhalten, alles andere wird 60', () => {
  assert.equal(normalizeSave({}).maxFps, 60);
  assert.equal(normalizeSave({ collected: ['a'], grafik: 'episch' }).maxFps, 60); // alter Save ohne Feld
  assert.equal(normalizeSave({ maxFps: 0 }).maxFps, 0);
  assert.equal(normalizeSave({ maxFps: 60 }).maxFps, 60);
  for (const bad of [30, 120, -1, '0', 'max', null, true]) {
    assert.equal(normalizeSave({ maxFps: bad }).maxFps, 60, `maxFps=${JSON.stringify(bad)}`);
  }
});

test('loadSave/writeSave: Roundtrip über einen Fake-Storage bewahrt Fortschritt', () => {
  const storage = fakeStorage();
  const save = fullSave();
  writeSave(storage, save);
  const loaded = loadSave(storage);
  assert.deepEqual(loaded, save);
  // SAVE_KEY ist die einzige Quelle der Wahrheit für den Speicherort.
  assert.ok(storage.getItem(SAVE_KEY));
});

test('loadSave liefert Defaults bei kaputtem JSON in storage, statt zu werfen', () => {
  const storage = fakeStorage();
  storage.setItem(SAVE_KEY, '{ das ist kein json');
  assert.doesNotThrow(() => loadSave(storage));
  const result = loadSave(storage);
  assert.deepEqual(result.collected, []);
});

test('createExport/parseImport: Export -> Import erhält den vollen Fortschritt', () => {
  const save = fullSave();
  const exported = createExport(save);
  assert.equal(exported.format, EXPORT_FORMAT);
  assert.equal(exported.version, SAVE_VERSION);
  assert.ok(exported.exportedAt);

  const result = parseImport(JSON.stringify(exported));
  assert.equal(result.ok, true);
  assert.deepEqual(result.data, save);
});

test('parseImport: kaputtes JSON ergibt sauberen Fehler statt Ausnahme', () => {
  const result = parseImport('{ kein gueltiges json');
  assert.equal(result.ok, false);
  assert.ok(typeof result.error === 'string' && result.error.length > 0);
});

test('parseImport: falsches Format (kein hogwarts3d-save) wird abgelehnt', () => {
  const result = parseImport(JSON.stringify({ format: 'irgendwas-anderes', data: {} }));
  assert.equal(result.ok, false);
});

test('parseImport: fehlendes data-Feld wird abgelehnt', () => {
  const result = parseImport(JSON.stringify({ format: EXPORT_FORMAT }));
  assert.equal(result.ok, false);
});

test('parseImport: zu große Datei wird abgelehnt (Größenprüfung vor dem Parsen)', () => {
  const tooBig = 'x'.repeat(MAX_IMPORT_BYTES + 1);
  const result = parseImport(tooBig);
  assert.equal(result.ok, false);
});

test('parseImport: nicht-string Input ergibt sauberen Fehler', () => {
  assert.equal(parseImport(undefined).ok, false);
  assert.equal(parseImport(null).ok, false);
  assert.equal(parseImport(42).ok, false);
});

test('DEFAULT_SAVE ist über normalizeSave() idempotent', () => {
  assert.deepEqual(normalizeSave(DEFAULT_SAVE), DEFAULT_SAVE);
});

// Qualitätsplan A4: die duellSiege-Bugklasse ("neues Feld im Save, aber
// nicht überall verankert") generisch abfangen — schlägt fehl, sobald ein
// Feld nur in DEFAULT_SAVE ODER nur im normalizeSave({})-Ergebnis auftaucht,
// egal auf welcher Verschachtelungsebene.
test('DEFAULT_SAVE und normalizeSave({}) haben rekursiv identische Schlüsselmengen (Reset-Vollständigkeit)', () => {
  const defaultPaths = collectPaths(DEFAULT_SAVE);
  const normalizedPaths = collectPaths(normalizeSave({}));
  const onlyDefault = [...defaultPaths].filter((p) => !normalizedPaths.has(p)).sort();
  const onlyNormalized = [...normalizedPaths].filter((p) => !defaultPaths.has(p)).sort();
  assert.deepEqual(onlyDefault, [], `Felder nur in DEFAULT_SAVE (normalizeSave({}) verliert sie): ${onlyDefault.join(', ')}`);
  assert.deepEqual(onlyNormalized, [], `Felder nur in normalizeSave({}) (fehlen in DEFAULT_SAVE): ${onlyNormalized.join(', ')}`);
});
