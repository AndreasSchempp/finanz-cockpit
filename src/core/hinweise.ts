import type { Finanzen, Monat } from './typen';
import { P } from './parameter';
import { bilanz } from './bilanz';
import { rebalancing } from './depot';
import { absicherung } from './schutz';
import { hauptkredit, prognose, verheiratetIn } from './prognose';
import { abloesung } from './kredit';
import { bausparZum, forwardZins } from './haus';
import { im, jahrVon, mi } from './zeit';
export type Stufe = 'kritisch' | 'warnung' | 'info' | 'gut';
export interface Hinweis { id: string; stufe: Stufe; titel: string; text: string; ziel: 'vermoegen' | 'haus' | 'depot' | 'zukunft' | 'mehr' }
const eur = (x: number) => Math.round(x).toLocaleString('de-DE') + ' €';
const mon = (m: Monat) => { const [j, x] = m.split('-'); return `${x}/${j}`; };
/** Konkrete nächste Schritte, nach Dringlichkeit sortiert. */
export function hinweise(f: Finanzen, jetzt: Monat): Hinweis[] {
  const h: Hinweis[] = [], a = f.annahmen, jetztI = mi(jetzt), jahr = jahrVon(jetztI);
  const p = prognose(f, 'gemeinsam', jetzt, 10), konto = bilanz(f, 'gemeinsam').aktiva.find(x => x.id === 'konten')!.wert;
  if (p.engpass !== null) h.push({ id: 'engpass', stufe: 'kritisch', titel: `Geld reicht nicht ab ${mon(im(p.engpass))}`, text: 'Im aktuellen Plan sind dann Konten und ETFs aufgebraucht. Prüfe Ausgaben, Elternzeit oder die neue Kreditrate.', ziel: 'zukunft' });
  else if (konto < p.reserve) h.push({ id: 'reserve', stufe: 'warnung', titel: 'Notgroschen auffüllen', text: `Es fehlen ${eur(p.reserve - konto)} bis zu ${a.notgroschenMonate} Monatsausgaben (${eur(p.reserve)}).`, ziel: 'vermoegen' });
  else if (p.unterReserve !== null) h.push({ id: 'reserve2', stufe: 'warnung', titel: `Reserve wird ab ${mon(im(p.unterReserve))} knapp`, text: p.tiefpunkt.konto < 1 ? `Ab ${mon(im(p.tiefpunkt.m))} ist das Konto leer und die App verkauft in der Rechnung ETFs.` : `Tiefster Kontostand: ${eur(p.tiefpunkt.konto)} im ${mon(im(p.tiefpunkt.m))}.`, ziel: 'zukunft' });

  const k = hauptkredit(f);
  if (k) {
    const t = abloesung(k, jetzt), rest = mi(k.zinsbindungEnde) - jetztI;
    if (rest <= 0) h.push({ id: 'zb', stufe: 'kritisch', titel: 'Zinsbindung ist abgelaufen', text: 'Prüfe das eingetragene Datum oder kümmere dich sofort um die Anschlussfinanzierung.', ziel: 'haus' });
    else if (rest <= 12) h.push({ id: 'zb', stufe: 'kritisch', titel: 'Anschlussfinanzierung jetzt abschließen', text: `Die Zinsbindung endet in ${rest} Monaten. Hole mehrere Angebote ein.`, ziel: 'haus' });
    else if (rest <= P.forwardMaxMonate) h.push({ id: 'fwd', stufe: 'info', titel: 'Forward-Darlehen ist möglich', text: `Noch ${rest} Monate Zinsbindung. Geschätzter Forward-Zins: ${forwardZins(a, rest).toLocaleString('de-DE', { maximumFractionDigits: 2 })} %. Forward lohnt sich, wenn der Zins bis dahin darüber steigt.`, ziel: 'haus' });
    else h.push({ id: 'fwd', stufe: 'info', titel: `Forward-Darlehen ab etwa ${mon(t.forwardAb)}`, text: 'Viele Anbieter begrenzen den Vorlauf auf rund 5 Jahre.', ziel: 'haus' });
    if (t.kuendigungFrueher) h.push({ id: '489', stufe: 'info', titel: `Ausstieg schon ab ${mon(t.kuendbar)} möglich`, text: '10 Jahre nach Vollauszahlung kannst du mit 6 Monaten Frist ohne Vorfälligkeitsentschädigung kündigen (§ 489 BGB).', ziel: 'haus' });
    for (const b of f.bauspar.filter(b => b.anschluss)) {
      const s = bausparZum(b, jetzt, k.zinsbindungEnde);
      if (!s.bereit) h.push({ id: 'bs' + b.id, stufe: 'warnung', titel: `${b.name} passt zeitlich nicht`, text: `${s.grund}. Kläre mit der Bausparkasse eine höhere Sparrate oder Teilung.`, ziel: 'haus' });
    }
    const kindNah = f.plan.kinder.find(x => mi(x.geburt) > mi(k.zinsbindungEnde) - 24 && mi(x.geburt) <= mi(k.zinsbindungEnde) + 3);
    if (kindNah) h.push({ id: 'kind', stufe: 'warnung', titel: 'Kind und Anschlussfinanzierung fallen zusammen', text: 'Banken prüfen das aktuelle Einkommen. Sichere die Finanzierung möglichst vor der Elternzeit.', ziel: 'zukunft' });
  }

  for (const [i, pers] of [f.ich, f.partnerin].entries()) {
    if (pers.brutto <= 0) continue;
    const jahrEin = pers.avd.beitragMonat * 12, fehlt = P.avd.stufe2 - jahrEin;
    if (fehlt > 0.5) h.push({
      id: 'avd' + i, stufe: p.engpass !== null ? 'info' : 'warnung', titel: `Altersvorsorgedepot: ${i === 0 ? 'deine' : `Förderung für ${pers.name}`}${i === 0 ? ' Förderung ausschöpfen' : ' offen'}`,
      text: `Noch ${eur(fehlt)} Eigenbeitrag in ${jahr} bis zur vollen Grundzulage von 540 €. Das Geld ist bis ${P.avd.auszahlungAb} gebunden und steht für das Haus nicht bereit.`, ziel: 'depot',
    });
  }
  const r = rebalancing(f);
  if (!r.zielOk) h.push({ id: 'ziel', stufe: 'warnung', titel: 'Zielquoten ergeben nicht 100 %', text: 'Passe deine Zielaufteilung an, damit Rebalancing funktioniert.', ziel: 'depot' });
  else if (r.summe > 0 && !r.ausgeglichen) h.push({ id: 'reb', stufe: r.verkaeufe.length ? 'warnung' : 'info', titel: r.verkaeufe.length ? 'Rebalancing mit Verkauf prüfen' : 'Sparrate umlenken', text: r.verkaeufe.length ? `Die Sparrate reicht in 12 Monaten nicht aus. Geschätzte Steuer beim Verkauf: ${eur(r.steuer)}.` : 'Deine Aufteilung weicht ab, die Sparrate kann das ausgleichen.', ziel: 'depot' });
  if (f.positionen.some(x => x.stueck > 0 && (!x.kursDatum || (Date.parse(jetzt + '-28') - Date.parse(x.kursDatum)) / 864e5 > 45))) h.push({ id: 'kurs', stufe: 'info', titel: 'ETF-Kurse aktualisieren', text: 'Mindestens ein Kurs ist älter als ein Monat oder ohne Datum.', ziel: 'depot' });

  if (!verheiratetIn(f, jahr) && f.kredite.some(x => x.restschuld > 0) && f.partnerin.brutto > 0) {
    const s = absicherung(f, jetzt).reduce((x, y) => y.bedarf > x.bedarf ? y : x);
    if (s.bedarf > 0) h.push({ id: 'schutz', stufe: 'warnung', titel: 'Absicherung für den Todesfall prüfen', text: 'Ihr haftet gemeinsam, erbt unverheiratet aber nicht automatisch. Testament und Risikolebensversicherung prüfen.', ziel: 'zukunft' });
  }
  if (!f.letztesBackup || Date.now() - Date.parse(f.letztesBackup) > 30 * 864e5) h.push({ id: 'backup', stufe: 'warnung', titel: 'Backup erstellen', text: f.letztesBackup ? 'Dein letztes Backup ist älter als 30 Tage.' : 'Ohne Backup sind deine Daten bei Verlust des Handys weg.', ziel: 'mehr' });
  const rang: Record<Stufe, number> = { kritisch: 0, warnung: 1, info: 2, gut: 3 };
  if (!h.some(x => rang[x.stufe] < 2)) h.push({ id: 'ok', stufe: 'gut', titel: 'Kein dringender Handlungsbedarf', text: 'Aktuell ist nichts kritisch.', ziel: 'zukunft' });
  return h.sort((x, y) => rang[x.stufe] - rang[y.stufe]);
}
