// Session 08, step 4: the engine in a module Web Worker (rule 13).
//   new Worker(new URL("../engine/worker.js", import.meta.url), { type: "module" })
// Messages {id, type, ...} -> replies {id, ok, ...} (or {id, ok: false, error}):
// - load {dataUrl?}: fetches engine.json, names.json and config.json (dataUrl defaults to
//   ../../data/data-v1.0.0/web/ from this file), prepares the structures;
//   replies {films, fetchMs, prepareMs, totalMs}.
// - count {answers}: number of films after each active filter (the counter of the site);
//   replies {counts, ms}.
// - run {answers, robust?}: 3 films, 7 next, scores, breakdown, badges, sentences, counts,
//   empty-room suggestion; replies {result, ms}.
// - details {ids} (session 09, read only, no engine code changed): for each film id, what the
//   site shows and only engine.json holds: {id, index (row in films.json, display.json and
//   names.json), year, runtime, language, fr_rating, offers [[platform, offer type]]}; unknown
//   ids are skipped. replies {films}.
// - search {kind: "films" | "persons", q, limit} (session 09, read only): local autocomplete
//   in names.json, no network. Accents, case and the ligatures oe/ae are ignored. Order: the
//   title or name or one of its words starts with q, then q anywhere; within each,
//   films by TMDB votes (descending), persons by number of films in the catalogue (as
//   director or cast, descending), then id. replies {items: [{id, label, year?}]}.
// - labels {films, persons} (session 09): titles and years of film ids, names of person ids
//   (to show answers read from the address). replies {films, persons}.
// The Worker never touches the DOM and requests nothing but its three data files.

import { Data, run, count } from "./films.js";

let D = null;
let rowOf = null;

const LIGATURES = { "œ": "oe", "æ": "ae" };
const fold = (s) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[œæ]/g, (c) => LIGATURES[c]);
let index = null;

function searchIndex() {
  if (index !== null) return index;
  const filmCount = new Array(D.personIds.length).fill(0);
  for (const f of D.films) for (const p of new Set([...f.directors, ...f.cast])) filmCount[p] += 1;
  index = {
    films: D.films.map((f) => ({ id: f.id, key: fold(f.title), label: f.title, year: f.year, w: f.votes })),
    persons: D.personIds.map((id, i) => ({ id, key: fold(D.personNames[i]), label: D.personNames[i], w: filmCount[i] }))
      .filter((p) => p.w > 0),
  };
  return index;
}

function tier(key, q) {
  let i = key.indexOf(q);
  if (i < 0) return null;
  for (; i >= 0; i = key.indexOf(q, i + 1)) if (i === 0 || !/[\p{L}\p{N}]/u.test(key[i - 1])) return 0;
  return 1;
}

function search(kind, q, limit) {
  const fq = fold(String(q || "")).trim();
  if (!fq) return [];
  const hits = [];
  for (const it of searchIndex()[kind] || []) {
    const t = tier(it.key, fq);
    if (t !== null) hits.push([t, it]);
  }
  hits.sort((a, b) => a[0] - b[0] || b[1].w - a[1].w || a[1].id - b[1].id);
  return hits.slice(0, limit).map(([, it]) => (kind === "films" ? { id: it.id, label: it.label, year: it.year } : { id: it.id, label: it.label }));
}

function labels(films, persons) {
  return {
    films: (films || []).filter((id) => D.byId.has(id)).map((id) => ({ id, label: D.byId.get(id).title, year: D.byId.get(id).year })),
    persons: (persons || []).filter((id) => D.personIndex.has(id)).map((id) => ({ id, label: D.personName(id) })),
  };
}

function details(ids) {
  if (rowOf === null) rowOf = new Map(D.films.map((f, i) => [f.id, i]));
  return ids.filter((id) => rowOf.has(id)).map((id) => {
    const f = D.byId.get(id);
    return { id, index: rowOf.get(id), year: f.year, runtime: f.runtime, language: f.language,
      fr_rating: f.fr_rating, offers: f.offers };
  });
}

async function load(dataUrl) {
  const base = new URL(dataUrl || "../../data/data-v1.0.0/web/", import.meta.url);
  const t0 = performance.now();
  const get = async (name) => {
    const r = await fetch(new URL(name, base));
    if (!r.ok) throw new Error(`${name}: HTTP ${r.status}`);
    return r.json();
  };
  const [engine, names, config] = await Promise.all([get("engine.json"), get("names.json"), get("config.json")]);
  const t1 = performance.now();
  D = new Data({ engine, names, config });
  const t2 = performance.now();
  return { films: D.films.length, fetchMs: t1 - t0, prepareMs: t2 - t1, totalMs: t2 - t0 };
}

self.onmessage = async (e) => {
  const { id, type } = e.data;
  try {
    if (type === "load") {
      self.postMessage({ id, ok: true, ...(await load(e.data.dataUrl)) });
      return;
    }
    if (D === null) throw new Error("data not loaded: send load first");
    const t0 = performance.now();
    if (type === "count") {
      const counts = count(D, e.data.answers);
      self.postMessage({ id, ok: true, counts, ms: performance.now() - t0 });
    } else if (type === "run") {
      const result = run(D, e.data.answers, e.data.robust !== false);
      self.postMessage({ id, ok: true, result, ms: performance.now() - t0 });
    } else if (type === "search") {
      self.postMessage({ id, ok: true, items: search(e.data.kind, e.data.q, e.data.limit) });
    } else if (type === "labels") {
      self.postMessage({ id, ok: true, ...labels(e.data.films, e.data.persons) });
    } else if (type === "details") {
      self.postMessage({ id, ok: true, films: details(e.data.ids || []) });
    } else {
      throw new Error(`unknown request ${type}`);
    }
  } catch (err) {
    self.postMessage({ id, ok: false, error: String(err && err.stack ? err.stack : err) });
  }
};
