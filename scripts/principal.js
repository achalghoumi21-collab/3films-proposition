// 3 films — start, navigation and input. Six steps, none of them required: the main button
// goes on, « À l'affiche » jumps to the films from anywhere. Digits choose, Enter goes on,
// Escape goes back.
(function () {
  "use strict";
  const T3 = window.T3;
  const { $, $$, remplir } = T3;
  const TX = T3.textes;
  const E = T3.etat;

  T3.erreur = (err) => {
    console.error(err);
    T3.annoncer(TX.erreur);
  };

  const voisine = (vue, pas) => T3.VUES[T3.VUES.indexOf(vue) + pas];
  const suivante = (vue) => (E.retourDirect ? "resultats" : voisine(vue, 1));

  function retour() {
    if (E.pile > 0) history.back();
    else T3.naviguer(E.retourDirect ? "resultats" : voisine(E.vue, -1), { historique: "remplacer" });
  }

  // The platforms are remembered on this device for the next visit.
  const memoriser = () => T3.memoire.ecrire("plateformes", E.reponses.Q15 || null);

  function avancer() {
    const vers = suivante(E.vue);
    if (vers === "resultats") memoriser();
    T3.naviguer(vers);
  }

  // « Déjà vu », « Pas pour moi »: the film leaves, the next one takes a seat.
  T3.ecarter = (film) => {
    E.reponses = T3.marquerVu(E.reponses, film.id);
    E.etiquettes.set(`films:${film.id}`, { id: film.id, label: film.title, year: film.year });
    T3.ecrireAdresse("remplacer");
    T3.vues.majEtapes();
    T3.vues.majEntete();
    T3.annoncer(remplir(TX.resultats.retire, { titre: film.title }));
    T3.recalculer();
  };

  async function copierLien() {
    let ok = false;
    try { await navigator.clipboard.writeText(location.href); ok = true; } catch (e) { ok = false; }
    if (!ok) {
      const zone = document.createElement("textarea");
      zone.value = location.href; zone.readOnly = true; zone.style.cssText = "position:fixed;opacity:0";
      document.body.append(zone); zone.select();
      try { ok = document.execCommand("copy"); } catch (e) { ok = false; }
      zone.remove();
    }
    T3.annoncer(ok ? TX.resultats.copie : TX.resultats.copieRatee);
  }

  const ACTIONS = {
    commencer() {
      E.parcours = true;
      if (!E.reponses.Q15) {
        const q15 = T3.vues.question("Q15"), connus = new Set(q15.options.map((o) => o.id));
        const m = T3.memoire.lire("plateformes");
        if (Array.isArray(m) && m.length && m.every((id) => connus.has(id))) { E.reponses = { ...E.reponses, Q15: m }; T3.vues.majCompteur(); }
      }
      T3.naviguer("e1");
    },
    accueil(e) { e.preventDefault(); T3.naviguer("accueil"); },
    retour,
    suite: avancer,
    films() { memoriser(); T3.naviguer("resultats"); },
    affiner(e) { e.preventDefault(); T3.ouvrirAffiner(); },
    partager: copierLien,
    recommencer() { E.films = []; E.etiquettes.clear(); T3.poserReponses({}); T3.naviguer("accueil"); },
    assouplir(e, b) {
      E.reponses = T3.assouplir(E.reponses, b.dataset.filtre, T3.CLES_ASSOUPLIR);
      T3.ecrireAdresse("remplacer");
      T3.vues.majEtapes();
      T3.vues.majCompteur();
      T3.recalculer();
    },
    voir(e, b) {
      const films = $$(".trio .film", T3.scenes.resultats), i = films.indexOf(b.closest(".film"));
      if (T3.vues.estTelephone() && i !== E.vu) T3.vues.voir(i);
      else T3.ouvrirFiche(E.films[i], i + 1);
    },
    vu(e, b) { const i = $$(".trio .film", T3.scenes.resultats).indexOf(b.closest(".film")); if (E.films[i]) T3.ecarter(E.films[i]); },
    non(e, b) { ACTIONS.vu(e, b); },
    piste(e, b) { const f = E.films.find((x) => x.id === Number(b.dataset.id)); if (f) T3.ouvrirFiche(f, f.rank); },
  };
  // answer keys that « Retirer » clears for each hard filter of the engine (as on the current site)
  T3.CLES_ASSOUPLIR = { references_vus: ["Q6", "Q7"], classification: ["Q13"], a_eviter: ["Q12"], langue: ["Q11"], duree: ["Q3"], epoque: ["Q9_strict"], prix: ["Q10"], disponibilite: ["Q15_seulement"] };

  // The answers themselves are wired by champs.js, in each step.
  function surClic(e) {
    const app = $("#app");
    if (!app.contains(e.target)) return;
    const vers = e.target.closest("[data-vers]");
    if (vers) {
      e.preventDefault();
      if (vers.dataset.vers === E.vue) return;
      // from the summary under the films: change one step, then straight back to them
      E.retourDirect = E.retourDirect || E.vue === "resultats";
      T3.naviguer(vers.dataset.vers);
      return;
    }
    const b = e.target.closest("[data-action]");
    if (b && ACTIONS[b.dataset.action]) ACTIONS[b.dataset.action](e, b);
  }

  function surTouche(e) {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (T3.feuilleOuverte()) { if (e.key === "Escape") { e.preventDefault(); T3.fermerFeuilles(); } return; }
    if (E.vue === "resultats") { if (["Escape", "Enter", " "].includes(e.key) && T3.sauterRevelation()) e.preventDefault(); return; }
    const t = e.target;
    if (t && t.matches && t.matches("input, textarea")) return;
    if (E.vue === "accueil") {
      if (e.key === "Enter" && !(t && t.closest && t.closest("a, button"))) { e.preventDefault(); ACTIONS.commencer(); }
      return;
    }
    if (e.key === "Escape") { e.preventDefault(); retour(); return; }
    if (e.key === "Enter") {
      // a control reached with the keyboard keeps its Enter; otherwise Enter goes on
      if (t && t.matches && t.matches("button:focus-visible, a:focus-visible")) return;
      e.preventDefault(); avancer();
      return;
    }
    // e.code, not e.key: on a French keyboard the digit row gives "&", "é"… without Shift
    const m = /^(?:Digit|Numpad)([0-9])$/.exec(e.code || "");
    if (!m) return;
    // digits answer the first question of the step
    const premier = $(".champ", T3.scenes[E.vue]);
    const b = premier && $$("[data-choix]", premier)[(Number(m[1]) + 9) % 10];
    if (b) { e.preventDefault(); b.focus({ preventScroll: true }); b.click(); }
  }

  function surHistorique(e) {
    const lu = T3.lireAdresse(location.hash, E.config.questions);
    const notre = Boolean(e.state && typeof e.state.t3 === "number");
    E.pile = notre ? e.state.t3 : 0;
    if (notre) {
      // Back and forward between our own views: going back to a step is not taking back what
      // was answered after it. The answers stay; the address of the entry is brought up to date.
      T3.naviguer(lu.vue, { historique: "remplacer" });
      return;
    }
    // An address from elsewhere (typed, pasted): it brings its own answers.
    const memes = JSON.stringify(lu.reponses) === JSON.stringify(E.reponses);
    if (!memes) T3.poserReponses(lu.reponses);
    if (lu.vue === E.vue) { if (lu.vue === "resultats" && !memes) { T3.vues.majEntete(); T3.recalculer(); } return; }
    T3.naviguer(lu.vue, { historique: "aucun" });
  }

  // phone: a sideways swipe on the details moves to the next film
  function glisserFilms() {
    const s = T3.scenes.resultats;
    let x0 = null, y0 = 0;
    s.addEventListener("touchstart", (e) => { const z = e.target.closest(".infos"); x0 = z && e.touches.length === 1 ? e.touches[0].clientX : null; y0 = e.touches[0].clientY; }, { passive: true });
    s.addEventListener("touchend", (e) => {
      if (x0 === null || !T3.vues.estTelephone()) return;
      const t = e.changedTouches[0], dx = t.clientX - x0, dy = t.clientY - y0;
      x0 = null;
      if (Math.abs(dx) > 44 && Math.abs(dx) > Math.abs(dy) * 1.6) T3.vues.voir(E.vu + (dx < 0 ? 1 : -1));
    }, { passive: true });
  }

  async function demarrer() {
    const app = $("#app");
    try {
      const [config, meta] = await Promise.all([T3.lireJSON("config.json"), T3.lireJSON("meta.json")]);
      E.config = config; E.meta = meta; E.N = meta.N;
      T3.construire();
      E.pret = T3.demarrerMoteur().then(({ moteur, N }) => { E.moteur = moteur; E.N = N; });
      E.pret.catch(T3.erreur);
      const lu = T3.lireAdresse(location.hash, config.questions);
      T3.poserReponses(lu.reponses);
      try { history.replaceState({ t3: 0 }, "", location.href); } catch (e) { /* opened from a file */ }
      await T3.naviguer(lu.vue, { historique: "remplacer" });
      document.addEventListener("click", surClic);
      document.addEventListener("keydown", surTouche);
      window.addEventListener("popstate", surHistorique);
      T3.scenes.resultats.addEventListener("pointerdown", () => { T3.sauterRevelation(); });
      glisserFilms();
      document.body.dataset.pret = "true";
    } catch (err) {
      console.error(err);
      app.innerHTML = `<p class="sans-js">${T3.esc(TX.erreur)}</p>`;
    }
  }
  demarrer();
})();
