import { open, serve, ok, sleep, results } from './harness.mjs';
const srv = await serve(process.argv[2] ?? '/tmp/off-check');
const S = await open(srv.url);
const { ev, G, until, shot, page } = S;
await ev(`(${G}.scene.getScenes(true).forEach((s) => s.scene.stop()), ${G}.scene.start('game', { mission: { campaign: 'morts', mission: 'M04', phase: 2, difficulty: 'normal', retry: true } }), true)`);
await until(`!!${G}.scene.getScene('game').special?.view?.presence`, 60000, 'présence de Baphomet');
const click = (label) => ev(`(() => { const re = new RegExp('^' + '${label}', 'i'); let n = 0; for (const s of ${G}.scene.getScenes(true)) { const walk = (l) => l.flatMap((o) => [o, ...(o.list ? walk(o.list) : [])]); for (const t of walk(s.children.list).filter((o) => typeof o.text === 'string' && re.test(o.text.trim()) && o.visible !== false)) { const c = t.parentContainer; for (const hit of (c ? c.list : []).filter((o) => o.input && o.input.enabled)) { hit.emit('pointerdown', {}); hit.emit('pointerup', {}); n++; } } } return n; })()`);
for (let i = 0; i < 40; i++) { await click('Passer'); if (await click('Commencer')) break; await sleep(600); }
await sleep(2500);
const V = `${G}.scene.getScene('game').special.view`;
const snap = () => ev(`(() => { const v = ${V}; const pr = v.presence; const sp = v.sprite; const cmds = pr.fireG.commandBuffer; const glow = pr.glow.commandBuffer;
  // alphas des pixels de flamme dessinés (fillStyle : [code, couleur, alpha])
  const al = []; for (let i = 0; i < cmds.length; i++) if (cmds[i] === 7 /* FILL_STYLE */) { al.push(cmds[i + 2]); i += 2; }
  const gl = []; for (let i = 0; i < glow.length; i++) if (glow[i] === 7) { gl.push(glow[i + 2]); i += 2; }
  return { anim: sp.current, frame: sp.image.texture.key + ':' + sp.image.frame.name, flames: (pr.flames.get(sp.current + ':0') ?? []).length, n: al.length, sum: +al.reduce((a, b) => a + b, 0).toFixed(2), eyes: gl.slice(0, 2).map((x) => +x.toFixed(2)) }; })()`);
const box = async (p) => {
  const r = await ev(`(() => { const v = ${V}; const im = v.sprite.image; return { x: im.x, y: im.y, w: im.displayWidth, h: im.displayHeight, cw: ${G}.canvas.width, ch: ${G}.canvas.height, cs: ${G}.canvas.getBoundingClientRect().width }; })()`);
  const k = r.cs / r.cw;
  await page.screenshot({ path: p });
};
const per = {};
for (const a of ['IDLE', 'CHARGELOOP', 'RECOVER']) {
  await ev(`(${V}.sprite.play('${a}'), true)`);
  await sleep(700);
  const xs = [];
  for (let i = 0; i < 10; i++) { xs.push(await snap()); await sleep(110); }
  per[a] = xs;
  await box(`/tmp/v29-baph-${a}-1.png`); await sleep(150); await box(`/tmp/v29-baph-${a}-2.png`);
  const sums = xs.map((x) => x.sum), ns = xs.map((x) => x.n), eyes = xs.map((x) => x.eyes[1]);
  ok(`${a} : corps fixe (une seule image)`, new Set(xs.map((x) => x.frame)).size === 1, xs[0].frame);
  ok(`${a} : flammes peintes relevées et animées (${xs[0].flames} foyers, ${Math.min(...ns)}–${Math.max(...ns)} pixels allumés)`, xs[0].flames > 0 && Math.max(...ns) > 20 && new Set(sums).size >= 6, `intensité totale ${Math.min(...sums)}–${Math.max(...sums)}`);
  ok(`${a} : yeux pulsants (alpha du cœur ${Math.min(...eyes)}–${Math.max(...eyes)})`, Math.max(...eyes) - Math.min(...eyes) >= 0.15, JSON.stringify(eyes));
}
ok('aucune erreur', S.errors.length === 0, S.errors.slice(-3).join(' | '));
console.log(`${results.filter(Boolean).length}/${results.length}`);
await S.browser.close(); srv.close();
