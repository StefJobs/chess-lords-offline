import { openStudio, sleep } from './rec.mjs';
import { helpers } from './shotlib.mjs';
const S = await openStudio({ port: 8794 });
const { ev, G, until, pump, page } = S;
const H = helpers(S);
const which = process.argv[2];
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const dialogueText = () => ev(`(() => { const walk = (l) => l.flatMap((o) => [o, ...(o.list ? walk(o.list) : [])]); return walk(${H.GS}.children.list).filter((o) => typeof o.text === 'string' && o.visible !== false && o.depth >= 5000).map((o) => o.text).join(' | '); })()`);
/** Avance le dialogue (vrais touchers) jusqu'à ce que la réplique voulue commence à s'écrire. */
const skipTo = async (start) => {
  for (let i = 0; i < 200; i++) {
    const tx = await dialogueText();
    if (tx.includes(start)) return true;
    await page.touchscreen.tap(360, 1000);
    await pump(250);
  }
  throw new Error('réplique introuvable : ' + start);
};
if (which === 'map') {
  await H.prefs();
  await ev(`(${G}.scene.getScenes(true)[0].scene.start('world-map'), true)`);
  await until(`${G}.scene.isActive('world-map') && !!${G}.scene.getScene('world-map').map`, 60000, 'carte');
  await pump(1500);
  const M = `${G}.scene.getScene('world-map')`;
  const path = { from: [262, 330, 2.9], to: [100, 150, 3.25] };   // du Clan Onishima vers Esperia
  // ancres des noms/drapeaux relevées en vue d'ensemble ; pendant le glissement, ceux dont le royaume est hors champ
  // sont masqués (sinon le jeu les garde collés au bord de l'écran)
  // ancre exacte de chaque nom sur la carte : on centre la vue sur le royaume (nom non plaqué) et on relit sa position
  await ev(`(() => { const sc = ${M}; const v = sc.map.viewport; const s0 = v.scale;
    v.scale = 1.2; v.center(200, 300); sc.map.apply(); sc.placeLabels();
    const rough = sc.labels.map((l) => v.toMap(l.root.x, l.root.y + 30));
    window.__anchors = sc.labels.map((l, i) => { v.scale = 3.25; v.center(rough[i].x, rough[i].y); sc.map.apply(); sc.placeLabels(); const m = v.toMap(l.root.x, l.root.y + 30); return [m.x, m.y]; });
    v.scale = s0; return JSON.stringify(window.__anchors.map((a) => a.map(Math.round))); })()`).then((r) => console.log('ancres', r));
  // les noms et bannières restent accrochés à leur royaume et sortent du cadre avec la carte
  // (le jeu, lui, les plaque contre le bord de l'écran : pendant un glissement ils semblent suivre la caméra)
  const place = (x, y, s) => ev(`(() => { const sc = ${M}; const v = sc.map.viewport; v.scale = ${s}; v.center(${x}, ${y}); sc.map.apply(); sc.placeLabels(); sc.labels.forEach((l, i) => { const a = window.__anchors[i]; const p = v.toScreen(a[0], a[1]); l.root.setPosition(Math.round(p.x), Math.round(p.y - 30)); l.root.setVisible(true); }); return true; })()`);
  await place(...path.from);
  await pump(200);
  await S.startClip('map');
  const N = 75;
  for (let i = 0; i <= N; i++) {
    const k = ease(i / N);
    await place(path.from[0] + (path.to[0] - path.from[0]) * k, path.from[1] + (path.to[1] - path.from[1]) * k, path.from[2] + (path.to[2] - path.from[2]) * k);
    await S.rec(1);
  }
  await S.rec(30);
} else if (which === 'esperia') {
  await H.prefs();
  await ev(`(${G}.scene.getScenes(true)[0].scene.start('game', { mission: { campaign: 'esperia', mission: 'M05', side: 'w' } }), true)`);
  await until(`${G}.scene.isActive('game')`, 60000, 'mission');
  await pump(2000);
  await skipTo('Père ! Vous êtes revenu');
  await pump(3500);
  await S.startClip('esperia');
  await S.rec(4);
  await page.touchscreen.tap(360, 1000);
  await S.rec(150);
  console.log('texte', await dialogueText());
} else if (which === 'sombre') {
  await H.prefs();
  await ev(`(${G}.scene.getScenes(true)[0].scene.start('game', { mission: { campaign: 'morts', mission: 'M04', side: 'w' } }), true)`);
  await until(`${G}.scene.isActive('game')`, 60000, 'mission');
  await pump(2000);
  await skipTo('Un règne ?');
  await page.touchscreen.tap(360, 1000); await pump(200);
  await page.touchscreen.tap(360, 1000);
  await S.startClip('sombre');
  await S.rec(150);
  console.log('texte', await dialogueText());
}
const c = await S.endClip();
console.log(which, c.n, 'erreurs', S.errors.slice(0, 3));
await S.close();
