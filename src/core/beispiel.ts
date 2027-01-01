import type { Finanzen } from './typen';
import { heute } from './zeit';
const ohneAvd = { wert: 0, beitragMonat: 0, kosten: 0.5 };
/** Leerer Datensatz mit vorsichtigen Standardannahmen. */
export const leer = (): Finanzen => ({
  version: 1, stand: heute(),
  ich: { name: 'Ich', geburtsjahr: 1990, brutto: 0, gehaltsplus: 2, rentenalter: 67, avd: { ...ohneAvd }, kinderzulage: false },
  partnerin: { name: 'Partnerin', geburtsjahr: 1990, brutto: 0, gehaltsplus: 2, rentenalter: 67, avd: { ...ohneAvd }, kinderzulage: true },
  haushalt: { ausgabenIch: 0, ausgabenPartnerin: 0, ausgabenGemeinsam: 0, anteilIch: 50, sparrateETF: 0, sparrateETFPartnerin: 0 },
  immobilie: { wert: 0, wertplus: 1.5, anteilIch: 50, nebenkostenMonat: 0 },
  stellplatz: { wert: 0, wertplus: 1, anteilIch: 100, kostenJahr: 0 },
  kredite: [], bauspar: [], konten: [], positionen: [],
  ziele: { aktienIndustrie: 70, aktienSchwellen: 20, aktienSonstige: 0, anleihen: 10, geldmarkt: 0, sonstiges: 0 }, toleranz: 5,
  plan: {
    heirat: null, kinder: [], elternzeit: 'partnerin', teilzeitIch: 100, teilzeitPartnerin: 60, teilzeitBisAlter: 6,
    kindKostenMonat: 500, betreuungMonat: 300, erstausstattung: 3500,
    pflege: { aktiv: false, ab: 2035, jahre: 4, kostenMonat: 500 }, erbe: { aktiv: false, jahr: 2045, betrag: 0, verwandtschaft: 'kind' },
  },
  annahmen: {
    rechtsstand: 'geltend', kirchensteuer: 0, inflation: 2, renditeAktien: 6, renditeAnleihen: 2.5, bauzins: 3.8, zinsbindungNeu: 10,
    forwardAufschlag: 0.02, forwardFreiMonate: 12, rateNeu: 0, strategie: 'bauspar', notgroschenMonate: 4, entnahme: 3.5, ueberschussAnlegen: false,
    steuersatzRente: 25, sondertilgungTest: 3000,
  },
  verlauf: [], letztesBackup: null,
});
/** Frei erfundene Zahlen zum Ausprobieren. */
export const beispiel = (): Finanzen => {
  const f = leer();
  Object.assign(f.ich, { name: 'Alex', brutto: 68000, geburtsjahr: 1991 }); f.ich.avd = { wert: 0, beitragMonat: 150, kosten: 0.5 };
  Object.assign(f.partnerin, { name: 'Kim', brutto: 52000, geburtsjahr: 1993 });
  f.haushalt = { ausgabenIch: 600, ausgabenPartnerin: 600, ausgabenGemeinsam: 1500, anteilIch: 55, sparrateETF: 400, sparrateETFPartnerin: 150 };
  f.immobilie = { wert: 520000, wertplus: 1.5, anteilIch: 50, nebenkostenMonat: 450 };
  f.stellplatz = { wert: 45000, wertplus: 1, anteilIch: 100, kostenJahr: 1400 };
  f.kredite = [{ id: 'k1', name: 'Hauskredit', restschuld: 290000, sollzins: 1.35, rate: 1350, sondertilgungJahr: 0, zinsbindungEnde: '2031-06', vollauszahlung: '2021-06', anteilIch: 50 }];
  f.bauspar = [{ id: 'b1', name: 'Bausparvertrag', summe: 80000, guthaben: 18000, sparrate: 300, guthabenzins: 0.1, darlehenszins: 1.9, mindestguthaben: 40, zuteilung: '2031-03', rateDarlehen: 480, anschluss: true, anteilIch: 50 }];
  f.konten = [{ id: 'g1', name: 'Tagesgeld', saldo: 21000, zins: 1.5, anteilIch: 60 }];
  const pos = { kursDatum: '2026-12-30', ticker: '', aktienfonds: true, anteilIch: 100 };
  f.positionen = [
    { id: 'p1', isin: '', name: 'Welt-ETF (Beispiel)', klasse: 'aktienIndustrie', stueck: 300, einstand: 85, kurs: 118, depot: 'Scalable', ...pos },
    { id: 'p2', isin: '', name: 'Schwellenländer-ETF (Beispiel)', klasse: 'aktienSchwellen', stueck: 120, einstand: 31, kurs: 37, depot: 'Comdirect', ...pos },
    { id: 'p3', isin: '', name: 'Anleihen-ETF (Beispiel)', klasse: 'anleihen', stueck: 30, einstand: 101, kurs: 99, depot: 'Comdirect', ...pos, aktienfonds: false },
  ];
  f.plan.kinder = [{ id: 'c1', geburt: '2028-09' }, { id: 'c2', geburt: '2031-01' }]; f.plan.heirat = 2028;
  return f;
};
