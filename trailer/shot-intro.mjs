import { openStudio } from './rec.mjs';
import { helpers } from './shotlib.mjs';
const S = await openStudio({ port: 8792 });
const H = helpers(S);
// Armée du Faucon d'Esperia (Blancs, en bas) contre le Clan Onishima (Noirs, en face) :
// la Dame d'Onishima prend la Dame blanche (duel)
await H.game({ w: 'human', b: 'onishima' }, { fen: 'r1bqkb1r/ppp2ppp/2n2n2/4p3/3Q4/2N2N2/PPP2PPP/R1B1KB1R b KQkq - 0 1' });
await S.pump(1500);
await S.startClip('intro');
await S.rec(15);
S.mark('dame');
await H.move('d8', 'd4');
await S.recUntil(`!${H.GS}.gsm.isBusy()`, 400);
await S.rec(30);
const c = await S.endClip();
console.log('intro', c.n, JSON.stringify(c.marks), 'erreurs', S.errors.slice(0, 3));
await S.close();
