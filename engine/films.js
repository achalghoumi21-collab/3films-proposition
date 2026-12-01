// Session 08: copy of engine/films.py (session 07), the film part of the engine, same
// operations in the same order. Reads the browser data (engine.json, names.json) and
// config.json written by build_web_data.py; no value is written in this code (rule 13).
// Keywords and persons are dense ids inside (ascending TMDB order); answers, outputs and
// tie-breaks use TMDB ids.

import * as core from "./core.js";
import { pySum, pyMax, pyMax2, pyMaxBy, pyRound, pyTruthy, cmpTuple, seedOf, hex32 } from "./pyfloat.js";

function undelta(ds) {
  const out = new Array(ds.length);
  let acc = 0;
  for (let i = 0; i < ds.length; i++) {
    acc += ds[i];
    out[i] = acc;
  }
  return out;
}

function fill(template, values) {
  return template.replace(/\{(\w*)\}/g, (_, k) => String(values[k]));
}

function has(obj, key) {
  return Object.prototype.hasOwnProperty.call(obj, key);
}

// ---------- data ----------

export class Data {
  // engine, names, config: the parsed JSON files of data/data-v1.0.0/web/.
  constructor({ engine, names, config }) {
    const t = engine.tables;
    this.N = engine.N;
    this.P = config.params;
    this.T = config.texts;
    this.criteria = config.criteria;
    this.questions = new Map(config.questions.map((q) => [q.id, q]));
    this.filterOrder = this.T.filter_labels.map(([n]) => n);
    this.filterLabel = new Map(this.T.filter_labels);

    this.keywordIds = undelta(t.keyword_ids);
    this.personIds = undelta(t.person_ids);
    this.keywordIndex = new Map(this.keywordIds.map((k, i) => [k, i]));
    this.personIndex = new Map(this.personIds.map((p, i) => [p, i]));
    this.personNames = names.persons;
    this.awards = new Map(t.awards.qid.map((q, i) => [q, {
      label_fr: t.awards.label_fr[i], ceremony: t.awards.ceremony[i], level: t.awards.level[i] }]));
    this.moodLabel = new Map(t.moods);
    this.offerTypes = t.offer_types;

    this.context = new Map(config.context.map(([o, g, s]) => [`${o}|${g === null ? "" : g}`, s]));
    this.moodKwLabel = new Map();
    for (const [m, k, lab] of config.mood_keyword_labels) {
      if (this.keywordIndex.has(k)) this.moodKwLabel.set(`${m}|${this.keywordIndex.get(k)}`, lab);
    }

    // similarity traits: code = id x number of types + index of the type
    const types = t.trait_types;
    this.nTypes = types.length;
    this.typeIndex = new Map(types.map((ty, i) => [ty, i]));
    this.traitW = new Map();
    for (const ty of types) {
      const ids = undelta(engine.trait_w[ty].ids);
      const w = engine.trait_w[ty].w;
      for (let i = 0; i < ids.length; i++) this.traitW.set(ids[i] * this.nTypes + this.typeIndex.get(ty), w[i]);
    }

    const c = engine.films;
    const ids = undelta(c.id);
    const nt = t.offer_types.length;
    this.films = new Array(ids.length);
    this.byId = new Map();
    for (let i = 0; i < ids.length; i++) {
      const f = {
        id: ids[i], title: names.titles[i], year: c.year[i], runtime: c.runtime[i],
        language: t.languages[c.language[i]], genres: c.genres[i], keywords: c.keywords[i],
        directors: c.directors[i], cast: c.cast[i], votes: c.votes[i],
        fr_rating: c.fr_rating[i] < 0 ? null : t.ratings[c.fr_rating[i]],
        collection: c.collection[i],
        offers: c.offers[i].map((o) => [t.platforms[Math.floor(o / nt)], t.offer_types[o % nt]]),
        awards: c.awards[i].map(([a, s, y]) => [t.awards.qid[a], t.award_status[s], y]),
        moods: new Map(c.moods[i].map(([m, r, kws, ex, rel]) => [t.moods[m][0],
          { role: t.mood_roles[r], keywords: kws, excluded: Boolean(ex), releve: Boolean(rel) }])),
        x: c.x[i], c5: c.c5[i], traitTotal: c.trait_total[i], nTraits: c.n_traits[i],
      };
      this._traits(f);
      this.films[i] = f;
      this.byId.set(f.id, f);
    }
    this._bestSim = new Map();
  }

  // traits in the order of Data._traits (genres, keywords, directors, cast, collection),
  // without duplicates; only those carried by at least 2 films have a weight and are kept
  // (a trait of a single film is never shared; it counts in traitTotal, precomputed).
  _traits(f) {
    const ti = this.typeIndex;
    const n = this.nTypes;
    const all = [];
    for (const g of f.genres) all.push(g * n + ti.get("g"));
    for (const k of f.keywords) all.push(k * n + ti.get("k"));
    for (const d of f.directors) all.push(d * n + ti.get("d"));
    for (const a of f.cast) all.push(a * n + ti.get("a"));
    if (f.collection) all.push(f.collection * n + ti.get("c"));
    const seen = new Set();
    const codes = [];
    for (const x of all) {
      if (seen.has(x)) continue;
      seen.add(x);
      if (this.traitW.has(x)) codes.push(x);
    }
    if (seen.size !== f.nTraits) throw new Error(`film ${f.id}: ${seen.size} traits, ${f.nTraits} expected`);
    f.traitCodes = codes;
    f.traitWeights = codes.map((x) => this.traitW.get(x));
    f.traitSet = new Set(codes);
  }

  option(qid, oid) {
    const o = this.questions.get(qid).options.find((o) => o.id === oid);
    if (o === undefined) throw new Error(`no option ${oid} in ${qid}`);
    return o;
  }

  sim(a, b) {
    let fa = this.byId.get(a);
    let fb = this.byId.get(b);
    let ta = fa;
    let tb = fb;
    if (tb.nTraits < ta.nTraits) [ta, tb] = [tb, ta];
    let shared = 0; // sum() of Python: left to right from 0
    for (let i = 0; i < ta.traitCodes.length; i++) {
      if (tb.traitSet.has(ta.traitCodes[i])) shared += ta.traitWeights[i];
    }
    const den = Math.sqrt(fa.traitTotal * fb.traitTotal);
    return den ? shared / den : 0;
  }

  bestSim(ref) {
    if (!this._bestSim.has(ref)) {
      let best = null;
      for (const f of this.films) {
        if (f.id === ref) continue;
        const s = this.sim(ref, f.id);
        if (best === null || s > best) best = s;
      }
      this._bestSim.set(ref, best === null ? 0 : best);
    }
    return this._bestSim.get(ref);
  }

  personName(tmdbId) {
    return this.personNames[this.personIndex.get(tmdbId)];
  }
}

// ---------- answers ----------

// Missing answer = Peu importe / empty. Single answers as str, multi as lists.
export function normAnswers(a) {
  const g = (k, d) => (has(a, k) ? a[k] : d);
  const lst = (k) => g(k, []).filter((x) => x !== "any" && x !== "rien");
  return {
    Q2: g("Q2", "any"), Q3: g("Q3", "any"), Q4: lst("Q4"), Q5: g("Q5", "any"),
    Q6: [...g("Q6", [])], Q7: [...g("Q7", [])], Q8: [...g("Q8", [])],
    Q9: g("Q9", "any"), Q9_strict: pyTruthy(g("Q9_strict", false)), Q10: g("Q10", "any"),
    Q11: lst("Q11"), Q12: lst("Q12"), Q13: g("Q13", "any"), Q15: lst("Q15"),
    Q15_seulement: pyTruthy(g("Q15_seulement", false)), Q16: g("Q16", "oui"),
  };
}

export function chosenPlatforms(D, A) {
  return new Set(A.Q15.filter((o) => o !== "aucun").map((o) => D.option("Q15", o).platform));
}

// ---------- hard filters (rule 10) ----------

export function ratingLevel(D, f) {
  if (!f.fr_rating) return null;
  const lv = D.questions.get("Q13").rating_levels;
  return has(lv, f.fr_rating) ? lv[f.fr_rating] : null;
}

export function ratingOk(D, f, oid) {
  const o = D.option("Q13", oid);
  const lvl = ratingLevel(D, f);
  if (lvl === null) {
    const u = o.unknown;
    return pyTruthy(u.keep) || f.genres.some((g) => (u.keep_if_genres || []).includes(g));
  }
  return o.allow.includes(lvl);
}

function yearBand(D, oid) {
  return D.option("Q9", oid).years;
}

export function hasWin(f) {
  return f.awards.some(([, st]) => st === "gagné");
}

function seulementOk(D, f, plats) {
  const keeps = D.questions.get("Q15").checkbox.keeps;
  for (const [p, t] of f.offers) {
    if (p === null) continue;
    if (t === "flatrate" && keeps.includes("flatrate_chosen") && plats.has(p)) return true;
    if (keeps.includes(t)) return true;
  }
  return false;
}

// Active filters, in the order of session-07.md, as [name, predicate].
export function hardFilters(D, A) {
  const out = [];
  const excl = new Set([...A.Q6, ...A.Q7]);
  if (excl.size) out.push(["references_vus", (f) => !excl.has(f.id)]);
  if (A.Q13 !== "any") out.push(["classification", (f) => ratingOk(D, f, A.Q13)]);
  if (A.Q12.length) {
    const genres = new Set();
    const kws = new Set();
    for (const o of A.Q12) {
      const opt = D.option("Q12", o);
      for (const g of opt.genres || []) genres.add(g);
      for (const k of opt.keywords || []) if (D.keywordIndex.has(k)) kws.add(D.keywordIndex.get(k));
    }
    out.push(["a_eviter", (f) => !f.genres.some((g) => genres.has(g)) && !f.keywords.some((k) => kws.has(k))]);
  }
  if (A.Q11.length) {
    const codes = new Set(A.Q11.flatMap((o) => D.option("Q11", o).codes));
    out.push(["langue", (f) => codes.has(f.language)]);
  }
  if (A.Q3 !== "any" && has(D.option("Q3", A.Q3), "filter")) {
    const flt = D.option("Q3", A.Q3).filter;
    out.push(["duree", (f) => f.runtime !== null && f.runtime <= flt.runtime_max]);
  }
  if (A.Q9 !== "any" && A.Q9_strict) {
    const [lo, hi] = yearBand(D, A.Q9);
    out.push(["epoque", (f) => (lo === null || f.year >= lo) && (hi === null || f.year <= hi)]);
  }
  if (A.Q10 !== "any" && D.option("Q10", A.Q10).filter === "award_won") out.push(["prix", hasWin]);
  if (A.Q15.length && A.Q15_seulement) {
    const plats = chosenPlatforms(D, A);
    out.push(["disponibilite", (f) => seulementOk(D, f, plats)]);
  }
  const names = out.map(([n]) => n);
  if (names.join() !== D.filterOrder.filter((n) => names.includes(n)).join()) throw new Error("filter order");
  return out;
}

// ---------- criteria (rule 11) ----------

export function c1Mood(D, f, m) {
  const P = D.P;
  const r = f.moods.get(m);
  if (!r || r.excluded) return 0;
  if (P.c1_releve_non_zero === 1 && !r.releve) return 0;
  const g = r.role === "principal" ? 1 : r.role === "secondaire" ? P.c1_g_secondaire : 0;
  const a = P.c1_a;
  const K = P.c1_K;
  return 100 * (a * g + (1 - a) * Math.min(1, r.keywords.length / K));
}

function c1(D, f, A) {
  const v = A.Q4.map((m) => c1Mood(D, f, m));
  return D.P.c1_two_moods_mean === 1 ? pySum(v) / v.length : pyMax(v);
}

function c2(D, f, A) {
  let best = 0;
  for (const ref of A.Q6) {
    if (!D.byId.has(ref)) continue;
    const b = D.bestSim(ref);
    const s = D.sim(ref, f.id);
    const v = D.P.c2_scale_best === 1 && b ? (100 * s) / b : 100 * s;
    best = pyMax2(best, v);
  }
  return best;
}

export function c3Person(D, f, p) {
  const P = D.P;
  const d = D.personIndex.get(p);
  if (d === undefined) return 0;
  if (f.directors.includes(d)) return P.c3_director;
  if (f.cast.slice(0, P.c3_cast_top_size).includes(d)) return P.c3_cast_top3;
  if (f.cast.includes(d)) return P.c3_cast_top6;
  return 0;
}

function c3(D, f, A) {
  return pyMax(A.Q8.map((p) => c3Person(D, f, p)));
}

function c4(D, f, A) {
  const [lo, hi] = yearBand(D, A.Q9);
  const y = f.year;
  if ((lo === null || y >= lo) && (hi === null || y <= hi)) return 100;
  const dist = lo !== null && y < lo ? lo - y : y - hi;
  return pyMax2(D.P.c4_floor, 100 - D.P.c4_slope * dist);
}

function c5(D, f) {
  return f.c5;
}

function awardPoints(D, q, status) {
  const lvl = D.awards.get(q).level;
  const P = D.P;
  if (lvl === "majeur" && status === "gagné") return P.c6_major_win;
  if (lvl === "categorie" && status === "gagné") return P.c6_category_win;
  if (lvl === "majeur" && status === "nommé") return P.c6_major_nomination;
  if (lvl === "categorie" && status === "nommé") return P.c6_category_nomination;
  throw new Error(`award level ${lvl} ${status}`);
}

function festivalNomination(D, q, status) {
  return status === "nommé" && D.T.festival_ceremonies.includes(D.awards.get(q).ceremony);
}

// [points, award] of the best kept award, or [0, null].
export function c6Best(D, f) {
  let best = [0, null];
  for (const [q, st, y] of f.awards) {
    if (D.P.c6_festival_counted !== 1 && festivalNomination(D, q, st)) continue;
    const p = awardPoints(D, q, st);
    if (p > best[0]) best = [p, [q, st, y]];
  }
  return best;
}

function c6(D, f) {
  return c6Best(D, f)[0];
}

function c7(D, f, A) {
  const x = f.x;
  const o = A.Q5;
  if (o === "veille") return 100 - x;
  if (o === "fond") return x;
  return 100 - D.P.c7_branche_slope * Math.abs(x - D.P.c7_branche_center);
}

// [value, platform, type] of the best accessible offer (rule 6), or [0, null, null].
export function c8Best(D, f, A) {
  const vals = new Map(D.offerTypes.map((t) => [t, D.P[`offer_value_${t}`]]));
  const plats = chosenPlatforms(D, A);
  let best = [0, null, null];
  for (const [p, t] of f.offers) {
    if (p === null) continue;
    if (t === "flatrate" && !plats.has(p)) continue;
    if ((t === "rent" || t === "buy") && A.Q16 === "non") continue;
    if (vals.get(t) > best[0]) best = [vals.get(t), p, t];
  }
  return best;
}

function c8(D, f, A) {
  return 100 * c8Best(D, f, A)[0];
}

function c9(D, f, A) {
  const o = A.Q2;
  if (!f.genres.length) {
    const k = `${o}|`;
    if (!D.context.has(k)) throw new Error(`context ${k}`);
    return D.context.get(k);
  }
  const neutral = D.P.c9_neutral;
  return pySum(f.genres.map((g) => (D.context.has(`${o}|${g}`) ? D.context.get(`${o}|${g}`) : neutral))) / f.genres.length;
}

function runtimeBand(D, rt) {
  const opts = D.questions.get("Q3").options;
  for (let i = 0; i < opts.length; i++) {
    const o = opts[i];
    if (has(o, "band")) {
      const [lo, hi] = o.band;
      if ((lo === null || rt >= lo) && (hi === null || rt <= hi)) return i;
    }
  }
  return opts.filter((o) => has(o, "band")).length;
}

function c10(D, f, A) {
  const P = D.P;
  if (f.runtime === null) return P.c10_missing_runtime;
  const chosen = D.questions.get("Q3").options.map((o) => o.id).indexOf(A.Q3);
  if (chosen < 0) throw new Error(`Q3 ${A.Q3}`);
  const d = Math.abs(runtimeBand(D, f.runtime) - chosen);
  return d === 0 ? P.c10_in_band : d === 1 ? P.c10_neighbour : P.c10_other;
}

const CRITERIA = { envie: c1, references: c2, personnes: c3, epoque: c4, qualite: c5,
  prestige: c6, complexite: c7, disponibilite: c8, contexte: c9, format: c10 };

function isActive(cond, A) {
  if (cond === "always") return true;
  const [q, kind, ...rest] = cond.split(":");
  const v = A[q];
  if (kind === "not_any") return pyTruthy(v) && v !== "any";
  if (kind === "not_empty") return pyTruthy(v);
  if (kind === "in") return rest[0].split("|").includes(v);
  throw new Error(cond);
}

// [[criterion, weight after multiplier]], active criteria only, before renormalization.
export function activeWeights(D, A) {
  const w = [];
  for (const r of D.criteria) {
    if (!isActive(r.active_when, A)) continue;
    let weight = Number(r.weight);
    if (r.multiplier) {
      const [cond, factor] = r.multiplier.split(":");
      const [q, opt] = cond.split("=");
      if (A[q] === opt) weight *= Number(factor);
    }
    w.push([r.criterion, weight]);
  }
  return w;
}

// ---------- diversity (rule 12) ----------

export function makeConflicts(D, A) {
  const persons = new Set(A.Q8.filter((p) => D.personIndex.has(p)).map((p) => D.personIndex.get(p)));
  const jmax = D.P.div_jaccard_max;
  const conflictAll = (x, y) => {
    const fx = D.byId.get(x);
    const fy = D.byId.get(y);
    if (fx.collection && fx.collection === fy.collection) return true;
    return fx.directors.some((d) => fy.directors.includes(d) && !persons.has(d));
  };
  const conflictFirst = (x, y) => {
    const gx = new Set(D.byId.get(x).genres);
    const gy = new Set(D.byId.get(y).genres);
    const u = new Set([...gx, ...gy]);
    let inter = 0;
    for (const g of gx) if (gy.has(g)) inter += 1;
    return u.size > 0 && inter / u.size >= jmax;
  };
  return [conflictAll, conflictFirst];
}

function tiebreak(D) {
  return (i) => [-D.byId.get(i).votes, i];
}

// ---------- explanations ----------

// One sentence for a criterion, or null if its template cannot be filled.
function sentence(D, f, A, crit) {
  const T = D.T.templates;
  if (crit === "envie") {
    const m = pyMaxBy(A.Q4, (m) => [c1Mood(D, f, m), -A.Q4.indexOf(m)]);
    const r = f.moods.get(m);
    const labels = [];
    for (const k of r ? r.keywords : []) {
      const lab = D.moodKwLabel.get(`${m}|${k}`);
      if (lab !== undefined && !labels.includes(lab)) labels.push(lab);
    }
    labels.splice(D.P.explain_envie_labels);
    if (!labels.length) return null;
    const lab = D.moodLabel.get(m);
    let text = fill(T.envie, { mood: lab[0].toLowerCase() + lab.slice(1), labels: labels.join(T.list_separator) });
    if (!T.envie_no_end_after.includes(text.slice(-1))) text += T.envie_end;
    return [text, { keywords: r.keywords.filter((k) => D.moodKwLabel.has(`${m}|${k}`)
      && labels.includes(D.moodKwLabel.get(`${m}|${k}`))).map((k) => D.keywordIds[k]) }];
  }
  if (crit === "references") {
    const refs = A.Q6.filter((r) => D.byId.has(r));
    const ref = pyMaxBy(refs, (r) => [D.sim(r, f.id) / (D.bestSim(r) || 1), -refs.indexOf(r)]);
    const fr = D.byId.get(ref);
    const n = D.nTypes;
    const dA = [D.typeIndex.get("d"), D.typeIndex.get("a")];
    const shared = [];
    for (let i = 0; i < fr.traitCodes.length; i++) {
      const x = fr.traitCodes[i];
      if (f.traitSet.has(x) && dA.includes(x % n)) shared.push([x, fr.traitWeights[i], D.personIds[Math.floor(x / n)]]);
    }
    shared.sort((a, b) => cmpTuple([-a[1], a[2]], [-b[1], b[2]]));
    const top = shared.slice(0, D.P.explain_references_persons);
    const names = top.map((x) => D.personName(x[2]));
    if (!names.length) return [fill(T.references_no_person, { title: fr.title }), { persons: [] }];
    return [fill(T.references, { title: fr.title, persons: names.join(T.list_separator) }), { persons: top.map((x) => x[2]) }];
  }
  if (crit === "prestige") {
    const [, aw] = c6Best(D, f);
    if (!aw) return null;
    const [q, st, y] = aw;
    const lab0 = D.awards.get(q).label_fr;
    const lab = lab0[0].toUpperCase() + lab0.slice(1); // session 09 STOP 0, as engine/films.py
    const yr = y ? fill(T.prestige_year, { year: y }) : "";
    return [fill(st === "gagné" ? T.prestige_won : T.prestige_nominated, { award: lab, year: yr }), {}];
  }
  if (crit === "disponibilite") {
    const [, p, t] = c8Best(D, f, A);
    if (!p) return null;
    return [fill(D.T.offer_sentences[t], { "": p }), {}];
  }
  if (crit === "personnes") {
    const best = pyMaxBy(A.Q8, (p) => [c3Person(D, f, p), -A.Q8.indexOf(p)]);
    if (c3Person(D, f, best) === 0) return null;
    const name = D.personName(best);
    const isDir = f.directors.includes(D.personIndex.get(best));
    return [fill(isDir ? T.personnes_director : T.personnes_cast, { person: name }), { persons: [best] }];
  }
  return null;
}

// contrib: [[criterion, contribution]] in weights order.
function explain(D, f, A, contrib) {
  const out = [];
  const order = [...contrib].sort((a, b) => cmpTuple([-a[1], a[0]], [-b[1], b[0]]));
  for (const [crit] of order) {
    const s = sentence(D, f, A, crit);
    if (s) out.push({ criterion: crit, text: s[0], cites: s[1] });
    if (out.length === D.P.explain_sentences) break;
  }
  return out;
}

// ---------- run ----------

// Hard filters, then every candidate scored and ranked (before diversity).
export function scoreAll(D, answers) {
  const A = normAnswers(answers);
  const filters = hardFilters(D, A);
  const { kept: cands, counts } = core.applyFilters(D.films, filters);
  const ids = cands.map((f) => f.id);
  const weights = core.renormalize(activeWeights(D, A));
  const crit = new Map();
  for (const i of ids) {
    const f = D.byId.get(i);
    const s = {};
    for (const [k] of weights) s[k] = CRITERIA[k](D, f, A);
    crit.set(i, s);
  }
  const score = new Map(ids.map((i) => [i, core.totalScore(crit.get(i), weights)]));
  const ranked = core.rank(ids, score, tiebreak(D));
  return { A, filters, cands, counts, weights, crit, score, ranked };
}

// The counter: number of films after each active filter.
export function count(D, answers) {
  const A = normAnswers(answers);
  const { counts } = core.applyFilters(D.films, hardFilters(D, A));
  return [["depart", D.films.length], ...counts];
}

// Same output as out/engine_golden_full.json (export_golden_full.py).
export function run(D, answers, robust = true) {
  const P = D.P;
  const { A, filters, cands, counts, weights, crit, score, ranked } = scoreAll(D, answers);
  const tb = tiebreak(D);
  const [ca, cf] = makeConflicts(D, A);
  const n1 = P.sel_first;
  const n2 = P.sel_next;
  const sel = (r) => core.select(r, n1, n2, ca, cf);
  const [first, nxt] = sel(ranked);

  let hits = null;
  const seed = seedOf(answers);
  if (robust && ranked.length) {
    const rng = core.mulberry32(seed);
    const pool = ranked.slice(0, P.robust_pool);
    hits = core.robustness(pool, crit, weights, rng, P.robust_draws, P.robust_delta, P.robust_top, sel, tb);
  }

  const persons = new Set(A.Q8);
  const shown = first.concat(nxt);
  const filmsOut = [];
  shown.forEach((i, idx) => {
    const f = D.byId.get(i);
    const contrib = weights.map(([k, w]) => [k, (w * crit.get(i)[k]) / 100]);
    const dirs = f.directors.map((d) => D.personIds[d]);
    const lifted = [...new Set(dirs.filter((d) => persons.has(d)
      && shown.some((j) => j !== i && D.byId.get(j).directors.map((x) => D.personIds[x]).includes(d))))]
      .sort((a, b) => a - b);
    const flags = [];
    if (lifted.length) flags.push({ director_rule_lifted: lifted });
    if (D.T.unknown_rating_mention_options.includes(A.Q13) && ratingLevel(D, f) === null) {
      flags.push({ mention: D.option("Q13", A.Q13).unknown.mention });
    }
    let badge = null;
    if (hits !== null) badge = hits.get(i) >= P.robust_threshold * P.robust_draws ? D.T.badges.solid : D.T.badges.bet;
    filmsOut.push({
      rank: idx + 1, id: i, title: f.title, year: f.year,
      score: score.get(i), score_display: pyRound(score.get(i)),
      criteria: weights.map(([k, w], j) => [k, crit.get(i)[k], w, contrib[j][1]]),
      badge, robust_hits: hits !== null ? hits.get(i) : null,
      sentences: explain(D, f, A, contrib), flags, director_rule_lifted: lifted,
    });
  });

  let suggestion = null;
  if (cands.length < n1 && filters.length) {
    const [name, n] = core.relaxSuggestion(D.films, filters);
    suggestion = { filter: name, label: D.filterLabel.get(name), films_freed: n - cands.length, films_without_it: n };
  }
  return {
    answers,
    seed: hex32(seed),
    counts: [["depart", D.films.length], ...counts],
    candidates: cands.length,
    weights,
    films: filmsOut,
    suggestion,
  };
}
