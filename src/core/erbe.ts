import type { Verwandtschaft } from './typen';
import { P } from './parameter';
export type Erbe = Verwandtschaft | 'ehe';
/** Erbschaftsteuer ohne Sonderregeln (Familienheim, Versorgungsfreibetrag, Härteausgleich). */
export function erbschaftsteuer(betrag: number, v: Erbe): number {
  const E = P.erbschaft, pflichtig = Math.floor(Math.max(0, betrag - E.freibetrag[v]) / 100) * 100;
  const saetze = v === 'ehe' || v === 'kind' || v === 'enkel' ? E.klasse1 : v === 'geschwister' ? E.klasse2 : E.klasse3;
  return pflichtig * saetze[E.grenzen.findIndex(g => pflichtig <= g)];
}
