import { open, serve, sleep, ok, results } from './harness.mjs';
const srv = await serve(process.argv[2] ?? '/tmp/off-check', 8775);
const S = await open(srv.url);
const { ev, G, until, page } = S;
await page.addStyleTag({ content: '#cl-off, #cl-badge { display: none !important; }' }).catch(() => {});
await until(`${G}.scene.isActive('title')`, 30000, 'titre'); await sleep(1200);
const list = await ev(`(async () => { const out = []; return out; })()`);
// la liste attendue est calculée dans le navigateur à partir des données du jeu exposées par le test : on la passe depuis Node
import { readFileSync } from 'node:fs';
const expected = JSON.parse(readFileSync('/tmp/expected-backdrops.json', 'utf8'));
const GS = `${G}.scene.getScene('game')`;
const bgOf = () => ev(`(() => { const s = ${GS}; const imgs = s.children.list.filter((o) => o.type === 'Image' && o.depth === 1); return imgs.map((o) => ({ key: o.texture.key, alpha: o.alpha, visible: o.visible, w: o.displayWidth, h: o.displayHeight, x: o.x, y: o.y })); })()`);
const start = (launch) => ev(`(() => { const sc = ${G}.scene.getScenes(true)[0]; sc.scene.start('game', { mission: ${JSON.stringify(launch)} }); return true; })()`);
let i = 0;
const shots = new Set(['haschachin M01 1', 'esperia M05 1', 'onishima M02 1', 'sylvestre M08 1', 'morts M04 2', 'haschachin M10 2']);
for (const e of expected) {
  await start({ campaign: e.c, mission: e.m, phase: e.ph, retry: true, side: 'w' });
  await until(`${G}.scene.isActive('game') && ${GS}.children && ${GS}.children.list.some((o) => o.type === 'Image' && o.depth === 1 && o.alpha === 1)`, 30000, `${e.c} ${e.m} p${e.ph}`).catch(() => {});
  await sleep(300);
  const bg = await bgOf();
  const want = `story-backdrop-${e.backdrop}`;
  const b = bg.find((o) => o.key.startsWith(want));
  ok(`${e.c} ${e.m} phase ${e.ph} : ${e.backdrop}`, !!b && b.alpha === 1 && b.visible && b.w >= 720 && b.h >= 1280, JSON.stringify(bg));
  if (shots.has(`${e.c} ${e.m} ${e.ph}`)) { await sleep(2500); await page.screenshot({ path: `/tmp/cb-${++i}.png` }); }
}
// introduction jouée puis passée (premier lancement, sans « retry »)
await start({ campaign: 'esperia', mission: 'M03', phase: 1, side: 'w' });
await until(`${G}.scene.isActive('game')`, 20000, 'M03'); await sleep(2500);
const inDialogue = await ev(`${GS}.storyPaused === true && !!${GS}.introCover`);
const [sx, sy] = await ev(`(() => { const s = ${GS}; const cam = s.cameras.main; const c = ${G}.canvas.getBoundingClientRect(); const k = c.width / ${G}.scale.gameSize.width; return [c.left + (620 - cam.scrollX) * k, c.top + (52 - cam.scrollY) * k]; })()`);
await page.touchscreen.tap(sx, sy);
const skip = inDialogue;
await sleep(3500);
const bgSkip = await bgOf();
ok('introduction passée (« Passer ») : décor du dialogue derrière l’échiquier', skip && !(await ev(`!!${GS}.introCover`)) && bgSkip.some((o) => o.key.startsWith('story-backdrop-esperia-village-road') && o.alpha === 1), JSON.stringify({ skip, bgSkip }));
await page.screenshot({ path: '/tmp/cb-skip.png' });
// autres modes : aucun décor de dialogue
await ev(`(() => { const sc = ${G}.scene.getScenes(true)[0]; sc.scene.start('game', { variant: 'powers' }); return true; })()`);
await until(`${G}.scene.isActive('game')`, 20000, 'partie libre'); await sleep(1500);
ok('partie hors Histoire : fond de combat habituel (aucun décor de dialogue)', (await bgOf()).length === 0, JSON.stringify(await bgOf()));
ok('aucune erreur', S.errors.length === 0, S.errors.slice(-3).join(' | '));
console.log(`${results.filter(Boolean).length}/${results.length}`);
await S.browser.close(); srv.close();
