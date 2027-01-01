import type { Kredit, Monat } from './typen';
import { im, mi } from './zeit';
import { P } from './parameter';

/** Ein Monat Annuitätendarlehen. Die letzte Rate wird auf die Restschuld gekürzt. */
export function kreditMonat(rest: number, zins: number, rate: number) {
  const z = rest * zins / 1200;
  const zahlung = Math.min(rate, rest + z);
  return { rest: Math.max(0, rest + z - zahlung), zins: z, zahlung };
}
/** Restschuld nach n Monaten; Sondertilgung jeweils nach 12 Monaten. */
export function restschuld(rest: number, zins: number, rate: number, monate: number, sonderJahr = 0): { rest: number; zinsen: number; gezahlt: number; fertigNach: number | null } {
  let zinsen = 0, gezahlt = 0, fertigNach: number | null = rest <= 0 ? 0 : null;
  for (let i = 1; i <= monate && rest > 0.005; i++) {
    const m = kreditMonat(rest, zins, rate); rest = m.rest; zinsen += m.zins; gezahlt += m.zahlung;
    if (i % 12 === 0 && sonderJahr > 0) { const s = Math.min(rest, sonderJahr); rest -= s; gezahlt += s; }
    if (rest <= 0.005) { rest = 0; fertigNach = i; }
  }
  return { rest, zinsen, gezahlt, fertigNach };
}
/** Frühester Ausstieg nach § 489 BGB: 10 Jahre nach Vollauszahlung plus 6 Monate Kündigungsfrist. */
export const kuendbarAb = (k: Kredit): Monat => im(mi(k.vollauszahlung) + 126);
/** Nächster Ablösetermin: Ende der Zinsbindung oder früher per § 489, nie in der Vergangenheit. */
export function abloesung(k: Kredit, jetzt: Monat): { ende: Monat; kuendigungFrueher: boolean; kuendbar: Monat; forwardAb: Monat } {
  const kuendbar = kuendbarAb(k);
  return {
    ende: k.zinsbindungEnde, kuendbar,
    kuendigungFrueher: Math.max(mi(kuendbar), mi(jetzt)) < mi(k.zinsbindungEnde),
    forwardAb: im(mi(k.zinsbindungEnde) - P.forwardMaxMonate),
  };
}
