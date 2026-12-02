// 3 films — the views (home, the six steps, the films) and what moves between them.
// One current: forward wipes in from the right, back gives it away to the right. The three
// frames are the carrier: they open the journey, give each step its colour, then turn into
// the films.
(function () {
  "use strict";
  const T3 = window.T3;
  const { $, $$, html, noeud, icone, remplir } = T3;
  const TX = T3.textes;

  const E = (T3.etat = {
    reponses: {}, vue: null, N: null, config: null, meta: null, moteur: null, pret: null,
    films: [], resultat: null, leves: [], vu: 0, calcul: 0, pile: 0, retourDirect: false, dejaRevele: false,
    passent: null, etiquettes: new Map(),
  });
  const scenes = (T3.scenes = {});
  const TEINTE = { rouge: "#A30D2A", vert: "#035C44", bleu: "#1B2B9C" };
  const estEtape = (vue) => T3.ETAPES.includes(vue);
  const couleur = (vue) => TEINTE[T3.COULEUR_DE[vue]] || "#000000";

  const question = (id) => E.config.questions.find((q) => q.id === id);
  const libelle = (q, id) => (q.options.find((o) => o.id === id) || { label: id }).label;

  // ---------- pieces ----------
  const marque = () => html`<a class="marque marque--couleur" href="#" data-action="accueil" aria-label="${TX.accueil.retour}"><span class="marque__signe" aria-hidden="true"><i></i><i></i><i></i></span><span class="marque__nom">${TX.marque}</span></a>`;

  // The foot of the page: where the data comes from, then what TMDB asks of those who use it:
  // its logo, smaller than the brand, and its sentence, as on the current site. Only the
  // demonstration adds that it is a proposal.
  function sources(complet = true) {
    const lien = (nom, url) => html`<a href="${url}"${T3.dehors}>${nom}</a>`;
    const date = E.meta && E.meta.sources ? T3.dateLongue(E.meta.sources.availability[0]) : "";
    const phrase = T3.brut(T3.esc(TX.sources)
      .replace("{tmdb}", lien("TMDB", "https://www.themoviedb.org/"))
      .replace("{jw}", lien("JustWatch", "https://www.justwatch.com/fr"))
      .replace("{wd}", lien("Wikidata (CC0)", "https://www.wikidata.org/"))
      .replace("{date}", T3.esc(date)));
    if (!complet) return html`${T3.DEMONSTRATION ? TX.prototypeCourt + " " : ""}${phrase} ${TX.tmdbFr}`;
    const v = { v: E.config.version };
    // hosted on claude.ai: the page says itself why the films carry a title instead of their poster
    const dit = T3.DEMONSTRATION ? remplir(TX.prototype, v) + (T3.HEBERGE ? " " + TX.heberge : "") : remplir(TX.version, v);
    return html`<span>${phrase} ${dit}</span>
      <span class="tmdb"><a class="tmdb__logo" href="https://www.themoviedb.org/"${T3.dehors} aria-label="TMDB"><img src="${T3.LOGO_TMDB}" alt="" width="77" height="10"></a><span><span lang="en">${TX.tmdb}</span><br>${TX.tmdbFr}</span></span>`;
  }

  // The poster a film gets when its image is missing or cannot be loaded: its title, set as one.
  // A long title, or one long word in it, is set smaller so that it holds in the frame.
  const estLong = (titre) => titre.length > 20 || titre.split(/[\s'’-]+/).some((mot) => mot.length > 9);
  const secours = (T3.secours = (f) => html`<span class="affiche__secours ${estLong(String(f.title)) ? "long" : ""}"><small>${f.year || ""}</small><b>${f.title}</b></span>`);

  // ---------- home ----------
  function sceneAccueil() {
    return noeud(html`
      <section class="scene accueil" data-vue="accueil" aria-labelledby="accueil-titre">
        <div class="scene__defile"><div class="scene__in">
          <header class="accueil__haut" data-entree>${marque()}</header>
          <div class="accueil__coeur">
            <div class="vitrine" aria-hidden="true">
              ${[1, 2, 3].map((n) => html`<div class="cadre"><i class="cadre__filet"></i><span class="cadre__chiffre">${n}</span><i class="cadre__lueur"></i></div>`)}
            </div>
            <h1 class="accueil__titre" id="accueil-titre" tabindex="-1">${TX.accueil.titre}</h1>
            <p class="accueil__texte" data-entree></p>
            <button class="bouton bouton--suite" data-action="commencer" data-entree><span>${TX.accueil.action}</span>${icone("fleche")}</button>
          </div>
          <footer class="accueil__pied" data-entree>${sources(false)}</footer>
        </div></div>
      </section>`);
  }
  function majN() {
    const p = $(".accueil__texte", scenes.accueil);
    if (!p) return;
    const [a, b] = TX.accueil.texte.split("{N}");
    p.innerHTML = String(html`${a}<b>${T3.entier(E.N)}</b>${b}`);
  }
  T3.majN = majN;

  // ---------- the six steps ----------
  // The strip: six frames of film, one per step, each with its drawing. It is drawn twice, dark
  // and lit; the lit copy shows through a window cut over the frame of the current step, so
  // that the light can slide from one frame to the next.
  const cadre = (v) => html`${T3.picto(T3.PICTO_DE[v])}<span class="rail__nom">${TX.etapes[v].nom}</span><i class="rail__coche">${icone("coche")}</i>`;
  const rail = (vue) => html`
    <nav class="rail" aria-label="${TX.etapes.rail}"><div class="rail__zone">
      <ol class="rail__bande">${T3.ETAPES.map((v, i) => html`
        <li><button class="rail__pas" data-vers="${v}"${v === vue ? T3.brut(' aria-current="step"') : ""} aria-label="${remplir(TX.etapes.etape, { n: i + 1, nom: TX.etapes[v].nom })}">${cadre(v)}</button></li>`)}
      </ol>
      <div class="rail__lumiere" aria-hidden="true">${T3.ETAPES.map((v) => html`<span class="rail__pas">${cadre(v)}</span>`)}</div>
    </div></nav>`;

  // The poster of a step, on a wide screen: its drawing, its name and, under it, what has been
  // answered, set like the credits at the foot of a film poster. Two other posters wait behind.
  const affiche = (vue) => html`
    <div class="etape__image" aria-hidden="true" data-entree><div class="pile"><div class="pile__incline">
      <i class="pile__carte pile__carte--3"></i><i class="pile__carte pile__carte--2"></i>
      <div class="pile__carte pile__face"><i class="pile__filet"></i>${T3.picto(T3.PICTO_DE[vue], "pile__picto")}<b class="pile__nom">${TX.etapes[vue].nom}</b><span class="pile__dits"></span></div>
    </div></div></div>`;

  function sceneEtape(vue) {
    const R = TX.etapes, t = R[vue], n = T3.ETAPES.indexOf(vue) + 1;
    const s = noeud(html`
      <section class="scene etape" data-vue="${vue}" data-couleur="${T3.COULEUR_DE[vue]}" aria-labelledby="${vue}-titre">
        <div class="scene__defile"><div class="scene__in">
          <div class="barre">
            <div class="barre__gauche"><button class="rond" data-action="retour" aria-label="${R.retour}">${icone("retour")}</button>${marque()}</div>
            ${rail(vue)}
            <button class="affiche-lien" data-action="films" aria-label="${R.voirFilms}"><span class="trio-mini" aria-hidden="true"><i></i><i></i><i></i></span><span class="affiche-lien__nom">${R.affiche}</span></button>
          </div>
          <div class="etape__corps">
            <header class="etape__tete">
              <p class="etape__nom" data-entree><span class="etape__no" aria-hidden="true">${n}</span><span>${t.nom}</span></p>
              <h1 class="etape__titre" id="${vue}-titre" tabindex="-1">${t.titre}</h1>
              ${t.aide ? html`<p class="etape__aide" data-entree>${t.aide}</p>` : ""}
              ${affiche(vue)}
            </header>
            <div class="etape__champs">${T3.questionsDe(E.config, vue).map((q) => T3.champs.bloc(q.id))}</div>
          </div>
          <div class="etape__pied">
            <p class="direct"><span class="direct__nombre" data-compteur></span><span class="direct__texte">${R.passent}</span><span class="sr" data-compteur-texte aria-live="polite"></span></p>
            <button class="bouton bouton--suite" data-action="suite"><span>${R.suite}</span>${icone("fleche")}</button>
          </div>
        </div></div>
      </section>`);
    T3.champs.brancher(s);
    // the window of light stands over the frame of this step
    $(".rail__lumiere", s).style.setProperty("--k", String(n - 1));
    // under the pointer a drawing plays its part: a frame of the strip, or the poster, which also leans
    const sombres = $$(".rail__bande .picto", s), clairs = $$(".rail__lumiere .picto", s);
    $$(".rail__bande .rail__pas", s).forEach((b, i) => b.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") { T3.geste(sombres[i]); T3.geste(clairs[i]); } }));
    const pile = $(".pile", s);
    T3.incliner(pile, { cible: $(".pile__incline", pile), ampleur: .7 });
    pile.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") T3.geste($(".pile__picto", pile)); });
    return s;
  }

  // What a step holds, in words: the options chosen, the films and the people kept.
  function dits(vue) {
    const out = [];
    for (const q of T3.questionsDe(E.config, vue)) {
      const v = E.reponses[q.id];
      if (v === undefined) continue;
      if (q.id === "Q16") { if (v === "non") out.push(TX.etapes.sansLocation); continue; }
      if (q.type === "single") out.push(libelle(q, v));
      else if (q.type === "multi") out.push(...v.map((id) => libelle(q, id)));
      else out.push(...v.map((id) => (E.etiquettes.get(`${q.type}:${id}`) || {}).label).filter(Boolean));
    }
    return out;
  }
  const LIGNES = 4; // lines of credits a poster holds

  // What is chosen, which steps hold an answer, and what the main button says.
  function majEtapes() {
    T3.champs.rendre();
    const R = TX.etapes;
    const pleines = T3.ETAPES.map((v) => T3.reponsesDe(E.reponses, E.config, v) > 0);
    T3.ETAPES.forEach((vue, k) => {
      const s = scenes[vue];
      // both copies of the strip, the dark one and the lit one
      $$(".rail__pas", s).forEach((b, i) => b.classList.toggle("remplie", pleines[i % 6]));
      $$(".rail__bande .rail__pas", s).forEach((b, i) => b.setAttribute("aria-label", remplir(pleines[i] ? R.etapeReglee : R.etape, { n: i + 1, nom: R[T3.ETAPES[i]].nom })));
      const lignes = dits(vue);
      const montre = lignes.length > LIGNES ? [...lignes.slice(0, LIGNES - 1), remplir(R.encore, { n: lignes.length - LIGNES + 1 })] : lignes;
      const credits = $(".pile__dits", s), cle = montre.join("\n");
      if (credits.dataset.cle !== cle) { credits.dataset.cle = cle; credits.replaceChildren(...montre.map((t) => noeud(html`<span>${t}</span>`))); }
      const texte = E.retourDirect || vue === "e6" ? R.films : pleines[k] ? R.suite : R.passer;
      const span = $("[data-action=suite] span", s);
      if (span.textContent !== texte) span.textContent = texte;
    });
    // « Tout effacer », in the open sheet, has a meaning only when something is set
    const effacer = $("[data-effacer]");
    if (effacer) effacer.hidden = !Object.keys(E.reponses).length;
  }

  // ---------- live: what the answers leave in the catalogue, and whether the three films moved ----------
  const compteurs = new Map();
  T3.compteur = (el) => {
    const poser = T3.odometre(el, E.N);
    compteurs.set(el, poser);
    poser(E.passent === null ? E.N : E.passent);
    return poser;
  };
  let tourCompte = 0;
  async function majCompteur({ ecart = false } = {}) {
    const moi = ++tourCompte;
    let counts;
    try { await E.pret; ({ counts } = await E.moteur.appeler("count", { answers: E.reponses })); } catch (e) { return; }
    if (moi !== tourCompte) return;
    const n = counts[counts.length - 1][1], avant = E.passent;
    E.passent = n;
    for (const [el, poser] of compteurs) { if (el.isConnected) poser(n); else compteurs.delete(el); }
    const mots = n < 2 ? TX.etapes.passe : TX.etapes.passent; // in French, zero is singular
    for (const t of $$(".direct__texte")) t.textContent = mots;
    for (const t of $$("[data-compteur-texte]")) t.textContent = `${T3.entier(n)} ${mots}`;
    if (ecart && avant !== null && avant !== n && estEtape(E.vue)) montrerEcart(scenes[E.vue], n - avant);
  }
  // "−3 856": what the last answer took away, shown for a moment above the count
  function montrerEcart(scene, d) {
    const hote = $(".direct", scene);
    $$(".direct__ecart", hote).forEach((x) => x.remove());
    const n = noeud(html`<span class="direct__ecart" aria-hidden="true">${d > 0 ? "+" : "−"}${T3.entier(Math.abs(d))}</span>`);
    hote.append(n);
    T3.jouer(n, [{ opacity: 0, transform: "translateY(8px)" }, { opacity: 1, transform: "none", offset: .12 }, { opacity: 1, transform: "none", offset: .78 }, { opacity: 0, transform: "translateY(-8px)" }], { duration: 2000, easing: "ease", fill: "both" }).then(() => n.remove());
  }

  // After each answer the engine is asked, quietly, which three films lead. When they change,
  // the three small frames of « À l'affiche » turn over: there is something new behind them.
  let minuterieApercu = 0, tourApercu = 0, trioApercu = null;
  function apercu() {
    clearTimeout(minuterieApercu);
    minuterieApercu = setTimeout(async () => {
      const moi = ++tourApercu;
      let r;
      try { await E.pret; r = await E.moteur.appeler("run", { answers: E.reponses, robust: false }); } catch (e) { return; }
      if (moi !== tourApercu) return;
      const trio = r.result.films.slice(0, 3).map((f) => f.id).join(",");
      const bouge = trioApercu !== null && trio !== trioApercu;
      trioApercu = trio;
      if (bouge && estEtape(E.vue)) battre(scenes[E.vue]);
    }, 260);
  }
  function battre(scene) {
    $$(".trio-mini i", scene).forEach((c, i) => T3.jouer(c, [{ transform: "none" }, { transform: "translateY(-6px) scaleX(.08)", offset: .45 }, { transform: "none" }], { duration: 620, delay: i * 90, easing: "ease-in-out" }));
    T3.jouer($(".affiche-lien", scene), [{ backgroundColor: "#5A5A60" }, { backgroundColor: "#000" }], { duration: 900, easing: "ease" });
  }

  // Every change of an answer goes through here, wherever it was made (a step, « Affiner »).
  let minuterieRecalcul = 0;
  T3.changer = (reponses) => {
    const { reponses: a, poses } = T3.prereglages(E.reponses, reponses, E.config.questions);
    // a tick box without its question means nothing: drop it
    if (!a.Q9) delete a.Q9_strict;
    if (!T3.plateformesChoisies(a, E.config).size) delete a.Q15_seulement;
    E.reponses = a;
    ecrireAdresse("remplacer");
    majEtapes();
    majCompteur({ ecart: true });
    if (poses.includes("Q13") && estEtape(E.vue)) T3.annoncer(TX.etapes.famille);
    if (E.vue === "resultats") {
      majEntete();
      clearTimeout(minuterieRecalcul);
      minuterieRecalcul = setTimeout(T3.recalculer, 420);
    } else apercu();
  };
  // Answers that arrive from outside (an address, « Recommencer »): no trace of a change to show.
  T3.poserReponses = (reponses) => {
    E.reponses = reponses;
    trioApercu = null;
    majEtapes();
    majCompteur();
    T3.champs.etiquettes();
  };

  // ---------- the films ----------
  function sceneResultats() {
    const [a, , c] = TX.resultats.titre;
    const s = noeud(html`
      <section class="scene resultats" data-vue="resultats" aria-labelledby="res-titre">
        <div class="ambiance" aria-hidden="true"><img alt=""><img alt=""></div>
        <div class="scene__defile"><div class="scene__in">
          <header class="entete a-reveler">
            ${marque()}
            <div class="outils">
              <button class="outil" data-action="affiner">${icone("reglages")}<span>${TX.resultats.affiner}</span><b class="outil__nb"></b></button>
              ${T3.HEBERGE ? "" : html`<button class="outil outil--icone" data-action="partager" title="${TX.resultats.partager}">${icone("lien")}<span>${TX.resultats.partager}</span></button>`}
              <button class="outil outil--icone" data-action="recommencer" title="${TX.resultats.recommencer}">${icone("rejouer")}<span>${TX.resultats.recommencer}</span></button>
            </div>
          </header>
          <h1 class="resultats__titre" id="res-titre" tabindex="-1"><span class="a-reveler" data-part="avant">${a}</span><span class="trois a-reveler"></span><span class="a-reveler" data-part="apres">${c}</span></h1>
          <p class="resume a-reveler"></p>
          <div class="salle-vide a-reveler" hidden></div>
          <div class="trio" role="group" aria-label="${TX.resultats.groupe}"></div>
          <section class="suite a-reveler" hidden><h2 class="suite__titre"></h2><div class="suite__liste"></div></section>
          <footer class="sources a-reveler">${sources()}</footer>
        </div></div>
        <div class="compte" hidden aria-hidden="true">
          <svg class="compte__anneau" viewBox="0 0 200 200">
            <circle class="piste-anneau" cx="100" cy="100" r="98.5"/>
            <circle class="graduations" cx="100" cy="100" r="92" pathLength="120" stroke-dasharray="0.3 1.7"/>
            <path class="croix" d="M100 12V188M12 100H188"/>
            <circle class="balai" cx="100" cy="100" r="98.5" pathLength="100" stroke-dasharray="100" stroke-dashoffset="100"/>
          </svg>
          <div class="compte__centre"><div class="compte__nombre"></div><p class="compte__legende"></p></div>
        </div>
      </section>`);
    const logo = $(".tmdb__logo img", s);
    logo.addEventListener("error", () => logo.closest(".tmdb__logo").remove(), { once: true });
    return s;
  }

  function image(img, url) {
    if (!url) { img.remove(); return; }
    img.addEventListener("load", () => img.classList.add("chargee"), { once: true });
    img.addEventListener("error", () => img.remove(), { once: true });
    img.src = url;
    if (img.complete && img.naturalWidth) img.classList.add("chargee");
  }

  function infosHTML(f, rang) {
    const R = TX.resultats;
    const o = T3.offres(f, E.config, T3.plateformesChoisies(E.reponses, E.config));
    const types = R.types;
    const metas = [
      f.year ? html`<span>${f.year}</span>` : "",
      f.runtime ? html`<span>${T3.duree(f.runtime)}</span>` : "",
      f.language ? html`<span>${remplir(R.vo, { langue: T3.langue(f.language, E.config) })}</span>` : "",
      f.note ? html`<span title="${R.note}">${icone("etoile")}<span class="sr">${R.noteLue} </span>${T3.decimal(f.note)}</span>` : "",
    ];
    const mentions = (f.flags || []).filter((x) => x.mention).map((x) => x.mention);
    const lignes = [
      ...o.flux.map((x) => html`<li class="offre ${x.toi ? "offre--toi" : ""}">${x.toi ? icone("coche") : ""}<b>${x.plateforme}</b> ${types[x.type]}</li>`),
      o.payantes.length === 1 ? html`<li class="offre">${remplir(R.locationUne, { p: o.payantes[0] })}</li>` : "",
      o.payantes.length > 1 ? html`<li class="offre">${remplir(R.location, { n: o.payantes.length })}</li>` : "",
    ].filter(Boolean);
    return html`
      <div class="infos__tete">
        <span class="rang" aria-hidden="true">${rang}</span>
        <div><h2 class="film__titre">${f.title}</h2>${f.vo && f.vo !== f.title ? html`<p class="film__vo" lang="${f.language || ""}">${f.vo}</p>` : ""}</div>
      </div>
      <p class="meta">${metas}</p>
      ${f.badge ? html`<p class="gage ${f.badge === E.config.texts.badges.solid ? "" : "gage--pari"}">${f.badge === E.config.texts.badges.solid ? R.sure : R.pari}${mentions.length ? ", " + mentions.join(", ").toLowerCase() : ""}</p>` : ""}
      <div class="pourquoi">${(f.sentences || []).map((s) => html`<p>${s.text}</p>`)}</div>
      <ul class="offres">${lignes.length ? lignes : html`<li class="offre">${R.sansOffre}</li>`}</ul>
      <div class="actions">
        <a class="bouton bouton--moyen" href="${T3.urlOuRegarder(f.id)}"${T3.dehors} aria-label="${remplir(R.ouOnglet, { titre: f.title })}">${R.ou}${icone("sortie", "icone--s")}</a>
        <span class="actions__autres"><button class="lien" data-action="vu">${R.vu}</button><button class="lien" data-action="non">${R.non}</button></span>
      </div>`;
  }

  function noeudFilm(f, rang) {
    const n = noeud(html`
      <article class="film" data-id="${f.id}" aria-label="${f.title}">
        <button class="affiche" data-action="voir" aria-label="${f.title}. ${TX.resultats.detail}">
          <span class="affiche__incline"><span class="affiche__in">
            <span class="affiche__dos"><i></i><b>${rang}</b></span>
            <span class="affiche__face">${secours(f)}<img alt="" decoding="async" referrerpolicy="no-referrer"><span class="affiche__reflet"></span><span class="affiche__eclat"></span></span>
          </span></span>
        </button>
        <div class="infos">${infosHTML(f, rang)}</div>
      </article>`);
    image($("img", n), T3.urlAffiche(f.affiche, "w500"));
    T3.incliner($(".affiche", n));
    $(".affiche", n).addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") ambiance(f); });
    return n;
  }

  // The room takes the colour of the film in view: a blurred copy of its poster, far behind.
  // Without an image, the room takes the colour of the film's frame instead.
  let ambianceUrl = null;
  const TEINTES = ["rgba(163, 13, 42, .7)", "rgba(3, 92, 68, .7)", "rgba(27, 43, 156, .74)"];
  function ambiance(f) {
    const url = f ? T3.urlAffiche(f.affiche, "w92") : null;
    const rang = f ? E.films.indexOf(f) : -1;
    $(".ambiance", scenes.resultats).style.setProperty("--teinte", !url && rang >= 0 && rang < 3 ? TEINTES[rang] : "rgba(0, 0, 0, 0)");
    if (url === ambianceUrl) return;
    ambianceUrl = url;
    const [a, b] = $$(".ambiance img", scenes.resultats);
    const libre = a.classList.contains("visible") ? b : a, autre = libre === a ? b : a;
    if (!url) { a.classList.remove("visible"); b.classList.remove("visible"); return; }
    libre.onload = () => { if (ambianceUrl !== url) return; libre.classList.add("visible"); autre.classList.remove("visible"); };
    libre.src = url;
  }

  function resumeHTML() {
    const A = E.reponses, R = TX.resume;
    const q4 = question("Q4"), q15 = question("Q15");
    const envies = (A.Q4 || []).map((id) => T3.minuscule(libelle(q4, id)));
    const ids = A.Q15 || [];
    const ou = !ids.length ? R.ouVide : ids[0] === "aucun" ? R.ouAucun : remplir(R.ou, { p: T3.enumerer(ids.map((id) => libelle(q15, id))) });
    const nb = T3.reglagesEnPlus(A).length;
    const famille = A.Q2 === "famille" && A.Q13 === "tp";
    return html`<a href="#" data-vers="e1">${A.Q2 ? R.qui[A.Q2] : R.quiVide}</a>, <a href="#" data-vers="e2">${envies.length ? remplir(R.envie, { e: T3.enumerer(envies) }) : R.envieVide}</a>, <a href="#" data-vers="e6">${ou}</a>.${nb ? html` <a href="#" data-action="affiner">${remplir(nb > 1 ? R.reglagesN : R.reglages, { n: nb })}</a>.` : ""}${famille ? html`<span class="mise-en-garde">${TX.resultats.famille} <a href="#" data-vers="e5">${TX.resultats.changer}</a></span>` : ""}${E.leves.length ? html`<span class="mise-en-garde">${remplir(TX.resultats.realisateur, { noms: T3.enumerer(E.leves) })}</span>` : ""}`;
  }

  function majEntete() {
    const s = scenes.resultats;
    $(".resume", s).innerHTML = String(resumeHTML());
    const nb = Object.keys(E.reponses).length;
    $(".outil__nb", s).textContent = nb ? String(nb) : "";
    const top = E.films.slice(0, 3).length;
    const titre = $(".resultats__titre", s);
    const R = TX.resultats;
    const [avant, trois, apres] = [$("[data-part=avant]", titre), $(".trois", titre), $("[data-part=apres]", titre)];
    if (top >= 2) { avant.textContent = R.titre[0]; trois.textContent = String(top); apres.textContent = R.titre[2]; }
    else { avant.textContent = top === 1 ? R.titreUn : R.vide; trois.textContent = ""; apres.textContent = ""; }
  }

  function majSalleVide() {
    const s = scenes.resultats, R = TX.resultats, bloc = $(".salle-vide", s);
    const sg = E.resultat && E.resultat.suggestion;
    const top = E.films.slice(0, 3).length;
    if (top >= 3 || !sg) { bloc.hidden = true; bloc.replaceChildren(); return; }
    const n = sg.films_without_it;
    bloc.hidden = false;
    bloc.innerHTML = String(html`
      ${top ? html`<h2>${R.peu}</h2>` : ""}
      <p>${n === 1 ? remplir(R.suggestionUn, { filtre: sg.label }) : remplir(R.suggestion, { filtre: sg.label, n: T3.entier(n) })}</p>
      <button class="bouton bouton--moyen" data-action="assouplir" data-filtre="${sg.filter}">${remplir(R.assouplir, { filtre: sg.label })}</button>`);
  }

  function majSuite() {
    const s = scenes.resultats, bloc = $(".suite", s), reste = E.films.slice(3);
    bloc.hidden = !reste.length;
    $(".suite__titre", bloc).textContent = reste.length === 7 ? TX.resultats.suite : TX.resultats.suiteN;
    const liste = $(".suite__liste", bloc);
    liste.replaceChildren(...reste.map((f) => {
      const n = noeud(html`
        <button class="piste" data-action="piste" data-id="${f.id}" aria-label="${f.rank}. ${f.title}${f.year ? ", " + f.year : ""}">
          <span class="piste__affiche">${secours(f)}<img alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer"></span>
          <span class="piste__nom"><b>${f.rank}</b><span>${f.title}<span class="piste__an">${f.year || ""}</span></span></span>
        </button>`);
      image($("img", n), T3.urlAffiche(f.affiche, "w185"));
      return n;
    }));
    // the row comes in poster by poster, when it is scrolled to
    T3.apparaitre($$(".piste", liste), $(".scene__defile", s));
  }

  // Phone: one film's details at a time, under the three posters.
  function voir(i, { anime = true } = {}) {
    const trio = $(".trio", scenes.resultats), films = $$(".film", trio);
    if (!films.length) return;
    const avant = E.vu;
    E.vu = Math.max(0, Math.min(films.length - 1, i));
    films.forEach((n, k) => n.classList.toggle("vu", k === E.vu));
    const curseur = $(".curseur", trio);
    if (curseur) curseur.style.setProperty("--n", E.vu);
    ambiance(E.films[E.vu]);
    if (anime && avant !== E.vu) {
      const sens = E.vu > avant ? 1 : -1;
      [...$(".infos", films[E.vu]).children].forEach((el, k) => T3.jouer(el, [{ opacity: 0, transform: `translateX(${22 * sens}px)` }, { opacity: 1, transform: "none" }], { duration: 380, delay: k * 32 }));
    }
  }
  const estTelephone = () => window.matchMedia("(max-width: 767px)").matches;

  // Puts the three films in place. Films that stay glide to their new slot, the others leave
  // where they stand and newcomers are dealt face down, then turned over.
  async function poserTrio({ attendre = Promise.resolve(), saute = () => false } = {}) {
    const s = scenes.resultats, trio = $(".trio", s);
    const top = E.films.slice(0, 3);
    const anciens = new Map($$(".film", trio).map((n) => [Number(n.dataset.id), n]));
    const restent = top.filter((f) => anciens.has(f.id)).map((f) => anciens.get(f.id));
    const partent = [...anciens].filter(([id]) => !top.some((f) => f.id === id)).map(([, n]) => n);

    // leaving: a ghost fades where the poster stood, so the slot is free at once
    for (const n of partent) {
      const a = $(".affiche", n), r = a.getBoundingClientRect();
      if (r.width && !saute()) {
        const fantome = a.cloneNode(true);
        Object.assign(fantome.style, { position: "fixed", left: r.left + "px", top: r.top + "px", width: r.width + "px", height: r.height + "px", zIndex: 20, pointerEvents: "none", margin: 0 });
        // outside its slot the copy keeps its colour and stays poster side up
        for (const k of ["--c", "--l"]) fantome.style.setProperty(k, getComputedStyle(a).getPropertyValue(k));
        if (n.classList.contains("retourne")) Object.assign($(".affiche__in", fantome).style, { transition: "none", transform: "rotateY(180deg)" });
        document.body.append(fantome);
        T3.jouer(fantome, [{ opacity: 1, transform: "none" }, { opacity: 0, transform: "translateY(30px) rotate(-3deg) scale(.94)" }], { duration: 340, easing: "cubic-bezier(.4, 0, 1, 1)", fill: "both" }).then(() => fantome.remove());
      }
    }
    const affichesQuiRestent = restent.map((n) => $(".affiche", n));
    const nouveaux = [];
    const construire = () => {
      const noeuds = top.map((f, i) => {
        let n = anciens.get(f.id);
        if (n) {
          $(".infos", n).innerHTML = String(infosHTML(f, i + 1));
          $(".affiche__dos b", n).textContent = String(i + 1);
        } else {
          n = noeudFilm(f, i + 1);
          nouveaux.push(n);
        }
        return n;
      });
      const curseur = $(".curseur", trio) || noeud(`<i class="curseur" aria-hidden="true"></i>`);
      trio.replaceChildren(...noeuds, ...(noeuds.length ? [curseur] : []));
    };
    if (saute()) construire(); else T3.glisser(affichesQuiRestent, construire, { duration: 620 });
    for (const n of restent) if (!saute()) T3.jouer($(".infos", n), [{ opacity: 0 }, { opacity: 1 }], { duration: 360 });
    voir(Math.min(E.vu, Math.max(0, top.length - 1)), { anime: false });

    // newcomers: wait, deal, turn, then the light runs across the poster
    for (const n of nouveaux) { $(".affiche", n).style.opacity = "0"; $(".infos", n).style.opacity = "0"; }
    await attendre;
    const DECALAGES = [0, 90, 170], PENCHE = [-5, 0, 5];
    await Promise.all(nouveaux.map(async (n) => {
      const k = Math.max(0, top.findIndex((f) => f.id === Number(n.dataset.id)));
      const a = $(".affiche", n), infos = $(".infos", n), img = $("img", n);
      a.style.opacity = "";
      if (!saute()) T3.jouer(a, [{ opacity: 0, transform: `translateY(64px) rotate(${PENCHE[k]}deg) scale(.93)` }, { opacity: 1, transform: "none" }], { duration: 720, delay: DECALAGES[k] });
      // the card turns once its poster has arrived (or after a short wait: the back side is a fine place to wait)
      const charge = !img || img.complete ? Promise.resolve() : new Promise((r) => { img.addEventListener("load", r, { once: true }); img.addEventListener("error", r, { once: true }); });
      if (!saute()) await Promise.race([Promise.all([charge, T3.attendre(470 + k * 150)]), T3.attendre(1500 + k * 150)]);
      n.classList.add("retourne");
      if (!saute()) await T3.attendre(470);
      if (!saute()) T3.jouer($(".affiche__eclat", n), [{ opacity: 1, transform: "translateX(-130%) skewX(-18deg)" }, { opacity: 1, transform: "translateX(130%) skewX(-18deg)" }], { duration: 900, delay: 240, easing: "cubic-bezier(.4, 0, .2, 1)" });
      infos.style.opacity = "";
      if (!saute()) await T3.cascade([...infos.children], { pas: 48, duree: 480, dy: 12 });
    }));
    trio.classList.add("pret");
  }

  // ---------- the reveal ----------
  function ecrireCompte(noeudNombre, n) {
    const txt = T3.entier(n);
    let out = "";
    for (const c of txt) out += /\d/.test(c) ? `<span class="ch">${c}</span>` : `<span class="esp"></span>`;
    noeudNombre.innerHTML = out;
  }

  let revelation = null;
  async function reveler({ complet }) {
    if (revelation) revelation.sauter();
    const s = scenes.resultats, trio = $(".trio", s), compte = $(".compte", s);
    const nombre = $(".compte__nombre", compte), legende = $(".compte__legende", compte), balai = $(".balai", compte), graduations = $(".graduations", compte);
    const R = { saute: false, liberer: [] };
    const moi = (revelation = {
      sauter() { if (R.saute) return; R.saute = true; R.liberer.splice(0).forEach((f) => f()); if (T3.rouler.arreter) T3.rouler.arreter(); T3.couper(); },
    });
    const actif = () => revelation === moi;
    const pause = (ms) => (R.saute || T3.reduit() ? Promise.resolve() : new Promise((res) => { const t = setTimeout(res, ms); R.liberer.push(() => { clearTimeout(t); res(); }); }));
    const joue = (el, k, o) => (R.saute ? Promise.resolve() : T3.jouer(el, k, o));
    const montrer = (...sels) => sels.forEach((sel) => $$(sel, s).forEach((n) => n.classList.add("revele")));

    const jeton = ++E.calcul;
    s.classList.add("en-revelation");
    $$(".revele", s).forEach((n) => n.classList.remove("revele"));
    trio.classList.remove("pret");
    trio.replaceChildren();
    $(".suite", s).hidden = true;
    $(".salle-vide", s).hidden = true;
    $(".scene__defile", s).scrollTop = 0;
    ambiance(null);
    $("[data-part=avant]", s).textContent = TX.resultats.titre[0];
    $("[data-part=apres]", s).textContent = TX.resultats.titre[2];
    $(".trois", s).textContent = "3";

    const calcul = E.pret.then(() => T3.calculer(E.moteur, E.reponses));
    calcul.catch(() => {});
    const decor = [];
    if (complet) {
      compte.hidden = false;
      nombre.style.visibility = "";
      compte.style.opacity = "";
      ecrireCompte(nombre, E.N);
      legende.textContent = TX.compte.catalogue;
      balai.style.strokeDashoffset = "100";
      if (!T3.reduit()) {
        // a film leader: the sweep goes round, the marks turn against it
        decor.push(balai.animate([{ strokeDashoffset: 100 }, { strokeDashoffset: 0 }], { duration: 1700, delay: 520, easing: "cubic-bezier(.5, 0, .2, 1)", fill: "forwards" }));
        decor.push(graduations.animate([{ transform: "rotate(0deg)" }, { transform: "rotate(-120deg)" }], { duration: 2900, easing: "cubic-bezier(.3, 0, .2, 1)", fill: "forwards" }));
        decor.push(compte.animate([{ opacity: 0, transform: "scale(1.06)" }, { opacity: 1, transform: "none" }], { duration: 520, delay: 300, easing: T3.COURBES.sortie, fill: "backwards" }));
      }
      await pause(T3.DUREES.scene + 120); // the wipe lands first
    } else {
      compte.hidden = true;
      montrer(".entete", "[data-part]", ".trois", ".resume");
    }

    let r;
    try { r = await calcul; } catch (err) { if (actif()) T3.erreur(err); return; }
    if (!actif() || jeton !== E.calcul) return;
    E.resultat = r.resultat; E.films = r.films; E.leves = r.realisateursLeves; E.vu = 0;
    const top = E.films.slice(0, 3).length;
    majEntete();
    majSalleVide();
    majSuite();
    $(".suite", s).hidden = true;

    let donne = Promise.resolve();
    if (complet) {
      // every film in the catalogue, then yours; while it falls the number has no name
      legende.textContent = "";
      await T3.rouler((n) => ecrireCompte(nombre, n), E.N, top, { duree: R.saute ? 0 : 1500, courbe: "expo" });
      if (!actif()) return;
      legende.textContent = top ? TX.compte.fin : "";
      joue(nombre, [{ transform: "scale(1.12)" }, { transform: "none" }], { duration: 460 });
      await pause(480); // the silence before the payoff
      if (!actif()) return;
      const source = $(".ch", nombre), cible = $(".trois", s);
      if (top >= 2 && source && !R.saute && !T3.reduit()) {
        // the digit leaves the counter and lands in the title: one object, two places
        const a = source.getBoundingClientRect(), b = cible.getBoundingClientRect();
        const styleCible = getComputedStyle(cible);
        const vol = noeud(`<span class="vol">${top}</span>`);
        Object.assign(vol.style, { left: b.left + "px", top: b.top + "px", fontSize: styleCible.fontSize, lineHeight: styleCible.lineHeight, transformOrigin: "50% 50%" });
        document.body.append(vol);
        const v = vol.getBoundingClientRect();
        const k = parseFloat(getComputedStyle(source).fontSize) / parseFloat(styleCible.fontSize);
        const dx = a.left + a.width / 2 - (v.left + v.width / 2), dy = a.top + a.height / 2 - (v.top + v.height / 2);
        nombre.style.visibility = "hidden";
        joue(compte, [{ opacity: 1 }, { opacity: 0 }], { duration: 300, easing: "ease", fill: "both" }).then(() => { compte.hidden = true; });
        const envol = joue(vol, [{ transform: `translate(${dx}px, ${dy}px) scale(${k})` }, { transform: "none" }], { duration: 780, easing: T3.COURBES.trajet });
        donne = pause(260);
        envol.then(() => { vol.remove(); montrer(".trois"); });
        pause(330).then(() => montrer("[data-part]", ".resume"));
      } else {
        await joue(compte, [{ opacity: 1 }, { opacity: 0 }], { duration: 260, easing: "ease", fill: "both" });
        compte.hidden = true;
        montrer(".trois", "[data-part]", ".resume");
      }
    }
    for (const a of decor) { try { a.cancel(); } catch (e) { /* gone */ } }

    await poserTrio({ attendre: donne, saute: () => R.saute });
    if (!actif()) return;
    compte.hidden = true;
    $$(".vol").forEach((n) => n.remove());
    s.classList.remove("en-revelation");
    $(".suite", s).hidden = E.films.length <= 3;
    $$(".revele", s).forEach((n) => n.classList.remove("revele"));
    E.dejaRevele = true;
    revelation = null;
  }
  T3.sauterRevelation = () => { if (revelation) { revelation.sauter(); return true; } return false; };

  // After a change of settings: same room, the cards rearrange.
  T3.recalculer = async () => {
    if (E.vue !== "resultats") return;
    if (revelation) revelation.sauter();
    const jeton = ++E.calcul;
    let r;
    try { r = await E.pret.then(() => T3.calculer(E.moteur, E.reponses)); } catch (err) { T3.erreur(err); return; }
    if (jeton !== E.calcul || E.vue !== "resultats") return;
    E.resultat = r.resultat; E.films = r.films; E.leves = r.realisateursLeves;
    majEntete();
    majSalleVide();
    majSuite();
    await poserTrio();
  };

  // ---------- what arrives with a view ----------
  // The title rises word by word, the rest follows in sequence. Only on the way forward: going
  // back, the view is simply there.
  function entrer(vue, { depart = 0 } = {}) {
    const s = scenes[vue];
    if (T3.reduit() || !s) return;
    if (vue === "accueil") {
      $$(".cadre", s).forEach((c, i) => T3.jouer(c, [{ opacity: 0, transform: `translateY(60px) rotate(${[-8, 0, 8][i]}deg) scale(.9)` }, { opacity: 1, transform: "none" }], { duration: 860, delay: depart + [0, 100, 190][i] }));
      T3.leverMots($(".accueil__titre", s), { depart: depart + 260, pas: 70, duree: 780 });
      T3.cascade($$("[data-entree]", s), { depart: depart + 560, pas: 90, max: 400 });
      const b = $(".accueil__texte b", s);
      if (b && E.N) setTimeout(() => { if (E.vue === "accueil") T3.rouler((v) => { b.textContent = T3.entier(v); }, Math.round(E.N * .12), E.N, { duree: 1500, courbe: "expo" }); }, depart + 620);
      return;
    }
    if (estEtape(vue)) {
      T3.leverMots($(".etape__titre", s), { depart, pas: 34, duree: 640 });
      T3.cascade($$(".etape__tete [data-entree]", s), { depart, pas: 70 });
      T3.cascade($$(".champ__nom:not(.sr), .choix > li, .humeurs > li, .plateforme, .puce, .recherche, .bascule, .aide", $(".etape__champs", s)), { depart: depart + 130, pas: 30, max: 360, dy: 14 });
      // the drawing in the lit frame of the strip plays its part
      T3.geste($$(".rail__lumiere .picto", s)[T3.ETAPES.indexOf(vue)], { delai: depart + 420 });
    }
  }

  // ---------- from one view to the next ----------
  let trans = null;
  function transition(de, vers) {
    if (trans) trans.terminer();
    const A = scenes[de], B = scenes[vers];
    const poser = () => {
      for (const n of Object.values(scenes)) { n.classList.remove("est-la", "en-jeu"); n.style.zIndex = ""; }
      B.classList.add("est-la");
    };
    if (!A || A === B || T3.reduit()) {
      poser();
      if (A && A !== B) T3.jouer(B, [{ opacity: 0 }, { opacity: 1 }], { duration: 200, easing: "ease" });
      if (!A) entrer(vers, { depart: 80 });
      return Promise.resolve();
    }
    const avance = T3.VUES.indexOf(vers) > T3.VUES.indexOf(de);
    // Between two steps the bar and the foot hold their place and only the middle travels:
    // the two strips lie one on the other, and the eye follows the light, not a second bar.
    const entreEtapes = estEtape(de) && estEtape(vers);
    const inA = $(entreEtapes ? ".etape__corps" : ".scene__in", A), inB = $(entreEtapes ? ".etape__corps" : ".scene__in", B);
    const D = T3.DUREES.scene, C = T3.COURBES.trajet;
    const anime = (el, k, o) => el.animate(k, { duration: D, easing: C, fill: "both", ...o });
    const anims = [];
    A.classList.add("en-jeu"); B.classList.add("en-jeu");
    if (avance) $(".scene__defile", B).scrollTop = 0;

    // Meanwhile the light of the strip slides from the frame it leaves to the one it reaches.
    if (entreEtapes) {
      const lampe = $(".rail__lumiere", B), st = getComputedStyle(lampe);
      const g = st.columnGap, r = st.getPropertyValue("--r").trim() || "7px";
      const fenetre = (k) => `inset(0 calc(${5 - k} * (100% + ${g}) / 6) 0 calc(${k} * (100% + ${g}) / 6) round ${r})`;
      anims.push(anime(lampe, [{ clipPath: fenetre(T3.ETAPES.indexOf(de)) }, { clipPath: fenetre(T3.ETAPES.indexOf(vers)) }], { duration: 540, delay: 180 }));
    }

    // The frame of the home that opens on a step (or closes on it) is the one of its colour.
    const etape = estEtape(vers) ? vers : de;
    const cadre = $$(".cadre", scenes.accueil)[Math.max(0, ["rouge", "vert", "bleu"].indexOf(T3.COULEUR_DE[etape]))];
    const rect = cadre.getBoundingClientRect();
    const W = window.innerWidth, H = window.innerHeight;
    const trou = `inset(${rect.top}px ${W - rect.right}px ${H - rect.bottom}px ${rect.left}px round 8px)`;
    const plein = "inset(0px 0px 0px 0px round 0px)";

    if (de === "accueil" && estEtape(vers) && rect.width) {
      // a frame opens and becomes the step
      B.style.zIndex = 3; A.style.zIndex = 1;
      anims.push(anime(B, [{ clipPath: trou }, { clipPath: plein }], { duration: 760 }));
      anims.push(anime(inB, [{ opacity: 0 }, { opacity: 0, offset: .4 }, { opacity: 1 }], { duration: 760, easing: "linear" }));
      anims.push(anime(inA, [{ opacity: 1, transform: "none" }, { opacity: .25, transform: "scale(.965)" }], { duration: 760 }));
      entrer(vers, { depart: 330 });
    } else if (estEtape(de) && vers === "accueil" && rect.width) {
      A.style.zIndex = 3; B.style.zIndex = 1;
      anims.push(anime(A, [{ clipPath: plein }, { clipPath: trou }], { duration: 620 }));
      anims.push(anime(inA, [{ opacity: 1 }, { opacity: 0, offset: .55 }, { opacity: 0 }], { duration: 620, easing: "linear" }));
      anims.push(anime(inB, [{ opacity: .25, transform: "scale(.965)" }, { opacity: 1, transform: "none" }], { duration: 620 }));
    } else if ((de === "accueil") !== (vers === "accueil")) {
      // black to black: a plain fade
      B.style.zIndex = 3; A.style.zIndex = 1;
      anims.push(anime(B, [{ opacity: 0 }, { opacity: 1 }], { duration: 380, easing: "ease" }));
      if (vers === "accueil") entrer("accueil", { depart: 120 });
    } else if (avance) {
      B.style.zIndex = 3; A.style.zIndex = 1;
      anims.push(anime(B, [{ clipPath: "inset(0 0 0 100%)" }, { clipPath: "inset(0 0 0 0)" }]));
      anims.push(anime(inB, [{ transform: "translateX(9%)" }, { transform: "none" }]));
      anims.push(anime(inA, [{ transform: "none" }, { transform: "translateX(-9%)" }]));
      entrer(vers, { depart: 210 });
    } else {
      A.style.zIndex = 3; B.style.zIndex = 1;
      anims.push(anime(A, [{ clipPath: "inset(0 0 0 0)" }, { clipPath: "inset(0 0 0 100%)" }]));
      anims.push(anime(inA, [{ transform: "none" }, { transform: "translateX(9%)" }]));
      anims.push(anime(inB, [{ transform: "translateX(-9%)" }, { transform: "none" }]));
    }
    let fait = false;
    const moi = (trans = {
      terminer() {
        if (fait) return;
        fait = true;
        poser();
        for (const a of anims) { try { a.cancel(); } catch (e) { /* gone */ } }
        if (trans === moi) trans = null;
      },
    });
    return Promise.all(anims.map((a) => a.finished.catch(() => {}))).then(() => moi.terminer());
  }

  // historique: "pousser" (a step forward), "remplacer", or "aucun" (the browser already moved)
  T3.naviguer = async (vue, { historique = "pousser" } = {}) => {
    const de = E.vue;
    if (de === vue) { if (historique !== "aucun") ecrireAdresse("remplacer"); return; }
    T3.fermerFeuilles && T3.fermerFeuilles();
    if (revelation) revelation.sauter();
    T3.couper();
    E.vue = vue;
    if (vue === "resultats" || vue === "accueil") E.retourDirect = false;
    ecrireAdresse(historique);
    document.querySelector('meta[name="theme-color"]').setAttribute("content", couleur(vue));
    document.title = vue === "resultats" ? TX.onglet.resultats : estEtape(vue) ? remplir(TX.onglet.etape, { nom: TX.etapes[vue].nom }) : TX.onglet.accueil;
    $("#app").dataset.vue = vue;
    majEtapes();
    const arrivee = transition(de, vue);
    const titre = $("h1", scenes[vue]);
    if (titre && de) titre.focus({ preventScroll: true });
    if (estEtape(vue) && trioApercu === null) apercu();
    if (vue === "resultats") {
      // the full reveal plays once per journey; an edit or a shared link goes straight to the cards
      reveler({ complet: de !== null && de !== "accueil" && (E.parcours || !E.dejaRevele) });
      E.parcours = false;
    }
    await arrivee;
  };

  function ecrireAdresse(mode) {
    // Hosted inside another page, the address is not ours to write: the journey lives in the page.
    if (mode === "aucun" || T3.HEBERGE) return;
    const h = T3.adresse(E.reponses, E.vue);
    const url = h === "#" ? location.pathname + location.search : h;
    // A page opened from a file may refuse to rewrite its address: the journey goes on without it.
    try {
      if (mode === "pousser") { history.pushState({ t3: E.pile + 1 }, "", url); E.pile += 1; }
      else history.replaceState(history.state, "", url);
    } catch (e) { /* address left as it is */ }
  }
  T3.ecrireAdresse = ecrireAdresse;

  T3.construire = () => {
    scenes.accueil = sceneAccueil();
    for (const v of T3.ETAPES) scenes[v] = sceneEtape(v);
    scenes.resultats = sceneResultats();
    $("#app").replaceChildren(...Object.values(scenes));
    for (const el of $$("[data-compteur]")) T3.compteur(el);
    majN();
  };

  T3.vues = { majEtapes, majEntete, majCompteur, voir, estTelephone, estEtape, question, libelle, ambiance, entrer };
})();
