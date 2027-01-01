import { describe, expect, it } from 'vitest';
import { einkommensteuer, kapitalertragsteuer, nettoHaushalt, sozialabgaben, steuerMitProgression, tarif } from '../src/core/steuer';
import { abloesung, kuendbarAb, restschuld } from '../src/core/kredit';
import { bausparZum, forwardZins, vergleiche } from '../src/core/haus';
import { avdGegenEtf, avdZulage } from '../src/core/avd';
import { elterngeldMonat } from '../src/core/familie';
import { erbschaftsteuer } from '../src/core/erbe';
import { rebalancing, verteile } from '../src/core/depot';
import { bilanz } from '../src/core/bilanz';
import { prognose } from '../src/core/prognose';
import { absicherung } from '../src/core/schutz';
import { hinweise } from '../src/core/hinweise';
import { anonymerAuszug } from '../src/core/anonym';
import { beispiel, leer } from '../src/core/beispiel';
import { im, mi } from '../src/core/zeit';

const T = '2027-01';
const person = (brutto: number, elterngeld = 0) => ({ brutto, elterngeld, avdEigen: 0, avdZulage: 0 });
const hh = (a: number, b: number, x = {}) => nettoHaushalt({ a: person(a), b: person(b), verheiratet: false, kinder: 0, betreuung: 0, kindergeldJahr: 0, kirchensteuer: 0, ...x });

describe('Steuer', () => {
  it('Tarif ist an allen Zonengrenzen stetig', () => {
    expect(einkommensteuer(12348)).toBe(0);
    for (const g of [12348, 17799, 69878, 277825]) expect(Math.abs(einkommensteuer(g + 1) - einkommensteuer(g))).toBeLessThanOrEqual(1);
  });
  it('Spitzensteuersatz 42 %', () => expect(einkommensteuer(100000)).toBe(30864));
  it('Splitting ist nie schlechter', () => { for (const z of [20000, 60000, 150000]) expect(tarif(z, true)).toBeLessThanOrEqual(tarif(z, false)); });
  it('Progressionsvorbehalt erhöht die Steuer', () => expect(steuerMitProgression(30000, 10000, false)).toBeGreaterThan(einkommensteuer(30000)));
  it('Sozialabgaben sind durch die Bemessungsgrenze gedeckelt', () => expect(sozialabgaben(200000, 0).summe).toBeCloseTo(sozialabgaben(106200, 0).summe, 6));
  it('Nettolohn ist plausibel (60.000 € brutto, kinderlos)', () => { const n = hh(60000, 0).a; expect(n).toBeGreaterThan(36500); expect(n).toBeLessThan(39000); });
  it('Heirat hilft bei ungleichen Gehältern', () => { const e = hh(80000, 20000), v = hh(80000, 20000, { verheiratet: true }); expect(v.a + v.b).toBeGreaterThan(e.a + e.b); });
  it('ETF-Gewinn: 30 % Teilfreistellung und Freibetrag', () => expect(kapitalertragsteuer(10000, true, 1000).steuer).toBeCloseTo(6000 * 0.26375, 6));
});
describe('Kredit', () => {
  it('Restschuld entspricht der Annuitätenformel', () => {
    const q = 1 + 0.03 / 12, n = 120, formel = 200000 * q ** n - 1000 * (q ** n - 1) / (q - 1);
    expect(restschuld(200000, 3, 1000, n).rest).toBeCloseTo(formel, 4);
  });
  it('zahlt nie mehr als Schuld plus Zinsen', () => { const r = restschuld(10000, 3, 1000, 60); expect(r.rest).toBe(0); expect(r.gezahlt).toBeCloseTo(10000 + r.zinsen, 6); });
  it('§ 489: 10 Jahre plus 6 Monate', () => expect(kuendbarAb(beispiel().kredite[0])).toBe('2031-12'));
  it('früherer Ausstieg wird erkannt', () => expect(abloesung({ ...beispiel().kredite[0], vollauszahlung: '2016-01' }, T).kuendigungFrueher).toBe(true));
});
describe('Haus 2031', () => {
  const f = beispiel(), k = f.kredite[0];
  it('Forward gleich Abwarten, wenn der Zins genau auf Forward-Niveau steigt', () => {
    const v = vergleiche(k, f.bauspar, f.annahmen, T, forwardZins(f.annahmen, 53) - f.annahmen.bauzins);
    expect(v.varianten[0].zinsen).toBeCloseTo(v.varianten[1].zinsen, 4);
  });
  it('günstiges Bauspardarlehen senkt die Zinskosten', () => { const v = vergleiche(k, f.bauspar, f.annahmen, T).varianten; expect(v[2].bauspardarlehen).toBeGreaterThan(0); expect(v[2].zinsen).toBeLessThan(v[0].zinsen); });
  it('zu späte Zuteilung wird erkannt', () => expect(bausparZum({ ...f.bauspar[0], zuteilung: '2032-01' }, T, '2031-06').darlehen).toBe(0));
  it('höherer Zins kostet beim Abwarten mehr', () => expect(vergleiche(k, [], f.annahmen, T, 2).varianten[0].zinsen).toBeGreaterThan(vergleiche(k, [], f.annahmen, T, 0).varianten[0].zinsen));
});
describe('Altersvorsorgedepot', () => {
  it('volle Grundzulage ist 540 €', () => expect(avdZulage(1800, 0)).toEqual({ grund: 540, kind: 0, summe: 540 }));
  it('Kinderzulage und Mindestbeitrag', () => { expect(avdZulage(300, 2).kind).toBe(600); expect(avdZulage(1800, 2).summe).toBe(1140); expect(avdZulage(119, 2).summe).toBe(0); });
  it('mehr als 1.800 € bringt keine weitere Zulage', () => expect(avdZulage(6840, 0).summe).toBe(540));
  it('Steuervorteil nur oberhalb der Zulage', () => {
    const r = (b: number) => nettoHaushalt({ a: { brutto: b, elterngeld: 0, avdEigen: 1800, avdZulage: 540 }, b: person(0), verheiratet: false, kinder: 0, betreuung: 0, kindergeldJahr: 0, kirchensteuer: 0 }).avdVorteilA;
    expect(r(15000)).toBe(0); expect(r(90000)).toBeCloseTo(2340 * 0.42 - 540, -1);
  });
  it('Förderung schlägt ETF-Depot bei moderatem Steuersatz', () => { const x = avdGegenEtf({ eigenJahr: 1800, zulageJahr: 540, steuervorteilJahr: 300, jahre: 30, rendite: 6, kosten: 0.5, steuersatzRente: 25, kirchensteuer: 0 }); expect(x.avdNetto).toBeGreaterThan(x.etfNetto); });
});
describe('Familie und Erbe', () => {
  it('Elterngeld: Deckel, Mindestbetrag und Einkommensgrenze', () => {
    expect(elterngeldMonat(4000, 0, '2028-01', 'geltend', 90000)).toBe(1800); expect(elterngeldMonat(0, 0, '2028-01', 'geltend', 90000)).toBe(300);
    expect(elterngeldMonat(2000, 0, '2028-01', 'geltend', 90000)).toBe(1300); expect(elterngeldMonat(2000, 0, '2028-01', 'geltend', 175001)).toBe(0);
  });
  it('Entwurf: 80 %, dann 50 %, erst ab November 2027', () => {
    expect(elterngeldMonat(2000, 0, '2028-01', 'entwurf', 90000)).toBe(1600); expect(elterngeldMonat(2000, 4, '2028-01', 'entwurf', 90000)).toBe(1000);
    expect(elterngeldMonat(2000, 0, '2027-10', 'entwurf', 90000)).toBe(1300);
  });
  it('Erbschaftsteuer', () => { expect(erbschaftsteuer(400000, 'kind')).toBe(0); expect(erbschaftsteuer(500000, 'kind')).toBe(11000); expect(erbschaftsteuer(120000, 'sonstige')).toBe(30000); expect(erbschaftsteuer(120000, 'ehe')).toBe(0); });
});
describe('Depot', () => {
  it('Sparrate wird vollständig verteilt, zuerst ins Untergewicht', () => { const v = verteile([900, 100], [70, 30], 100); expect(v[0]).toBe(0); expect(v[1]).toBeCloseTo(100, 9); });
  it('kein Verkauf, wenn die Sparrate reicht', () => { const f = beispiel(); f.haushalt.sparrateETF = 5000; expect(rebalancing(f).verkaeufe).toEqual([]); });
  it('Verkauf bei großer Abweichung, nur bis zum Ziel', () => {
    const f = beispiel(); f.haushalt.sparrateETF = 0; f.ziele = { ...f.ziele, aktienIndustrie: 40, aktienSchwellen: 20, anleihen: 40 }; const r = rebalancing(f);
    const z = r.zeilen.find(x => x.klasse === 'aktienIndustrie')!; expect(r.verkaeufe[0].betrag).toBeCloseTo(z.wert - r.summe * 0.4, 4);
  });
});
describe('Prognose', () => {
  it('leere Daten stürzen nicht ab', () => { expect(() => { prognose(leer(), 'ich', T, 30); hinweise(leer(), T); anonymerAuszug(leer(), T); absicherung(leer(), T); }).not.toThrow(); });
  it('Bilanz: Anteile ergeben zusammen das Ganze', () => {
    const f = beispiel(), g = structuredClone(f); const d = (x: { anteilIch: number }) => { x.anteilIch = 100 - x.anteilIch; };
    [g.immobilie, g.stellplatz, ...g.kredite, ...g.bauspar, ...g.konten, ...g.positionen].forEach(d); g.ich.avd = f.partnerin.avd;
    expect(bilanz(f, 'ich').netto + bilanz(g, 'ich').netto).toBeCloseTo(bilanz(f, 'gemeinsam').netto, 6);
  });
  it('Geld verschwindet nicht: Kontoänderung = Einnahmen − Ausgaben', () => {
    const f = beispiel(); f.konten[0].saldo = 500000; const p = prognose(f, 'gemeinsam', T, 3); let k = 500000;
    for (const m of p.monate) { k += m.einkommen - m.ausgaben - m.kreditrate - m.sparen; expect(m.konto).toBeCloseTo(k, 4); }
  });
  it('Nettovermögen springt beim Anschluss nicht', () => {
    const f = beispiel(); f.plan.kinder = []; const p = prognose(f, 'gemeinsam', T, 6), i = p.monate.findIndex(x => x.m === mi('2031-06'));
    const d = (n: number) => p.monate[n].netto - p.monate[n - 1].netto; expect(Math.abs(d(i) - d(i - 1))).toBeLessThan(1500);
  });
  it('Kinder kosten, Heirat hilft, höhere Zinsen schaden', () => {
    const f = beispiel(), o = structuredClone(f); o.plan.kinder = []; const e = (x: typeof f, s = {}) => prognose(x, 'gemeinsam', T, 10, s).monate.at(-1)!.netto;
    expect(e(f)).toBeLessThan(e(o)); const u = structuredClone(f); u.plan.heirat = null; expect(e(f)).toBeGreaterThan(e(u)); expect(e(f, { zinsDelta: 2 })).toBeLessThan(e(f));
  });
  it('Restschuld in Prognose und Hausvergleich stimmt überein', () => {
    const f = beispiel(), v = vergleiche(f.kredite[0], f.bauspar, f.annahmen, T), p = prognose(f, 'gemeinsam', T, 6);
    expect(p.monate.find(x => x.m === mi('2031-05'))!.schulden).toBeCloseTo(v.restZumTermin, 4);
  });
  it('Monatsrechnung ist umkehrbar', () => { for (const m of ['2027-01', '2031-12']) expect(im(mi(m))).toBe(m); });
});
describe('Datenschutz', () => {
  it('Auszug für Claude enthält keine Namen, Beträge oder ISINs', () => {
    const f = beispiel(); f.positionen[0].isin = 'IE00TEST0001'; f.ich.name = 'GEHEIMNAME'; f.kredite[0].name = 'GEHEIMBANK'; f.bauspar[0].name = 'GEHEIMVERTRAG'; f.positionen[0].name = 'GEHEIMETF';
    const t = JSON.stringify(anonymerAuszug(f, T)); expect(t).not.toMatch(/GEHEIM|IE00/);
    const zahlen: number[] = []; JSON.stringify(anonymerAuszug(f, T), (_, x) => { if (typeof x === 'number') zahlen.push(Math.abs(x)); return x; });
    expect(Math.max(...zahlen)).toBeLessThan(1000);
  });
  it('Hinweise nennen Förderlücke der Partnerin', () => expect(hinweise(beispiel(), T).some(h => h.id === 'avd1')).toBe(true));
});
import { fortschreiben, merken } from '../src/core/fortschreibung';
describe('Fortschreibung', () => {
  it('rechnet Kredit und Bauspar weiter und ist wiederholbar', () => {
    const f = { ...beispiel(), stand: '2027-01' }, x = fortschreiben(f, '2027-07'), y = fortschreiben(fortschreiben(f, '2027-04'), '2027-07');
    expect(x.kredite[0].restschuld).toBeLessThan(f.kredite[0].restschuld); expect(x.kredite[0].restschuld).toBeCloseTo(y.kredite[0].restschuld, 1);
    expect(x.bauspar[0].guthaben).toBeGreaterThan(19790); expect(fortschreiben(x, '2027-07')).toBe(x);
  });
  it('Verlauf hat einen Eintrag je Monat', () => { const f = merken(merken(beispiel(), T), T); expect(f.verlauf).toHaveLength(1); });
});
