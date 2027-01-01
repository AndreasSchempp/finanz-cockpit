import type { Finanzen, Monat } from './typen';
import { bilanz } from './bilanz';
import { rebalancing } from './depot';
import { hauptkredit, prognose } from './prognose';
import { vergleiche } from './haus';
import { im, mi } from './zeit';
const r = (x: number, s = 1) => Math.round(x / s) * s;
const r1 = (x: number) => Math.round(x * 10) / 10;
/**
 * Auszug für Claude: nur Verhältniszahlen, Zinssätze und Zeitabstände.
 * NIE enthalten: Euro-Beträge, Namen, Geburtsjahre, ISINs, Banken, Vertragsnamen, Adressen.
 */
export function anonymerAuszug(f: Finanzen, jetzt: Monat) {
  const b = bilanz(f, 'gemeinsam'), p = prognose(f, 'gemeinsam', jetzt, 30), m0 = p.monate[0], ein = m0.einkommen || 1;
  const k = hauptkredit(f), v = k ? vergleiche(k, f.bauspar, f.annahmen, jetzt) : null, t0 = mi(jetzt);
  const jahre = (m: number | null) => m === null ? null : r1((m - t0) / 12);
  return {
    vermoegensaufteilungProzent: Object.fromEntries(b.aktiva.filter(x => x.wert > 0).map(x => [x.id, r(x.wert / (b.vermoegen || 1) * 100)])),
    schuldenZuVermoegenProzent: r(b.schulden / (b.vermoegen || 1) * 100),
    kreditZuHauswertProzent: k && f.immobilie.wert ? r(f.kredite.reduce((a, x) => a + x.restschuld, 0) / f.immobilie.wert * 100) : null,
    monatInProzentDesNettoeinkommens: { ausgaben: r(m0.ausgaben / ein * 100), kreditrate: r(m0.kreditrate / ein * 100), sparen: r(m0.sparen / ein * 100) },
    reserveInMonatsausgaben: r1(m0.konto / ((m0.ausgaben + m0.kreditrate) || 1)),
    depot: rebalancing(f).zeilen.map(z => ({ klasse: z.name, istProzent: r(z.ist), zielProzent: r(z.ziel) })),
    altersvorsorgedepotFoerderungGenutztProzent: [f.ich, f.partnerin].map(x => r(Math.min(1, x.avd.beitragMonat * 12 / 1800) * 100)),
    haus: k && v ? {
      sollzinsHeute: k.sollzins, jahreBisZinsbindungsende: r1(v.vorlauf / 12), bauzinsHeute: f.annahmen.bauzins, forwardZinsGeschaetzt: r1(v.forward * 10) / 10,
      restschuldZumTerminInProzentDerHeutigen: r(v.restZumTermin / k.restschuld * 100), bausparBereit: v.status.map(s => s.s.bereit),
      varianten: v.varianten.map(x => ({ name: x.name, zins: r1(x.zins * 10) / 10, zinskostenInProzentDerRestschuld: r1(x.zinsen / (v.restZumTermin || 1) * 100), jahreBisSchuldenfrei: x.schuldenfreiMonate === null ? null : r1(x.schuldenfreiMonate / 12) })),
    } : null,
    plan: { kinderGeplant: f.plan.kinder.length, jahreBisGeburt: f.plan.kinder.map(x => jahre(mi(x.geburt))), heiratGeplant: f.plan.heirat !== null, elternzeit: f.plan.elternzeit },
    prognose: { jahreBisSchuldenfrei: jahre(p.schuldenfrei), jahreBisUnabhaengig: jahre(p.frei), jahreBisEngpass: jahre(p.engpass), tiefsteReserveInProzentDesZiels: r(p.tiefpunkt.konto / (p.reserve || 1) * 100), tiefpunktInJahren: jahre(p.tiefpunkt.m) },
    annahmenProzent: { inflation: f.annahmen.inflation, renditeAktien: f.annahmen.renditeAktien }, monat: im(t0),
  };
}
