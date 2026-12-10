import { openStudio } from './rec.mjs';
import { helpers } from './shotlib.mjs';
const [name, port] = [process.argv[2], 8800 + Number(process.argv[3] ?? 0)];
const CFG = {
  // Alliance Sylvestre (gnomes) contre la Cour des Fées, salle du trône : la Reine des Fées frappe
  fees: { launch: { campaign: 'sylvestre', mission: 'M03' }, fen: 'rnb1kbnr/pppp1ppp/8/4p3/3qP3/2N2N2/PPPP1PPP/R1BQKB1R b KQkq - 0 1', moves: [['d4', 'f2']] },
  // Alliance Sylvestre, L'épreuve des Gnomes (A01) : seize Gnomes contre les trois Reines des Fées
  a01: { launch: { campaign: 'sylvestre', mission: 'A01' }, fen: null, pre: [['e2', 'e4']], moves: [['d8', 'd5'], ['e4', 'd5']] },
  // Haschachin, palais : le Génie de la lampe (Dame) entre en jeu et prend
  genie: { launch: { campaign: 'haschachin', mission: 'M05' }, fen: 'r1b1kb1r/pppp1ppp/5n2/4p2q/4P3/2Q2N2/PPPP1PPP/RNB1KB1R w KQkq - 0 1', moves: [['c3', 'c7']] },   // côté gauche, pour varier
}[name];
const S = await openStudio({ port });
const H = helpers(S);
await H.mission(CFG.launch, { fen: CFG.fen });
for (const [f, t] of CFG.pre ?? []) { await H.move(f, t); await S.until(`!${H.GS}.gsm.isBusy()`, 30000); await S.pump(400); }
console.log('coups', await S.ev(`JSON.stringify({ d8: ${H.GS}.gsm.legalMovesFrom('d8').map((m) => m.to) })`));
console.log('factions', await S.ev(`JSON.stringify(${H.GS}.gsm.snapshot().factions)`));
await S.startClip(name);
await S.rec(20);
for (const [f, t] of CFG.moves) {
  S.mark(`${f}-${t}`);
  await H.move(f, t);
  await S.recUntil(`!${H.GS}.gsm.isBusy()`, 400);
  await S.rec(15);
}
const c = await S.endClip();
console.log(name, c.n, JSON.stringify(c.marks), 'erreurs', S.errors.slice(0, 3));
await S.close();
