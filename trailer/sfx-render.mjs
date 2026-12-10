// Bruitages du trailer : les sons journalisés pendant les captures, rejoués hors temps réel avec les
// recettes du moteur de sons du jeu (OfflineAudioContext), placés au temps du montage.
import { readFileSync, writeFileSync } from 'node:fs';
import { openStudio } from './rec.mjs';
const FPS = 30, DUR = 37.2275;
const { plan } = JSON.parse(readFileSync('/home/claude/trailer/edl.json', 'utf8'));
const events = [];
for (const [a, b, clip, s0] of plan) {
  if (clip === 'final') continue;
  const meta = JSON.parse(readFileSync(`/home/claude/trailer/clips/${clip}/clip.json`, 'utf8'));
  if (Array.isArray(s0)) {
    // plan remonté image par image : chaque son suit l'image qui le porte ; ceux des passages sautés sont omis
    for (const s of meta.sounds) {
      const fr = (s.t / 1000) * FPS;
      const i = s0.findIndex((m) => m >= Math.floor(fr));
      if (i < 0) continue;
      if (i === 0 && (s0[0] - fr) / FPS > 0.12) continue;
      if (i > 0 && s0[i] - fr > 2.5) continue;
      events.push({ time: (a + i) / FPS + (i === 0 ? 0 : Math.max(0, fr - s0[i]) / FPS), kind: s.kind, a: s.a, clip });
    }
    continue;
  }
  const from = s0 / FPS, to = from + (b - a) / FPS;
  for (const s of meta.sounds) {
    const t = s.t / 1000;
    if (t < from - 0.12 || t >= to) continue;
    events.push({ time: Math.max(a / FPS, a / FPS + (t - from)), kind: s.kind, a: s.a, clip });
  }
}
events.sort((x, y) => x.time - y.time);
console.log(events.length, 'sons');
console.log(events.filter((e) => e.kind === 'play').map((e) => `${e.time.toFixed(2)} ${e.clip} ${e.a[0]}`).join(' | '));
const S = await openStudio({ port: 8830 });
const b64 = await S.page.evaluate(async (events, dur) => {
  const E = window.__trailer.sfx;
  const sr = 48000;
  const oc = new OfflineAudioContext(2, Math.ceil(sr * dur), sr);
  const keep = { ctx: E.ctx, master: E.master, noiseBuf: E.noiseBuf };
  E.ctx = oc;
  E.master = oc.createGain();
  E.master.gain.value = 0.75;
  const comp = oc.createDynamicsCompressor();
  E.master.connect(comp).connect(oc.destination);
  const len = sr * 2;
  E.noiseBuf = oc.createBuffer(1, len, sr);
  const d = E.noiseBuf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  let ok = 0, ko = [];
  for (const ev of events) {
    try {
      if (ev.kind === 'play') { E.recipes[ev.a[0]](ev.time + (Number(ev.a[1]) || 0) / 1000 + 0.005); ok++; }
      else if (ev.kind === 'blip') {
        const f = 660 * (ev.a[0] ?? 1) * (1 + (Math.random() * 2 - 1) * 0.03);
        E.tone(ev.time + 0.005, f, 0.045, { type: 'triangle', gain: 0.045, attack: 0.002, lowpass: 2400 });
        E.tone(ev.time + 0.005, f * 2, 0.025, { type: 'square', gain: 0.008, attack: 0.002, lowpass: 1800 });
        ok++;
      } else if (ev.kind === 'ui') {
        const list = E.uiBuf && E.uiBuf[ev.a[0]];
        if (list && list.length) { const src = oc.createBufferSource(); src.buffer = list[0]; const g = oc.createGain(); g.gain.value = 0.35; src.connect(g).connect(E.master); src.start(ev.time); ok++; }
        else ko.push('ui:' + ev.a[0]);
      }
    } catch (e) { ko.push(String(ev.a[0]) + ':' + e.message); }
  }
  const buf = await oc.startRendering();
  Object.assign(E, keep);
  const n = buf.length, out = new Int16Array(n * 2);
  const L = buf.getChannelData(0), R = buf.getChannelData(1);
  for (let i = 0; i < n; i++) { out[2 * i] = Math.max(-32768, Math.min(32767, L[i] * 32767)); out[2 * i + 1] = Math.max(-32768, Math.min(32767, R[i] * 32767)); }
  let s = ''; const bytes = new Uint8Array(out.buffer);
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  console.log('ok', ok, 'ko', ko.join(','));
  return { b64: btoa(s), ok, ko };
}, events, DUR);
console.log('rendus', b64.ok, 'échecs', b64.ko);
const pcm = Buffer.from(b64.b64, 'base64');
const hdr = Buffer.alloc(44);
hdr.write('RIFF', 0); hdr.writeUInt32LE(36 + pcm.length, 4); hdr.write('WAVE', 8); hdr.write('fmt ', 12);
hdr.writeUInt32LE(16, 16); hdr.writeUInt16LE(1, 20); hdr.writeUInt16LE(2, 22); hdr.writeUInt32LE(48000, 24); hdr.writeUInt32LE(48000 * 4, 28); hdr.writeUInt16LE(4, 32); hdr.writeUInt16LE(16, 34);
hdr.write('data', 36); hdr.writeUInt32LE(pcm.length, 40);
writeFileSync('/home/claude/trailer/sfx.wav', Buffer.concat([hdr, pcm]));
await S.close();
