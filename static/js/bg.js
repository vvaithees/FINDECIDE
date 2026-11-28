/* Animated finance background. Runs on EVERY page.
   Shared layers : gradient + glow, moving grid, trend lines, scrolling candlestick chart with
                   moving average and volume bars, rotating donut charts, floating money symbols.
   Module layer  : an extra overlay per page (data-bg = home | purchase | loans | scam | goals).
   Colours come from the CSS variables at the top of style.css. */
(() => {
  const c = document.getElementById("bg");
  if (!c) return;
  const cs = getComputedStyle(document.documentElement);
  const v = n => cs.getPropertyValue(n).trim();
  const rgb = n => { let h = v(n).replace("#", ""); if (h.length === 3) h = h.replace(/./g, d => d + d); return [0, 2, 4].map(i => parseInt(h.substr(i, 2), 16)).join(","); };
  const A = rgb("--acc"), G = rgb("--gold"), K = rgb("--ink"), D = rgb("--down"), BG1 = v("--bg"), BG2 = v("--bg2");
  const x = c.getContext("2d"), mode = document.body.dataset.bg || "home";
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const R = (a, b) => a + Math.random() * (b - a);
  const clamp = (n, a, b) => Math.min(b, Math.max(a, n));
  const CS = 22;                       // candle spacing in px
  let w, h, t = 0, off = 0, loff = 0, goff = 0, candles = [], lines = [], glyphs = [], dpr = 1;

  const candle = (p) => { const o = p, cl = clamp(p + R(-.14, .14) + (.5 - p) * .05, .05, .95);
    return { o, c: cl, hi: Math.max(o, cl) + R(0, .06), lo: Math.min(o, cl) - R(0, .06), vol: R(.15, 1) }; };
  const nextCandle = () => candle(candles.length ? candles[candles.length - 1].c : .5);
  const lineStep = (p) => clamp(p + R(-.045, .045), .08, .92);

  function init() {
    dpr = Math.min(devicePixelRatio || 1, 2);
    w = innerWidth; h = innerHeight;
    c.width = w * dpr; c.height = h * dpr; x.setTransform(dpr, 0, 0, dpr, 0, 0);
    candles = []; for (let i = 0; i < Math.ceil(w / CS) + 4; i++) candles.push(nextCandle());
    lines = [0, 1].map(k => { let p = .5 + k * .1; return Array.from({ length: Math.ceil(w / 12) + 4 }, () => p = lineStep(p)); });
    glyphs = Array.from({ length: Math.max(10, Math.round(w / 70)) }, () => newGlyph(true));
    if (mode === "purchase") ov.p = Array.from({ length: Math.ceil(w / 44) + 3 }, () => [R(.35, .6), R(.15, .4)]);
    if (still) frame();
  }

  function newGlyph(spread) {
    return { x: R(0, w), y: spread ? R(0, h) : h + 30, s: R(16, 34), vy: R(.2, .6), ch: ["₹", "%", "$", "€", "▲", "₹", "+", "£"][Math.floor(R(0, 8))],
             ph: R(0, 6.28), gold: Math.random() < .4 };
  }

  const ov = {};   // per-module state

  function base() {
    const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, BG1); g.addColorStop(1, BG2);
    x.fillStyle = g; x.fillRect(0, 0, w, h);
    let r = x.createRadialGradient(w * .85, h * .1, 0, w * .85, h * .1, w * .5); r.addColorStop(0, `rgba(${A},.10)`); r.addColorStop(1, `rgba(${A},0)`);
    x.fillStyle = r; x.fillRect(0, 0, w, h);
    r = x.createRadialGradient(w * .05, h * .95, 0, w * .05, h * .95, w * .45); r.addColorStop(0, `rgba(${G},.08)`); r.addColorStop(1, `rgba(${G},0)`);
    x.fillStyle = r; x.fillRect(0, 0, w, h);
    // moving grid
    x.strokeStyle = `rgba(${K},.045)`; x.lineWidth = 1; x.beginPath();
    const gx = goff % 56; for (let i = -gx; i < w; i += 56) { x.moveTo(i, 0); x.lineTo(i, h); }
    for (let j = 0; j < h; j += 56) { x.moveTo(0, j); x.lineTo(w, j); }
    x.stroke();
  }

  function trendLines() {
    lines.forEach((a, k) => {
      const top = h * .08, span = h * .42;
      x.beginPath(); a.forEach((p, i) => { const X = i * 12 - loff * (k ? .7 : 1), Y = top + (1 - p) * span; i ? x.lineTo(X, Y) : x.moveTo(X, Y); });
      x.strokeStyle = k ? `rgba(${G},.28)` : `rgba(${A},.5)`; x.lineWidth = k ? 1.4 : 2.2; x.stroke();
      if (!k) { x.lineTo(w + 24, top + span); x.lineTo(-12, top + span); x.fillStyle = `rgba(${A},.05)`; x.fill(); }
    });
  }

  function candlesLayer() {
    const top = h * .58, bh = h * .26, vb = h * .95;
    const Y = p => top + (1 - p) * bh;
    // volume bars
    candles.forEach((q, i) => { const X = i * CS - off; x.fillStyle = q.c >= q.o ? `rgba(${A},.10)` : `rgba(${D},.10)`; x.fillRect(X, vb - q.vol * h * .08, 12, q.vol * h * .08); });
    // candles
    candles.forEach((q, i) => {
      const X = i * CS - off, up = q.c >= q.o, col = up ? A : D;
      x.strokeStyle = `rgba(${col},.28)`; x.lineWidth = 1.2; x.beginPath(); x.moveTo(X + 6, Y(q.hi)); x.lineTo(X + 6, Y(q.lo)); x.stroke();
      x.fillStyle = `rgba(${col},${up ? .24 : .2})`; const y1 = Y(Math.max(q.o, q.c)), hh = Math.max(2, Math.abs(Y(q.o) - Y(q.c)));
      x.fillRect(X, y1, 12, hh);
    });
    // moving average
    x.beginPath(); candles.forEach((_, i) => { if (i < 6) return; let s = 0; for (let j = 0; j < 6; j++) s += candles[i - j].c; const X = i * CS - off + 6, y = Y(s / 6); i === 6 ? x.moveTo(X, y) : x.lineTo(X, y); });
    x.strokeStyle = `rgba(${G},.42)`; x.lineWidth = 2; x.stroke();
  }

  function donut(cx, cy, r, parts, rot) {
    let a = rot; x.lineWidth = r * .34;
    parts.forEach(([f, col, al]) => { x.beginPath(); x.arc(cx, cy, r, a, a + f * 6.283 - .05); x.strokeStyle = `rgba(${col},${al})`; x.stroke(); a += f * 6.283; });
  }
  function donuts() {
    const s = Math.min(w, h) / 9;
    donut(w * .9, h * .3, s * 1.1, [[.4, A, .22], [.25, G, .2], [.2, K, .1], [.15, D, .18]], t * .004);
    donut(w * .06, h * .78, s * .9, [[.5, G, .2], [.3, A, .2], [.2, K, .1]], -t * .003);
    // mini histogram top-left
    const bx = w * .03, by = h * .38; for (let i = 0; i < 9; i++) { const hh = (.4 + .6 * Math.abs(Math.sin(i * .9 + t * .015))) * s * 1.1; x.fillStyle = `rgba(${A},.14)`; x.fillRect(bx + i * 12, by - hh, 8, hh); }
  }

  function symbols() {
    x.textAlign = "center";
    glyphs.forEach((q, i) => {
      q.y -= q.vy; q.x += Math.sin(t * .01 + q.ph) * .25;
      const life = clamp(1 - Math.abs((q.y / h) - .5) * 1.4, 0, 1);
      if (q.y < -40) glyphs[i] = newGlyph(false);
      x.font = `500 ${q.s}px "IBM Plex Mono",monospace`; x.fillStyle = `rgba(${q.gold ? G : A},${.04 + life * .16})`; x.fillText(q.ch, q.x, q.y);
    });
  }

  // ---- per-module overlays (kept light so forms stay readable) ----
  function overlay() {
    if (mode === "purchase") {
      const P = ov.p || (ov.p = []); ov.o = (ov.o || 0) + .4;
      if (ov.o >= 44) { ov.o = 0; P.shift(); P.push([R(.35, .6), R(.15, .4)]); }
      P.forEach(([a, b], i) => { const gx = i * 44 - ov.o;
        x.fillStyle = `rgba(${G},.12)`; x.fillRect(gx, h - a * h * .5, 14, a * h * .5);
        x.fillStyle = `rgba(${A},.16)`; x.fillRect(gx + 17, h - b * h * .5, 14, b * h * .5); });
      x.setLineDash([6, 6]); x.strokeStyle = `rgba(${G},.35)`; x.lineWidth = 1.2; x.beginPath(); x.moveTo(0, h * .62); x.lineTo(w, h * .62); x.stroke(); x.setLineDash([]);
    }
    if (mode === "loans") {
      const n = 26, bw = w / n, sw = (t * .04) % n, tot = h * .38;
      for (let i = 0; i < n; i++) {
        const it = tot * (.65 * (1 - i / n) + .08), pr = tot - it, g = Math.max(0, 1 - Math.abs(i - sw) / 3), y0 = h - 24;
        x.fillStyle = `rgba(${G},.1)`; x.fillRect(i * bw + 4, y0 - tot, bw - 8, it);
        x.fillStyle = `rgba(${A},${.07 + .24 * g})`; x.fillRect(i * bw + 4, y0 - pr, bw - 8, pr);
      }
    }
    if (mode === "scam") {
      const s = 30;
      for (let i = 0; i < w / s; i++) for (let j = 0; j < h / s; j++) {
        const q = (Math.sin(i * 1.7 + t * .02) + Math.sin(j * 2.3 - t * .017) + Math.sin((i + j) * .9 + t * .011)) / 3;
        if (q > .55) x.fillStyle = `rgba(${D},${(q - .4) * .45})`; else if (q > .1) x.fillStyle = `rgba(${A},${q * .07})`; else continue;
        x.fillRect(i * s + 2, j * s + 2, s - 4, s - 4);
      }
      const sy = (t * 2) % h; const g = x.createLinearGradient(0, sy - 40, 0, sy); g.addColorStop(0, `rgba(${A},0)`); g.addColorStop(1, `rgba(${A},.22)`);
      x.fillStyle = g; x.fillRect(0, sy - 40, w, 40); x.fillStyle = `rgba(${A},.5)`; x.fillRect(0, sy, w, 2);
    }
    if (mode === "goals") {
      const N = 60, n = Math.floor(Math.min(((t * .4) % 140) / 100, 1) * N), P = i => { const f = i / N; return [f * w, h * .9 - Math.pow(f, 1.5) * h * .55, 6 + f * h * .08]; };
      x.beginPath(); for (let i = 0; i <= n; i++) { const [X, Y, b] = P(i); i ? x.lineTo(X, Y - b) : x.moveTo(X, Y - b); }
      for (let i = n; i >= 0; i--) { const [X, Y, b] = P(i); x.lineTo(X, Y + b); } x.fillStyle = `rgba(${G},.09)`; x.fill();
      x.beginPath(); for (let i = 0; i <= n; i++) { const [X, Y] = P(i); i ? x.lineTo(X, Y) : x.moveTo(X, Y); } x.strokeStyle = `rgba(${G},.6)`; x.lineWidth = 2.5; x.stroke();
      x.setLineDash([6, 6]); x.strokeStyle = `rgba(${A},.35)`; x.lineWidth = 1; x.beginPath(); x.moveTo(0, h * .3); x.lineTo(w, h * .3); x.stroke(); x.setLineDash([]);
    }
  }

  function frame() {
    base(); trendLines(); donuts(); candlesLayer(); overlay(); symbols();
  }

  function tick() {
    t++; goff += .15; loff += .35; off += .5;
    if (loff >= 12) { loff -= 12; lines.forEach(a => { a.shift(); a.push(lineStep(a[a.length - 1])); }); }
    if (off >= CS) { off -= CS; candles.shift(); candles.push(nextCandle()); }
    frame(); requestAnimationFrame(tick);
  }

  addEventListener("resize", init);
  init();
  if (!still) tick();
})();
