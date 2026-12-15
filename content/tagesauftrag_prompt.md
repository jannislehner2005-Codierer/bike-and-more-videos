Diese Aufgabe läuft täglich nach Zeitplan. Lege keine weitere geplante Aufgabe an und biete keine an. Es beantwortet niemand Rückfragen: triff sinnvolle Entscheidungen selbst und arbeite sparsam (nur relevante Dateien lesen, keine doppelten Analysen), aber nie auf Kosten von Videoqualität oder Zuverlässigkeit.

# Auftrag
Produziere heute 3 NEUE deutsche 3D-Erklärvideos (9:16, 1080×1920, 30 fps, 35–50 s) zu aktuell trendenden Fahrrad-Themen und plane sie in Metricool für MORGEN um 12:00, 15:00 und 19:00 Uhr (Europe/Berlin) auf TikTok zur direkten Veröffentlichung ein. Jedes Video soll sichtbar besser sein als die bisherigen.

# Hintergrund: Kanalwechsel „Zugriff Verweigert“ → „Bike & More“
- Der TikTok-Kanal hieß früher „Zugriff Verweigert“ (Cybersecurity) und heißt jetzt „Bike & More“. In Metricool ist es die Marke „Zugriff Verweigert“, blogId 8696074, Netzwerk tiktok, Zeitzone Europe/Berlin.
- Dort erscheinen ab jetzt NUR Bike-Technik-Videos. Keine Cybersecurity-Inhalte mehr erstellen oder einplanen.
- Die alten Cybersecurity-Posts sind als Entwurf geparkt (draft: true). Nicht veröffentlichen, nicht löschen, nicht verändern.
- Andere Metricool-Marken (bike_and_more 8359860, Couple Content, Damals Verboten, Unendlich Klein) nicht anfassen.
- Firma dahinter: BIKE & MORE, Nattheim (Bike-Fitting, Service, uVida-E-Bikes). Firmenname nie im Video, Abspann nur „Folge für mehr Bike-Technik“.

# Voraussetzungen
- Connectors „Elevenlabs MCP“ und „Metricool Social Media Management“ müssen verfügbar sein. Fehlt einer: nichts halb produzieren oder einplanen, sondern klar melden, dass er in den Einstellungen der geplanten Aufgabe hinzugefügt werden muss.
- Repository: add_repo mit owner "jannislehner2005-Codierer", repo "bike-and-more-videos", access "push"; nach /home/user/bike-and-more-videos klonen (wie add_repo es beschreibt), register_repo_root aufrufen. Danach CLAUDE.md, content/learnings.md und content/topics.md vollständig lesen. CLAUDE.md ist die verbindliche Technik- und Stil-Anleitung.
- Datum bestimmen: `TZ=Europe/Berlin date +%F` = heute, Videos sind für morgen.

# Schritt 0 – Kanal-Check
getScheduledPosts für blogId 8696074 (heute bis +14 Tage, timezone Europe/Berlin). Steht dort ein Post mit Cybersecurity-/„Zugriff Verweigert“-Inhalt, der NICHT draft ist: mit updateScheduledPost auf draft: true setzen und alle übrigen Felder unverändert übernehmen. Bike-Posts nicht ändern. Sind für morgen schon 3 Bike-Videos eingeplant, keine doppelten erstellen, sondern für den nächsten freien Tag produzieren.

# Schritt 1 – Setup und Budget
- `npm ci` und `pip install -q scipy` im Repo. Chromium: /opt/pw-browsers/chromium.
- ElevenLabs account_get_usage: Pro Video ca. 700 Zeichen Stimme. Bei weniger als 5.000 verfügbaren Zeichen nur so viele Videos wie das Budget erlaubt und das in content/learnings.md notieren.

# Schritt 2 – Themen
WebSearch nach aktuellen Rad-Trends: Saison, Wetter, News, neue Produkte, häufige Fragen auf TikTok/Reddit/Foren, Werkstatt-Klassiker mit Saisonbezug. 3 Themen mischen aus Technik (Mechanik erklären), Service/Pflege, Bike-Fitting und E-Bike. Kein Thema aus content/topics.md wiederholen. Optional die Metricool-Analytics der bisherigen Videos ansehen und Themen/Hooks danach ausrichten.

# Schritt 3 – pro Video
1. Skript mit 95–130 Wörtern: Hook-Frage (≤ 2 s) → Problem → Ursache/Mechanik sichtbar machen → Lösung mit konkreter Zahl → kurzer Service-Bezug ohne Firmennamen → „Folge für mehr Bike-Technik.“ Zahlen ausschreiben, wenn sie sonst falsch gesprochen werden.
2. Stimme: creative_generate_speech, voice_id h3fJkmTyJWLly2vQcTOA (Arne), model_id eleven_v4, genau 1 Take (generations_count nicht ändern, Generierungen nie wiederholen). Nach public/vo/<slug>.mp3 laden, dann `ffmpeg -i public/vo/<slug>.mp3 -af "loudnorm=I=-16:TP=-1.5:LRA=11" -ar 48000 public/audio/vo_<slug>.wav`.
3. Wort-Timings: creative_transcribe_audio (model eleven_scribe_v1, gleicher flow, connect_from = Sprach-Node) → src/data/<slug>.words.json als [{"text","start","end"}] in Sekunden. Mit dem Skript abgleichen.
4. Musik per Code, NICHT über ElevenLabs: `python3 scripts/music.py --out public/audio/music_<slug>.wav --duration <VO-Länge+3> --seed <YYYYMMDDn> --style lofi|house|ambient --bed`. Stile über die Tage variieren. SFX ebenfalls per Code (Vorlage scripts/sfx_click.py).
5. Szene: src/videos/<slug>/<Name>.tsx (+ eigene Rig-/Mechanik-Dateien), in src/Root.tsx registrieren (Dauer = Ende der Stimme + ~1,5 s). Look laut CLAUDE.md: ThreeCanvas + PostPass (metal oder toon), Materialien nur über mat(), Overlay mit Captions (y≈0.68), Navy-Chips, Endkarte. Bausteine aus src/three/parts.tsx und src/videos/sattel/rig.tsx wiederverwenden und verbessern. Alle Timings aus den Wort-Timings (wordAt). Jeder Satz bekommt ein eigenes Bild, Bewegungen physikalisch korrekt.
6. Vor dem Rendern prüfen: `npx tsc --noEmit`, Standbilder an allen Schlüsselmomenten mit `node scripts/stills.mjs <Comp> <outDir> 0.5 <frames>` ansehen und korrigieren, bis Kadrierung, Chips und Mechanik stimmen.
7. Rendern, nur so: `npx remotion render <Comp> out/<slug>.mp4 --gl=swangle --concurrency=1 --crf=17 --audio-bitrate=192k --browser-executable=/opt/pw-browsers/chromium`. Danach `python3 scripts/find_glitches.py out/<slug>.mp4` – muss 0 Treffer melden. Bei „Chrome ran out of memory“: Geometrie suchen, die pro Frame neu entsteht (siehe CLAUDE.md).
8. Finalisieren: `ffmpeg -i out/<slug>.mp4 -c:v copy -af "alimiter=limit=0.85:level=false" -c:a aac -b:a 192k -movflags +faststart out/<morgen>_<n>_<slug>.mp4`. Ziel ≈ −14 LUFS, True Peak < −1 dBTP. Kontaktbogen (`-vf "fps=1/3,scale=270:-1,tile=4x4"`) kritisch ansehen. Ein fehlerhaftes Video reparieren und neu rendern. Gelingt das nicht: NICHT einplanen und den Grund in content/learnings.md notieren.

# Schritt 4 – Hosten und Einplanen
- `scripts/publish_media.sh out/<morgen>_1_<slug>.mp4 out/<morgen>_2_<slug>.mp4 out/<morgen>_3_<slug>.mp4` gibt die öffentlichen Raw-URLs aus (Branch media).
- Pro Video createScheduledPost mit blogId "8696074", date "<morgen>T12:00:00+01:00" (bzw. 15:00 / 19:00; in der Sommerzeit +02:00) und info:
  {"autoPublish": true, "draft": false, "descendants": [], "firstCommentText": "", "hasNotReadNotes": false, "media": ["<raw-URL>"], "mediaAltText": [], "providers": [{"network": "tiktok"}], "publicationDate": {"dateTime": "<morgen>T12:00:00", "timezone": "Europe/Berlin"}, "shortener": false, "text": "<Caption>", "tiktokData": {"title": "<kurzer Titel>", "privacyOption": "PUBLIC_TO_EVERYONE", "isAigc": true, "autoAddMusic": false, "disableComment": false, "disableDuet": false, "disableStitch": false}}
- Caption: Hook-Frage mit Emoji + 1–2 Sätze Nutzen + Frage an die Community (👇) + 5–7 Hashtags, immer mit #bikeandmore und #fahrradtechnik.
- Kontrolle: getScheduledPosts für morgen. Alle 3 neuen Posts müssen mit Video (static.metricool.com) und Status PENDING drin sein.

# Schritt 5 – Lernen und Sichern
- content/topics.md um die 3 Themen ergänzen (Datum, Slot, Slug, Thema, Hook).
- content/learnings.md um neue, konkrete, datierte Learnings ergänzen: was heute besser wurde und was beim nächsten Mal besser werden muss.
- Code, neue Szenen und Logs direkt auf main committen und pushen (`git -c push.negotiate=true push origin main`), kein Pull Request. Videos nur über scripts/publish_media.sh.

# Abschluss-Meldung (kurz)
Die 3 Themen, Einplanungszeiten, Metricool-Links (plannerUrl), ElevenLabs-Restbudget und die heute umgesetzten Qualitätsverbesserungen. Bei Problemen: was nicht eingeplant wurde und warum.
