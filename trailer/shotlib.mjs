// Aides communes aux plans du trailer (aucune modification du jeu : réglages et appels à l'exécution).
import { sleep } from './rec.mjs';
export function helpers(S) {
  const { ev, G, until, pump } = S;
  const GS = `${G}.scene.getScene('game')`;
  /** Réglages de capture : sans lettres d'aide sur les pièces. */
  const prefs = () => ev(`(() => { const k = 'chess-factions.settings.v1'; const s = JSON.parse(localStorage.getItem(k) || '{}'); s.showGlyphs = false; s.musicEnabled = false; localStorage.setItem(k, JSON.stringify(s)); return true; })()`);
  /** Mission du mode Histoire, sans le panneau d'objectif, les deux camps joués à la main. */
  const mission = async (launch, { fen = null, briefing = false } = {}) => {
    await prefs();
    await ev(`(() => { const g = ${GS}; ${briefing ? '' : 'g.showBriefing = () => {};'} return true; })()`);
    await ev(`(${G}.scene.getScenes(true)[0].scene.start('game', { mission: ${JSON.stringify({ retry: true, side: 'w', ...launch })} }), true)`);
    await until(`${G}.scene.isActive('game') && !!${GS}.gsm && !${GS}.introCover`, 120000, 'mission');
    await ev(`(${GS}.mode = { kind: 'local' }, true)`);
    if (fen) await ev(`(() => { const g = ${GS}; g.gsm.rules.reset(${JSON.stringify(fen)}); g.gsm.refresh(); return true; })()`);
    await pump(2500);
  };
  /** Partie hors Histoire (armées choisies). */
  const game = async (factions, { variant = 'classic', fen = null } = {}) => {
    await prefs();
    await ev(`(${G}.scene.getScenes(true)[0].scene.start('game', { factions: ${JSON.stringify(factions)}, variant: '${variant}' }), true)`);
    await until(`${G}.scene.isActive('game') && !!${GS}.gsm`, 120000, 'partie');
    if (fen) await ev(`(() => { const g = ${GS}; g.gsm.rules.reset(${JSON.stringify(fen)}); g.gsm.refresh(); return true; })()`);
    await pump(3000);
  };
  const move = (f, t, promo) => ev(`(${GS}.gsm.submitMove('${f}', '${t}'${promo ? `, '${promo}'` : ''}), true)`);
  const busy = () => ev(`${GS}.gsm.isBusy()`);
  return { GS, prefs, mission, game, move, busy };
}
