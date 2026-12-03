# Anatomy-Figuren im video-builder: Prüfung und Vorschlag für ein Format „Anatomie/Aufbau“

Stand: 3. Dezember 2026. Der Fork liegt auf `c-kraus/anatomy`, Zweig `thws-stil`, lokal unter `~/Dev/anatomy-thws`. **Nachtrag:** Das Format „Aufbau“ ist seit `thws-skills` 828ea36 im video-builder eingebaut (`references/formate.md`, Storyboard-Vorlage, `SKILL.md`); erstes Video: „Why the slowest station sets the pace“ (1:51).

## Kurzfassung

- **Die Aufnahme funktioniert ohne Änderung am video-builder.** Die Videofassung einer Anatomy-Figur (`build.mjs --video`) erfüllt denselben Vertrag wie `engine.js`: `window.render(s, t)`, `window.SCENES` mit `name`, `dur` und `last`, `window.E.check()` sowie `?s=&t=`.
- Ich habe drei Prüfungen gemacht:
  - `capture.py check` aus dem video-builder lief unverändert (über `uv run --with playwright`) und meldete „layout: no warnings“.
  - `scripts/film.mjs clips` hat drei MP4 aufgenommen: 1920 × 1080, 30 fps, H.264, dieselben ffmpeg-Parameter wie `capture.py`, dazu `scenes.json`.
  - Zwei Aufnahmen desselben Bildes waren byte-gleich, die Bilder sind also deterministisch.
- **Ein eigenes Format lohnt sich**, und zwar für Themen, deren Kern ein Mechanismus ist: Fertigungslinie, Getriebe, Kanban-Regelkreis, Lager mit Meldebestand, Regelkreis, Kostenwaage. Rechenwege, Prüfschemata und Essays bleiben bei ihren Formaten.
- Vorschlag: Der video-builder bekommt das Format **Aufbau** (Anatomie). Die Figur wird im Fork gebaut, der video-builder liefert Storyboard, Avatar, Sprechtext, Studio-Plan und Finish wie bisher.

## Was getestet wurde

| Prüfung | Ergebnis |
|---|---|
| `capture.py … check` (video-builder, unverändert) an `foerderband-video-en.html` | 3 Szenen, 26 s, `layout: no warnings` |
| `film.mjs … clips` an `foerderband-video.html` | `fb01_linie` 271 Bilder (16 s Aufnahmezeit), `fb02_engpass` 241 (14 s), `fb03_verbessern` 271 (15 s); h264, 1920 × 1080, 30/1, Pixelformat wie bei `capture.py` (JPEG-Einzelbilder → yuvj420p) |
| Zwei Aufnahmen von Bild (Szene 1, 4,2 s) | identisch (`cmp`) |
| Linienenden (`lines.mjs`) Web und Video-Endpose | 0 von 66 Enden frei |
| Hover und Tastatur auf der Webseite (`drive.mjs`) | Tasten 1–3 wählen die Station, ← → ändern die Taktzeit, die Maus links/rechts setzt sie; Anzeige und `aria-valuetext` folgen; Konsole sauber |
| Anzeige gegen das Modell | 30 Stk./min bei Takt 2,0 s; 40 Stk./min, nachdem S2 auf 1,2 s verbessert wurde (Engpass wandert zu S3 mit 1,5 s). Gemessen im Modell: 30 bzw. rund 38–40/min im 5-s-Mittel |

Die Clips, der Kontaktbogen und ein Standbild der Webseite liegen unter `examples/foerderband/clips/`.

## Was dabei auffiel

1. **`last` in `scenes.json`.** `last` ist das Ende der letzten *Tween*-Bewegung. In einer Anatomy-Figur bewegt sich die Simulation aber die ganze Szene über (das Band läuft). `studio.py` warnt, wenn `last` zu nah am Ende des Sprechtexts liegt, und hier liegt `last` früh (1 s). Die Warnung bleibt also aus, und das ist richtig: Dauerbewegung braucht keine Pause vor dem Schnitt.
2. **Schnitte sind lückenlos.** Die Simulation läuft über die globale Zeit (`S.time`), Szene 2 beginnt also genau mit dem letzten Bild von Szene 1. Wenn `studio.py` einen Clip auf die Länge des Sprechtexts streckt (Standbild am Ende), steht das Band während des Überhangs still. Darum `dur` aus dem Sprechtext ableiten wie im Essay-Muster (`sc()`), nicht nachträglich verlängern.
3. **Lange Objekte werden klein.** Eine Linie mit drei Stationen füllt die Karte nur zu etwa 60 % der Höhe. Für das Format braucht es eine Kamerafahrt (Zoom auf einen Teil), siehe unten. Das lässt sich in `timeline` als Zustand `zoom: [x, y, s]` auf `.iso-stage` lösen, analog zu `E.place`.
4. **Aufnahmezeit.** Rund 1,7 s Rechenzeit je Sekunde Video bei dieser Figur (mit Simulation). Ein 90-s-Video braucht also etwa 2,5 min.
5. **Linienstärke.** Die 0,6 px des Originals sind auf 1080p zu dünn. Im Video setzt das Theme 1,5 px, im Web 0,8 px.
6. **Webschrift.** Die Seiten laden Inter von Google Fonts wie die Engine-Vorlagen. `film.mjs` und `capture.py` laden die Seite zweimal, damit die Schrift gemessen ist. Auf diesem Rechner ist Inter auch lokal installiert.

## Vorschlag: Format „Aufbau“ (Anatomie)

**Wann:** Ein Konzept lässt sich als Gerät, Anlage oder Ablauf mit beweglichen Teilen zeigen, und eine Zahl entsteht aus dem Mechanismus. Beispiele aus dem Wirtschaftsingenieurwesen:

- Engpass und Durchsatz (Förderband)
- Übersetzung und Drehmoment (Stirnradgetriebe)
- Kanban-Regelkreis (Regal mit Karten)
- Bestellpunkt und Sicherheitsbestand (Lager mit Füllstand)
- Break-even (Balkenwaage)
- Bullwhip-Effekt (vier Lager in Reihe)
- Regelkreis (Füllstandsregler)

**Nicht** für Rechenwege mit vielen Zwischenschritten (Rechenweg), Abwägungen (Abwägung) oder Begriffe ohne Mechanismus (Konzept, Essay).

**Dramaturgie (6–8 Clips, 60–120 s):**

| Clip | Bild | Sprechtext |
|---|---|---|
| Intro | Avatar | Frage aus der Praxis („Warum hilft eine schnellere Maschine manchmal gar nicht?“) |
| a01 Totale | Figur blendet ein, läuft im Normalbetrieb | Was man sieht, ein Satz pro Baugruppe |
| a02 Teil im Fokus | Zoom auf ein Teil, das Teil leuchtet orange (`lit`) | Der Fachbegriff, einmal, dann übersetzt |
| a03 Mechanismus | Die Figur läuft, die Anzeige zählt | Das Warum: wie aus dem Mechanismus die Zahl wird |
| a04 Eingriff | Ein Parameter ändert sich per Tween (Taktzeit, Übersetzung, Kartenzahl) | Vorhersage als rhetorische Frage, dann die Wirkung |
| a05 Überraschung | Die Wirkung an anderer Stelle (der Engpass wandert, der Bestand schwingt) | Die eigentliche Einsicht |
| a06 Merkregel | Figur gedimmt, Engine-Karte mit Formel oder Merksatz (`.final`) | Regel in einem Satz, gleiche Zahlen wie im Bild |
| Outro | Avatar | Wo es im Kurs weitergeht |

**Regeln, zusätzlich zu `stil.md`:**

- Eine Figur pro Video, ein Kamerastandpunkt. Bewegung kommt aus dem Mechanismus, Zooms nur auf Teile, die gerade erklärt werden.
- Genau ein oranger Teil pro Szene: Was besprochen wird, leuchtet, Erledigtes geht zurück auf Grau.
- Zahlen im Sprechtext = Zahlen in der Anzeige = Zahlen im Modell (`model.mjs`), gleiche Rundung.
- Keine Wörter in der Zeichnung außer höchstens einer Gravur. Beschriftungen stehen im Untertitel der Szene oder in einer Engine-Karte neben der Figur.

**Arbeitsablauf im video-builder:**

1. Quelle → Format „Aufbau“ → Storyboard mit Objektidee, Teileliste (40–80 Teile) und Modell (Zahlen, Schwellen) → Freigabe.
2. Figur im Fork bauen: `examples/<name>/build.mjs` nach dem Muster `foerderband`, interaktive Seite plus `--video`. Die Szenen und ihre Tweens kommen aus dem Storyboard. Die Zeiten setzt das `sc()`-Muster aus dem Sprechtext (EN 2,8, DE 2,3 Wörter/s).
3. Prüfen mit `film.mjs check` oder `capture.py check`, Kontaktbogen lesen, Linienprüfung.
4. Clips mit `capture.py clips` wie bei allen Formaten. Danach Upload, Studio-Plan mit Kostenschätzung, Rendern erst nach Bestätigung.
5. Die interaktive Seite gibt es als Beigabe für Moodle oder Quarto: dieselbe Figur zum Selbst-Ausprobieren.

**Was im video-builder zu ändern wäre (erst nach deiner Freigabe):**

- `references/formate.md`: Eintrag „Aufbau“ mit der Dramaturgie oben.
- `references/storyboard-vorlage.md`: Abschnitt für Objektidee, Teileliste und Modell.
- `SKILL.md`: Format in der Liste. Hinweis, dass die Figur im Skill `anatomy-thws` gebaut wird (Abhängigkeit, eigener Ordner, kein Kopieren des Kits).
- `assets/anim/`: keine neue Vorlage nötig, die Vorlage ist `examples/foerderband/` im Fork. Optional eine Kombi-Vorlage, wenn eine Engine-Karte neben der Figur stehen soll. Dafür die Figur als `<iframe>` oder per `fetch` einbetten und `render` durchreichen.
- `capture.py`: keine Änderung nötig.

**Was im Fork noch fehlt, bevor das Format produktiv ist:**

- Kamerafahrt (`zoom` auf Teile) in `timeline.mjs` und ein Fokus-Helfer, der einen Teil per Szene `lit` schaltet.
- Das `sc()`-Muster (Zeiten aus dem Sprechtext) als Helfer in `timeline.mjs`, damit EN und DE automatisch passen.
- Eine Kombination mit Engine-Elementen (Formelkarte, `.final`) auf derselben Bühne.
- Eine zweite Figur als Gegenprobe, z. B. das Stirnradgetriebe. Es hat Drehbewegung statt Fluss und prüft die Zeitleiste mit Federn.

## Risiken

- **Bauzeit.** Eine Figur der Größe „Figure“ braucht rund eine Stunde, eine dichte Anlage („Hero“) zwei bis vier. Das ist deutlich mehr als eine Engine-Szene. Darum lohnt sich das Format, wenn die Figur auch als interaktive Seite im Kurs bleibt.
- **Upstream.** Der Fork lässt `iso-kit.mjs` unverändert, alles Neue liegt in eigenen Dateien (`kit/thws.mjs`, `kit/timeline.mjs`, `scripts/film.mjs`). Updates von `wheresryan22/anatomy` lassen sich so per `git fetch upstream` übernehmen. Die beiden kleinen Ergänzungen in `drive.mjs` und `inline-kit.mjs` können dabei Konflikte geben.
- **Kosten.** Keine neuen. HeyGen wird wie bisher nur für Intro und Outro genutzt, nach Bestätigung.
