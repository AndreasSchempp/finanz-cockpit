import { P } from './parameter';
import { kapitalertragsteuer } from './steuer';
const A = P.avd;
/** Zulagen zum Altersvorsorgedepot: 50 % bis 360 €, 25 % bis 1.800 €, je Kind 100 % des Beitrags bis 300 €. */
export function avdZulage(eigenJahr: number, kinder: number): { grund: number; kind: number; summe: number } {
  if (eigenJahr < A.mindestbeitrag) return { grund: 0, kind: 0, summe: 0 };
  const grund = Math.min(eigenJahr, A.stufe1) * A.satz1 + Math.max(0, Math.min(eigenJahr, A.stufe2) - A.stufe1) * A.satz2;
  const kind = Math.min(eigenJahr, A.kinderzulageMax) * kinder;
  return { grund, kind, summe: grund + kind };
}
/**
 * Endwert nach Steuern: gefördertes Altersvorsorgedepot gegen normales ETF-Depot bei gleichem Nettoaufwand.
 * Vereinfachung: Auszahlung voll mit dem Steuersatz im Alter belastet; Vorabpauschale im ETF-Depot vernachlässigt.
 */
export function avdGegenEtf(o: { eigenJahr: number; zulageJahr: number; steuervorteilJahr: number; jahre: number; rendite: number; kosten: number; steuersatzRente: number; kirchensteuer: number }) {
  let avd = 0, etf = 0; const netto = Math.max(0, o.eigenJahr - o.steuervorteilJahr);
  for (let i = 0; i < o.jahre; i++) {
    avd = (avd + o.eigenJahr + o.zulageJahr) * (1 + (o.rendite - o.kosten) / 100);
    etf = (etf + netto) * (1 + (o.rendite - 0.2) / 100);
  }
  const steuer = kapitalertragsteuer(etf - netto * o.jahre, true, P.kapital.sparerpauschbetrag, o.kirchensteuer).steuer;
  return { avdBrutto: avd, avdNetto: avd * (1 - o.steuersatzRente / 100), etfNetto: etf - steuer, aufwand: netto * o.jahre };
}
