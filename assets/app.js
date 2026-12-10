// Shared behaviour: nav, theme, expand/collapse all, ER diagram renderer.
(function () {
  const PAGES = [
    ["index.html", "Home"],
    ["normalization.html", "Normalization"],
    ["er.html", "ER Diagrams"],
    ["eer.html", "EER (Ch 13)"],
    ["algebra.html", "Relational Algebra"],
    ["sql.html", "SQL"],
    ["dba.html", "DA vs DBA"],
    ["denorm.html", "Denormalization"],
    ["methodology.html", "Methodology"],
    ["web.html", "Web & DBMS"],
    ["oodbms.html", "OODBMS & UML"],
    ["plsql.html", "PL/SQL"],
    ["background.html", "Background"],
    ["cheatsheet.html", "Cheat Sheet"],
  ];

  function buildHeader() {
    const here = location.pathname.split("/").pop() || "index.html";
    const h = document.createElement("header");
    h.className = "top";
    h.innerHTML =
      '<div class="bar"><a class="brand" href="index.html">CS 5332 Final — Worked Examples</a>' +
      '<button id="openAll">Show all answers</button><button id="closeAll">Hide all (quiz)</button>' +
      '<button id="theme" title="Toggle theme">◐</button></div>' +
      '<nav class="pages">' +
      PAGES.map(([f, t]) => `<a href="${f}"${f === here ? ' class="on"' : ""}>${t}</a>`).join("") +
      "</nav>";
    document.body.prepend(h);
    document.getElementById("openAll").onclick = () =>
      document.querySelectorAll("main details").forEach((d) => (d.open = true));
    document.getElementById("closeAll").onclick = () =>
      document.querySelectorAll("main details").forEach((d) => (d.open = false));
    document.getElementById("theme").onclick = () => {
      const cur = document.documentElement.getAttribute("data-theme");
      const dark = cur ? cur === "dark" : matchMedia("(prefers-color-scheme: dark)").matches;
      const next = dark ? "light" : "dark";
      document.documentElement.setAttribute("data-theme", next);
      try { localStorage.setItem("theme", next); } catch (e) {}
    };
  }
  try {
    const t = localStorage.getItem("theme");
    if (t) document.documentElement.setAttribute("data-theme", t);
  } catch (e) {}

  // ---------- ER diagram renderer (crow's-foot) ----------
  // spec: {w,h, entities:[{id,x,y,w,title,attrs:[[name,'pk'|'fk'|'pkfk'|''],...]}],
  //        rels:[{a,b,as,bs,ao,bo,ae,be,label,lx,ly}]}
  // sides: l r t b ; offsets 0..1 along side ; ends: '1' '0..1' '1..*' '0..*' 'many' 'one'
  const NS = "http://www.w3.org/2000/svg";
  const ROW = 18, HEAD = 26;
  function el(tag, attrs, parent) {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  function boxH(en) { return HEAD + 8 + ROW * en.attrs.length; }
  function anchor(en, side, off) {
    const w = en.w || 170, h = boxH(en);
    off = off == null ? 0.5 : off;
    if (side === "l") return { x: en.x, y: en.y + h * off, dx: -1, dy: 0 };
    if (side === "r") return { x: en.x + w, y: en.y + h * off, dx: 1, dy: 0 };
    if (side === "t") return { x: en.x + w * off, y: en.y, dx: 0, dy: -1 };
    return { x: en.x + w * off, y: en.y + h, dx: 0, dy: 1 };
  }
  function marker(g, p, end) {
    const px = -p.dy, py = p.dx; // perpendicular
    const at = (d) => ({ x: p.x + p.dx * d, y: p.y + p.dy * d });
    const bar = (d) => { const c = at(d); el("line", { x1: c.x + px * 7, y1: c.y + py * 7, x2: c.x - px * 7, y2: c.y - py * 7, class: "erl" }, g); };
    const circ = (d) => { const c = at(d); el("circle", { cx: c.x, cy: c.y, r: 5, class: "erc" }, g); };
    const crow = () => { const tip = at(14); [-8, 0, 8].forEach((o) => el("line", { x1: tip.x, y1: tip.y, x2: p.x + px * o, y2: p.y + py * o, class: "erl" }, g)); };
    if (end === "1") { bar(8); bar(14); }
    else if (end === "one") { bar(10); }
    else if (end === "0..1") { bar(10); circ(22); }
    else if (end === "1..*") { crow(); bar(20); }
    else if (end === "0..*") { crow(); circ(24); }
    else if (end === "many") { crow(); }
  }
  function drawERD(host, spec) {
    const svg = el("svg", { viewBox: `0 0 ${spec.w} ${spec.h}`, width: spec.w, style: "max-width:100%;height:auto", role: "img" });
    const st = el("style", {}, svg);
    st.textContent =
      ".erb{fill:var(--panel);stroke:var(--ink);stroke-width:1.3}.erh{fill:var(--code);stroke:var(--ink);stroke-width:1.3}" +
      ".ert{fill:var(--ink);font:600 13px system-ui,sans-serif}.era{fill:var(--ink);font:12.5px system-ui,sans-serif}" +
      ".erpk{fill:var(--pk);font:600 12.5px system-ui,sans-serif;text-decoration:underline}.erfk{fill:var(--fk);font:12.5px system-ui,sans-serif}" +
      ".erl{stroke:var(--ink);stroke-width:1.3;fill:none}.erc{stroke:var(--ink);stroke-width:1.3;fill:var(--panel)}" +
      ".erlab{fill:var(--muted);font:italic 12px system-ui,sans-serif}.erdash{stroke-dasharray:5 4}";
    const ents = {};
    spec.entities.forEach((e) => (ents[e.id] = e));
    const gl = el("g", {}, svg);
    (spec.rels || []).forEach((r) => {
      const A = anchor(ents[r.a], r.as, r.ao), B = anchor(ents[r.b], r.bs, r.bo);
      const a1 = { x: A.x + A.dx * 26, y: A.y + A.dy * 26 }, b1 = { x: B.x + B.dx * 26, y: B.y + B.dy * 26 };
      let d = `M${A.x},${A.y} L${a1.x},${a1.y} `;
      const horizA = A.dx !== 0, horizB = B.dx !== 0;
      if (horizA && horizB) { const mx = (a1.x + b1.x) / 2; d += `L${mx},${a1.y} L${mx},${b1.y} `; }
      else if (!horizA && !horizB) { const my = (a1.y + b1.y) / 2; d += `L${a1.x},${my} L${b1.x},${my} `; }
      else if (horizA) { d += `L${b1.x},${a1.y} `; }
      else { d += `L${a1.x},${b1.y} `; }
      d += `L${b1.x},${b1.y} L${B.x},${B.y}`;
      el("path", { d, class: "erl" + (r.dash ? " erdash" : "") }, gl);
      marker(gl, A, r.ae); marker(gl, B, r.be);
      if (r.label) {
        const t = el("text", { x: r.lx != null ? r.lx : (A.x + B.x) / 2, y: r.ly != null ? r.ly : (A.y + B.y) / 2 - 6, class: "erlab", "text-anchor": "middle" }, gl);
        t.textContent = r.label;
      }
      if (r.at) r.at.forEach(([txt, x, y]) => { const t = el("text", { x, y, class: "erlab" }, gl); t.textContent = txt; });
    });
    spec.entities.forEach((e) => {
      const w = e.w || 170, h = boxH(e);
      el("rect", { x: e.x, y: e.y, width: w, height: h, rx: e.weak ? 10 : 3, class: "erb" }, svg);
      el("rect", { x: e.x, y: e.y, width: w, height: HEAD, rx: e.weak ? 10 : 3, class: "erh" }, svg);
      const t = el("text", { x: e.x + w / 2, y: e.y + 17, class: "ert", "text-anchor": "middle" }, svg);
      t.textContent = e.title;
      e.attrs.forEach(([n, k], i) => {
        const y = e.y + HEAD + 16 + i * ROW;
        const tx = el("text", { x: e.x + 8, y, class: k && k.includes("pk") ? "erpk" : k === "fk" ? "erfk" : "era" }, svg);
        tx.textContent = n + (k && k.includes("fk") ? " (FK)" : "");
      });
    });
    host.appendChild(svg);
  }
  window.ERD = { draw: drawERD };

  document.addEventListener("DOMContentLoaded", () => {
    buildHeader();
    document.querySelectorAll("[data-erd]").forEach((n) => {
      const spec = window.ERDS && window.ERDS[n.getAttribute("data-erd")];
      if (spec) drawERD(n, spec);
    });
  });
})();
