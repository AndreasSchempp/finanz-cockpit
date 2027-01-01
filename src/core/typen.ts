/** Datenmodell. Alle Beträge in Euro, alle Sätze in Prozent (3.5 = 3,5 %), Monate als "JJJJ-MM". */
export type Monat = string;
export type Sicht = 'ich' | 'gemeinsam';
export type Rechtsstand = 'geltend' | 'entwurf';
export type Anlageklasse = 'aktienIndustrie' | 'aktienSchwellen' | 'aktienSonstige' | 'anleihen' | 'geldmarkt' | 'sonstiges';
export type Strategie = 'abwarten' | 'forward' | 'bauspar' | 'bausparForward';
export type Elternzeit = 'partnerin' | 'gleich' | 'ich';
export type Verwandtschaft = 'kind' | 'enkel' | 'geschwister' | 'sonstige';

export interface AVDepot { wert: number; beitragMonat: number; kosten: number }
export interface Person {
  name: string; geburtsjahr: number; brutto: number; gehaltsplus: number;
  rentenalter: number; avd: AVDepot; kinderzulage: boolean;
}
export interface Immobilie { wert: number; wertplus: number; anteilIch: number; nebenkostenMonat: number }
export interface Stellplatz { wert: number; wertplus: number; anteilIch: number; kostenJahr: number }
export interface Kredit {
  id: string; name: string; restschuld: number; sollzins: number; rate: number; sondertilgungJahr: number;
  zinsbindungEnde: Monat; vollauszahlung: Monat; anteilIch: number;
}
export interface Bausparvertrag {
  id: string; name: string; summe: number; guthaben: number; sparrate: number; guthabenzins: number;
  darlehenszins: number; mindestguthaben: number; zuteilung: Monat; rateDarlehen: number;
  anschluss: boolean; anteilIch: number;
}
export interface Konto { id: string; name: string; saldo: number; zins: number; anteilIch: number }
export interface Position {
  id: string; isin: string; name: string; klasse: Anlageklasse; stueck: number; einstand: number;
  kurs: number; kursDatum: string; ticker: string; depot: string; aktienfonds: boolean; anteilIch: number;
}
export interface Kind { id: string; geburt: Monat }
export interface Plan {
  heirat: number | null;
  kinder: Kind[]; elternzeit: Elternzeit; teilzeitIch: number; teilzeitPartnerin: number; teilzeitBisAlter: number;
  kindKostenMonat: number; betreuungMonat: number; erstausstattung: number;
  pflege: { aktiv: boolean; ab: number; jahre: number; kostenMonat: number };
  erbe: { aktiv: boolean; jahr: number; betrag: number; verwandtschaft: Verwandtschaft };
}
export interface Annahmen {
  rechtsstand: Rechtsstand; kirchensteuer: number; inflation: number; renditeAktien: number; renditeAnleihen: number;
  bauzins: number; zinsbindungNeu: number; forwardAufschlag: number; forwardFreiMonate: number;
  rateNeu: number; strategie: Strategie; notgroschenMonate: number; entnahme: number; ueberschussAnlegen: boolean;
  steuersatzRente: number; sondertilgungTest: number;
}
export interface Finanzen {
  version: 1; stand: Monat;
  ich: Person; partnerin: Person;
  haushalt: { ausgabenIch: number; ausgabenPartnerin: number; ausgabenGemeinsam: number; anteilIch: number; sparrateETF: number; sparrateETFPartnerin: number };
  immobilie: Immobilie; stellplatz: Stellplatz; kredite: Kredit[]; bauspar: Bausparvertrag[];
  konten: Konto[]; positionen: Position[]; ziele: Record<Anlageklasse, number>; toleranz: number;
  plan: Plan; annahmen: Annahmen;
  verlauf: { monat: Monat; ich: number; gemeinsam: number }[];
  letztesBackup: string | null;
}

export const KLASSEN: Record<Anlageklasse, string> = {
  aktienIndustrie: 'Aktien Industrieländer', aktienSchwellen: 'Aktien Schwellenländer', aktienSonstige: 'Aktien Sonstige',
  anleihen: 'Anleihen', geldmarkt: 'Geldmarkt', sonstiges: 'Sonstiges',
};
export const STRATEGIEN: Record<Strategie, string> = {
  abwarten: 'Abwarten', forward: 'Forward-Darlehen', bauspar: 'Bauspar + Abwarten', bausparForward: 'Bauspar + Forward',
};
