/** Holt täglich öffentliche Reihen der EZB. Fällt eine Reihe aus, bleibt ihr letzter Stand erhalten. */
import { readFile, writeFile } from 'node:fs/promises';
const ZIEL = new URL('../public/markt.json', import.meta.url), BASIS = 'https://data-api.ecb.europa.eu/service/data/';
export const REIHEN = [
  { id: 'bauzins10', name: 'Bauzins Deutschland, über 10 Jahre', einheit: '%', keys: ['MIR/M.DE.B.A2C.P.R.A.2250.EUR.N'], erklaerung: 'Durchschnitt neuer Wohnungsbaukredite, erscheint mit einigen Wochen Verzögerung. Dein Angebot kann abweichen.' },
  { id: 'bauzins5', name: 'Bauzins Deutschland, 5 bis 10 Jahre', einheit: '%', keys: ['MIR/M.DE.B.A2C.O.R.A.2250.EUR.N'], erklaerung: 'Durchschnitt neuer Wohnungsbaukredite mit mittlerer Zinsbindung.' },
  { id: 'staat10', name: 'Staatsanleihen Euroraum AAA, 10 Jahre', einheit: '%', keys: ['YC/B.U2.EUR.4F.G_N_A.SV_C_YM.SR_10Y'], erklaerung: 'Frühindikator für Bauzinsen, da beide meist ähnlich verlaufen.' },
  { id: 'einlage', name: 'EZB-Einlagezins', einheit: '%', keys: ['FM/D.U2.EUR.4F.KR.DFR.LEV'], erklaerung: 'Leitzins der EZB. Wirkt vor allem auf Tagesgeld.' },
  { id: 'euribor3', name: 'Euribor, 3 Monate', einheit: '%', keys: ['FM/M.U2.EUR.RT.MM.EURIBOR3MD_.HSTA'], erklaerung: 'Referenz für variable Kredite.' },
  { id: 'inflation', name: 'Inflation Deutschland (HVPI)', einheit: '%', keys: ['HICP/M.DE.N.000000.4D0.ANR', 'HICP/M.DE.N.000000.4.ANR'], erklaerung: 'Veränderung der Verbraucherpreise zum Vorjahr.' },
  { id: 'eurusd', name: 'US-Dollar je Euro', einheit: 'USD', keys: ['EXR/D.USD.EUR.SP00.A'], erklaerung: 'Ein schwächerer Dollar drückt den Eurowert von US-Aktien.' },
  { id: 'stress', name: 'Finanzmarktstress Euroraum (CISS)', einheit: 'Index', keys: ['CISS/D.U2.Z0Z.4F.EC.SS_CIN.IDX'], erklaerung: 'EZB-Index von 0 (ruhig) bis 1 (extremer Stress).' },
];
/** Liest SDMX-CSV; Spalten werden über die Kopfzeile gefunden. */
export function lies(csv) {
  const [kopf, ...z] = csv.trim().split(/\r?\n/).map(l => l.split(',')), t = kopf.indexOf('TIME_PERIOD'), v = kopf.indexOf('OBS_VALUE');
  if (t < 0 || v < 0) throw new Error('Unerwartetes Format');
  return z.map(r => [r[t], Number(r[v])]).filter(([d, w], i) => /^\d{4}-\d{2}/.test(d) && z[i][v] !== '' && Number.isFinite(w)).sort((a, b) => a[0] < b[0] ? -1 : 1);
}
/** Tägliche Reihen auf einen Wert je Monat plus die letzten 20 Werte ausdünnen. */
export const duenne = w => w.filter((x, i) => i >= w.length - 20 || w[i + 1]?.[0].slice(0, 7) !== x[0].slice(0, 7));
async function hole(r) {
  let letzter;
  for (const k of r.keys) try {
    const start = `${new Date().getFullYear() - 6}-01`;
    const a = await fetch(`${BASIS}${k}?startPeriod=${start}&format=csvdata&detail=dataonly`, { signal: AbortSignal.timeout(45000) });
    if (!a.ok) throw new Error(`HTTP ${a.status}`);
    const werte = duenne(lies(await a.text())); if (!werte.length) throw new Error('leer'); return werte;
  } catch (e) { letzter = e; }
  throw letzter;
}
export async function lauf() {
  const alt = JSON.parse(await readFile(ZIEL, 'utf8').catch(() => '{"reihen":[]}')), fehler = [], reihen = [];
  for (const r of REIHEN) {
    const { keys, ...info } = r; let werte;
    try { werte = await hole(r); console.log('ok     ', r.id, werte.at(-1).join(' ')); }
    catch (e) { console.warn('FEHLER ', r.id, e.message); fehler.push(r.id); werte = alt.reihen.find(x => x.id === r.id)?.werte ?? []; }
    reihen.push({ ...info, quelle: 'EZB', werte });
  }
  if (fehler.length === REIHEN.length) { console.error('Keine Quelle erreichbar, alter Stand bleibt.'); process.exitCode = 1; return; }
  await writeFile(ZIEL, JSON.stringify({ stand: new Date().toISOString(), fehler, reihen }));
}
if (process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href) await lauf();
