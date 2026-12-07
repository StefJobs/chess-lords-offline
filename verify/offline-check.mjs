// Vérifications de la build hors ligne : page, étiquette, Service Worker, caches, manifeste, mode avion.
import { readFileSync, existsSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { open, serve, ok, sleep, results } from './harness.mjs';
const dir = process.argv[2] ?? '/home/claude/chess-lords-offline';
const label = process.argv[3];
const man = JSON.parse(readFileSync(join(dir, 'offline-assets.json'), 'utf8'));
const sw = readFileSync(join(dir, 'sw.js'), 'utf8');
const core = JSON.parse(/const CORE = (\[.*?\]);/.exec(sw)[1]);
ok('manifeste : étiquette et version', man.label === `${label} hors ligne` && sw.includes(`const VERSION = '${man.version}';`), `${man.label} ${man.version}`);
const bad = man.files.filter((f) => !existsSync(join(dir, f.url)) || statSync(join(dir, f.url)).size !== f.size || createHash('sha1').update(readFileSync(join(dir, f.url))).digest('hex').slice(0, 16) !== f.hash);
ok(`manifeste : ${man.files.length} ressources présentes, tailles et empreintes exactes`, bad.length === 0, bad.slice(0, 3).map((f) => f.url).join(' '));
ok(`base : ${core.length} fichiers présents`, core.every((u) => existsSync(join(dir, u))), core.filter((u) => !existsSync(join(dir, u))).join(' '));
const srv = await serve(dir, 8766);
const S = await open(srv.url);
const { ev, G, page } = S;
const lab = await ev(`(() => { const s = ${G}.scene.getScene('title'); const walk = (l) => l.flatMap((o) => [o, ...(o.list ? walk(o.list) : [])]); const t = walk(s.children.list).find((o) => /hors ligne/.test(o.text || '')); return t ? t.text : null; })()`);
ok('écran titre : étiquette', lab === `${label} hors ligne`, lab);
ok('mode hors ligne actif', await ev('window.CHESS_LORDS_OFFLINE === true'));
await sleep(4000);
const swState = await ev(`navigator.serviceWorker.getRegistration().then((r) => r && r.active ? r.active.state : null)`);
ok('Service Worker actif', swState === 'activated', swState);
const keys = await ev('caches.keys()');
ok('cache de base de la version', keys.includes(`cl-core-${man.version}`), JSON.stringify(keys));
// multijoueur : message hors ligne
await ev(`(${G}.scene.getScene('title').online(), true)`);
await sleep(800);
const msg = await ev(`(() => { const s = ${G}.scene.getScene('title'); return s.sys.isActive() && !!s.dialog; })()`);
ok('multijoueur : message « pas disponible hors ligne »', msg);
// mode avion : coupure du serveur puis rechargement
srv.close();
await sleep(500);
await page.reload({ waitUntil: 'load' });
let back = false;
for (let i = 0; i < 120 && !back; i++) { await sleep(500); back = await ev(`!!(${G} && ${G}.scene.isActive('title'))`).catch(() => false); }
ok('sans réseau : le jeu redémarre depuis le cache', back);
ok('aucune erreur de page', S.errors.filter((e) => !/Failed to load resource|ERR_CONNECTION_REFUSED/.test(e)).length === 0, S.errors.slice(-3).join(' | '));
console.log(`${results.filter(Boolean).length}/${results.length} vérifications réussies`);
await S.browser.close();
