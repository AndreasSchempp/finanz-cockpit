import { describe, expect, it } from 'vitest';
import { isinOk, klasseRaten, leseCsv, lesePdfText, zahl } from '../src/daten/import';
import { ergaenze, oeffnen, pruefeHuelle, schluessel, verschluesseln } from '../src/daten/tresor';
import { beispiel } from '../src/core/beispiel';
// @ts-expect-error reines JavaScript ohne Typen
import { duenne, lies } from '../scripts/markt.mjs';
describe('Import', () => {
  it('Zahlenformate', () => { expect(zahl('1.234,56 EUR')).toBe(1234.56); expect(zahl('1,234.56')).toBe(1234.56); expect(zahl('1.234')).toBe(1234); expect(zahl('12,5')).toBe(12.5); expect(zahl('0.125')).toBe(0.125); expect(zahl('−3,5')).toBe(-3.5); });
  it('ISIN-Prüfziffer', () => { expect(isinOk('IE00B4L5Y983')).toBe(true); expect(isinOk('IE00B4L5Y984')).toBe(false); expect(isinOk('US0378331005')).toBe(true); });
  it('Depotübersicht', () => { const r = leseCsv('"Depot";"x"\n"Stück/Nom.";"Bezeichnung";"ISIN";"Aktueller Kurs";"Kaufkurs"\n"12,5";"iShares Core MSCI World";"IE00B4L5Y983";"100,10";"80,00"\n').positionen; expect(r).toHaveLength(1); expect(r[0]).toMatchObject({ stueck: 12.5, kurs: 100.1, einstand: 80 }); });
  it('Transaktionen werden verdichtet', () => {
    const r = leseCsv('date;type;isin;description;shares;price\n2026-01-01;Buy;IE00B4L5Y983;World;10;100,00\n2026-02-01;Savings plan;IE00B4L5Y983;World;10;200,00\n2026-03-01;Sell;IE00B4L5Y983;World;-5;210,00\n').positionen[0];
    expect(r.stueck).toBe(15); expect(r.einstand).toBe(150);
  });
  it('Kontostand', () => expect(leseCsv('"Umsätze Girokonto";"Zeitraum"\n"Neuer Kontostand";"4.321,00 EUR"\n').kontostand).toBe(4321));
  it('PDF-Text einer Abrechnung', () => { const r = lesePdfText('Wertpapierabrechnung Kauf\niShares Core MSCI World\nISIN: IE00B4L5Y983\nSTK 3,25 Ausführungskurs 101,20 EUR\n02.12.2026').positionen[0]; expect(r).toMatchObject({ stueck: 3.25, kurs: 101.2, art: 'kauf', datum: '2026-12-02' }); });
  it('Anlageklasse', () => expect(klasseRaten('MSCI Emerging Markets')).toBe('aktienSchwellen'));
});
describe('Tresor', () => {
  it('Verschlüsseln, öffnen, falsches Passwort', async () => {
    const g = { finanzen: beispiel(), claudeKey: 'k', kursKey: '' }, h = await verschluesseln(g, await schluessel('richtig-lang-1'));
    expect(JSON.stringify(h)).not.toContain('Hauskredit'); expect((await oeffnen(pruefeHuelle(JSON.stringify(h)), 'richtig-lang-1')).geheim).toEqual(g);
    await expect(oeffnen(h, 'falsch')).rejects.toThrow('Passwort falsch');
  }, 20000);
  it('fremde Dateien werden abgewiesen', () => { expect(() => pruefeHuelle('{}')).toThrow(); expect(() => pruefeHuelle('abc')).toThrow(); });
  it('alte Daten werden ergänzt, Nutzerwerte bleiben', () => { const f = beispiel() as any; delete f.annahmen.bauzins; f.plan.kinder = []; const e = ergaenze(f); expect(e.annahmen.bauzins).toBe(3.8); expect(e.plan.kinder).toEqual([]); expect(e.ich.brutto).toBe(68000); });
});
describe('Marktdaten', () => {
  it('EZB-CSV', () => expect(lies('KEY,TIME_PERIOD,OBS_VALUE\nx,2026-02,3.9\nx,2026-01,3.8\nx,2026-03,\n')).toEqual([['2026-01', 3.8], ['2026-02', 3.9]]));
  it('Ausdünnen behält die neuesten Werte', () => { const w = Array.from({ length: 300 }, (_, i) => [new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10), i]); const d = duenne(w); expect(d.at(-1)).toEqual(w.at(-1)); expect(d.length).toBeLessThan(35); });
});
