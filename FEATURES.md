# Mein Boot – Funktionen

Web-App für eine Eignergemeinschaft mit beliebig vielen Parteien, auf dem iPhone-Home-Bildschirm, kostenlos mit Supabase und GitHub Pages.

## Übersicht
- Kosten im laufenden Monat und Durchschnitt pro Monat (letzte 12 Monate oder seit Kauf)
- Diese Woche: Status je Tag (Partei, gemeinsam, Absprache, frei) und Feiertage
- Absprache nötig: die nächsten Tage, an denen mehrere Parteien an Bord möchten
- Termine der nächsten zwei Monate mit Hinweis „Antworten“, fällige Fristen
- Offene Mängel, zuletzt eingetragene Ausgaben

## Kalender
- Monatsansicht mit Wischen oder Pfeilen; Tagesstatus nach Partei (Kürzel und eigene Farbe), „gemeinsam“, „!“ für Absprache, „frei“ wenn alle anderen Parteien nicht können
- Liste aller Tage mit „Absprache nötig“ für die nächsten zwölf Monate
- Tag antippen: wer was eingetragen hat (mit Notiz), Kommentare zur Absprache, eigener Eintrag mit Von–Bis
- Tage über **+**: Schnellwahl (nächste zwei Wochenenden, nächstes langes Wochenende durch einen Feiertag) oder ersten und letzten Tag antippen; Vorschau, wo eine Absprache entsteht
- Status: Fest, Vielleicht, Kann nicht, Offen; Option „Gemeinsam mit anderen Parteien“
- Ein neuer Eintrag ersetzt nur den gewählten Zeitraum, der Rest eines längeren Eintrags bleibt
- Feiertage Baden-Württemberg; Basel-Stadt mit Schweizer Flagge, wenn in BW kein Feiertag (1. August)

## Termine
- Kranen, Transport, Werfttermin, Arbeitseinsatz, sonstiger Termin; mit Uhrzeit und Notiz
- Zusage, vielleicht, Absage je Nutzer; wer einen Termin anlegt, ist automatisch zugesagt
- In den iPhone-Kalender mit Erinnerung am Vortag
- „Kosten zu diesem Termin erfassen“ mit vorausgefüllter Kategorie

## Kosten
- Einzelausgaben mit Kategorie, Betrag, Datum, Kommentar und Beleg (Foto oder PDF bis 15 MB)
- Regelmäßige Kosten mit Turnus (monatlich bis alle 2 Jahre), Zahlungen zählen im Monat ihres Termins; Preisänderung ab Stichtag
- Auswertung: Durchschnitt pro Monat über 12, 24, 36 … Monate oder seit Kauf; Balken je Kalendermonat mit Details beim Antippen; nach Kategorie; pro Kalenderjahr
- Kaufpreis nicht in den Summen; nach einem Verkauf Gesamtbilanz inklusive Kosten pro Monat Besitz
- Kategorien frei anlegen, umbenennen, ausblenden (Standard: Versicherung, Liegeplatz Sommer, Winterlager, Kranen, Transport, Wartung, Reparatur, Bootsausrüstung, Prüfungen, Treibstoff, Sonstiges)
- Wer etwas eingetragen hat, speichert die App automatisch

## Pflege
- Mängelliste mit Details und mehreren Fotos; „Erledigt“ mit optionaler Ausgabe und Beleg; wieder öffnen
- Fristen mit Vorlagen (Gasanlage, Feuerlöscher, Rettungswesten, Seenotsignale, Kündigungsfrist Versicherung, Winterlager anmelden) oder eigene
- Fristen erscheinen 30 Tage vorher in der Übersicht; wiederkehrende rücken im festen Rhythmus weiter
- Optional Zähler am App-Symbol für fällige Fristen und unbeantwortete Termine

## Einstellungen
- Steckbrief: Name, Kauf- oder Startdatum, Kaufpreis oder Schätzwert, Länge, Breite, Tiefgang, Gewicht
- Verkauf mit Datum und Erlös, rücknehmbar
- Beliebig viele Parteien: anlegen, umbenennen, Farbe wählen, leere Parteien löschen; Name und Partei wählt jede Person selbst
- Einladungscode: 24 Stunden gültig, nur einmal verwendbar, zurückziehbar; beim Beitreten bestehende Partei wählen oder neue anlegen
- Farbwelten Salbei, Klar, Graphit; Dunkelmodus
- Datensicherung: ZIP mit Daten, Ausgaben-Tabelle, Belegen und Mängel-Fotos; CSV; JSON
- Mehrere Boote, Boot verlassen, Boot löschen (nur wer es angelegt hat)

## Technik und Sicherheit
- Supabase Free (Frankfurt): Datenbank mit Zugriffsregeln je Boot, privater Speicher für Dateien
- Kalendereinträge und Antworten kann nur die Person selbst ändern; Einladungscodes nur über eigene Funktionen
- GitHub Pages; Automatik gegen das Pausieren über die Funktion `keepalive`
- Gestaltung schlicht mit Linien-Symbolen (Lucide, ISC-Lizenz)
