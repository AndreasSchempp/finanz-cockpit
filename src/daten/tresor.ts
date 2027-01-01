/** Verschlüsselter Speicher: PBKDF2-SHA256 → AES-256-GCM, abgelegt in IndexedDB. Das Passwort wird nie gespeichert. */
import type { Finanzen } from '../core/typen';
import { leer } from '../core/beispiel';
const RUNDEN = 600_000;
export interface Geheim { finanzen: Finanzen; claudeKey: string; kursKey: string }
export interface Huelle { format: 'finanz-cockpit'; version: 1; runden: number; salz: string; iv: string; daten: string }
const b64 = (b: Uint8Array) => { let s = ''; for (const x of b) s += String.fromCharCode(x); return btoa(s); };
const un64 = (s: string) => Uint8Array.from(atob(s), c => c.charCodeAt(0));
export interface Schluessel { key: CryptoKey; salz: string; runden: number }

export async function schluessel(passwort: string, salz = b64(crypto.getRandomValues(new Uint8Array(16))), runden = RUNDEN): Promise<Schluessel> {
  const roh = await crypto.subtle.importKey('raw', new TextEncoder().encode(passwort.normalize('NFKC')), 'PBKDF2', false, ['deriveKey']);
  const key = await crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: un64(salz), iterations: runden }, roh, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  return { key, salz, runden };
}
export async function verschluesseln(g: Geheim, s: Schluessel): Promise<Huelle> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const d = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, s.key, new TextEncoder().encode(JSON.stringify(g)));
  return { format: 'finanz-cockpit', version: 1, runden: s.runden, salz: s.salz, iv: b64(iv), daten: b64(new Uint8Array(d)) };
}
export async function oeffnen(h: Huelle, passwort: string): Promise<{ geheim: Geheim; s: Schluessel }> {
  const s = await schluessel(passwort, h.salz, h.runden);
  let klar: ArrayBuffer;
  try { klar = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: un64(h.iv) }, s.key, un64(h.daten)); } catch { throw new Error('Passwort falsch oder Datei beschädigt.'); }
  const g = JSON.parse(new TextDecoder().decode(klar)) as Geheim;
  return { geheim: { ...g, finanzen: ergaenze(g.finanzen) }, s };
}
/** Neue Felder späterer App-Versionen mit Standardwerten auffüllen. */
export function ergaenze(f: Finanzen): Finanzen {
  const tief = (a: unknown, b: unknown): unknown => {
    if (b === undefined) return a;
    if (a && b && typeof a === 'object' && typeof b === 'object' && !Array.isArray(a) && !Array.isArray(b)) {
      const r: Record<string, unknown> = { ...b as object };
      for (const k of Object.keys(a)) r[k] = tief((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k]);
      return r;
    }
    return b;
  };
  return tief(leer(), f) as Finanzen;
}
export function pruefeHuelle(t: string): Huelle {
  let h: Huelle; try { h = JSON.parse(t); } catch { throw new Error('Das ist keine Backup-Datei.'); }
  if (h?.format !== 'finanz-cockpit' || h.version !== 1 || !h.salz || !h.iv || !h.daten || !(h.runden >= 100_000 && h.runden <= 5_000_000)) throw new Error('Das ist keine gültige Backup-Datei.');
  return h;
}
function db<T>(modus: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return new Promise((ja, nein) => {
    const o = indexedDB.open('finanz-cockpit', 1);
    o.onupgradeneeded = () => o.result.createObjectStore('tresor');
    o.onerror = () => nein(o.error);
    o.onsuccess = () => {
      const t = o.result.transaction('tresor', modus), r = f(t.objectStore('tresor'));
      t.oncomplete = () => { o.result.close(); ja(r.result); }; t.onerror = t.onabort = () => { o.result.close(); nein(t.error); };
    };
  });
}
export const laden = () => db<Huelle | undefined>('readonly', s => s.get('huelle'));
export const speichern = (h: Huelle) => db('readwrite', s => s.put(h, 'huelle'));
export const loeschen = () => db('readwrite', s => s.delete('huelle'));
