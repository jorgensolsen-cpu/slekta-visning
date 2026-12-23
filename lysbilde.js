// Lysbilde: klikk på et bilde for å se det stort, med tekst, og bla med piler, tastatur eller sveip.
// Lenker med class="lys" og samme data-gruppe blas sammen. Teksten hentes fra data-tekst eller
// figcaption i nærmeste figure. Uten JavaScript åpner lenken bare bildet.
(function () {
  "use strict";
  var dlg, bilde, tekst, teller, forrige, neste, liste = [], plass = 0;

  function lag() {
    dlg = document.createElement("dialog");
    dlg.className = "lysbilde";
    dlg.setAttribute("aria-label", "Bilde");
    dlg.innerHTML =
      '<button type="button" class="lys-lukk" aria-label="Lukk">×</button>' +
      '<button type="button" class="lys-pil lys-forrige" aria-label="Forrige bilde">‹</button>' +
      '<figure><img alt=""><figcaption><span class="lys-teller etikett"></span><div class="lys-tekst"></div></figcaption></figure>' +
      '<button type="button" class="lys-pil lys-neste" aria-label="Neste bilde">›</button>';
    document.body.appendChild(dlg);
    bilde = dlg.querySelector("img");
    tekst = dlg.querySelector(".lys-tekst");
    teller = dlg.querySelector(".lys-teller");
    forrige = dlg.querySelector(".lys-forrige");
    neste = dlg.querySelector(".lys-neste");
    dlg.querySelector(".lys-lukk").addEventListener("click", function () { dlg.close(); });
    forrige.addEventListener("click", function () { vis(plass - 1); });
    neste.addEventListener("click", function () { vis(plass + 1); });
    dlg.addEventListener("click", function (ev) { if (ev.target === dlg) dlg.close(); });
    dlg.addEventListener("keydown", function (ev) {
      if (ev.key === "ArrowLeft") { vis(plass - 1); ev.preventDefault(); }
      if (ev.key === "ArrowRight") { vis(plass + 1); ev.preventDefault(); }
    });
    var x0 = null;
    dlg.addEventListener("pointerdown", function (ev) { x0 = ev.clientX; });
    dlg.addEventListener("pointerup", function (ev) {
      if (x0 === null) return;
      var dx = ev.clientX - x0; x0 = null;
      if (Math.abs(dx) > 60) vis(plass + (dx < 0 ? 1 : -1));
    });
  }

  function tekstFor(a) {
    if (a.dataset.tekst) return a.dataset.tekst;
    var fig = a.closest("figure"), cap = fig && fig.querySelector("figcaption");
    return cap ? cap.innerHTML : (a.querySelector("img") || {}).alt || "";
  }

  function vis(i) {
    if (!liste.length) return;
    plass = (i + liste.length) % liste.length;
    var a = liste[plass];
    bilde.src = a.getAttribute("href");
    bilde.alt = (a.querySelector("img") || {}).alt || "";
    tekst.innerHTML = tekstFor(a);
    teller.textContent = liste.length > 1 ? (plass + 1) + " av " + liste.length : "";
    forrige.hidden = neste.hidden = liste.length < 2;
  }

  document.addEventListener("click", function (ev) {
    var a = ev.target.closest && ev.target.closest("a.lys");
    if (!a || ev.ctrlKey || ev.metaKey || ev.shiftKey || ev.button !== 0) return;
    if (!window.HTMLDialogElement) return;
    ev.preventDefault();
    if (!dlg) lag();
    var gruppe = a.dataset.gruppe || "";
    liste = Array.prototype.filter.call(document.querySelectorAll("a.lys"), function (x) {
      return (x.dataset.gruppe || "") === gruppe && !x.closest("figure[hidden]");
    });
    vis(liste.indexOf(a));
    dlg.showModal();
  });

  // «Vis alle» og «Vis færre» for lange lister og gallerier
  function settAlle(liste, alle) {
    liste.classList.toggle("alle", alle);
    var k = document.querySelector('button.vis-alle[aria-controls="' + liste.id + '"]');
    if (!k) return;
    if (!k.dataset.vis) k.dataset.vis = k.textContent;
    k.textContent = alle ? "Vis færre" : k.dataset.vis;
    k.setAttribute("aria-expanded", String(alle));
  }
  // Det man trykket på, skal stå stille på skjermen når noe over det foldes sammen
  function hold(el, gjor) {
    var for_ = el.getBoundingClientRect().top;
    gjor();
    window.scrollBy({ top: el.getBoundingClientRect().top - for_, behavior: "instant" });
  }
  document.querySelectorAll("button.vis-alle").forEach(function (k) { k.setAttribute("aria-expanded", "false"); });
  document.addEventListener("click", function (ev) {
    var k = ev.target.closest && ev.target.closest("button.vis-alle");
    var liste = k && document.getElementById(k.getAttribute("aria-controls"));
    if (!liste) return;
    var alle = !liste.classList.contains("alle");
    if (alle) settAlle(liste, true);
    else hold(k, function () { settAlle(liste, false); });
  });

  // Lange foldede deler får en «Lukk» også nederst, så man slipper å rulle opp igjen
  document.addEventListener("toggle", function (ev) {
    var d = ev.target;
    if (d.tagName !== "DETAILS" || d.classList.contains("arbeidsbord")) return;
    var k = d.querySelector(":scope > .lukk-nederst");
    if (!d.open || k || d.offsetHeight < 500) return;
    k = document.createElement("button");
    k.type = "button";
    k.className = "lukk-nederst";
    k.textContent = "Lukk";
    k.addEventListener("click", function () {
      d.open = false;
      var s = d.querySelector("summary");
      s.focus({ preventScroll: true });
      if (s.getBoundingClientRect().top < 0) s.scrollIntoView({ block: "center", behavior: "instant" });
    });
    d.appendChild(k);
  }, true);

  // Brytere for samtiden og verden i livslinja. Valget huskes mellom sidene.
  function navnPaa(k) { return k.getAttribute("data-bryter") || "samtid"; }
  function samtidKnapper() {
    document.querySelectorAll("button.samtid-bryter").forEach(function (k) {
      var paa = document.documentElement.classList.contains(navnPaa(k) + "-paa");
      k.setAttribute("aria-pressed", String(paa));
      k.firstChild.nodeValue = paa ? (k.getAttribute("data-skjul") || "Skjul ") : (k.getAttribute("data-vis") || "Vis ");
    });
  }
  document.addEventListener("click", function (ev) {
    var k = ev.target.closest && ev.target.closest("button.samtid-bryter");
    if (!k) return;
    var n = navnPaa(k);
    var paa = document.documentElement.classList.toggle(n + "-paa");
    try { localStorage.setItem("slekt-" + n, paa ? "på" : "av"); } catch (e) {}
    samtidKnapper();
  });
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", samtidKnapper);
  else samtidKnapper();

  // Lenke til noe som er foldet sammen (skutekort, en reise eller hendelse bak «Vis alle»): vis det først
  function aapneMaal(hash) {
    var id = decodeURIComponent(hash.slice(1));
    var el = id && document.getElementById(id);
    if (!el) return;
    if (el.tagName === "DETAILS") el.open = true;
    var liste = el.closest(".kort:not(.alle)");
    if (liste && liste.id) {
      settAlle(liste, true);
      return el;
    }
  }
  document.addEventListener("click", function (ev) {
    var a = ev.target.closest && ev.target.closest('a[href^="#"]');
    if (a) aapneMaal(a.getAttribute("href"));
  });
  window.addEventListener("hashchange", function () { aapneMaal(location.hash); });
  var maal = aapneMaal(location.hash);
  if (maal) maal.scrollIntoView();
})();
