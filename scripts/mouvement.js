// 3 films — motion. Three durations, one signature curve, and the rule that anything already
// moving can be cut short: every running sequence can be finished at once (T3.couper).
(function () {
  "use strict";
  const T3 = window.T3;

  T3.COURBES = {
    sortie: "cubic-bezier(.23, 1, .32, 1)",    // entrances and answers to a tap (80 % of the motion)
    trajet: "cubic-bezier(.77, 0, .175, 1)",   // things that travel across the screen
    feuille: "cubic-bezier(.32, .72, 0, 1)",   // sheets
  };
  T3.DUREES = { vite: 160, pose: 280, scene: 640 };

  const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
  T3.reduit = () => mq.matches;
  T3.attendre = (ms) => new Promise((r) => setTimeout(r, T3.reduit() ? Math.min(ms, 40) : ms));
  T3.image = () => new Promise((r) => requestAnimationFrame(() => r()));

  // Plays keyframes that END on the element's resting style (the caller sets that style first),
  // then lets go of the element. Resolves when done, also when cancelled.
  const enCours = new Set();
  T3.jouer = (el, images, options = {}) => {
    if (!el || !el.animate) return Promise.resolve();
    const o = { duration: T3.DUREES.pose, easing: T3.COURBES.sortie, fill: "backwards", ...options };
    if (T3.reduit()) {
      // Reduced motion: no travel. Keep a short fade when the keyframes carry one.
      const fondu = images.some((k) => "opacity" in k);
      if (!fondu) return Promise.resolve();
      images = images.map((k) => ("opacity" in k ? { opacity: k.opacity } : {}));
      o.duration = Math.min(o.duration, 200);
      o.delay = 0;
    }
    const a = el.animate(images, o);
    enCours.add(a);
    return a.finished.catch(() => {}).then(() => { enCours.delete(a); try { a.cancel(); } catch (e) { /* gone */ } });
  };
  // Cuts every running animation to its end state.
  T3.couper = () => {
    for (const a of [...enCours]) { try { a.finish(); } catch (e) { try { a.cancel(); } catch (e2) { /* gone */ } } }
  };

  // FLIP: remember where things are, change the layout, glide from the old place to the new.
  T3.glisser = (elements, muter, options = {}) => {
    const avant = new Map(elements.map((el) => [el, el.getBoundingClientRect()]));
    muter();
    const jeux = [];
    for (const el of elements) {
      if (!el.isConnected) continue;
      const a = avant.get(el), b = el.getBoundingClientRect();
      const dx = a.left - b.left, dy = a.top - b.top;
      if (Math.abs(dx) < 1 && Math.abs(dy) < 1) continue;
      jeux.push(T3.jouer(el, [{ transform: `translate(${dx}px, ${dy}px)` }, { transform: "none" }], { duration: 560, ...options }));
    }
    return Promise.all(jeux);
  };

  // A number that counts from `de` to `a`. `ecrire(n)` paints it.
  const expoOut = (t) => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t));
  const quadOut = (t) => 1 - (1 - t) * (1 - t);
  T3.rouler = (ecrire, de, a, { duree = 400, courbe = "quad" } = {}) => new Promise((fini) => {
    if (de === a || de === null || duree <= 0 || T3.reduit()) { ecrire(a); fini(); return; }
    const f = courbe === "expo" ? expoOut : quadOut;
    const t0 = performance.now();
    let fait = false, garde = 0;
    const finir = () => { if (fait) return; fait = true; clearTimeout(garde); ecrire(a); fini(); };
    const pas = (t) => {
      if (fait) return;
      const k = Math.min(1, (t - t0) / duree);
      if (k >= 1) { finir(); return; }
      ecrire(Math.round(de + (a - de) * f(k)));
      requestAnimationFrame(pas);
    };
    requestAnimationFrame(pas);
    // a page in the background gets no frames: the count still ends, a moment late at worst
    garde = setTimeout(finir, duree + 300);
    T3.rouler.arreter = finir;
  });

  // Each drawing of a step has one part that moves: the star twinkles, the heart beats, the
  // clap claps, the corn pops, the sign says no, the screen comes on. Played once at a time:
  // when the step arrives, or under the pointer.
  const DOUX = "cubic-bezier(.3, .7, .4, 1)";
  const GESTES = {
    lune: { duree: 680, images: [{ transform: "none" }, { transform: "scale(.2) rotate(-60deg)", offset: .32 }, { transform: "scale(1.3) rotate(18deg)", offset: .7 }, { transform: "none" }] },
    coeur: { duree: 640, images: [{ transform: "none" }, { transform: "scale(1.2)", offset: .28 }, { transform: "scale(.95)", offset: .52 }, { transform: "scale(1.1)", offset: .74 }, { transform: "none" }] },
    clap: { duree: 600, images: [{ transform: "none" }, { transform: "rotate(-15deg)", offset: .42 }, { transform: "rotate(12deg)", offset: .6 }, { transform: "rotate(12deg)", offset: .74 }, { transform: "none" }] },
    popcorn: { duree: 640, images: [{ transform: "none" }, { transform: "translateY(-3.2px) rotate(-7deg)", offset: .3 }, { transform: "none", offset: .56 }, { transform: "translateY(-1.5px) rotate(5deg)", offset: .76 }, { transform: "none" }] },
    interdit: { duree: 520, images: [{ transform: "none" }, { transform: "translateX(-2.2px)", offset: .18 }, { transform: "translateX(2.2px)", offset: .4 }, { transform: "translateX(-1.4px)", offset: .62 }, { transform: "translateX(.8px)", offset: .82 }, { transform: "none" }] },
    ecran: { duree: 560, images: [{ opacity: 1 }, { opacity: .3, offset: .18 }, { opacity: 1, offset: .36 }, { opacity: .55, offset: .5 }, { opacity: 1, offset: .68 }, { opacity: 1 }] },
  };
  T3.geste = (picto, { delai = 0 } = {}) => {
    if (!picto || T3.reduit()) return;
    const nom = (/picto--(\w+)/.exec(picto.getAttribute("class") || "") || [])[1];
    const part = picto.querySelector(".bouge"), g = GESTES[nom];
    if (!part || !g || part.getAnimations().length) return;
    T3.jouer(part, g.images.map((k) => ({ easing: DOUX, ...k })), { duration: g.duree, delay: delai, easing: "linear" });
  };

  // A poster that leans toward the pointer, on a spring (decorative: fine pointers only).
  // `cible` is what leans; `ampleur` scales the angle (a small card leans less than a poster).
  T3.incliner = (affiche, { cible = affiche.querySelector(".affiche__incline"), ampleur = 1 } = {}) => {
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    const reflet = affiche.querySelector(".affiche__reflet");
    let rx = 0, ry = 0, vx = 0, vy = 0, tx = 0, ty = 0, boucle = 0;
    const RAIDEUR = 170, AMORTI = 20;
    let dernier = 0;
    const pas = (t) => {
      const dt = Math.min(.032, (t - dernier) / 1000 || .016);
      dernier = t;
      vx += (RAIDEUR * (tx - rx) - AMORTI * vx) * dt; rx += vx * dt;
      vy += (RAIDEUR * (ty - ry) - AMORTI * vy) * dt; ry += vy * dt;
      cible.style.transform = `rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg)`;
      if (Math.abs(tx - rx) + Math.abs(ty - ry) + Math.abs(vx) + Math.abs(vy) < .02 && !tx && !ty) { cible.style.transform = ""; boucle = 0; return; }
      boucle = requestAnimationFrame(pas);
    };
    affiche.addEventListener("pointermove", (e) => {
      if (T3.reduit() || e.pointerType !== "mouse") return;
      const r = affiche.getBoundingClientRect();
      const px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
      ty = (px - .5) * 11 * ampleur; tx = (.5 - py) * 8 * ampleur;
      if (reflet) { reflet.style.setProperty("--mx", (px * 100).toFixed(1) + "%"); reflet.style.setProperty("--my", (py * 100).toFixed(1) + "%"); }
      if (!boucle) { dernier = performance.now(); boucle = requestAnimationFrame(pas); }
    });
    affiche.addEventListener("pointerleave", () => { tx = 0; ty = 0; if (!boucle) { dernier = performance.now(); boucle = requestAnimationFrame(pas); } });
  };

  // A sheet the finger can pull down by its handle: follows 1:1, resists upward, and lets a
  // quick flick close it whatever the distance.
  T3.tirer = (feuille, poignee, fermer) => {
    let depart = null, y = 0, t0 = 0;
    poignee.addEventListener("pointerdown", (e) => {
      if (depart !== null) return; // one finger only
      depart = e.clientY; y = 0; t0 = performance.now();
      poignee.setPointerCapture(e.pointerId);
      feuille.classList.add("saisie");
    });
    poignee.addEventListener("pointermove", (e) => {
      if (depart === null) return;
      const d = e.clientY - depart;
      y = d >= 0 ? d : -Math.pow(-d, .6); // friction past the top
      feuille.style.transform = `translateY(${y}px)`;
    });
    const lacher = () => {
      if (depart === null) return;
      const vitesse = y / Math.max(1, performance.now() - t0);
      depart = null;
      feuille.classList.remove("saisie");
      feuille.style.transform = "";
      if (y > feuille.offsetHeight * .3 || vitesse > .5) fermer();
    };
    poignee.addEventListener("pointerup", lacher);
    poignee.addEventListener("pointercancel", lacher);
  };

  // Entrances in sequence: each element rises a little and fades in, a short step after the one
  // before. The steps shrink with the length of the list: the last one never waits for long.
  T3.cascade = (elements, { pas = 42, depart = 0, duree = 520, dy = 18, max = 300 } = {}) => {
    const n = elements.length;
    if (!n) return Promise.resolve();
    const ecart = Math.min(pas, max / n);
    return Promise.all(elements.map((el, i) => T3.jouer(el, [{ opacity: 0, transform: `translateY(${dy}px)` }, { opacity: 1, transform: "none" }], { duration: duree, delay: depart + i * ecart })));
  };

  // French spacing: no line may start with ? ! : ; or end on an opening quote mark.
  T3.typo = (s) => String(s).replace(/ ([?!:;»])/g, " $1").replace(/« /g, "« ");

  // A title that rises word by word from behind its own line. The words are wrapped once; the
  // sentence stays readable as a whole (aria-label).
  T3.mots = (el) => {
    if (!el.dataset.mots) {
      const texte = T3.typo(el.textContent);
      el.dataset.mots = "1";
      el.setAttribute("aria-label", texte);
      el.replaceChildren(...texte.split(/( +)/).map((m) => {
        if (!m.trim()) return document.createTextNode(m);
        const mot = document.createElement("span"), dedans = document.createElement("span");
        mot.className = "mot"; mot.setAttribute("aria-hidden", "true");
        dedans.textContent = m; mot.append(dedans);
        return mot;
      }));
    }
    return [...el.querySelectorAll(".mot > span")];
  };
  T3.leverMots = (el, { depart = 0, pas = 55, duree = 720 } = {}) =>
    Promise.all(T3.mots(el).map((m, i) => T3.jouer(m, [{ transform: "translateY(112%)" }, { transform: "none" }], { duration: duree, delay: depart + i * pas })));

  // A number shown as rolling columns, one per digit. Columns are counted from the right, so a
  // digit keeps its place while the number shrinks. The roll is a CSS transition: a new value
  // arriving mid-roll simply retargets it.
  T3.odometre = (el, places) => {
    el.classList.add("odometre");
    el.setAttribute("aria-hidden", "true");
    const cols = [...T3.entier(places)].map((c) => {
      const col = document.createElement("span");
      if (!/\d/.test(c)) { col.className = "od__esp"; return col; }
      col.className = "od__col";
      const ruban = document.createElement("span");
      ruban.className = "od__ruban";
      for (let d = 0; d < 10; d++) { const s = document.createElement("span"); s.textContent = String(d); ruban.append(s); }
      col.append(ruban);
      return col;
    });
    el.replaceChildren(...cols);
    return (n) => {
      const txt = [...T3.entier(Math.max(0, n))];
      const manque = cols.length - txt.length;
      cols.forEach((col, i) => {
        const c = i < manque ? null : txt[i - manque];
        col.classList.toggle("od__vide", c === null);
        if (c !== null && col.firstChild) col.firstChild.style.transform = `translateY(${-Number(c) * 10}%)`;
      });
    };
  };

  // What sits further down the page comes in when it is scrolled into view, once.
  T3.apparaitre = (elements, racine, { pas = 50 } = {}) => {
    if (!elements.length) return;
    if (T3.reduit() || !("IntersectionObserver" in window)) { elements.forEach((el) => el.classList.remove("a-venir")); return; }
    elements.forEach((el) => el.classList.add("a-venir"));
    const vus = new IntersectionObserver((entrees) => {
      const la = entrees.filter((e) => e.isIntersecting).map((e) => e.target);
      la.forEach((el, i) => {
        vus.unobserve(el);
        el.classList.remove("a-venir");
        T3.jouer(el, [{ opacity: 0, transform: "translateY(22px)" }, { opacity: 1, transform: "none" }], { duration: 560, delay: i * pas });
      });
    }, { root: racine, threshold: 0.12 });
    elements.forEach((el) => vus.observe(el));
  };
})();
