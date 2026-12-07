// Remplaçant minimal de vitest (environnement sans npm) : describe / it / expect.
const g = globalThis;
g.__vt ??= { tests: [], prefix: [] };
export function describe(name, fn) { g.__vt.prefix.push(name); try { fn(); } finally { g.__vt.prefix.pop(); } }
export function it(name, fn) { g.__vt.tests.push({ name: [...g.__vt.prefix, name].join(' › '), fn }); }
export const test = it;
const fmt = (v) => { try { return JSON.stringify(v, (_k, x) => (typeof x === 'bigint' ? String(x) : x instanceof Map ? [...x] : x instanceof Set ? [...x] : x)); } catch { return String(v); } };
const eq = (a, b) => {
  if (Object.is(a, b)) return true;
  if (typeof a !== typeof b || a === null || b === null || typeof a !== 'object') return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  if (a instanceof Map || a instanceof Set) return eq([...a], [...b]);
  const ka = Object.keys(a).filter((k) => a[k] !== undefined), kb = Object.keys(b).filter((k) => b[k] !== undefined);
  if (ka.length !== kb.length) return false;
  return ka.every((k) => eq(a[k], b[k]));
};
const match = (a, b) => {
  if (b === null || typeof b !== 'object') return eq(a, b);
  if (a === null || typeof a !== 'object') return false;
  if (Array.isArray(b)) return Array.isArray(a) && a.length === b.length && b.every((x, i) => match(a[i], x));
  return Object.keys(b).every((k) => match(a[k], b[k]));
};
function make(v, neg, msg) {
  const chk = (ok, what) => { if (ok === neg) throw new Error(`${msg ? msg + ' : ' : ''}${neg ? 'NON ' : ''}attendu ${what}, obtenu ${fmt(v)}`); };
  return {
    toBe: (x) => chk(Object.is(v, x), fmt(x)),
    toEqual: (x) => chk(eq(v, x), fmt(x)),
    toStrictEqual: (x) => chk(eq(v, x), fmt(x)),
    toBeNull: () => chk(v === null, 'null'),
    toBeDefined: () => chk(v !== undefined, 'défini'),
    toBeUndefined: () => chk(v === undefined, 'undefined'),
    toBeTruthy: () => chk(!!v, 'vrai'),
    toBeFalsy: () => chk(!v, 'faux'),
    toBeGreaterThan: (x) => chk(v > x, `> ${x}`),
    toBeGreaterThanOrEqual: (x) => chk(v >= x, `≥ ${x}`),
    toBeLessThan: (x) => chk(v < x, `< ${x}`),
    toBeLessThanOrEqual: (x) => chk(v <= x, `≤ ${x}`),
    toContain: (x) => chk(typeof v === 'string' ? v.includes(x) : [...v].some((y) => Object.is(y, x)), `contenant ${fmt(x)}`),
    toHaveLength: (n) => chk(v != null && v.length === n, `longueur ${n}`),
    toMatchObject: (x) => chk(match(v, x), `conforme à ${fmt(x)}`),
  };
}
export function expect(v, msg) { const m = make(v, false, msg); m.not = make(v, true, msg); return m; }
