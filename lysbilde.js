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

  // «Vis alle»-knapper for lange gallerier
  document.addEventListener("click", function (ev) {
    var k = ev.target.closest && ev.target.closest("button.vis-alle");
    if (!k) return;
    var g = document.getElementById(k.getAttribute("aria-controls"));
    if (g) g.classList.add("alle");
    k.remove();
  });

  // Nummer i livslinja: åpne «I samtiden» hvis hendelsen ligger bak «Vis alle»
  document.addEventListener("click", function (ev) {
    var a = ev.target.closest && ev.target.closest("a.ll-tikk");
    if (!a) return;
    var li = document.getElementById(a.getAttribute("href").slice(1));
    var liste = li && li.closest(".samtidsliste.kort:not(.alle)");
    if (liste) {
      liste.classList.add("alle");
      var k = document.querySelector('button.vis-alle[aria-controls="' + liste.id + '"]');
      if (k) k.remove();
    }
  });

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

  // Lenke til en sammenfoldet boks (skutekort): fold den ut
  function aapneMaal() {
    var id = decodeURIComponent(location.hash.slice(1));
    var el = id && document.getElementById(id);
    if (el && el.tagName === "DETAILS") el.open = true;
  }
  window.addEventListener("hashchange", aapneMaal);
  aapneMaal();
})();
