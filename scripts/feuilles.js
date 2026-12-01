// 3 films — the sheets: « Affiner » (the six steps on one page, with the live count) and the
// film sheet (why this film, where to watch it). A sheet rises from the bottom on a phone,
// slides from the side or opens in the centre on a wide screen.
(function () {
  "use strict";
  const T3 = window.T3;
  const { $, $$, html, noeud, icone, remplir } = T3;
  const TX = T3.textes;
  const E = T3.etat;

  let ouverte = null;

  function ouvrir({ type, titre, corps, pied = null, outil = null, titreVisible = true }) {
    fermer({ immediat: true });
    const declencheur = document.activeElement;
    const f = noeud(html`
      <div class="feuille feuille--${type}" role="dialog" aria-modal="true" aria-label="${titre}">
        <div class="feuille__poignee" aria-hidden="true"></div>
        <div class="feuille__tete"><h2 class="feuille__titre ${titreVisible ? "" : "sr"}">${titre}</h2><span class="feuille__outil"></span><button class="rond" data-fermer aria-label="${TX.fiche.fermer}">${icone("fermer")}</button></div>
        <div class="feuille__corps"></div>
      </div>`);
    $(".feuille__corps", f).append(corps);
    if (outil) $(".feuille__outil", f).append(outil);
    if (pied) { const p = noeud(`<div class="feuille__pied"></div>`); p.append(...pied); f.append(p); }
    $("#feuilles").append(f);
    const voile = $("#voile");
    voile.hidden = false;
    $("#app").inert = true;
    // the closed position must be known to the browser before the open one is asked for:
    // reading a layout value settles it at once, without waiting for a frame
    void f.offsetHeight;
    f.classList.add("ouverte"); voile.classList.add("visible");
    const moi = (ouverte = { element: f, declencheur, surFermer: null });
    f.addEventListener("click", (e) => { if (e.target.closest("[data-fermer]")) fermer(); });
    T3.tirer(f, $(".feuille__poignee", f), () => fermer());
    $("[data-fermer]", f).focus({ preventScroll: true });
    return moi;
  }

  function fermer({ immediat = false } = {}) {
    const moi = ouverte;
    if (!moi) return;
    ouverte = null;
    const f = moi.element, voile = $("#voile");
    f.classList.remove("ouverte");
    voile.classList.remove("visible");
    $("#app").inert = false;
    const finir = () => { f.remove(); if (!ouverte) voile.hidden = true; };
    if (immediat || T3.reduit()) finir(); else setTimeout(finir, 520);
    if (moi.surFermer) moi.surFermer();
    if (moi.declencheur && moi.declencheur.isConnected) moi.declencheur.focus({ preventScroll: true });
  }
  T3.fermerFeuilles = () => fermer();
  T3.feuilleOuverte = () => Boolean(ouverte);
  document.addEventListener("click", (e) => { if (e.target.id === "voile") fermer(); });

  // ---------- announcements ----------
  let minuterie = 0;
  T3.annoncer = (texte) => {
    const zone = $("#annonces");
    zone.replaceChildren();
    const n = noeud(html`<p class="annonce">${texte}</p>`);
    zone.append(n);
    void n.offsetHeight;
    n.classList.add("visible");
    clearTimeout(minuterie);
    minuterie = setTimeout(() => { n.classList.remove("visible"); setTimeout(() => n.remove(), 420); }, 3200);
  };

  // ---------- « Affiner »: the six steps on one page ----------
  // Same questions, same code as the steps (champs.js), packed as chips. Each change repaints
  // the cards behind the sheet.
  T3.ouvrirAffiner = () => {
    const A = TX.affiner;
    const corps = noeud(html`<div class="affiner">${T3.ETAPES.map((v, i) => html`
      <section class="affiner__etape">
        <h3 class="affiner__nom"><span class="etape__no" aria-hidden="true">${i + 1}</span>${TX.etapes[v].nom}</h3>
        ${T3.questionsDe(E.config, v).map((q) => T3.champs.bloc(q.id, { compact: true }))}
      </section>`)}</div>`);
    const decompte = noeud(html`<p class="direct direct--feuille"><span class="direct__nombre" data-compteur></span><span class="direct__texte">${TX.etapes.passent}</span></p>`);
    const fin = noeud(html`<button class="bouton bouton--moyen" data-fermer>${A.fin}</button>`);
    const effacer = noeud(html`<button class="lien" data-effacer>${A.effacer}</button>`);
    const F = ouvrir({ type: "cote", titre: A.titre, corps, pied: [decompte, fin], outil: effacer });
    T3.champs.brancher(corps);
    T3.compteur($("[data-compteur]", decompte));
    effacer.addEventListener("click", () => T3.changer({}));
    T3.vues.majEtapes();
    T3.vues.majCompteur();
    T3.champs.etiquettes();
    return F;
  };

  // ---------- the film sheet ----------
  T3.ouvrirFiche = (f, rang) => {
    const R = TX.resultats, FI = TX.fiche;
    const parType = new Map();
    for (const [p, t] of f.offers || []) { if (!parType.has(t)) parType.set(t, new Set()); parType.get(t).add(p); }
    const ordre = ["flatrate", "free", "ads", "rent", "buy"].filter((t) => parType.has(t));
    const criteres = (f.criteria || [])
      .filter(([, , poids]) => poids > 0)
      .map(([cle, note, poids, apport]) => ({ nom: (E.config.criteria.find((c) => c.criterion === cle) || { label_fr: cle }).label_fr, note, poids, apport }))
      .sort((a, b) => b.apport - a.apport);
    const poidsMax = Math.max(1, ...criteres.map((c) => c.poids));
    const tirages = E.config.params.robust_draws;
    const sure = f.badge === E.config.texts.badges.solid;
    const couleur = ["var(--rouge)", "var(--vert)", "var(--bleu)"][rang - 1] || "var(--surface-2)";
    const metas = [
      f.year ? html`<span>${f.year}</span>` : "",
      f.runtime ? html`<span>${T3.duree(f.runtime)}</span>` : "",
      f.language ? html`<span>${remplir(R.vo, { langue: T3.langue(f.language, E.config) })}</span>` : "",
      f.note ? html`<span>${icone("etoile")}${T3.decimal(f.note)}</span>` : "",
    ];
    const corps = noeud(html`
      <div class="fiche" data-id="${f.id}">
        <div class="fiche__affiche">${T3.secours(f)}<img alt="" decoding="async" referrerpolicy="no-referrer"></div>
        <div class="fiche__texte">
          <h2 class="film__titre">${f.title}</h2>
          ${f.vo && f.vo !== f.title ? html`<p class="film__vo" lang="${f.language || ""}">${f.vo}</p>` : ""}
          <p class="meta">${metas}</p>
          <div class="pourquoi">${(f.sentences || []).map((s) => html`<p>${s.text}</p>`)}</div>
          ${criteres.length ? html`
            <h3>${FI.pourquoi}</h3>
            <div class="criteres">${criteres.map((c) => html`<div class="critere"><span>${c.nom}</span><span class="critere__barre" data-l="${((c.poids / poidsMax) * 100).toFixed(1)}"><i data-v="${(c.note / 100).toFixed(3)}"></i></span><span class="critere__pts">${T3.decimal(c.apport)}<small> / ${T3.decimal(c.poids)}</small></span></div>`)}</div>
            <p class="fiche__total"><span>${FI.total}</span><b>${f.score_display}</b><span>${FI.sur}</span></p>` : ""}
          ${f.badge ? html`<p class="aide">${remplir(sure ? FI.sure : FI.pari, { h: f.robust_hits, d: tirages })}</p>` : ""}
          <h3>${FI.ou}</h3>
          ${ordre.length ? html`<dl class="ou">${ordre.map((t) => html`<div><dt>${FI.types[t]}</dt><dd>${[...parType.get(t)].sort((a, b) => a.localeCompare(b)).join(", ")}</dd></div>`)}</dl>` : html`<p class="aide">${R.sansOffre}.</p>`}
          <div class="actions">
            <a class="bouton bouton--moyen" href="${T3.urlOuRegarder(f.id)}"${T3.dehors}>${R.ou}${icone("sortie", "icone--s")}</a>
            <span class="actions__autres"><button class="lien" data-fiche="vu">${R.vu}</button><button class="lien" data-fiche="non">${R.non}</button></span>
          </div>
        </div>
      </div>`);
    // set through the CSSOM, never as style attributes: the current site forbids inline styles (CSP)
    $(".fiche__affiche", corps).style.setProperty("--c", couleur);
    for (const b of $$(".critere__barre", corps)) b.style.width = b.dataset.l + "%";
    const img = $("img", corps);
    const url = T3.urlAffiche(f.affiche, "w500");
    if (url) { img.addEventListener("error", () => img.remove(), { once: true }); img.src = url; } else img.remove();
    const F = ouvrir({ type: "centre", titre: f.title, corps, titreVisible: false });
    // once the sheet is up: the text comes in line by line, the bars fill one after the other,
    // the score counts up to its value
    T3.cascade([...$(".fiche__texte", corps).children], { depart: 160, pas: 40, max: 360, dy: 14 });
    $$(".critere__barre i", corps).forEach((i, k) => setTimeout(() => i.style.setProperty("--v", i.dataset.v), 320 + k * 70));
    const total = $(".fiche__total b", corps);
    if (total) { const cible = Number(f.score_display); if (Number.isFinite(cible)) setTimeout(() => T3.rouler((v) => { total.textContent = String(v); }, 0, cible, { duree: 900 }), 320); }
    corps.addEventListener("click", (e) => {
      const b = e.target.closest("[data-fiche]");
      if (!b) return;
      fermer();
      T3.ecarter(f);
    });
    return F;
  };
})();
