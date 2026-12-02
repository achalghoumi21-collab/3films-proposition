// 3 films — shared helpers and the answers model. The French texts are in textes.js.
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
  // The drawing of a step. Unlike an icon it is copied inline from the sprite of index.html:
  // behind a <use> its moving part could not be reached.
  T3.picto = (nom, cls = "") => {
    const dessin = document.getElementById("p-" + nom);
    return T3.brut(`<svg class="picto picto--${nom} ${cls}" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${dessin ? dessin.innerHTML : ""}</svg>`);
  };

  // ---------- formats ----------
  const LOCALE = "fr-FR";
  const nf = new Intl.NumberFormat(LOCALE);
  const nf1 = new Intl.NumberFormat(LOCALE, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  T3.entier = (n) => nf.format(n);
  T3.decimal = (x) => nf1.format(x);
  T3.duree = (min) => {
    if (!min) return "";
    const F = T3.textes.formats, h = Math.floor(min / 60), m = min % 60;
    if (!h) return T3.remplir(F.minutes, { m });
    return m ? T3.remplir(F.heures, { h, mm: String(m).padStart(2, "0") }) : T3.remplir(F.heuresRondes, { h });
  };
  T3.dateLongue = (iso) => {
    const d = new Date(String(iso) + "T12:00:00");
    return Number.isNaN(d.getTime()) ? String(iso) : d.toLocaleDateString(LOCALE, { day: "numeric", month: "long", year: "numeric" });
  };
  T3.remplir = (modele, valeurs = {}) => modele.replace(/\{(\w*)\}/g, (m, k) => (k in valeurs ? String(valeurs[k]) : m));
  // "a, b et c"
  T3.enumerer = (xs) => (xs.length <= 1 ? xs.join("") : xs.slice(0, -1).join(", ") + T3.textes.formats.et + xs[xs.length - 1]);
  T3.minuscule = (s) => s.charAt(0).toLowerCase() + s.slice(1);

  // ---------- views and the steps of the address ----------
  // The same seven steps as the current site: 01 to 06, then 07 for the films. A link keeps its place.
  T3.ETAPES = ["e1", "e2", "e3", "e4", "e5", "e6"];
  T3.VUES = ["accueil", ...T3.ETAPES, "resultats"];
  T3.ETAPE_DE = { e1: "01", e2: "02", e3: "03", e4: "04", e5: "05", e6: "06", resultats: "07" };
  T3.VUE_DE = Object.fromEntries(Object.entries(T3.ETAPE_DE).map(([vue, etape]) => [etape, vue]));
  // one colour per step, in the order of the three frames, twice round
  T3.COULEUR_DE = { e1: "rouge", e2: "vert", e3: "bleu", e4: "rouge", e5: "vert", e6: "bleu" };
  // one drawing per step (the symbols p-… of index.html)
  T3.PICTO_DE = { e1: "lune", e2: "coeur", e3: "clap", e4: "popcorn", e5: "interdit", e6: "ecran" };
  T3.questionsDe = (config, vue) => config.questions.filter((q) => q.step === T3.ETAPE_DE[vue]);
  // legends that only repeat the title of their step: kept for screen readers
  // (settings.legends_screen_reader_only on the current site)
  T3.LEGENDES_MUETTES = ["Q4", "Q6"];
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
