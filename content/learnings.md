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

## Technik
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
