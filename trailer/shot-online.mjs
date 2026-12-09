import { openStudio, sleep } from './rec.mjs';
const URL = 'http://127.0.0.1:8820/';
const A = await openStudio({ url: URL });   // joueur filmé
const B = await openStudio({ url: URL });   // adversaire
const L = (P) => `${P.G}.scene.getScene('online')`;
const GSo = (P) => `${P.G}.scene.getScene('game')`;
const both = async (ms) => { for (let t = 0; t < ms; t += 100) { await A.ev('window.__advance(33.3)'); await B.ev('window.__advance(33.3)'); await sleep(30); } };
for (const P of [A, B]) await P.ev(`(${P.G}.scene.getScene('title').scene.start('online'), true)`);
await both(1500);
await A.ev(`(${L(A)}.createRoom(), true)`);
let code = null;
for (let i = 0; i < 100 && !code; i++) { await both(200); code = await A.ev(`${L(A)}.client && ${L(A)}.room ? ${L(A)}.client.code : null`); }
console.log('salon', code);
await B.ev(`(${L(B)}.join('${code}'), true)`);
await both(2500);
await A.ev(`(${L(A)}.pick('sombrelames'), true)`);
await B.ev(`(${L(B)}.pick('human'), true)`);
await both(1500);
for (const P of [A, B]) await P.ev(`(${L(P)}.client.send({ t: 'ready', ready: true }), true)`);
for (let i = 0; i < 150; i++) { await both(200); if (await A.ev(`${A.G}.scene.isActive('game') && !!${GSo(A)}.gsm`) && await B.ev(`${B.G}.scene.isActive('game') && !!${GSo(B)}.gsm`)) break; }
await both(4000);
console.log('états', await A.ev(`JSON.stringify({ actives: ${A.G}.scene.getScenes(true).map((s) => s.scene.key), room: ${L(A)}.room && { phase: ${L(A)}.room.phase, seats: ${L(A)}.room.seats }, msg: ${L(A)}.message })`), await B.ev(`JSON.stringify({ actives: ${B.G}.scene.getScenes(true).map((s) => s.scene.key), msg: ${L(B)}.message })`));
const me = await A.ev(`${GSo(A)}.online.local`);
console.log('A joue', me, 'factions', await A.ev(`JSON.stringify(${GSo(A)}.gsm.snapshot().factions)`));
// coups : celui qui a les Blancs ouvre ; l'échange finit par un échec donné par A
const W = me === 'w' ? A : B, Bk = me === 'w' ? B : A;
const play = async (P, f, t) => { await P.ev(`(${GSo(P)}.gsm.submitMove('${f}', '${t}'), true)`); };
const settle = async () => { for (let i = 0; i < 200; i++) { await B.ev('window.__advance(33.3)'); await sleep(10); if (!(await A.ev(`${GSo(A)}.gsm.isBusy()`)) && !(await B.ev(`${GSo(B)}.gsm.isBusy()`))) return; await A.ev('window.__advance(33.3)'); } };
// avant la capture : 1. e4 e5 2. Fc4 (préparation, hors caméra)
const pre = [[W, 'e2', 'e4'], [Bk, 'e7', 'e5'], [W, 'g1', 'f3'], [Bk, 'b8', 'c6']];
for (const [P, f, t] of pre) { await play(P, f, t); await both(1500); await settle(); }
await both(1500);
await A.startClip('online');
await A.rec(12);
const film = me === 'w'
  ? [[B, 'g8', 'f6'], [A, 'c4', 'f7']]          // ... Cf6 ; Fxf7+ échec
  : [[B, 'd2', 'd4'], [A, 'f8', 'b4']];          // 3. d4 ; ...Fb4+ échec
for (const [P, f, t] of film) {
  A.mark(`${f}${t}`);
  await play(P, f, t);
  for (let i = 0; i < 220; i++) { await A.rec(1); await B.ev('window.__advance(33.3)'); await sleep(5); if (i > 20 && !(await A.ev(`${GSo(A)}.gsm.isBusy()`))) break; }
  await A.rec(6);
}
await A.rec(20);
const c = await A.endClip();
console.log('online', c.n, JSON.stringify(c.marks), 'erreurs', A.errors.slice(0, 3), B.errors.slice(0, 2));
await A.close(); await B.close();
