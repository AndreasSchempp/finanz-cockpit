import type { Anlageklasse } from '../core/typen';
/** Deutsche und englische Zahlen: 1.234,56 · 1,234.56 · 1234.56 · −12,5 */
export function zahl(t: string): number {
  let s = t.replace(/[€%\s\u00a0']|EUR|STK|Stk\.?|Stück/g, '').replace(/[−–]/g, '-');
  const k = s.lastIndexOf(','), p = s.lastIndexOf('.');
  if (k > p) s = s.replace(/\./g, '').replace(',', '.');
  else if (k >= 0) s = s.replace(/,/g, '');
  else if (/^-?[1-9]\d{0,2}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
  const n = parseFloat(s); return Number.isFinite(n) ? n : NaN;
}
/** ISIN mit Prüfziffer, damit Lesefehler auffallen. */
export function isinOk(i: string): boolean {
  if (!/^[A-Z]{2}[A-Z0-9]{9}\d$/.test(i)) return false;
  const z = [...i].map(c => /\d/.test(c) ? c : String(c.charCodeAt(0) - 55)).join('');
  let s = 0; [...z].reverse().forEach((c, n) => { let d = +c; if (n % 2) { d *= 2; if (d > 9) d -= 9; } s += d; });
  return s % 10 === 0;
}
export interface Gefunden { isin: string; name: string; stueck: number; kurs: number; einstand: number; art: 'bestand' | 'kauf' | 'verkauf'; datum: string }
export interface ImportErgebnis { positionen: Gefunden[]; kontostand: number | null; hinweis: string }

export function csvZeilen(t: string): string[][] {
  const kopf = t.slice(0, 3000), tr = [';', '\t', ','].sort((a, b) => kopf.split(b).length - kopf.split(a).length)[0];
  const aus: string[][] = []; let z: string[] = [], f = '', an = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (an) { if (c === '"') { if (t[i + 1] === '"') { f += '"'; i++; } else an = false; } else f += c; }
    else if (c === '"') an = true; else if (c === tr) { z.push(f.trim()); f = ''; }
    else if (c === '\n') { z.push(f.trim()); aus.push(z); z = []; f = ''; } else if (c !== '\r') f += c;
  }
  if (f || z.length) { z.push(f.trim()); aus.push(z); }
  return aus;
}
const SPALTEN: Record<string, RegExp> = {
  isin: /^isin/i, name: /bezeichnung|^name|description|wertpapier|titel/i, stueck: /st(ü|u|ue)ck|nominal|shares|quantity|anteile|anzahl|bestand/i,
  einstand: /einstand|kaufkurs|kaufpreis|durchschnitt|average|buchkurs/i, kurs: /^(akt\.?|aktueller|letzter)?\s*(kurs|preis|price)/i, art: /^(typ|type|art|vorgang|transaktion)/i, datum: /^(datum|date|buchungstag)/i,
};
const iso = (s: string) => { const d = s.match(/(\d{2})\.(\d{2})\.(\d{4})/); return d ? `${d[3]}-${d[2]}-${d[1]}` : s.match(/\d{4}-\d{2}-\d{2}/)?.[0] ?? ''; };
const artVon = (s: string): Gefunden['art'] => /verkauf|sell/i.test(s) ? 'verkauf' : /kauf|buy|sparplan|savings/i.test(s) ? 'kauf' : 'bestand';
/** Liest Depotübersichten und Umsatzlisten. Spalten werden an ihrer Überschrift erkannt. */
export function leseCsv(t: string): ImportErgebnis {
  const z = csvZeilen(t.replace(/^\uFEFF/, '')); const positionen: Gefunden[] = [];
  let sp: Record<string, number> | null = null, kontostand: number | null = null;
  for (const r of z) {
    const gef = Object.fromEntries(Object.entries(SPALTEN).map(([k, re]) => [k, r.findIndex(c => re.test(c))]));
    if (gef.isin >= 0 && gef.stueck >= 0 && !r.some(isinOk)) { sp = gef; continue; }
    if (kontostand === null && /neuer kontostand|kontostand|aktueller saldo/i.test(r[0] ?? '')) { const n = r.slice(1).map(zahl).find(Number.isFinite); if (n !== undefined) kontostand = n; }
    if (!sp) continue;
    const g = (k: string) => sp![k] >= 0 ? r[sp![k]] ?? '' : '', isin = g('isin').toUpperCase(), stueck = Math.abs(zahl(g('stueck')));
    if (!isinOk(isin) || !(stueck > 0)) continue;
    const kurs = zahl(g('kurs')) || 0, art = artVon(g('art'));
    positionen.push({ isin, name: g('name') || isin, stueck, kurs, einstand: zahl(g('einstand')) || (art === 'kauf' ? kurs : 0), art, datum: iso(g('datum')) });
  }
  return { positionen: positionen.some(p => p.art !== 'bestand') ? verdichte(positionen) : positionen, kontostand, hinweis: positionen.length || kontostand !== null ? '' : 'Keine ISIN mit Stückzahl und kein Kontostand gefunden.' };
}
/** Käufe und Verkäufe je ISIN zu Bestand und Durchschnittskurs zusammenfassen. */
export function verdichte(l: Gefunden[]): Gefunden[] {
  const m = new Map<string, Gefunden & { kosten: number }>();
  for (const p of [...l].sort((a, b) => a.datum.localeCompare(b.datum))) {
    const x = m.get(p.isin) ?? { ...p, stueck: 0, kosten: 0, art: 'bestand' as const };
    if (p.art === 'verkauf') { x.kosten *= x.stueck > 0 ? Math.max(0, x.stueck - p.stueck) / x.stueck : 0; x.stueck = Math.max(0, x.stueck - p.stueck); }
    else { x.stueck += p.stueck; x.kosten += p.stueck * (p.einstand || p.kurs); }
    x.kurs = p.kurs || x.kurs; x.datum = p.datum || x.datum; m.set(p.isin, x);
  }
  return [...m.values()].filter(x => x.stueck > 1e-6).map(({ kosten, ...x }) => ({ ...x, einstand: kosten / x.stueck }));
}
/** Abrechnung oder Depotauszug als Text. Nur ein Vorschlag: Die App zeigt ihn vor der Übernahme zur Kontrolle. */
export function lesePdfText(t: string): ImportErgebnis {
  const s = t.replace(/[ \u00a0]+/g, ' '), N = '(\\d{1,3}(?:\\.\\d{3})*(?:,\\d+)?|\\d+(?:[.,]\\d+)?)';
  const treffer = [...s.matchAll(/\b[A-Z]{2}[A-Z0-9]{9}\d\b/g)].filter(m => isinOk(m[0]));
  const art: Gefunden['art'] = /verkauf/i.test(s) ? 'verkauf' : /kauf|sparplan/i.test(s) ? 'kauf' : 'bestand';
  const positionen: Gefunden[] = [], gesehen = new Set<string>();
  for (const m of treffer) {
    if (gesehen.has(m[0])) continue;
    const um = s.slice(Math.max(0, m.index - 350), m.index + 500);
    const st = um.match(new RegExp(`(?:STK|Stück|Stk\\.?)\\s*${N}`, 'i')) ?? um.match(new RegExp(`${N}\\s*(?:STK|Stück|Stk)`, 'i'));
    const ku = um.match(new RegExp(`(?:Ausführungskurs|Kurs|Preis)[^\\d]{0,25}${N}`, 'i')) ?? um.match(new RegExp(`${N}\\s*(?:EUR|€)`));
    if (!st) continue; gesehen.add(m[0]);
    const kurs = ku ? zahl(ku[1]) : 0, name = s.slice(Math.max(0, m.index - 90), m.index).replace(/ISIN:?|WKN:?.*$/gi, '').split('\n').map(x => x.trim()).filter(x => /[A-Za-z]{3}/.test(x)).at(-1) ?? m[0];
    positionen.push({ isin: m[0], name: name.slice(0, 60), stueck: zahl(st[1]), kurs, einstand: kurs, art, datum: iso(s) });
  }
  return { positionen, kontostand: null, hinweis: positionen.length ? 'Bitte Stückzahl und Kurs mit dem Dokument vergleichen.' : 'In diesem PDF wurde keine Position erkannt. Trage sie von Hand ein.' };
}
export async function leseDatei(d: File): Promise<ImportErgebnis> {
  if (d.type === 'application/pdf' || /\.pdf$/i.test(d.name)) {
    const [pdf, w] = await Promise.all([import('pdfjs-dist'), import('pdfjs-dist/build/pdf.worker.min.mjs?url')]);
    pdf.GlobalWorkerOptions.workerSrc = w.default;
    const task = pdf.getDocument({ data: new Uint8Array(await d.arrayBuffer()) }), doc = await task.promise; let t = '';
    for (let i = 1; i <= doc.numPages; i++) {
      let y: number | null = null;
      for (const e of (await (await doc.getPage(i)).getTextContent()).items) if ('str' in e) { if (y !== null && Math.abs(e.transform[5] - y) > 3) t += '\n'; t += e.str + ' '; y = e.transform[5]; }
      t += '\n';
    }
    await task.destroy(); return lesePdfText(t);
  }
  const roh = await d.arrayBuffer(); let t: string;
  try { t = new TextDecoder('utf-8', { fatal: true }).decode(roh); } catch { t = new TextDecoder('windows-1252').decode(roh); }
  return leseCsv(t);
}
/** Grobe Einordnung anhand des Namens; in der App änderbar. */
export function klasseRaten(n: string): Anlageklasse {
  if (/bond|anleihe|treasury|renten|govt|aggregate/i.test(n)) return 'anleihen';
  if (/overnight|geldmarkt|money market|€str|ester/i.test(n)) return 'geldmarkt';
  if (/emerging|schwellen|\bEM\b|china|india/i.test(n)) return 'aktienSchwellen';
  if (/gold|commodit|rohstoff|crypto|bitcoin/i.test(n)) return 'sonstiges';
  return /world|welt|acwi|s&p|europe|stoxx|dax|nasdaq|all.country/i.test(n) ? 'aktienIndustrie' : 'aktienSonstige';
}
