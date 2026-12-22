// Welches Reittier ruft Taste R? Reine Logik (kein three.js), damit sie
// testbar ist und main.js, mount.js und das Menü dieselbe Regel benutzen.
//
// save.mounts.wahl ist der Wunsch des Spielers (Menü-Knopf "Reittier"); leer
// oder ungültig heißt: Vorrang nach Reihenfolge von MOUNT_KINDS — das
// Einhorn zuerst (E6), dann Thestral vor Hippogreif (S6).
export const MOUNT_KINDS = ['einhorn', 'thestral', 'hippo'];

export function ownedMounts(mounts) {
  return MOUNT_KINDS.filter((kind) => !!mounts?.[kind]);
}

export function chosenMount(mounts) {
  const owned = ownedMounts(mounts);
  return owned.includes(mounts?.wahl) ? mounts.wahl : (owned[0] ?? null);
}

// Nächstes gezähmtes Tier nach dem aktuell gewählten (für den Menü-Knopf).
export function nextMountChoice(mounts) {
  const owned = ownedMounts(mounts);
  if (!owned.length) return '';
  return owned[(owned.indexOf(chosenMount(mounts)) + 1) % owned.length];
}

// Für die beiden Flugtiere (mount.js): das gewählte, sonst Thestral vor
// Hippogreif — auch dann, wenn gerade das Einhorn gewählt ist.
export function chosenFlyingMount(mounts) {
  const chosen = chosenMount(mounts);
  if (chosen === 'thestral' || chosen === 'hippo') return chosen;
  return ownedMounts(mounts).find((kind) => kind !== 'einhorn') ?? null;
}
