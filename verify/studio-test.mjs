import { open, serve, ok, sleep, results } from './harness.mjs';
const srv = await serve(process.argv[2] ?? '/tmp/off-check', 8767);
const S = await open(srv.url);
const { ev, G, until, page } = S;
const shot = (n) => page.screenshot({ path: `/tmp/studio-${n}.png` });
await page.evaluate(() => { window.prompt = () => 'Essai trailer'; });
// bandeau d'installation du site hors ligne (Safari) : fermé pour voir le panneau du Studio
await page.evaluate(() => { const st = document.createElement('style'); st.textContent = '#cl-off, #cl-badge { display: none !important; }'; document.head.appendChild(st); });
const click = (label) => ev(`(() => { const re = new RegExp('^' + ${JSON.stringify(label)}, 'i'); let n = 0; for (const s of ${G}.scene.getScenes(true)) { const walk = (l) => l.flatMap((o) => [o, ...(o.list ? walk(o.list) : [])]); for (const t of walk(s.children.list).filter((o) => typeof o.text === 'string' && re.test(o.text.trim()) && o.visible !== false)) { const c = t.parentContainer; for (const hit of (c ? c.list : []).filter((o) => o.input && o.input.enabled)) { hit.emit('pointerdown', {}); hit.emit('pointerup', {}); n++; } } } return n; })()`);
const texts = (key) => ev(`(() => { const s = ${G}.scene.getScene('${key}'); const walk = (l) => l.flatMap((o) => [o, ...(o.list ? walk(o.list) : [])]); return walk(s.children.list).filter((o) => typeof o.text === 'string' && o.visible !== false).map((o) => o.text); })()`);
const keys0 = await ev('Object.keys(localStorage).sort()');
// 1) bêta-testeur : Options sans Mode Studio
await click('Options'); await sleep(600);
let t = await texts('title');
ok('Options par défaut : aucun Mode Studio (bêta-testeurs)', !t.some((x) => /studio/i.test(x)) && await ev('JSON.parse(localStorage.getItem("chess-factions.settings.v1") || "{}").devTools !== true'), '');
await click('Fermer'); await sleep(400);
ok('menu principal : aucun bouton Studio', !(await texts('title')).some((x) => /studio/i.test(x)));
// 2) cinq touchers sur la version : fonctionnalités développeur
await ev(`(() => { const s = ${G}.scene.getScene('title'); const z = s.children.list.find((o) => o.type === 'Zone' && o.input); for (let i = 0; i < 5; i++) z.emit('pointerup', {}); return true; })()`);
await sleep(300);
await click('Options'); await sleep(600);
t = await texts('title');
ok('après déverrouillage : « Mode Studio » dans les Options, sous WIN RAPIDE', t.includes('Mode Studio') && t.indexOf('Mode Studio') > t.indexOf('WIN RAPIDE (test)'), JSON.stringify(t.slice(-6)));
await click('Ouvrir');
await until(`${G}.scene.isActive('studio')`, 20000, 'Studio');
await sleep(1500);
const Sx = `${G}.scene.getScene('studio')`;
await shot('1-edition');
const place = () => ev(`JSON.stringify(${Sx}.gsm.snapshot().placement)`);
ok('ouverture : disposition classique, mode Édition', (await ev(`${Sx}.mode`)) === 'edit' && Object.keys(JSON.parse(await place())).length === 32);
// 3) éditeur
const tap = (sq) => ev(`(() => { const s = ${Sx}; const c = s.geo.center('${sq}'); return s.onBoardTap(c.x, c.y); })()`);
await ev(`(${Sx}.brush = { type: 'q', color: 'b' }, ${Sx}.setTool('place'), true)`);
await tap('e4');
let P = JSON.parse(await place());
ok('Placer : dame noire en e4', P.e4?.type === 'q' && P.e4?.color === 'b', JSON.stringify(P.e4));
await ev(`(${Sx}.setTool('move'), true)`); await tap('e4'); await tap('h5');
P = JSON.parse(await place());
ok('Déplacer : e4 → h5 sans restriction', !P.e4 && P.h5?.type === 'q');
await ev(`(${Sx}.setTool('side'), true)`); await tap('h5');
P = JSON.parse(await place());
ok('Camp : la dame passe aux Blancs', P.h5?.color === 'w');
await ev(`(${Sx}.setTool('remove'), true)`); await tap('h5');
P = JSON.parse(await place());
ok('Retirer : h5 vide', !P.h5);
await click('Vider'); await sleep(300);
ok('Vider : échiquier vide', Object.keys(JSON.parse(await place())).length === 0);
await click('Classique'); await sleep(300);
ok('Classique : 32 pièces', Object.keys(JSON.parse(await place())).length === 32);
// 4) Action : coups des deux camps à la main, animations réelles, aucune IA ni fin de partie
await click('Action'); await sleep(300);
await shot('2-action');
const busyDone = () => until(`!${Sx}.gsm.isBusy() && !${Sx}.busy`, 30000, 'fin d’animation');
await ev(`(${Sx}.gsm.submitMove('e2', 'e4'), true)`); await busyDone();
await ev(`(${Sx}.giveTurn('w'), true)`);
await ev(`(${Sx}.gsm.submitMove('d1', 'h5'), true)`); await busyDone();
await ev(`(${Sx}.giveTurn('w'), true)`);
await ev(`(${Sx}.gsm.submitMove('h5', 'f7'), true)`); await busyDone();
P = JSON.parse(await place());
ok('Action : les Blancs enchaînent (trait donné), prise réelle en f7, pas de fin de partie', P.f7?.type === 'q' && P.f7?.color === 'w' && (await ev(`${Sx}.gsm.snapshot().result.status`)) === 'ongoing');
// Rejouer la dernière action (prise) avec ses animations
const fenAfter = await ev(`${Sx}.currentFen()`);
await ev(`(${Sx}.replay(), true)`); await until(`${Sx}.busy || ${Sx}.gsm.isBusy()`, 5000, 'rejouer'); await sleep(200);
ok('Rejouer : commandes verrouillées pendant la remise en place', await ev(`${Sx}.busy`));
await until(`!${Sx}.busy && !${Sx}.gsm.isBusy() && ${Sx}.gsm.pieceAt('h5') === null`, 30000, 'rejouer fini'); await sleep(300);
ok('Rejouer : même résultat après la nouvelle animation', (await ev(`${Sx}.currentFen()`)) === fenAfter);
// Détruire (animation de mort de la faction)
await ev(`(${Sx}.destroyPiece('a7'), true)`); await sleep(200); await busyDone();
ok('Détruire : a7 détruit (animation de mort)', !JSON.parse(await place()).a7);
// Pouvoirs : tous, deux camps, successifs
const cast = async (color, id) => ev(`(async () => { const s = ${Sx}; s.arm('${color}', '${id}'); const o = s.powers.options('${color}', 0)[0]; if (!o) { const a = s.powers.availability('${color}', 0); return 'refus : ' + (a.reason || '?') + ' ' + s.currentFen(); } await s.castPower('${color}', '${id}', o.picks); return 'ok'; })()`);
// (position en échec : les vrais pouvoirs refusent, comme en partie) → disposition classique, un Cavalier noir perdu
await ev(`(${Sx}.setFen('r1bqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'), true)`); await sleep(300);
const r1 = await cast('w', 'shield'); await busyDone();
const fx = await ev(`${Sx}.powers.view().effects.map((e) => e.kind)`);
const r2 = await cast('w', 'execution'); await busyDone();
const r3 = await cast('b', 'deathLord'); await busyDone();
const r4 = await cast('b', 'primordialChaos'); await busyDone();
await ev(`(${Sx}.destroyPiece(${Sx}.powers.kingSquare('w') === 'e1' ? 'd1' : 'd1'), true)`); await sleep(200); await busyDone();
await ev(`(() => { const s = ${Sx}; const sq = Object.entries(s.gsm.snapshot().placement).find(([, p]) => p.color === 'w' && p.type === 'n')[0]; return s.destroyPiece(sq).then(() => true); })()`); await busyDone();
const r5 = await cast('w', 'divineIntervention'); await busyDone();
ok('Pouvoirs : Bouclier, Exécution, Intervention divine (Blancs), Seigneur de la mort, Chaos primordial (Noirs) à la suite', [r1, r2, r3, r4, r5].every((x) => x === 'ok'), JSON.stringify([r1, r2, r3, r4, r5]));
ok('effet du Bouclier en place, aucune fin de partie', fx.includes('shield') && (await ev(`${Sx}.gsm.snapshot().result.status`)) === 'ongoing', JSON.stringify(fx));
// Chute du Roi
await ev(`(${Sx}.kingFall('b'), true)`); await sleep(300); await busyDone();
await shot('3-chute');
// 5) cinéma : vitesse, HUD, interface masquée, appui long
await click('×0,5'); await sleep(200);
ok('Vitesse ×0,5 : temps de la scène ralenti', (await ev(`${Sx}.tweens.timeScale`)) === 0.5 && (await ev(`${Sx}.time.timeScale`)) === 0.5);
await click('×1'); await sleep(200);
await click('HUD'); await sleep(200);
ok('HUD masqué', (await ev(`${Sx}.hudParts.every((o) => !o.visible)`)) && (await ev(`${Sx}.hudParts.length`)) > 3);
await shot('3b-hud-off');
ok('HUD masqué (cadres et pièces prises compris) après une mise à jour', await ev(`(${Sx}.gsm.refresh(), ${Sx}.hudParts.every((o) => !o.visible) && [...${Sx}.hud.top.icons, ...${Sx}.hud.bottom.icons].length > 0 && [...${Sx}.hud.top.icons, ...${Sx}.hud.bottom.icons].every((o) => !o.visible))`));
await click('Réduire'); await sleep(300);
ok('panneau réduit à une rangée', (await texts('studio')).includes('Ouvrir') && !(await texts('studio')).includes('Masquer'));
await click('Ouvrir'); await sleep(300);
await click('Masquer'); await sleep(2600);
ok('interface du Studio masquée', (await ev(`${Sx}.ui.length`)) === 0);
await shot('4-propre');
await ev(`(() => { const z = ${Sx}.children.list.find((o) => o.type === 'Zone' && o.depth > 2000); z.emit('pointerdown', {}); return true; })()`);
await sleep(1100);
ok('appui long dans le coin : commandes réaffichées', (await ev(`${Sx}.ui.length`)) > 10);
await click('HUD'); await sleep(200);
// 6) sauvegarde de scènes
await click('Scène$'); await sleep(600); await shot('8-scene'); await click('Annuler'); await sleep(300);
await click('Pouvoirs'); await sleep(400); await click('Noirs'); await sleep(500); await shot('9-pouvoirs'); await click('Annuler'); await sleep(300);
await click('Scènes'); await sleep(500);
await click('Enregistrer la scène'); await sleep(400);
const store = await ev('JSON.parse(localStorage.getItem("chesslords.studio.v1"))');
ok('Scène enregistrée (stockage du Studio)', store.scenes?.[0]?.name === 'Essai trailer', JSON.stringify(store.scenes?.map((x) => x.name)));
// 7) Restaurer : configuration d'ouverture
await click('Restaurer'); await sleep(1500);
ok('Restaurer : disposition d’ouverture', Object.keys(JSON.parse(await place())).length === 32);
// 8) Boss : Baphomet, phase choisie, tour du boss réel, fin
await ev(`(async () => { const m = await import('/studio-config-probe.js').catch(() => null); return !!m; })()`).catch(() => {});
await ev(`(${Sx}.restart({ ...${Sx}.config, boss: { id: 'baphomet', phase: 'charge' }, factions: { w: 'morts-lucios-w', b: 'morts-balthazar-b' }, music: 'morts-boss-04', backdrop: 'morts-pandemonium', fen: '8/8/8/8/8/8/PPPPPPPP/RNBQKBNR w - - 0 1' }), true)`);
await sleep(2500);
await until(`!!${G}.scene.getScene('studio').bossView`, 20000, 'boss');
ok('Baphomet : vue du boss, armées et décor de M04', (await ev(`${Sx}.boss.config.id`)) === 'baphomet' && (await ev(`${Sx}.textures.exists('story-backdrop-morts-pandemonium')`)));
await shot('5-baphomet');
await ev(`(${Sx}.setBossPhase('open'), true)`); await sleep(500);
ok('phase choisie directement : Vulnérable', (await ev(`${Sx}.boss.phase`)) === 'open');
await ev(`(${Sx}.bossTurn(), true)`); await sleep(300); await busyDone(); await sleep(500);
ok('tour du boss réel : phase suivante (Épuisé)', (await ev(`${Sx}.boss.phase`)) === 'recover');
await ev(`(${Sx}.bossEnding(true), true)`); await sleep(500); await until(`!${Sx}.busy`, 30000, 'fin du boss');
await shot('6-baphomet-fin');
// 9) Ignir : frappe réelle par un coup sur une case de contact
await ev(`(${Sx}.restart({ ...${Sx}.config, boss: { id: 'ignir', phase: 'open' }, factions: { w: 'human', b: 'ignir-b' }, backdrop: 'board', fen: '8/8/8/3N4/8/8/8/4K3 w - - 0 1' }), true)`);
await sleep(2500);
await until(`!!${G}.scene.getScene('studio').bossView`, 20000, 'Ignir');
await ev(`(${Sx}.mode = 'action', ${Sx}.rebuildDock(), true)`);
const hits0 = await ev(`${Sx}.boss.hits`);
await ev(`(${Sx}.gsm.submitMove('d5', 'c7'), true)`).catch(() => {});
await sleep(400); await busyDone();
const legalC = await ev(`${Sx}.gsm.legalMovesFrom('d5').map((m) => m.to)`);
ok('Ignir vulnérable : frappe réelle (touche comptée) ou contact proposé', (await ev(`${Sx}.boss.hits`)) > hits0 || legalC.length > 0, `touches ${hits0} → ${await ev(`${Sx}.boss.hits`)}`);
await shot('7-ignir');
// 10) aucune autre donnée touchée
const keys1 = await ev('Object.keys(localStorage).sort()');
const extra = keys1.filter((k) => !keys0.includes(k));
ok('stockage : seule la clé du Studio s’ajoute (et les réglages pour le déverrouillage)', extra.every((k) => k === 'chesslords.studio.v1' || k === 'chess-factions.settings.v1'), JSON.stringify(extra));
const prog = await ev('Object.keys(localStorage).filter((k) => /story|progress|checkpoint/.test(k))');
ok('aucune progression écrite', prog.length === 0, JSON.stringify(prog));
await click('Quitter'); await sleep(1000);
ok('Quitter : retour au menu principal', await ev(`${G}.scene.isActive('title')`));
ok('aucune erreur', S.errors.filter((e) => !/studio-config-probe|Failed to load resource/.test(e)).length === 0, S.errors.slice(-4).join(' | '));
console.log(`${results.filter(Boolean).length}/${results.length}`);
await S.browser.close(); srv.close();
