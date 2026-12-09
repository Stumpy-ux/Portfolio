{
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const two = n => String(n).padStart(2, '0');
const RM = matchMedia('(prefers-reduced-motion: reduce)');
const DESK = matchMedia('(min-width: 1200px)');
const track = $('#main'), nav = $('#nav');
let site, projects = [], screens = [], orbits = [];

async function boot() {
  try {
    site = await fetch('content/site.json').then(r => r.json());
    projects = await Promise.all(site.projects.map(s => fetch(`content/projects/${s}.json`).then(r => r.json())));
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
  if (projects.length < 2) screens.push({ id: 'next', s: two(screens.length), l: 'Next', crumb: two(screens.length) + ' — Next project' });
  screens.push({ id: 'cv', s: 'CV', l: 'CV', crumb: two(screens.length) + ' — CV' });
  screens.push({ id: 'contact', s: 'In', l: 'LinkedIn', crumb: two(screens.length) + ' — LinkedIn & contact' });

  track.innerHTML = screens.map(sc => `<section class="screen" id="${sc.id}" aria-label="${esc(sc.l)}">${screenHTML(sc)}</section>`).join('');
  nav.innerHTML = `<button class="pill" type="button" data-go="prev" aria-label="Previous screen">←</button>` +
    screens.map((sc, k) => `<button class="pill" type="button" data-go="${k}" aria-label="${esc(sc.l)}"><span class="s">${esc(sc.s)}</span><span class="l">${esc(sc.l)}</span></button>`).join('') +
    `<button class="pill" type="button" data-go="next" aria-label="Next screen">→</button>`;
  orbits = [...document.querySelectorAll('.cs')].map(el => setupOrbit(el, projects[+el.dataset.p]));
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
      <div><span class="crumb">${esc(sc.crumb)}</span><h2>${esc(p.title)}</h2><p class="meta">${esc(p.team)} · ${esc(p.dates)}</p>
      <p class="help"><span class="m">Tap a card to explore.</span><span class="d">Select a card to explore.</span></p></div>
      <div class="stage" role="group" aria-label="${esc(p.title)} stages">
        ${p.stages.map((s, j) => `<button class="card" type="button" data-i="${j}" aria-label="Stage ${two(j + 1)}: ${esc(s.sheet_title)}"><span class="n">${two(j + 1)}</span><span class="t">${esc(s.card_title)}</span><span class="x">${esc(s.teaser)}</span></button>`).join('')}
        <button class="dev" type="button"></button><span class="base" hidden></span>
      </div>
      <aside class="sheet" aria-label="Stage detail" inert></aside>
      <p class="disc">${esc(p.disclaimer)}</p>
    </div>`;
  }
  if (sc.id === 'next') return `<div class="next"><span class="ring" aria-hidden="true"></span><span class="crumb">${esc(sc.crumb)}</span><p class="lede">The next project joins the orbit here.</p></div>`;
  if (sc.id === 'cv') {
    const c = site.cv;
    return `<div class="cv wrap"><span class="crumb">${esc(sc.crumb)}</span><h2>${esc(c.heading)}</h2>
      <div class="ents">${c.entries.map(e => `<div class="ent"><span class="w">${esc(e.when.toUpperCase())}</span><h3>${esc(e.role)}</h3><p>${esc(e.text)}</p></div>`).join('')}</div>
      ${c.pdf ? `<a class="cta" href="${esc(c.pdf)}">Download CV (PDF)</a>` : `<span class="cta" aria-disabled="true">Download CV (PDF)</span><p class="todo">Mock-up: the PDF is still to be added.</p>`}</div>`;
  }
  if (sc.id === 'contact') {
    const c = site.contact;
    const link = (label, url, cls) => url ? `<a class="${cls}" href="${esc(url)}">${label} →</a>` : `<span class="${cls}" aria-disabled="true">${label} →</span>`;
    return `<div class="contact wrap"><img class="portrait" src="${esc(site.portrait.src)}" alt="">
      <span class="crumb">${esc(sc.crumb)}</span><h2>${esc(c.heading)}</h2><p class="lede">${esc(c.line)}</p>
      <div class="links">${link('LinkedIn profile', c.linkedin, 'cta')}${link('Email', c.email ? 'mailto:' + c.email : '', 'cta2')}</div>
      ${c.email ? `<p class="todo">${esc(c.email)}</p>` : ''}${!c.linkedin || !c.email ? '<p class="todo">Mock-up: links still to be added.</p>' : ''}</div>`;
  }
  return '';
}

/* ---------- navigation ---------- */
const current = () => Math.round(track.scrollLeft / track.clientWidth);
let navRaf = 0;
/* Ink wipe: a marker stroke sweeps across, the screen changes under it, and it sweeps off. */
const wipe = $('#wipe');
(function drawWipe() {
  // a rough brush band with dry-brush tails, drawn once (fixed seed so it looks the same every time)
  let seed = 7; const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const L = 520, R = 1680, rows = 90, band = [], tails = [];
  const edge = i => (Math.sin(i * .9) * 18 + Math.sin(i * 2.7) * 10 + (r() - .5) * 46);
  for (let i = 0; i <= rows; i++) band.push([R + edge(i), i * 1000 / rows]);
  for (let i = rows; i >= 0; i--) band.push([L + edge(i + 40), i * 1000 / rows]);
  // dry-brush bristles: thin tapered strokes trailing off both ends of the band
  const bristle = (x, y, len, h, dir) => {
    const tip = x + dir * len, mid = x + dir * len * .55, w = (r() - .5) * 14;
    return `<path d="M${x} ${y - h / 2} Q ${mid} ${y - h / 2 + w}, ${tip} ${y + w * .6} Q ${mid} ${y + h / 2 + w}, ${x} ${y + h / 2} Z"/>`;
  };
  for (let i = 0; i < 70; i++) {
    tails.push(bristle(R - 30, r() * 1000, 80 + r() ** 1.6 * 420, 3 + r() * 16, 1));
    tails.push(bristle(L + 30, r() * 1000, 60 + r() ** 1.8 * 300, 3 + r() * 14, -1));
  }
  const streak = (y, h, x0, x1) => `<path d="M${x0} ${y} C ${x0 + 300} ${y - 18}, ${x1 - 300} ${y + 22}, ${x1} ${y}" stroke-width="${h}" stroke-linecap="round" fill="none"/>`;
  wipe.innerHTML = `<svg viewBox="0 0 2200 1000" preserveAspectRatio="none" aria-hidden="true">
    <g fill="var(--wipeA)"><path d="M${band.map(p => p.map(n => n.toFixed(1)).join(' ')).join(' L')} Z"/>${tails.join('')}</g>
    <g stroke="var(--wipeB)">${streak(300, 26, 560, 1900)}${streak(640, 14, 420, 1720)}${streak(820, 8, 700, 2050)}</g></svg>`;
})();
let wiping = false;
function inkWipe(dir, swap) {
  wiping = true; wipe.hidden = false;
  const vw = innerWidth, W = vw * 2.2, t0 = performance.now(), dur = 950;
  wipe.style.width = W + 'px';
  const startX = -W * (1680 + 260) / 2200, endX = vw - W * (520 - 260) / 2200;   // fully off-screen left → fully off right
  let swapped = false;
  const step = t => {
    const p = Math.min(1, (t - t0) / dur), e = p < .5 ? 4 * p ** 3 : 1 - (-2 * p + 2) ** 3 / 2;
    const x = startX + (endX - startX) * e;
    wipe.style.transform = dir > 0 ? `translateX(${x}px)` : `translateX(${vw - x - W}px) scaleX(-1)`;
    if (!swapped && p >= .5) { swapped = true; swap(); }
    if (p < 1) requestAnimationFrame(step); else { wipe.hidden = true; wiping = false; }
  };
  requestAnimationFrame(step);
}
function go(k) {
  k = Math.max(0, Math.min(screens.length - 1, k));
  const from = track.scrollLeft, to = k * track.clientWidth;
  cancelAnimationFrame(navRaf);
  if (Math.abs(to - from) < 2) { setActive(k); return; }
  if (RM.matches) { setActive(k); track.scrollLeft = to; return; }
  if (wiping) return;
  setActive(k);
  inkWipe(to > from ? 1 : -1, () => {
    track.style.scrollSnapType = 'none'; track.style.scrollBehavior = 'auto';
    track.scrollLeft = to;
    requestAnimationFrame(() => { track.style.scrollSnapType = ''; track.style.scrollBehavior = ''; });
  });
  return;
}
function setActive(k) {
  nav.querySelectorAll('[data-go]').forEach(b => {
    if (!/^\d+$/.test(b.dataset.go)) return;
    if (+b.dataset.go === k) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
  });
}
nav.addEventListener('click', e => {
  const b = e.target.closest('[data-go]'); if (!b) return;
  const g = b.dataset.go, k = current();
  go(g === 'prev' ? k - 1 : g === 'next' ? k + 1 : +g);
});
let scrollT;
track.addEventListener('scroll', () => { clearTimeout(scrollT); scrollT = setTimeout(() => setActive(current()), 80); });
let wheelLock = 0;
track.addEventListener('wheel', e => {
  if (Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
  const scr = e.target.closest('.screen'); if (scr && scr.scrollHeight > scr.clientHeight + 4) return;
  if (e.target.closest('.sheet')) return;
  e.preventDefault(); const now = Date.now(); if (now < wheelLock) return; wheelLock = now + 800;
  go(current() + (e.deltaY > 0 ? 1 : -1));
}, { passive: false });
document.addEventListener('keydown', e => {
  if (!$('#viewer').hidden) { if (e.key === 'Escape') closeViewer(); return; }
  if (!$('#textv').hidden) { if (e.key === 'Escape') closeText(); return; }
  if (e.key === 'Escape') { const o = orbits.find(o => o.open); if (o) setOpen(o, false, true); return; }
  if (e.target.closest('.stage') || e.target.closest('.sheet')) return;
  if (e.key === 'ArrowRight') go(current() + 1);
  if (e.key === 'ArrowLeft') go(current() - 1);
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
  const cw = Math.max(...o.cards.map(c => c.offsetWidth)), ch = Math.max(...o.cards.map(c => c.offsetHeight));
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
      for (let j = 1; j < o.n && ok; j++) if (hit(box[j], dev, 8)) { Ry += 4; ok = false; }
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
  const desk = DESK.matches, key = [W, H, desk].join('|');
  if (key !== o.key) {
    const first = !o.key; o.key = key;
    o.geo = slots(o, W, H, desk);
    if (o.geo.cramped !== o.stage.classList.contains('cramped')) { o.stage.classList.toggle('cramped', o.geo.cramped); o.geo = slots(o, W, H, desk); }
    if (!first && !RM.matches) { o.stage.classList.add('tween'); clearTimeout(o.tw); o.tw = setTimeout(() => o.stage.classList.remove('tween'), 460); }
  }
  const { dw, dh, Ry, Rf, Rx } = o.geo;
  const cx = W / 2, cy = o.geo.up + Math.max(2, (H - o.geo.up - o.geo.down) / 2);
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
    const w = c.offsetWidth, h = c.offsetHeight;
    let x = cx + Rx * Math.cos(th) - w / 2, y = cy + r * Math.sin(th) - h / 2;
    x = Math.max(2, Math.min(W - w - 2, x)); y = Math.max(2, Math.min(H - h - 2, y));
    const front = j < 0.5 || j > o.n - 0.5, s = Math.sin(th);
    // 3D: cards nearer the front are larger; side cards turn to face outward; depth eases with the turn
    const depth = (s + 1) / 2, sc = 0.88 + 0.12 * depth, ry = -Math.cos(th) * 34, rx = (0.5 - depth) * 24;
    c.style.transform = `translate(${x}px,${y}px) rotateX(${rx}deg) rotateY(${ry}deg) scale(${sc})`;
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
    o.dev.classList.add('real'); o.dev.disabled = false;
    o.dev.setAttribute('aria-label', `Open the ${c.name} full size`);
  } else {
    o.dev.innerHTML = `<span class="mark" aria-hidden="true"><b>${two(o.sel + 1)}</b><span>${esc(s.card_title)}</span></span>`;
    o.dev.classList.remove('real'); o.dev.disabled = true; o.dev.removeAttribute('aria-label');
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
  const scr = o.el.closest('.screen');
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
function openViewer(o) {
  const c = o.p.stages[o.sel].centre; if (!c) return;
  vState = { o };
  vToggle.innerHTML = DESK.matches && c.desktop ? ['desktop', 'mobile'].map(m => `<button class="pill" type="button" data-m="${m}">${m === 'desktop' ? 'Desktop' : 'Mobile'}</button>`).join('') : '';
  $('#vLabel').textContent = o.p.device_label;
  showVersion(DESK.matches && c.desktop ? 'desktop' : 'mobile');
  viewer.hidden = false;
  const r = o.dev.getBoundingClientRect();
  if (!RM.matches) viewer.animate([
    { clipPath: `inset(${r.top}px ${innerWidth - r.right}px ${innerHeight - r.bottom}px ${r.left}px round 18px)` },
    { clipPath: 'inset(0px 0px 0px 0px round 0px)' }], { duration: 520, easing: 'cubic-bezier(.2,.7,.2,1)' });
  $('#vBack').focus();
}
function closeViewer() {
  if (!vState) return; const o = vState.o, r = o.dev.getBoundingClientRect();
  const done = () => { viewer.hidden = true; o.dev.focus({ preventScroll: true }); vState = null; };
  if (RM.matches) return done();
  viewer.animate([{ clipPath: 'inset(0px 0px 0px 0px round 0px)' },
    { clipPath: `inset(${r.top}px ${innerWidth - r.right}px ${innerHeight - r.bottom}px ${r.left}px round 18px)` }], { duration: 420, easing: 'ease-in' }).onfinish = done;
}
$('#vBack').addEventListener('click', closeViewer);
vToggle.addEventListener('click', e => { const b = e.target.closest('[data-m]'); if (b) showVersion(b.dataset.m); });

/* ---------- text version ---------- */
const textv = $('#textv');
function buildText() {
  const k = id => screens.find(s => s.id === id);
  $('#textvIn').innerHTML = `<button class="pill" type="button" id="tBack">← Back</button>
    <section><span class="crumb">00 — Home</span><h2>${esc(site.name)}</h2><p class="small">${esc(site.tagline)}</p><p>${esc(site.intro)}</p></section>
    ${projects.map((p, i) => `<section><span class="crumb">Case study ${i + 1}</span><h2>${esc(p.title)}</h2><p class="small">${esc(p.disclaimer)}</p>
      ${p.stages.map((s, j) => `<h3>${two(j + 1)} ${esc(s.sheet_title)}</h3><p>${esc(s.text_version)}</p>`).join('')}</section>`).join('')}
    <section><span class="crumb">${esc(k('cv').crumb)}</span><h2>CV</h2>${site.cv.entries.map(e => `<p><strong>${esc(e.role)}</strong> (${esc(e.when)}). ${esc(e.text)}</p>`).join('<br>')}</section>
    <section><span class="crumb">${esc(k('contact').crumb)}</span><h2>Contact</h2><p>${esc(site.contact.line)}</p>
      <div class="links">${site.contact.linkedin ? `<a class="pill" href="${esc(site.contact.linkedin)}">LinkedIn profile →</a>` : '<span class="pill" aria-disabled="true">LinkedIn profile →</span>'}
      ${site.contact.email ? `<a class="pill" href="mailto:${esc(site.contact.email)}">Email →</a>` : '<span class="pill" aria-disabled="true">Email →</span>'}</div></section>`;
  $('#tBack').addEventListener('click', closeText);
}
function openText() { textv.hidden = false; textv.scrollTop = 0; $('#tBack').focus(); }
function closeText() { textv.hidden = true; $('#textBtn').focus(); }
$('#textBtn').addEventListener('click', openText);

/* Theme toggle: dark ⇄ paper. Saved per device; otherwise follows the device setting. */
const themeBtn = $('#themeBtn');
function setTheme(t, save) {
  document.documentElement.dataset.theme = t;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.content = t === 'paper' ? '#F4F2ED' : '#0B0B0B';
  themeBtn.setAttribute('aria-pressed', t === 'paper');
  if (save) { try { localStorage.setItem('theme', t); } catch (e) {} }
}
setTheme(document.documentElement.dataset.theme || 'dark', false);
themeBtn.addEventListener('click', () => setTheme(document.documentElement.dataset.theme === 'paper' ? 'dark' : 'paper', true));
matchMedia('(prefers-color-scheme: light)').addEventListener('change', e => {
  let saved = null; try { saved = localStorage.getItem('theme'); } catch (x) {}
  if (!saved) setTheme(e.matches ? 'paper' : 'dark', false);
});

boot();
}
