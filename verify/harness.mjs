// Petit banc d'essai navigateur (puppeteer + Chrome) pour la build hors ligne servie en local.
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
const require = createRequire('/opt/npm-tools/node_modules/');
const puppeteer = require('puppeteer');
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export const results = [];
export const ok = (name, cond, detail = '') => { results.push(!!cond); console.log(`${cond ? 'OK   ' : 'ÉCHEC'} ${name}${detail ? ' — ' + detail : ''}`); };
export async function serve(dir, port = 8765) {
  const p = spawn('python3', ['-m', 'http.server', String(port), '--bind', '127.0.0.1'], { cwd: dir, stdio: 'ignore' });
  await sleep(800);
  return { url: `http://127.0.0.1:${port}/`, close: () => p.kill() };
}
/** iPhone simulé : 390 × 844, DPR 3 par défaut (DPR=… pour accélérer), encoches simulées par CSS env(). */
export async function open(url, { w = 390, h = 844, dpr = Number(process.env.DPR ?? 2), inset = null } = {}) {
  const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required', '--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--proxy-server=direct://', '--proxy-bypass-list=*'] });
  const page = await browser.newPage();
  await page.emulate({ viewport: { width: w, height: h, deviceScaleFactor: dpr, isMobile: true, hasTouch: true }, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1' });
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  if (inset) await page.evaluateOnNewDocument((t, b) => {
    const st = document.createElement('style');
    st.textContent = `:root{--sat:${t}px;--sab:${b}px}`;
    document.documentElement.appendChild(st);
    // env(safe-area-inset-*) n'existe pas hors iPhone : le jeu lit aussi ces variables de secours
    window.__CL_TEST_INSETS = { top: t, bottom: b };
  }, inset[0], inset[1]);
  await page.goto(url, { waitUntil: 'load' });
  const G = 'window.__chessLordsGame';
  const until = async (expr, ms = 60000, what = expr) => {
    const t0 = Date.now();
    while (Date.now() - t0 < ms) { try { if (await page.evaluate(expr)) return true; } catch {} await sleep(250); }
    throw new Error(`délai dépassé : ${what}`);
  };
  await until(`!!(${G} && ${G}.scene.isActive('title'))`, 90000, 'écran titre');
  return { browser, page, errors, G, until, ev: (e) => page.evaluate(e), shot: (p) => page.screenshot({ path: p }) };
}
