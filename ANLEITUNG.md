# Mein Boot – Einrichtung (ca. 30 Minuten, einmalig, kostenlos)

Die Einrichtung macht **eine Person** für alle. Am bequemsten geht es am Computer im Browser, am iPhone geht es auch.
Du brauchst zwei kostenlose Konten, die du von der Autokosten-App schon hast: **Supabase** für Datenbank und Dateien, **GitHub** für die Webadresse der App. Die Boots-App bekommt in beiden ein eigenes Projekt.

---

## 1. Supabase-Projekt anlegen

1. Bei **supabase.com** anmelden → **New project**:
   - Name: `mein-boot`
   - Database Password: ein langes Passwort ausdenken und notieren. Die App braucht es nicht.
   - Region: **Central EU (Frankfurt)**
   - Plan: **Free**. Der kostenlose Tarif erlaubt zwei aktive Projekte, Autokosten und Boot passen also nebeneinander.
2. Ein, zwei Minuten warten, bis das Projekt bereit ist.

## 2. Datenbank einrichten

1. Links im Menü **SQL Editor** → „New query“.
2. Den kompletten Inhalt der Datei **`schema.sql`** hineinkopieren → **Run**.
3. Unten sollte „Success. No rows returned“ stehen. Damit sind alle Tabellen, Zugriffsregeln und der Speicher für Belege und Mängel-Fotos angelegt.

## 3. Anmeldung einstellen und Schlüssel holen

1. **Authentication → Sign In / Providers → Email**: **„Confirm email“ ausschalten** → Speichern. Dann könnt ihr euch ohne Bestätigungsmail registrieren.
2. **Project URL**, z. B. `https://abcdefgh.supabase.co`: oben im Dashboard auf **„Connect“** tippen. Alternativ unter **Project Settings → Data API**.
3. **Publishable key** (beginnt mit `sb_publishable_…`): **Project Settings → API Keys**, Reiter „Publishable and secret API keys“.
   - Die alten „Legacy“-Schlüssel (anon/service_role) **nicht verwenden**, Supabase schaltet sie Anfang 2027 ab.
   - **Niemals** den `sb_secret_…`-Schlüssel verwenden.
4. Die Datei **`config.js`** öffnen und beide Werte zwischen die Anführungszeichen eintragen:
   ```js
   export const SUPABASE_URL = 'https://abcdefgh.supabase.co';
   export const SUPABASE_ANON_KEY = 'sb_publishable_…';
   ```
   Der Publishable key darf öffentlich sein. Die Daten schützen die Zugriffsregeln aus Schritt 2: Nur Mitglieder sehen das Boot.

## 4. App ins Netz stellen (GitHub Pages)

1. Bei **github.com** oben rechts **+ → New repository**
   - Name: `mein-boot`
   - **Public** (GitHub Pages ist nur für öffentliche Repos kostenlos. Dort liegt nur der App-Code, eure Daten liegen bei Supabase.)
   - „Create repository“
2. Auf der leeren Repo-Seite: **„uploading an existing file“** → den **Inhalt** des entpackten App-Ordners hineinziehen (alle Dateien und den Ordner `icons`) → „Commit changes“. Den Ordner `test` braucht es nicht.
3. **Die Wach-Halte-Automatik anlegen.** Den Ordner `.github` sieht man beim Hochladen oft nicht, weil er versteckt ist. Deshalb:
   **Add file → Create new file** → als Name `.github/workflows/keepalive.yml` eintippen (die Schrägstriche legen die Ordner an) → den Inhalt der Datei `keepalive.yml` hineinkopieren → „Commit changes“.
4. **Settings → Pages** → Source: „Deploy from a branch“ → Branch: `main`, Ordner `/ (root)` → Save.
   Nach etwa einer Minute steht oben die Adresse, z. B. `https://deinname.github.io/mein-boot/`.
5. **Actions**-Reiter → falls gefragt, Workflows aktivieren → „Supabase wach halten“ → **Run workflow**. Ein grüner Haken heißt: alles funktioniert. Wird er rot, den Lauf öffnen: Die letzte Zeile im Schritt „Datenbank anpingen“ nennt die Ursache.

## 5. Aufs iPhone holen und das Boot anlegen

1. Die Adresse in **Safari** öffnen. Es muss Safari sein, nicht Chrome.
2. **Teilen-Symbol** → **„Zum Home-Bildschirm“** → Hinzufügen.
3. Die App **über das neue Symbol** öffnen → **Registrieren** → **„Boot anlegen“**. Der Assistent hat drei Schritte:
   - **Das Boot:** Name, Kauf- oder Startdatum, Kaufpreis oder Schätzwert, Maße (optional), die Parteien, dein Name und deine Partei. Eine Partei sind alle, die zusammen an Bord gehen, z. B. eine Familie. Es können beliebig viele sein; weitere legt ihr später jederzeit an.
     Gibt es das Boot schon länger in der Gemeinschaft, nehmt als Startdatum den Tag, ab dem ihr Kosten erfasst. Der Kaufpreis fließt nicht in die Durchschnitte ein.
   - **Feste Jahreskosten:** Versicherung, Liegeplatz Sommer und Winterlager mit Betrag und Zahltermin. Lässt sich überspringen.
   - **Die anderen einladen:** siehe Schritt 6.

   Hinweis: Die App auf dem Home-Bildschirm hat ihren eigenen Speicher. Melde dich also direkt dort an, nicht vorher in Safari.

## 6. Die anderen dazuholen

1. Im letzten Schritt des Assistenten oder später unter **Einstellungen → Nutzer und Parteien** auf **„Einladungscode erzeugen“** tippen und mit **„Code teilen“** verschicken.
   **Jede Person braucht einen eigenen Code:** Er ist 24 Stunden gültig und funktioniert nur einmal. Mit „Zurückziehen“ machst du ihn sofort ungültig.
2. Die eingeladene Person macht Schritt 5 (Punkte 1 bis 3) auf ihrem iPhone, registriert sich und tippt auf **„Mit Einladungscode beitreten“**. Sie sieht den Namen des Boots, gibt ihren Namen ein und wählt ihre Partei oder legt mit „Neue Partei“ eine eigene an.
3. Unter **Einstellungen → Nutzer und Parteien** steht, wer zu welcher Partei gehört. Name und Partei kann jede Person dort für sich ändern. Mit **„Partei anlegen“** kommt eine weitere Partei dazu; eine Partei ohne Mitglieder lässt sich dort auch löschen.

## 7. Abschließen (wichtig)

Wenn alle registriert sind: In Supabase im Projekt `mein-boot` unter **Authentication → Sign In / Providers** die Option **„Allow new users to sign up“ ausschalten**. Damit kann niemand Fremdes mehr ein Konto anlegen.

---

## Gut zu wissen

- **Aufbau der App**
  - **Übersicht:** Kosten im laufenden Monat und Durchschnitt, diese Woche im Kalender, nötige Absprachen, Termine und fällige Fristen, offene Mängel, zuletzt eingetragene Ausgaben.
  - **Kalender:** Monatsansicht mit Parteien, Feiertagen und Terminen; dazu die Liste aller Tage mit „Absprache nötig“.
  - **+ (Mitte):** neue Ausgabe, Tage, Termin oder Mangel.
  - **Kosten:** Auswertung, alle Ausgaben, regelmäßige Kosten.
  - **Pflege:** Mängelliste und Fristen.
  - **Einstellungen (Zahnrad):** Steckbrief, Kauf und Verkauf, Nutzer und Parteien, Kategorien, Darstellung, Datensicherung.
- **Tage eintragen:** Einen einzelnen Tag im Kalender antippen, mehrere Tage über **+ → Tage** (ersten und letzten Tag antippen oder Schnellwahl nutzen). Fest, Vielleicht oder Kann nicht; „Offen“ löscht deinen Eintrag für den gewählten Zeitraum. Schon beim Eintragen zeigt die App, an welchen Tagen die andere Partei auch etwas eingetragen hat.
- **Wann steht „Absprache nötig“?** Wenn mindestens zwei Parteien an einem Tag Fest oder Vielleicht eingetragen haben. Nutzer derselben Partei sind gemeinsam an Bord und lösen keine Absprache aus. Haben alle beteiligten Parteien bis auf höchstens eine „Gemeinsam mit anderen Parteien“ angehakt, zeigt der Kalender „gemeinsam“. Können alle anderen Parteien an einem Tag nicht (alle ihre Mitglieder haben „Kann nicht“ eingetragen), steht bei euch „frei“. Es ist immer nur ein Hinweis, nichts wird gesperrt. Pro Tag gibt es Kommentare für die Absprache.
- **Feiertage:** Baden-Württemberg schlicht mit Namen; Basler Feiertage mit Schweizer Flagge nur, wenn sie in BW keiner sind (praktisch nur der 1. August). Die App berechnet sie selbst, auch Ostern und Pfingsten.
- **Termine** (Kranen, Transport, Werft, Arbeitseinsatz) sperren keine Tage. Jede Person sagt zu, vielleicht oder ab. Mit **„In den Kalender“** landet der Termin mit Erinnerung am Vortag im iPhone-Kalender.
- **Kosten:** Jede Ausgabe zählt im Kalendermonat, in dem sie anfällt, auch Jahresbeiträge. Der Durchschnitt pro Monat lässt sich über 12, 24 … Monate oder seit Kauf anzeigen. Posten mit festem Preis (Versicherung, Liegeplatz, Winterlager) einmal unter **Kosten → Regelmäßig** anlegen; ändert sich der Preis: Eintrag antippen → **„Betrag ändert sich ab …“**.
- **Belege:** Beim Erfassen ein Foto machen oder ein PDF wählen, wenn die Rechnung per E-Mail kam (in Mail das PDF antippen → Teilen → „In Dateien sichern“, dann in der App auswählen). Fotos werden verkleinert, PDFs bis 15 MB unverändert gespeichert.
- **Mängel:** mit beliebig vielen Fotos aus der Kamera. Mit **„Erledigt“** lässt sich gleich die Ausgabe mit Beleg erfassen.
- **Fristen** (Gasprüfung, Feuerlöscher, Kündigungsfristen …) erscheinen 30 Tage vorher in der Übersicht. Wiederkehrende Fristen rücken nach „Erledigt“ automatisch weiter. Für eine Erinnerung aufs Handy die Frist öffnen → „In den Kalender“ (Hinweis zwei Wochen vorher und am Tag).
- **Verkauf:** erst beim Verkauf unter Einstellungen → Verkauf eintragen. Dann zeigt die Auswertung die Gesamtbilanz: Kaufpreis minus Erlös plus alle Kosten, auch pro Monat Besitz.
- **Sicherung:** Im kostenlosen Tarif macht Supabase keine Backups. Daher alle paar Monate unter **Einstellungen → Datensicherung → Komplette Sicherung (ZIP)** speichern, z. B. in iCloud Drive. Sie enthält alle Daten, die Ausgaben als Tabelle, alle Belege und alle Mängel-Fotos.
- **Speicher:** Bei etwa 40 bis 60 Belegen und einigen Mängel-Fotos pro Jahr fallen 20 bis 35 MB an. Der kostenlose Speicher von 1 GB reicht damit viele Jahre.
- **Pausieren:** Kostenlose Supabase-Projekte schlafen nach 7 Tagen ohne Nutzung ein. Die Automatik aus Schritt 4 pingt montags und donnerstags. Lädt die App trotzdem nicht: bei Supabase einloggen und im Projekt auf **„Restore project“** klicken. Die Daten bleiben erhalten.
- **Updates:** Geänderte Dateien bei GitHub erneut hochladen; die App lädt die neue Version beim nächsten Öffnen. Hat sich `schema.sql` geändert, sie im SQL-Editor einfach noch einmal komplett ausführen. Das ist gefahrlos, vorhandene Daten bleiben erhalten.
- **Darstellung:** Farbwelten Salbei (Standard), Klar und Graphit, pro Gerät. Salbei und Klar folgen automatisch dem Dunkelmodus des iPhones.
