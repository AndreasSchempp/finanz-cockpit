import type { Finanzen } from '../core/typen';
export interface Reihe { id: string; name: string; einheit: string; quelle: string; erklaerung: string; werte: [string, number][] }
export interface Markt { stand: string | null; reihen: Reihe[]; fehler: string[] }
export async function ladeMarkt(): Promise<Markt> {
  const r = await fetch('markt.json', { cache: 'no-cache' }); if (!r.ok) throw new Error('Marktdaten nicht erreichbar'); return r.json();
}
export const letzter = (r?: Reihe) => r?.werte.at(-1);
const pause = (ms: number) => new Promise(r => setTimeout(r, ms));
/**
 * Optionale Kurse über Alpha Vantage mit eigenem Gratis-Schlüssel. Der Anbieter sieht die abgefragten Kürzel,
 * aber keine Stückzahlen oder Beträge. Ohne Schlüssel findet keine Abfrage statt.
 */
export async function ladeKurse(f: Finanzen, key: string, melde: (t: string) => void): Promise<{ kurse: Map<string, { kurs: number; datum: string }>; fehler: string[] }> {
  const kurse = new Map<string, { kurs: number; datum: string }>(), fehler: string[] = [];
  const liste = [...new Set(f.positionen.filter(p => p.stueck > 0 && p.ticker.trim()).map(p => p.ticker.trim().toUpperCase()))];
  for (const [i, t] of liste.entries()) {
    if (i) await pause(1300);
    melde(`Lade ${i + 1} von ${liste.length} …`);
    try {
      const u = new URL('https://www.alphavantage.co/query'); u.search = new URLSearchParams({ function: 'GLOBAL_QUOTE', symbol: t, apikey: key }).toString();
      const j = await (await fetch(u, { referrerPolicy: 'no-referrer' })).json(), q = j['Global Quote'], kurs = parseFloat(q?.['05. price']);
      if (kurs > 0) kurse.set(t, { kurs, datum: q['07. latest trading day'] });
      else { fehler.push(j.Note || j.Information ? `${t}: Tageslimit erreicht oder Schlüssel ungültig` : `${t}: kein Kurs gefunden`); if (j.Note || j.Information) break; }
    } catch { fehler.push(`${t}: keine Verbindung`); }
  }
  return { kurse, fehler };
}
