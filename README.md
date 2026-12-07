# Outils de la version hors ligne (branche `tools`, jamais publiée sur Pages)

Reconstruits le 07/12/2026 (l'ancienne source hors ligne locale a été perdue).

- `build/build-offline.mjs <source chess-lords> <site chess-lords-offline> <vX.Y> [--out dossier]` :
  adaptations hors ligne (TitleScene, main.ts, étiquette), jeu assemblé (Phaser de `vendor/`,
  chess.js embarqué : `CHESS_JS=/chemin/chess.mjs`, construit depuis github.com/jhlywa/chess.js v1.4.0
  avec un `pgn.ts` vide), page, ressources, `offline-assets.json`, version du `sw.js`.
- `verify/offline-check.mjs <site> <vX.Y>` : 10 vérifications (manifeste, base, étiquette, Service
  Worker, caches, message multijoueur, redémarrage sans réseau).
- `verify/harness.mjs` : Chrome sans écran (puppeteer), iPhone simulé 390 × 844.
- `verify/run-tests.mts` + `verify/vitest-shim/` : tests unitaires sans npm.
