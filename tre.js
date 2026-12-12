/*
 * tre.js: klassisk slektstre med bokser, uten biblioteker.
 *
 *   Tre.tegn(element, data, { fokus: "I1", generasjoner: 3, vedFokus: fn(id), vedApne: fn(person) })
 *
 * Anene står over personen i fokus, eldste generasjon øverst. På samme rad
 * står søsken til venstre og ektefeller til høyre, og barna står under.
 * Klikk på en boks for å flytte fokus dit. Klikk på boksen i fokus for å
 * åpne personsiden.
 *
 * data.personer[id] = { id, navn, kort, aar, f (fødselsår), status, fortelling,
 *                       url, far, mor, fam: [[ektefelle, [barn ...]], ...], skjult }
 */
(function (global) {
  "use strict";

  var NS = "http://www.w3.org/2000/svg";
  var BW = 184, BH = 62, GAP = 18, S = BW + GAP, VH = BH + 56;
  var STATUS = { sjekket: "#27445c", sitert: "#5b7d98", "sekundær": "#a7bccd", ingen: "#e4eaef" };

  function el(navn, attr, forelder) {
    var e = document.createElementNS(NS, navn);
    for (var k in attr) if (attr[k] !== undefined && attr[k] !== null) e.setAttribute(k, attr[k]);
    if (forelder) forelder.appendChild(e);
    return e;
  }

  function bredde(tekst, str) { return tekst.length * str * 0.5; }

  function delNavn(navn, plass, str) {
    if (bredde(navn, str) <= plass) return [navn];
    var ord = navn.split(" ");
    for (var i = ord.length - 1; i > 0; i--) {
      var a = ord.slice(0, i).join(" "), b = ord.slice(i).join(" ");
      if (bredde(a, str) <= plass && bredde(b, str) <= plass) return [a, b];
    }
    var kort = ord.length > 1 ? ord[0] + " " + ord[ord.length - 1] : navn;
    if (bredde(kort, str) <= plass) return [kort];
    var forbokstaver = ord.slice(0, -1).map(function (o) { return o[0] + "."; }).join(" ");
    return [forbokstaver, ord[ord.length - 1]];
  }

  function tegn(mål, data, valg) {
    var P = data.personer;
    var fokus = P[valg.fokus] ? valg.fokus : data.rot;
    var G = valg.generasjoner || 3;
    // Ikke sett av plass til generasjoner uten kjente aner: én tom rad over den siste kjente holder.
    (function () {
      var rad = [fokus], dybde = 0;
      for (var k = 1; k <= G && rad.length; k++) {
        var neste = [];
        rad.forEach(function (id) { var q = P[id]; if (q) { if (q.far && P[q.far]) neste.push(q.far); if (q.mor && P[q.mor]) neste.push(q.mor); } });
        if (neste.length) dybde = k;
        rad = neste;
      }
      G = Math.max(1, Math.min(G, dybde + 1));
    })();
    var bokser = [], linjer = [];

    function boks(id, x, y, rolle) { bokser.push({ id: id, x: x, y: y, rolle: rolle }); }
    function strek(pkt, klasse) { linjer.push({ pkt: pkt, klasse: klasse || "" }); }

    // Anene, som en anetavle med fokus som nr. 1
    var nr = { 1: fokus };
    for (var k = 1; k <= G; k++) {
      var n = 1 << k, avstand = S * (1 << G) / n;
      for (var j = 0; j < n; j++) {
        var i = n + j, barn = nr[i >> 1];
        var x = (j - (n - 1) / 2) * avstand, y = -k * VH;
        if (!barn || !P[barn]) continue;
        var forelder = (i % 2 === 0) ? P[barn].far : P[barn].mor;
        if (forelder && P[forelder]) {
          nr[i] = forelder;
          boks(forelder, x, y, "ane");
          if (k === G && (P[forelder].far || P[forelder].mor)) strek([[x, y - BH / 2], [x, y - BH / 2 - 14]], "mer");
        } else if (!P[barn].skjult) {
          boks(null, x, y, "tom");
        }
      }
      // Streker fra hvert foreldrepar ned til barnet
      var nb = 1 << (k - 1), avstandB = S * (1 << G) / nb;
      for (var jb = 0; jb < nb; jb++) {
        var ib = nb + jb;
        if (!nr[ib]) continue;
        var xb = (jb - (nb - 1) / 2) * avstandB, yb = -(k - 1) * VH;
        var xf = xb - avstandB / 4, xm = xb + avstandB / 4, yp = -k * VH;
        var harF = nr[2 * ib], harM = nr[2 * ib + 1];
        if (!harF && !harM && P[nr[ib]].skjult) continue;
        strek([[xf + BW / 2, yp], [xm - BW / 2, yp]], harF && harM ? "" : "svak");
        strek([[xb, yp], [xb, yb - BH / 2]], harF || harM ? "" : "svak");
      }
    }

    // Søsken og ektefeller på samme rad
    var f = P[fokus];
    boks(fokus, 0, 0, "fokus");
    var sosken = [];
    if (f.far || f.mor) {
      [f.far, f.mor].forEach(function (forelder) {
        if (!forelder || !P[forelder]) return;
        (P[forelder].fam || []).forEach(function (fm) {
          var annen = fm[0];
          var sammePar = (forelder === f.far && annen === f.mor) || (forelder === f.mor && annen === f.far) ||
                         (!f.mor && forelder === f.far) || (!f.far && forelder === f.mor);
          if (!sammePar) return;
          fm[1].forEach(function (b) { if (b !== fokus && P[b] && sosken.indexOf(b) < 0) sosken.push(b); });
        });
      });
    }
    sosken.sort(function (a, b) { return (P[b].f || 0) - (P[a].f || 0); });
    sosken.forEach(function (s, i) { boks(s, -(i + 1) * S, 0, "sosken"); });
    if (sosken.length) {
      var ys = -BH / 2 - 26;
      strek([[-sosken.length * S, ys], [0, ys]]);
      sosken.forEach(function (s, i) { strek([[-(i + 1) * S, ys], [-(i + 1) * S, -BH / 2]]); });
      strek([[0, ys], [0, -BH / 2]]);
    }

    var fam = (f.fam || []).filter(function (fm) { return fm[0] ? P[fm[0]] : fm[1].length; });
    var barnX = 0;
    var antallBarn = fam.reduce(function (s, fm) { return s + fm[1].filter(function (b) { return P[b]; }).length; }, 0);
    var sisteEkt = fam.filter(function (fm) { return fm[0]; }).length;
    var senter = sisteEkt ? sisteEkt * S / 2 : 0;
    barnX = senter - (antallBarn - 1) * S / 2;
    var ektIndeks = 0;
    fam.forEach(function (fm, fi) {
      var ex = null;
      if (fm[0]) {
        ektIndeks++;
        ex = ektIndeks * S;
        boks(fm[0], ex, 0, "ektefelle");
        strek([[ex - S + BW / 2, 0], [ex - BW / 2, 0]], "par");
      }
      var barn = fm[1].filter(function (b) { return P[b]; });
      if (!barn.length) return;
      var fall = ex !== null ? ex - S / 2 : 0;
      var yb = VH - BH / 2 - 24 - fi * 6;
      var xs = barn.map(function (b, i) { return barnX + i * S; });
      barn.forEach(function (b, i) { boks(b, xs[i], VH, "barn"); strek([[xs[i], yb], [xs[i], VH - BH / 2]]); });
      strek([[Math.min(fall, xs[0]), yb], [Math.max(fall, xs[xs.length - 1]), yb]]);
      strek([[fall, ex !== null ? 0 : BH / 2], [fall, yb]]);
      barnX += barn.length * S;
    });

    // Grenser
    var x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    bokser.forEach(function (b) {
      x0 = Math.min(x0, b.x - BW / 2); x1 = Math.max(x1, b.x + BW / 2);
      y0 = Math.min(y0, b.y - BH / 2 - 16); y1 = Math.max(y1, b.y + BH / 2);
    });
    var M = 24;
    var svg = el("svg", {
      xmlns: NS, viewBox: [x0 - M, y0 - M, x1 - x0 + 2 * M, y1 - y0 + 2 * M].join(" "),
      role: "img", "aria-label": "Slektstre med " + (P[fokus].navn || "skjult person") + " i midten", "class": "tre-svg"
    });
    el("style", {}, svg).textContent =
      ".tre-svg text{font-family:Archivo,system-ui,sans-serif;pointer-events:none}" +
      ".tre-svg .navn{font-family:Newsreader,Georgia,serif;font-size:16px;fill:#2b3d4f;font-weight:500}" +
      ".tre-svg .aar{font-size:12px;fill:#5b7086}" +
      ".tre-svg .boks rect.kort{fill:#fff;stroke:#c3cfda;stroke-width:1}" +
      ".tre-svg .boks{cursor:pointer}" +
      ".tre-svg .boks:hover rect.kort{stroke:#2b3d4f;stroke-width:1.5}" +
      ".tre-svg .boks.fokus rect.kort{fill:#2b3d4f;stroke:#2b3d4f}" +
      ".tre-svg .boks.fokus .navn{fill:#fff}.tre-svg .boks.fokus .aar{fill:#c9d4de}" +
      ".tre-svg .boks.skjult{cursor:default}.tre-svg .boks.skjult rect.kort{fill:#f3f5f7;stroke:#dfe6ec}" +
      ".tre-svg .boks.skjult .navn{fill:#8a9aab;font-style:italic}" +
      ".tre-svg .boks.tom{cursor:default}.tre-svg .boks.tom rect.kort{fill:#fff;stroke:#9fb0bf;stroke-dasharray:3 3}" +
      ".tre-svg .boks.tom .navn{fill:#8a9aab;font-size:13px;font-family:Archivo,system-ui,sans-serif}" +
      ".tre-svg path{fill:none;stroke:#9fb0bf;stroke-width:1.5}" +
      ".tre-svg path.svak{stroke-dasharray:3 3}.tre-svg path.mer{stroke:#5b7086;stroke-width:2}" +
      ".tre-svg path.par{stroke:#5b7086;stroke-width:2}";

    var gl = el("g", {}, svg);
    linjer.forEach(function (l) {
      el("path", { d: "M" + l.pkt.map(function (p) { return p[0] + " " + p[1]; }).join(" L"), "class": l.klasse }, gl);
    });

    var defs = el("defs", {}, svg);
    var klipp = el("clipPath", { id: "tre-portrett" }, defs);
    el("rect", { x: 6, y: 6, width: BH - 12, height: BH - 12, rx: 3 }, klipp);
    var gb = el("g", {}, svg);
    bokser.forEach(function (b) {
      var p = b.id ? P[b.id] : null;
      var klasse = "boks " + b.rolle + (p && p.skjult ? " skjult" : "");
      var g = el("g", { "class": klasse, transform: "translate(" + (b.x - BW / 2) + "," + (b.y - BH / 2) + ")" }, gb);
      el("rect", { "class": "kort", width: BW, height: BH, rx: 3 }, g);
      if (!p) {
        el("text", { x: BW / 2, y: BH / 2 + 4, "text-anchor": "middle", "class": "navn" }, g).textContent = "Ukjent";
        return;
      }
      if (p.skjult) {
        el("text", { x: BW / 2, y: BH / 2 + 5, "text-anchor": "middle", "class": "navn" }, g).textContent = "Levende person";
        return;
      }
      g.__id = b.id;
      el("title", {}, g).textContent = p.navn + (p.aar ? ", " + p.aar : "") +
        (b.rolle === "fokus" ? ". Klikk for å åpne personsiden." : ". Klikk for å sette i midten.");
      var tx = 25;
      if (p.bilde) {
        el("rect", { x: 6, y: 6, width: BH - 12, height: BH - 12, rx: 3, fill: "#eef2f5" }, g);
        var bilde = el("image", { x: 6, y: 6, width: BH - 12, height: BH - 12, preserveAspectRatio: "xMidYMid slice",
                                  "clip-path": "url(#tre-portrett)" }, g);
        bilde.setAttribute("href", p.bilde);
        bilde.setAttributeNS("http://www.w3.org/1999/xlink", "xlink:href", p.bilde);
        tx = BH + 2;
        el("circle", { cx: BW - 11, cy: BH - 12, r: 5, fill: STATUS[p.status] || STATUS.ingen,
                       stroke: b.rolle === "fokus" ? "#fff" : "#c3cfda", "stroke-width": p.status === "ingen" ? 1 : 0 }, g);
      } else {
        el("circle", { cx: 13, cy: 17, r: 5, fill: STATUS[p.status] || STATUS.ingen,
                       stroke: b.rolle === "fokus" ? "#fff" : "#c3cfda", "stroke-width": p.status === "ingen" ? 1 : 0 }, g);
      }
      if (p.fortelling) el("circle", { cx: BW - 11, cy: 11, r: 3.5, fill: b.rolle === "fokus" ? "#fff" : "#2b3d4f" }, g);
      var linjer2 = delNavn(p.navn, BW - tx - 12, 16);
      var y = linjer2.length === 1 ? 23 : 19;
      linjer2.forEach(function (t, i) {
        el("text", { x: tx, y: y + i * 17, "class": "navn" }, g).textContent = t;
      });
      el("text", { x: tx, y: BH - 9, "class": "aar" }, g).textContent = p.aar || "";
    });

    gb.addEventListener("click", function (e) {
      var g = e.target.closest ? e.target.closest(".boks") : null;
      if (!g || !g.__id) return;
      if (g.classList.contains("fokus")) { if (valg.vedApne) valg.vedApne(P[g.__id]); }
      else if (valg.vedFokus) valg.vedFokus(g.__id);
    });

    mål.innerHTML = "";
    mål.appendChild(svg);
    return svg;
  }

  global.Tre = { tegn: tegn, STATUS: STATUS };
})(window);
