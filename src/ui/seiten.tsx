import { useMemo, useState } from 'react';
import type { Elternzeit, Finanzen, Sicht, Strategie } from '../core/typen';
import { STRATEGIEN } from '../core/typen';
import { P } from '../core/parameter';
import { bilanz } from '../core/bilanz';
import { hinweise, type Hinweis } from '../core/hinweise';
import { hauptkredit, prognose, real, verheiratetIn, type Prognose, type Szenario } from '../core/prognose';
import { abloesung } from '../core/kredit';
import { vergleiche } from '../core/haus';
import { rebalancing, vorabpauschale } from '../core/depot';
import { avdGegenEtf, avdZulage } from '../core/avd';
import { nettoHaushalt } from '../core/steuer';
import { absicherung } from '../core/schutz';
import { AUFTEILUNG } from '../core/familie';
import { heute, im, jahrVon, mi } from '../core/zeit';
import { Karte, Linien, Stapel, Wahl, Zahl } from './bausteine';
import { BausparE, HausE, KontenE, KrediteE, PersonenE, PlanE, PositionenE, StellplatzE, ZieleE, type E } from './eingabe';
import { eur, kurz, mon, neu, pz } from './format';
export type Seite = 'start' | 'vermoegen' | 'haus' | 'depot' | 'zukunft' | 'mehr';
export interface S extends E { sicht: Sicht; gehe: (s: Seite) => void }
const FARBEN: Record<string, string> = { haus: 'var(--s1)', stellplatz: 'var(--s2)', etf: 'var(--s3)', bauspar: 'var(--s4)', konten: 'var(--s5)', avd: 'var(--s6)' };
const SYM = { kritisch: '!', warnung: '!', info: 'i', gut: '✓' }, STUFE = { kritisch: 'Dringend', warnung: 'Achtung', info: 'Info', gut: 'In Ordnung' };
const HinweisZ = ({ h, gehe }: { h: Hinweis; gehe: S['gehe'] }) => <button className="hinweis" onClick={() => gehe(h.ziel)}><span className={'sym ' + h.stufe} role="img" aria-label={STUFE[h.stufe]}>{SYM[h.stufe]}</span><span><b>{h.titel}</b><span className="leise">{h.text}</span></span></button>;
const leerText = (gehe: S['gehe'], t: string) => <Karte titel="Noch keine Daten" text={t}><button className="knopf haupt" onClick={() => gehe('vermoegen')}>Daten eintragen</button></Karte>;

export function Start({ f, sicht, gehe }: S) {
  const T = heute(), b = bilanz(f, sicht), [alle, sAlle] = useState(false);
  const h = useMemo(() => hinweise(f, T), [f, T]), p = useMemo(() => prognose(f, sicht, T, 40), [f, sicht, T]), pg = useMemo(() => prognose(f, 'gemeinsam', T, 12), [f, T]);
  const k = hauptkredit(f);
  if (!b.vermoegen && !b.schulden && !f.ich.brutto) return leerText(gehe, 'Trage zuerst Einkommen, Haus, Kredit und Depot ein. Danach siehst du hier dein Nettovermögen und deine nächsten Schritte.');
  const v = f.verlauf, letzte = v.length > 1 ? v.at(-1)![sicht] - v.at(-2)![sicht] : null;
  const am = k ? Math.max(mi(T), mi(k.zinsbindungEnde)) : 0, um = pg.monate.find(m => m.m === am), fenster = pg.monate.filter(m => k && Math.abs(m.m - am) <= 12);
  const tief = fenster.length ? Math.min(...fenster.map(m => m.konto)) : 0, last = um && um.einkommen ? um.kreditrate / um.einkommen * 100 : 0;
  const ampel = tief < 0 || last > 45 ? 'kritisch' : tief < pg.reserve || last > 35 ? 'warnung' : 'gut';
  return <>
    <Karte><p className="leise" style={{ margin: 0 }}>{sicht === 'ich' ? 'Dein Nettovermögen' : 'Euer Nettovermögen'}</p><div className="gross zahl">{eur(b.netto)}</div>
      {letzte !== null && <p className="leise">{letzte >= 0 ? '+' : '−'}{eur(Math.abs(letzte))} seit {mon(v.at(-2)!.monat)}</p>}
      <Stapel teile={b.aktiva.map(a => ({ name: a.name, wert: a.wert, farbe: FARBEN[a.id], text: eur(a.wert) }))} /><div className="zeile"><span>Schulden</span><span className="zahl">−{eur(b.schulden)}</span></div>
      {v.length > 2 && <><h3>Bisherige Entwicklung</h3><Linien titel="Nettovermögen" x={v.map(x => mon(x.monat))} serien={[{ name: 'Nettovermögen', farbe: 'var(--s1)', werte: v.map(x => x[sicht]) }]} format={kurz} tabelle={1} hoehe={170} /></>}</Karte>
    <Karte titel="Was jetzt zu tun ist">{(alle ? h : h.slice(0, 4)).map(x => <HinweisZ key={x.id} h={x} gehe={gehe} />)}{h.length > 4 && <button className="textknopf" onClick={() => sAlle(!alle)}>{alle ? 'Weniger zeigen' : `Alle ${h.length} zeigen`}</button>}</Karte>
    {k && um && <Karte titel={`Reicht es ${jahrVon(am)}?`}><div className="hinweis"><span className={'sym ' + ampel} role="img" aria-label={STUFE[ampel]}>{SYM[ampel]}</span><span><b>{ampel === 'gut' ? 'Ja, nach heutigem Plan' : ampel === 'warnung' ? 'Ja, aber mit wenig Puffer' : 'Nein, der Plan geht nicht auf'}</b><span className="leise">Ganzer Haushalt, Strategie „{STRATEGIEN[f.annahmen.strategie]}“, mit {f.plan.kinder.length || 'keinen'} {f.plan.kinder.length === 1 ? 'Kind' : 'Kindern'}</span></span></div>
      <div className="kacheln"><div><span className="leise">Schulden danach</span><strong className="zahl">{eur(um.schulden)}</strong></div><div><span className="leise">Rate / Nettoeinkommen</span><strong className="zahl">{eur(um.kreditrate)} / {pz(last, 0)}</strong></div><div><span className="leise">Tiefster Kontostand ±1 Jahr</span><strong className="zahl">{eur(tief)}</strong></div></div><button className="textknopf" onClick={() => gehe('haus')}>Wege vergleichen</button></Karte>}
    <Karte titel="Wann bin ich frei?"><div className="kacheln"><div><span className="leise">Schuldenfrei</span><strong>{p.schuldenfrei !== null ? mon(p.schuldenfrei) : k ? 'nicht in 40 Jahren' : 'bereits heute'}</strong></div><div><span className="leise">Finanziell unabhängig</span><strong>{p.frei !== null ? mon(p.frei) : 'nicht in 40 Jahren'}</strong></div></div>
      <p className="leise">Unabhängig heißt: {pz(f.annahmen.entnahme)} Entnahme pro Jahr aus ETFs und Konten deckt alle Ausgaben samt Kreditrate. Gesetzliche Rente und Altersvorsorgedepot sind nicht eingerechnet.</p></Karte></>;
}

export function Vermoegen(e: S) {
  const b = bilanz(e.f, e.sicht);
  return <><Karte titel="Überblick"><div className="kacheln"><div><span className="leise">Schnell verfügbar</span><strong className="zahl">{eur(b.liquide)}</strong></div><div><span className="leise">Gebunden</span><strong className="zahl">{eur(b.gebunden)}</strong></div><div><span className="leise">Schulden</span><strong className="zahl">{eur(b.schulden)}</strong></div></div><p className="leise">Änderungen werden sofort verschlüsselt auf diesem Gerät gespeichert.</p></Karte>
    <PersonenE {...e} /><HausE {...e} /><KrediteE {...e} /><BausparE {...e} /><StellplatzE {...e} /><KontenE {...e} /><Karte titel="ETFs und Depot" text="ETFs, Sparrate und Altersvorsorgedepot pflegst du im Depot."><button className="knopf" onClick={() => e.gehe('depot')}>Zum Depot</button></Karte></>;
}

export function Haus({ f, setze, gehe }: S) {
  const T = heute(), k = hauptkredit(f), a = f.annahmen, [d, sD] = useState(0);
  const s = (p: Partial<Finanzen['annahmen']>) => setze(f => ({ ...f, annahmen: { ...f.annahmen, ...p } }));
  const v = useMemo(() => k ? vergleiche(k, f.bauspar, a, T, d) : null, [f, d, T]);
  const kurve = useMemo(() => { if (!k) return null; const x = Array.from({ length: 21 }, (_, i) => -2 + i * 0.25).filter(z => a.bauzins + z >= 0.25); return { x, r: x.map(z => vergleiche(k, f.bauspar, a, T, z).varianten) }; }, [f, T]);
  if (!k || !v || !kurve) return leerText(gehe, 'Trage deinen Immobilienkredit ein, dann vergleicht die App die Wege zur Anschlussfinanzierung.');
  const t = abloesung(k, T), max = Math.max(...v.varianten.map(x => x.zinsen), 1), best = v.varianten.reduce((x, y) => y.zinsen < x.zinsen && y.id !== 'sondertilgung' ? y : x, v.varianten[0]);
  const FV: Record<string, string> = { abwarten: 'var(--s1)', forward: 'var(--s2)', bauspar: 'var(--s3)', bausparForward: 'var(--s4)' };
  return <>
    <Karte titel={`${k.name} bis ${mon(k.zinsbindungEnde)}`}><div className="kacheln"><div><span className="leise">Restschuld dann</span><strong className="zahl">{eur(v.restZumTermin)}</strong></div><div><span className="leise">Forward-Zins, geschätzt</span><strong className="zahl">{pz(v.forward, 2)}</strong></div><div><span className="leise">Forward möglich ab etwa</span><strong>{mi(t.forwardAb) <= mi(T) ? 'sofort' : mon(t.forwardAb)}</strong></div><div><span className="leise">Kündbar nach § 489 BGB ab</span><strong>{mon(t.kuendbar)}</strong></div></div>
      {!t.kuendigungFrueher && <p className="leise">Das Kündigungsrecht greift bei dir nicht vor dem Ende der Zinsbindung.</p>}
      {v.status.map(x => <p key={x.b.id} className={x.s.bereit ? 'ok' : 'fehler'}>{x.s.bereit ? '✓' : '!'} {x.b.name}: {x.s.grund}. Guthaben dann {eur(x.s.guthaben)}{x.s.bereit ? `, Darlehen bis ${eur(x.s.darlehen)}` : ''}.</p>)}</Karte>
    <Karte titel="Wege im Vergleich" text={`Zinskosten in den ersten ${a.zinsbindungNeu} Jahren nach dem Wechsel, bei ${eur(v.budget)} Monatsbudget. Das Bausparguthaben wird immer eingesetzt.`}>
      <p className="leise" style={{ margin: '0 0 6px' }}>Bauzins zum Wechsel, gegenüber heute ({pz(a.bauzins, 2)}):</p><Wahl name="Zinsszenario" wert={d} setze={sD} optionen={[[-1, '−1 %'], [0, 'gleich'], [1, '+1 %'], [2, '+2 %']]} />
      {v.varianten.map(x => <div key={x.id} style={{ margin: '14px 0' }}><div className="zeile" style={{ border: 0, padding: '0 0 4px' }}><span><b>{x.name}</b>{x === best && <span className="ok"> · am günstigsten</span>}<br /><span className="leise">{pz(x.zins, 2)}{x.bauspardarlehen > 0 ? ` + ${eur(x.bauspardarlehen)} Bauspardarlehen` : ''}{x.zusatzVorher ? ` · ${eur(x.zusatzVorher)} vorher zusätzlich gezahlt` : ''}</span></span><b className="zahl">{eur(x.zinsen)}</b></div><div className="balken"><i style={{ width: `${x.zinsen / max * 100}%` }} /></div></div>)}
      <div className="rolle"><table><thead><tr><th>Weg</th><th>Startrate</th><th>Schuld nach {a.zinsbindungNeu} J.</th><th>Schuldenfrei</th></tr></thead><tbody>{v.varianten.map(x => <tr key={x.id} className={x.id === a.strategie ? 'aktiv' : ''}><td>{x.name}</td><td className="zahl">{eur(x.rateStart)}</td><td className="zahl">{eur(x.restNach)}</td><td>{x.schuldenfreiMonate === null ? 'nie' : mon(mi(T) + v.vorlauf + x.schuldenfreiMonate)}</td></tr>)}</tbody></table></div>
      {v.varianten.some(x => x.rateStart > v.budget + 1) && <p className="meldung">Bei mindestens einem Weg liegt die Startrate über deinem Budget, weil das Bauspardarlehen schnell getilgt wird.</p>}</Karte>
    <Karte titel="Ab welchem Zins lohnt sich Forward?" text={`Steigt der Bauzins bis ${mon(k.zinsbindungEnde)} über ${pz(v.forward, 2)}, war Forward die bessere Wahl. Darunter ist Abwarten günstiger.`}>
      <Linien titel="Zinskosten je nach Bauzins zum Wechsel" x={kurve.x.map(z => pz(a.bauzins + z, 2))} tabelle={4} format={kurz} serien={(['abwarten', 'forward', 'bauspar', 'bausparForward'] as Strategie[]).filter(id => v.varianten.some(x => x.bauspardarlehen > 0) || !id.startsWith('bauspar')).map(id => ({ name: STRATEGIEN[id], farbe: FV[id], gestrichelt: id.includes('orward'), werte: kurve.r.map(r => r.find(x => x.id === id)!.zinsen) }))} /></Karte>
    <Karte titel="Damit rechnet die App"><div className="felder"><Zahl name="Bauzins heute" einheit="%" max={20} wert={a.bauzins} setze={bauzins => s({ bauzins })} hilfe="Aus einem aktuellen Angebot" /><Zahl name="Forward-Aufschlag" einheit="%/Mon." max={1} wert={a.forwardAufschlag} setze={forwardAufschlag => s({ forwardAufschlag })} /><Zahl name="Davon ohne Aufschlag" einheit="Monate" max={60} wert={a.forwardFreiMonate} setze={forwardFreiMonate => s({ forwardFreiMonate })} /><Zahl name="Neue Zinsbindung" einheit="Jahre" min={1} max={30} wert={a.zinsbindungNeu} setze={x => s({ zinsbindungNeu: Math.round(x) })} />
      <Zahl name="Neues Monatsbudget" wert={a.rateNeu} setze={rateNeu => s({ rateNeu })} hilfe="0 = heutige Rate" /><Zahl name="Sondertilgung testen" einheit="€/Jahr" wert={a.sondertilgungTest} setze={sondertilgungTest => s({ sondertilgungTest })} /></div><p className="leise" style={{ margin: '12px 0 4px' }}>Weg für alle Prognosen:</p>
      <div className="reihe">{(Object.keys(STRATEGIEN) as Strategie[]).map(x => <button key={x} className={'knopf' + (x === a.strategie ? ' haupt' : '')} aria-pressed={x === a.strategie} onClick={() => s({ strategie: x })}>{STRATEGIEN[x]}</button>)}</div></Karte></>;
}

function Avd({ f, setze, wer }: E & { wer: 'ich' | 'partnerin' }) {
  const p = f[wer], a = f.annahmen, T = heute(), j = jahrVon(mi(T)), eigen = p.avd.beitragMonat * 12, kz = p.kinderzulage ? f.plan.kinder.length : 0;
  const s = (x: Partial<typeof p.avd>) => setze(f => ({ ...f, [wer]: { ...f[wer], avd: { ...f[wer].avd, ...x } } }));
  const rechne = (eig: number, kinder: number) => {
    const z = avdZulage(eig, kinder), leer = { brutto: 0, elterngeld: 0, avdEigen: 0, avdZulage: 0 }, and = wer === 'ich' ? f.partnerin : f.ich;
    const n = nettoHaushalt({ a: { brutto: p.brutto, elterngeld: 0, avdEigen: eig, avdZulage: z.summe }, b: { ...leer, brutto: and.brutto }, verheiratet: verheiratetIn(f, j), kinder, betreuung: 0, kindergeldJahr: P.kindergeld[a.rechtsstand] * 12 * kinder, kirchensteuer: a.kirchensteuer });
    return { z, steuer: n.avdVorteilA };
  };
  const { z, steuer } = rechne(eigen, 0), jahre = Math.max(0, p.geburtsjahr + p.rentenalter - j), fehlt = Math.max(0, P.avd.stufe2 - eigen);
  const v = avdGegenEtf({ eigenJahr: eigen, zulageJahr: z.summe, steuervorteilJahr: steuer, jahre, rendite: a.renditeAktien, kosten: p.avd.kosten, steuersatzRente: a.steuersatzRente, kirchensteuer: a.kirchensteuer });
  return <div><h3>{wer === 'ich' ? 'Du' : p.name}</h3><div className="felder"><Zahl name="Beitrag" einheit="€/Mon." max={P.avd.einzahlungMax / 12} wert={p.avd.beitragMonat} setze={beitragMonat => s({ beitragMonat })} /><Zahl name="Heutiger Wert" wert={p.avd.wert} setze={wert => s({ wert })} /><Zahl name="Kosten" einheit="%/Jahr" max={5} wert={p.avd.kosten} setze={kosten => s({ kosten })} /></div>
    <div className="zeile"><span>Grundförderung genutzt</span><b className={fehlt > .5 ? '' : 'ok'}>{pz(Math.min(1, z.grund / 540) * 100, 0)}</b></div><div className="zeile"><span>Zulage vom Staat</span><span className="zahl">{eur(z.summe)}/Jahr</span></div><div className="zeile"><span>Zusätzliche Steuerersparnis</span><span className="zahl">{eur(steuer)}/Jahr</span></div>{kz > 0 && <div className="zeile"><span>Kinderzulage, sobald {kz === 1 ? 'das Kind' : 'beide Kinder'} da {kz === 1 ? 'ist' : 'sind'}</span><span className="zahl">+{eur(avdZulage(eigen, kz).kind)}/Jahr</span></div>}
    {eigen > 0 && jahre > 0 && <div className="zeile"><span>Nach Steuern in {jahre} Jahren<br /><span className="leise">ETF-Depot bei gleichem Aufwand: {eur(v.etfNetto)}</span></span><b className="zahl">{eur(v.avdNetto)}</b></div>}
    {fehlt > .5 && <button className="knopf" onClick={() => s({ beitragMonat: P.avd.stufe2 / 12 })}>Auf 150 € im Monat setzen</button>}{eigen > P.avd.stufe2 + .5 && <p className="leise">Über 1.800 € im Jahr gibt es keine Zulage mehr. Dieser Teil wird im Alter anders besteuert, der Vergleich hier ist dafür zu grob.</p>}</div>;
}
export function Depot(e: S) {
  const { f, setze } = e, r = useMemo(() => rebalancing(f), [f]), vp = vorabpauschale(f);
  return <>
    <Karte titel="Rebalancing" text="Bezieht sich auf deinen Anteil am Depot.">{r.summe > 0 ? <><div className="kacheln"><div><span className="leise">Depotwert</span><strong className="zahl">{eur(r.summe)}</strong></div><div><span className="leise">Status</span><strong>{!r.zielOk ? 'Ziele prüfen' : r.ausgeglichen ? 'Im Rahmen' : 'Abweichung'}</strong></div></div>
      {r.zeilen.map(z => <div key={z.klasse} style={{ margin: '14px 0' }}><div className="zeile" style={{ border: 0, padding: '0 0 5px' }}><span>{z.name}</span><span className="zahl">{pz(z.ist)} <span className="leise">· Ziel {pz(z.ziel, 0)}</span></span></div><div className="balken"><i style={{ width: `${Math.min(100, z.ist)}%` }} /><b style={{ left: `${Math.min(99.5, z.ziel)}%` }} /></div></div>)}
      <p className="leise">Der senkrechte Strich markiert das Ziel.</p>{r.zielOk && <><h3>Nächste Sparrate: {eur(f.haushalt.sparrateETF)}</h3>{f.haushalt.sparrateETF > 0 ? r.zeilen.filter(z => z.sparrate > .5).map(z => <div className="zeile" key={z.klasse}><span>{z.name}</span><b className="zahl">{eur(z.sparrate)}</b></div>) : <p className="leise">Keine Sparrate eingetragen.</p>}
        <h3>Verkauf</h3>{r.verkaeufe.length ? <><p className="leise">Die Sparrate gleicht die Abweichung in 12 Monaten nicht aus. Das wäre dann noch zu verkaufen:</p>{r.verkaeufe.map(v => <div className="zeile" key={v.position.id}><span>{v.position.name}<br /><span className="leise">ca. {v.stueck.toLocaleString('de-DE', { maximumFractionDigits: 2 })} Stück, Steuer etwa {eur(v.steuer)}</span></span><b className="zahl">{eur(v.betrag)}</b></div>)}<p className="leise">Geschätzt mit Durchschnittskurs. Die Bank rechnet nach der Reihenfolge deiner Käufe.</p></> : <p className="leise">Kein Verkauf nötig. Die Sparrate reicht aus.</p>}</>}
      <p className="leise">Vorabpauschale: höchstens etwa {eur(vp)} Steuer pro Jahr (Basiszins {P.kapital.basiszinsJahr}: {pz(P.kapital.basiszins * 100)}). Sie wird im Januar vom Konto abgebucht.</p></> : <p className="leise">Trage deine ETFs ein oder lies eine Datei ein.</p>}<button className="knopf" onClick={() => e.gehe('mehr')}>Datei einlesen oder Kurse abrufen</button></Karte>
    <Karte titel="Altersvorsorgedepot" text="Volle Grundzulage von 540 € gibt es ab 1.800 € Eigenbeitrag im Jahr. Das Geld ist bis mindestens 65 gebunden und steht für die Anschlussfinanzierung nicht bereit."><Avd f={f} setze={setze} wer="ich" /><Avd f={f} setze={setze} wer="partnerin" />
      <h3>Kinderzulage geht an</h3><Wahl name="Kinderzulage" wert={f.ich.kinderzulage ? 'ich' : 'partnerin'} setze={x => setze(f => ({ ...f, ich: { ...f.ich, kinderzulage: x === 'ich' }, partnerin: { ...f.partnerin, kinderzulage: x !== 'ich' } }))} optionen={[['ich', 'Dich'], ['partnerin', f.partnerin.name]]} /></Karte>
    <ZieleE f={f} setze={setze} /><PositionenE f={f} setze={setze} /></>;
}

const jahresWerte = (p: Prognose) => p.monate.filter((_, i) => i % 3 === 0);
export function Zukunft({ f, setze, sicht }: S) {
  const T = heute(), t0 = mi(T), j0 = jahrVon(t0), [dauer, sDauer] = useState(10), n = f.plan.kinder.length;
  const mit = (k: number, ez?: Elternzeit): Finanzen => ({ ...f, plan: { ...f.plan, elternzeit: ez ?? f.plan.elternzeit, kinder: Array.from({ length: k }, (_, i) => f.plan.kinder[i] ?? { id: neu(), geburt: im((f.plan.kinder[0] ? mi(f.plan.kinder[0].geburt) : t0 + 18) + 24 * i) }) } });
  const p = useMemo(() => prognose(f, sicht, T, dauer), [f, sicht, dauer, T]);
  const ki = useMemo(() => [0, 1, 2].map(k => prognose(mit(k), sicht, T, dauer)), [f, sicht, dauer, T]);
  const ez = useMemo(() => (Object.keys(AUFTEILUNG) as Elternzeit[]).map(x => ({ x, p: prognose(mit(Math.max(1, n), x), 'gemeinsam', T, 10) })), [f, T]);
  const k = hauptkredit(f), kritisch = k ? im(Math.max(t0 + 1, mi(k.zinsbindungEnde) - 3)) : im(t0 + 24);
  const stress = useMemo(() => ([['Plan wie eingetragen', {}], ['Bauzins +2 % zum Wechsel', { zinsDelta: 2 }], [`Aktien −40 % im Jahr ${j0 + 1}`, { crash: { jahr: j0 + 1, prozent: 40 } }], [`Du 6 Monate ohne Gehalt ab ${mon(kritisch)}`, { jobverlust: { ab: kritisch, monate: 6 } }], [`Ihr Gehalt fällt 12 Monate weg ab ${mon(kritisch)}`, { partnerAusfall: { ab: kritisch, monate: 12 } }]] as [string, Szenario][]).map(([name, s]) => ({ name, p: prognose(f, 'gemeinsam', T, 10, s) })), [f, T]);
  const x = jahresWerte(p), ab = absicherung(f, T), marken = (m: number) => Math.round((m - t0) / 3), ende = (q: Prognose) => real(q.monate.at(-1)!.netto, f, dauer);
  const mk = k ? [{ i: marken(mi(k.zinsbindungEnde)), text: 'Anschluss' }] : [];
  return <>
    <Karte titel="Vermögen mit und ohne Kinder" text={`Nettovermögen, ${sicht === 'ich' ? 'dein Anteil' : 'gemeinsam'}. Zukünftige Beträge, nicht um Inflation bereinigt.`}><Wahl name="Zeitraum" wert={dauer} setze={sDauer} optionen={[[5, '5 Jahre'], [10, '10 Jahre'], [25, '25 Jahre']]} />
      <Linien titel="Nettovermögen nach Kinderzahl" x={x.map(m => mon(m.m))} marken={mk} format={kurz} tabelle={4} serien={ki.map((q, i) => ({ name: ['Ohne Kinder', '1 Kind', '2 Kinder'][i], farbe: `var(--s${i + 1})`, werte: jahresWerte(q).map(m => m.netto) }))} />
      <div className="rolle"><table><thead><tr><th>Nach {dauer} Jahren</th><th>Heutige Kaufkraft</th><th>Unterschied</th><th>Tiefster Kontostand</th></tr></thead><tbody>{ki.map((q, i) => <tr key={i} className={i === n ? 'aktiv' : ''}><td>{['Ohne Kinder', '1 Kind', '2 Kinder'][i]}{i === n ? ' (dein Plan)' : ''}</td><td className="zahl">{eur(ende(q))}</td><td className="zahl">{i ? eur(ende(q) - ende(ki[0])) : '–'}</td><td className="zahl">{eur(q.tiefpunkt.konto)}<br /><span className="leise">{mon(q.tiefpunkt.m)}</span></td></tr>)}</tbody></table></div></Karte>
    <Karte titel="Geld auf dem Konto" text={`Zeigt Engpässe. Dein Notgroschen-Ziel: ${eur(p.reserve)}.`}><Linien titel="Kontostand" x={x.map(m => mon(m.m))} marken={mk} format={kurz} tabelle={4} serien={[{ name: 'Kontostand', farbe: 'var(--s1)', werte: x.map(m => m.konto) }, { name: 'Notgroschen-Ziel', farbe: 'var(--leise)', gestrichelt: true, werte: x.map(() => p.reserve) }]} />{p.engpass !== null && <p className="fehler">! Ab {mon(p.engpass)} sind Konten und ETFs in diesem Plan aufgebraucht.</p>}</Karte>
    <Karte titel="Zeitachse">{p.ereignisse.length ? p.ereignisse.map((e, i) => <div className="ereignis" key={i}><span className="zahl leise">{mon(e.m)}</span><span>{e.text}</span></div>) : <p className="leise">Keine Ereignisse in diesem Zeitraum.</p>}</Karte>
    <PlanE f={f} setze={setze} />
    <Karte titel="Elternzeit-Varianten" text={`Ganzer Haushalt, ${Math.max(1, n)} ${Math.max(1, n) === 1 ? 'Kind' : 'Kinder'}, ${f.annahmen.rechtsstand === 'geltend' ? 'geltendes Recht' : 'mit Reformentwurf'}.`}><div className="rolle"><table><thead><tr><th>Aufteilung</th><th>Vermögen in 10 Jahren</th><th>Tiefster Kontostand</th></tr></thead><tbody>{ez.map(({ x, p }) => <tr key={x} className={x === f.plan.elternzeit ? 'aktiv' : ''}><td>{AUFTEILUNG[x].name}</td><td className="zahl">{eur(p.monate.at(-1)!.netto)}</td><td className="zahl">{eur(p.tiefpunkt.konto)}</td></tr>)}</tbody></table></div><p className="leise">Elterngeld entfällt in der Rechnung über 175.000 € gemeinsamem zu versteuerndem Einkommen.</p></Karte>
    <Karte titel="Stresstest" text="Ganzer Haushalt über 10 Jahre."><div className="rolle"><table><thead><tr><th>Was wäre wenn</th><th>Vermögen in 10 Jahren</th><th>Tiefster Kontostand</th><th>Reicht das Geld?</th></tr></thead><tbody>{stress.map(s => <tr key={s.name}><td>{s.name}</td><td className="zahl">{eur(s.p.monate.at(-1)!.netto)}</td><td className="zahl">{eur(s.p.tiefpunkt.konto)}</td><td className={s.p.engpass === null ? 'ok' : 'fehler'}>{s.p.engpass === null ? '✓ ja' : `! bis ${mon(s.p.engpass)}`}</td></tr>)}</tbody></table></div><p className="leise">Ohne Arbeitslosen- oder Krankengeld gerechnet, also bewusst vorsichtig.</p></Karte>
    <Karte titel="Absicherung im Todesfall" text="Der Kredit bleibt vollständig bei der überlebenden Person.">{ab.map(a => <div key={a.wer}><h3>{a.wer === 'ich' ? `Wenn du stirbst: ${f.partnerin.name}` : `Wenn ${f.partnerin.name} stirbt: du`}</h3><div className="zeile"><span>Nettogehalt allein</span><span className="zahl">{eur(a.nettoUebrig)}/Mon.</span></div><div className="zeile"><span>Kosten samt voller Kreditrate</span><span className="zahl">{eur(a.kosten)}/Mon.</span></div><div className="zeile"><span>Monatliche Lücke</span><b className={'zahl ' + (a.luecke ? 'fehler' : 'ok')}>{a.luecke ? eur(a.luecke) : 'keine'}</b></div><div className="zeile"><span>Erbschaftsteuer auf den Hausanteil<br /><span className="leise">falls per Testament vererbt, Freibetrag {a.freibetrag}</span></span><span className="zahl">{eur(a.steuer)}</span></div><div className="zeile"><span>Sinnvolle Absicherung, um schuldenfrei zu sein</span><b className="zahl">{eur(a.bedarf)}</b></div></div>)}
      <p className="leise">{verheiratetIn(f, j0) ? 'Auch als Ehepaar erbt ihr ohne Testament oft nicht allein.' : 'Unverheiratet erbt ihr ohne Testament nichts voneinander. Der Hausanteil ginge an die gesetzlichen Erben.'} Steuerbefreiungen für das Familienheim sind nicht eingerechnet. Lass euch dazu beraten.</p></Karte></>;
}
