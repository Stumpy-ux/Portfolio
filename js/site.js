{
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const two = n => String(n).padStart(2, '0');
const SS = 2;   // card supersampling factor; must match --k on .card in site.css
const RM = matchMedia('(prefers-reduced-motion: reduce)');
const DESK = matchMedia('(min-width: 1200px)');
const track = $('#main'), nav = $('#nav');
let site, projects = [], screens = [], orbits = [];

async function boot() {
  try {
    site = await fetch('content/site.json', { cache: 'no-cache' }).then(r => r.json());
    projects = await Promise.all(site.projects.map(s => fetch(`content/projects/${s}.json`, { cache: 'no-cache' }).then(r => r.json())));
  } catch (e) {
    track.innerHTML = '<p class="screen">The portfolio content could not load. Please refresh the page.</p>';
    return;
  }
  build();
}

/* ---------- screens ---------- */
function build() {
  screens = [{ id: 'home', s: '00', l: 'Home', crumb: '00 — Home' }];
  projects.forEach((p, i) => screens.push({ id: 'cs-' + p.slug, s: two(screens.length), l: p.nav, crumb: 'Case study ' + (i + 1), p, i }));
  // shown only while there is a single case study; disappears once the second is added
  if (projects.length < 2) screens.push({ id: 'next', s: two(screens.length), l: 'Coming soon', crumb: two(screens.length) + ' — Case study 2' });
  screens.push({ id: 'cv', s: 'CV', l: 'CV', crumb: two(screens.length) + ' — CV' });
  screens.push({ id: 'contact', s: 'In', l: 'LinkedIn', crumb: two(screens.length) + ' — LinkedIn & contact' });

  track.innerHTML = screens.map(sc => `<section class="screen" id="${sc.id}" aria-label="${esc(sc.l)}">${screenHTML(sc)}</section>`).join('');
  // screen reader support: each screen's heading can take focus when that screen is chosen, and a quiet live region says where you are
  track.querySelectorAll('.screen').forEach(scr => { const h = scr.querySelector('h1, h2'); if (h) h.tabIndex = -1; });
  nav.innerHTML = `<button class="pill" type="button" data-go="prev" aria-label="Previous screen">←</button>` +
    screens.map((sc, k) => `<button class="pill" type="button" data-go="${k}" aria-label="${esc(sc.l === sc.s ? sc.l : sc.s + ', ' + sc.l)}"><span class="s">${esc(sc.s)}</span><span class="l">${esc(sc.l)}</span></button>`).join('') +
    `<button class="pill" type="button" data-go="next" aria-label="Next screen">→</button>`;
  orbits = [...document.querySelectorAll('.cs')].map(el => setupOrbit(el, projects[+el.dataset.p]));
  track.querySelectorAll('.screen').forEach(scr => watchMore(scr));
  orbits.forEach(o => watchMore(o.sheet));
  setActive(0);
  buildText();
}

function screenHTML(sc) {
  if (sc.id === 'home') return `<div class="home wrap">
      <img class="portrait" src="${esc(site.portrait.src)}" alt="${esc(site.portrait.alt)}">
      <div><span class="crumb">${esc(sc.crumb)}</span><h1>${esc(site.name)}</h1><p class="tag">${esc(site.tagline)}</p>
      <p class="intro">${esc(site.intro)}</p><p class="hint"><span class="m">SWIPE →</span><span class="d">SCROLL →</span></p></div></div>`;
  if (sc.p) {
    const p = sc.p;
    return `<div class="cs" data-p="${sc.i}">
      <div><span class="crumb">${esc(sc.crumb)}</span><h2>${esc(p.title)}</h2>${p.for ? `<p class="for">${esc(p.for)}</p>` : ''}
      ${p.facts ? `<dl class="facts facts-bar">${factItems(p.facts)}</dl>
      <details class="pf"><summary>Project details</summary><dl class="facts">${factItems(p.facts)}</dl></details>` : `<p class="meta">${esc(p.team)} · ${esc(p.dates)}</p>`}
      <div class="cue"><p class="help"><span class="m">Tap a card to explore.</span><span class="d">Select a card to explore.</span></p><p class="disc-top">${esc(p.disclaimer)}</p></div></div>
      <div class="stage" role="group" aria-label="${esc(p.title)} stages">
        ${p.stages.map((s, j) => `<button class="card" type="button" data-i="${j}" aria-expanded="false" aria-controls="sheet-${sc.i}"><span class="sr-only">Stage </span><span class="n">${two(j + 1)}</span><span class="sr-only">, </span><span class="t">${esc(s.card_title)}</span><span class="sr-only">. </span><span class="x">${esc(s.teaser)}</span></button>`).join('')}
        <button class="dev" type="button"></button><span class="base" hidden></span>
      </div>
      <aside class="sheet" id="sheet-${sc.i}" aria-label="Stage detail" inert></aside>
      <p class="disc">${esc(p.disclaimer)}</p>
    </div>`;
  }
  if (sc.id === 'next') { const n = site.coming_soon || {}; return `<div class="next"><span class="ring" aria-hidden="true"></span><span class="crumb">${esc(sc.crumb)}</span>${n.heading ? `<h2>${esc(n.heading)}</h2>` : ''}<p class="lede">${esc(n.line || 'The next case study is in progress.')}</p></div>`; }
  if (sc.id === 'cv') {
    const c = site.cv;
    return `<div class="cv wrap"><span class="crumb">${esc(sc.crumb)}</span><h2>${esc(c.heading)}</h2>
      <div class="ents">${c.entries.map(e => `<div class="ent"><span class="w">${esc(e.when.toUpperCase())}</span><h3>${esc(e.role)}</h3><p>${esc(e.text)}</p></div>`).join('')}</div>
      <div class="cvbtns"><button class="cta" type="button" id="cvRead">Read full CV</button>
      ${c.pdf ? `<a class="cta2" href="${esc(c.pdf)}" download>Download PDF</a>` : `<span class="cta2" aria-disabled="true">Download PDF</span>`}</div>
      ${c.pdf ? '' : '<p class="todo">Mock-up: the PDF is still to be added.</p>'}</div>`;
  }
  if (sc.id === 'contact') {
    const c = site.contact;
    const link = (label, url, cls) => url ? `<a class="${cls}" href="${esc(url)}">${label} →</a>` : `<span class="${cls}" aria-disabled="true">${label} →</span>`;
    return `<div class="contact wrap"><img class="portrait" src="${esc(site.portrait.src)}" alt="">
      <span class="crumb">${esc(sc.crumb)}</span><h2>${esc(c.heading)}</h2><p class="lede">${esc(c.line)}</p>
      <div class="links">${link('LinkedIn profile', c.linkedin, 'cta')}${link('Email', c.email ? 'mailto:' + c.email : '', 'cta2')}</div>
      ${c.email ? `<p class="todo">${esc(c.email)}</p>` : ''}${!c.linkedin && !c.email ? '<p class="todo">Mock-up: links still to be added.</p>' : !c.email ? '<p class="todo">Mock-up: email still to be added.</p>' : !c.linkedin ? '<p class="todo">Mock-up: LinkedIn still to be added.</p>' : ''}
      ${site.built_with ? `<p class="built">${esc(site.built_with.short)}</p>` : ''}</div>`;
  }
  return '';
}

/* ---------- navigation ---------- */
const current = () => Math.round(track.scrollLeft / track.clientWidth);
let navRaf = 0;
/* Ink strokes: screens slide, and a few marker strokes flick across with them at slightly different speeds. */
const wipe = $('#wipe');
const STROKES = [   // top (% of the screen area), thickness (px), length (× screen width), start delay (0–1 of the move), opacity
  { top: 22, h: 46, len: .7, lag: 0, op: 1 },
  { top: 47, h: 24, len: .5, lag: .1, op: .85 },
  { top: 64, h: 36, len: .6, lag: .05, op: .95 },
  { top: 83, h: 18, len: .4, lag: .16, op: .8 }];
const strokeSvg = (i) => `<svg viewBox="0 0 1000 60" preserveAspectRatio="none" aria-hidden="true">
  <path d="M6 ${34 - i} C 180 ${22 + i * 2}, 420 30, 640 ${24 + i} S 900 18, 996 22 L 996 27 C 900 28, 760 ${34 - i}, 640 33 S 200 40, 4 38 Z" fill="var(--wipeA)"/>
  <path d="M40 31 C 300 26, 600 29, 990 21" stroke="var(--wipeA)" stroke-width="1.5" fill="none" opacity=".6"/></svg>`;
wipe.innerHTML = STROKES.map((k, i) => `<span class="ink" style="top:${k.top}%;height:${k.h}px">${strokeSvg(i)}</span>`).join('');
const inks = [...wipe.querySelectorAll('.ink')];
const ease = p => p < .5 ? 4 * p ** 3 : 1 - (-2 * p + 2) ** 3 / 2;
function go(k) {
  k = Math.max(0, Math.min(screens.length - 1, k));
  setActive(k);
  const from = track.scrollLeft, to = k * track.clientWidth;
  cancelAnimationFrame(navRaf);
  if (RM.matches || Math.abs(to - from) < 2) { track.scrollLeft = to; return; }
  const dir = to > from ? 1 : -1, vw = innerWidth, steps = Math.abs(to - from) / track.clientWidth;
  const dur = Math.min(1900, 950 + (steps - 1) * 300), t0 = performance.now();   // one screen ≈ 0.95 s; Home → LinkedIn ≈ 1.85 s
  track.style.scrollSnapType = 'none'; track.style.scrollBehavior = 'auto';
  wipe.hidden = false;
  inks.forEach((el, i) => { el.style.width = vw * STROKES[i].len + 'px'; });
  const step = t => {
    const p = Math.min(1, (t - t0) / dur);
    track.scrollLeft = from + (to - from) * ease(p);
    inks.forEach((el, i) => {
      // each stroke draws in from the leading edge, crosses and lifts off, a little out of step with the others
      const S = STROKES[i], q = Math.max(0, Math.min(1, (p - S.lag) / (1 - S.lag))), e = ease(q), L = vw * S.len;
      const x = dir > 0 ? vw - (vw + L) * e : -L + (vw + L) * e;
      el.style.transform = `translateX(${x}px)` + (dir < 0 ? ' scaleX(-1)' : '');
      el.style.clipPath = `inset(0 0 0 ${q < .5 ? (1 - q * 2) * 100 : 0}%)`;
      el.style.opacity = S.op * (q > .7 ? 1 - (q - .7) / .3 : 1);
    });
    if (p < 1) navRaf = requestAnimationFrame(step);
    else { track.style.scrollSnapType = ''; track.style.scrollBehavior = ''; wipe.hidden = true; navRaf_active = false; }
  };
  navRaf_active = true; navRaf = requestAnimationFrame(step);
}
const baseTitle = document.title;
let announced = -1;
function announce(k, focusHeading) {
  const sc = screens[k]; if (!sc) return;
  document.title = k === 0 ? baseTitle : `${sc.l} · ${baseTitle}`;
  if (announced !== k) { $('#srStatus').textContent = `${sc.l}, screen ${k + 1} of ${screens.length}`; announced = k; }
  if (focusHeading) { const h = track.children[k].querySelector('h1, h2'); if (h) h.focus({ preventScroll: true }); }
}
// Tab or a screen reader moving into a screen that is off to the side brings that screen into view
track.addEventListener('focusin', e => {
  const scr = e.target.closest('.screen'); if (!scr) return;
  const k = [...track.children].indexOf(scr);
  if (k !== current() && !navRaf_active) { go(k); announce(k, false); }
});
let navRaf_active = false;
function setActive(k) {
  nav.querySelectorAll('[data-go]').forEach(b => {
    if (!/^\d+$/.test(b.dataset.go)) return;
    if (+b.dataset.go === k) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
  });
}
nav.addEventListener('click', e => {
  const b = e.target.closest('[data-go]'); if (!b) return;
  const g = b.dataset.go, k = current();
  const t = Math.max(0, Math.min(screens.length - 1, g === 'prev' ? k - 1 : g === 'next' ? k + 1 : +g));
  go(t);
  // a named screen button takes you to that screen's heading; the arrows keep your place on the arrow
  announce(t, g !== 'prev' && g !== 'next');
});
let scrollT;
track.addEventListener('scroll', () => { clearTimeout(scrollT); scrollT = setTimeout(() => setActive(current()), 80); });
let wheelLock = 0;
track.addEventListener('wheel', e => {
  if (Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
  if (e.target.closest('.sheet')) return;
  // A screen taller than the window scrolls first. Once it is at the end (or the top, going back),
  // a fresh wheel movement carries on to the next (or previous) screen.
  const scr = e.target.closest('.screen');
  if (scr && scr.scrollHeight > scr.clientHeight + 4) {
    const atEnd = e.deltaY > 0 ? scr.scrollTop + scr.clientHeight >= scr.scrollHeight - 2 : scr.scrollTop <= 1;
    if (!atEnd) { scr._edge = 0; return; }
    const now = Date.now();
    if (!scr._edge) { scr._edge = now; e.preventDefault(); return; }   // just arrived at the edge: pause here
    if (now - scr._edge < 350) { scr._edge = now; e.preventDefault(); return; }   // same flick still running
  }
  e.preventDefault(); const now = Date.now(); if (now < wheelLock) return; wheelLock = now + 1000;
  const t = Math.max(0, Math.min(screens.length - 1, current() + (e.deltaY > 0 ? 1 : -1)));
  go(t); announce(t, false);
}, { passive: false });
document.addEventListener('keydown', e => {
  if (!$('#viewer').hidden) { if (e.key === 'Escape') closeViewer(); return; }
  if (!cvv.hidden) { if (e.key === 'Escape') closeCV(); return; }
  if (!$('#textv').hidden) { if (e.key === 'Escape') closeText(); return; }
  if (e.key === 'Escape') { const o = orbits.find(o => o.open); if (o) setOpen(o, false, true); return; }
  if (e.target.closest('.stage') || e.target.closest('.sheet')) return;
  if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
    const t = Math.max(0, Math.min(screens.length - 1, current() + (e.key === 'ArrowRight' ? 1 : -1)));
    go(t); announce(t, false);
  }
});

/* ---------- orbit ---------- */
function setupOrbit(el, p) {
  const o = { el, p, n: p.stages.length, stage: el.querySelector('.stage'), cards: [...el.querySelectorAll('.card')],
    dev: el.querySelector('.dev'), base: el.querySelector('.base'), sheet: el.querySelector('.sheet'), pos: 0, sel: 0, open: false, geo: null, key: '' };
  o.cards.forEach(c => c.addEventListener('click', () => {
    if (o.dragged) return;
    select(o, +c.dataset.i); setOpen(o, true, true);
  }));
  o.cards.forEach(c => c.addEventListener('keydown', e => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    e.preventDefault(); const i = (o.sel + (e.key === 'ArrowRight' ? 1 : -1) + o.n) % o.n;
    select(o, i); o.cards[i].focus({ preventScroll: true });
  }));
  o.dev.addEventListener('click', () => { if (o.dev.classList.contains('real')) openViewer(o); });
  drag(o);
  select(o, 0, true);
  new ResizeObserver(() => layout(o)).observe(o.stage);
  return o;
}
function select(o, i, instant) {
  o.sel = i;
  rotateTo(o, i, instant);
  updateDevice(o); fillSheet(o);
  o.cards.forEach((c, j) => c.setAttribute('aria-pressed', j === i ? 'true' : 'false'));
}
function rotateTo(o, target, instant) {
  cancelAnimationFrame(o.raf);
  let d = ((target - o.pos) % o.n + o.n) % o.n; if (d > o.n / 2) d -= o.n;
  const from = o.pos, to = from + d;
  if (instant || RM.matches || Math.abs(d) < 0.001) { o.pos = ((to % o.n) + o.n) % o.n; layout(o); return; }
  const t0 = performance.now(), dur = 650 + 350 * Math.abs(d);
  const step = t => {
    const k = Math.min(1, (t - t0) / dur), e = -(Math.cos(Math.PI * k) - 1) / 2;
    o.pos = from + (to - from) * e; layout(o);
    if (k < 1) o.raf = requestAnimationFrame(step); else { o.pos = ((to % o.n) + o.n) % o.n; layout(o); }
  };
  o.raf = requestAnimationFrame(step);
}
function slots(o, W, H, desk) {
  // fixed card sizes for this state, so the ring never changes shape mid-turn
  // cards are drawn at SS× size and scaled down (sharp text under 3D tilt), so divide their measured size by SS
  const cw = Math.max(...o.cards.map(c => c.offsetWidth)) / SS, ch = Math.max(...o.cards.map(c => c.offsetHeight)) / SS;
  const devGap = 8 + cw * 0.04;   // extra clearance from the device: the 3D tilt pushes card edges outward
  const baseW = desk ? Math.min(380, W * 0.34) : Math.round(Math.min(150, Math.max(104, H * 0.26)));
  const ths = [...Array(o.n).keys()].map(j => (90 - j * 360 / o.n) * Math.PI / 180);
  const Rx = Math.max(0, W / 2 - cw / 2 - 4);
  const hit = (a, b, m) => a.x < b.x + b.w + m && a.x + a.w + m > b.x && a.y < b.y + b.h + m && a.y + a.h + m > b.y;
  let best = null, last = null;
  for (let sc = 1; sc >= 0.4; sc -= 0.05) {
    const dw = baseW * sc, dh = desk ? dw * 0.64 : dw * 2;
    let Ry = dh / 2 * 0.6, Rf = dh / 2 + ch / 2 - 24, ok = false;
    for (let it = 0; it < 200 && !ok; it++) {
      const dev = { x: -dw / 2, y: -dh / 2, w: dw, h: dh };
      const box = ths.map((th, j) => j === 0 ? { x: -cw / 2, y: Rf - ch / 2, w: cw, h: ch } : { x: Rx * Math.cos(th) - cw / 2, y: Ry * Math.sin(th) - ch / 2, w: cw, h: ch });
      ok = true;
      for (let j = 1; j < o.n && ok; j++) if (hit(box[j], dev, devGap)) { Ry += 4; ok = false; }
      for (let a = 0; a < o.n && ok; a++) for (let b = a + 1; b < o.n && ok; b++) if (hit(box[a], box[b], 8)) { if (a === 0) Rf += 4; else Ry += 4; ok = false; }
      last = { dw, dh, Ry, Rf, Rx };
      if (ok) {
        const up = Math.max(dh / 2 + 4, ...box.map(b => -b.y)), down = Math.max(dh / 2 + (desk ? 14 : 4), ...box.map(b => b.y + b.h));
        if (up + down <= H - 4) return { dw, dh, Ry, Rf, Rx, up, down };
        best = { dw, dh, Ry, Rf, Rx, up, down };
      }
    }
  }
  const g = best || last; g.cramped = true; g.up = H / 2; g.down = H / 2;
  g.Ry = Math.min(g.Ry, H / 2 - ch / 2); g.Rf = Math.min(g.Rf, H / 2 - ch / 2);
  return g;
}
function layout(o) {
  const W = o.stage.clientWidth, H = o.stage.clientHeight; if (!W || !H) return;
  // Desktop: the ring is always sized for the space left beside the open detail panel, so it keeps the same
  // size open or closed. Closed, it sits centred; open, it slides left to make room for the panel.
  const desk = DESK.matches, Wg = desk ? Math.max(320, W - 560) : W, key = [Wg, H, desk].join('|');
  if (key !== o.key) {
    const first = !o.key; o.key = key;
    // measure both card sizes and pick one deliberately: compact cards win if full-size ones don't fit
    // or would shrink the device noticeably more (no flip-flopping between the two)
    o.stage.classList.remove('cramped'); const full = slots(o, Wg, H, desk);
    o.stage.classList.add('cramped'); const compact = slots(o, Wg, H, desk);
    const useCompact = full.cramped || (!compact.cramped && compact.dw > full.dw + 2);
    o.stage.classList.toggle('cramped', useCompact);
    o.geo = useCompact ? compact : full;
    if (!first && !RM.matches) { o.stage.classList.add('tween'); clearTimeout(o.tw); o.tw = setTimeout(() => o.stage.classList.remove('tween'), 460); }
  }
  const { dw, dh, Ry, Rf, Rx } = o.geo;
  const shift = desk && o.open, Wv = shift ? Wg : W, cx = Wv / 2, cy = o.geo.up + Math.max(2, (H - o.geo.up - o.geo.down) / 2);
  const rad = th => { const s = Math.sin(th); return s > 0 ? Rf + (Ry - Rf) * (1 - s ** 6) : Ry; };
  Object.assign(o.dev.style, { width: dw + 'px', height: dh + 'px', left: (cx - dw / 2) + 'px', top: (cy - dh / 2) + 'px', zIndex: 3, padding: desk ? '10px' : '6px' });
  o.dev.style.setProperty('--dw', dw + 'px');
  // the device swings with the ring as it turns, then settles square on
  const off = o.pos - Math.round(o.pos);
  o.dev.style.transform = RM.matches ? '' : `rotateY(${off * -36}deg) rotateX(${Math.abs(off) * 8}deg)`;
  o.dev.classList.toggle('laptop', desk); o.dev.classList.toggle('tiny', dw < 80);
  o.base.hidden = !desk;
  if (desk) Object.assign(o.base.style, { width: dw * 1.12 + 'px', left: cx - dw * 0.56 + 'px', top: cy + dh / 2 + 'px' });
  o.cards.forEach((c, i) => {
    const j = ((i - o.pos) % o.n + o.n) % o.n;
    const th = (90 - j * 360 / o.n) * Math.PI / 180, r = rad(th);
    const W2 = c.offsetWidth, H2 = c.offsetHeight, w = W2 / SS, h = H2 / SS;
    let x = cx + Rx * Math.cos(th) - w / 2, y = cy + r * Math.sin(th) - h / 2;
    x = Math.max(2, Math.min(Wv - w - 2, x)); y = Math.max(2, Math.min(H - h - 2, y));
    const front = j < 0.5 || j > o.n - 0.5, s = Math.sin(th);
    // 3D: cards nearer the front are larger; side cards angle in toward the device; back cards lean away.
    // Each card is laid out at SS× size and scaled down inside the 3D transform, so the browser renders its
    // text at high resolution before tilting it; at 1× the tilted text came out soft.
    const depth = (s + 1) / 2, sc = 0.88 + 0.12 * depth, ry = -Math.cos(th) * 34, rx = s < 0 ? -s * 12 : 0;   // only the back cards lean away; the front card sits square
    c.style.transform = `translate(${x - (W2 - w) / 2}px,${y - (H2 - h) / 2}px) rotateX(${rx}deg) rotateY(${ry}deg) scale(${sc / SS})`;
    c.style.zIndex = front ? 6 : (s > 0.1 ? 4 : 1);
    c.classList.toggle('front', front);
    c.style.background = front ? '' : (s < 0 ? 'var(--far)' : 'var(--near)');
    c.dataset.depth = front ? 'front' : (s < 0 ? 'far' : 'near');
  });
}
function drag(o) {
  let x0 = 0, p0 = 0, id = null, moved = false;
  o.stage.addEventListener('pointerdown', e => { if (e.button) return; id = e.pointerId; x0 = e.clientX; p0 = o.pos; moved = false; o.dragged = false; });
  o.stage.addEventListener('pointermove', e => {
    if (e.pointerId !== id) return; const dx = e.clientX - x0;
    if (!moved && Math.abs(dx) > 10) { moved = true; o.stage.setPointerCapture(id); cancelAnimationFrame(o.raf); }
    if (moved) { o.pos = p0 - dx / (o.stage.clientWidth * 0.5); layout(o); }
  });
  const end = e => {
    if (e.pointerId !== id) return; id = null;
    if (moved) { o.dragged = true; setTimeout(() => (o.dragged = false), 50); select(o, ((Math.round(o.pos) % o.n) + o.n) % o.n); }
  };
  o.stage.addEventListener('pointerup', end); o.stage.addEventListener('pointercancel', end);
}
function updateDevice(o) {
  const s = o.p.stages[o.sel], c = s.centre, desk = DESK.matches;
  if (c) {
    const v = desk && c.desktop ? c.desktop : c.mobile;
    o.dev.innerHTML = `<img src="projects/${esc(o.p.slug)}/${esc(v.src)}" alt="">`;
    o.dev.classList.add('real'); o.dev.disabled = false; o.dev.removeAttribute('aria-hidden');
    o.dev.setAttribute('aria-label', `Open the ${c.name} full size`);
  } else {
    o.dev.innerHTML = `<span class="mark" aria-hidden="true"><b>${two(o.sel + 1)}</b><span>${esc(s.card_title)}</span></span>`;
    o.dev.classList.remove('real'); o.dev.disabled = true; o.dev.removeAttribute('aria-label'); o.dev.setAttribute('aria-hidden', 'true');
  }
}
function fillSheet(o) {
  const s = o.p.stages[o.sel];
  o.sheet.innerHTML = `<div class="grab" aria-hidden="true"></div>
    <div class="sh"><div><span class="k">${esc(o.p.nav.toUpperCase())} · ${two(o.sel + 1)} / ${two(o.n)}</span><h3 tabindex="-1">${esc(s.sheet_title)}</h3></div>
    <button class="close" type="button" aria-label="Close detail">×</button></div>
    <p>${esc(s.lead)}</p><p class="body">${esc(s.body)}</p>
    ${s.rows.map(r => `<div class="row"><span class="k">${esc(r.label)}</span><p>${esc(r.text)}</p></div>`).join('')}`;
  o.sheet.querySelector('.close').addEventListener('click', () => setOpen(o, false, true));
}
function scrollScreen(scr, top) {
  if (RM.matches) { scr.scrollTop = top; return; }
  const from = scr.scrollTop, t0 = performance.now(), dur = 600;
  const step = t => { const k = Math.min(1, (t - t0) / dur), e = -(Math.cos(Math.PI * k) - 1) / 2; scr.scrollTop = from + (top - from) * e; if (k < 1) requestAnimationFrame(step); };
  requestAnimationFrame(step);
}
function setOpen(o, v, focus) {
  o.open = v; o.el.classList.toggle('open', v); o.sheet.inert = !v;
  o.cards.forEach((c, i) => c.setAttribute('aria-expanded', String(v && i === o.sel)));
  const scr = o.el.closest('.screen');
  if (DESK.matches) {
    // the ring keeps its size and glides sideways to make room for the panel
    if (!RM.matches) { o.stage.classList.add('tween'); clearTimeout(o.tw); o.tw = setTimeout(() => o.stage.classList.remove('tween'), 460); }
    layout(o);
  }
  if (!DESK.matches) {
    // phones and tablets: the ring keeps its size; the detail appears underneath it
    if (v) requestAnimationFrame(() => scrollScreen(scr, Math.max(0, o.sheet.offsetTop - scr.clientHeight * 0.62)));
    else scrollScreen(scr, 0);
  }
  if (focus) (v ? o.sheet.querySelector('h3') : o.cards[o.sel]).focus({ preventScroll: true });
}
addEventListener('resize', () => orbits.forEach(o => { updateDevice(o); layout(o); }));

/* ---------- full-screen viewer ---------- */
const viewer = $('#viewer'), vImg = $('#vImg'), vScroll = $('#vScroll'), vToggle = $('#vToggle');
let vState = null;
function showVersion(mode) {
  const c = vState.o.p.stages[vState.o.sel].centre, v = c[mode] || c.mobile;
  vState.mode = c[mode] ? mode : 'mobile';
  vImg.src = `projects/${vState.o.p.slug}/${v.src}`; vImg.alt = v.alt;
  vScroll.classList.toggle('desk', vState.mode === 'desktop'); vScroll.scrollTop = 0;
  vToggle.querySelectorAll('button').forEach(b => { b.classList.toggle('on', b.dataset.m === vState.mode); b.setAttribute('aria-pressed', b.dataset.m === vState.mode); });
}
/* The device itself (frame and screen) grows out to become the full page, and shrinks back in on close. */
const vBar = viewer.querySelector('.vbar'), vFrame = $('#vFrame'), vBezel = $('#vBezel');
function screenRect(o) { const im = o.dev.querySelector('img'); return im ? im.getBoundingClientRect() : o.dev.getBoundingClientRect(); }
function flip(o, reverse, done) {
  const from = screenRect(o), to = vImg.getBoundingClientRect();
  const s = from.width / to.width, dx = from.left - to.left, dy = from.top - to.top;
  const im = o.dev.querySelector('img'), pad = parseFloat(getComputedStyle(o.dev).paddingLeft) || 6;
  const rIn = im ? parseFloat(getComputedStyle(im).borderTopLeftRadius) || 12 : 12;
  const screenH = from.height / s, clipB = Math.max(0, to.height - screenH);
  const red = getComputedStyle(document.documentElement).getPropertyValue('--red').trim() || '#D4231B';
  const small = { transform: `translate(${dx}px,${dy}px) scale(${s})` }, big = { transform: 'none' };
  const imgSmall = { clipPath: `inset(0px 0px ${clipB}px 0px round ${rIn / s}px)` }, imgBig = { clipPath: 'inset(0px 0px 0px 0px round 0px)' };
  const bzSmall = { height: screenH + 'px', borderRadius: rIn / s + 'px', boxShadow: `0 0 0 ${pad / s}px #000, 0 0 0 ${(pad + 2) / s}px ${red}` };
  const bzBig = { height: to.height + 'px', borderRadius: '0px', boxShadow: `0 0 0 0px #000, 0 0 0 0px ${red}` };
  const opts = { duration: reverse ? 850 : 1150, easing: reverse ? 'cubic-bezier(.5,0,.4,1)' : 'cubic-bezier(.45,.05,.2,1)', fill: 'both' };
  const bg = getComputedStyle(document.body).backgroundColor;
  vFrame.style.transformOrigin = '0 0';
  const k = (x, y) => reverse ? [y, x] : [x, y];
  const anims = [vFrame.animate(k(small, big), opts), vImg.animate(k(imgSmall, imgBig), opts), vBezel.animate(k(bzSmall, bzBig), opts),
    viewer.animate(k({ backgroundColor: 'rgba(0,0,0,0)' }, { backgroundColor: bg }), { duration: reverse ? 700 : 650, easing: 'ease', fill: 'both' }),
    vBar.animate(reverse ? [{ opacity: 1 }, { opacity: 0 }] : [{ opacity: 0, transform: 'translateY(-12px)' }, { opacity: 1, transform: 'none' }],
      { duration: reverse ? 250 : 350, delay: reverse ? 0 : 800, easing: 'ease-out', fill: 'both' })];
  anims[0].onfinish = () => { done && done(); anims.forEach(x => x.cancel()); };
}
async function openViewer(o) {
  const c = o.p.stages[o.sel].centre; if (!c) return;
  vState = { o };
  vToggle.innerHTML = DESK.matches && c.desktop ? ['desktop', 'mobile'].map(m => `<button class="pill" type="button" data-m="${m}">${m === 'desktop' ? 'Desktop' : 'Mobile'}</button>`).join('') : '';
  $('#vLabel').textContent = o.p.device_label;
  showVersion(DESK.matches && c.desktop ? 'desktop' : 'mobile');
  try { await vImg.decode(); } catch (e) {}
  viewer.hidden = false;
  $('#vBack').focus({ preventScroll: true });
  if (RM.matches) return;
  o.dev.style.visibility = 'hidden';
  flip(o, false, () => { o.dev.style.visibility = ''; });
}
function closeViewer() {
  if (!vState) return; const o = vState.o;
  const done = () => { viewer.hidden = true; vScroll.scrollTop = 0; o.dev.focus({ preventScroll: true }); vState = null; };
  if (RM.matches) return done();
  o.dev.style.visibility = 'hidden';
  flip(o, true, () => { o.dev.style.visibility = ''; done(); });
}
$('#vBack').addEventListener('click', closeViewer);
/* Desktop ⇄ Mobile: the page eases to its new width while the old design fades out and the new one fades in. */
let switching = false;
async function switchVersion(mode) {
  const c = vState.o.p.stages[vState.o.sel].centre;
  if (switching || !c[mode] || mode === vState.mode) return;
  if (RM.matches) return showVersion(mode);
  switching = true;
  const v = c[mode], pre = new Image(); pre.src = `projects/${vState.o.p.slug}/${v.src}`;
  try { await pre.decode(); } catch (e) {}
  const cw = vScroll.clientWidth, oldW = vFrame.getBoundingClientRect().width, newW = Math.min(mode === 'desktop' ? 1440 : 390, cw);
  const dur = 750, top = vScroll.scrollTop, t0 = performance.now();
  const sc = t => { const k = Math.min(1, (t - t0) / 400); vScroll.scrollTop = top * (1 - (1 - (1 - k) ** 3)); if (k < 1) requestAnimationFrame(sc); };
  if (top > 0) requestAnimationFrame(sc);
  const wa = vFrame.animate([{ width: oldW + 'px' }, { width: newW + 'px' }], { duration: dur, easing: 'cubic-bezier(.65,0,.35,1)' });
  await vImg.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 280, easing: 'ease-in', fill: 'forwards' }).finished;
  const keep = vScroll.scrollTop;
  showVersion(mode); vScroll.scrollTop = keep;
  vImg.getAnimations().forEach(a => a.cancel());
  vImg.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 420, easing: 'ease-out' });
  await wa.finished; switching = false;
}
vToggle.addEventListener('click', e => { const b = e.target.closest('[data-m]'); if (b) switchVersion(b.dataset.m); });

/* ---------- text version ---------- */
/* ---------- full CV, readable on screen (same content as the PDF; the cards on the CV screen are the teaser) ---------- */
const cvv = $('#cvv');
function buildCV() {
  const c = site.cv, f = c.full;
  // c.full = { name, line, sections: [{ heading, items: [{ title, meta, text, bullets: [] }] }] }
  // Until the full CV is added, the three CV entries stand in, with a note.
  const sections = f ? f.sections : [{ heading: 'Experience', items: c.entries.map(e => ({ title: e.role, meta: e.when, text: e.text })) }];
  $('#cvvIn').innerHTML = `<header><h2 id="cvvTitle">${esc((f && f.name) || site.name)}</h2>
      <p class="cvv-line">${esc((f && f.line) || site.tagline)}</p></header>
    ${f ? '' : '<p class="todo">Mock-up: the full CV is being finalised. These entries stand in until it is added.</p>'}
    ${sections.map(sec => `<section><h3>${esc(sec.heading)}</h3>${sec.items.map(it => `<div class="cvv-item">
      ${it.title ? `<h4>${esc(it.title)}</h4>` : ''}${it.meta ? `<p class="cvv-meta">${esc(it.meta)}</p>` : ''}
      ${it.text ? `<p>${esc(it.text)}</p>` : ''}${it.bullets ? `<ul>${it.bullets.map(b => `<li>${esc(b)}</li>`).join('')}</ul>` : ''}</div>`).join('')}</section>`).join('')}`;
  $('#cvvDl').innerHTML = c.pdf ? `<a class="pill" href="${esc(c.pdf)}" download>Download PDF</a>` : '<span class="pill" aria-disabled="true">Download PDF</span>';
}
function openCV() {
  buildCV(); cvv.hidden = false; cvv.scrollTop = 0; $('#cvvBack').focus();
  if (!RM.matches) cvv.animate([{ opacity: 0, transform: 'translateY(24px)' }, { opacity: 1, transform: 'none' }], { duration: 420, easing: 'cubic-bezier(.2,.85,.25,1)' });
}
function closeCV() {
  const done = () => { cvv.hidden = true; const b = $('#cvRead'); if (b) b.focus({ preventScroll: true }); };
  if (RM.matches) return done();
  cvv.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(24px)' }], { duration: 260, easing: 'ease-in' }).onfinish = done;
}
$('#cvvBack').addEventListener('click', closeCV);
document.addEventListener('click', e => { if (e.target.closest('#cvRead')) openCV(); });

const textv = $('#textv');
/* Project facts (role, team, skills, tools, when): a bar on desktop, a tap-to-open "Project details" on phones. */
function factItems(f) { return f.map(x => `<div><dt>${esc(x.label)}</dt><dd>${esc(x.value)}</dd></div>`).join(''); }
function buildText() {
  const k = id => screens.find(s => s.id === id);
  $('#textvIn').innerHTML = `<div class="tbar"><button class="pill" type="button" id="tBack">← Back</button><span class="theme-slot"></span></div>
    <section><span class="crumb">00 — Home</span><h2>${esc(site.name)}</h2><p class="small">${esc(site.tagline)}</p><p>${esc(site.intro)}</p></section>
    ${projects.map((p, i) => `<section><span class="crumb">Case study ${i + 1}</span><h2>${esc(p.title)}</h2>${p.for ? `<p>${esc(p.for)}</p>` : ''}${p.facts ? `<dl class="tfacts">${factItems(p.facts)}</dl>` : ''}<p class="small">${esc(p.disclaimer)}</p>
      ${p.stages.map((s, j) => `<h3>${two(j + 1)} ${esc(s.sheet_title)}</h3><p>${esc(s.text_version)}</p>`).join('')}</section>`).join('')}
    <section><span class="crumb">${esc(k('cv').crumb)}</span><h2>CV</h2>${site.cv.entries.map(e => `<p><strong>${esc(e.role)}</strong> (${esc(e.when)}). ${esc(e.text)}</p>`).join('<br>')}</section>
    <section><span class="crumb">${esc(k('contact').crumb)}</span><h2>Contact</h2><p>${esc(site.contact.line)}</p>
      <div class="links">${site.contact.linkedin ? `<a class="pill" href="${esc(site.contact.linkedin)}">LinkedIn profile →</a>` : '<span class="pill" aria-disabled="true">LinkedIn profile →</span>'}
      ${site.contact.email ? `<a class="pill" href="mailto:${esc(site.contact.email)}">Email →</a>` : '<span class="pill" aria-disabled="true">Email →</span>'}</div></section>
    ${site.built_with ? `<section><h2>How this site was built</h2><p>${esc(site.built_with.full)}</p></section>` : ''}`;
  $('#tBack').addEventListener('click', closeText);
  fillThemeSlots();
}
function openText() { textv.hidden = false; textv.scrollTop = 0; $('#tBack').focus(); }
function closeText() { textv.hidden = true; $('#textBtn').focus(); }
$('#textBtn').addEventListener('click', openText);

/* Theme toggle: dark ⇄ paper. Saved per device; otherwise follows the device setting. */
const themeBtn = $('#themeBtn');
// the same switch also sits in the full CV and Text version bars, so the theme can be changed without leaving them
function fillThemeSlots() {
  document.querySelectorAll('.theme-slot:empty').forEach(slot => {
    const b = themeBtn.cloneNode(true); b.removeAttribute('id'); slot.appendChild(b);
    b.addEventListener('click', () => fadeTheme(document.documentElement.dataset.theme === 'paper' ? 'dark' : 'paper', true));
  });
  document.querySelectorAll('.theme').forEach(b => b.setAttribute('aria-pressed', document.documentElement.dataset.theme === 'paper'));
}
function setTheme(t, save) {
  document.documentElement.dataset.theme = t;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.content = t === 'paper' ? '#F4F2ED' : '#0B0B0B';
  document.querySelectorAll('.theme').forEach(b => b.setAttribute('aria-pressed', t === 'paper'));
  if (save) { try { localStorage.setItem('theme', t); } catch (e) {} }
}
setTheme(document.documentElement.dataset.theme || 'dark', false);
fillThemeSlots();
/* Fade between themes instead of snapping (like a dimmer, not the big light). */
function fadeTheme(t, save) {
  if (RM.matches) return setTheme(t, save);
  if (document.startViewTransition) {
    const root = document.documentElement;
    const field = camoField();
    root.style.setProperty('--camo-mask', camoMask(field, 0));
    root.classList.add('theme-fade');
    const vt = document.startViewTransition(() => setTheme(t, save));
    // the new theme arrives through camo-shaped patches that spread and join until they cover the page
    vt.ready.then(() => {
      const t0 = performance.now(), D = 1600;
      (function frame(now) {
        const p = Math.min(1, (now - t0) / D);
        root.style.setProperty('--camo-mask', camoMask(field, (1 - Math.cos(Math.PI * p)) / 2));
        if (p < 1) requestAnimationFrame(frame);
      })(t0);
    });
    vt.finished.finally(() => { root.classList.remove('theme-fade'); root.style.removeProperty('--camo-mask'); });
    return;
  }
  // older browsers: let colours ease for the length of the fade
  document.documentElement.classList.add('theming');
  setTheme(t, save);
  setTimeout(() => document.documentElement.classList.remove('theming'), 1700);
}
themeBtn.addEventListener('click', () => fadeTheme(document.documentElement.dataset.theme === 'paper' ? 'dark' : 'paper', true));
matchMedia('(prefers-color-scheme: light)').addEventListener('change', e => {
  let saved = null; try { saved = localStorage.getItem('theme'); } catch (x) {}
  if (!saved) fadeTheme(e.matches ? 'paper' : 'dark', false);
});

boot();
}

/* ---------- "more below" cue: marks a scrolling area while there is more to read below ---------- */
function watchMore(el, target = el) {
  const upd = () => target.classList.toggle('more', el.scrollHeight - el.scrollTop - el.clientHeight > 8);
  el.addEventListener('scroll', upd, { passive: true });
  new ResizeObserver(upd).observe(el);
  new MutationObserver(() => requestAnimationFrame(upd)).observe(el, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'hidden'] });
  el.addEventListener('load', upd, true);   // images finishing loading change the height
  upd();
}
watchMore(cvv); watchMore(textv); watchMore(vScroll, viewer);

/* ---------- camo reveal for the theme switch ---------- */
// A small smooth noise field shaped like the camo; it is thresholded frame by frame and stretched over the page,
// so the stretching softens the edges into blotches.
function camoField() {
  const w = 240, h = Math.max(90, Math.round(240 * innerHeight / innerWidth));
  const layer = cells => {
    const gw = cells, gh = Math.max(2, Math.round(cells * h / w));
    const g = Array.from({ length: (gw + 2) * (gh + 2) }, Math.random);
    const out = new Float32Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const fx = x / w * gw, fy = y / h * gh, ix = fx | 0, iy = fy | 0;
      const sx = (fx - ix) * (fx - ix) * (3 - 2 * (fx - ix)), sy = (fy - iy) * (fy - iy) * (3 - 2 * (fy - iy));
      const at = (i, j) => g[(iy + j) * (gw + 2) + ix + i];
      out[y * w + x] = (at(0, 0) * (1 - sx) + at(1, 0) * sx) * (1 - sy) + (at(0, 1) * (1 - sx) + at(1, 1) * sx) * sy;
    }
    return out;
  };
  const a = layer(5), b = layer(11), n = new Float32Array(w * h);
  let lo = 1, hi = 0;
  for (let i = 0; i < n.length; i++) { n[i] = a[i] * .7 + b[i] * .3; lo = Math.min(lo, n[i]); hi = Math.max(hi, n[i]); }
  for (let i = 0; i < n.length; i++) n[i] = (n[i] - lo) / (hi - lo);
  const sorted = Float32Array.from(n).sort();   // lets each frame cover an even share of the page
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  return { w, h, n, sorted, c, ctx: c.getContext('2d'), img: c.getContext('2d').createImageData(w, h) };
}
function camoMask(f, p) {
  const k = Math.round((1 - p) * (f.sorted.length - 1)), e = .02, d = f.img.data;
  const T = p <= 0 ? 1.1 : p >= 1 ? -0.1 : f.sorted[k];   // the share of the page shown grows in step with p
  for (let i = 0; i < f.n.length; i++) {
    const v = Math.min(1, Math.max(0, (f.n[i] - T + e) / (2 * e)));
    d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = 0; d[i * 4 + 3] = v * 255;
  }
  f.ctx.putImageData(f.img, 0, 0);
  return `url(${f.c.toDataURL()})`;
}
