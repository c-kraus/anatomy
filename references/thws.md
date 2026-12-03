# THWS-Fork: Stil, Sprache, Zeitleiste

Dieser Fork ergänzt Anatomy um drei Dinge. Alles Übrige im Skill gilt unverändert.

1. **THWS-Look** als Theme `thws`
2. **Deutsch/Englisch** in einer Build-Datei
3. **Skriptbare Zeitleiste**, damit sich eine Figur ohne Maus als Videoszene aufnehmen lässt

Die Vorlage ist `examples/foerderband/` (Fluss mit Warteschlangen). Eine zweite Figur ist `examples/venturi/` (Drehkörper mit `kit/lathe.mjs`, Glas, Teilchenströmung, Wassersäulen).

## 1. Look (`kit/thws.mjs`)

Die Werte stammen aus dem video-builder (`references/stil.md`, `assets/anim/engine.css`).

| Token | THWS-Wert | Wirkung im Kit |
|---|---|---|
| Papier, Karte, Seite | `#fff` | weißer Grund wie in den Videos |
| `--anatomy-lit` | `#FF6A00` | der eine hervorgehobene Teil (Kante, Lampe), sonst nichts orange |
| `--anatomy-lit-top` / `-lit-shade` | `#fff1e6` / `#ffd9bd` | Flächen des hervorgehobenen Teils leicht orange |
| `hi`, `mid`, `lo`, `faint` | `#262626`, `#8a8a8a`, `#b8b8b8`, `#dadada` | Graustufen wie im hellen Kit-Theme |
| `--anatomy-red` / `-green` | `#c0392b` / `#1f8a4c` | nur für ✓/✗, wie in `engine.css` |
| Schrift | Inter 400/600/800 | statt Mono; Tabellenziffern nur in der Anzeige |
| Kartenrahmen | 3 px `#e2e2e2`, Radius 14 px | wie `.card` im video-builder; `data-accent` macht ihn orange |
| Linienstärke | 0,8 px (Web), 1,5 px (Video) | im Video trägt eine 0,6-px-Linie auf 1080p nicht |

`thwsPage({ title, sub, lang, body, script })` baut die interaktive Seite: Titel, grauer Untertitel und ein kurzer oranger Strich über der Karte. `videoPage(...)` baut die 1920 × 1080-Bühne mit denselben Regeln wie `engine.css`:

- Titel 52 px links oben bei (150, 96), Untertitel 30 px grau
- Karte von x = 150 bis 1770
- nichts unter 1060 px
- Anzeige 34 px, Schlüsselwort orange (`.iso-readout-key`)
- keine Hinweiszeile, da es im Video keine Maus gibt

Die Regeln aus `craft.md` gelten weiter. Die Tonhierarchie bleibt (Basis `lo`, Struktur `mid`, Gegenstand `hi`). Genau **ein** Teil ist `lit` und damit orange: der Teil, den man gerade ansehen soll. Orange ist im THWS-Stil die einzige Akzentfarbe, also kein zweites Orange für Deko.

## 2. Sprache

Alle Texte (Kartentitel, Hinweis, Anzeige, Legende, Bildunterschrift, `aria-label`, Untertitel der Szenen) stehen in einer Tabelle `{ de: {...}, en: {...} }`. `words(table, lang)` wählt die Sprache, wobei fehlende englische Schlüssel auf Deutsch zurückfallen.

- Der Build nimmt `--lang en`. Ohne Angabe ist Deutsch eingestellt.
- `<html lang>` wird `de-DE` bzw. `en-GB`, wie es der video-builder für Zahlen erwartet.
- Zahlen in der Anzeige mit `toLocaleString`: deutsch `1,5 s`, englisch `1.5 s`, typografisches Minus.
- Englisch: britische Schreibung (*recognise*, *programme*).
- Höchstens ein graviertes Wort in der Zeichnung (hier `S1`…`S3`). Alle anderen Wörter stehen in der Karte und sind damit übersetzbar.

## 3. Zeitleiste (`kit/timeline.mjs`)

Für das Video ist jedes Bild eine reine Funktion von (Szene, Zeit). Das ist derselbe Vertrag wie bei der Engine des video-builder (`engine.js`):

```js
timeline({
  state: { c2: 2.0, glow: 0, show: 0 },            // alles, was sich ändern darf
  scenes: [
    { name: "fb01_linie", dur: 9, sub: "…", tw: [tw(0.3, 0.7, to("show", 0, 1))] },
    { name: "fb03_verbessern", dur: 9, sub: "…", tw: [tw(0.6, 2.0, to("c2", 2.0, 1.2))] },
  ],
  draw(S, stateAtTime) { … },                        // schreibt das SVG aus S
});
```

| Funktion | Zweck |
|---|---|
| `window.render(s, t)` | zeichnet Szene `s` zur Zeit `t`; frühere Szenen gelten mit ihrem Endzustand |
| `window.SCENES` | `[{ name, dur, last }]`, wobei `last` das Ende der letzten Bewegung ist (für `studio.py`) |
| `window.E.check()` | Layoutwarnungen: außerhalb des Bildes, unter 1060 px, Text zu lang, Anzeige außerhalb der Karte |
| `seite.html?s=2&t=3.5` | öffnet genau dieses Bild |
| `tw(start, dauer, fn)`, `to(key, a, b)`, `set(key, v)`, `pulseOf(key)` | Tweens auf den Zustand, Easing wie in `engine.js` |
| `S.time` | globale Uhr: Summe der früheren Szenen plus `t` |
| `fixedSim({ create, step, dt })` | Simulation mit festem Schritt bis `S.time`; jeder Schritt bekommt den Zustand, den die Zeitleiste zu seiner Zeit hatte |

Regeln, die aus dem Video-Engine-Vertrag folgen:

- **Keine Wanduhr in der Videoseite.** Kein `requestAnimationFrame`-Loop, kein `setTimeout`, kein `performance.now()`. Federn und Warteschlangen laufen über `fixedSim`. Darum sind die Bilder 29 und 30 bei jedem Lauf gleich.
- **Modelle mit Gedächtnis** (Puffer, Federn, Füllstände) laufen als festschrittige Simulation über die globale Zeit. Bei Sprüngen rückwärts beginnt die Simulation neu bei 0, vorwärts rechnet sie nur weiter. So bleiben Clips beim Aneinanderhängen lückenlos: Szene 2 beginnt genau dort, wo Szene 1 endet.
- **Bewegung erst ab 0,2–0,4 s** in jeder Szene, wie im video-builder.
- **Untertitel je Szene** über `sub`. Ein neuer Untertitel blendet von 0,3 bis 0,8 s ein, ein gleicher bleibt stehen.
- **Ein Modell für alles.** Seite, Video und Anzeige rufen dieselben Funktionen auf (`model.mjs`). `moduleScript(pfad)` aus `scripts/inline-kit.mjs` bettet die Datei ein.

## 4. Aufnehmen

```sh
node examples/foerderband/build.mjs --video            # foerderband-video.html (de)
node scripts/film.mjs examples/foerderband/foerderband-video.html check  shots/check
node scripts/film.mjs examples/foerderband/foerderband-video.html stills shots/st "0,0.5" "2,3"
node scripts/film.mjs examples/foerderband/foerderband-video.html clips  clips/   # MP4 je Szene + scenes.json
```

`film.mjs` hat dieselben Modi und Ausgaben wie `capture.py` des video-builder: 30 fps, H.264, yuv420p, crf 18, 1920 × 1080, `scenes.json` mit `dur` und `last`. Es braucht aber nur Node, Chrome und ffmpeg. Das Original funktioniert an derselben Seite ebenso:

```sh
uv run --with playwright python -I ~/Dev/thws-skills/video-builder/scripts/capture.py foerderband-video.html clips clips/
```

Ein Videoprojekt bringt seine eigene Dramaturgie mit, ohne `build.mjs` zu ändern:

```sh
node examples/foerderband/build.mjs --video --lang en --story anim/story.js --out anim/bottleneck.html
```

`story.js` ist ein Skript, das `const STORY = { state, scenes, overlays }` setzt. `scenes` hat dasselbe Schema wie oben (Zeiten am besten aus dem Sprechtext mit `sc()`/`tw()`). `overlays` sind absolut gesetzte HTML-Karten (Formel, Merksatz), deren Deckkraft der Zustand `ov_<id>` steuert. Weitere Zustände der Förderband-Figur: `on` (Band läuft), `focus` (−1 Engpass automatisch, −2 keiner, sonst Station), `mode` (`cycles`, `buffer`, `full`: was die Anzeige zeigt), `dim` (Figur abblenden).

In `drive.mjs` gibt es zwei neue Aktionen:

- `["render", s, t]` setzt ein Bild der Zeitleiste, danach z. B. `["shot", …]` oder `["lines", …]`.
- `["frames", dir, s, fps?]` schreibt alle Bilder einer Szene als PNG.

Die interaktive Seite behält Hover, Tastatur, Leerlauf-Tour und `prefers-reduced-motion`, so wie in `motion.md` beschrieben.

## 5. Prüfen

Prüf wie gewohnt (`verify.md`) und zusätzlich:

- `film.mjs … check` muss `layout: no warnings` melden. Lies `sheet.png`.
- Zwei Aufnahmen desselben Bildes (`stills "1,4.2"` zweimal) sind identisch.
- Die Anzeige stimmt in jedem Endbild mit dem Modell überein (Zahlen = Sprechtext).
- Die Linienprüfung läuft auf der Webseite und mit `["render", s, t]` in jeder Endpose.
