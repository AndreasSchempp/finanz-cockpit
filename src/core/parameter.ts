/**
 * Gesetzliche Werte an EINER Stelle. Bei Gesetzesänderungen nur diese Datei anpassen.
 * Stand der Recherche: 01.01.2027.
 *
 * "geltend": beschlossenes Recht. Der Einkommensteuertarif ist der für 2026; die Reform 2027
 *            (Grundfreibetrag 12.564 €) war am Stichtag noch nicht beschlossen.
 * "entwurf": dieselben Werte plus geplantes Kindergeld und geplante Elterngeldreform.
 */
export const P = {
  stand: '2027-01-01',
  steuer: {
    grundfreibetrag: 12348, zone2: 17799, zone3: 69878, zone4: 277825,
    a2: 914.51, b2: 1400, a3: 173.1, b3: 2397, c3: 1034.87, k4: 11135.63, k5: 19470.38,
    arbeitnehmerPauschbetrag: 1230, sonderausgabenPauschbetrag: 36,
    soliFreigrenze: 20350, soliSatz: 0.055, soliMilderung: 0.119,
    kinderfreibetrag: 9756, betreuungAnteil: 0.8, betreuungMax: 4800,
  },
  sozial: {
    bbgKV: 76500, bbgRV: 106200, rv: 0.186, av: 0.026, kv: 0.146, kvErmaessigt: 0.14, kvZusatz: 0.029,
    pv: 0.036, pvKinderlos: 0.006, pvAbschlagJeKind: 0.0025,
  },
  kindergeld: { geltend: 259, entwurf: 267 },
  elterngeld: {
    min: 300, max: 1800, satz: 0.65, einkommensgrenze: 175000, monate: 14, maxJePerson: 12,
    entwurf: { ab: '2027-11', min: 330, max: 1900, satzReserviert: 0.8, satzFrei: 0.5, reserviert: 4, maxJePerson: 10 },
  },
  avd: {
    stufe1: 360, satz1: 0.5, stufe2: 1800, satz2: 0.25, kinderzulageMax: 300, mindestbeitrag: 120,
    einzahlungMax: 6840, auszahlungAb: 65,
  },
  kapital: { abgeltung: 0.25, soli: 0.055, teilfreistellungAktien: 0.3, sparerpauschbetrag: 1000, basiszins: 0.032, basiszinsJahr: 2026 },
  erbschaft: {
    freibetrag: { ehe: 500000, kind: 400000, enkel: 200000, geschwister: 20000, sonstige: 20000 },
    grenzen: [75000, 300000, 600000, 6000000, 13000000, 26000000, Infinity],
    klasse1: [0.07, 0.11, 0.15, 0.19, 0.23, 0.27, 0.3],
    klasse2: [0.15, 0.2, 0.25, 0.3, 0.35, 0.4, 0.43],
    klasse3: [0.3, 0.3, 0.3, 0.3, 0.5, 0.5, 0.5],
  },
  forwardMaxMonate: 60,
} as const;
