import type { Finanzen, Kredit, Monat, Sicht } from './typen';
import { P } from './parameter';
import { gueltig, im, jahrVon, mi } from './zeit';
import { q } from './bilanz';
import { wert } from './depot';
import { avdZulage } from './avd';
import { nettoHaushalt, type Netto } from './steuer';
import { bezug, elterngeldMonat } from './familie';
import { erbschaftsteuer } from './erbe';
import { kreditMonat } from './kredit';
import { bausparZum, forwardZins, restU, umschulden, umschuldungMonat, type Umschuldung } from './haus';

/** Zusätzliche Annahmen eines Szenarios. */
export interface Szenario { zinsDelta?: number; crash?: { jahr: number; prozent: number }; jobverlust?: { ab: Monat; monate: number }; partnerAusfall?: { ab: Monat; monate: number } }
export interface MonatsWert {
  m: number; einkommen: number; ausgaben: number; kreditrate: number; sparen: number; saldo: number;
  konto: number; etf: number; avd: number; bauspar: number; sachwerte: number; schulden: number; netto: number; bedarfFrei: number;
}
export interface Ereignis { m: number; text: string; art: 'haus' | 'familie' | 'geld' | 'risiko' }
export interface Prognose { monate: MonatsWert[]; ereignisse: Ereignis[]; schuldenfrei: number | null; frei: number | null; tiefpunkt: MonatsWert; engpass: number | null; unterReserve: number | null; reserve: number }

export const hauptkredit = (f: Finanzen): Kredit | undefined => [...f.kredite].filter(k => k.restschuld > 0).sort((a, b) => b.restschuld - a.restschuld)[0];
export const verheiratetIn = (f: Finanzen, jahr: number) => f.plan.heirat !== null && jahr >= f.plan.heirat;

interface Monatslage { brutto: [number, number]; elterngeld: [number, number]; kinder: number; betreuung: number; kindkosten: number }

/** Monatsgenaue Haushaltsrechnung. Steuern werden je Kalenderjahr berechnet und auf die Arbeitsmonate verteilt. */
export function prognose(f: Finanzen, sicht: Sicht, jetzt: Monat, jahre: number, sz: Szenario = {}): Prognose {
  const a = f.annahmen, pl = f.plan, start = mi(jetzt), ende = start + jahre * 12, j0 = jahrVon(start);
  const ichSicht = sicht === 'ich', h = f.haushalt, haA = q(sicht, h.anteilIch);
  const infl = (j: number) => (1 + a.inflation / 100) ** (j - j0);
  const kinder = pl.kinder.filter(k => gueltig(k.geburt)).map(k => mi(k.geburt)).sort((x, y) => x - y);
  const personen = [f.ich, f.partnerin] as const, wer = ['ich', 'partnerin'] as const;

  // Referenznetto ohne Elternzeit je Jahr: Grundlage für Elterngeld.
  const kindZahl = (m: number) => kinder.filter(g => m >= g && m < g + 25 * 12).length;
  const gehalt = (i: 0 | 1, j: number) => {
    const p = personen[i], rente = p.geburtsjahr > 0 && j - p.geburtsjahr >= p.rentenalter;
    return rente ? 0 : p.brutto * (1 + p.gehaltsplus / 100) ** (j - j0);
  };
  const avdJahr = (i: 0 | 1, j: number, kz: number) => {
    const p = personen[i], eigen = gehalt(i, j) > 0 ? p.avd.beitragMonat * 12 : 0;
    return { eigen, zulage: avdZulage(eigen, p.kinderzulage ? kz : 0).summe };
  };
  const rechneJahr = (j: number, br: [number, number], eg: [number, number], kz: number, betreuung: number): Netto => {
    const x = avdJahr(0, j, kz), y = avdJahr(1, j, kz);
    return nettoHaushalt({
      a: { brutto: br[0], elterngeld: eg[0], avdEigen: x.eigen, avdZulage: x.zulage }, b: { brutto: br[1], elterngeld: eg[1], avdEigen: y.eigen, avdZulage: y.zulage },
      verheiratet: verheiratetIn(f, j), kinder: kz, betreuung, kindergeldJahr: P.kindergeld[a.rechtsstand] * 12 * kz, kirchensteuer: a.kirchensteuer,
    });
  };
  const egKind = kinder.map(g => {
    const j = jahrVon(g), ref = rechneJahr(j, [gehalt(0, j), gehalt(1, j)], [0, 0], Math.max(0, kindZahl(g) - 1), 0);
    return { netto: [ref.a / 12, ref.b / 12] as const, zvE: ref.zvEa + ref.zvEb };
  });
  const lage = (m: number): Monatslage => {
    const j = jahrVon(m), br: [number, number] = [0, 0], eg: [number, number] = [0, 0];
    for (const i of [0, 1] as const) {
      let b = gehalt(i, j) / 12;
      if (b > 0 || kinder.length) {
        let pause = false, teil = 100;
        kinder.forEach((g, n) => {
          const alter = m - g; if (alter < 0) return;
          const bz = bezug(pl.elternzeit, wer[i], alter);
          if (bz !== null) { if (!pause) eg[i] = elterngeldMonat(egKind[n].netto[i], bz, im(g), a.rechtsstand, egKind[n].zvE); pause = true; }
          else if (alter < pl.teilzeitBisAlter * 12 && alter >= 14) teil = Math.min(teil, i === 0 ? pl.teilzeitIch : pl.teilzeitPartnerin);
        });
        b = pause ? 0 : b * teil / 100;
      }
      const aus = i === 0 ? sz.jobverlust : sz.partnerAusfall;
      if (aus && m >= mi(aus.ab) && m < mi(aus.ab) + aus.monate) b = 0;
      br[i] = b;
    }
    const kz = kindZahl(m), f0 = infl(j);
    return {
      brutto: br, elterngeld: eg, kinder: kz, kindkosten: kz * pl.kindKostenMonat * f0,
      betreuung: kinder.filter(g => m - g >= 12 && m - g < 72).length * pl.betreuungMonat * f0,
    };
  };
  const jahrCache = new Map<number, { netto: Netto; brutto: [number, number]; monate: Map<number, Monatslage> }>();
  const jahresdaten = (j: number) => {
    let r = jahrCache.get(j); if (r) return r;
    const monate = new Map<number, Monatslage>(); const br: [number, number] = [0, 0], eg: [number, number] = [0, 0]; let betr = 0, kz = 0;
    for (let m = j * 12; m < j * 12 + 12; m++) { const l = lage(m); monate.set(m, l); br[0] += l.brutto[0]; br[1] += l.brutto[1]; eg[0] += l.elterngeld[0]; eg[1] += l.elterngeld[1]; betr += l.betreuung; kz = Math.max(kz, l.kinder); }
    r = { netto: rechneJahr(j, br, eg, kz, betr), brutto: br, monate }; jahrCache.set(j, r); return r;
  };

  let konto = f.konten.reduce((x, k) => x + k.saldo * q(sicht, k.anteilIch), 0);
  const kontoZins = konto > 0 ? f.konten.reduce((x, k) => x + k.saldo * q(sicht, k.anteilIch) * k.zins, 0) / konto : 0;
  const aktien = f.positionen.filter(p => p.klasse.startsWith('aktien')).reduce((x, p) => x + wert(p) * q(sicht, p.anteilIch), 0);
  let etf = f.positionen.reduce((x, p) => x + wert(p) * q(sicht, p.anteilIch), 0);
  const zielAktien = (f.ziele.aktienIndustrie + f.ziele.aktienSchwellen + f.ziele.aktienSonstige) / 100;
  const aktienquote = etf > 0 ? aktien / etf : zielAktien;
  const rEtf = aktienquote * a.renditeAktien + (1 - aktienquote) * a.renditeAnleihen;
  let avd = f.ich.avd.wert + (ichSicht ? 0 : f.partnerin.avd.wert);
  const haupt = hauptkredit(f);
  const kredite = f.kredite.map(k => ({ k, rest: k.restschuld * q(sicht, k.anteilIch), zins: k.sollzins, rate: k.rate * q(sicht, k.anteilIch), sonder: k.sondertilgungJahr * q(sicht, k.anteilIch), neu: false }));
  const bsp = f.bauspar.map(b => ({ b, guthaben: b.guthaben * q(sicht, b.anteilIch), anteil: q(sicht, b.anteilIch), aktiv: true }));
  let um: Umschuldung | null = null, umBudget = 0;
  const ereignisse: Ereignis[] = [], monate: MonatsWert[] = [];
  kinder.forEach((g, i) => { if (g >= start && g < ende) ereignisse.push({ m: g, text: `Geburt Kind ${i + 1}`, art: 'familie' }); });
  if (pl.heirat && pl.heirat >= j0) ereignisse.push({ m: Math.max(start, pl.heirat * 12), text: 'Heirat', art: 'familie' });

  const fixkosten = (j: number) => infl(j) * (h.ausgabenGemeinsam * haA + h.ausgabenIch + (ichSicht ? 0 : h.ausgabenPartnerin)
    + f.immobilie.nebenkostenMonat * q(sicht, f.immobilie.anteilIch) + f.stellplatz.kostenJahr / 12 * q(sicht, f.stellplatz.anteilIch));
  const reserve = a.notgroschenMonate * (fixkosten(j0) + kredite.reduce((x, k) => x + (k.rest > 0 ? k.rate : 0), 0));
  let schuldenfrei: number | null = null, frei: number | null = null, engpass: number | null = null, unterReserve: number | null = null;

  for (let m = start; m < ende; m++) {
    const j = jahrVon(m), jd = jahresdaten(j), l = jd.monate.get(m)!;
    const anteil = (i: 0 | 1) => jd.brutto[i] > 0 ? l.brutto[i] / jd.brutto[i] : 0;
    const halb = ichSicht ? 0.5 : 1; // Kinder werden in "Mein Anteil" hälftig gerechnet.
    let einkommen = jd.netto.a * anteil(0) + l.elterngeld[0] + jd.netto.avdVorteilA * anteil(0)
      + (ichSicht ? 0 : jd.netto.b * anteil(1) + l.elterngeld[1] + jd.netto.avdVorteilB * anteil(1)) + P.kindergeld[a.rechtsstand] * l.kinder * halb;
    let ausgaben = fixkosten(j) + (l.kindkosten + l.betreuung) * halb;
    for (const g of kinder) if (g === m) ausgaben += pl.erstausstattung * halb;
    if (pl.pflege.aktiv && j >= pl.pflege.ab && j < pl.pflege.ab + pl.pflege.jahre) ausgaben += pl.pflege.kostenMonat * infl(j);
    if (pl.pflege.aktiv && m === pl.pflege.ab * 12) ereignisse.push({ m, text: 'Pflegekosten der Eltern beginnen', art: 'risiko' });
    if (pl.erbe.aktiv && m === pl.erbe.jahr * 12) {
      const n = pl.erbe.betrag - erbschaftsteuer(pl.erbe.betrag, pl.erbe.verwandtschaft); konto += n; ereignisse.push({ m, text: 'Erbe (Szenario)', art: 'geld' });
    }

    // Anschlussfinanzierung: Hauptkredit nach gewählter Strategie, andere Kredite zum dann gültigen Zins.
    for (const k of kredite) {
      if (k.neu || k.rest <= 0 || m < Math.max(start, mi(k.k.zinsbindungEnde))) continue;
      k.neu = true;
      const spaeter = Math.max(0.1, a.bauzins + (sz.zinsDelta ?? 0));
      if (k.k.id === haupt?.id) {
        const fwd = a.strategie === 'forward' || a.strategie === 'bausparForward';
        const vertraege = bsp.filter(x => x.b.anschluss && x.aktiv).map(x => {
          const s = bausparZum(x.b, jetzt, im(m)), guthaben = x.guthaben; x.aktiv = false; x.guthaben = 0;
          return { b: { ...x.b, rateDarlehen: x.b.rateDarlehen * x.anteil }, s: { ...s, guthaben, darlehen: s.darlehen * x.anteil } };
        });
        const guthaben = vertraege.reduce((x, v) => x + v.s.guthaben, 0);
        umBudget = (a.rateNeu > 0 ? a.rateNeu : k.k.rate) * q(sicht, k.k.anteilIch);
        um = umschulden(k.rest, umBudget, fwd ? forwardZins(a, Math.max(0, mi(k.k.zinsbindungEnde) - start)) : spaeter, a.strategie.startsWith('bauspar'), vertraege);
        konto += guthaben - um.eigenmittel; // überschüssiges Guthaben wird ausgezahlt
        k.rest = 0; ereignisse.push({ m, text: 'Anschlussfinanzierung startet', art: 'haus' });
      } else { k.zins = spaeter; k.rate = Math.max(k.rate, k.rest * (spaeter + 1) / 1200); ereignisse.push({ m, text: `Neue Zinsbindung: ${k.k.name}`, art: 'haus' }); }
    }

    let kreditrate = 0, sparen = 0;
    for (const k of kredite) if (k.rest > 0) {
      const r = kreditMonat(k.rest, k.zins, k.rate); k.rest = r.rest; kreditrate += r.zahlung;
      if ((m - start + 1) % 12 === 0 && k.sonder > 0 && !k.neu) { const s = Math.min(k.rest, k.sonder); k.rest -= s; kreditrate += s; }
    }
    if (um && restU(um) > 0.01) kreditrate += umschuldungMonat(um, umBudget).zahlung;
    for (const b of bsp) if (b.aktiv) {
      const ziel = b.b.summe * b.anteil, ein = b.guthaben >= ziel ? 0 : Math.min(b.b.sparrate * b.anteil, ziel - b.guthaben);
      b.guthaben = Math.min(ziel, b.guthaben * (1 + b.b.guthabenzins / 1200) + ein); sparen += ein;
      if (!b.b.anschluss && gueltig(b.b.zuteilung) && m >= mi(b.b.zuteilung)) { konto += b.guthaben; b.guthaben = 0; b.aktiv = false; ereignisse.push({ m, text: `Bauspar ausgezahlt: ${b.b.name}`, art: 'geld' }); }
    }
    // Altersvorsorgedepot: Beitrag ruht in Monaten ohne Gehalt.
    for (const i of [0, 1] as const) {
      const p = personen[i], w = i === 0 || !ichSicht; if (!w) continue;
      const ein = l.brutto[i] > 0 ? p.avd.beitragMonat : 0, v = avdJahr(i, j, l.kinder);
      sparen += ein; avd += ein + (v.eigen > 0 ? v.zulage * ein / v.eigen : 0);
    }
    const kostenAvd = avd > 0 ? (f.ich.avd.wert + f.ich.avd.beitragMonat > 0 ? f.ich.avd.kosten : f.partnerin.avd.kosten) : 0;
    avd *= 1 + (a.renditeAktien - kostenAvd) / 1200;

    einkommen += konto > 0 ? konto * kontoZins / 1200 : 0;
    const vorEtf = einkommen - ausgaben - kreditrate - sparen;
    const wunsch = h.sparrateETF + (ichSicht ? 0 : h.sparrateETFPartnerin);
    // Die ETF-Sparrate pausiert, wenn Gehalt fehlt und die Reserve angegriffen würde.
    const etfRate = l.brutto[0] + l.brutto[1] > 0 && konto + vorEtf - wunsch >= reserve * 0.5 ? wunsch : 0;
    if (sz.crash && m === sz.crash.jahr * 12) { etf *= 1 - sz.crash.prozent / 100 * aktienquote; avd *= 1 - sz.crash.prozent / 100; }
    etf = etf * (1 + rEtf / 1200) + etfRate; sparen += etfRate;
    const saldo = vorEtf - etfRate; konto += saldo;
    if (konto < 0 && etf > 0) { const v = Math.min(etf, -konto); etf -= v; konto += v; }
    if (a.ueberschussAnlegen && konto > reserve * 1.25) { const ueber = konto - reserve * 1.25; konto -= ueber; etf += ueber; }
    if (konto < -1 && engpass === null) engpass = m;
    if (konto < reserve && unterReserve === null) unterReserve = m;

    const t = (m - start + 1) / 12;
    const sachwerte = f.immobilie.wert * q(sicht, f.immobilie.anteilIch) * (1 + f.immobilie.wertplus / 100) ** t + f.stellplatz.wert * q(sicht, f.stellplatz.anteilIch) * (1 + f.stellplatz.wertplus / 100) ** t;
    const schulden = kredite.reduce((x, k) => x + k.rest, 0) + (um ? restU(um) : 0), bauspar = bsp.reduce((x, b) => x + b.guthaben, 0);
    if (schulden <= 0.01 && schuldenfrei === null && f.kredite.some(k => k.restschuld > 0)) { schuldenfrei = m; ereignisse.push({ m, text: 'Schuldenfrei', art: 'haus' }); }
    const bedarfFrei = (ausgaben + kreditrate) * 12 / (a.entnahme / 100);
    if (frei === null && etf + Math.max(0, konto) >= bedarfFrei) { frei = m; ereignisse.push({ m, text: 'Finanziell unabhängig', art: 'geld' }); }
    monate.push({ m, einkommen, ausgaben, kreditrate, sparen, saldo, konto, etf, avd, bauspar, sachwerte, schulden, netto: konto + etf + avd + bauspar + sachwerte - schulden, bedarfFrei });
  }
  return { monate, ereignisse: ereignisse.sort((x, y) => x.m - y.m), schuldenfrei, frei, engpass, unterReserve, reserve, tiefpunkt: monate.reduce((t, x) => x.konto < t.konto ? x : t, monate[0]) };
}
/** Werte in heutiger Kaufkraft. */
export const real = (w: number, f: Finanzen, jahre: number) => w / (1 + f.annahmen.inflation / 100) ** jahre;
