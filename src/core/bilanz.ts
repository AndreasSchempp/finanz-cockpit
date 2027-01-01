import type { Finanzen, Sicht } from './typen';
import { wert } from './depot';
/** Anteil einer Sicht an einem Posten: gemeinsam = 100 %, ich = eingetragener Anteil. */
export const q = (s: Sicht, anteilIch: number) => s === 'gemeinsam' ? 1 : anteilIch / 100;
export interface Posten { id: string; name: string; wert: number }
export interface Bilanz { aktiva: Posten[]; passiva: Posten[]; vermoegen: number; schulden: number; netto: number; liquide: number; gebunden: number }
/** Vermögensbilanz zum heutigen Stand. Erbe und mögliche Pflegekosten zählen bewusst nicht mit. */
export function bilanz(f: Finanzen, s: Sicht): Bilanz {
  const sum = <T,>(l: T[], g: (x: T) => number) => l.reduce((a, x) => a + g(x), 0);
  const etf = sum(f.positionen, p => wert(p) * q(s, p.anteilIch)), konten = sum(f.konten, k => k.saldo * q(s, k.anteilIch));
  const avd = f.ich.avd.wert + (s === 'gemeinsam' ? f.partnerin.avd.wert : 0);
  const aktiva = [
    { id: 'haus', name: 'Immobilie', wert: f.immobilie.wert * q(s, f.immobilie.anteilIch) },
    { id: 'stellplatz', name: 'Stellplatz', wert: f.stellplatz.wert * q(s, f.stellplatz.anteilIch) },
    { id: 'etf', name: 'ETFs', wert: etf },
    { id: 'bauspar', name: 'Bauspar', wert: sum(f.bauspar, b => b.guthaben * q(s, b.anteilIch)) },
    { id: 'konten', name: 'Konten', wert: konten },
    { id: 'avd', name: 'Altersvorsorgedepot', wert: avd },
  ];
  const passiva = f.kredite.map(k => ({ id: k.id, name: k.name, wert: k.restschuld * q(s, k.anteilIch) }));
  const vermoegen = sum(aktiva, a => a.wert), schulden = sum(passiva, a => a.wert);
  return { aktiva, passiva, vermoegen, schulden, netto: vermoegen - schulden, liquide: etf + konten, gebunden: vermoegen - etf - konten };
}
