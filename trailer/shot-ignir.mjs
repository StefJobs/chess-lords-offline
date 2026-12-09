import { openStudio } from './rec.mjs';
import { helpers } from './shotlib.mjs';
const S = await openStudio({ port: 8810 });
const { ev, G, until, pump } = S;
const H = helpers(S);
const GS = H.GS;
await H.prefs();
await ev(`(${GS}.showBriefing = () => {}, true)`);
await ev(`(${G}.scene.getScenes(true)[0].scene.start('game', { mission: { campaign: 'sylvestre', mission: 'M08', retry: true, side: 'w' } }), true)`);
await until(`${G}.scene.isActive('game') && !!${GS}.special && !${GS}.introCover`, 120000, 'Ignir');
await pump(2500);
const state = () => ev(`JSON.stringify({ phase: ${GS}.special.rules.phase, turn: ${GS}.gsm.turn(), busy: ${GS}.gsm.isBusy() })`);
console.log('départ', await state());
await S.startClip('ignir');
await S.rec(10);
const moves = [['e2', 'e3'], ['d2', 'd3'], ['g2', 'g3'], ['b2', 'b3'], ['h2', 'h3'], ['a2', 'a3'], ['c2', 'c3'], ['f2', 'f3']];
for (const [f, t] of moves) {
  await until(`${GS}.gsm.turn() === 'w' && !${GS}.gsm.isBusy() && !${GS}.thinking`, 60000, 'tour joueur').catch(() => {});
  S.mark(`${f}${t} ${await state()}`);
  await H.move(f, t);
  for (let i = 0; i < 300; i++) { await S.rec(1); if (await ev(`${GS}.gsm.turn() === 'w' && !${GS}.gsm.isBusy() && !${GS}.thinking`)) break; }
  await S.rec(8);
}
const c = await S.endClip();
console.log('ignir', c.n, JSON.stringify(c.marks), 'erreurs', S.errors.slice(0, 3));
await S.close();
