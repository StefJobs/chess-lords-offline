# Production du trailer (CHESS_LORDS_TRAILER.mp4, 10/12/2026)

Scripts de capture et de montage, isolés du jeu (aucune modification du code des joueurs).

1. `build-trailer-site.sh` : copie de la source + une ligne exposant `sfx`/`music` → `/tmp/trailer-site`.
2. `rec.mjs` : Chrome sans tête, 720 × 1280, horloge virtuelle (performance.now, Date.now, rAF, timers)
   avancée de 1/30 s par image ; captures PNG ; journal des bruitages (`sfx.play/blip/ui`).
3. Plans : `shot-intro` (Onishima M01, duel de la Dame), `shot-story map|esperia|sombre`, `shot-power
   swap|pact|divine`, `shot-capture fees|genie`, `shot-ignir` (Sylvestre M08), `shot-online` (vrai serveur
   `tools/dev-server.ts` + deux navigateurs), `test-baph` (Morts M04 phase 2, animation APPEAR).
4. `edit.py` : montage sur la grille musicale, ×3 au plus proche puis ÷2 (1080 × 1920), textes en police
   Chroniques royales (ton or, tirée de ChroniquesGlyphs.ts), assombrissement, illustration finale.
5. `sfx-render.mjs` : bruitages rejoués hors temps réel avec les recettes du jeu (OfflineAudioContext).
6. ffmpeg : musique THEME_TRAILER.mp3 intacte + bruitages à −6 dB, limiteur de sécurité, H.264 CRF 14.
