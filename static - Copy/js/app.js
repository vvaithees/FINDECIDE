/* FINDECIDE interface layer: sidebar, page transitions, click ripples, accordions, counters,
   dashboard activity and the AI assistant. Plain JavaScript, no libraries. */
(() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const rm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const root = document.documentElement;
  const FD = JSON.parse(($("#fd-data") || {}).textContent || "{}");
  const mk = (t, c, x) => { const n = document.createElement(t); if (c) n.className = c; if (x) n.textContent = x; return n; };
  const inr = n => Math.round(n).toLocaleString("en-IN");

  /* ---------- sidebar ---------- */
  const side = $("#side"), ind = $("#ind"), menuBtn = $("#menu");
  const setMenu = o => { document.body.classList.toggle("menu-open", o); if (menuBtn) menuBtn.setAttribute("aria-expanded", o); if (o) { const a = $(".side-links a", side); if (a) a.focus(); } };
  $("#side-toggle").addEventListener("click", () => {
    const col = root.dataset.side === "collapsed";
    if (col) delete root.dataset.side; else root.dataset.side = "collapsed";
    try { localStorage.setItem("fd.side", col ? "open" : "collapsed"); } catch (_) {}
  });
  menuBtn.addEventListener("click", () => setMenu(!document.body.classList.contains("menu-open")));
  $("#scrim").addEventListener("click", () => setMenu(false));
  const act = $(".side-links a.on");
  if (ind && act) {   // the highlight slides from the previous page's item to this one
    const y = act.offsetTop; let from = y, seen = false;
    try { const p = sessionStorage.getItem("fd.indY"); if (p !== null) { from = +p; seen = true; } sessionStorage.setItem("fd.indY", y); } catch (_) {}
    ind.style.height = act.offsetHeight + "px"; ind.style.transition = "none";
    ind.style.transform = `translateY(${from}px)`; ind.style.opacity = seen ? 1 : 0;
    ind.getBoundingClientRect(); ind.style.transition = "";
    ind.style.transform = `translateY(${y}px)`; ind.style.opacity = 1;
  } else { try { sessionStorage.removeItem("fd.indY"); } catch (_) {} }

  /* ---------- smooth page transitions ---------- */
  document.addEventListener("click", e => {
    const a = e.target.closest("a[href]");
    if (!a || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || a.target) return;
    const u = new URL(a.href, location.href);
    if (u.origin !== location.origin || (u.pathname === location.pathname && u.search === location.search) || rm) return;
    e.preventDefault(); setMenu(false); root.classList.add("leaving");
    setTimeout(() => { location.href = u.href; }, 170);
  });
  addEventListener("pageshow", e => { if (e.persisted) root.classList.remove("leaving"); });

  /* ---------- click ripple on every clickable element ---------- */
  $$(".btn,.tile,.side-links a,.side-foot button,.acc-h,.chat-send,.chat-h button,.clear,.topbar button").forEach(n => n.classList.add("rip"));
  if (!rm) document.addEventListener("pointerdown", e => {
    const t = e.target.closest(".rip"); if (!t) return;
    const r = t.getBoundingClientRect(), d = Math.max(r.width, r.height) * 2, s = mk("span", "rp");
    s.style.cssText = `width:${d}px;height:${d}px;left:${e.clientX - r.left - d / 2}px;top:${e.clientY - r.top - d / 2}px`;
    t.append(s); s.addEventListener("animationend", () => s.remove());
  }, { passive: true });

  /* ---------- accordions: topics and subtopics ---------- */
  document.addEventListener("click", e => {
    const h = e.target.closest(".acc-h"); if (!h) return;
    const item = h.parentElement, grp = item.closest("[data-acc]"), open = !item.classList.contains("open");
    if (open && grp && grp.hasAttribute("data-single")) $$(".acc-item.open", grp).forEach(o => { o.classList.remove("open"); $(".acc-h", o).setAttribute("aria-expanded", "false"); });
    item.classList.toggle("open", open); h.setAttribute("aria-expanded", open);
    if (grp) $$(".acc-item", grp).forEach(o => o.classList.toggle("sel", open && o === item));
  });

  /* ---------- dashboard: real activity from this device only ---------- */
  const KEY = "fd.activity";
  const read = () => { try { return JSON.parse(localStorage.getItem(KEY) || "[]"); } catch (_) { return []; } };
  const write = a => { try { localStorage.setItem(KEY, JSON.stringify(a.slice(0, 30))); } catch (_) {} };
  document.addEventListener("fd:result", e => { const d = e.detail; if (d && d.slug) write([{ s: d.slug, l: d.label, v: d.level, t: Date.now() }, ...read()]); });

  const g = $("#greet");
  if (g) { const hr = new Date().getHours(); g.textContent = hr < 12 ? "Good morning" : hr < 17 ? "Good afternoon" : "Good evening"; }
  const rec = $("#recent");
  if (rec) {
    const a = read(), mods = FD.mods || {}, counts = {};
    a.forEach(x => counts[x.s] = (counts[x.s] || 0) + 1);
    $("#ov-total").dataset.count = a.length;
    $("#ov-last").textContent = a.length ? (mods[a[0].s] || a[0].s) : "None yet";
    $("#ov-label").textContent = a.length ? a[0].l : "No result yet";
    const mx = Math.max(1, ...Object.values(counts));
    $$("#usage .bar-row").forEach(r => { const n = counts[r.dataset.s] || 0; $("b", r).textContent = n; requestAnimationFrame(() => requestAnimationFrame(() => { $("i", r).style.width = (n / mx * 100) + "%"; })); });
    if (!a.length) rec.append(mk("li", "empty", "Nothing here yet. Run a tool and its result label will appear here. It stays on this device."));
    a.slice(0, 8).forEach((x, i) => {
      const li = mk("li"); li.style.setProperty("--i", i);
      li.append(mk("span", "", mods[x.s] || x.s), mk("em", "badge " + (x.v || ""), x.l),
        mk("time", "", new Date(x.t).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })));
      rec.append(li);
    });
    $("#clear-act").addEventListener("click", () => {
      write([]); $$("li", rec).forEach((li, i) => { li.style.transition = "opacity .3s,transform .3s"; li.style.transitionDelay = i * 40 + "ms"; li.style.opacity = 0; li.style.transform = "translateX(24px)"; });
      setTimeout(() => location.reload(), 520);
    });
  }

  /* ---------- scroll reveals and animated counters ---------- */
  function countTo(n, to) {
    if (rm) { n.textContent = inr(to); return; }
    const t0 = performance.now();
    (function f(t) { const p = Math.min((t - t0) / 900, 1); n.textContent = inr(to * (1 - Math.pow(1 - p, 3))); if (p < 1) requestAnimationFrame(f); })(t0);
  }
  const seen = new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting) return; seen.unobserve(e.target);
    if (e.target.matches(".stg")) e.target.classList.add("in"); else countTo(e.target, +e.target.dataset.count);
  }), { threshold: .2 });
  $$(".stg,[data-count]").forEach(n => seen.observe(n));

  /* ---------- AI assistant ---------- */
  const chat = $("#chat"), fab = $("#chat-fab"), log = $("#chat-log"), form = $("#chat-form"), inp = $("#chat-input");
  const sendBtn = $(".chat-send", form), chips = $("#chat-chips"), ROUTES = new Set(FD.routes || []);
  let hist = [], busy = false;
  try { hist = JSON.parse(sessionStorage.getItem("fd.chat") || "[]"); } catch (_) {}
  const save = () => { try { sessionStorage.setItem("fd.chat", JSON.stringify(hist.slice(-30))); } catch (_) {} };
  const rich = (node, text) => text.split(/(\*\*[^*]+\*\*|\[[^\]]+\]\(\/[^)\s]*\))/g).forEach(p => {
    let m;
    if ((m = p.match(/^\*\*([^*]+)\*\*$/))) node.append(mk("strong", "", m[1]));
    else if ((m = p.match(/^\[([^\]]+)\]\((\/[^)\s]*)\)$/)) && ROUTES.has(m[2])) { const a = mk("a", "chat-a", m[1]); a.href = m[2]; node.append(a); }
    else node.append(document.createTextNode(p));
  });
  const bubble = (role, text, o = {}) => {
    const d = mk("div", "msg " + role + (o.err ? " err" : "")); if (o.still) d.style.animation = "none";
    if (o.typing) { d.classList.add("typing"); for (let i = 0; i < 3; i++) d.append(mk("i")); } else rich(d, text);
    log.append(d); log.scrollTo({ top: log.scrollHeight, behavior: rm || o.still ? "auto" : "smooth" }); return d;
  };
  bubble("ai", "Hi! I can explain the four tools, their formulas and the basics, and take you to the right page. What would you like to know?", { still: true });
  hist.forEach(h => bubble(h.role === "user" ? "user" : "ai", h.content, { still: true }));
  if (hist.length) chips.classList.add("gone");

  const setOpen = o => {
    chat.classList.toggle("open", o); chat.classList.remove("min"); fab.classList.toggle("hide", o); fab.setAttribute("aria-expanded", o);
    if (o) setTimeout(() => { inp.focus(); log.scrollTop = log.scrollHeight; }, 300);
  };
  fab.addEventListener("click", () => setOpen(true));
  $("#chat-x").addEventListener("click", () => setOpen(false));
  $("#chat-min").addEventListener("click", () => chat.classList.toggle("min"));
  $(".chat-h").addEventListener("click", e => { if (chat.classList.contains("min") && !e.target.closest("button")) chat.classList.remove("min"); });
  document.addEventListener("keydown", e => { if (e.key !== "Escape") return; if (chat.classList.contains("open")) setOpen(false); setMenu(false); });

  async function ask(q) {
    q = q.trim(); if (!q || busy) return;
    busy = true; sendBtn.disabled = true; chips.classList.add("gone");
    hist.push({ role: "user", content: q }); bubble("user", q); save();
    const typing = bubble("ai", "", { typing: true });
    try {
      const r = await fetch("/api/chat", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ messages: hist.slice(-8), page: location.pathname }) });
      const j = await r.json().catch(() => ({}));
      typing.remove();
      if (r.ok && j.reply) { hist.push({ role: "assistant", content: j.reply }); bubble("ai", j.reply); }
      else { hist.pop(); bubble("ai", j.error || "Something went wrong. Please try again.", { err: true }); }
    } catch (_) { typing.remove(); hist.pop(); bubble("ai", "Could not reach the server. Is app.py running?", { err: true }); }
    busy = false; sendBtn.disabled = false; save(); inp.focus();
  }
  form.addEventListener("submit", e => { e.preventDefault(); const q = inp.value; inp.value = ""; ask(q); });
  ["How is EMI calculated?", "Which tool checks a suspicious message?", "Take me to the Goal Planner"].forEach(q => {
    const b = mk("button", "chat-chip rip", q); b.type = "button"; b.addEventListener("click", () => ask(q)); chips.append(b);
  });
})();
