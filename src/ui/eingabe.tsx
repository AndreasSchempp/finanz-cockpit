import type { ReactNode } from 'react';
import type { Anlageklasse, Finanzen, Person } from '../core/typen';
import { KLASSEN } from '../core/typen';
import { AUFTEILUNG } from '../core/familie';
import { heute, im, jahrVon, mi } from '../core/zeit';
import { klasseRaten } from '../daten/import';
import { Auswahl, Karte, MonatFeld, Schalter, Text, Wahl, Zahl } from './bausteine';
import { eur, mon, neu } from './format';
export interface E { f: Finanzen; setze: (g: (f: Finanzen) => Finanzen) => void }
type Listen = 'kredite' | 'bauspar' | 'konten' | 'positionen';
function teil<K extends keyof Finanzen>(setze: E['setze'], k: K) { return (p: Partial<Finanzen[K]>) => setze(f => ({ ...f, [k]: { ...f[k] as object, ...p as object } })); }
function Liste<K extends Listen>({ f, setze, k, name, kopf, leer, feld, neuText }: E & { k: K; name: string; kopf: (x: Finanzen[K][number]) => ReactNode; leer: () => Finanzen[K][number]; neuText: string; feld: (x: Finanzen[K][number], s: (p: Partial<Finanzen[K][number]>) => void) => ReactNode }) {
  const l = f[k] as Finanzen[K][number][];
  const setz = (g: (l: Finanzen[K][number][]) => Finanzen[K][number][]) => setze(f => ({ ...f, [k]: g(f[k] as Finanzen[K][number][]) }));
  return <>{l.map((x, i) => <details key={x.id} open={l.length === 1 || undefined}><summary>{kopf(x)}</summary><div className="felder">{feld(x, p => setz(l => l.map(y => y.id === x.id ? { ...y, ...p } : y)))}</div>
    <button className="textknopf fehler" onClick={() => { if (confirm(`${name} ${i + 1} wirklich entfernen?`)) setz(l => l.filter(y => y.id !== x.id)); }}>{name} entfernen</button></details>)}
    <button className="knopf" onClick={() => setz(l => [...l, leer()])}>{neuText}</button></>;
}
const Anteil = ({ wert, setze }: { wert: number; setze: (x: number) => void }) => <Zahl name="Davon deins" einheit="%" max={100} wert={wert} setze={setze} />;
export function PersonenE({ f, setze }: E) {
  const P = (k: 'ich' | 'partnerin') => { const p = f[k], s = (x: Partial<Person>) => teil(setze, k)(x); return <><h3>{k === 'ich' ? 'Du' : 'Partnerin'}</h3><div className="felder">
    <Text name="Name" wert={p.name} setze={name => s({ name })} /><Zahl name="Geburtsjahr" einheit="" max={2015} wert={p.geburtsjahr} setze={geburtsjahr => s({ geburtsjahr })} />
    <Zahl name="Bruttogehalt im Jahr" wert={p.brutto} setze={brutto => s({ brutto })} hilfe="Mit Urlaubs- und Weihnachtsgeld" /><Zahl name="Gehaltsplus pro Jahr" einheit="%" max={20} wert={p.gehaltsplus} setze={gehaltsplus => s({ gehaltsplus })} />
    <Zahl name="Ausgaben, persönlich" einheit="€/Mon." wert={k === 'ich' ? f.haushalt.ausgabenIch : f.haushalt.ausgabenPartnerin} setze={x => teil(setze, 'haushalt')(k === 'ich' ? { ausgabenIch: x } : { ausgabenPartnerin: x })} />
    <Zahl name="Gehalt bis zum Alter" einheit="Jahre" min={40} max={75} wert={p.rentenalter} setze={rentenalter => s({ rentenalter })} /></div></>; };
  return <Karte titel="Einkommen und Ausgaben" text="Angestellt und gesetzlich versichert. Das Netto berechnet die App.">{P('ich')}{P('partnerin')}<h3>Gemeinsam</h3><div className="felder">
    <Zahl name="Gemeinsame Ausgaben" einheit="€/Mon." wert={f.haushalt.ausgabenGemeinsam} setze={ausgabenGemeinsam => teil(setze, 'haushalt')({ ausgabenGemeinsam })} hilfe="Ohne Kreditrate, Haus und Stellplatz" />
    <Zahl name="Dein Anteil daran" einheit="%" max={100} wert={f.haushalt.anteilIch} setze={anteilIch => teil(setze, 'haushalt')({ anteilIch })} /></div></Karte>;
}
export function HausE({ f, setze }: E) {
  const s = teil(setze, 'immobilie'), x = f.immobilie;
  return <Karte titel="Immobilie"><div className="felder"><Zahl name="Heutiger Wert" wert={x.wert} setze={wert => s({ wert })} hilfe="Vorsichtig schätzen" /><Anteil wert={x.anteilIch} setze={anteilIch => s({ anteilIch })} />
    <Zahl name="Nebenkosten und Rücklage" einheit="€/Mon." wert={x.nebenkostenMonat} setze={nebenkostenMonat => s({ nebenkostenMonat })} /><Zahl name="Wertentwicklung" einheit="%/Jahr" min={-10} max={15} wert={x.wertplus} setze={wertplus => s({ wertplus })} /></div></Karte>;
}
export function KrediteE(e: E) {
  return <Karte titel="Kredite" text="Die Angaben stehen im letzten Jahresauszug. Trage die Restschuld von diesem Monat ein, danach rechnet die App selbst weiter."><Liste {...e} k="kredite" name="Kredit" neuText="Kredit hinzufügen" kopf={x => `${x.name}: ${eur(x.restschuld)}`}
    leer={() => ({ id: neu(), name: 'Kredit', restschuld: 0, sollzins: 1.5, rate: 0, sondertilgungJahr: 0, zinsbindungEnde: im(mi(heute()) + 60), vollauszahlung: im(mi(heute()) - 60), anteilIch: 50 })}
    feld={(x, s) => <><Text name="Bezeichnung" wert={x.name} setze={name => s({ name })} /><Zahl name="Restschuld" wert={x.restschuld} setze={restschuld => s({ restschuld })} /><Zahl name="Sollzins" einheit="%" max={20} wert={x.sollzins} setze={sollzins => s({ sollzins })} />
      <Zahl name="Monatsrate" wert={x.rate} setze={rate => s({ rate })} hilfe={x.restschuld > 0 && x.rate <= x.restschuld * x.sollzins / 1200 ? 'Die Rate deckt die Zinsen nicht.' : undefined} /><MonatFeld name="Ende der Zinsbindung" wert={x.zinsbindungEnde} setze={zinsbindungEnde => s({ zinsbindungEnde })} />
      <MonatFeld name="Voll ausgezahlt seit" wert={x.vollauszahlung} setze={vollauszahlung => s({ vollauszahlung })} hilfe="Bestimmt dein Kündigungsrecht nach 10 Jahren" /><Zahl name="Sondertilgung pro Jahr" wert={x.sondertilgungJahr} setze={sondertilgungJahr => s({ sondertilgungJahr })} /><Anteil wert={x.anteilIch} setze={anteilIch => s({ anteilIch })} /></>} /></Karte>;
}
export function BausparE(e: E) {
  return <Karte titel="Bausparverträge" text="Steht im Jahreskontoauszug und in den Tarifbedingungen."><Liste {...e} k="bauspar" name="Bausparvertrag" neuText="Bausparvertrag hinzufügen" kopf={x => `${x.name}: ${eur(x.guthaben)}`}
    leer={() => ({ id: neu(), name: 'Bausparvertrag', summe: 50000, guthaben: 0, sparrate: 0, guthabenzins: 0.1, darlehenszins: 2, mindestguthaben: 40, zuteilung: im(mi(heute()) + 48), rateDarlehen: 300, anschluss: true, anteilIch: 50 })}
    feld={(x, s) => <><Text name="Bezeichnung" wert={x.name} setze={name => s({ name })} /><Zahl name="Bausparsumme" wert={x.summe} setze={summe => s({ summe })} /><Zahl name="Guthaben" wert={x.guthaben} setze={guthaben => s({ guthaben })} /><Zahl name="Sparrate" einheit="€/Mon." wert={x.sparrate} setze={sparrate => s({ sparrate })} />
      <Zahl name="Guthabenzins" einheit="%" max={10} wert={x.guthabenzins} setze={guthabenzins => s({ guthabenzins })} /><Zahl name="Darlehenszins" einheit="%" max={15} wert={x.darlehenszins} setze={darlehenszins => s({ darlehenszins })} /><Zahl name="Mindestguthaben" einheit="%" max={100} wert={x.mindestguthaben} setze={mindestguthaben => s({ mindestguthaben })} hilfe="Oft 40 oder 50 %" />
      <MonatFeld name="Voraussichtliche Zuteilung" wert={x.zuteilung} setze={zuteilung => s({ zuteilung })} /><Zahl name="Rate des Darlehens" einheit="€/Mon." wert={x.rateDarlehen} setze={rateDarlehen => s({ rateDarlehen })} hilfe="Zins und Tilgung nach Zuteilung" /><Anteil wert={x.anteilIch} setze={anteilIch => s({ anteilIch })} />
      <div className="feld breit"><Schalter name="Für die Anschlussfinanzierung einsetzen" an={x.anschluss} setze={anschluss => s({ anschluss })} /></div></>} /></Karte>;
}
export function StellplatzE({ f, setze }: E) {
  const s = teil(setze, 'stellplatz'), x = f.stellplatz;
  return <Karte titel="Stellplatz"><div className="felder"><Zahl name="Heutiger Wert" wert={x.wert} setze={wert => s({ wert })} /><Anteil wert={x.anteilIch} setze={anteilIch => s({ anteilIch })} /><Zahl name="Kosten" einheit="€/Jahr" wert={x.kostenJahr} setze={kostenJahr => s({ kostenJahr })} /><Zahl name="Wertentwicklung" einheit="%/Jahr" min={-10} max={15} wert={x.wertplus} setze={wertplus => s({ wertplus })} /></div></Karte>;
}
export function KontenE(e: E) {
  return <Karte titel="Konten und Tagesgeld"><Liste {...e} k="konten" name="Konto" neuText="Konto hinzufügen" kopf={x => `${x.name}: ${eur(x.saldo)}`} leer={() => ({ id: neu(), name: 'Konto', saldo: 0, zins: 0, anteilIch: 100 })}
    feld={(x, s) => <><Text name="Bezeichnung" wert={x.name} setze={name => s({ name })} /><Zahl name="Kontostand" min={-1e6} wert={x.saldo} setze={saldo => s({ saldo })} /><Zahl name="Zins" einheit="%" max={10} wert={x.zins} setze={zins => s({ zins })} /><Anteil wert={x.anteilIch} setze={anteilIch => s({ anteilIch })} /></>} /></Karte>;
}
export function PositionenE(e: E) {
  return <Karte titel="ETFs" text="Das Kürzel brauchst du nur für den automatischen Kursabruf, zum Beispiel ABCD.DEX für Xetra."><Liste {...e} k="positionen" name="ETF" neuText="ETF hinzufügen" kopf={x => `${x.name || 'ETF'}: ${eur(x.stueck * x.kurs)}`}
    leer={() => ({ id: neu(), isin: '', name: '', klasse: 'aktienIndustrie' as const, stueck: 0, einstand: 0, kurs: 0, kursDatum: new Date().toISOString().slice(0, 10), ticker: '', depot: 'Scalable', aktienfonds: true, anteilIch: 100 })}
    feld={(x, s) => <><Text name="Name" breit wert={x.name} setze={name => s(x.name ? { name } : { name, klasse: klasseRaten(name) })} /><Text name="ISIN" wert={x.isin} setze={isin => s({ isin: isin.toUpperCase().trim() })} /><Text name="Depot" wert={x.depot} setze={depot => s({ depot })} />
      <Zahl name="Stückzahl" einheit="" wert={x.stueck} setze={stueck => s({ stueck })} /><Zahl name="Einstandskurs" wert={x.einstand} setze={einstand => s({ einstand })} /><Zahl name="Aktueller Kurs" wert={x.kurs} setze={kurs => s({ kurs, kursDatum: new Date().toISOString().slice(0, 10) })} /><Text name="Kürzel" wert={x.ticker} setze={ticker => s({ ticker })} />
      <Auswahl name="Anlageklasse" wert={x.klasse} optionen={KLASSEN} setze={klasse => s({ klasse, aktienfonds: klasse.startsWith('aktien') })} /><Anteil wert={x.anteilIch} setze={anteilIch => s({ anteilIch })} /><div className="feld breit"><Schalter name="Aktienfonds (30 % der Gewinne steuerfrei)" an={x.aktienfonds} setze={aktienfonds => s({ aktienfonds })} /></div></>} /></Karte>;
}
export function ZieleE({ f, setze }: E) {
  const s = Object.values(f.ziele).reduce((a, b) => a + b, 0), h = teil(setze, 'haushalt');
  return <Karte titel="Sparrate und Zielaufteilung"><div className="felder"><Zahl name="Deine ETF-Sparrate" einheit="€/Mon." wert={f.haushalt.sparrateETF} setze={sparrateETF => h({ sparrateETF })} /><Zahl name="ETF-Sparrate Partnerin" einheit="€/Mon." wert={f.haushalt.sparrateETFPartnerin} setze={sparrateETFPartnerin => h({ sparrateETFPartnerin })} />
    {(Object.keys(KLASSEN) as Anlageklasse[]).map(k => <Zahl key={k} name={KLASSEN[k]} einheit="%" max={100} wert={f.ziele[k]} setze={x => teil(setze, 'ziele')({ [k]: x })} />)}<Zahl name="Erlaubte Abweichung" einheit="Punkte" max={50} wert={f.toleranz} setze={toleranz => setze(f => ({ ...f, toleranz }))} /></div>
    <p className={Math.abs(s - 100) < .01 ? 'ok' : 'fehler'}>Summe der Ziele: {s.toLocaleString('de-DE')} %{Math.abs(s - 100) < .01 ? '' : '. Es müssen 100 % sein.'}</p></Karte>;
}
export function PlanE({ f, setze }: E) {
  const p = f.plan, s = teil(setze, 'plan'), j = jahrVon(mi(heute()));
  const anzahl = (n: number) => s({ kinder: Array.from({ length: n }, (_, i) => p.kinder[i] ?? { id: neu(), geburt: im(i && p.kinder[0] ? mi(p.kinder[0].geburt) + 24 * i : mi(heute()) + 18 + 24 * i) }) });
  return <Karte titel="Euer Plan" text="Alles hier ist ein Szenario und jederzeit änderbar."><h3>Kinder</h3><Wahl name="Anzahl Kinder" wert={p.kinder.length} setze={anzahl} optionen={[[0, 'Keine'], [1, '1 Kind'], [2, '2 Kinder']]} />
    {p.kinder.length > 0 && <div className="felder">{p.kinder.map((k, i) => <MonatFeld key={k.id} name={`Geburt Kind ${i + 1}`} wert={k.geburt} setze={geburt => s({ kinder: p.kinder.map(x => x.id === k.id ? { ...x, geburt } : x) })} />)}
      <Auswahl breit name="Elternzeit" wert={p.elternzeit} setze={elternzeit => s({ elternzeit })} optionen={{ partnerin: AUFTEILUNG.partnerin.name, gleich: AUFTEILUNG.gleich.name, ich: AUFTEILUNG.ich.name }} />
      <Zahl name="Danach arbeitest du" einheit="%" max={100} wert={p.teilzeitIch} setze={teilzeitIch => s({ teilzeitIch })} /><Zahl name="Danach arbeitet sie" einheit="%" max={100} wert={p.teilzeitPartnerin} setze={teilzeitPartnerin => s({ teilzeitPartnerin })} /><Zahl name="Teilzeit, bis Kind alt ist" einheit="Jahre" max={18} wert={p.teilzeitBisAlter} setze={teilzeitBisAlter => s({ teilzeitBisAlter })} />
      <Zahl name="Laufende Kosten je Kind" einheit="€/Mon." wert={p.kindKostenMonat} setze={kindKostenMonat => s({ kindKostenMonat })} /><Zahl name="Betreuung, 1 bis 6 Jahre" einheit="€/Mon." wert={p.betreuungMonat} setze={betreuungMonat => s({ betreuungMonat })} /><Zahl name="Erstausstattung" wert={p.erstausstattung} setze={erstausstattung => s({ erstausstattung })} /></div>}
    <h3>Heirat</h3><Schalter name="Heirat einplanen" an={p.heirat !== null} setze={x => s({ heirat: x ? j + 1 : null })} />{p.heirat !== null && <div className="felder"><Zahl name="Im Jahr" einheit="" min={1950} max={2100} wert={p.heirat} setze={heirat => s({ heirat })} hilfe="Gilt steuerlich für das ganze Jahr" /></div>}
    <h3>Pflege der Eltern</h3><Schalter name="Mögliche Kosten einrechnen" an={p.pflege.aktiv} setze={aktiv => s({ pflege: { ...p.pflege, aktiv } })} />{p.pflege.aktiv && <div className="felder"><Zahl name="Ab Jahr" einheit="" min={2020} max={2100} wert={p.pflege.ab} setze={ab => s({ pflege: { ...p.pflege, ab } })} /><Zahl name="Dauer" einheit="Jahre" max={40} wert={p.pflege.jahre} setze={jahre => s({ pflege: { ...p.pflege, jahre } })} /><Zahl name="Dein Beitrag" einheit="€/Mon." wert={p.pflege.kostenMonat} setze={kostenMonat => s({ pflege: { ...p.pflege, kostenMonat } })} /></div>}
    <p className="leise">Elternunterhalt an das Sozialamt fällt in der Regel erst ab 100.000 € eigenem Bruttojahreseinkommen an. Freiwillige Hilfe kommt dazu.</p>
    <h3>Erbe</h3><Schalter name="Als Szenario einrechnen" an={p.erbe.aktiv} setze={aktiv => s({ erbe: { ...p.erbe, aktiv } })} />{p.erbe.aktiv && <div className="felder"><Zahl name="Im Jahr" einheit="" min={2020} max={2120} wert={p.erbe.jahr} setze={jahr => s({ erbe: { ...p.erbe, jahr } })} /><Zahl name="Betrag vor Steuer" wert={p.erbe.betrag} setze={betrag => s({ erbe: { ...p.erbe, betrag } })} /><Auswahl name="Du erbst als" wert={p.erbe.verwandtschaft} setze={verwandtschaft => s({ erbe: { ...p.erbe, verwandtschaft } })} optionen={{ kind: 'Kind', enkel: 'Enkel', geschwister: 'Geschwister', sonstige: 'Sonstige' }} /></div>}</Karte>;
}
export function AnnahmenE({ f, setze }: E) {
  const a = f.annahmen, s = teil(setze, 'annahmen');
  return <Karte titel="Annahmen" text="Diese Werte steuern alle Prognosen."><div className="felder">
    <Auswahl breit name="Rechtsstand" wert={a.rechtsstand} setze={rechtsstand => s({ rechtsstand })} optionen={{ geltend: 'Geltendes Recht', entwurf: 'Mit geplanter Elterngeld- und Kindergeldreform' }} hilfe="Die Reformen waren am 01.01.2027 noch nicht beschlossen. Steuertarif: 2026." />
    <Auswahl name="Kirchensteuer" wert={String(a.kirchensteuer) as '0' | '8' | '9'} setze={x => s({ kirchensteuer: +x })} optionen={{ '0': 'Keine', '8': '8 % (BW, Bayern)', '9': '9 %' }} /><Zahl name="Inflation" einheit="%" max={15} wert={a.inflation} setze={inflation => s({ inflation })} /><Zahl name="Rendite Aktien" einheit="%" min={-10} max={15} wert={a.renditeAktien} setze={renditeAktien => s({ renditeAktien })} /><Zahl name="Rendite übrige ETFs" einheit="%" min={-10} max={15} wert={a.renditeAnleihen} setze={renditeAnleihen => s({ renditeAnleihen })} />
    <Zahl name="Notgroschen" einheit="Monate" max={36} wert={a.notgroschenMonate} setze={notgroschenMonate => s({ notgroschenMonate })} /><Zahl name="Entnahme im Ruhestand" einheit="%/Jahr" min={1} max={10} wert={a.entnahme} setze={entnahme => s({ entnahme })} /><Zahl name="Steuersatz im Alter" einheit="%" max={50} wert={a.steuersatzRente} setze={steuersatzRente => s({ steuersatzRente })} /></div>
    <Schalter name="Geld über dem Notgroschen automatisch in ETFs anlegen" an={a.ueberschussAnlegen} setze={ueberschussAnlegen => s({ ueberschussAnlegen })} /><p className="leise">Stand deiner Kredit- und Bauspardaten: {mon(f.stand)}</p></Karte>;
}
