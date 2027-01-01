# Rechenlogik

Gerechnet wird monatlich. Gesetzliche Werte stehen in `src/core/parameter.ts` (Recherchestand 01.01.2027).

## Einkommen (`steuer.ts`)
- Einkommensteuer nach § 32a EStG, Tarif 2026. Die Reform 2027 war am Stichtag nicht beschlossen.
- Sozialabgaben für gesetzlich versicherte Angestellte mit durchschnittlichem Zusatzbeitrag.
- Splitting ab dem Heiratsjahr, Kinderfreibetrag per Günstigerprüfung, Elterngeld mit Progressionsvorbehalt.

## Kredit und Anschlussfinanzierung (`kredit.ts`, `haus.ts`)
- Annuität: neue Schuld = Schuld × (1 + Zins / 12) − Rate.
- Forward-Zins = Bauzins heute + Aufschlag × (Vorlauf − aufschlagsfreie Monate).
- Alle Wege nutzen dasselbe Monatsbudget und das Bausparguthaben. Verglichen werden die Zinskosten in der neuen Zinsbindung.
- Bauspardarlehen = Bausparsumme − Guthaben, nur bei rechtzeitiger Zuteilung und erreichtem Mindestguthaben.
- Kündigungsrecht: Vollauszahlung + 10 Jahre + 6 Monate (§ 489 BGB).

## Rebalancing (`depot.ts`)
1. Die Sparrate füllt untergewichtete Klassen im Verhältnis ihres Fehlbetrags auf.
2. Ein Verkauf wird nur vorgeschlagen, wenn nach 12 Monaten die Toleranz noch überschritten wäre.
3. Steuer: 25 % plus Soli (und Kirchensteuer), bei Aktienfonds 30 % steuerfrei, 1.000 € Pauschbetrag.

## Altersvorsorgedepot (`avd.ts`)
- Zulage: 50 % bis 360 €, 25 % bis 1.800 €, je Kind 100 % des Eigenbeitrags bis 300 €. Mindestbeitrag 120 €.
- Steuervorteil: Ersparnis durch Abzug von Eigenbeitrag und Zulage, soweit sie die Zulage übersteigt.
- Vergleich mit einem ETF-Depot bei gleichem Nettoaufwand. Auszahlung voll mit dem angenommenen Steuersatz im Alter.

## Familie (`familie.ts`)
- Geltendes Recht: 65 % des Nettos, 300 bis 1.800 €, Grenze 175.000 €.
- Entwurf (Geburten ab November 2027): 4 Monate je Elternteil 80 %, weitere 50 %, 330 bis 1.900 €. Dass die Einkommensgrenze bleibt, ist eine Annahme.

## Prognose (`prognose.ts`)
- Kontoänderung = Einkommen − Ausgaben − Kreditrate − Sparen.
- Die ETF-Sparrate pausiert, wenn die Reserve unter die Hälfte des Ziels fiele. Ist das Konto leer, werden ETFs verkauft; die Steuer darauf ist nicht eingerechnet.
- Finanziell unabhängig: ETFs und Konten ≥ Jahresausgaben ÷ Entnahmesatz, ohne gesetzliche Rente.
- „Mein Anteil“: eingetragene Anteile; Kinder zählen zur Hälfte.

## Bekannte Vereinfachungen
- Private Krankenversicherung, Selbstständigkeit und Beamtenbezüge fehlen.
- Erbschaftsteuer ohne Familienheim-Befreiung und Versorgungsfreibetrag.
- Kein Arbeitslosen-, Kranken- oder Pflegegeld.
- Renditen verlaufen gleichmäßig; Schwankungen zeigt nur der Stresstest.
