// Chess Lords — construction de la version hors ligne (reconstruite le 07/12/2026).
// Usage : node build-offline.mjs <source du jeu> <site hors ligne (dépôt chess-lords-offline)> <étiquette, ex. v14.29>
//         [--out <dossier>]  (par défaut : écrit directement dans le site)
// 1. copie la source et applique les 3 adaptations hors ligne (TitleScene : message multijoueur ;
//    main.ts : attente de la restauration des sauvegardes + accès de test window.__chessLordsGame ;
//    GameConfig : étiquette « vX hors ligne ») ;
// 2. assemble le jeu (Phaser fourni par vendor/phaser.min.js, chess.js embarqué) ;
// 3. remplace le script du jeu dans index.html (script de préparation hors ligne inchangé) ;
// 4. recopie public/ (fichiers supprimés retirés), régénère offline-assets.json et la version du sw.js.
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';

const [src, site, label, ...rest] = process.argv.slice(2);
if (!src || !site || !label) throw new Error('usage : build-offline.mjs <source> <site> <vX.Y>');
const out = rest[0] === '--out' ? rest[1] : site;
const esbuild = await import(process.env.ESBUILD_PATH ?? '/opt/npm-tools/node_modules/esbuild/lib/main.js');
const CHESS = process.env.CHESS_JS ?? '/tmp/chessjs-pkg/dist/chess.mjs';

// ---------------------------------------------------------------- 1. source adaptée
const work = '/tmp/cl-offline-src';
rmSync(work, { recursive: true, force: true });
mkdirSync(work, { recursive: true });
for (const f of ['src', 'tsconfig.json', 'index.html']) cpSync(join(src, f), join(work, f), { recursive: true });
const patch = (file, from, to) => {
  const p = join(work, file);
  const s = readFileSync(p, 'utf8');
  if (!s.includes(from)) throw new Error(`adaptation hors ligne impossible : ${file} — ${from.slice(0, 80)}`);
  writeFileSync(p, s.replace(from, to));
};
patch('src/scenes/TitleScene.ts', `  private online(): void {
`, `  private online(): void {
    if ((window as unknown as { CHESS_LORDS_OFFLINE?: boolean }).CHESS_LORDS_OFFLINE) {
      this.close();
      this.dialog = new ModalDialog(this, {
        title: 'Multijoueur en ligne',
        width: 620,
        centerY: 560,
        body: [
          'Le multijoueur en ligne n’est pas disponible dans cette version hors ligne de Chess Lords.',
          '',
          'Les campagnes, les parties contre l’ordinateur et les parties à deux sur le même téléphone restent disponibles, avec ou sans Internet.',
        ].join('\\n'),
        buttons: [{ label: 'Compris', primary: true, onClick: () => this.close() }],
        onBackdrop: () => this.close(),
      });
      return;
    }
`);
patch('src/main.ts', `async function start(): Promise<void> {
  await loadFonts();`, `async function start(): Promise<void> {
  // version hors ligne : sauvegardes restaurées depuis IndexedDB avant le démarrage (3 s au plus)
  const ready = (window as unknown as { CHESS_LORDS_STORAGE_READY?: Promise<unknown> }).CHESS_LORDS_STORAGE_READY;
  if (ready) await Promise.race([ready.catch(() => undefined), new Promise((r) => setTimeout(r, 3000))]);
  await loadFonts();`);
patch('src/main.ts', `  probe.setFrameCounter(() => game.loop?.frame ?? -1);`, `  probe.setFrameCounter(() => game.loop?.frame ?? -1);
  (window as unknown as { __chessLordsGame?: Phaser.Game }).__chessLordsGame = game;`);
{
  const p = join(work, 'src/config/GameConfig.ts');
  const s = readFileSync(p, 'utf8');
  const m = /export const BUILD_LABEL = '([^']*)';/.exec(s);
  if (!m) throw new Error('BUILD_LABEL introuvable');
  if (m[1] !== label) throw new Error(`la source est en ${m[1]}, pas en ${label}`);
  writeFileSync(p, s.replace(m[0], `export const BUILD_LABEL = '${label} hors ligne';`));
}

// ---------------------------------------------------------------- 2. assemblage
const plugin = {
  name: 'offline',
  setup(b) {
    b.onResolve({ filter: /^phaser$/ }, () => ({ path: 'phaser-global', namespace: 'g' }));
    b.onLoad({ filter: /.*/, namespace: 'g' }, () => ({ contents: 'export default window.Phaser;', loader: 'js' }));
    b.onResolve({ filter: /^chess\.js$/ }, () => ({ path: CHESS }));
  },
};
const res = await esbuild.build({ entryPoints: [join(work, 'src/main.ts')], bundle: true, format: 'esm', target: 'es2022', write: false, minify: true, legalComments: 'none', plugins: [plugin], tsconfig: join(work, 'tsconfig.json') });
const js = res.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');

// ---------------------------------------------------------------- 3. page
let html = readFileSync(join(site, 'index.html'), 'utf8');
const open = '<script type="module">';
const a = html.indexOf(open);
const z = html.lastIndexOf('</script>');
if (a < 0 || z < a) throw new Error('script du jeu introuvable dans index.html');
html = html.slice(0, a + open.length) + '\n' + js + '\n    ' + html.slice(z);

// ---------------------------------------------------------------- 4. ressources, manifeste, sw
if (out !== site) {
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  for (const f of readdirSync(site)) if (f !== '.git') cpSync(join(site, f), join(out, f), { recursive: true });
}
const walk = (d) => readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? walk(join(d, f)) : [join(d, f)]));
const pub = join(src, 'public');
const pubFiles = walk(pub).map((f) => relative(pub, f).split('\\').join('/')).sort();
const oldManifest = JSON.parse(readFileSync(join(site, 'offline-assets.json'), 'utf8'));
const sw0 = readFileSync(join(site, 'sw.js'), 'utf8');
const core0 = JSON.parse(/const CORE = (\[.*?\]);/.exec(sw0)[1]);
// fichiers de public/ retirés de la source : retirés du site
for (const f of oldManifest.files) if (!pubFiles.includes(f.url) && !f.url.startsWith('fonts/') && !f.url.startsWith('icons/') && existsSync(join(out, f.url))) rmSync(join(out, f.url));
for (const f of core0) if (f.startsWith('sfx/ui/') && !pubFiles.includes(f) && existsSync(join(out, f))) rmSync(join(out, f));
cpSync(pub, out, { recursive: true });
writeFileSync(join(out, 'index.html'), html);
const sfxUi = pubFiles.filter((f) => f.startsWith('sfx/ui/'));
const core = [...core0.filter((f) => !f.startsWith('sfx/ui/')), ...sfxUi];
const TYPES = { mp3: 'audio/mpeg', wav: 'audio/wav', ogg: 'audio/ogg', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', json: 'application/json', txt: 'text/plain; charset=utf-8', woff: 'font/woff', woff2: 'font/woff2', css: 'text/css', svg: 'image/svg+xml' };
const sha1 = (b) => createHash('sha1').update(b).digest('hex');
const assetUrls = [...new Set([...pubFiles, 'fonts/OFL.txt', 'icons/icon-maskable-512.png'])].filter((u) => !core.includes(u)).sort();
const files = assetUrls.map((url) => {
  const b = readFileSync(join(out, url));
  const ext = url.split('.').pop().toLowerCase();
  return { url, size: b.length, hash: sha1(b).slice(0, 16), type: TYPES[ext] ?? 'application/octet-stream' };
});
const coreSig = core.filter((u) => u !== 'offline-assets.json').map((u) => `${u}:${sha1(readFileSync(join(out, u))).slice(0, 16)}`).join('\n');
const version = sha1(`${label}\n${coreSig}\n${files.map((f) => `${f.url}:${f.hash}`).join('\n')}`).slice(0, 12);
const manifest = { version, label: `${label} hors ligne`, totalBytes: files.reduce((n, f) => n + f.size, 0), files };
writeFileSync(join(out, 'offline-assets.json'), JSON.stringify(manifest));
const sw = sw0.replace(/const VERSION = '[^']*';/, `const VERSION = '${version}';`).replace(/const CORE = \[.*?\];/, `const CORE = ${JSON.stringify(core)};`);
writeFileSync(join(out, 'sw.js'), sw);
console.log(`hors ligne prêt : ${label} hors ligne, version ${version}, ${files.length} ressources (${(manifest.totalBytes / 1e6).toFixed(1)} Mo) + ${core.length} fichiers de base → ${out}`);
