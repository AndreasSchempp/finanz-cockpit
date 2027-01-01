import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import type { Finanzen, Sicht } from '../core/typen';
import { beispiel, leer } from '../core/beispiel';
import { fortschreiben, merken } from '../core/fortschreibung';
import { heute } from '../core/zeit';
import { laden, loeschen, oeffnen, pruefeHuelle, schluessel, speichern, verschluesseln, type Geheim, type Huelle, type Schluessel } from '../daten/tresor';
import { Text, Wahl } from './bausteine';
import { Mehr } from './Mehr';
import { Depot, Haus, Start, Vermoegen, Zukunft, type Seite } from './seiten';
const NAV: [Seite, string, ReactNode][] = [
  ['start', 'Start', <path d="M4 11l8-7 8 7v9h-5v-6H9v6H4z" />], ['vermoegen', 'Vermögen', <path d="M12 3l9 5-9 5-9-5zM3 12.5l9 5 9-5M3 17l9 5 9-5" />], ['haus', 'Haus', <path d="M5 20V7l7-4 7 4v13M3 20h18M10 20v-5h4v5M9 10h.01M15 10h.01" />],
  ['depot', 'Depot', <path d="M4 20h16M7 16v-5M12 16V5M17 16V9" />], ['zukunft', 'Zukunft', <path d="M3 17l6-6 4 4 8-9M15 6h6v6" />], ['mehr', 'Mehr', <path d="M5 12h.01M12 12h.01M19 12h.01" strokeWidth="3.5" />],
];
function Tor({ huelle, offen }: { huelle: Huelle | null; offen: (g: Geheim, s: Schluessel, neu: boolean) => Promise<void> }) {
  const [p, sP] = useState(''), [p2, sP2] = useState(''), [e, sE] = useState(''), [l, sL] = useState(false), [datei, sD] = useState<Huelle | null>(null), inp = useRef<HTMLInputElement>(null), h = datei ?? huelle;
  const tu = async (f: () => Promise<void>) => { sL(true); sE(''); try { await f(); } catch (x) { sE(x instanceof Error ? x.message : 'Das hat nicht geklappt.'); sL(false); } };
  const lege = (f: () => Finanzen) => tu(async () => { if (p.length < 10) throw new Error('Das Passwort braucht mindestens 10 Zeichen.'); if (p !== p2) throw new Error('Die Passwörter sind nicht gleich.'); await offen({ finanzen: f(), claudeKey: '', kursKey: '' }, await schluessel(p), true); });
  const auf = () => tu(async () => { const x = await oeffnen(h!, p); await offen(x.geheim, x.s, !!datei); });
  const wahl = <><input ref={inp} hidden type="file" onChange={async ev => { try { const t = await ev.target.files?.[0]?.text(); if (t) { if (huelle && !confirm('Dieses Backup ersetzt beim Öffnen die Daten auf diesem Gerät. Fortfahren?')) return; sD(pruefeHuelle(t)); sE(''); sP(''); } } catch (x) { sE((x as Error).message); } }} /><button type="button" className="textknopf" onClick={() => inp.current?.click()}>Backup-Datei öffnen</button></>;
  return <main className="tor"><h1>Finanz-Cockpit</h1>{h ? <form onSubmit={ev => { ev.preventDefault(); void auf(); }}><p className="leise">{datei ? 'Gib das Passwort dieses Backups ein.' : 'Gib dein Passwort ein, um deine Daten zu öffnen.'}</p><Text art="password" name="Passwort" wert={p} setze={sP} /><button className="knopf haupt" disabled={l || !p}>{l ? 'Öffne …' : 'Öffnen'}</button></form>
    : <form onSubmit={ev => { ev.preventDefault(); void lege(leer); }}><p>Deine Daten bleiben verschlüsselt auf diesem Gerät. Wähle dafür ein Passwort.</p><Text art="password" name="Passwort, mindestens 10 Zeichen" wert={p} setze={sP} /><div style={{ height: 10 }} /><Text art="password" name="Passwort wiederholen" wert={p2} setze={sP2} /><p className="meldung">Schreib dir das Passwort auf. Es lässt sich nicht zurücksetzen.</p><button className="knopf haupt" disabled={l}>{l ? 'Richte ein …' : 'Mit eigenen Daten starten'}</button><button type="button" className="knopf" disabled={l} onClick={() => lege(beispiel)}>Mit Beispieldaten ausprobieren</button></form>}
    {e && <p className="fehler" role="alert">{e}</p>}{wahl}</main>;
}
export function App() {
  const [huelle, sH] = useState<Huelle | null | undefined>(undefined), [g, sG] = useState<Geheim | null>(null), [seite, sS] = useState<Seite>('start'), [sicht, sSicht] = useState<Sicht>('gemeinsam'), [fehler, sF] = useState('');
  const key = useRef<Schluessel | null>(null), akt = useRef<Geheim | null>(null), dreckig = useRef(false), kette = useRef<Promise<void>>(Promise.resolve()); akt.current = g;
  useEffect(() => { laden().then(h => sH(h ?? null), () => { sH(null); sF('Der Speicher dieses Browsers ist nicht verfügbar. Private Fenster funktionieren nicht.'); }); }, []);
  // Speichervorgänge laufen nacheinander, damit ein älterer Stand nie einen neueren überschreibt.
  const sichern = useCallback(() => {
    if (!dreckig.current || !akt.current || !key.current) return kette.current;
    const x = akt.current, k = key.current; dreckig.current = false;
    kette.current = kette.current.then(async () => { const h = await verschluesseln(x, k); await speichern(h); sH(h); sF(''); }).catch(() => { dreckig.current = true; sF('Speichern fehlgeschlagen. Erstelle ein Backup und prüfe den Gerätespeicher.'); });
    return kette.current;
  }, []);
  useEffect(() => { if (!g || !dreckig.current) return; const t = setTimeout(sichern, 400); return () => clearTimeout(t); }, [g, sichern]);
  const sperren = useCallback(async () => { await sichern(); if (dreckig.current) return; key.current = null; sG(null); sS('start'); }, [sichern]);
  useEffect(() => { let weg = 0; const f = () => { if (document.hidden) { weg = Date.now(); void sichern(); } else if (weg && Date.now() - weg > 300_000) void sperren(); }; document.addEventListener('visibilitychange', f); return () => document.removeEventListener('visibilitychange', f); }, [sichern, sperren]);
  const aendere = useCallback((u: (g: Geheim) => Geheim) => { dreckig.current = true; sG(x => x && u(x)); }, []);
  const setze = useCallback((u: (f: Finanzen) => Finanzen) => aendere(x => ({ ...x, finanzen: merken(u(x.finanzen), heute()) })), [aendere]);
  if (huelle === undefined) return null;
  if (!g) return <>{fehler && <p className="meldung fehler">{fehler}</p>}<Tor key={huelle ? 'auf' : 'neu'} huelle={huelle} offen={async (x, s, neu) => { const n = { ...x, finanzen: merken(fortschreiben(x.finanzen, heute()), heute()) }; if (neu) { const h = await verschluesseln(n, s); await speichern(h); sH(h); } key.current = s; dreckig.current = !neu; void navigator.storage?.persist?.(); sG(n); }} /></>;
  const gehe = (s: Seite) => { sS(s); scrollTo(0, 0); }, p = { f: g.finanzen, setze, sicht, gehe };
  const backup = async () => {
    const d = new Date().toISOString(), x = { ...akt.current!, finanzen: { ...akt.current!.finanzen, letztesBackup: d } }, h = await verschluesseln(x, key.current!);
    const a = document.createElement('a'), u = URL.createObjectURL(new Blob([JSON.stringify(h)], { type: 'application/json' })); a.href = u; a.download = `finanz-cockpit-${d.slice(0, 10)}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(u), 10000); setze(f => ({ ...f, letztesBackup: d }));
  };
  return <div className="app"><header className="kopf"><h1>{NAV.find(n => n[0] === seite)![1]}</h1>{['start', 'vermoegen', 'zukunft'].includes(seite) && <Wahl name="Sicht" wert={sicht} setze={sSicht} optionen={[['gemeinsam', 'Gemeinsam'], ['ich', 'Mein Anteil']]} />}</header>
    <main>{fehler && <p className="meldung fehler" role="alert">{fehler}</p>}{seite === 'start' ? <Start {...p} /> : seite === 'vermoegen' ? <Vermoegen {...p} /> : seite === 'haus' ? <Haus {...p} /> : seite === 'depot' ? <Depot {...p} /> : seite === 'zukunft' ? <Zukunft {...p} /> : <Mehr g={g} setze={setze} setzeKey={x => aendere(y => ({ ...y, ...x }))} backup={backup} sperren={sperren} loesche={async () => { dreckig.current = false; await kette.current; await loeschen(); key.current = null; sH(null); sG(null); sS('start'); }} />}</main>
    <nav className="nav" aria-label="Hauptmenü"><div>{NAV.map(([s, n, i]) => <button key={s} aria-current={s === seite ? 'page' : undefined} onClick={() => gehe(s)}><svg viewBox="0 0 24 24" aria-hidden="true">{i}</svg>{n}</button>)}</div></nav></div>;
}
