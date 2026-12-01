// 3 films — the bridge to the engine of the current site. The engine runs unchanged in its
// Web Worker (engine/worker.js): load, count, run, details, search, labels. This file only
// carries messages and merges what the cards need to show.
(function () {
  "use strict";
  const T3 = window.T3;
  // Set by the single-file build (construire.py): worker source and data are embedded in the page.
  const INTEGRE = window.__T3_INTEGRE__ || null;
  const balise = (nom) => { const m = document.querySelector(`meta[name="${nom}"]`); return m ? m.content : null; };

  // The demonstration says what it is (a proposal, not the site) and may sit in a sub-folder of
  // its host. A page without <meta name="t3-demonstration"> is the real site.
  T3.DEMONSTRATION = balise("t3-demonstration") !== null;

  // Where the data and the engine live, as on the current site (js/core.js): the data address is
  // read in <meta name="seance-data">, relative to the page (build_dist.py writes it there); the
  // Worker is found from this file, two folders up. The demonstration keeps both beside its page.
  const CE_FICHIER = document.currentScript ? document.currentScript.src : "";
  const BASE = new URL(balise("seance-data") || "data/v1.0.0/", document.baseURI);
  const MOTEUR = T3.DEMONSTRATION || !CE_FICHIER ? new URL("engine/worker.js", document.baseURI) : new URL("../../engine/worker.js", CE_FICHIER);
  const AFFICHES = "https://image.tmdb.org/t/p/"; // the only outside resource, as on the current site
  // The official TMDB logo, beside the page as on the current site.
  T3.LOGO_TMDB = INTEGRE && INTEGRE.logo ? INTEGRE.logo : "img/tmdb-logo.svg";

  async function octets(id) {
    const bin = atob(document.getElementById(id).textContent.trim());
    const u8 = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
    const flux = new Blob([u8]).stream().pipeThrough(new DecompressionStream("gzip"));
    return new Response(flux).arrayBuffer();
  }
  const lireJSON = async (nom) => {
    if (INTEGRE && INTEGRE.json[nom]) return INTEGRE.json[nom];
    if (INTEGRE) return JSON.parse(new TextDecoder().decode(await octets("t3-" + nom.replace(".json", ""))));
    const r = await fetch(new URL(nom, BASE));
    if (!r.ok) throw new Error(`${nom}: HTTP ${r.status}`);
    return r.json();
  };

  class Moteur {
    constructor() {
      this.worker = INTEGRE
        ? new Worker(URL.createObjectURL(new Blob([INTEGRE.worker], { type: "text/javascript" })))
        : new Worker(MOTEUR, { type: "module" });
      this.suivant = 0;
      this.attente = new Map();
      this.worker.onmessage = (e) => {
        const { id, ok, ...reste } = e.data || {};
        const h = this.attente.get(id);
        if (!h) return;
        this.attente.delete(id);
        if (ok) h.resolve(reste);
        else h.reject(new Error(reste.error));
      };
      this.worker.onerror = (e) => {
        for (const h of this.attente.values()) h.reject(new Error(e.message || "worker"));
        this.attente.clear();
      };
    }
    appeler(type, charge = {}) {
      const id = ++this.suivant;
      return new Promise((resolve, reject) => {
        this.attente.set(id, { resolve, reject });
        this.worker.postMessage({ id, type, ...charge });
      });
    }
  }

  // -> {moteur, N}
  T3.demarrerMoteur = async () => {
    const moteur = new Moteur();
    if (INTEGRE) {
      const [engine, names] = await Promise.all([octets("t3-engine"), octets("t3-names")]);
      const config = new TextEncoder().encode(JSON.stringify(INTEGRE.json["config.json"])).buffer;
      moteur.worker.postMessage({ type: "__fichiers", fichiers: { "engine.json": engine, "names.json": names, "config.json": config } }, [engine, names, config]);
    }
    const r = await moteur.appeler("load", { dataUrl: INTEGRE ? "https://integre.invalid/data/" : BASE.href });
    return { moteur, N: r.films };
  };

  T3.lireJSON = lireJSON;
  let affichageP = null;
  T3.affichage = () => (affichageP = affichageP || lireJSON("display.json"));

  // Hosted on a page that may load no outside image (a claude.ai link, for one): the films keep
  // their title posters, and the address stays untouched.
  T3.HEBERGE = Boolean(INTEGRE && INTEGRE.heberge);
  T3.urlAffiche = (chemin, taille = "w342") => (chemin && !T3.HEBERGE ? AFFICHES + taille + chemin : null);
  T3.urlOuRegarder = (id) => `https://www.themoviedb.org/movie/${id}/watch?locale=FR`;
  // A link that leaves the site opens a new tab. On a hosted page it stays a plain link: the host
  // opens it outside its frame by itself, and a frame without popups would block target="_blank".
  T3.dehors = T3.brut(T3.HEBERGE ? "" : ' target="_blank" rel="noopener noreferrer"');

  // run + details + display, merged: one object per film, in the order of the engine.
  T3.calculer = async (moteur, reponses) => {
    const t0 = performance.now();
    const [{ result }, affichage] = await Promise.all([moteur.appeler("run", { answers: reponses }), T3.affichage()]);
    const { films: details } = await moteur.appeler("details", { ids: result.films.map((f) => f.id) });
    const parId = new Map(details.map((d) => [d.id, d]));
    const films = result.films.map((f) => {
      const d = parId.get(f.id) || {};
      return {
        ...f, runtime: d.runtime, language: d.language, fr_rating: d.fr_rating, offers: d.offers || [],
        vo: d.index === undefined ? null : affichage.films.original_title[d.index],
        affiche: d.index === undefined ? null : affichage.films.poster[d.index],
        note: d.index === undefined ? null : affichage.films.score[d.index],
      };
    });
    const leves = [...new Set(result.films.flatMap((f) => f.director_rule_lifted || []))];
    const noms = leves.length ? (await moteur.appeler("labels", { persons: leves })).persons.map((p) => p.label) : [];
    return { resultat: result, films, realisateursLeves: noms, ms: Math.round(performance.now() - t0) };
  };

  // Offers of one film, ready to show. Subscription, free and free-with-ads: one entry per
  // platform (its best type), the user's platforms first; rent and buy folded into one line.
  T3.offres = (film, config, choisies) => {
    const valeur = (t) => config.params[`offer_value_${t}`];
    const meilleures = new Map();
    const payantes = new Set();
    for (const [p, t] of film.offers || []) {
      if (t === "flatrate" || t === "free" || t === "ads") {
        if (!meilleures.has(p) || valeur(t) > valeur(meilleures.get(p))) meilleures.set(p, t);
      } else if (t === "rent" || t === "buy") payantes.add(p);
    }
    const flux = [...meilleures.entries()]
      .sort((a, b) => (choisies.has(b[0]) - choisies.has(a[0])) || valeur(b[1]) - valeur(a[1]) || a[0].localeCompare(b[0]))
      .map(([plateforme, type]) => ({ plateforme, type, toi: choisies.has(plateforme) }));
    return { flux, payantes: [...payantes].sort((a, b) => a.localeCompare(b)) };
  };

  T3.plateformesChoisies = (reponses, config) => {
    const q15 = config.questions.find((q) => q.id === "Q15");
    return new Set((reponses.Q15 || []).map((id) => (q15.options.find((o) => o.id === id) || {}).platform).filter(Boolean));
  };

  T3.langue = (code, config) => {
    if (!code) return "";
    const q11 = config.questions.find((q) => q.id === "Q11");
    const opt = q11 && q11.options.find((o) => (o.codes || []).length === 1 && o.codes[0] === code);
    return opt ? T3.minuscule(opt.label) : code.toUpperCase();
  };
})();
