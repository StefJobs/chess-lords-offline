#!/bin/bash
# Version de PRODUCTION du trailer (jamais publiée) : la source du jeu, inchangée, plus une seule
# ligne qui expose le moteur de sons et la musique aux scripts de capture.
set -e
rm -rf /tmp/trailer-src && mkdir -p /tmp/trailer-src
cd /home/claude/chess-lords && git ls-files | tar -cf - -T - | tar -xf - -C /tmp/trailer-src
ln -s /home/claude/chess-lords/node_modules /tmp/trailer-src/node_modules
cat >> /tmp/trailer-src/src/main.ts <<'TS'

// --- production du trailer uniquement ---
import { sfx as __trailerSfx } from './audio/SoundFx';
import { music as __trailerMusic } from './audio/Music';
(window as unknown as { __trailer: unknown }).__trailer = { sfx: __trailerSfx, music: __trailerMusic };
TS
node /home/claude/offline-tools/build-offline.mjs /tmp/trailer-src /home/claude/chess-lords-offline v14.35 --out /tmp/trailer-site | tail -1
