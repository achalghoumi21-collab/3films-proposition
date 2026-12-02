// 3 films — the fields of the questionnaire. The six steps and « Affiner » draw the same
// fourteen questions with the same code: a step gives each one its full size, the sheet packs
// them as chips. Every label and every option comes from config.json.
(function () {
  "use strict";
  const T3 = window.T3;
  const { $, $$, html, noeud, icone, remplir } = T3;
  const C = T3.textes.champs;

  const question = (id) => T3.etat.config.questions.find((x) => x.id === id);
  // « Peu importe » is never drawn: nothing lit means no constraint.
  const options = (q) => q.options.filter((o) => o.id !== T3.optionParDefaut(q));
  const nom = (q) => C.noms[q.id] || q.label;
  const touche = (i) => (i < 10 ? html`<kbd class="touche" aria-hidden="true">${(i + 1) % 10}</kbd>` : "");
  const SIEGES = { solo: ["g"], deux: ["g", "g"], famille: ["g", "g", "p", "p"], amis: ["g", "g", "g", "g"] };

  const FORMES = {
    // a menu board: one row, one tap
    lignes: (q) => html`<ul class="choix">${options(q).map((o, i) => html`
      <li><button class="choix__ligne" data-q="${q.id}" data-choix="${o.id}" aria-pressed="false">
        <span class="choix__nom">${o.label}</span>
        <span class="choix__fin"><span class="sieges" aria-hidden="true">${(SIEGES[o.id] || []).map((t) => html`<i class="${t === "p" ? "petit" : ""}"></i>`)}</span>${touche(i)}</span>
      </button></li>`)}</ul>`,
    // moods, set like the lines of a credit roll
    humeurs: (q) => html`<ul class="humeurs">${options(q).map((o, i) => html`
      <li><button class="humeur" data-q="${q.id}" data-choix="${o.id}" aria-pressed="false"><span class="humeur__nom">${o.label}</span>${touche(i)}</button></li>`)}</ul>`,
    plateformes: (q) => html`<div class="plateformes">${options(q).map((o) => html`
      <button class="plateforme ${o.exclusive ? "plateforme--seul" : ""}" data-q="${q.id}" data-choix="${o.id}" aria-pressed="false"><span>${o.label}</span>${icone("coche")}</button>`)}</div>`,
    puces: (q) => html`<div class="puces">${options(q).map((o) => html`<button class="puce" data-q="${q.id}" data-choix="${o.id}" aria-pressed="false">${o.label}</button>`)}</div>`,
    recherche: (q) => {
      const invite = q.type === "films" ? C.chercherFilm : C.chercherPersonne;
      return html`
        <div class="recherche">${icone("loupe")}<input type="text" role="combobox" aria-expanded="false" aria-autocomplete="list" aria-label="${invite}" placeholder="${invite}" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="search"></div>
        <div class="propositions" role="listbox" aria-label="${invite}"></div>
        <div class="retenus"></div>`;
    },
  };
  const BASCULES = { Q9_strict: [C.strict, C.strictAide], Q15_seulement: [C.seulement, C.seulementAide], Q16: [C.location, ""] };
  const bascule = (cle) => {
    const [texte, aide] = BASCULES[cle];
    return html`<button class="bascule" role="switch" aria-checked="false" data-cle="${cle}"><span>${texte}</span><span class="bascule__piste"></span></button>${aide ? html`<p class="aide">${aide}</p>` : ""}`;
  };

  const FORME_DE = { Q2: "lignes", Q4: "humeurs", Q15: "plateformes", Q16: "bascule" };
  T3.champs = {};

  // One question, with its legend and, when it has one, its tick box.
  T3.champs.bloc = (id, { compact = false } = {}) => {
    const q = question(id);
    const cherche = q.type === "films" || q.type === "persons";
    const forme = cherche ? "recherche" : id === "Q16" ? "bascule" : compact ? "puces" : FORME_DE[id] || "puces";
    const limite = C.limites[id];
    const muet = !compact && T3.LEGENDES_MUETTES.includes(id);
    // a legend, not a tag of its own level: a step sets it under its h1, the sheet under an h3
    const legende = forme === "bascule" ? "" : html`<p class="champ__nom ${muet ? "sr" : ""}" role="heading" aria-level="${compact ? 4 : 2}"><span>${nom(q)}</span>${limite ? html`<small>${limite}</small>` : ""}</p>`;
    return html`<section class="champ champ--${forme}" data-champ="${id}"${cherche ? T3.brut(` data-recherche="${q.type}"`) : ""}>
      ${legende}${forme === "bascule" ? bascule(id) : FORMES[forme](q)}${q.checkbox ? bascule(`${id}_${q.checkbox.id}`) : ""}</section>`;
  };

  // Paints what is chosen, everywhere the fields are drawn.
  T3.champs.rendre = (racine = document) => {
    const A = T3.etat.reponses, config = T3.etat.config;
    for (const b of $$("[data-choix]", racine)) {
      const v = A[b.dataset.q];
      const oui = Array.isArray(v) ? v.includes(b.dataset.choix) : v === b.dataset.choix;
      if (b.classList.contains("choisi") !== oui) b.classList.toggle("choisi", oui);
      b.setAttribute("aria-pressed", String(oui));
    }
    for (const c of $$("[data-champ]", racine)) {
      const q = question(c.dataset.champ);
      if (q.type === "multi" && q.max) c.classList.toggle("plein", (A[q.id] || []).length >= q.max);
      if (c.majRetenus) c.majRetenus();
    }
    const etats = {
      Q9_strict: [Boolean(A.Q9_strict), Boolean(A.Q9)],
      Q15_seulement: [Boolean(A.Q15_seulement), T3.plateformesChoisies(A, config).size > 0],
      Q16: [A.Q16 !== "non", true],
    };
    for (const b of $$(".bascule", racine)) {
      const [oui, possible] = etats[b.dataset.cle];
      b.setAttribute("aria-checked", String(oui));
      b.disabled = !possible;
    }
  };

  // Names of the films and people already in the answers (a shared link carries only their ids).
  T3.champs.etiquettes = async () => {
    const E = T3.etat, veux = { films: [], persons: [] };
    for (const x of E.config.questions) {
      if (x.type !== "films" && x.type !== "persons") continue;
      for (const id of E.reponses[x.id] || []) if (!E.etiquettes.has(`${x.type}:${id}`)) veux[x.type].push(id);
    }
    if (!veux.films.length && !veux.persons.length) return;
    await E.pret;
    const r = await E.moteur.appeler("labels", veux);
    for (const it of r.films) E.etiquettes.set(`films:${it.id}`, it);
    for (const it of r.persons) E.etiquettes.set(`persons:${it.id}`, it);
    T3.vues.majEtapes(); // the chips, and the credits on the posters of the steps
  };

  // Search in the catalogue (films, people): type, pick, the pick becomes a chip.
  function brancherRecherche(g) {
    const E = T3.etat, x = question(g.dataset.champ), sorte = g.dataset.recherche;
    const champ = $("input", g), liste = $(".propositions", g), retenus = $(".retenus", g);
    let items = [], actif = -1, tour = 0, delai = 0, dessines = null;
    const invite = champ.placeholder;
    g.majRetenus = () => {
      const ids = E.reponses[x.id] || [];
      const noms = ids.map((id) => E.etiquettes.get(`${sorte}:${id}`) || { label: String(id) });
      const cle = ids.join(",") + "|" + noms.map((n) => n.label).join("|");
      if (cle !== dessines) {
        const avant = new Set((dessines || "").split("|")[0].split(","));
        dessines = cle;
        retenus.replaceChildren(...ids.map((id, i) => {
          const n = noeud(html`<button class="puce puce--retirer" data-retirer="${id}" aria-label="${remplir(C.retirer, { nom: noms[i].label })}">${noms[i].label}${noms[i].year ? html` <small>${noms[i].year}</small>` : ""}${icone("fermer")}</button>`);
          if (!avant.has(String(id))) n.classList.add("vient");
          return n;
        }));
      }
      const plein = Boolean(x.max && ids.length >= x.max);
      champ.disabled = plein;
      champ.placeholder = plein ? remplir(C.plein, { max: x.max }) : invite;
    };
    const proposer = () => {
      champ.setAttribute("aria-expanded", String(items.length > 0));
      liste.replaceChildren(...items.map((it, i) => noeud(html`<button class="proposition" role="option" aria-selected="${i === actif}" data-i="${i}" tabindex="-1"><span>${it.label}</span>${it.year ? html`<small>${it.year}</small>` : ""}</button>`)));
      if (!items.length && champ.value.trim()) liste.replaceChildren(noeud(html`<p class="proposition proposition--vide">${C.aucun}</p>`));
    };
    const garder = (it) => {
      E.etiquettes.set(`${sorte}:${it.id}`, it);
      champ.value = ""; items = []; actif = -1; proposer();
      T3.changer(T3.ajouter(E.reponses, x, it.id));
      if (!champ.disabled) champ.focus({ preventScroll: true });
    };
    champ.addEventListener("input", () => {
      clearTimeout(delai);
      delai = setTimeout(async () => {
        const moi = ++tour, texte = champ.value.trim();
        if (!texte) { items = []; actif = -1; proposer(); return; }
        await E.pret;
        const r = await E.moteur.appeler("search", { kind: sorte, q: texte, limit: 6 });
        if (moi !== tour) return;
        const pris = new Set(E.reponses[x.id] || []);
        items = r.items.filter((it) => !pris.has(it.id));
        actif = items.length ? 0 : -1;
        proposer();
      }, 110);
    });
    champ.addEventListener("keydown", (e) => {
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        if (!items.length) return;
        e.preventDefault();
        actif = (actif + (e.key === "ArrowDown" ? 1 : -1) + items.length) % items.length;
        proposer();
      } else if (e.key === "Enter") {
        // Enter picks the proposal; with nothing to pick it is left to the page (next step)
        if (items[actif]) { e.preventDefault(); e.stopPropagation(); garder(items[actif]); }
      } else if (e.key === "Escape" && champ.value) {
        e.preventDefault(); e.stopPropagation();
        champ.value = ""; items = []; proposer();
      }
    });
    liste.addEventListener("click", (e) => { const b = e.target.closest("[data-i]"); if (b) garder(items[Number(b.dataset.i)]); });
    retenus.addEventListener("click", (e) => {
      const b = e.target.closest("[data-retirer]");
      if (b) T3.changer(T3.retirer(E.reponses, x, Number(b.dataset.retirer)));
    });
  }

  // Wires the fields drawn under `racine`. Every change goes through T3.changer.
  T3.champs.brancher = (racine) => {
    racine.addEventListener("click", (e) => {
      const A = T3.etat.reponses;
      const b = e.target.closest("[data-choix]");
      if (b) {
        const q = question(b.dataset.q), id = b.dataset.choix;
        T3.changer(q.type === "single" ? T3.choisirUn(A, q, A[q.id] === id ? null : id) : T3.basculer(A, q, id));
        return;
      }
      const s = e.target.closest(".bascule");
      if (s && !s.disabled) {
        const cle = s.dataset.cle, oui = s.getAttribute("aria-checked") !== "true";
        T3.changer(cle === "Q16" ? T3.choisirUn(A, question("Q16"), oui ? null : "non") : T3.cocher(A, cle, oui));
      }
    });
    for (const g of $$("[data-recherche]", racine)) brancherRecherche(g);
  };
})();
