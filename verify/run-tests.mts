// Exécute un fichier de tests avec le remplaçant de vitest : npx tsx run-tests.mts tests/x.test.ts
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
const file = process.argv[2];
await import(pathToFileURL(resolve(file)).href);
const tests = (globalThis as any).__vt.tests as { name: string; fn: () => unknown }[];
let ok = 0;
const fails: string[] = [];
for (const t of tests) {
  try { await t.fn(); ok++; } catch (e) { fails.push(`✗ ${t.name}\n    ${(e as Error).message?.slice(0, 400)}`); }
}
console.log(`# ${file}`);
for (const f of fails) console.log(f);
console.log(`${ok}/${tests.length} tests réussis`);
process.exitCode = fails.length ? 1 : 0;
