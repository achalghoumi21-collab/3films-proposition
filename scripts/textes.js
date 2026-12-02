// 3 films — every French text of the interface, and nothing else. The questions, their options
// and the sentences of the engine come from config.json; the names of films and people from
// the data. No other file of scripts/ holds a French sentence: to keep the texts in
// site_texts_fr.json instead, pour this object into it and load it in place of this file.
(function () {
  "use strict";
  const T3 = window.T3;

  T3.textes = {
    marque: "3 films",
    // titles of the browser tab
    onglet: { accueil: "3 films", etape: "{nom}, 3 films", resultats: "3 films pour ce soir" },
    accueil: {
      retour: "3 films, accueil",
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
      rail: "Les étapes", etape: "Étape {n} sur 6, {nom}", etapeReglee: "Étape {n} sur 6, {nom}, réglée",
      // on the poster of a step: what « Location et achat » says once switched off, and what is left out
      sansLocation: "Sans location ni achat", encore: "et {n} de plus",
      passent: "films possibles", passe: "film possible",
      famille: "« En famille » a réglé la classification sur « Tous publics ». Tu peux la changer dans « Tes limites ».",
    },
    champs: {
      noms: { Q6: "Trois films que tu as adorés", Q7: "Déjà vus récemment ?", Q16: "Location et achat" },
      limites: { Q4: "deux au plus", Q6: "trois au plus", Q8: "cinq au plus" },
      strict: "Seulement cette époque", strictAide: "Sans ça, l'époque choisie passe devant et les autres restent possibles.",
      seulement: "Uniquement mes plateformes", seulementAide: "Écarte les films que tes abonnements ne proposent pas.",
      location: "Proposer aussi la location et l'achat",
      chercherFilm: "Chercher un film", chercherPersonne: "Réalisateur, actrice, acteur…",
      aucun: "Aucun résultat dans le catalogue.", plein: "{max} au plus.", retirer: "Retirer {nom}",
    },
    compte: { catalogue: "films au catalogue", fin: "pour ce soir" },
    resultats: {
      groupe: "Tes films",
      titre: ["Tes ", "3", " films pour ce soir."],
      titreUn: "Un seul film passe tes réglages.",
      affiner: "Affiner", partager: "Copier le lien", recommencer: "Recommencer",
      copie: "Lien copié.", copieRatee: "Copie impossible : sélectionne l'adresse dans la barre du navigateur.",
      sure: "Valeur sûre", pari: "Pari",
      vo: "VO {langue}", note: "Note des spectateurs sur TMDB", noteLue: "Note TMDB",
      ou: "Où regarder", ouOnglet: "Où regarder {titre} (nouvel onglet)", vu: "Déjà vu", non: "Pas pour moi", detail: "Pourquoi ce film",
      types: { flatrate: "abonnement", free: "gratuit", ads: "gratuit avec pub" },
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
    },
    // how a list, a duration are said
    formats: { et: " et ", heures: "{h} h {mm}", heuresRondes: "{h} h", minutes: "{m} min" },
    // the foot of the page: sources, the version of the catalogue, the credit TMDB asks for
    sources: "Données : {tmdb}. Disponibilités : {jw}, relevées le {date}. Prix : {wd}.",
    version: "Catalogue version {v}.",
    tmdb: "This product uses the TMDB API but is not endorsed or certified by TMDB.",
    tmdbFr: "Ce produit utilise l'API TMDB mais n'est ni approuvé ni certifié par TMDB.",
    // said only by the demonstration (a page that carries <meta name="t3-demonstration">)
    prototype: "Proposition d'interface. Le moteur et les données sont ceux de 3films.fr, version {v}, inchangés.",
    prototypeCourt: "Proposition d'interface pour 3films.fr, pas le site lui-même.",
    heberge: "Sur ce lien, un titre sur fond de couleur remplace chaque affiche : l'hébergeur de la page ne charge aucune image extérieure.",
    erreur: "Le catalogue n'a pas pu être chargé. Recharge la page.",
  };
})();
