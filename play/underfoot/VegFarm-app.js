// 菜畦（拔菜）、生长天数、木箱清单、送货单。3D 木箱在 VegFarm-box.js。
export const VEG = {
  carrot: { name: 'Carrot', each: 'per root', price: 2.5, max: 6 },
  daikon: { name: 'Daikon', each: 'per root', price: 4, max: 3 },
  radish: { name: 'Red radish', each: 'per root', price: 1.2, max: 8 },
  beet: { name: 'Beetroot', each: 'per root', price: 3.5, max: 4 },
  onion: { name: 'Spring onion', each: 'per bunch', price: 2, max: 4 },
};
export const crate = { carrot: 0, daikon: 0, radish: 0, beet: 0, onion: 0 };
const CRATE_FEE = 8;
const $ = (s) => document.querySelector(s);
const still = matchMedia('(prefers-reduced-motion: reduce)');
const el = (tag, cls, parent) => { const e = document.createElement(tag); if (cls) e.className = cls; parent?.append(e); return e; };
const img = (src, cls, parent) => { const e = el('img', cls, parent); e.src = src; e.alt = ''; e.draggable = false; return e; };

/* ---------- 木箱清单（全页共用） ---------- */
const money = (n) => 'RM ' + n.toFixed(2);
const total = () => Object.entries(crate).reduce((s, [k, n]) => s + n * VEG[k].price, CRATE_FEE);
const rows = $('#rows');
for (const [k, v] of Object.entries(VEG)) {
  const li = el('li', '', rows);
  li.innerHTML = `<span>${v.name}<small>${money(v.price)} ${v.each}</small></span>
    <button type="button" data-k="${k}" data-d="-1" aria-label="Remove one ${v.name}">−</button><output id="n-${k}">0</output>
    <button type="button" data-k="${k}" data-d="1" aria-label="Add one ${v.name}">+</button>`;
}
export function change(k, d) {
  const n = Math.max(0, Math.min(VEG[k].max, crate[k] + d));
  if (n === crate[k]) return;
  crate[k] = n; refresh();
}
function refresh() {
  let count = 0; const list = $('#docket-list'); list.textContent = '';
  for (const [k, n] of Object.entries(crate)) {
    count += n;
    $('#n-' + k).textContent = n;
    rows.querySelector(`[data-k="${k}"][data-d="-1"]`).disabled = !n;
    rows.querySelector(`[data-k="${k}"][data-d="1"]`).disabled = n >= VEG[k].max;
    if (n) el('li', '', list).innerHTML = `<span>${VEG[k].name} × ${n}</span><span>${money(n * VEG[k].price)}</span>`;
  }
  if (!count) el('li', '', list).textContent = 'Empty crate. Pull something first.';
  $('#count').textContent = count;
  $('#total').textContent = $('#docket-sum').textContent = money(total());
  $('#tie').disabled = !count; $('#stamp').hidden = true;
  dispatchEvent(new CustomEvent('crate'));
}
rows.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) change(b.dataset.k, +b.dataset.d); });
$('#fill').onclick = () => Object.entries({ carrot: 3, daikon: 1, radish: 5, beet: 2, onion: 2 }).forEach(([k, n]) => change(k, n - crate[k]));

/* ---------- 送货日 ---------- */
const picks = [];
for (let d = new Date(), i = 1; picks.length < 3; i++) {
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate() + i);
  if ([2, 4, 6].includes(x.getDay())) picks.push(x);
}
picks.forEach((d, i) => {
  const wd = d.toLocaleDateString('en-GB', { weekday: 'short' }), mo = d.toLocaleDateString('en-GB', { month: 'short' });
  const l = el('label', '', $('#days-pick'));
  l.innerHTML = `<input type="radio" name="morning" value="${wd} ${d.getDate()} ${mo}" ${i ? '' : 'checked'}><span>${wd}<b>${d.getDate()}</b>${mo}</span>`;
});
const setDay = () => { $('#docket-day').textContent = $('input[name=morning]:checked').value; $('#stamp').hidden = true; };
$('#days-pick').onchange = setDay; setDay();
$('#tie').onclick = () => { $('#stamp').hidden = false; };
refresh();

/* ---------- 菜畦 ---------- */
const meta = await (await fetch('img/meta.json')).json();
const patch = $('#patch'), bed = $('#bed');
// [菜, 横向位置(相对中线的米), 手机横向位置(null=手机不放), 前后错开(米)]
const PLOTS = [
  ['onion', -.50, null, .004], ['radish', -.36, -.142, -.004], ['carrot', -.205, -.062, .006],
  ['daikon', -.02, .040, -.002], ['beet', .175, .135, .004], ['radish', .325, null, -.006], ['carrot', .455, null, .003],
];
let plants = [];

function layout() {
  patch.textContent = ''; plants = [];
  const W = bed.clientWidth, H = bed.clientHeight, small = W < 640;
  const S = small ? Math.min(W / .36, H * 1.22) : Math.min(H * 1.12, W / (W < 900 ? .82 : 1.08));   // 屏幕像素 / 米
  const soilY = H * (small ? (H < 700 ? .645 : .665) : (W < 900 && H > W ? .745 : .715));
  // 远处的田和山：地面接在土面下面一点
  const land = bed.querySelector('.land'), lh = Math.max(W / (2560 / 900), H * (small ? .52 : .42));
  Object.assign(land.style, { height: lh + 'px', width: lh * (2560 / 900) + 'px', top: soilY - lh * .9 + 'px' });

  const b = meta.bed, bi = img('img/bed.webp?v=2', 'bedimg', patch);
  const bw = Math.max(b.w * S, W + 40), bk = bw / b.w;
  Object.assign(bi.style, { width: bw + 'px', left: (W - bw) / 2 + 'px', top: soilY - b.soil * bk + 'px', zIndex: 1 });
  // 视口比菜畦图高时，底下用土色接住
  const under = el('div', 'bedimg', patch);
  Object.assign(under.style, { left: 0, right: 0, top: soilY + .07 * bk + 'px', bottom: 0, background: 'linear-gradient(#25170a, #422C03 70%)', zIndex: 0 });

  PLOTS.forEach(([kind, dx, mx, dz], i) => {
    const off = small ? mx : dx; if (off === null || Math.abs(off * S) > W / 2 - (small ? 0 : 30)) return;
    const m = meta[kind], x = W / 2 + off * S, y = soilY + dz * S;
    const hole = el('div', 'hole', patch);
    const hw = m.halfw * S;
    Object.assign(hole.style, { left: x - hw * 1.3 + 'px', top: y - hw * .42 + 'px', width: hw * 2.6 + 'px', height: hw * .84 + 'px', zIndex: 2 });
    const veg = img(`img/${kind}.webp`, 'veg', patch);
    const w = m.w * S, h = m.h * S, top = y - m.soil * S, flip = i > 4;
    Object.assign(veg.style, { width: w + 'px', height: h + 'px', left: x - m.cx * S + 'px', top: top + 'px', zIndex: 3 });
    veg.style.setProperty('--soil-pct', (m.soil / m.h) * 100 + '%');
    if (flip) veg.style.transformOrigin = `${(m.cx / m.w) * 100}% ${(m.soil / m.h) * 100}%`;
    const r = meta.rim, rk = Math.max(.8, m.halfw / r.halfw) * S;
    const rim = img(`img/rim${i % 3}.webp?v=2`, 'rim', patch);
    Object.assign(rim.style, { width: r.w * rk + 'px', left: x - (r.w / 2) * rk + 'px', top: y - r.soil * rk + 'px', zIndex: 4 });

    const grip = el('button', 'grip', patch);
    grip.type = 'button';
    grip.setAttribute('aria-label', `Pull up the ${VEG[kind].name.toLowerCase()}`);
    const gw = Math.min(w * .7, S * .11), gh = m.soil * S * (kind === 'onion' ? .8 : .92);
    Object.assign(grip.style, { left: x - gw / 2 + 'px', top: y - gh + 'px', width: gw + 'px', height: gh + 'px' });
    const peg = el('div', 'peg', patch);
    peg.innerHTML = `<b>${VEG[kind].name}</b>${money(VEG[kind].price)}`;
    const half = peg.offsetWidth / 2 + 2;
    Object.assign(peg.style, { left: Math.max(half, Math.min(W - half, x)) + 'px', top: y + (small ? (i % 2 ? (H < 700 ? 30 : 46) : (H < 700 ? 4 : 12)) : 40) + 'px' });

    const p = { kind, veg, grip, hole, rim, peg, x, y, S, depth: (m.h - m.soil) * S, top, h, d: 0, gone: false };
    set(p, 0); bind(p); plants.push(p);
  });
}

// d = 往上拔了多少像素。土面以下的部分裁掉，拔多少露多少。
function set(p, d, tilt = 0) {
  p.d = d;
  const under = p.top + p.h - d - p.y;
  p.veg.style.clipPath = under > 0 ? `inset(-40px -40px ${under}px -40px)` : 'none';
  p.veg.style.transform = `translateY(${-d}px) rotate(${tilt}deg)`;
}

function crumbs(p, n, spread) {
  if (still.matches) return;
  for (let i = 0; i < n; i++) {
    const c = img(`img/crumb${i % 5}.webp?v=2`, 'crumb', patch), s = 5 + Math.random() ** 2 * p.S * .022;
    const x = p.x + (Math.random() - .5) * p.S * .045, y = p.y - p.d * Math.random() * .6;
    Object.assign(c.style, { width: s + 'px', left: x + 'px', top: y + 'px', zIndex: 6 });
    const vx = (Math.random() - .5) * spread, up = 30 + Math.random() * 110, fall = p.y - y + Math.random() * 30, spin = Math.random() * 540 - 270;
    c.animate([
      { transform: 'none', offset: 0 },
      { transform: `translate(${vx * .5}px,${-up}px) rotate(${spin / 2}deg)`, offset: .38, easing: 'cubic-bezier(.5,0,1,1)' },
      { transform: `translate(${vx}px,${fall}px) rotate(${spin}deg)`, offset: 1 },
    ], { duration: 520 + Math.random() * 260, easing: 'cubic-bezier(0,0,.4,1)', fill: 'forwards' })
      .finished.then(() => c.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 500, delay: 900, fill: 'forwards' }).finished).then(() => c.remove());
  }
}

function tween(p, to, ms, ease, done) {
  const from = p.d, t0 = performance.now();
  if (still.matches) { set(p, to); done?.(); return; }
  (function step(t) {
    const k = Math.min(1, Math.max(0, (t - t0) / ms));
    set(p, from + (to - from) * ease(k));
    if (k < 1) requestAnimationFrame(step); else done?.();
  })(t0);
}
const back = (k) => 1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2;
const out = (k) => 1 - (1 - k) ** 3;

function harvest(p) {
  p.gone = true; p.grip.disabled = true;
  crumbs(p, 16, 220);
  p.hole.style.opacity = 1; p.peg.classList.add('gone');
  tween(p, p.depth + 40, 260, out, () => {
    // 飞进右上角的箱子
    const target = $('.crate-link').getBoundingClientRect(), box = bed.getBoundingClientRect();
    const dx = target.right - box.left - 20 - p.x, dy = target.top - box.top + 20 - (p.y - p.d);
    const from = p.veg.style.transform;
    p.veg.style.zIndex = 20;
    const land = () => {
      p.veg.style.visibility = 'hidden';
      change(p.kind, 1);
      const b = $('#count'); b.classList.add('bump'); setTimeout(() => b.classList.remove('bump'), 250);
      say();
    };
    if (still.matches) return land();
    p.veg.animate([{ transform: from }, { transform: `translate(${dx}px,${dy}px) rotate(40deg) scale(.08)` }],
      { duration: 480, delay: 180, easing: 'cubic-bezier(.6,-.25,.7,1)', fill: 'forwards' }).finished.then(land);
  });
}

function say() {
  const got = plants.filter((p) => p.gone).map((p) => VEG[p.kind].name.toLowerCase());
  $('#pulled').textContent = got.length ? `${got.length} from this bed in your crate. Last one: ${got.at(-1)}.` : '';
  $('#pulled').hidden = !got.length;
  $('#replant').hidden = !got.length;
}

function bind(p) {
  let start = null, free = false, moved = 0;
  p.grip.addEventListener('pointerdown', (e) => {
    if (p.gone) return;
    start = e.clientY; free = false; moved = 0;
    p.grip.setPointerCapture(e.pointerId);
  });
  p.grip.addEventListener('pointermove', (e) => {
    if (start === null) return;
    const dy = Math.max(0, start - e.clientY); moved = Math.max(moved, dy);
    const hold = 56;                                     // 拉过这个距离，土才松手
    if (!free && dy > hold) { free = true; crumbs(p, 9, 140); p.hole.style.opacity = 1; }
    const tension = Math.min(dy, hold) * .22;
    set(p, free ? tension + (dy - hold) * 1.15 : tension, free ? (e.clientX % 9 - 4) * .3 : Math.sin(dy * .7) * (dy / hold) * 1.6);
    if (p.d >= p.depth * .92) { start = null; harvest(p); }
  });
  const end = () => {
    if (start === null) return;
    start = null;
    if (moved < 6) return;                               // 单纯点一下交给 click
    if (p.d > p.depth * .45) harvest(p);
    else { tween(p, 0, 420, back); p.hole.style.opacity = 0; }
  };
  p.grip.addEventListener('pointerup', end);
  p.grip.addEventListener('pointercancel', () => { if (start !== null) { start = null; tween(p, 0, 300, back); p.hole.style.opacity = 0; } });
  p.grip.addEventListener('click', () => {               // 点一下或按 Enter：自动拔
    if (p.gone || moved >= 6) { moved = 0; return; }
    const keyboard = document.activeElement === p.grip;
    p.grip.disabled = true;
    if (keyboard) (plants.find((q) => !q.gone && q !== p && !q.grip.disabled)?.grip || $('.soil-foot .btn')).focus({ preventScroll: true });
    tween(p, 14, 260, out, () => { crumbs(p, 8, 140); tween(p, p.depth * .7, 300, out, () => harvest(p)); });
  });
}

$('#replant').onclick = () => { layout(); say(); };
layout();
let lastW = bed.clientWidth, lastH = bed.clientHeight, timer;
addEventListener('resize', () => {
  clearTimeout(timer);
  timer = setTimeout(() => {
    // 手机地址栏收放只改一点高度，不重种
    if (bed.clientWidth === lastW && Math.abs(bed.clientHeight - lastH) < 90) return;
    lastW = bed.clientWidth; lastH = bed.clientHeight; layout(); say();
  }, 200);
});

/* ---------- 生长天数 ---------- */
const canvas = $('#grow'), ctx = canvas.getContext('2d'), scrub = $('#scrub');
const STAGES = [
  [0, 'Two seed leaves. Nothing to see downstairs yet.'], [3, 'We thin the row so each one gets room.'],
  [6, 'The root goes down first, then it fattens.'], [9, 'Colour deepens. Sugar builds on cool hill nights.'],
  [12, 'Shoulders push at the soil. Ready.'],
];
let frames = [];
function draw() {
  const i = +scrub.value;
  $('#day').textContent = meta.grow.days[i];
  $('#stage').textContent = STAGES.filter(([k]) => k <= i).at(-1)[1];
  scrub.setAttribute('aria-valuetext', `Day ${meta.grow.days[i]}`);
  if (frames[i]?.complete) { ctx.clearRect(0, 0, canvas.width, canvas.height); ctx.drawImage(frames[i], 0, 0, canvas.width, canvas.height); }
}
function loadFrames() {
  frames = meta.grow.days.map((_, i) => { const f = new Image(); f.src = `img/grow${String(i).padStart(2, '0')}.webp?v=5`; f.onload = () => { if (+scrub.value === i) draw(); }; return f; });
}
new IntersectionObserver((es, o) => { if (es[0].isIntersecting) { loadFrames(); o.disconnect(); } }, { rootMargin: '600px' }).observe(canvas);
scrub.oninput = draw;
let dragging = false;
const seek = (e) => { const r = canvas.getBoundingClientRect(); scrub.value = Math.round(Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * 13); draw(); };
canvas.addEventListener('pointerdown', (e) => { dragging = true; canvas.setPointerCapture(e.pointerId); seek(e); });
canvas.addEventListener('pointermove', (e) => dragging && seek(e));
canvas.addEventListener('pointerup', () => (dragging = false));
canvas.addEventListener('pointercancel', () => (dragging = false));
draw();
