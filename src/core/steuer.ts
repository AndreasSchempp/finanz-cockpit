import { P } from './parameter';
const S = P.steuer, V = P.sozial;

/** Einkommensteuer nach Grundtarif (§ 32a EStG). */
export function einkommensteuer(zvE: number): number {
  const x = Math.floor(Math.max(0, zvE));
  if (x <= S.grundfreibetrag) return 0;
  if (x <= S.zone2) { const y = (x - S.grundfreibetrag) / 10000; return Math.floor((S.a2 * y + S.b2) * y); }
  if (x <= S.zone3) { const z = (x - S.zone2) / 10000; return Math.floor((S.a3 * z + S.b3) * z + S.c3); }
  if (x <= S.zone4) return Math.floor(0.42 * x - S.k4);
  return Math.floor(0.45 * x - S.k5);
}
export const tarif = (zvE: number, splitting: boolean) => splitting ? 2 * einkommensteuer(zvE / 2) : einkommensteuer(zvE);

/** Progressionsvorbehalt: Elterngeld ist steuerfrei, erhöht aber den Steuersatz. */
export function steuerMitProgression(zvE: number, progression: number, splitting: boolean): number {
  if (zvE <= 0) return 0;
  if (progression <= 0) return tarif(zvE, splitting);
  return zvE * tarif(zvE + progression, splitting) / (zvE + progression);
}
export function soli(est: number, splitting: boolean): number {
  const frei = S.soliFreigrenze * (splitting ? 2 : 1);
  return est <= frei ? 0 : Math.min(est * S.soliSatz, (est - frei) * S.soliMilderung);
}

/** Arbeitnehmeranteile zur Sozialversicherung (gesetzlich versichert). `steuerlich` = als Vorsorge abziehbarer Teil. */
export function sozialabgaben(brutto: number, kinder: number): { summe: number; steuerlich: number } {
  const rvBasis = Math.min(brutto, V.bbgRV), kvBasis = Math.min(brutto, V.bbgKV);
  const rv = rvBasis * V.rv / 2, av = rvBasis * V.av / 2;
  const kv = kvBasis * (V.kv + V.kvZusatz) / 2, kvSteuer = kvBasis * (V.kvErmaessigt + V.kvZusatz) / 2;
  const pvSatz = V.pv / 2 + (kinder === 0 ? V.pvKinderlos : -Math.min(4, Math.max(0, kinder - 1)) * V.pvAbschlagJeKind);
  const pv = kvBasis * pvSatz;
  return { summe: rv + av + kv + pv, steuerlich: rv + kvSteuer + pv };
}

export interface PersonJahr { brutto: number; elterngeld: number; avdEigen: number; avdZulage: number }
export interface HaushaltJahr { a: PersonJahr; b: PersonJahr; verheiratet: boolean; kinder: number; betreuung: number; kindergeldJahr: number; kirchensteuer: number }
export interface Netto { a: number; b: number; zvEa: number; zvEb: number; avdVorteilA: number; avdVorteilB: number }

/** Jahresnetto beider Personen; bei Heirat Zusammenveranlagung, Steuer nach Einzelsteuerlast aufgeteilt. */
export function nettoHaushalt(h: HaushaltJahr): Netto {
  const sA = sozialabgaben(h.a.brutto, h.kinder), sB = sozialabgaben(h.b.brutto, h.kinder);
  const betr = Math.min(h.betreuung * S.betreuungAnteil, S.betreuungMax * h.kinder) / 2;
  const zvE = (p: PersonJahr, s: { steuerlich: number }) =>
    Math.max(0, p.brutto - Math.min(p.brutto, S.arbeitnehmerPauschbetrag) - S.sonderausgabenPauschbetrag - s.steuerlich - betr);
  const zA = zvE(h.a, sA), zB = zvE(h.b, sB);
  const kfb = S.kinderfreibetrag * h.kinder;
  const last = (z: number, prog: number, split: boolean, freibetrag: number, kindergeld: number) => {
    const ohne = steuerMitProgression(z, prog, split), mit = steuerMitProgression(Math.max(0, z - freibetrag), prog, split);
    const guenstiger = ohne - mit > kindergeld; // Günstigerprüfung Kinderfreibetrag/Kindergeld
    // Soli und Kirchensteuer werden immer nach Abzug der Kinderfreibeträge bemessen.
    return (guenstiger ? mit + kindergeld : ohne) + soli(mit, split) + mit * h.kirchensteuer / 100;
  };
  // Günstigerprüfung Altersvorsorge: Steuerersparnis, soweit sie die Zulage übersteigt.
  const vorteil = (voll: number, mitAbzug: number, zulage: number) => Math.max(0, voll - mitAbzug - zulage);
  const abzA = h.a.avdEigen > 0 ? Math.min(h.a.avdEigen, P.avd.stufe2) + h.a.avdZulage : 0;
  const abzB = h.b.avdEigen > 0 ? Math.min(h.b.avdEigen, P.avd.stufe2) + h.b.avdZulage : 0;
  const einzelA = last(zA, h.a.elterngeld, false, kfb / 2, h.kindergeldJahr / 2);
  const einzelB = last(zB, h.b.elterngeld, false, kfb / 2, h.kindergeldJahr / 2);
  let stA = einzelA, stB = einzelB, vA = 0, vB = 0;
  if (h.verheiratet) {
    const prog = h.a.elterngeld + h.b.elterngeld;
    const g = (ab: number) => last(Math.max(0, zA + zB - ab), prog, true, kfb, h.kindergeldJahr);
    const ges = g(0), summe = einzelA + einzelB, qA = summe > 0 ? einzelA / summe : 0.5;
    stA = ges * qA; stB = ges * (1 - qA);
    const v = vorteil(ges, g(abzA + abzB), h.a.avdZulage + h.b.avdZulage), q = abzA + abzB > 0 ? abzA / (abzA + abzB) : 0;
    vA = v * q; vB = v * (1 - q);
  } else {
    vA = vorteil(einzelA, last(Math.max(0, zA - abzA), h.a.elterngeld, false, kfb / 2, h.kindergeldJahr / 2), h.a.avdZulage);
    vB = vorteil(einzelB, last(Math.max(0, zB - abzB), h.b.elterngeld, false, kfb / 2, h.kindergeldJahr / 2), h.b.avdZulage);
  }
  return { a: h.a.brutto - sA.summe - stA, b: h.b.brutto - sB.summe - stB, zvEa: zA, zvEb: zB, avdVorteilA: vA, avdVorteilB: vB };
}

/** Steuer auf Kursgewinne (inkl. Soli; Kirchensteuer vereinfacht aufgeschlagen). */
export function kapitalertragsteuer(gewinn: number, aktienfonds: boolean, freibetrag: number, kirchensteuer = 0): { steuer: number; freibetragRest: number } {
  const pflichtig = Math.max(0, gewinn) * (aktienfonds ? 1 - P.kapital.teilfreistellungAktien : 1);
  const genutzt = Math.min(freibetrag, pflichtig);
  const k = kirchensteuer / 100;
  const satz = P.kapital.abgeltung / (1 + P.kapital.abgeltung * k) * (1 + P.kapital.soli + k);
  return { steuer: (pflichtig - genutzt) * satz, freibetragRest: freibetrag - genutzt };
}
