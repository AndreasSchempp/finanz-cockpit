import type { Monat } from './typen';
/** Monat als fortlaufende Zahl, damit man einfach rechnen kann. */
export const mi = (m: Monat): number => { const [j, mo] = m.split('-').map(Number); return j * 12 + mo - 1; };
export const im = (i: number): Monat => `${Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, '0')}`;
export const jahrVon = (i: number): number => Math.floor(i / 12);
export const gueltig = (m: string): boolean => /^\d{4}-(0[1-9]|1[0-2])$/.test(m);
export const heute = (): Monat => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; };
