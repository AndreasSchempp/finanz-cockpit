# Finanz-Cockpit

Private Finanzplanung als Web-App fürs Smartphone: Vermögen, Immobilie und Anschlussfinanzierung, Bauspar, ETFs, Altersvorsorgedepot und Familienplanung in einer Rechnung.

**Alle persönlichen Eingaben bleiben verschlüsselt auf dem Gerät.** In diesem Repository liegen nur Programm, Rechenlogik, erfundene Beispieldaten und öffentliche Marktdaten.

## Aufbau
| Ordner | Inhalt |
|---|---|
| `src/core` | Rechenkern ohne Oberfläche. Formeln: [docs/RECHENLOGIK.md](docs/RECHENLOGIK.md) |
| `src/core/parameter.ts` | Alle gesetzlichen Werte an einer Stelle |
| `src/daten` | Verschlüsselung, Import, Marktdaten, Claude |
| `src/ui` | Oberfläche |
| `scripts/markt.mjs` | Werktäglicher Abruf öffentlicher EZB-Reihen |
| `tests` | Tests für Rechenkern, Import, Verschlüsselung und Datenschutz |

## Was das Gerät verlässt
| Funktion | Empfänger | Inhalt |
|---|---|---|
| Marktdaten | GitHub Pages | Abruf einer Datei, gleich für alle |
| Claude-Analyse, nur auf Knopfdruck | Anthropic | Verhältniszahlen, Zinssätze, Zeitabstände und die eigene Frage |
| ETF-Kurse, nur mit eigenem Schlüssel | Alpha Vantage | ETF-Kürzel |

## Einrichtung
1. Auf GitHub unter *Settings → Pages* als Quelle **GitHub Actions** wählen.
2. Unter *Actions → App und Marktdaten* einmal **Run workflow** starten.
3. Die Adresse aus *Settings → Pages* in Chrome öffnen und *Zum Startbildschirm hinzufügen* wählen.

## Entwicklung
`npm install`, dann `npm run dev`, `npm test` oder `npm run build`.

Die App ersetzt keine Steuer-, Rechts- oder Finanzberatung.
