// Studio de capture du trailer : le VRAI jeu (build de production locale), horloge virtuelle avancée
// image par image, captures PNG à la résolution native (720 × 1280), journal des bruitages.
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
const require = createRequire('/opt/npm-tools/node_modules/');
const puppeteer = require('puppeteer');
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export const FPS = 30;

function serve(dir, port) {
  const p = spawn('python3', ['-m', 'http.server', String(port), '--bind', '127.0.0.1'], { cwd: dir, stdio: 'ignore' });
  return { url: `http://127.0.0.1:${port}/`, close: () => p.kill() };
}

/** Horloge virtuelle installée avant le jeu : performance.now, Date.now, rAF, setTimeout/setInterval. */
function virtualClock() {
  let vt = 0;
  const base = 1765300000000;
  const rafQ = [];
  const timers = new Map();
  let tid = 1;
  performance.now = () => vt;
  Date.now = () => base + Math.floor(vt);
  window.requestAnimationFrame = (cb) => { rafQ.push(cb); return rafQ.length; };
  window.cancelAnimationFrame = () => {};
  window.setTimeout = (cb, ms = 0, ...a) => { const id = tid++; timers.set(id, { t: vt + Math.max(0, Number(ms) || 0), cb, a }); return id; };
  window.clearTimeout = (id) => { timers.delete(id); };
  window.setInterval = (cb, ms = 0, ...a) => {
    const id = tid++;
    const every = Math.max(1, Number(ms) || 0);
    const arm = (t) => timers.set(id, { t, cb: () => { arm(t + every); cb(...a); }, a: [], interval: true });
    arm(vt + every);
    return id;
  };
  window.clearInterval = (id) => { timers.delete(id); };
  window.__vt = () => vt;
  window.__advance = (ms) => {
    const end = vt + ms;
    for (let guard = 0; guard < 10000; guard++) {
      let next = null;
      for (const [id, t] of timers) if (t.t <= end && (!next || t.t < next[1].t)) next = [id, t];
      if (!next) break;
      vt = Math.max(vt, next[1].t);
      timers.delete(next[0]);
      try { typeof next[1].cb === 'function' && next[1].cb(...next[1].a); } catch (e) { console.error(e); }
    }
    vt = end;
    const q = rafQ.splice(0);
    for (const cb of q) { try { cb(vt); } catch (e) { console.error(e); } }
  };
  // réglages : musique du jeu coupée (la musique du trailer est ajoutée au montage), sons actifs
  try {
    const k = 'chess-factions.settings.v1';
    const s = JSON.parse(localStorage.getItem(k) || '{}');
    localStorage.setItem(k, JSON.stringify({ ...s, musicEnabled: false, soundEnabled: true, animationsEnabled: true, animationSpeed: 1, showGlyphs: false }));
  } catch {}
  const st = document.createElement('style');
  st.textContent = '#cl-off, #cl-badge { display: none !important; } * { cursor: none !important; }';
  document.addEventListener('DOMContentLoaded', () => document.head.appendChild(st));
}

export async function openStudio({ port = 8790, url = null } = {}) {
  const srv = url ? { url, close: () => {} } : serve('/tmp/trailer-site', port);
  await sleep(800);
  const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required', '--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--proxy-server=direct://', '--proxy-bypass-list=*', '--hide-scrollbars'] });
  const page = await browser.newPage();
  await page.emulate({ viewport: { width: 720, height: 1280, deviceScaleFactor: 1, isMobile: true, hasTouch: true }, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1' });
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.evaluateOnNewDocument(virtualClock);
  await page.goto(srv.url, { waitUntil: 'load' });
  const G = 'window.__chessLordsGame';
  const ev = (e) => page.evaluate(e);
  /** Avance l'horloge sans capturer, en laissant le réseau travailler (chargements). */
  const pump = async (ms, step = 1000 / FPS) => { for (let t = 0; t < ms; t += step) { await ev(`window.__advance(${step})`); await sleep(2); } };
  const until = async (expr, maxVirtualMs = 120000, what = expr) => {
    for (let t = 0; t < maxVirtualMs; t += 1000 / FPS) {
      try { if (await ev(expr)) return true; } catch {}
      await ev(`window.__advance(${1000 / FPS})`);
      await sleep(3);
    }
    throw new Error(`délai dépassé : ${what}`);
  };
  await until(`!!(${G} && ${G}.scene && ${G}.scene.isActive('title'))`, 600000, 'écran titre');
  // journal des bruitages (instant virtuel)
  await ev(`(() => {
    const T = window.__trailer; window.__sounds = [];
    const log = (kind) => { const orig = T.sfx[kind].bind(T.sfx); T.sfx[kind] = (...a) => { window.__sounds.push({ t: performance.now(), kind, a }); return orig(...a); }; };
    log('play'); log('blip'); log('ui');
    T.music.setEnabled && T.music.setEnabled(false);
    return true;
  })()`);
  // geste initial (déverrouille le contexte audio, comme un vrai toucher)
  await page.touchscreen.tap(360, 640);
  await pump(300);

  let clip = null;
  /** Démarre un plan : dossier d'images, instant virtuel de départ. */
  const startClip = async (name) => {
    const dir = `/home/claude/trailer/clips/${name}`;
    rmSync(dir, { recursive: true, force: true });
    mkdirSync(dir, { recursive: true });
    clip = { name, dir, n: 0, t0: await ev('performance.now()'), marks: [] };
    await ev('window.__sounds = []');
    return clip;
  };
  /** Capture `frames` images (une par 1/FPS s). */
  const rec = async (frames) => {
    for (let i = 0; i < frames; i++) {
      await page.screenshot({ path: `${clip.dir}/${String(clip.n).padStart(5, '0')}.png`, type: 'png' });
      clip.n++;
      await ev(`window.__advance(${1000 / FPS})`);
    }
  };
  /** Capture jusqu'à ce que la condition soit vraie (max `maxFrames`). */
  const recUntil = async (expr, maxFrames = 600) => {
    for (let i = 0; i < maxFrames; i++) { if (await ev(expr)) return i; await rec(1); }
    return -1;
  };
  const mark = (label) => clip.marks.push({ label, frame: clip.n });
  const endClip = async () => {
    const sounds = await ev('window.__sounds');
    writeFileSync(`${clip.dir}/clip.json`, JSON.stringify({ name: clip.name, frames: clip.n, fps: FPS, t0: clip.t0, marks: clip.marks, sounds: sounds.map((s) => ({ ...s, t: s.t - clip.t0 })) }, null, 1));
    const c = clip;
    clip = null;
    return c;
  };
  return { browser, page, errors, G, ev, pump, until, startClip, rec, recUntil, mark, endClip, close: async () => { await browser.close(); srv.close(); } };
}
