import type { Elternzeit, Monat, Rechtsstand } from './typen';
import { P } from './parameter';
import { mi } from './zeit';
const E = P.elterngeld;
/** Aufteilung der 14 Basismonate. Reihenfolge: zuerst Partnerin, danach ich (bei "ich" umgekehrt). */
export const AUFTEILUNG: Record<Elternzeit, { ich: [number, number]; partnerin: [number, number]; name: string }> = {
  partnerin: { partnerin: [0, 12], ich: [12, 14], name: '12 Monate Partnerin, 2 Monate du' },
  gleich: { partnerin: [0, 7], ich: [7, 14], name: 'je 7 Monate' },
  ich: { ich: [2, 14], partnerin: [0, 2], name: '2 Monate Partnerin, 12 Monate du' },
};
/** Basiselterngeld für den n-ten Bezugsmonat (ab 0) einer Person. */
export function elterngeldMonat(nettoVorher: number, bezugsmonat: number, geburt: Monat, recht: Rechtsstand, zvEHaushalt: number): number {
  if (zvEHaushalt > E.einkommensgrenze) return 0;
  const n = E.entwurf;
  if (recht === 'entwurf' && mi(geburt) >= mi(n.ab)) {
    if (bezugsmonat >= n.maxJePerson) return 0;
    return Math.min(n.max, Math.max(n.min, nettoVorher * (bezugsmonat < n.reserviert ? n.satzReserviert : n.satzFrei)));
  }
  return bezugsmonat >= E.maxJePerson ? 0 : Math.min(E.max, Math.max(E.min, nettoVorher * E.satz));
}
/** In welchem Bezugsmonat ist die Person gerade? null = nicht in Elternzeit. */
export function bezug(art: Elternzeit, wer: 'ich' | 'partnerin', alterMonate: number): number | null {
  const [von, bis] = AUFTEILUNG[art][wer];
  return alterMonate >= von && alterMonate < bis ? alterMonate - von : null;
}
