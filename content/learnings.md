# Learnings – Qualität steigt mit jedem Lauf

Vor jeder Produktion lesen und anwenden. Nach jeder Produktion neue Punkte ergänzen (kurz, konkret, datiert).

## Format & Dramaturgie
- Hook in den ersten 1,5 s: Frage als großer Titel-Chip + sofort Bewegung im Bild. Kein ruhiger Einstieg.
- Jeder Satz hat ein eigenes Bild (Kameraschnitt/-fahrt oder Hervorhebung). Nichts erzählen, was man nicht sieht.
- Konkrete Zahl im Video (z. B. „145–150°“, „0,5 %“) – als Chip oder Messbogen einblenden.
- Ende: kurzer Service-Bezug (ohne Firmennamen), dann „Folge für mehr Bike-Technik“ als Endkarte.

## Visuell
- Abstrakte Indikatoren (Linien, Winkelbögen, Pfeile, Glow auf Metallteilen) statt Glows auf Körperteilen
  (Becken-Glow sah wie eine Windel aus → Neigungsbalken war viel klarer).
- Hook-Einstellung zeigt das ganze Objekt; Close-ups erst danach. Kadrierung immer per Standbild prüfen.
- Ankerchips müssen dem 3D-Punkt folgen, aber innerhalb x∈[0.2,0.8], y∈[0.235,0.6] bleiben.
- Bewegungsrichtung physikalisch korrekt (Kette/Ritzel per `driveSync`, Kurbel dreht vorwärts).

- Untertitel-Zone frei halten: der erklärende Kontaktpunkt (Boden, Röllchen, Wurzel) gehört auf y ≤ 0,62 →
  Kamera-Target ~10 % der Bildhöhe unter das Motiv legen. Ganze Räder/Personen brauchen deutlich mehr Abstand.
- Farbcode: rot = falsch/Defekt, grün = richtig, türkis = Bauteil im Fokus (`mat("red"|"green"|"accent")`).
- Schnitte (`key(..., true)`) am Satzanfang statt langer Fahrten durch leeren Raum: jeder Satz startet mit fertigem Bild.
- Wenn eine Größe zur Verdeutlichung überhöht ist, das im Chip dazuschreiben.

## Technik
- **Themen-Dubletten**: vor dem Skript IMMER die Metricool-Analytics lesen (`TKPO02, TKPO05, TKPO07, TKPO08`, letzte
  6 Wochen). Auf dem Kanal laufen auch Videos, die nicht aus diesem Repo stammen – `topics.md` allein reicht nicht.
- `generations_count` ist im Connector inzwischen standardmäßig **2** → für 1 Take explizit `1` übergeben.
- `creative_get_flow_run_status` liefert die Wort-Timings (`words`) schon beim Sprach-Node mit: kein Scribe nötig.
- `wordAt(words, w, n)` ist klein-/großschreibungsunabhängig: „Das“ #0 kann „das neue“ sein. Szenenstarts immer in
  `ordered({...})` (kit.tsx) packen – wirft sofort, wenn die Reihenfolge nicht stimmt.
- swangle ist einfädig: `scripts/final.sh <Comp> <slug> <datum> <n> <frames>` rendert 4 Viertel in 4 getrennten
  Browsern (je 1 Tab, PCM-Ton, nahtlos verkettet) + Glitch-Check + Mastering + Kontaktbogen.
- `scripts/sheet.sh <Comp> <spalten> <sek,sek,…>` = Standbild-Übersicht in ~30 s (3 Browser, ein Bundle).
- Render nur mit `--concurrency=1 --gl=swangle`; danach `scripts/find_glitches.py` (muss 0 melden).
- Speicherlecks vermeiden (siehe CLAUDE.md) – bei „Chrome ran out of memory“ sofort nach Geometrie suchen,
  die pro Frame neu entsteht.
- Musik: `scripts/music.py --bed` (−31 LUFS). Klicks/SFX per Code (`scripts/sfx_click.py` als Vorlage).
- Metricool übernimmt Medien beim Einplanen in den eigenen Speicher (static.metricool.com) – Raw-URL
  vom Branch `media` reicht.

## Log
- 2026-12-15: Erste 3 Videos (Freilauf toon, Wachs metal, Sattel metal mit Fahrer-Rig) fertig, alle 0 Glitches,
  −14 LUFS. Musik ab jetzt per Code statt ElevenLabs.
- 2026-12-26: **0 Videos produziert/eingeplant – ElevenLabs-Budget leer.** 125.951 von 126.038 Credits verbraucht (87 übrig),
  Reset 13.01.2027 14:09 (Europe/Berlin). Kostenabfrage (`estimate_only`): ein halbes Skript (~375 Zeichen) = ~189 Credits,
  ein ganzes also grob 350. Bis zum Reset oder Aufladen ist mit Arne kein Video möglich. Für den 27.12. ist nichts eingeplant.
- 2026-12-26: `creative_generate_speech` hat inzwischen Default `generations_count` = 2 → für „genau 1 Take“ ausdrücklich
  `generations_count: 1` setzen, sonst kostet jede Stimme doppelt.
  (Nachtrag: Ein parallel laufender zweiter Lauf hatte die Credits verbraucht und die 3 Videos für den 27.12. produziert,
  siehe nächster Eintrag.)
- 2026-12-26 (für 27.12.): Schaltauge (metal), 32 Zoll (metal), Auflagefläche (toon).
  - Besser als bisher: echtes Schaltwerk mit 3D-Kettenlauf durch beide Röllchen (`schaltauge/rig.tsx`), umkippendes Rad,
    MTB mit variabler Laufrad- und Rahmengröße (`zoll32/rig.tsx`), Reifen, der sich am Boden wirklich verformt,
    Blick von unten durch Glas, Reifen-Querschnitt (`auflageflaeche/rig.tsx`), Manometer-Overlay (`ui/Dial.tsx`),
    eigene Soundeffekte per Code (`scripts/sfx.py`: rattle, thud, crash, hiss …).
  - Fehler: zuerst drei Themen vertont (Akku/Kälte, Bremse quietscht, Reifendruck), die am 17.12. schon liefen – erst
    danach die Analytics gelesen. Akku und Bremse verworfen (~670 Credits). Das Reifen-Audio wurde um den schon gezeigten
    Kälte-Teil gekürzt und auf Auflagefläche/Grip gedreht.
  - Analytics 16.–24.12. (Views): Bremse quietscht 9.270, Kettenverschleiß 8.701, 10er-Ritzel 5.595, Tubeless 3.186; alles
    andere 160–470 (E-Bike-Akku-Themen 290–400). → Antrieb, Bremse, konkrete Defekte/Mythen bevorzugen, Akku sparsam.
  - ElevenLabs: Reset 13.01.2027, bis dahin praktisch leer: **Rest 87 von 126.038** Credits. Ein Take kostet derzeit ~340 (50 %-Rabatt) → bis dahin ist kein
    neues Video mit dieser Stimme möglich, außer es werden Credits nachgekauft.
  - Nächstes Mal: Zahlen aus Fachmagazinen waren nur über Suchauszüge prüfbar (bike-magazin.de, bikeradar.com sind im
    Netzwerk gesperrt) – nur belegte Zahlen ins Skript nehmen.
  - `vo_*.wav`/`music_*.wav` werden nicht mehr eingecheckt (13 MB/Video). Neu erzeugen: loudnorm aus `public/vo/<slug>.mp3`;
    Musik-Seeds: schaltauge 202612271 house 47 s, zoll32 202612272 lofi 47 s, auflageflaeche 202612273 ambient 39 s.
  - Speichen-Flackern (Strobing): `find_glitches.py` schlug an, weil das Rad pro Frame ~1 Speichenteilung weiterdrehte.
    Regel: Drehung pro Frame < 1/2 Speichenteilung (24 Speichen ≈ < 3,9 rad/s), Kette ~12 cm/s. Danach 0 Treffer.
  - Ergebnis: alle 3 mit 0 Glitches, −13,8 bis −14,2 LUFS, TP ≤ −1,1 dBTP; eingeplant 27.12. 12/15/19 Uhr (PENDING).
- 2026-12-27 (für 28.12.): **0 Videos produziert/eingeplant – ElevenLabs-Budget weiter leer** (125.951 von 126.038 verbraucht,
  87 übrig, ein Take ~340; Reset 13.01.2027). Bis zum Reset oder Nachkauf scheitert jeder Lauf daran → zuerst
  `account_get_usage` prüfen und bei < 340 Credits sofort abbrechen, ohne Setup und Themenrecherche.
  - Am 28.12. um 15:00 ist bereits ein Bike-Video eingeplant, das nicht aus diesem Repo stammt (Kassette/Bandbreite).
    Vor dem Einplanen auch einzelne belegte Slots beachten; 12:00 und 19:00 sind frei.
- 2026-12-28 (für 29.12.): **0 Videos produziert/eingeplant – ElevenLabs-Budget weiter leer** (87 Credits übrig, ein Take ~340;
  Reset 13.01.2027). Setup und Recherche übersprungen.
  - Kanal-Check: keine aktiven Cybersecurity-Posts. Für den 28.–30.12. sind 5 Bike-Videos aus einer anderen Quelle eingeplant
    (28.12. und 29.12. je 15/19 Uhr, 30.12. 15 Uhr); die 4 neuen Themen stehen jetzt in `topics.md`. Am 29.12. ist nur 12:00 frei.
- 2026-12-29 (für 30.12.): **0 Videos produziert/eingeplant – ElevenLabs-Budget weiter leer** (87 Credits übrig, ein Take ~340;
  Reset 13.01.2027). Setup und Recherche übersprungen.
  - Kanal-Check: keine aktiven Cybersecurity-Posts. Aus der anderen Quelle sind eingeplant: 30.12. und 31.12. je 15/19 Uhr,
    01.01. 15 Uhr; 4 neue Themen in `topics.md` nachgetragen. Am 30.12. ist nur 12:00 frei.
- 2026-12-30 (für 31.12.): **0 Videos produziert/eingeplant – ElevenLabs-Budget weiter leer** (87 Credits übrig, ein Take ~340;
  Reset 13.01.2027). Setup und Recherche übersprungen.
  - Kanal-Check: keine aktiven Cybersecurity-Posts. Aus der anderen Quelle sind eingeplant: 30.12. und 31.12. je 15/19 Uhr,
    01.01. 15 Uhr, 02.01. 19 Uhr; 1 neues Thema in `topics.md` nachgetragen. Am 31.12. ist nur 12:00 frei.
- 2027-01-01 (für 02.01.): **0 Videos produziert/eingeplant – ElevenLabs-Budget weiter leer** (87 Credits übrig, ein Take ~340;
  Reset 13.01.2027). Setup und Recherche übersprungen.
  - Kanal-Check: keine aktiven Cybersecurity-Posts. Aus der anderen Quelle sind eingeplant: 01.01. und 02.01. je 15/19 Uhr,
    03.01. 15 Uhr; 3 neue Themen in `topics.md` nachgetragen. Am 02.01. ist nur 12:00 frei.
- 2027-01-02 (für 03.01.): **0 Videos produziert/eingeplant – ElevenLabs-Budget weiter leer** (87 Credits übrig, ein Take ~340;
  Reset 13.01.2027, 14:09). Setup und Recherche übersprungen.
  - Kanal-Check: keine aktiven Cybersecurity-Posts. Aus der anderen Quelle sind eingeplant: 02.01. 15/19 Uhr, 03.01. 15 Uhr
    (alle schon in `topics.md`). Am 03.01. sind 12:00 und 19:00 frei, ab 04.01. ist gar nichts eingeplant.
