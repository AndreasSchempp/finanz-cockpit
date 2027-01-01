import type { Finanzen, Monat } from './typen';
import { bilanz } from './bilanz';
import { restschuld } from './kredit';
import { bausparGuthaben } from './haus';
import { mi } from './zeit';
/** Kredite und Bausparverträge auf den aktuellen Monat rechnen. Konten, ETFs und Werte bleiben, wie sie eingetragen sind. */
export function fortschreiben(f: Finanzen, jetzt: Monat): Finanzen {
  const n = mi(jetzt) - mi(f.stand); if (n <= 0) return f;
  return {
    ...f, stand: jetzt,
    kredite: f.kredite.map(k => ({ ...k, restschuld: Math.round(restschuld(k.restschuld, k.sollzins, k.rate, Math.max(0, Math.min(n, mi(k.zinsbindungEnde) - mi(f.stand)))).rest * 100) / 100 })),
    bauspar: f.bauspar.map(b => ({ ...b, guthaben: Math.round(bausparGuthaben(b, n) * 100) / 100 })),
  };
}
/** Monatlichen Vermögensstand festhalten, damit die Entwicklung sichtbar wird. */
export function merken(f: Finanzen, jetzt: Monat): Finanzen {
  const e = { monat: jetzt, ich: Math.round(bilanz(f, 'ich').netto), gemeinsam: Math.round(bilanz(f, 'gemeinsam').netto) }, l = f.verlauf.at(-1);
  if (l?.monat === jetzt && l.ich === e.ich && l.gemeinsam === e.gemeinsam) return f;
  return { ...f, verlauf: [...f.verlauf.filter(x => x.monat !== jetzt), e] };
}
