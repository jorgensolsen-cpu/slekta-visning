/*
 * zoom.js: zoom og panorering for et SVG, uten biblioteker.
 *
 *   var z = Zoom.lag(svg, { maks: 10 });
 *   z.inn(); z.ut(); z.nullstill(); z.vis(x, y, bredde)   // vis(): sentrer på et punkt
 *
 * Ctrl (eller Cmd) og musehjul zoomer mot pekeren, dra flytter, to fingre klyper.
 * Musehjulet alene ruller siden videre, så ingen blir fanget i diagrammet; da vises
 * et lite hint. På berøringsskjerm ruller én finger siden til man trykker
 * «Flytt og zoom». Et klikk som egentlig var et drag, slippes ikke gjennom, så
 * celler og bokser ikke åpnes ved et uhell. Den opprinnelige utsnittet lagres i
 * data-vb0, slik at nedlasting kan bruke hele bildet.
 */
(function (global) {
  "use strict";

  var beroring = global.matchMedia && global.matchMedia("(pointer: coarse)").matches;
  var aktiv = false;  // berøring: om én finger flytter diagrammet (huskes når diagrammet tegnes på nytt)
  var MAC = /Mac|iPhone|iPad/.test(navigator.platform || "");

  function hint(svg) {
    var forelder = svg.parentNode;
    if (!forelder) return null;
    var h = document.createElement("div");
    h.className = "zoom-hint ikke-trykk";
    h.setAttribute("aria-live", "polite");
    forelder.appendChild(h);
    return h;
  }

  function lag(svg, valg) {
    valg = valg || {};
    var maks = valg.maks || 10;
    var vb0 = svg.getAttribute("viewBox").split(/[\s,]+/).map(Number);
    // Fyll hele flaten: utvid utsnittet så det får samme form som elementet, i stedet for tomme kanter.
    var cw = svg.clientWidth, ch = svg.clientHeight;
    if (cw && ch) {
      var form = ch / cw;
      if (form > vb0[3] / vb0[2] * 1.02) {
        var nh = vb0[2] * form; vb0[1] -= (nh - vb0[3]) / 2; vb0[3] = nh;
      } else if (form < vb0[3] / vb0[2] / 1.02) {
        var nw = vb0[3] / form; vb0[0] -= (nw - vb0[2]) / 2; vb0[2] = nw;
      }
      svg.setAttribute("viewBox", vb0.join(" "));
    }
    svg.setAttribute("data-vb0", vb0.join(" "));
    var vb = vb0.slice();
    var h = hint(svg), tid = null;
    function visHint(tekst) {
      if (!h) return;
      h.textContent = tekst;
      h.classList.add("synlig");
      clearTimeout(tid);
      tid = setTimeout(function () { h.classList.remove("synlig"); }, 1600);
    }
    var bryter = null;
    function settBeroring() {
      svg.style.touchAction = aktiv ? "none" : "pan-y";
      if (bryter) {
        bryter.textContent = aktiv ? "Ferdig" : "Flytt og zoom";
        bryter.setAttribute("aria-pressed", String(aktiv));
      }
    }
    if (beroring && svg.parentNode) {
      bryter = document.createElement("button");
      bryter.type = "button";
      bryter.className = "zoom-bryter ikke-trykk";
      bryter.addEventListener("click", function () { aktiv = !aktiv; settBeroring(); });
      svg.parentNode.appendChild(bryter);
    }
    if (beroring) settBeroring(); else svg.style.touchAction = "none";

    function sett() {
      svg.setAttribute("viewBox", vb.join(" "));
      svg.classList.toggle("zoomet", vb[2] < vb0[2] * 0.98);
      if (valg.vedEndring) valg.vedEndring(vb0[2] / vb[2]);
    }

    function avgrens() {
      var w = Math.min(vb0[2], Math.max(vb0[2] / maks, vb[2]));
      var h = w * vb0[3] / vb0[2];
      var cx = vb[0] + vb[2] / 2, cy = vb[1] + vb[3] / 2;
      cx = Math.min(vb0[0] + vb0[2], Math.max(vb0[0], cx));
      cy = Math.min(vb0[1] + vb0[3], Math.max(vb0[1], cy));
      vb = [cx - w / 2, cy - h / 2, w, h];
    }

    function tilSvg(cx, cy) {
      var m = svg.getScreenCTM();
      if (!m) return { x: vb[0] + vb[2] / 2, y: vb[1] + vb[3] / 2 };
      var p = svg.createSVGPoint();
      p.x = cx; p.y = cy;
      return p.matrixTransform(m.inverse());
    }

    function skaler(f, px, py) {
      var w = Math.min(vb0[2], Math.max(vb0[2] / maks, vb[2] / f));
      f = vb[2] / w;
      vb = [px - (px - vb[0]) / f, py - (py - vb[1]) / f, w, w * vb0[3] / vb0[2]];
      avgrens(); sett();
    }

    function midt() { return { x: vb[0] + vb[2] / 2, y: vb[1] + vb[3] / 2 }; }

    svg.addEventListener("wheel", function (e) {
      if (!e.ctrlKey && !e.metaKey) {  // ctrlKey er også satt når man klyper på en styreplate
        visHint(MAC ? "Hold Cmd og rull for å zoome" : "Hold Ctrl og rull for å zoome");
        return;
      }
      e.preventDefault();
      var p = tilSvg(e.clientX, e.clientY);
      var d = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;
      skaler(Math.exp(-d * 0.0016), p.x, p.y);
    }, { passive: false });

    var pekere = {}, start = null, flyttet = false;

    function liste() { return Object.keys(pekere).map(function (k) { return pekere[k]; }); }

    function begynn() {
      var l = liste();
      if (l.length === 1) {
        start = { x: l[0].x, y: l[0].y, vb: vb.slice() };
      } else if (l.length === 2) {
        var mx = (l[0].x + l[1].x) / 2, my = (l[0].y + l[1].y) / 2;
        start = { d: Math.hypot(l[0].x - l[1].x, l[0].y - l[1].y), p: tilSvg(mx, my), mx: mx, my: my, vb: vb.slice() };
      } else {
        start = null;
      }
    }

    svg.addEventListener("pointerdown", function (e) {
      if (e.button !== undefined && e.button !== 0) return;
      if (e.pointerType === "touch" && beroring && !aktiv) return;  // la siden rulle
      pekere[e.pointerId] = { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY };
      if (liste().length === 1) flyttet = false;
      begynn();
    });

    svg.addEventListener("pointermove", function (e) {
      var pk = pekere[e.pointerId];
      if (!pk || !start) return;
      pk.x = e.clientX; pk.y = e.clientY;
      if (!flyttet && Math.hypot(pk.x - pk.x0, pk.y - pk.y0) > 5) {
        flyttet = true;
        try { svg.setPointerCapture(e.pointerId); } catch (_) {}
        svg.classList.add("drar");
      }
      if (!flyttet) return;
      var l = liste();
      var m = svg.getScreenCTM();
      if (!m) return;
      if (l.length === 1 && start.vb) {
        var skala = m.a;
        vb = start.vb.slice();
        vb[0] -= (pk.x - start.x) / skala;
        vb[1] -= (pk.y - start.y) / skala;
        avgrens(); sett();
      } else if (l.length === 2 && start.d) {
        var d = Math.hypot(l[0].x - l[1].x, l[0].y - l[1].y);
        var f = d / start.d;
        var w = Math.min(vb0[2], Math.max(vb0[2] / maks, start.vb[2] / f));
        var h = w * vb0[3] / vb0[2];
        var fx = (start.p.x - start.vb[0]) / start.vb[2], fy = (start.p.y - start.vb[1]) / start.vb[3];
        var mx = (l[0].x + l[1].x) / 2, my = (l[0].y + l[1].y) / 2;
        var px = svg.clientWidth || 1;
        var forskyvX = (mx - start.mx) * w / px, forskyvY = (my - start.my) * w / px;
        vb = [start.p.x - fx * w - forskyvX, start.p.y - fy * h - forskyvY, w, h];
        avgrens(); sett();
      }
    });

    function slipp(e) {
      if (!pekere[e.pointerId]) return;
      delete pekere[e.pointerId];
      svg.classList.remove("drar");
      begynn();
    }
    svg.addEventListener("pointerup", slipp);
    svg.addEventListener("pointercancel", slipp);
    svg.addEventListener("click", function (e) {
      if (flyttet) { e.stopPropagation(); e.preventDefault(); flyttet = false; }
    }, true);

    return {
      inn: function () { var p = midt(); skaler(1.5, p.x, p.y); },
      ut: function () { var p = midt(); skaler(1 / 1.5, p.x, p.y); },
      nullstill: function () { vb = vb0.slice(); sett(); },
      vis: function (x, y, bredde) {
        var w = Math.min(vb0[2], Math.max(vb0[2] / maks, bredde || vb[2]));
        var h = w * vb0[3] / vb0[2];
        vb = [x - w / 2, y - h / 2, w, h]; avgrens(); sett();
      }
    };
  }

  global.Zoom = { lag: lag };
})(window);
