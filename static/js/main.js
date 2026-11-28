const $ = (s, r = document) => r.querySelector(s);
const rm = matchMedia("(prefers-reduced-motion: reduce)").matches;
const el = (t, c, x) => { const n = document.createElement(t); n.className = c || ""; n.textContent = x || ""; return n; };
const F = { inr: v => "₹" + Math.round(v).toLocaleString("en-IN"), pct: v => v.toFixed(1) + "%",
            mo: v => v.toFixed(1) + " months", num: v => String(Math.round(v)) };

function count(n, to, k) {
  if (rm) { n.textContent = F[k](to); return; }
  const t0 = performance.now();
  (function f(t) {
    const p = Math.min((t - t0) / 900, 1);
    n.textContent = F[k](to * (1 - Math.pow(1 - p, 3)));
    if (p < 1) requestAnimationFrame(f);
  })(t0);
}

function render(out, j) {
  out.innerHTML = "";
  const p = el("div", "panel"), lv = j.status.level;
  const badge = el("div", "badge " + lv, j.status.label);
  p.append(badge);
  const m = el("div", "meter " + lv), bar = document.createElement("i");
  m.append(bar); p.append(m, el("div", "mlab", j.pctlabel));
  if (j.words && j.words.length) { const c = el("div", "chips"); j.words.forEach(w => c.append(el("span", "", w))); p.append(c); }
  const g = el("div", "items");
  j.items.forEach(([l, v, k]) => { const c = el("div", "item"), n = el("b"); c.append(n, el("span", "", l)); g.append(c); count(n, v, k); });
  p.append(g);
  const ul = el("ul", "notes");
  j.notes.forEach(([c, t], i) => { const li = el("li", c); li.append(el("span", "", t)); li.style.animationDelay = (0.4 + i * 0.25) + "s"; ul.append(li); });
  p.append(ul);
  out.append(p);
  requestAnimationFrame(() => { bar.style.width = j.pct + "%"; });
  if (j.series) chart(p, j);
  out.scrollIntoView({ behavior: rm ? "auto" : "smooth", block: "nearest" });
}

function chart(p, j) {
  const ns = "http://www.w3.org/2000/svg", s = document.createElementNS(ns, "svg");
  s.setAttribute("viewBox", "0 0 600 180"); s.setAttribute("class", "chart");
  const mx = Math.max(...j.series, j.target), y = v => 170 - v / mx * 160;
  const pts = j.series.map((v, i) => `${10 + i * 580 / (j.series.length - 1)},${y(v)}`).join(" ");
  const t = document.createElementNS(ns, "line"), l = document.createElementNS(ns, "polyline");
  [["x1", 10], ["x2", 590], ["y1", y(j.target)], ["y2", y(j.target)], ["class", "tgt"]].forEach(([a, b]) => t.setAttribute(a, b));
  l.setAttribute("points", pts); l.setAttribute("class", "ln");
  s.append(t, l); p.append(s);
  const L = l.getTotalLength();
  l.style.strokeDasharray = L; l.style.strokeDashoffset = rm ? 0 : L;
  requestAnimationFrame(() => requestAnimationFrame(() => { l.style.strokeDashoffset = 0; }));
}

const form = $("form[data-api]");
if (form) {
  const out = $("#out"), btn = $("button[type=submit]", form), ph = out.innerHTML;
  const clear = () => form.querySelectorAll(".err").forEach(n => n.textContent = "");
  form.addEventListener("submit", async e => {
    e.preventDefault(); clear(); btn.classList.add("load");
    let state = "bad";
    try {
      const r = await fetch(form.dataset.api, { method: "POST", headers: { "Content-Type": "application/json" },
                                                body: JSON.stringify(Object.fromEntries(new FormData(form))) });
      const j = await r.json();
      if (j.errors) { for (const k in j.errors) { const n = $(`[data-err="${k}"]`); if (n) n.textContent = j.errors[k]; } }
      else { render(out, j); state = "ok"; document.dispatchEvent(new CustomEvent("fd:result", { detail: { slug: document.body.dataset.slug, label: j.status.label, level: j.status.level } })); }
    } catch (_) { out.textContent = "Could not reach the server. Is app.py running?"; }
    btn.classList.remove("load"); btn.classList.add(state);
    setTimeout(() => btn.classList.remove(state), 1400);
  });
  form.addEventListener("reset", () => { clear(); out.innerHTML = ph; });
}

const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }), { threshold: .2 });
document.querySelectorAll(".rv").forEach(n => io.observe(n));
