import { useEffect, useMemo, useRef, useState } from 'react';
import type { Finanzen } from '../core/typen';
import { anonymerAuszug } from '../core/anonym';
import { heute } from '../core/zeit';
import { klasseRaten, leseDatei, type ImportErgebnis } from '../daten/import';
import { ladeKurse, ladeMarkt, letzter, type Markt } from '../daten/markt';
import type { Geheim } from '../daten/tresor';
import { Auswahl, Karte, Linien, Text, Wahl } from './bausteine';
import { AnnahmenE } from './eingabe';
import { eur, mon, neu, tag } from './format';
interface M { g: Geheim; setze: (x: (f: Finanzen) => Finanzen) => void; setzeKey: (p: Partial<Geheim>) => void; backup: () => Promise<void>; sperren: () => void; loesche: () => Promise<void> }
type Teil = 'markt' | 'claude' | 'import' | 'daten';
export function Mehr(m: M) {
  const [t, sT] = useState<Teil>('markt');
  return <><div style={{ marginBottom: 14 }}><Wahl name="Bereich" wert={t} setze={sT} optionen={[['markt', 'Markt'], ['claude', 'Claude'], ['import', 'Import'], ['daten', 'Daten']]} /></div>{t === 'markt' ? <MarktT {...m} /> : t === 'claude' ? <ClaudeT {...m} /> : t === 'import' ? <ImportT {...m} /> : <DatenT {...m} />}</>;
}
function MarktT({ g, setze }: M) {
  const [d, sD] = useState<Markt | null>(null), [e, sE] = useState(''), [wahl, sW] = useState('bauzins10');
  useEffect(() => { ladeMarkt().then(sD, () => sE('Marktdaten sind gerade nicht erreichbar.')); }, []);
  const z = (x: number, ein: string) => x.toLocaleString('de-DE', { minimumFractionDigits: ein === '%' ? 2 : 0, maximumFractionDigits: ein === '%' ? 2 : 3 }) + (ein === '%' ? ' %' : '');
  const da = d?.reihen.filter(r => r.werte.length) ?? [], r = da.find(x => x.id === wahl) ?? da[0], bz = letzter(da.find(x => x.id === 'bauzins10'));
  const vor = (w: [string, number][]) => { const l = w.at(-1)!, ziel = `${+l[0].slice(0, 4) - 1}${l[0].slice(4)}`; return [...w].reverse().find(x => x[0] <= ziel); };
  return <>{e && <p className="meldung fehler">{e}</p>}{d && !da.length && <Karte titel="Noch keine Marktdaten" text="Der tägliche Abruf auf GitHub ist noch nicht gelaufen. Du kannst ihn dort unter „Actions“ mit „Run workflow“ einmal selbst starten." />}
    {r && <><Karte titel="Zinsen und Indikatoren" text={`Quelle: EZB. Abgerufen am ${tag(d!.stand ?? '')}. Tippe auf eine Zeile für den Verlauf.`}>{da.map(x => { const l = letzter(x)!, v = vor(x.werte); return <button key={x.id} className="hinweis" aria-pressed={x.id === r.id} onClick={() => sW(x.id)}><span style={{ flex: 1 }}><b>{x.name}</b><span className="leise">Stand {l[0].length === 7 ? mon(l[0]) : tag(l[0])}{v ? ` · vor einem Jahr ${z(v[1], x.einheit)}` : ''}</span></span><b className="zahl">{z(l[1], x.einheit)}</b></button>; })}
      {d!.fehler.length > 0 && <p className="leise">Nicht aktualisiert: {d!.fehler.join(', ')}. Hier gilt der letzte bekannte Stand.</p>}</Karte>
      {r.werte.length > 1 && <Karte titel={r.name} text={r.erklaerung}><Linien titel={r.name} x={r.werte.map(w => w[0].length === 7 ? mon(w[0]) : tag(w[0]))} serien={[{ name: r.name, farbe: 'var(--s1)', werte: r.werte.map(w => w[1]) }]} format={x => z(x, r.einheit)} tabelle={12} /></Karte>}
      {bz && <Karte titel="Für deine Planung übernehmen" text={`Die App rechnet mit ${z(g.finanzen.annahmen.bauzins, '%')} Bauzins. Der Marktdurchschnitt liegt bei ${z(bz[1], '%')}. Ein eigenes Angebot ist genauer.`}><button className="knopf" disabled={bz[1] === g.finanzen.annahmen.bauzins} onClick={() => setze(f => ({ ...f, annahmen: { ...f.annahmen, bauzins: bz[1] } }))}>{bz[1] === g.finanzen.annahmen.bauzins ? 'Ist übernommen' : 'Marktzins übernehmen'}</button></Karte>}</>}</>;
}
function ClaudeT({ g, setzeKey }: M) {
  const [frage, sF] = useState(''), [aus, sA] = useState(''), [l, sL] = useState(false), [e, sE] = useState(''), [kop, sK] = useState(false);
  const text = useMemo(() => `Anonymer Auszug aus meiner Finanzplanung:\n${JSON.stringify(anonymerAuszug(g.finanzen, heute()), null, 1)}${frage.trim() ? `\n\nMeine Frage: ${frage.trim()}` : ''}`, [g.finanzen, frage]);
  const los = async () => { sL(true); sE(''); sA(''); try { const c = await import('../daten/claude'); sA(await c.analysiere(g.claudeKey, text, t => sA(x => x + t))); } catch (x) { sE(x instanceof Error ? x.message : 'Unbekannter Fehler'); } finally { sL(false); } };
  return <><Karte titel="Analyse mit Claude" text="Gesendet wird nur der Text unten: Prozentwerte, Zinssätze und Zeitabstände. Keine Euro-Beträge, Namen oder ISINs."><Text breit name="Deine Frage (freiwillig)" wert={frage} setze={sF} hilfe="Die Frage wird so gesendet, wie du sie schreibst. Nenne hier keine persönlichen Daten." />
    <details><summary>Genau das wird gesendet</summary><pre>{text}</pre></details><div className="reihe"><button className="knopf haupt" disabled={l || !g.claudeKey} onClick={los}>{l ? 'Claude analysiert …' : 'Jetzt senden und auswerten'}</button><button className="knopf" onClick={async () => { const { ANWEISUNG } = await import('../daten/claude'); await navigator.clipboard.writeText(`${ANWEISUNG}\n\n${text}`); sK(true); setTimeout(() => sK(false), 2500); }}>{kop ? 'Kopiert' : 'Text kopieren'}</button></div>{!g.claudeKey && <p className="leise" style={{ marginTop: 10 }}>Ohne Schlüssel kannst du den Text kopieren und in deine Claude-App einfügen.</p>}{e && <p className="fehler" role="alert">{e}</p>}</Karte>
    {aus && <Karte titel="Antwort">{aus.split('\n').map((z, i) => /^#+ /.test(z) ? <h3 key={i}>{z.replace(/^#+ /, '')}</h3> : z.trim() ? <p key={i} style={{ margin: '0 0 8px' }}>{z.replace(/^[-*] /, '• ').split('**').map((t, k) => k % 2 ? <b key={k}>{t}</b> : t)}</p> : null)}</Karte>}
    <Karte titel="API-Schlüssel" text="Erstelle ihn in der Claude Console (platform.claude.com). Die Nutzung wird dort getrennt von deinem Claude-Abo abgerechnet. Setze ein Ausgabenlimit. Anthropic speichert Anfragen bei diesem Modell 30 Tage."><Text breit art="password" name="Claude-API-Schlüssel" wert={g.claudeKey} setze={x => setzeKey({ claudeKey: x.trim() })} hilfe="Liegt verschlüsselt auf diesem Gerät und in deinen Backups." /></Karte></>;
}
function ImportT({ g, setze, setzeKey }: M) {
  const [r, sR] = useState<(ImportErgebnis & { datei: string }) | null>(null), [e, sE] = useState(''), [depot, sD] = useState<'Scalable' | 'Comdirect' | 'Anderes'>('Scalable'), [konto, sK] = useState(''), [art, sArt] = useState<'dazu' | 'ersetzen'>('ersetzen'), [ok, sOk] = useState(''), [st, sSt] = useState(''), inp = useRef<HTMLInputElement>(null);
  const lies = async (d?: File) => { if (!d) return; sE(''); sOk(''); sR(null); try { const x = await leseDatei(d); sR({ ...x, datei: d.name }); sArt(x.positionen.some(p => p.art !== 'bestand') ? 'dazu' : 'ersetzen'); } catch { sE('Die Datei konnte nicht gelesen werden.'); } if (inp.current) inp.current.value = ''; };
  const nimm = () => { if (!r) return; setze(f => {
    let pos = [...f.positionen];
    for (const p of r.positionen) {
      const i = pos.findIndex(x => x.isin === p.isin && x.depot === depot), a = pos[i], datum = p.datum || new Date().toISOString().slice(0, 10), klasse = a?.klasse ?? klasseRaten(p.name);
      let stueck = p.stueck, einstand = p.einstand || a?.einstand || p.kurs;
      if (art === 'dazu' && a) { stueck = p.art === 'verkauf' ? Math.max(0, a.stueck - p.stueck) : a.stueck + p.stueck; einstand = p.art === 'verkauf' ? a.einstand : stueck ? (a.stueck * a.einstand + p.stueck * (p.einstand || p.kurs)) / stueck : 0; }
      else if (art === 'dazu' && p.art === 'verkauf') continue;
      const kursNeu = p.kurs > 0 && (!a || datum >= a.kursDatum);
      const n = { id: a?.id ?? neu(), isin: p.isin, name: a?.name || p.name, klasse, stueck, einstand, kurs: kursNeu ? p.kurs : a?.kurs ?? 0, kursDatum: kursNeu ? datum : a?.kursDatum ?? '', ticker: a?.ticker ?? '', depot, aktienfonds: a?.aktienfonds ?? klasse.startsWith('aktien'), anteilIch: a?.anteilIch ?? 100 };
      if (i >= 0) pos[i] = n; else pos.push(n);
    }
    return { ...f, positionen: pos, konten: r.kontostand !== null && konto ? f.konten.map(k => k.id === konto ? { ...k, saldo: r.kontostand! } : k) : f.konten };
  }); sOk('Übernommen. Prüfe die Werte kurz im Depot.'); sR(null); };
  return <><Karte titel="Datei einlesen" text="CSV oder PDF von Scalable, Comdirect oder anderen. Die Datei wird nur auf deinem Gerät gelesen."><Wahl name="Depot" wert={depot} setze={sD} optionen={[['Scalable', 'Scalable'], ['Comdirect', 'Comdirect'], ['Anderes', 'Anderes']]} /><input ref={inp} hidden type="file" accept=".csv,.txt,.pdf,text/csv,application/pdf" onChange={e => lies(e.target.files?.[0])} /><button className="knopf haupt" style={{ marginTop: 12 }} onClick={() => inp.current?.click()}>Datei auswählen</button>{e && <p className="fehler" role="alert">{e}</p>}{ok && <p className="ok" role="status">✓ {ok}</p>}</Karte>
    {r && <Karte titel="Bitte prüfen" text={r.hinweis || r.datei}>{r.positionen.map((p, i) => <div className="zeile" key={p.isin + i}><span>{p.name}<br /><span className="leise">{p.isin} · {p.art === 'bestand' ? 'Bestand' : p.art === 'kauf' ? 'Kauf' : 'Verkauf'} · {tag(p.datum)}</span></span><span className="zahl">{p.stueck.toLocaleString('de-DE', { maximumFractionDigits: 6 })} Stück<br /><span className="leise">zu {eur(p.kurs, 2)}</span></span></div>)}
      {r.positionen.length > 0 && <><p className="leise" style={{ margin: '12px 0 4px' }}>Stückzahl im Depot:</p><Wahl name="Übernahmeart" wert={art} setze={sArt} optionen={[['ersetzen', 'Ersetzen'], ['dazu', 'Dazurechnen']]} /></>}
      {r.kontostand !== null && (g.finanzen.konten.length ? <Auswahl breit name={`Kontostand ${eur(r.kontostand, 2)} übernehmen für`} wert={konto} setze={sK} optionen={{ '': 'Nicht übernehmen', ...Object.fromEntries(g.finanzen.konten.map(k => [k.id, k.name])) }} /> : <p className="leise">Kontostand {eur(r.kontostand, 2)} gefunden. Lege zuerst unter Vermögen ein Konto an.</p>)}
      <div className="reihe" style={{ marginTop: 14 }}><button className="knopf haupt" disabled={!r.positionen.length && !konto} onClick={nimm}>Übernehmen</button><button className="knopf" onClick={() => sR(null)}>Verwerfen</button></div></Karte>}
    <Karte titel="ETF-Kurse abrufen" text="Freiwillig, über Alpha Vantage mit kostenlosem Schlüssel (25 Abrufe pro Tag). Der Anbieter sieht dabei deine ETF-Kürzel, aber keine Stückzahlen oder Beträge."><Text breit art="password" name="Alpha-Vantage-Schlüssel" wert={g.kursKey} setze={x => setzeKey({ kursKey: x.trim() })} /><button className="knopf" style={{ marginTop: 12 }} disabled={!g.kursKey || !!st || !g.finanzen.positionen.some(p => p.ticker)} onClick={async () => { const x = await ladeKurse(g.finanzen, g.kursKey, sSt); setze(f => ({ ...f, positionen: f.positionen.map(p => { const k = x.kurse.get(p.ticker.trim().toUpperCase()); return k ? { ...p, kurs: k.kurs, kursDatum: k.datum } : p; }) })); sSt(''); sE(x.fehler.join(' · ')); sOk(x.kurse.size ? `${x.kurse.size} Kurse aktualisiert.` : ''); }}>{st || 'Kurse jetzt abrufen'}</button>{!g.finanzen.positionen.some(p => p.ticker) && <p className="leise" style={{ marginTop: 8 }}>Trage dafür im Depot bei deinen ETFs ein Kürzel ein. Kurse müssen in Euro notieren.</p>}</Karte></>;
}
function DatenT({ g, setze, backup, sperren, loesche }: M) {
  const [e, sE] = useState('');
  return <><Karte titel="Backup" text={g.finanzen.letztesBackup ? `Letztes Backup: ${tag(g.finanzen.letztesBackup)}` : 'Du hast noch kein Backup erstellt.'}><p className="leise">Die Datei ist mit deinem Passwort verschlüsselt. Ohne Passwort kann sie niemand öffnen, auch du nicht.</p><button className="knopf haupt" onClick={() => backup().catch(() => sE('Backup konnte nicht erstellt werden.'))}>Backup speichern</button>{e && <p className="fehler">{e}</p>}</Karte><AnnahmenE f={g.finanzen} setze={setze} />
    <Karte titel="Sicherheit" text="Die App sperrt sich nach 5 Minuten im Hintergrund von selbst."><div className="reihe"><button className="knopf" onClick={sperren}>Jetzt sperren</button><button className="knopf gefahr" onClick={() => { if (confirm('Alle Daten auf diesem Gerät löschen? Ohne Backup sind sie endgültig weg.')) void loesche(); }}>Alle Daten löschen</button></div></Karte><p className="leise">Die App ersetzt keine Steuer-, Rechts- oder Finanzberatung.</p></>;
}
