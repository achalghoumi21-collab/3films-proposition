// 3 films — shared helpers, interface texts and the answers model.
// The answers keep the exact format of the current site (#a=<base64url>&v=1&s=<step>), so a link
// copied here opens on 3films.fr and the other way round. No scoring logic lives in this file.
(function () {
  "use strict";
  const T3 = (window.T3 = {});

  // ---------- DOM ----------
  T3.$ = (sel, root = document) => root.querySelector(sel);
  T3.$$ = (sel, root = document) => [...root.querySelectorAll(sel)];

  const ESC = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
  T3.esc = (s) => String(s).replace(/[&<>"']/g, (c) => ESC[c]);

  // html`...` escapes every value unless it is itself an html`...` result (or T3.brut).
  const BRUT = Symbol("brut");
  const rendu = (v) => {
    if (v === null || v === undefined || v === false || v === true) return "";
    if (Array.isArray(v)) return v.map(rendu).join("");
    if (typeof v === "object" && v[BRUT] !== undefined) return v[BRUT];
    return T3.esc(v);
  };
  T3.brut = (s) => ({ [BRUT]: String(s), toString() { return String(s); } });
  T3.html = (strings, ...vals) => {
    let out = "";
    strings.forEach((s, i) => { out += s + (i < vals.length ? rendu(vals[i]) : ""); });
    return T3.brut(out);
  };
  T3.noeud = (tpl) => {
    const t = document.createElement("template");
    t.innerHTML = String(tpl).trim();
    return t.content.firstElementChild;
  };
  T3.icone = (id, cls = "") => T3.brut(`<svg class="icone ${cls}" aria-hidden="true" focusable="false"><use href="#i-${id}"/></svg>`);

  // ---------- formats ----------
  const LOCALE = "fr-FR";
  const nf = new Intl.NumberFormat(LOCALE);
  const nf1 = new Intl.NumberFormat(LOCALE, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  T3.entier = (n) => nf.format(n);
  T3.decimal = (x) => nf1.format(x);
  T3.duree = (min) => {
    if (!min) return "";
    const h = Math.floor(min / 60), m = min % 60;
    if (!h) return `${m} min`;
    return m ? `${h} h ${String(m).padStart(2, "0")}` : `${h} h`;
  };
  T3.dateLongue = (iso) => {
    const d = new Date(String(iso) + "T12:00:00");
    return Number.isNaN(d.getTime()) ? String(iso) : d.toLocaleDateString(LOCALE, { day: "numeric", month: "long", year: "numeric" });
  };
  T3.remplir = (modele, valeurs = {}) => modele.replace(/\{(\w*)\}/g, (m, k) => (k in valeurs ? String(valeurs[k]) : m));
  // "a, b et c"
  T3.enumerer = (xs) => (xs.length <= 1 ? xs.join("") : xs.slice(0, -1).join(", ") + " et " + xs[xs.length - 1]);
  T3.minuscule = (s) => s.charAt(0).toLowerCase() + s.slice(1);

  // ---------- interface texts (the questions and their options come from config.json) ----------
  T3.textes = {
    marque: "3 films",
    accueil: {
      titre: "Trois films pour ce soir.",
      texte: "On fouille {N} films avec toi et on t'en garde trois, là où tu peux les regarder. Six étapes, aucune obligatoire.",
      action: "Trouver mes 3 films",
    },
    // The six steps of the current site, with their names and their titles.
    etapes: {
      e1: { nom: "Ce soir", titre: "Ce soir, c'est quoi le programme ?" },
      e2: { nom: "Ton envie", titre: "Quand le générique tombe, tu veux être…", aide: "Deux réponses au plus. On cherche l'effet que le film te laisse, pas son genre." },
      e3: { nom: "Tes références", titre: "Trois titres que tu as adorés.", aide: "On s'en sert pour trouver des films qui leur ressemblent." },
      e4: { nom: "Tes goûts", titre: "Ton cinéma, tes règles." },
      e5: { nom: "Tes limites", titre: "Ce que tu ne veux pas voir." },
      e6: { nom: "Ta salle", titre: "Tu regardes où ?", aide: "Coche tes abonnements : on met en avant ce que tu peux lancer tout de suite. Rien de coché, on cherche partout." },
      affiche: "À l'affiche", voirFilms: "À l'affiche : voir mes 3 films",
      retour: "Retour", suite: "Continuer", passer: "Passer", films: "Voir mes 3 films",
      rail: "Les étapes", etape: "Étape {n} sur 6, {nom}", ici: "tu es ici", remplie: "remplie",
      passent: "films possibles", passe: "film possible",
      famille: "« En famille » a réglé la classification sur « Tous publics ». Tu peux la changer dans « Tes limites ».",
    },
    champs: {
      noms: { Q6: "Trois films que tu as adorés", Q7: "Déjà vus récemment ?", Q16: "Location et achat" },
      // legends that only repeat the title of their step: kept for screen readers
      muets: ["Q4", "Q6"],
      limites: { Q4: "deux au plus", Q6: "trois au plus", Q8: "cinq au plus" },
      strict: "Seulement cette époque", strictAide: "Sans ça, l'époque choisie passe devant et les autres restent possibles.",
      seulement: "Uniquement mes plateformes", seulementAide: "Écarte les films que tes abonnements ne proposent pas.",
      location: "Proposer aussi la location et l'achat",
      chercherFilm: "Chercher un film", chercherPersonne: "Réalisateur, actrice, acteur…",
      aucun: "Aucun résultat dans le catalogue.", plein: "{max} au plus.", retirer: "Retirer {nom}",
    },
    compte: { catalogue: "films au catalogue", filtres: "films passent tes réglages", fin: "pour ce soir", attente: "On fouille le catalogue…" },
    resultats: {
      titre: ["Tes ", "3", " films pour ce soir."],
      titreUn: "Un seul film passe tes réglages.",
      titreDeux: "Deux films passent tes réglages.",
      affiner: "Affiner", partager: "Copier le lien", recommencer: "Recommencer",
      copie: "Lien copié.", copieRatee: "Copie impossible : sélectionne l'adresse dans la barre du navigateur.",
      sure: "Valeur sûre", pari: "Pari",
      ou: "Où regarder", vu: "Déjà vu", non: "Pas pour moi", detail: "Pourquoi ce film",
      sansOffre: "Pas d'offre relevée en France",
      location: "Location ou achat sur {n} plateformes", locationUne: "Location ou achat sur {p}",
      suite: "Sept autres pistes", suiteN: "D'autres pistes",
      vide: "La salle est vide.", peu: "Peu de films passent tes réglages.",
      suggestion: "En retirant « {filtre} », {n} films passent.", suggestionUn: "En retirant « {filtre} », 1 film passe.",
      assouplir: "Retirer « {filtre} »",
      famille: "« En famille » a réglé la classification sur « Tous publics ».", changer: "Changer",
      realisateur: "Tu suis {noms} : on a levé la règle « un film par réalisateur ».",
      retire: "{titre} ne reviendra plus.",
    },
    resume: { qui: { solo: "En solo", deux: "À deux", famille: "En famille", amis: "Entre amis" }, quiVide: "Peu importe avec qui", envie: "pour finir {e}", envieVide: "sans envie précise", ou: "sur {p}", ouVide: "où que ce soit", ouAucun: "sans abonnement", reglages: "{n} réglage en plus", reglagesN: "{n} réglages en plus" },
    affiner: { titre: "Affiner", fin: "Voir mes 3 films", effacer: "Tout effacer" },
    fiche: {
      fermer: "Fermer", pourquoi: "Ce qui a compté", total: "Accord avec tes réponses", sur: "sur 100", ou: "Où le regarder",
      sure: "Valeur sûre : il reste dans les dix premiers dans {h} tirages sur {d} quand on bouscule un peu les réglages.",
      pari: "Pari : il sort du lot avec ces réglages, moins quand on les bouscule ({h} tirages sur {d}).",
      types: { flatrate: "Abonnement", free: "Gratuit", ads: "Gratuit avec pub", rent: "Location", buy: "Achat" },
      classification: "Classification inconnue",
    },
    sources: "Données : {tmdb}. Disponibilités : {jw}, relevées le {date}. Prix : {wd}. Ce produit utilise l'API TMDB mais n'est ni approuvé ni certifié par TMDB.",
    prototype: "Proposition d'interface. Le moteur et les données sont ceux de 3films.fr, version {v}, inchangés.",
    prototypeCourt: "Proposition d'interface pour 3films.fr, pas le site lui-même.",
    heberge: "Sur ce lien, un titre sur fond de couleur remplace chaque affiche : l'hébergeur de la page ne charge aucune image extérieure.",
    erreur: "Le catalogue n'a pas pu être chargé. Recharge la page.",
  };

  // ---------- views and the steps of the address ----------
  // The same seven steps as the current site: 01 to 06, then 07 for the films. A link keeps its place.
  T3.ETAPES = ["e1", "e2", "e3", "e4", "e5", "e6"];
  T3.VUES = ["accueil", ...T3.ETAPES, "resultats"];
  T3.ETAPE_DE = { e1: "01", e2: "02", e3: "03", e4: "04", e5: "05", e6: "06", resultats: "07" };
  T3.VUE_DE = Object.fromEntries(Object.entries(T3.ETAPE_DE).map(([vue, etape]) => [etape, vue]));
  // one colour per step, in the order of the three frames, twice round
  T3.COULEUR_DE = { e1: "rouge", e2: "vert", e3: "bleu", e4: "rouge", e5: "vert", e6: "bleu" };
  T3.questionsDe = (config, vue) => config.questions.filter((q) => q.step === T3.ETAPE_DE[vue]);
  T3.VERSION_ADRESSE = 1;

  // ---------- answers in the address (same behaviour as js/state.js of the current site) ----------
  const EXTRA = { Q9_strict: "Q9", Q15_seulement: "Q15" };

  function canonique(v) {
    if (v === null || typeof v === "boolean") return String(v);
    if (typeof v === "number") { if (!Number.isSafeInteger(v)) throw new Error("canonique"); return String(v); }
    if (typeof v === "string") return JSON.stringify(v);
    if (Array.isArray(v)) return "[" + v.map(canonique).join(",") + "]";
    return "{" + Object.keys(v).sort().map((k) => JSON.stringify(k) + ":" + canonique(v[k])).join(",") + "}";
  }
  function b64urlEncode(str) {
    const bytes = new TextEncoder().encode(str);
    let bin = "";
    for (const b of bytes) bin += String.fromCharCode(b);
    return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }
  function b64urlDecode(s) {
    if (!/^[A-Za-z0-9_-]*$/.test(s)) throw new Error("base64url");
    const b64 = s.replace(/-/g, "+").replace(/_/g, "/");
    const bin = atob(b64 + "===".slice((b64.length + 3) % 4));
    return new TextDecoder("utf-8", { fatal: true }).decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
  }
  function valider(reponses, questions) {
    if (reponses === null || typeof reponses !== "object" || Array.isArray(reponses)) throw new Error("objet");
    const parId = new Map(questions.map((q) => [q.id, q]));
    for (const [k, v] of Object.entries(reponses)) {
      if (k in EXTRA) { if (!parId.get(EXTRA[k]).checkbox || typeof v !== "boolean") throw new Error(k); continue; }
      const q = parId.get(k);
      if (!q) throw new Error(k);
      const ids = new Set((q.options || []).map((o) => o.id));
      if (q.type === "single") { if (typeof v !== "string" || !ids.has(v)) throw new Error(k); }
      else if (q.type === "multi") {
        if (!Array.isArray(v) || v.some((x) => typeof x !== "string" || !ids.has(x)) || new Set(v).size !== v.length) throw new Error(k);
        if (q.max && v.length > q.max) throw new Error(k);
      } else if (q.type === "films" || q.type === "persons") {
        if (!Array.isArray(v) || v.some((x) => !Number.isSafeInteger(x) || x <= 0) || new Set(v).size !== v.length) throw new Error(k);
        if (q.max && v.length > q.max) throw new Error(k);
      } else throw new Error(k);
    }
    return reponses;
  }
  T3.adresse = (reponses, vue) => (vue === "accueil" ? "#" : `#a=${b64urlEncode(canonique(reponses))}&v=${T3.VERSION_ADRESSE}&s=${T3.ETAPE_DE[vue]}`);
  // -> {reponses, vue, erreur}
  T3.lireAdresse = (hash, questions) => {
    const p = new URLSearchParams(String(hash || "").replace(/^#/, ""));
    if (!p.has("a") && !p.has("v") && !p.has("s")) return { reponses: {}, vue: "accueil", erreur: false };
    try {
      if (p.get("v") !== String(T3.VERSION_ADRESSE)) throw new Error("version");
      const reponses = valider(JSON.parse(b64urlDecode(p.get("a") || "")), questions);
      return { reponses, vue: T3.VUE_DE[p.get("s")] || "e1", erreur: false };
    } catch (e) {
      return { reponses: {}, vue: "accueil", erreur: true };
    }
  };

  // The option shown as chosen when the answer is missing ("Peu importe", or the engine default).
  T3.DEFAUTS = { Q16: "oui" };
  T3.optionParDefaut = (q) => {
    if (q.id in T3.DEFAUTS) return T3.DEFAUTS[q.id];
    const o = (q.options || []).find((x) => x.id === "any") || (q.options || []).find((x) => x.inactive);
    return o ? o.id : null;
  };

  // Updates return a new object.
  T3.choisirUn = (reponses, q, id) => {
    const a = { ...reponses };
    if (id === null || id === T3.optionParDefaut(q)) delete a[q.id];
    else a[q.id] = id;
    return a;
  };
  // Multi-choice. Past the maximum the oldest choice gives its place: no dead tap.
  T3.basculer = (reponses, q, id) => {
    const a = { ...reponses };
    const opt = q.options.find((o) => o.id === id);
    if (id === T3.optionParDefaut(q)) { delete a[q.id]; return a; }
    if (opt.exclusive) {
      if ((a[q.id] || []).length === 1 && a[q.id][0] === id) delete a[q.id];
      else a[q.id] = [id];
      return a;
    }
    const exclusifs = new Set(q.options.filter((o) => o.exclusive).map((o) => o.id));
    let cur = (a[q.id] || []).filter((x) => !exclusifs.has(x));
    if (cur.includes(id)) cur = cur.filter((x) => x !== id);
    else {
      cur = [...cur, id];
      if (q.max && cur.length > q.max) cur = cur.slice(cur.length - q.max);
    }
    if (cur.length) a[q.id] = cur;
    else delete a[q.id];
    return a;
  };
  T3.cocher = (reponses, cle, oui) => {
    const a = { ...reponses };
    if (oui) a[cle] = true;
    else delete a[cle];
    return a;
  };
  T3.ajouter = (reponses, q, id) => {
    const cur = reponses[q.id] || [];
    if (cur.includes(id) || (q.max && cur.length >= q.max)) return reponses;
    return { ...reponses, [q.id]: [...cur, id] };
  };
  T3.retirer = (reponses, q, id) => {
    const a = { ...reponses };
    const cur = (a[q.id] || []).filter((x) => x !== id);
    if (cur.length) a[q.id] = cur;
    else delete a[q.id];
    return a;
  };
  // "En famille" sets the rating to "Tous publics"; leaving it removes the preset if untouched.
  T3.prereglages = (avant, apres, questions) => {
    const a = { ...apres };
    const poses = [];
    for (const q of questions) {
      for (const o of q.options || []) {
        if (!o.preset) continue;
        const etait = avant[q.id] === o.id, est = a[q.id] === o.id;
        for (const [k, v] of Object.entries(o.preset)) {
          if (!etait && est && !(k in a)) { a[k] = v; poses.push(k); }
          if (etait && !est && a[k] === v) delete a[k];
        }
      }
    }
    return { reponses: a, poses };
  };
  T3.assouplir = (reponses, filtre, cles) => {
    const a = { ...reponses };
    for (const k of cles[filtre] || []) delete a[k];
    return a;
  };
  // « Déjà vu » and « Pas pour moi »: the film joins Q7 (seen, so excluded).
  T3.marquerVu = (reponses, id) => {
    const cur = reponses.Q7 || [];
    return cur.includes(id) ? reponses : { ...reponses, Q7: [...cur, id] };
  };
  // Keys the summary sentence does not name (shown as "n réglages en plus").
  T3.reglagesEnPlus = (reponses) => Object.keys(reponses).filter((k) => !["Q2", "Q4", "Q15"].includes(k));
  // How many answers a step holds; a tick box counts with its question.
  T3.reponsesDe = (reponses, config, vue) => {
    const ids = new Set(T3.questionsDe(config, vue).map((q) => q.id));
    return Object.keys(reponses).filter((k) => ids.has(EXTRA[k] || k)).length;
  };

  T3.memoire = {
    lire(cle) { try { return JSON.parse(localStorage.getItem("3films:" + cle)); } catch (e) { return null; } },
    ecrire(cle, v) { try { localStorage.setItem("3films:" + cle, JSON.stringify(v)); } catch (e) { /* private mode */ } },
  };
})();
