import { open, serve, ok, sleep, results } from './harness.mjs';
const srv = await serve(process.argv[2] ?? '/tmp/off-check');
const S = await open(srv.url);
const { ev, G, until, shot } = S;
const C = `${G}.scene.getScene('campaign-map')`;
const start = (key, data) => ev(`(${G}.scene.getScenes(true).forEach((s) => s.scene.key !== '${key}' && s.scene.stop()), ${G}.scene.start('${key}', ${JSON.stringify(data)}), true)`);
const st = () => ev(`(() => { const s = ${C}; const walk = (l) => l.flatMap((o) => [o, ...(o.list ? walk(o.list) : [])]);
  const title = walk(s.children.list).filter((o) => o.type === 'BitmapText' && o.visible && o.depth === 80 && o.y < 60).map((o) => ({ t: o.text, x: o.x, w: o.width, fs: o.fontSize }));
  const vis = {}; for (const k of s.markers) if (k.root.visible) (vis[k.c.id] ??= []).push(k.m.id);
  const paths = {}; for (const [id, g] of s.paths) paths[id] = g.visible;
  return { active: s.active, title, vis, paths }; })()`);
const MIN = { morts: 4 };
for (const id of ['morts', 'onishima', 'sylvestre', 'esperia', 'haschachin']) {
  await start('campaign-map', { campaign: id });
  await until(`!!(${C} && ${C}.sys.isActive() && ${C}.map)`, 30000, 'carte');
  await sleep(1500);
  const s = await st();
  const others = Object.keys(s.vis).filter((c) => c !== id);
  ok(`${id} : seuls ses sceaux visibles (${(s.vis[id] ?? []).length})`, others.length === 0 && (s.vis[id] ?? []).length >= (MIN[id] ?? 1), JSON.stringify(s.vis));
  ok(`${id} : seuls ses tracés visibles`, Object.entries(s.paths).every(([c, v]) => v === (c === id)), JSON.stringify(s.paths));
  if (id === 'morts') {
    const t = s.title[0];
    ok('bandeau : « CAMP DES MORTS-VIVANTS », dans la zone du titre (262–684)', t && t.t === 'CAMP DES MORTS-VIVANTS' && t.x >= 262 && t.x + t.w <= 684, JSON.stringify(s.title));
    await shot('/tmp/v29-morts.png');
    // sceau d'Onishima juste au nord : invisible et non touchable
    const tap = await ev(`(() => { const s = ${C}; const k = s.markers.find((k) => k.c.id === 'onishima' && k.m.id === 'M04'); const a = k.root; const p = s.map.viewport.toScreen(...Object.values((() => { const q = s.map.viewport; return { x: 0, y: 0 }; })())); s.tap(a.x, a.y); return { sel: s.selected ? s.selected.c.id + ' ' + s.selected.m.id : null, x: a.x, y: a.y, vis: a.visible }; })()`);
    ok('sceau d’Onishima caché : toucher sans effet', tap.sel === null && tap.vis === false, JSON.stringify(tap));
    // navigation vers Onishima puis retour
    await ev(`(() => { const s = ${C}; s.map.viewport.panBy(0, 520); s.placeOverlay(); s.followKingdom(); return 1; })()`);
    await sleep(800);
    const n1 = await st();
    ok('glisser vers Onishima : ses sceaux et tracés apparaissent, ceux des morts disparaissent', n1.active === 'onishima' && Object.keys(n1.vis).every((c) => c === 'onishima') && (n1.vis.onishima ?? []).length > 0 && n1.paths.onishima && !n1.paths.morts, JSON.stringify(n1));
    await shot('/tmp/v29-vers-onishima.png');
    await ev(`(() => { const s = ${C}; s.map.viewport.panBy(0, -520); s.placeOverlay(); s.followKingdom(); return 1; })()`);
    await sleep(800);
    const n2 = await st();
    ok('retour : sceaux des morts-vivants seuls', n2.active === 'morts' && Object.keys(n2.vis).every((c) => c === 'morts') && (n2.vis.morts ?? []).length === 4, JSON.stringify(n2.vis));
  }
}
// menu Monde : fenêtre du royaume et étiquette
await start('world-map', {});
await sleep(2500);
const wm = await ev(`(() => { const s = ${G}.scene.getScene('world-map'); const walk = (l) => l.flatMap((o) => [o, ...(o.list ? walk(o.list) : [])]); return walk(s.children.list).filter((o) => o.type === 'BitmapText' && /MORTS/.test(o.text)).map((o) => ({ t: o.text, w: o.width })); })()`);
ok('carte du monde : étiquette « CAMP DES MORTS-VIVANTS »', wm.some((x) => x.t === 'CAMP DES MORTS-VIVANTS'), JSON.stringify(wm));
await ev(`(${G}.scene.getScene('world-map').select('morts'), true)`).catch(() => {});
await sleep(1500);
await shot('/tmp/v29-monde.png');
const win = await ev(`(() => { const s = ${G}.scene.getScene('world-map'); const walk = (l) => l.flatMap((o) => [o, ...(o.list ? walk(o.list) : [])]); return walk(s.children.list).filter((o) => o.type === 'BitmapText' && /MORTS/.test(o.text) && o.visible).map((o) => ({ t: o.text, x: Math.round(o.x), w: Math.round(o.width), fs: o.fontSize })); })()`);
console.log('monde', JSON.stringify(win));
ok('aucune erreur', S.errors.length === 0, S.errors.slice(-3).join(' | '));
console.log(`${results.filter(Boolean).length}/${results.length}`);
await S.browser.close(); srv.close();
