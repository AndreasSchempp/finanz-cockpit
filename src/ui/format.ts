import type { Monat } from '../core/typen';
import { im } from '../core/zeit';
export const eur = (x: number, s = 0) => (Math.abs(x) < 0.5 * 10 ** -s ? 0 : x).toLocaleString('de-DE', { minimumFractionDigits: s, maximumFractionDigits: s }) + ' €';
export const kurz = (x: number) => Math.abs(x) >= 1e6 ? (x / 1e6).toLocaleString('de-DE', { maximumFractionDigits: 2 }) + ' Mio.' : Math.abs(x) >= 1000 ? Math.round(x / 1000).toLocaleString('de-DE') + ' Tsd.' : Math.round(x).toLocaleString('de-DE');
export const pz = (x: number, s = 1) => x.toLocaleString('de-DE', { minimumFractionDigits: s, maximumFractionDigits: s }) + ' %';
export const mon = (m: Monat | number) => { const [j, x] = (typeof m === 'number' ? im(m) : m).split('-'); return `${x}/${j}`; };
export const tag = (d: string) => d ? d.slice(0, 10).split('-').reverse().join('.') : 'ohne Datum';
export const neu = () => crypto.randomUUID();
