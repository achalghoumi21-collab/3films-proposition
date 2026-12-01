// Session 08: copy of engine/core.py (session 07), generic (no notion of film), same
// operations in the same order. Every value is passed in by the caller, which reads it
// in config.json. Ordered mappings are arrays of [key, value] pairs (rule 13).

import { pySum, pyMax2, cmpTuple, mulberry32, fnv1a32, canonicalJSON, utf8, seedOf } from "./pyfloat.js";

export { mulberry32, fnv1a32, canonicalJSON, utf8, seedOf };

// ---------- filters ----------

// filters: ordered list of [name, predicate], only the active ones.
// Returns {kept, counts: [[name, count after this filter]]}.
export function applyFilters(items, filters) {
  const counts = [];
  let kept = items;
  for (const [name, pred] of filters) {
    kept = kept.filter((x) => pred(x));
    counts.push([name, kept.length]);
  }
  return { kept, counts };
}

// Empty room: the filter whose removal (alone) frees the most items.
// Returns [name, items kept without it] or null. Ties: the first filter in the order.
export function relaxSuggestion(items, filters) {
  let best = null;
  for (let i = 0; i < filters.length; i++) {
    const others = filters.filter((_, j) => j !== i).map(([, p]) => p);
    let n = 0;
    for (const x of items) if (others.every((p) => p(x))) n += 1;
    if (best === null || n > best[1]) best = [filters[i][0], n];
  }
  return best;
}

// ---------- scoring ----------

// [[criterion, weight >= 0]] -> same keys, sum 100. All zero -> all zero.
export function renormalize(weights) {
  const total = pySum(weights.map(([, w]) => w));
  if (total === 0) return weights.map(([k]) => [k, 0]);
  return weights.map(([k, w]) => [k, (100 * w) / total]);
}

// scores: {criterion: score}; weights: [[criterion, weight]] summing to 100.
export function totalScore(scores, weights) {
  return pySum(weights.map(([k, w]) => w * scores[k])) / 100;
}

// Sort on the unrounded score (descending), then on tiebreak(item) (ascending).
// score: Map item -> score; tiebreak: item -> array compared like a Python tuple.
export function rank(items, score, tiebreak) {
  const keyed = items.map((x) => [x, [-score.get(x), ...tiebreak(x)]]);
  keyed.sort((a, b) => cmpTuple(a[1], b[1]));
  return keyed.map(([x]) => x);
}

// ---------- selection ----------

// Two greedy passes on the ranked list (fix of 2026-11-26, RULES.md rule 12).
export function select(ranked, nFirst, nNext, conflictAll, conflictFirst) {
  const first = [];
  for (const x of ranked) {
    if (first.length === nFirst) break;
    if (first.some((y) => conflictAll(x, y) || conflictFirst(x, y))) continue;
    first.push(x);
  }
  const chosen = new Set(first);
  const nxt = [];
  for (const x of ranked) {
    if (nxt.length === nNext) break;
    if (chosen.has(x) || first.concat(nxt).some((y) => conflictAll(x, y))) continue;
    nxt.push(x);
  }
  return [first, nxt];
}

// ---------- robustness ----------

// pool: the best candidates (ranked); critScores: Map item -> {criterion: score};
// weights: [[criterion, weight]] summing to 100. For each draw, every weight moves by a
// uniform amount in [-delta, +delta], in alphabetical order of the criteria, floor 0, then
// renormalization (the weights stay in alphabetical order, so the score sum follows that
// order, as in Python); the selection is run again on the pool.
// Returns Map item -> number of draws where it is in the first `top` shown items.
export function robustness(pool, critScores, weights, rng, draws, delta, top, selectFn, tiebreak) {
  const wmap = new Map(weights);
  const keys = weights.map(([k]) => k).sort();
  const hits = new Map(pool.map((x) => [x, 0]));
  for (let d = 0; d < draws; d++) {
    let w = [];
    for (const k of keys) w.push([k, pyMax2(0, wmap.get(k) + (rng() * 2 - 1) * delta)]);
    w = renormalize(w);
    const sc = new Map(pool.map((x) => [x, totalScore(critScores.get(x), w)]));
    const [first, nxt] = selectFn(rank(pool, sc, tiebreak));
    for (const x of first.concat(nxt).slice(0, top)) hits.set(x, hits.get(x) + 1);
  }
  return hits;
}
