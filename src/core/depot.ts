import type { Anlageklasse, Finanzen, Position } from './typen';
import { KLASSEN } from './typen';
import { P } from './parameter';
import { kapitalertragsteuer } from './steuer';
const K = Object.keys(KLASSEN) as Anlageklasse[];
export const wert = (p: Position) => p.stueck * p.kurs;
export interface Zeile { klasse: Anlageklasse; name: string; wert: number; ist: number; ziel: number; abweichung: number; sparrate: number; nach12: number }
export interface Verkauf { position: Position; betrag: number; stueck: number; gewinn: number; steuer: number }
export interface Rebalancing { summe: number; zeilen: Zeile[]; verkaeufe: Verkauf[]; steuer: number; zielOk: boolean; ausgeglichen: boolean }

/** Verteilt einen Betrag so, dass zuerst die am weitesten untergewichteten Klassen aufgefüllt werden. */
export function verteile(werte: number[], ziele: number[], betrag: number): number[] {
  const neu = werte.reduce((a, b) => a + b, 0) + betrag;
  const fehl = werte.map((w, i) => Math.max(0, neu * ziele[i] / 100 - w));
  const s = fehl.reduce((a, b) => a + b, 0);
  return s > 0 ? fehl.map(x => x / s * betrag) : ziele.map(z => z / 100 * betrag);
}
/** Rebalancing zuerst über die Sparrate. Verkauf nur, wenn nach 12 Monaten noch eine große Abweichung bliebe. */
export function rebalancing(f: Finanzen): Rebalancing {
  const pos = f.positionen.filter(p => p.anteilIch > 0);
  const werte = K.map(k => pos.filter(p => p.klasse === k).reduce((a, p) => a + wert(p) * p.anteilIch / 100, 0));
  const ziele = K.map(k => f.ziele[k] ?? 0);
  const summe = werte.reduce((a, b) => a + b, 0), rate = f.haushalt.sparrateETF;
  const zielOk = Math.abs(ziele.reduce((a, b) => a + b, 0) - 100) < 0.01;
  const spar = verteile(werte, ziele, rate), jahr = verteile(werte, ziele, rate * 12), neu = summe + rate * 12;
  const zeilen = K.map((k, i) => ({
    klasse: k, name: KLASSEN[k], wert: werte[i], ist: summe ? werte[i] / summe * 100 : 0, ziel: ziele[i],
    abweichung: summe ? werte[i] / summe * 100 - ziele[i] : 0, sparrate: spar[i], nach12: neu ? (werte[i] + jahr[i]) / neu * 100 - ziele[i] : 0,
  })).filter(z => z.wert > 0 || z.ziel > 0);
  const verkaeufe: Verkauf[] = []; let frei: number = P.kapital.sparerpauschbetrag;
  if (zielOk && summe > 0) for (const z of zeilen) {
    if (z.nach12 <= f.toleranz) continue;
    let offen = z.nach12 / 100 * neu;
    // Positionen mit dem kleinsten Gewinnanteil zuerst, das spart Steuern.
    const reihe = pos.filter(p => p.klasse === z.klasse && p.kurs > 0).sort((a, b) => (a.kurs - a.einstand) / a.kurs - (b.kurs - b.einstand) / b.kurs);
    for (const p of reihe) {
      const betrag = Math.min(offen, wert(p) * p.anteilIch / 100); if (betrag < 1) continue;
      const stueck = betrag / p.kurs, gewinn = stueck * (p.kurs - p.einstand);
      const s = kapitalertragsteuer(gewinn, p.aktienfonds, frei, f.annahmen.kirchensteuer); frei = s.freibetragRest;
      verkaeufe.push({ position: p, betrag, stueck, gewinn, steuer: s.steuer }); offen -= betrag;
    }
  }
  return { summe, zeilen, verkaeufe, steuer: verkaeufe.reduce((a, v) => a + v.steuer, 0), zielOk, ausgeglichen: zeilen.every(z => Math.abs(z.abweichung) <= f.toleranz) };
}
/** Obergrenze der Vorabpauschale-Steuer (volles Jahr, Wertzuwachs mindestens in Höhe des Basisertrags). */
export function vorabpauschale(f: Finanzen): number {
  let frei: number = P.kapital.sparerpauschbetrag;
  return f.positionen.reduce((s, p) => {
    const r = kapitalertragsteuer(wert(p) * p.anteilIch / 100 * P.kapital.basiszins * 0.7, p.aktienfonds, frei, f.annahmen.kirchensteuer);
    frei = r.freibetragRest; return s + r.steuer;
  }, 0);
}
