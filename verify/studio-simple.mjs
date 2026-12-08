import { open, serve, sleep, ok, results } from './harness.mjs';
const srv = await serve(process.argv[2] ?? '/tmp/off-check', 8774);
const S = await open(srv.url);
const { ev, G, until, page } = S;
await page.addStyleTag({ content: '#cl-off, #cl-badge { display: none !important; }' }).catch(() => {});
await until(`${G}.scene.isActive('title')`, 30000, 'titre'); await sleep(1500);
const vp = page.viewport();
const scr = (key, gx, gy) => ev(`(() => { const s = ${G}.scene.getScene('${key}'); const cam = s.cameras.main; const c = ${G}.canvas.getBoundingClientRect(); const sx = c.width / ${G}.scale.gameSize.width, sy = c.height / ${G}.scale.gameSize.height; return [c.left + (${gx} - cam.scrollX) * sx, c.top + (${gy} - cam.scrollY) * sy]; })()`);
const tap = async (key, gx, gy) => { const [x, y] = await scr(key, gx, gy); await page.touchscreen.tap(x, y); };
const textPos = (key, re) => ev(`(() => { const walk = (l) => l.flatMap((o) => [o, ...(o.list ? walk(o.list) : [])]); const t = walk(${G}.scene.getScene('${key}').children.list).findLast((o) => typeof o.text === 'string' && o.visible !== false && new RegExp(${JSON.stringify(re)}, 'i').test(o.text.trim())); if (!t) return null; const m = t.getWorldTransformMatrix(); return [m.tx, m.ty]; })()`);
const tapText = async (key, re) => { const p = await textPos(key, re); if (!p) throw new Error('texte introuvable : ' + re); await tap(key, p[0], p[1]); };
const X = `${G}.scene.getScene('studio')`;
const sqCenter = (sq) => ev(`(() => { const c = ${X}.geo.center('${sq}'); return [c.x, c.y]; })()`);
const drag = async (from, to) => {
  const [ax, ay] = await sqCenter(from); const [bx, by] = await sqCenter(to);
  const [x0, y0] = await scr('studio', ax, ay); const [x1, y1] = await scr('studio', bx, by);
  await page.touchscreen.touchStart(x0, y0);
  for (let i = 1; i <= 12; i++) { await page.touchscreen.touchMove(x0 + (x1 - x0) * i / 12, y0 + (y1 - y0) * i / 12); await sleep(16); }
  await page.touchscreen.touchEnd();
  await sleep(200); await until(`!${X}.gsm.isBusy()`, 30000, 'animation');
};
const place = async () => JSON.parse(await ev(`JSON.stringify(${X}.gsm.snapshot().placement)`));
// accès
await page.touchscreen.tap(vp.width / 2, vp.height / 2); await sleep(900);
await tapText('title', '^OPTIONS$'); await sleep(800);
ok('« Mode Studio » directement dans les Options (aucun déverrouillage)', !!(await textPos('title', '^Mode Studio$')));
await tapText('title', '^OUVRIR$');
await until(`${G}.scene.isActive('studio')`, 20000, 'studio'); await sleep(3000);
await page.screenshot({ path: '/tmp/s-1.png' });
ok('Studio ouvert : écran de partie (barres, cartes, commandes)', !!(await textPos('studio', '^OPTIONS$')) && !!(await textPos('studio', '^RECOMMENCER$')));
// glisser librement : pion blanc e2 → e6
await drag('e2', 'e6');
let P = await place();
ok('glisser : pion blanc e2 → e6 (déplacement libre)', P.e6?.type === 'p' && P.e6?.color === 'w' && !P.e2, JSON.stringify(P.e6));
// pièce noire : la main passe d'elle-même ; cavalier g8 → d4
await drag('g8', 'd4');
P = await place();
ok('glisser une pièce noire : cavalier g8 → d4', P.d4?.type === 'n' && P.d4?.color === 'b' && !P.g8);
// encore les Noirs (deux coups de suite du même camp) : fou c8 → b2 en prenant le pion blanc
await drag('c8', 'b2');
P = await place();
ok('prise en glissant sur une pièce adverse : fou noir prend en b2', P.b2?.type === 'b' && P.b2?.color === 'b' && (await ev(`${X}.gsm.snapshot().capturedBy.b.length`)) === 1);
ok('jamais de fin de partie', (await ev(`${X}.gsm.snapshot().result.status`)) === 'ongoing');
await page.screenshot({ path: '/tmp/s-2.png' });
ok('le camp qui vient de jouer garde la main (Noirs)', (await ev(`${X}.gsm.turn()`)) === 'b');
// pouvoir depuis les cartes (main des Blancs) : toucher une pièce blanche donne la main aux Blancs
await drag('b1', 'c3');
ok('après un coup blanc, les cartes restent celles des Blancs', (await ev(`${X}.gsm.turn()`)) === 'w');
const names = await ev(`${X}.powers.view().hands.w.map((c) => c.id)`);
ok('main : les 3 pouvoirs choisis (par défaut)', JSON.stringify(names) === JSON.stringify(['shield', 'execution', 'divineIntervention']), JSON.stringify(names));
// toucher la carte Bouclier (1re) puis « Utiliser » puis une pièce blanche
await tapText('studio', '^Bouclier'); await sleep(700);
await page.screenshot({ path: '/tmp/s-3.png' });
await tapText('studio', '^Utiliser$'); await sleep(600);
const [cx, cy] = await sqCenter('c3'); await tap('studio', cx, cy); await sleep(400);
if (await textPos('studio', '^Confirmer$')) await tapText('studio', '^Confirmer$');
await sleep(300); await until(`!${X}.gsm.isBusy()`, 30000, 'pouvoir');
const fx = await ev(`${X}.powers.view().effects.map((e) => e.kind + ':' + e.square)`);
ok('pouvoir lancé depuis la carte (Bouclier en c3)', fx.some((f) => f.startsWith('shield')), JSON.stringify(fx));
const hand2 = await ev(`${X}.powers.view().hands.w.map((c) => c.used)`);
ok('pouvoirs toujours disponibles après usage', hand2.every((u) => u === false), JSON.stringify(hand2));
// Options : choisir le pouvoir 1
await tapText('studio', '^OPTIONS$'); await sleep(700);
await page.screenshot({ path: '/tmp/s-4.png' });
const opt = await ev(`(() => { const walk = (l) => l.flatMap((o) => [o, ...(o.list ? walk(o.list) : [])]); return walk(${X}.children.list).filter((o) => typeof o.text === 'string' && o.visible !== false).map((o) => o.text); })()`);
const dlg = opt.slice(opt.lastIndexOf('Pouvoir 1'));
ok('Options du Studio : 3 pouvoirs (et Quitter)', dlg.includes('Pouvoir 1') && dlg.includes('Pouvoir 3') && dlg.includes('QUITTER LE STUDIO') && !dlg.some((t) => /^(Vent|Musique|Décor|Boss)/i.test(t)), JSON.stringify(dlg));
await tapText('studio', '^Bouclier magique$'); await sleep(700);
await tapText('studio', '^Entrave'); await sleep(700);
const hand3 = await ev(`${X}.powers.view().hands.w.map((c) => c.id)`);
ok('pouvoir 1 remplacé par Entrave (les deux camps)', hand3[0] === 'entrave' && (await ev(`${X}.powers.view().hands.b[0].id`)) === 'entrave', JSON.stringify(hand3));
ok('choix gardé (stockage du Studio)', JSON.parse(await ev(`localStorage.getItem('chesslords.studio.v1')`)).powers[0] === 'entrave');
await tapText('studio', '^FERMER$'); await sleep(500);
await page.screenshot({ path: '/tmp/s-5.png' });
// Abandonner → quitter
await tapText('studio', '^ABANDONNER$'); await sleep(600);
await tapText('studio', '^QUITTER$'); await sleep(1200);
ok('Abandonner → Quitter : retour au menu', await ev(`${G}.scene.isActive('title')`));
ok('aucune erreur', S.errors.length === 0, S.errors.slice(-3).join(' | '));
console.log(`${results.filter(Boolean).length}/${results.length}`);
await S.browser.close(); srv.close();
