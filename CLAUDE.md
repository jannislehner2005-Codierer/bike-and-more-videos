# BIKE & MORE – tägliche Bike-Technik-Shorts

Remotion + three.js projekt für 9:16-Erklärvideos (deutsch, 35–50 s) im Stil der waxcycle-Reels.
Kanal: TikTok „Bike & More“ (Metricool-Marke **8696074**, ehemals „Zugriff Verweigert“, Zeitzone Europe/Berlin).
Firma dahinter: BIKE & MORE, Nattheim (Bike-Fitting, Service, uVida E-Bikes) – **Firmenname nie im Video**,
Abspann immer nur „Folge für mehr Bike-Technik“.

## Täglicher Auftrag (geplante Aufgabe)
Jeden Tag **3 neue Videos** zu **aktuellen, trendenden Themen** produzieren und in Metricool für den
**Folgetag 12:00 / 15:00 / 19:00** (Europe/Berlin) auf TikTok einplanen (autoPublish true, direkt veröffentlichen).
Jedes Video soll **besser** sein als die vorherigen: lies `content/learnings.md` zuerst, wende alles an, und
ergänze am Ende neue Erkenntnisse.

### Ablauf pro Lauf
1. **Setup**: `npm ci` und `pip install -q scipy` (numpy ist da). Chromium: `/opt/pw-browsers/chromium`.
2. **Themen** (3 Stück): WebSearch nach aktuellen Rad-Trends (Saison, News, TikTok/Reddit-Fragen, neue Produkte,
   Werkstatt-Klassiker mit Saisonbezug). Mix aus Technik (Mechanik erklären) und Service/Fitting/E-Bike.
   Nie ein Thema aus `content/topics.md` wiederholen; dort eintragen. **Pflicht vor dem Skript:** Metricool-Analytics
   (TKPO02/05/07/08) lesen – der Kanal enthält auch Videos, die nicht in topics.md stehen.
3. **Skript** je Video: 95–130 Wörter (≈ 38–48 s). Struktur: Hook-Frage (≤ 2 s) → Problem → Mechanik/Ursache
   sichtbar machen → Lösung/Tipp mit konkreter Zahl → kurzer Service-Bezug → „Folge für mehr Bike-Technik.“
   Zahlen ausschreiben, wenn der Sprecher sie sonst falsch liest („hundertfünfundvierzig“).
4. **Stimme** (ElevenLabs, nur 1 Take → `generations_count: 1` explizit, Standard ist 2): `creative_generate_speech`,
   voice_id `h3fJkmTyJWLly2vQcTOA` (Arne), model_id `eleven_v4`. Datei von elevenlabsusercontent.com laden →
   `public/vo/<slug>.mp3`, dann `ffmpeg -i public/vo/<slug>.mp3 -af "loudnorm=I=-16:TP=-1.5:LRA=11" -ar 48000 public/audio/vo_<slug>.wav`.
5. **Wort-Timings**: `creative_transcribe_audio` (model `eleven_scribe_v1`, gleicher flow, connect_from = Sprach-Node)
   → `src/data/<slug>.words.json` im Format `[{"text","start","end"}]` (Sekunden). Text mit Skript abgleichen.
6. **Musik** (kostenlos, per Code, **keine** ElevenLabs-Musik):
   `python3 scripts/music.py --out public/audio/music_<slug>.wav --duration <VO-Länge+3> --seed <YYYYMMDDn> --style lofi|house|ambient --bed`
   (`--bed` = −31 LUFS unter der −16-LUFS-Stimme). Stil pro Tag variieren.
7. **Szene** bauen: `src/videos/<slug>/<Name>.tsx` (+ eigene Rig-/Mechanik-Dateien), in `src/Root.tsx` registrieren
   (1080×1920, 30 fps, Dauer = Ende der Stimme + ~1,5 s). Alle Timings aus den Wort-Timings ableiten (`wordAt`).
8. **Prüfen vor dem Rendern**: `npx tsc --noEmit`, Standbilder `node scripts/stills.mjs <Comp> <outDir> 0.5 <frames>`
   an allen Schlüsselmomenten ansehen (Read-Tool) und korrigieren, bis jede Szene sauber kadriert ist.
9. **Rendern** (Schritte 9+10 in einem, 4× schneller: `scripts/final.sh <Comp> <slug> <datum> <n> <frames>`; einzeln immer so, sonst kaputte Frames):
   `npx remotion render <Comp> out/<slug>.mp4 --gl=swangle --concurrency=1 --crf=17 --audio-bitrate=192k --browser-executable=/opt/pw-browsers/chromium`
   (~0,45 s/Frame). Danach `python3 scripts/find_glitches.py out/<slug>.mp4` → muss 0 Treffer melden.
10. **Finalisieren**: `ffmpeg -i out/<slug>.mp4 -c:v copy -af "alimiter=limit=0.85:level=false" -c:a aac -b:a 192k -movflags +faststart out/<datum>_<n>_<slug>.mp4`.
    Ziel ≈ −14 LUFS, True Peak < −1 dBTP. Kontaktbogen ansehen (`ffmpeg -vf "fps=1/3,scale=270:-1,tile=4x4"`).
11. **Hosten**: `scripts/publish_media.sh out/<datum>_<n>_<slug>.mp4 …` → druckt die öffentlichen Raw-URLs
    (Branch `media`, ohne Historie, hält die letzten 7 Tage). Projektcode auf `main` committen und pushen.
12. **Einplanen** (Metricool `createScheduledPost`, blogId `8696074`): providers `[{"network":"tiktok"}]`,
    media `[<raw-URL>]`, autoPublish true, draft false, publicationDate `{dateTime, timezone:"Europe/Berlin"}`,
    tiktokData `{title, privacyOption:"PUBLIC_TO_EVERYONE", isAigc:true, autoAddMusic:false}`.
    Caption: Hook-Frage + 1–2 Sätze Nutzen + Frage an die Community + 5–7 Hashtags (#bikeandmore #fahrradtechnik …).
    Danach mit `getScheduledPosts` prüfen, dass alle 3 Posts mit Medien drin sind.
13. `content/topics.md` und `content/learnings.md` aktualisieren, committen, pushen (main).

## Look (verbindlich, siehe bestehende Videos Freilauf / Wachs / Sattel)
- 3D in `ThreeCanvas` + `PostPass` (`src/three/Studio.tsx`): Look `"metal"` (realistisch, ACES, Verlauf
  `#c3c8cf → #1a2536`) oder `"toon"` (Sobel-Kanten, Line-Art). Materialien nur über `mat(kind, look, opts)`.
- Overlay (`src/ui/Overlay.tsx`): Wort-für-Wort-Untertitel `Captions` (y≈0.68, Nunito 900, weiß mit Navy-Kontur,
  aktives Wort `#bfe4f3`), Label-Chips navy `#14244b` mit Rand `#a9c4dc` (y≈0.15 oben, Ankerchips per 3D-Projektion),
  Titel-Chip, Endkarte „Folge für mehr Bike-Technik“.
- Kamera: `orbit(target, d, az, el, fov)` + `camLerp`, weiche Fahrten, jede Aussage hat ein klares Bild.
  Bewegung erklärt Mechanik (drehende Teile, Explosionsansichten, Glow-Hervorhebungen, Messbögen/Winkel).
- Wiederverwendbar: `src/three/parts.tsx` (Kette `Chain` + `driveSync`, `Sprocket`, `Chainring`, `Cassette`,
  `Wheel`, `Tube`, `Limb`, `Ball`, Freilauf-Teile), `src/videos/sattel/rig.tsx` (komplettes Rennrad `Bike`,
  Fahrer `Rider` mit IK aus `rigMath.ts`, `KneeArc`, `MeasureLine`, `FloorShadow`).

- Seit 2026-12-26: `src/three/kit.tsx` (Kamera-Tracks mit Schnitten, `anchor`, `ordered`, Pfeile, Winkelbogen, `Sfx`, `Voice`),
  Schaltwerk/3D-Kette (`schaltauge/rig.tsx`), MTB/Person/Trail (`zoll32/rig.tsx`), verformbarer Reifen/Querschnitt/Pumpe/Schnee
  (`auflageflaeche/rig.tsx`), Manometer (`src/ui/Dial.tsx`), Standbild-Übersicht `scripts/sheet.sh`.

## Technische Fallen (alle schon einmal passiert)
- **Nie Geometrie pro Frame neu erzeugen** (Chrome läuft sonst nach ~500 Frames voll): `useMemo` nur mit
  primitiven Abhängigkeiten (keine Objekt-Literale!), variable Längen per Einheitsgeometrie + `scale`,
  `useEffect(() => () => geo.dispose(), [geo])`. `mat()`-Optionen (opacity/emissive) quantisieren.
- Immer `--concurrency=1` (mit mehreren Tabs entstehen gekachelte/defekte Frames) und `--gl=swangle`.
- Kette: Laufrichtung über `driveSync` koppeln (Kettenoffset = Kurbel·R1 + phase1, Ritzel = rear0 + Kurbel·ratio).
- Chips nicht in die Untertitel-Zone (y 0.6–0.75) oder über die oberen Chips legen; Ankerchips auf
  x∈[0.2,0.8], y∈[0.235,0.6] begrenzen.
- `gh` CLI hat kein gültiges Token – Git-Push über die Session-Proxy funktioniert, GitHub-API nicht.

## Credits
ElevenLabs (Creator, ~126k Zeichen/Monat, Reset ~13. des Monats): nur Stimme (~700/Video) + Scribe.
Keine Musik/SFX über ElevenLabs – Musik und Klicks per Code. Vor dem Lauf `account_get_usage` prüfen;
wenn < 5.000 übrig: nur so viele Videos wie das Budget erlaubt und das in `content/learnings.md` notieren.
