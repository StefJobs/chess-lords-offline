import { openStudio } from './rec.mjs';
import { helpers } from './shotlib.mjs';
const [name, port] = [process.argv[2], 8795 + Number(process.argv[3] ?? 0)];
const CFG = {
  // Haschachin : Permutation d'élite (son pouvoir exclusif) — le Cavalier et la Tour échangent leurs places
  swap: { factions: { w: 'haschachin', b: 'undead' }, fen: 'r2qkb1r/ppp2ppp/2n2n2/3pp3/4P3/2N2N2/PPPP1PPP/R1BQKB1R w KQkq - 0 1', color: 'w', hand: ['eliteSwap', 'shield', 'scout'], picks: ['c3', 'a1'] },   // côté gauche, pour varier,
  // Sombrelames : Pacte sanglant — un Pion sacrifié, le Cavalier adverse détruit
  pact: { factions: { w: 'fey', b: 'sombrelames' }, fen: 'r1bqkb1r/pppp1ppp/2n2n2/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R b KQkq - 0 1', color: 'b', hand: ['bloodPact', 'entrave', 'scout'], picks: ['f3', 'g7'] },   // plateau retourné : f3 et g7 à gauche,
  // Armée du Faucon : Intervention divine — le Cavalier perdu revient dans un rayon céleste
  divine: { factions: { w: 'human', b: 'onishima' }, fen: 'r1bqkb1r/pppp1ppp/2n2n2/4p3/4P3/3P1N2/PPP2PPP/R1BQKB1R w KQkq - 0 1', color: 'w', hand: ['divineIntervention', 'shield', 'scout'], picks: null, lost: ['n'] },
  // Morts-vivants : Nécromancie noire
  necro: { factions: { w: 'undead', b: 'onishima' }, fen: 'r1bqkb1r/pppp1ppp/2n2n2/4p3/4P3/5N2/PPPP1PPP/R1BQKB1R w KQkq - 0 1', color: 'w', hand: ['deathLord', 'shield', 'scout'], picks: null, lost: ['n'] },
}[name];
const S = await openStudio({ port });
const { ev, G, until, pump, page } = S;
const H = helpers(S);
const GS = H.GS;
await H.prefs();
await ev(`(${GS}.startPrep = () => {}, true)`);
await ev(`(${G}.scene.getScenes(true)[0].scene.start('game', { factions: ${JSON.stringify(CFG.factions)}, variant: 'powers' }), true)`);
await until(`${G}.scene.isActive('game') && !!${GS}.gsm && !!${GS}.powers`, 120000, 'partie');
await ev(`(() => { const g = ${GS}; g.gsm.rules.reset(${JSON.stringify(CFG.fen)}); g.powers.endPrep(); g.powers.setHand('${CFG.color}', ${JSON.stringify(CFG.hand)}); ${CFG.lost ? `const st = g.powers.exportState(); st.lost['${CFG.color}'] = ${JSON.stringify(CFG.lost)}; g.powers.adopt(g.powers.fen(), st);` : ''} g.gsm.refresh(); return true; })()`);
if (CFG.color === 'b') { await pump(3500); await ev(`(${GS}.flip(), ${GS}.gsm.refresh(), true)`); }   // après le déploiement des armées   // le camp qui lance le sort est en bas (côté joueur)
await pump(3200);
console.log('options', await ev(`JSON.stringify(${GS}.powers.options('${CFG.color}', 0).slice(0, 6).map((o) => o.picks))`), await ev(`JSON.stringify(${GS}.powers.availability('${CFG.color}', 0))`));
if (process.env.PROBE) { console.log('tous', await ev(`JSON.stringify(${GS}.powers.options('${CFG.color}', 0).map((o) => o.picks))`)); await S.close(); process.exit(0); }
const picks = (process.env.PICKS ? JSON.parse(process.env.PICKS) : null) ?? CFG.picks ?? (await ev(`${GS}.powers.options('${CFG.color}', 0)[0].picks`));
const tapSq = async (sq) => { const [x, y] = await ev(`(() => { const c = ${GS}.geo.center('${sq}'); return [c.x, c.y]; })()`); await page.touchscreen.tap(x, y); };
const tapText = async (re) => { const p = await ev(`(() => { const walk = (l) => l.flatMap((o) => [o, ...(o.list ? walk(o.list) : [])]); const t = walk(${GS}.children.list).findLast((o) => typeof o.text === 'string' && o.visible !== false && new RegExp(${JSON.stringify(re)}, 'i').test(o.text.trim())); if (!t) return null; const m = t.getWorldTransformMatrix(); return [m.tx, m.ty]; })()`); if (!p) throw new Error('introuvable ' + re); await page.touchscreen.tap(p[0], p[1]); };
await S.startClip(name);
await S.rec(12);
S.mark('carte');
await ev(`(${GS}.targeting.start('${CFG.color}', 0), true)`);
await S.rec(14);
for (const sq of picks) {
  if (sq.startsWith('type:')) { await tapText('^(Cavalier|Fou|Tour)'); await S.rec(10); continue; }
  await tapSq(sq); await S.rec(10);
}
S.mark('confirmer');
await tapText('^Confirmer$');
S.mark('effet');
await S.rec(4);
await S.recUntil(`!${GS}.gsm.isBusy()`, 300);
await S.rec(25);
const c = await S.endClip();
console.log(name, c.n, JSON.stringify(c.marks), 'picks', JSON.stringify(picks), 'erreurs', S.errors.slice(0, 3));
await S.close();
