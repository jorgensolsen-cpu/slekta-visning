/*
 * Viftediagram for slekt. Selvstendig komponent uten avhengigheter.
 *
 *   Vifte.tegn(element, data, valg)
 *
 * data = {
 *   rot: "I1",
 *   aner: { "1": "I1", "2": "I4", ... },        ahnentafel-nummer -> id
 *   personer: { "I1": { navn, kort, initialer, aar, sted, land, status, linje,
 *                        fortelling, url, skjult, nr: [..] } },
 *   senter: "Jørgens aner"                        tekst i midten når roten er skjult
 * }
 * valg = { generasjoner: 8, farge: "status" | "linje" | "land", navn: true,
 *          vedKlikk: (person) => {} }
 *
 * Returnerer SVG-elementet. Vifta spenner 270 grader: farssiden til venstre,
 * morssiden til høyre. Et tomt felt tegnes der en kjent ane mangler forelder.
 */
(function (global) {
  "use strict";

  var NS = "http://www.w3.org/2000/svg";
  var SPENN = 270;
  var START = -135;

  var FARGER = {
    status: {
      sjekket: "#27445c", sitert: "#5b7d98", "sekundær": "#a7bccd", ingen: "#e4eaef",
      skjult: "#f3f5f7"
    },
    linje: { olsen: "#3a6ea5", mathiassen: "#2f8f7f", stenmark: "#a6527a", skram: "#b5762b" },
    land: { Norge: "#3a6ea5", Sverige: "#b5762b", Danmark: "#a6527a", USA: "#2f8f7f", annet: "#2f8f7f", ukjent: "#e4eaef" }
  };
  var MORK = { sjekket: 1, sitert: 1 };

  var ETIKETTER = {
    status: [["sjekket", "Sjekket: primærkilde sett av oss"], ["sitert", "Sitert: kirkebok eller telling oppgitt"],
             ["sekundær", "Sekundær: andres tre, brev, bygdebok"], ["ingen", "Ingen kilde"]],
    linje: [["olsen", "Olsen"], ["mathiassen", "Mathiassen"], ["stenmark", "Stenmark"], ["skram", "Skram og Fredriksen"]],
    land: [["Norge", "Født i Norge"], ["Sverige", "Født i Sverige"], ["Danmark", "Født i Danmark"],
           ["annet", "Født i et annet land"], ["ukjent", "Fødeland ukjent"]]
  };

  function el(navn, attr, forelder) {
    var e = document.createElementNS(NS, navn);
    for (var k in attr) if (attr[k] !== undefined && attr[k] !== null) e.setAttribute(k, attr[k]);
    if (forelder) forelder.appendChild(e);
    return e;
  }

  function radier(gen) {
    // Indre ringer får plass til navn langs buen, ytre ringer til navn langs radien.
    var bredder = [0, 74, 70, 66, 112, 116, 104, 86, 70, 44, 34, 28, 24, 20, 18];
    var r = [62];
    for (var g = 1; g <= gen; g++) r.push(r[g - 1] + (bredder[g] || 18));
    return r;
  }

  function punkt(r, vinkel) {
    var a = (vinkel - 90) * Math.PI / 180;
    return [r * Math.cos(a), r * Math.sin(a)];
  }

  function sektor(r1, r2, a1, a2) {
    var p1 = punkt(r2, a1), p2 = punkt(r2, a2), p3 = punkt(r1, a2), p4 = punkt(r1, a1);
    var stor = a2 - a1 > 180 ? 1 : 0;
    return "M" + p1 + "A" + r2 + "," + r2 + " 0 " + stor + " 1 " + p2 +
           "L" + p3 + "A" + r1 + "," + r1 + " 0 " + stor + " 0 " + p4 + "Z";
  }

  function bue(r, a1, a2) {
    // Buen tegnes slik at teksten står rett vei: med klokka øverst, mot klokka nederst.
    var midt = (a1 + a2) / 2;
    var nede = Math.abs(midt) > 90;
    var p1 = punkt(r, nede ? a2 : a1), p2 = punkt(r, nede ? a1 : a2);
    return "M" + p1 + "A" + r + "," + r + " 0 0 " + (nede ? 0 : 1) + " " + p2;
  }

  function tekstbredde(tekst, str) { return tekst.length * str * 0.56; }

  function farge(p, modus) {
    if (!p || p.skjult) return FARGER.status.skjult;
    if (modus === "linje") return FARGER.linje[p.linje] || "#e4eaef";
    if (modus === "land") {
      var l = p.land || "ukjent";
      if (!FARGER.land[l]) l = "annet";
      return FARGER.land[l];
    }
    return FARGER.status[p.status] || FARGER.status.ingen;
  }

  function erMork(p, modus) {
    if (!p || p.skjult) return false;
    if (modus === "status") return !!MORK[p.status];
    if (modus === "land") return (p.land || "ukjent") !== "ukjent";
    return !!(p.linje && FARGER.linje[p.linje]);
  }

  function tegn(mål, data, valg) {
    valg = valg || {};
    var gen = valg.generasjoner || 8;
    var modus = valg.farge || "status";
    var visNavn = valg.navn !== false;
    var r = radier(gen);
    var R = r[gen] + 8;

    var svg = el("svg", {
      xmlns: NS, viewBox: [-R, -R, 2 * R, R + punkt(R, 135)[1] + 8].join(" "),
      role: "img", "aria-label": "Viftediagram over anene, " + gen + " generasjoner", "class": "vifte-svg"
    });
    el("style", {}, svg).textContent =
      ".vifte-svg text{font-family:Archivo,system-ui,sans-serif;pointer-events:none}" +
      ".vifte-svg .celle{stroke:#fff;stroke-width:1.5;cursor:pointer}" +
      ".vifte-svg .celle.tom{fill:#fff;stroke:#9fb0bf;stroke-width:1;stroke-dasharray:3 3;cursor:default}" +
      ".vifte-svg .celle.skjult{cursor:default}" +
      ".vifte-svg .celle.uthevet{stroke:#1d2b38;stroke-width:3}" +
      ".vifte-svg .implex{fill:none;stroke:#1d2b38;stroke-width:1.5;stroke-dasharray:1 2.5;pointer-events:none}";

    var g = el("g", {}, svg);
    var celler = {};

    function cellerFor(id) { return celler[id] || (celler[id] = []); }

    // Midten
    var rotP = data.personer[data.aner["1"]];
    var midt = el("circle", { r: r[0], "class": "celle" + (rotP && rotP.skjult ? " skjult" : ""),
                             fill: rotP && !rotP.skjult ? farge(rotP, modus) : "#eef2f5" }, g);
    if (rotP && !rotP.skjult) { midt.__p = rotP; midt.__n = 1; cellerFor(data.aner["1"]).push(midt); }
    var midtTekst = rotP && !rotP.skjult ? rotP.kort : (data.senter || "");
    var mt = el("text", { "text-anchor": "middle", y: 4, "font-size": 12, "font-weight": 600,
                          fill: rotP && !rotP.skjult && erMork(rotP, modus) ? "#fff" : "#1d2b38" }, g);
    mt.textContent = midtTekst;

    var implexNr = {};
    for (var id in data.personer) {
      var p = data.personer[id];
      if (p.nr && p.nr.length > 1) implexNr[id] = true;
    }

    for (var n = 2; n < Math.pow(2, gen + 1); n++) {
      var gg = Math.floor(Math.log2(n));
      if (gg > gen) break;
      var barnNr = Math.floor(n / 2);
      var pid = data.aner[String(n)];
      var finnesBarn = barnNr === 1 || data.aner[String(barnNr)];
      if (!pid && !finnesBarn) continue;
      var barnP = data.personer[data.aner[String(barnNr)]];
      if (!pid && barnP && barnP.skjult) continue;

      var i = n - Math.pow(2, gg);
      var span = SPENN / Math.pow(2, gg);
      var a1 = START + i * span, a2 = a1 + span;
      var r1 = r[gg - 1], r2 = r[gg];
      var person = pid ? data.personer[pid] : null;

      var sti = el("path", {
        d: sektor(r1, r2, a1, a2),
        "class": "celle" + (person ? (person.skjult ? " skjult" : "") : " tom"),
        fill: person ? farge(person, modus) : "#fff"
      }, g);
      sti.__p = person;
      sti.__n = n;
      if (person) cellerFor(pid).push(sti);

      if (person && implexNr[pid]) {
        el("path", { d: sektor(r1 + 2.5, r2 - 2.5, a1 + 0.15, a2 - 0.15), "class": "implex" }, g);
      }
      if (!person || !visNavn) continue;

      var mork = erMork(person, modus);
      var blekk = mork ? "#ffffff" : "#1d2b38";
      var bredde = r2 - r1;
      var rm = (r1 + r2) / 2;
      var bueLengde = rm * span * Math.PI / 180;
      var navn = person.skjult ? "" : person.kort;
      if (person.skjult) continue;

      // Merke for fortelling: liten prikk ytterst i feltet.
      if (person.fortelling) {
        var pp = punkt(r2 - 5, (a1 + a2) / 2);
        if (bueLengde > 8) el("circle", { cx: pp[0], cy: pp[1], r: 2.4, fill: mork ? "#fff" : "#27445c" }, g);
      }

      var deler = person.navn.split(" ");
      var fornavn = deler[0], etternavn = deler[deler.length - 1];
      var kandidater = [
        [person.kort].concat(person.aar ? [person.aar] : []),
        deler.length > 1 ? [fornavn, etternavn].concat(person.aar ? [person.aar] : []) : null,
        deler.length > 1 ? [fornavn, etternavn] : null,
        [person.kort], [fornavn], [person.initialer]
      ].filter(Boolean);
      var midtVinkel = (a1 + a2) / 2;

      if (gg <= 3 || bueLengde > bredde * 1.3) {
        // Langs buen.
        var str = gg === 1 ? 13 : gg <= 3 ? 12 : 11;
        var valgt = null;
        for (var c = 0; c < kandidater.length && !valgt; c++) {
          var kand = kandidater[c];
          var hoyde = kand.length * (str + 3);
          if (hoyde > bredde - 6) continue;
          var ok = kand.every(function (l) { return tekstbredde(l, str) < bueLengde - 10; });
          if (ok) valgt = kand;
        }
        if (!valgt) continue;
        var nede = Math.abs(midtVinkel) > 90;
        var steg = str + 3;
        var H = valgt.length * steg;
        valgt.forEach(function (l, k) {
          var erAar = person.aar && l === person.aar && k === valgt.length - 1;
          var rr = nede ? rm - H / 2 + (k + 1) * steg - 3 : rm + H / 2 - (k + 1) * steg + 3;
          var bid = "b" + n + "_" + k;
          el("path", { id: bid, d: bue(rr, a1 + 0.5, a2 - 0.5), fill: "none" }, g);
          var t = el("text", { "font-size": erAar ? str - 1.5 : str, fill: blekk, "font-weight": erAar ? 400 : 600 }, g);
          var tp = el("textPath", { href: "#" + bid, startOffset: "50%", "text-anchor": "middle" }, t);
          tp.textContent = l;
        });
      } else {
        // Langs radien.
        var str2 = Math.max(6.5, Math.min(11, (bueLengde - 2) / 1.25));
        var plass = bredde - 8;
        var valgt2 = null;
        for (var c2 = 0; c2 < kandidater.length && !valgt2; c2++) {
          var k2 = kandidater[c2];
          var s2 = Math.max(6.5, Math.min(11, (bueLengde - 2) / (k2.length * 1.25)));
          if (s2 < 6.5 || k2.length * s2 * 1.2 > bueLengde - 1) continue;
          if (k2.every(function (l) { return tekstbredde(l, s2) <= plass; })) { valgt2 = k2; str2 = s2; }
        }
        if (!valgt2) continue;
        var venstre = midtVinkel < 0;
        var rot = midtVinkel - 90 + (venstre ? 180 : 0);
        var pm = punkt(rm, midtVinkel);
        var grp = el("g", { transform: "translate(" + pm + ") rotate(" + rot + ")" }, g);
        var linjeH = str2 * 1.18;
        var y0 = -(valgt2.length - 1) * linjeH / 2 + str2 * 0.35;
        valgt2.forEach(function (l, k) {
          var erAar = person.aar && l === person.aar && k === valgt2.length - 1;
          var t1 = el("text", { "text-anchor": "middle", "font-size": erAar ? str2 - 1 : str2, fill: blekk,
                                "font-weight": erAar ? 400 : 600, y: y0 + k * linjeH }, grp);
          t1.textContent = l;
        });
      }
    }

    // Hover og klikk
    var tips = valg.tips;
    function vis(e) {
      var c = e.target;
      var p = c.__p;
      if (!p || p.skjult) return;
      (celler[p.id] || []).forEach(function (x) { x.classList.add("uthevet"); });
      if (tips) tips(p, e, c.__n);
    }
    function skjul(e) {
      var p = e.target.__p;
      if (p) (celler[p.id] || []).forEach(function (x) { x.classList.remove("uthevet"); });
      if (tips) tips(null, e);
    }
    g.addEventListener("mouseover", vis);
    g.addEventListener("mousemove", function (e) { if (e.target.__p && tips) tips(e.target.__p, e, e.target.__n); });
    g.addEventListener("mouseout", skjul);
    g.addEventListener("click", function (e) {
      var p = e.target.__p;
      if (p && !p.skjult && valg.vedKlikk) valg.vedKlikk(p);
    });

    mål.innerHTML = "";
    mål.appendChild(svg);
    return svg;
  }

  global.Vifte = { tegn: tegn, FARGER: FARGER, ETIKETTER: ETIKETTER };
})(window);
