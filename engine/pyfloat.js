// Session 08: the operations whose result could differ between Python and JavaScript,
// written to give, bit for bit, what the Python engine (Python 3.9) gives. Rule 13.
// No dependency; the same file runs in Node and in a Web Worker.

// sum() of Python 3.9 on floats: plain left-to-right addition from the integer 0
// (Python 3.12 and later use a compensated sum: the reference runs on 3.9.6).
export function pySum(xs) {
  let s = 0;
  for (let i = 0; i < xs.length; i++) s += xs[i];
  return s;
}

// max() of Python on numbers: the first maximum is kept (a later equal value never replaces it).
export function pyMax(xs) {
  if (xs.length === 0) throw new Error("pyMax: empty sequence");
  let best = xs[0];
  for (let i = 1; i < xs.length; i++) if (xs[i] > best) best = xs[i];
  return best;
}

// max(a, b) of Python with two arguments: a unless b is greater.
export function pyMax2(a, b) {
  return b > a ? b : a;
}

// Python tuple comparison on arrays of numbers or strings: -1, 0 or 1.
export function cmpTuple(a, b) {
  const n = Math.min(a.length, b.length);
  for (let i = 0; i < n; i++) {
    if (a[i] < b[i]) return -1;
    if (a[i] > b[i]) return 1;
  }
  return a.length === b.length ? 0 : a.length < b.length ? -1 : 1;
}

// max(items, key=...) of Python: the first item whose key is the greatest.
export function pyMaxBy(items, key) {
  if (items.length === 0) throw new Error("pyMaxBy: empty sequence");
  let best = items[0];
  let bk = key(best);
  for (let i = 1; i < items.length; i++) {
    const k = key(items[i]);
    if (cmpTuple(k, bk) > 0) {
      best = items[i];
      bk = k;
    }
  }
  return best;
}

// round() of Python on a float: nearest integer, halves to the even one (round(86.5) = 86).
export function pyRound(x) {
  const f = Math.floor(x);
  const twice = (x - f) * 2; // x - f is exact; doubling is exact
  if (twice < 1) return f;
  if (twice > 1) return f + 1;
  return f % 2 === 0 ? f : f + 1;
}

// Truthiness of Python for the values of an answer set (an empty list is false).
export function pyTruthy(v) {
  if (Array.isArray(v)) return v.length > 0;
  if (v !== null && typeof v === "object") return Object.keys(v).length > 0;
  return Boolean(v);
}

// json.dumps(obj, sort_keys=True, separators=(",", ":"), ensure_ascii=False):
// keys sorted at every level, no space, non-ASCII characters kept. Numbers must be
// integers: Python writes a float 1.0 as "1.0" where JavaScript writes "1".
export function canonicalJSON(v) {
  if (v === null) return "null";
  if (v === true) return "true";
  if (v === false) return "false";
  if (typeof v === "number") {
    if (!Number.isSafeInteger(v)) throw new Error(`canonicalJSON: non-integer number ${v}`);
    return String(v);
  }
  if (typeof v === "string") return JSON.stringify(v);
  if (Array.isArray(v)) return "[" + v.map(canonicalJSON).join(",") + "]";
  if (typeof v === "object") {
    const keys = Object.keys(v).sort();
    return "{" + keys.map((k) => JSON.stringify(k) + ":" + canonicalJSON(v[k])).join(",") + "}";
  }
  throw new Error(`canonicalJSON: unsupported value ${v}`);
}

export function utf8(s) {
  return new TextEncoder().encode(s);
}

// FNV-1a 32 bits on bytes.
export function fnv1a32(bytes) {
  let h = 0x811c9dc5; // const: FNV-1a offset basis
  for (let i = 0; i < bytes.length; i++) {
    h ^= bytes[i];
    h = Math.imul(h, 0x01000193) >>> 0; // const: FNV-1a prime
  }
  return h >>> 0;
}

// mulberry32: floats in [0, 1), same sequence as engine/core.py.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function rand() {
    a = (a + 0x6d2b79f5) >>> 0; // const: mulberry32 increment
    let t = Math.imul(a ^ (a >>> 15), 1 | a); // const: mulberry32 shift
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; // const: mulberry32 shift and multiplier
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296; // const: mulberry32 shift and 2^32
  };
}

// Seed of an answer set: FNV-1a 32 of the UTF-8 canonical JSON of the answers as given.
export function seedOf(answers) {
  return fnv1a32(utf8(canonicalJSON(answers)));
}

// A 32-bit seed written like Python's f"0x{seed:08x}".
export function hex32(seed) {
  return "0x" + ((seed >>> 0) + 4294967296).toString(16).slice(1); // const: FNV-1a 32 bits, 2^32 in base 16
}
