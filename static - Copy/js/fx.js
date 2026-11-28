/* Cursor-reactive layer: a soft light that follows the pointer, floating particles with depth (parallax),
   and a gentle shift of the chart background. Touch screens have no cursor, so the light drifts on its own.
   Pauses when the tab is hidden. Does not animate when the visitor prefers reduced motion. */
(() => {
  const c = document.getElementById("fx"), bgc = document.getElementById("bg");
  if (!c) return;
  const cs = getComputedStyle(document.documentElement);
  const rgb = n => { let h = cs.getPropertyValue(n).trim().replace("#", ""); if (h.length === 3) h = h.replace(/./g, d => d + d); return [0, 2, 4].map(i => parseInt(h.substr(i, 2), 16)).join(","); };
  const A = rgb("--acc"), G = rgb("--gold");
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const fine = matchMedia("(hover: hover) and (pointer: fine)").matches;
  const x = c.getContext("2d");
  const m = { x: .5, y: .5, tx: .5, ty: .5 };
  let w, h, P = [], last = 0, raf = 0;

  function init() {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    w = innerWidth; h = innerHeight; c.width = w * dpr; c.height = h * dpr; x.setTransform(dpr, 0, 0, dpr, 0, 0);
    const n = Math.round(Math.min(w < 700 ? 28 : 70, w * h / 26000));
    P = Array.from({ length: n }, () => ({ x: Math.random(), y: Math.random(), z: .3 + Math.random() * .7, r: .8 + Math.random() * 1.8, s: 4e-5 + Math.random() * 8e-5, g: Math.random() < .25 }));
    if (still) frame(0);
  }

  function frame(dt) {
    const t = performance.now();
    if (fine) { m.tx = m.px ?? .5; m.ty = m.py ?? .5; } else { m.tx = .5 + .3 * Math.cos(t * .0004); m.ty = .5 + .25 * Math.sin(t * .0003); }
    m.x += (m.tx - m.x) * .06; m.y += (m.ty - m.y) * .06;
    const mx = m.x * w, my = m.y * h;
    x.clearRect(0, 0, w, h);
    let g = x.createRadialGradient(mx, my, 0, mx, my, 320); g.addColorStop(0, `rgba(${A},.12)`); g.addColorStop(1, `rgba(${A},0)`);
    x.fillStyle = g; x.fillRect(0, 0, w, h);
    g = x.createRadialGradient(mx, my, 0, mx, my, 120); g.addColorStop(0, `rgba(${G},.08)`); g.addColorStop(1, `rgba(${G},0)`);
    x.fillStyle = g; x.fillRect(0, 0, w, h);
    for (const p of P) {
      p.y -= p.s * p.z * dt; if (p.y < -.02) { p.y = 1.02; p.x = Math.random(); }
      const px = p.x * w - (m.x - .5) * 60 * p.z, py = p.y * h - (m.y - .5) * 40 * p.z;
      const d = Math.hypot(px - mx, py - my), near = d < 160 ? (1 - d / 160) : 0;
      x.fillStyle = `rgba(${p.g ? G : A},${.12 + .35 * p.z + .4 * near})`;
      x.beginPath(); x.arc(px, py, p.r * (1 + near), 0, 6.283); x.fill();
    }
    if (bgc && fine && !still) bgc.style.transform = `translate3d(${(.5 - m.x) * 16}px,${(.5 - m.y) * 10}px,0) scale(1.03)`;
  }

  function loop(ts) { frame(Math.min(ts - last, 50)); last = ts; raf = requestAnimationFrame(loop); }
  if (fine) addEventListener("pointermove", e => { m.px = e.clientX / w; m.py = e.clientY / h; }, { passive: true });
  addEventListener("resize", () => { cancelAnimationFrame(raf); init(); if (!still) { last = performance.now(); raf = requestAnimationFrame(loop); } });
  document.addEventListener("visibilitychange", () => { cancelAnimationFrame(raf); if (!document.hidden && !still) { last = performance.now(); raf = requestAnimationFrame(loop); } });
  init(); if (!still) { last = performance.now(); raf = requestAnimationFrame(loop); }
})();
