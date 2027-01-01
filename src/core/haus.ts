import type { Annahmen, Bausparvertrag, Kredit, Monat, Strategie } from './typen';
import { kreditMonat, restschuld } from './kredit';
import { mi } from './zeit';

/** Bausparguthaben bis zum Zieltermin fortschreiben (monatliche Verzinsung, gedeckelt auf die Bausparsumme). */
export function bausparGuthaben(b: Bausparvertrag, monate: number): number {
  let g = b.guthaben;
  for (let i = 0; i < monate; i++) { if (g >= b.summe) break; g = Math.min(b.summe, g * (1 + b.guthabenzins / 1200) + b.sparrate); }
  return g;
}
export interface BausparStatus { guthaben: number; darlehen: number; bereit: boolean; grund: string }
/** Ist der Vertrag zum Termin nutzbar? Zuteilung und Mindestguthaben müssen erfüllt sein. */
export function bausparZum(b: Bausparvertrag, jetzt: Monat, termin: Monat): BausparStatus {
  const guthaben = bausparGuthaben(b, Math.max(0, mi(termin) - mi(jetzt)));
  const min = b.summe * b.mindestguthaben / 100;
  const zuSpaet = mi(b.zuteilung) > mi(termin), zuWenig = guthaben + 0.5 < min;
  return {
    guthaben, darlehen: zuSpaet || zuWenig ? 0 : Math.max(0, b.summe - guthaben), bereit: !zuSpaet && !zuWenig,
    grund: zuSpaet ? 'Zuteilung kommt erst nach dem Ablösetermin' : zuWenig ? 'Mindestguthaben wird bis dahin nicht erreicht' : 'rechtzeitig zuteilungsreif',
  };
}
/** Forward-Zins: heutiger Zins plus Aufschlag je Monat Vorlauf über die aufschlagsfreie Zeit hinaus. */
export const forwardZins = (a: Annahmen, vorlauf: number): number => a.bauzins + Math.max(0, vorlauf - a.forwardFreiMonate) * a.forwardAufschlag;

export interface Darlehen { rest: number; zins: number; rate: number }
export interface Umschuldung { bank: Darlehen; bauspar: Darlehen[]; eigenmittel: number }
/**
 * Teilt die Restschuld zum Termin auf. Das Bausparguthaben wird in JEDER Strategie eingesetzt;
 * der Unterschied liegt nur darin, ob zusätzlich das Bauspardarlehen genutzt wird. So ist der Vergleich fair.
 */
export function umschulden(rest: number, budget: number, bankzins: number, mitDarlehen: boolean, vertraege: { b: Bausparvertrag; s: BausparStatus }[]): Umschuldung {
  let eigenmittel = 0; const bauspar: Darlehen[] = [];
  for (const { s } of vertraege) { const e = Math.min(rest, s.guthaben); rest -= e; eigenmittel += e; }
  if (mitDarlehen) for (const { b, s } of vertraege) {
    const d = Math.min(rest, s.darlehen);
    if (d > 0) { rest -= d; bauspar.push({ rest: d, zins: b.darlehenszins, rate: Math.max(b.rateDarlehen, d * b.darlehenszins / 1200 + 1) }); }
  }
  const fest = bauspar.reduce((x, d) => x + d.rate, 0);
  // Die Bankrate muss mindestens 1 % Anfangstilgung leisten, sonst wäre das Darlehen nicht darstellbar.
  const rate = rest > 0 ? Math.max(budget - fest, rest * (bankzins + 1) / 1200) : 0;
  return { bank: { rest, zins: bankzins, rate }, bauspar, eigenmittel };
}
/** Gemeinsamer Monat: sobald das Bauspardarlehen getilgt ist, fließt das ganze Budget in den Bankkredit. */
export function umschuldungMonat(u: Umschuldung, budget: number): { zinsen: number; zahlung: number } {
  let zinsen = 0, zahlung = 0;
  for (const d of u.bauspar) if (d.rest > 0.005) { const m = kreditMonat(d.rest, d.zins, d.rate); d.rest = m.rest; zinsen += m.zins; zahlung += m.zahlung; }
  if (u.bank.rest > 0.005) { const m = kreditMonat(u.bank.rest, u.bank.zins, Math.max(u.bank.rate, budget - zahlung)); u.bank.rest = m.rest; zinsen += m.zins; zahlung += m.zahlung; }
  return { zinsen, zahlung };
}
export const restU = (u: Umschuldung) => u.bank.rest + u.bauspar.reduce((x, d) => x + d.rest, 0);

export interface Variante {
  id: Strategie | 'sondertilgung'; name: string; zins: number; startRest: number; bankdarlehen: number; bauspardarlehen: number;
  rateStart: number; zinsen: number; restNach: number; schuldenfreiMonate: number | null; zusatzVorher: number;
}
export interface HausErgebnis { vorlauf: number; restZumTermin: number; budget: number; forward: number; varianten: Variante[]; status: { b: Bausparvertrag; s: BausparStatus }[] }

/** Vergleicht alle Wege der Anschlussfinanzierung bei gleichem Monatsbudget über die neue Zinsbindung. */
export function vergleiche(k: Kredit, bauspar: Bausparvertrag[], a: Annahmen, jetzt: Monat, zinsDelta = 0): HausErgebnis {
  const vorlauf = Math.max(0, mi(k.zinsbindungEnde) - mi(jetzt));
  const basis = restschuld(k.restschuld, k.sollzins, k.rate, vorlauf, k.sondertilgungJahr);
  const mehr = restschuld(k.restschuld, k.sollzins, k.rate, vorlauf, k.sondertilgungJahr + a.sondertilgungTest);
  const budget = a.rateNeu > 0 ? a.rateNeu : k.rate;
  const status = bauspar.filter(b => b.anschluss).map(b => ({ b, s: bausparZum(b, jetzt, k.zinsbindungEnde) }));
  const forward = forwardZins(a, vorlauf), spaeter = Math.max(0.1, a.bauzins + zinsDelta);
  const rechne = (id: Variante['id'], name: string, rest: number, zins: number, mitDarlehen: boolean, zusatz = 0): Variante => {
    const u = umschulden(rest, budget, zins, mitDarlehen, status);
    const v: Variante = {
      id, name, zins, startRest: restU(u), bankdarlehen: u.bank.rest, bauspardarlehen: u.bauspar.reduce((x, d) => x + d.rest, 0),
      rateStart: u.bank.rate + u.bauspar.reduce((x, d) => x + d.rate, 0), zinsen: 0, restNach: 0, schuldenfreiMonate: restU(u) <= 0.005 ? 0 : null, zusatzVorher: zusatz,
    };
    const ende = a.zinsbindungNeu * 12; v.restNach = restU(u);
    for (let i = 1; i <= 720 && restU(u) > 0.01; i++) {
      const m = umschuldungMonat(u, budget);
      if (i <= ende) { v.zinsen += m.zinsen; v.restNach = restU(u); }
      if (restU(u) <= 0.01) v.schuldenfreiMonate = i;
    }
    return v;
  };
  const varianten = [
    rechne('abwarten', 'Abwarten', basis.rest, spaeter, false),
    rechne('forward', 'Forward-Darlehen', basis.rest, forward, false),
    rechne('bauspar', 'Bauspar + Abwarten', basis.rest, spaeter, true),
    rechne('bausparForward', 'Bauspar + Forward', basis.rest, forward, true),
  ];
  if (a.sondertilgungTest > 0) varianten.push(rechne('sondertilgung', 'Mehr Sondertilgung + Abwarten', mehr.rest, spaeter, false, a.sondertilgungTest * Math.floor(vorlauf / 12)));
  return { vorlauf, restZumTermin: basis.rest, budget, forward, varianten, status };
}
