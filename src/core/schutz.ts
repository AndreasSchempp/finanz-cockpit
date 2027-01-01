import type { Finanzen, Monat } from './typen';
import { bilanz } from './bilanz';
import { erbschaftsteuer } from './erbe';
import { nettoHaushalt } from './steuer';
import { verheiratetIn } from './prognose';
import { jahrVon, mi } from './zeit';
export interface Schutz { wer: 'ich' | 'partnerin'; nettoUebrig: number; kosten: number; luecke: number; hausanteil: number; steuer: number; freibetrag: string; bedarf: number }
/**
 * Was passiert, wenn eine Person stirbt? Der Kredit bleibt vollständig bei der überlebenden Person.
 * Bedarf = Restschuld + Erbschaftsteuer auf den Hausanteil (falls per Testament vererbt) − eigenes liquides Vermögen.
 */
export function absicherung(f: Finanzen, jetzt: Monat): Schutz[] {
  const ehe = verheiratetIn(f, jahrVon(mi(jetzt))), h = f.haushalt;
  const schuld = f.kredite.reduce((a, k) => a + k.restschuld, 0), rate = f.kredite.reduce((a, k) => a + (k.restschuld > 0 ? k.rate : 0), 0);
  const kinder = f.plan.kinder.filter(k => mi(k.geburt) <= mi(jetzt)).length, lIch = bilanz(f, 'ich').liquide, lGes = bilanz(f, 'gemeinsam').liquide;
  return (['ich', 'partnerin'] as const).map(wer => {
    const brutto = wer === 'ich' ? f.partnerin.brutto : f.ich.brutto;
    const nettoUebrig = nettoHaushalt({
      a: { brutto, elterngeld: 0, avdEigen: 0, avdZulage: 0 }, b: { brutto: 0, elterngeld: 0, avdEigen: 0, avdZulage: 0 },
      verheiratet: false, kinder, betreuung: 0, kindergeldJahr: 0, kirchensteuer: f.annahmen.kirchensteuer,
    }).a / 12;
    const eigene = wer === 'ich' ? h.ausgabenPartnerin : h.ausgabenIch;
    const kosten = rate + eigene + h.ausgabenGemeinsam * 0.75 + f.immobilie.nebenkostenMonat + f.stellplatz.kostenJahr / 12;
    const ant = (x: number) => wer === 'ich' ? x / 100 : 1 - x / 100;
    const hausanteil = Math.max(0, f.immobilie.wert * ant(f.immobilie.anteilIch) - f.kredite.reduce((a, k) => a + k.restschuld * ant(k.anteilIch), 0));
    const steuer = erbschaftsteuer(hausanteil, ehe ? 'ehe' : 'sonstige');
    const liquide = wer === 'ich' ? lGes - lIch : lIch;
    return { wer, nettoUebrig, kosten, luecke: Math.max(0, kosten - nettoUebrig), hausanteil, steuer, freibetrag: ehe ? '500.000 €' : '20.000 €', bedarf: Math.max(0, schuld + steuer - liquide) };
  });
}
