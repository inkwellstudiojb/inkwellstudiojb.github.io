// 状态、首屏底图定位、秤、玩具、起雾、小票
const $ = (s, el = document) => el.querySelector(s), $$ = (s, el = document) => [...el.querySelectorAll(s)];
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

export const state = { name: 'Biscuit', shape: 'round', grams: 0, treat: { n: 'Chicken liver bites', rm: 9 },
  toys: new Set(), height: 42, day: 'Sat', time: '11:00', washOn: false };

const onVisible = (el, fn) => new IntersectionObserver(([e]) => fn(e.isIntersecting), { rootMargin: '120px' }).observe(el);
const radios = (group, fn) => group.addEventListener('click', e => {
  const b = e.target.closest('[role=radio]'); if (!b) return;
  $$('[role=radio]', group).forEach(x => x.setAttribute('aria-checked', x === b)); fn(b);
});

/* ---- 首屏底图：按铜牌挂点对位（数值来自 Blender 导出的 meta.json） ---- */
const PLATE = {
  wide: { w: 2400, h: 1500, ax: .69284, ay: .67043, dx: .09182, tx: .69, ty: .50 },
  tall: { w: 1170, h: 2200, ax: .5, ay: .5904, dx: .17706, tx: .5, ty: .555 },
};
export const anchor = { x: 0, y: 0, r: 60 };
const plate = $('#plate'), hero = $('#tag');
function fitPlate() {
  const W = hero.clientWidth, H = hero.clientHeight, p = matchMedia('(max-aspect-ratio: 4/5)').matches ? PLATE.tall : PLATE.wide;
  const s = Math.max(W / p.w, H / p.h), w = p.w * s, h = p.h * s;
  const ox = Math.min(0, Math.max(W - w, p.tx * W - p.ax * w));
  const tablet = p === PLATE.tall && W >= 640;   // 平板直向：项圈让到标题下面，牌子缩一点
  const oy = Math.min(0, Math.max(H - h, tablet ? 140 - .23 * h : p.ty * H - p.ay * h));
  Object.assign(plate.style, { width: w + 'px', height: h + 'px', transform: `translate(${ox}px,${oy}px)` });
  anchor.x = ox + p.ax * w; anchor.y = oy + p.ay * h; anchor.r = p.dx * w * (.043 / .05) * (tablet ? .76 : 1);
  dispatchEvent(new Event('anchor'));
}
new ResizeObserver(fitPlate).observe(hero);

/* ---- 名字 ---- */
const input = $('#name');
function setName() {
  state.name = input.value.trim() || 'your dog';
  $$('.dog').forEach(e => e.textContent = state.name);
  dispatchEvent(new Event('dogname')); bill();
}
input.addEventListener('input', setName);
input.addEventListener('focus', () => input.select());
$('#stamp').addEventListener('submit', e => { e.preventDefault(); input.blur(); $('#treats').scrollIntoView(); });
radios($('.shapes'), b => { state.shape = b.dataset.shape; dispatchEvent(new Event('shape')); bill(); });

/* ---- 秤 ---- */
const scaleEl = $('#scale'), pics = $$('img', scaleEl), needle = $('#needle'), hand = $('#hand'), drops = $('#drops');
const DIAL = { cx: .5, cy: .71063, r: .11434 };
function placeNeedle() {
  const w = scaleEl.clientWidth, h = scaleEl.clientHeight, size = DIAL.r * w * 2;
  Object.assign(needle.style, { width: size + 'px', height: size + 'px', left: DIAL.cx * w - size / 2 + 'px', top: DIAL.cy * h - size / 2 + 'px' });
}
new ResizeObserver(placeNeedle).observe(scaleEl);

let grams = 0, shown = 0, vel = 0, holding = false, held = 0, raf = 0, last = 0, spawn = 0;
function tickScale(t) {
  const dt = Math.min(.04, (t - last) / 1000 || .016); last = t;
  if (holding) {
    held += dt; grams = Math.min(500, grams + dt * (70 + Math.min(held, 2) * 60));
    if ((spawn += dt) > .07 && !still && grams < 500) { spawn = 0; drop(); }
  }
  // 弹簧指针：过冲一点再停
  vel += (grams - shown) * 140 * dt; vel *= Math.pow(.0009, dt * 1.6); shown += vel * dt;
  if (still) { shown = grams; vel = 0; }
  draw();
  raf = (holding || Math.abs(grams - shown) > .3 || Math.abs(vel) > 1) ? requestAnimationFrame(tickScale) : (shown = grams, draw(), 0);
}
function draw() {
  hand.setAttribute('transform', `rotate(${-135 + Math.max(-6, Math.min(510, shown)) * .54})`);
  const lv = Math.max(0, Math.min(5, grams / 100)), lo = Math.floor(lv), f = lv - lo;
  pics.forEach((p, i) => p.style.opacity = i === lo || i === 0 && lo === 0 ? 1 : i === lo + 1 ? Math.min(1, f * 1.6) : 0);
  const g = Math.round(grams / 5) * 5; state.grams = g;
  $('#grams').textContent = g; $('#treatRM').textContent = 'RM' + Math.round(g / 100 * state.treat.rm);
}
function drop() {
  const i = document.createElement('i'), h = scaleEl.clientHeight;
  i.style.left = 38 + Math.random() * 22 + '%'; i.style.setProperty('--to', h * (.24 - grams / 500 * .07) + 'px');
  i.style.setProperty('--r', Math.random() * 500 - 250 + 'deg');
  drops.append(i); setTimeout(() => i.remove(), 450);
}
const run = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(tickScale); } };
const scoop = $('#scoop');
let downAt = 0;
function start() { if (holding) return; holding = true; held = 0; downAt = performance.now(); scoop.classList.add('on'); run(); }
function stop() {
  if (!holding) return; holding = false; scoop.classList.remove('on');
  if (performance.now() - downAt < 250) { grams = Math.min(500, grams + 50); for (let i = 0; i < 4 && !still; i++) setTimeout(drop, i * 50); }
  grams = Math.round(grams / 5) * 5; run(); setTimeout(bill, 0); draw();
}
scoop.addEventListener('pointerdown', e => { scoop.setPointerCapture(e.pointerId); start(); });
['pointerup', 'pointercancel', 'lostpointercapture', 'blur'].forEach(n => scoop.addEventListener(n, stop));
scoop.addEventListener('keydown', e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); start(); } });
scoop.addEventListener('keyup', e => { if (e.key === ' ' || e.key === 'Enter') stop(); });
scoop.addEventListener('contextmenu', e => e.preventDefault());
$('#tip').addEventListener('click', () => { grams = 0; run(); setTimeout(bill, 0); draw(); });
radios($('.jars'), b => { state.treat = { n: b.dataset.n, rm: +b.dataset.rm }; draw(); bill(); });

/* ---- 玩具：verlet 物理。长玩具两个点，自然会转 ---- */
const TOYS = [
  { id: 'tennis', n: 'Felt ball', d: 'Survives the washing machine', rm: 8, size: 1, r: .39 },
  { id: 'ball', n: 'Knobbly chew ball', d: 'Natural rubber, floats', rm: 24, size: 1.15, r: .40 },
  { id: 'rope', n: 'Tug rope', d: 'Cotton, two knots', rm: 19, size: 1.9, r: .15, long: .33 },
  { id: 'bone', n: 'Nylon bone', d: 'For the determined chewer', rm: 22, size: 1.45, r: .19, long: .29 },
  { id: 'disc', n: 'Soft flyer', d: 'Gentle on teeth', rm: 26, size: 1.45, r: .40 },
  { id: 'duck', n: 'Bath duck', d: 'Squeaks. Sorry.', rm: 12, size: 1.1, r: .34, upright: true },
];
const yard = $('#yard'), basket = $('#basket'), label = $('#label'), shelf = $('#shelf');
let W = 0, H = 0, unit = 120, bodies = [], yardOn = false, yraf = 0, grab = null;
function info(t) { label.innerHTML = `${t.n} · RM${t.rm}<small>${t.d}</small>`; }
function take(t, on = !state.toys.has(t.id)) {
  on ? state.toys.add(t.id) : state.toys.delete(t.id);
  $(`[data-toy=${t.id}]`, shelf).setAttribute('aria-pressed', on);
  const b = bodies.find(b => b.t === t);
  if (b) {
    b.el.hidden = on;
    if (!on) b.pts.forEach((p, i) => { p.x = p.px = W * .45 + i * b.half * 2; p.y = p.py = H * .5; p.px += 6; });
  }
  $('#bitems').innerHTML = [...state.toys].map(id => `<img src="img/toy-${id}.webp" alt="">`).join('');
  $('#bcount').textContent = state.toys.size ? `${state.toys.size} toy${state.toys.size > 1 ? 's' : ''} going home` : 'empty';
  bill();
}
TOYS.forEach(t => {
  const li = document.createElement('li');
  li.innerHTML = `<button data-toy="${t.id}" aria-pressed="false">${t.n} RM${t.rm}</button>`;
  li.firstChild.addEventListener('click', () => { info(t); take(t); });
  shelf.append(li);
});
function build() {
  const nw = yard.clientWidth, nh = yard.clientHeight; if (!nw) return;
  W = nw; H = nh; unit = Math.max(94, Math.min(190, W * .125 + 24));
  if (!bodies.length) bodies = TOYS.map((t, i) => {
    const el = new Image(); el.src = `img/toy-${t.id}.webp`; el.className = 'toy'; el.alt = ''; el.draggable = false; yard.append(el);
    const b = { t, el, a: 0, pts: [] };
    const x = (.08 + i * .135) * W, y = H * (.3 + (i % 3) * .14), h = (t.long || 0) * unit * t.size;
    for (const s of t.long ? [-1, 1] : [1]) b.pts.push({ x: x + s * h, y, px: x + s * h - (i % 2 ? 2 : -2), py: y });
    el.addEventListener('pointerdown', e => down(e, b));
    el.hidden = state.toys.has(t.id);
    return b;
  });
  bodies.forEach(b => { b.s = unit * b.t.size; b.rad = b.s * b.t.r; b.half = (b.t.long || 0) * b.s; b.el.style.width = b.s + 'px'; });
}
new ResizeObserver(() => { build(); step(); paint(); }).observe(yard);

function down(e, b) {
  e.preventDefault(); b.el.setPointerCapture(e.pointerId);
  const q = local(e), p = b.pts.reduce((m, p) => Math.hypot(p.x - q.x, p.y - q.y) < Math.hypot(m.x - q.x, m.y - q.y) ? p : m);
  grab = { b, p, x: q.x, y: q.y, ox: p.x - q.x, oy: p.y - q.y }; b.el.style.zIndex = 4; info(b.t);
  b.el.onpointermove = m => { if (!grab) return; const q = local(m); grab.x = q.x; grab.y = q.y; };
  b.el.onpointerup = b.el.onpointercancel = () => {
    if (!grab) return;
    if (overBasket(grab)) take(b.t, true);
    basket.classList.remove('hot'); b.el.style.zIndex = ''; grab = null;
  };
}
const local = e => { const r = yard.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
const overBasket = g => g.x > basket.offsetLeft - 10 && g.y > basket.offsetTop - 30;

function step() {
  const live = bodies.filter(b => !b.el.hidden), bx = basket.offsetLeft, by = basket.offsetTop;
  for (const b of live) for (const p of b.pts) {
    const vx = (p.x - p.px) * .992, vy = (p.y - p.py) * .992;
    p.px = p.x; p.py = p.y; p.x += vx; p.y += vy + .55;
  }
  if (grab) {
    const { p, x, y, ox, oy } = grab;
    p.px = p.x; p.py = p.y; p.x += (x + ox - p.x) * .6; p.y += (y + oy - p.y) * .6;
    basket.classList.toggle('hot', overBasket(grab));
  }
  for (let it = 0; it < 4; it++) {
    for (const b of live) {
      if (b.half) {
        const [p, q] = b.pts, dx = q.x - p.x, dy = q.y - p.y, d = Math.hypot(dx, dy) || 1, k = (d - 2 * b.half) / d / 2;
        p.x += dx * k; p.y += dy * k; q.x -= dx * k; q.y -= dy * k;
      }
      for (const p of b.pts) {
        const vx = p.x - p.px, vy = p.y - p.py, r = b.rad;
        if (p.x < r) { p.x = r; p.px = r + vx * .7; }
        if (p.x > W - r) { p.x = W - r; p.px = p.x + vx * .7; }
        if (p.y > H - r) { p.y = H - r; p.py = p.y + vy * .55; p.px += vx * .06; }
        if (p.y < r) { p.y = r; p.py = r + vy * .6; }
        if (grab?.b !== b && p.x + r > bx && p.y + r > by) {          // 篮子是实的，拿在手上才放得进去
          if (p.x + r - bx < p.y + r - by) { p.x = bx - r; p.px = p.x + vx * .6; } else { p.y = by - r; p.py = p.y + vy * .5; }
        }
      }
    }
    for (let i = 0; i < live.length; i++) for (let j = i + 1; j < live.length; j++)
      for (const p of live[i].pts) for (const q of live[j].pts) {
        const dx = q.x - p.x, dy = q.y - p.y, d = Math.hypot(dx, dy) || 1, min = live[i].rad + live[j].rad;
        if (d >= min) continue;
        const k = (min - d) / d / 2; p.x -= dx * k; p.y -= dy * k; q.x += dx * k; q.y += dy * k;
      }
  }
}
function paint() {
  for (const b of bodies) {
    const [p, q] = b.pts;
    const x = q ? (p.x + q.x) / 2 : p.x, y = q ? (p.y + q.y) / 2 : p.y;
    b.a = q ? Math.atan2(q.y - p.y, q.x - p.x) : b.t.upright ? Math.max(-.5, Math.min(.5, (p.x - p.px) * .05)) : b.a + (p.x - p.px) / b.rad;
    b.el.style.transform = `translate(${x - b.s / 2}px,${y - b.s / 2}px) rotate(${b.a}rad)`;
  }
}
let acc = 0, ylast = 0;
function loop(t) {
  acc = Math.min(.1, acc + (t - ylast) / 1000); ylast = t;
  while (acc > 1 / 60) { step(); acc -= 1 / 60; }
  paint(); yraf = yardOn && !document.hidden ? requestAnimationFrame(loop) : 0;
}
let tossed = false;
new IntersectionObserver(([e]) => {   // 第一次看到时把玩具抛起来
  if (!e.isIntersecting || tossed || still) return; tossed = true;
  bodies.forEach((b, i) => b.pts.forEach(p => { p.py = p.y + 14 + (i % 3) * 5; p.px = p.x - (i % 2 ? 4 : -4); }));
}, { threshold: .55 }).observe(yard);
onVisible(yard, on => { yardOn = on; if (on && !yraf) { ylast = performance.now(); yraf = requestAnimationFrame(loop); } });
document.addEventListener('visibilitychange', () => { if (!document.hidden && yardOn && !yraf) { ylast = performance.now(); yraf = requestAnimationFrame(loop); } });

/* ---- 起雾的玻璃 ---- */
const fog = $('#fog'), fx = fog.getContext('2d'), hint = $('#wipehint');
let wiped = false, prev = null;
function mist() {
  const w = fog.width = fog.clientWidth, h = fog.height = fog.clientHeight; if (!w || wiped) return;
  fx.globalCompositeOperation = 'source-over';
  fx.fillStyle = 'rgba(233,242,247,.80)'; fx.fillRect(0, 0, w, h);
  let seed = 5; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  for (let i = 0; i < w * h / 700; i++) {   // 水珠
    const x = rnd() * w, y = rnd() * h, r = .6 + rnd() ** 4 * 5;
    fx.fillStyle = 'rgba(120,155,185,.30)'; fx.beginPath(); fx.arc(x, y, r, 0, 7); fx.fill();
    fx.fillStyle = 'rgba(255,255,255,.95)'; fx.beginPath(); fx.arc(x - r * .3, y - r * .35, r * .45, 0, 7); fx.fill();
  }
  fx.globalCompositeOperation = 'destination-out';
  // 雾上先按了一个爪印，让人知道下面有东西、可以擦
  const u = Math.min(w, h) * .13;
  fx.save(); fx.translate(w * .55, h * .68); fx.rotate(.22); fx.filter = 'blur(5px)'; fx.fillStyle = '#000';
  const blob = (x, y, rx, ry, a) => { fx.beginPath(); fx.ellipse(x * u, y * u, rx * u, ry * u, a, 0, 7); fx.fill(); };
  blob(0, .55, .9, .72, 0); blob(-1.05, -.3, .34, .46, -.45); blob(-.4, -.85, .37, .52, -.12); blob(.42, -.85, .37, .52, .14); blob(1.07, -.28, .34, .46, .48);
  fx.restore();
}
new ResizeObserver(mist).observe(fog);
function wipe(x, y) {
  const r = Math.max(46, fog.width * .09);
  const from = prev || { x, y }, n = Math.ceil(Math.hypot(x - from.x, y - from.y) / (r * .25)) || 1;
  for (let i = 1; i <= n; i++) {
    const cx = from.x + (x - from.x) * i / n, cy = from.y + (y - from.y) * i / n;
    const g = fx.createRadialGradient(cx, cy, r * .45, cx, cy, r); g.addColorStop(0, '#000'); g.addColorStop(1, '#0000');
    fx.fillStyle = g; fx.beginPath(); fx.arc(cx, cy, r, 0, 7); fx.fill();
  }
  prev = { x, y }; hint.style.opacity = 0;
}
fog.addEventListener('pointermove', e => wipe(e.offsetX, e.offsetY));
fog.addEventListener('pointerdown', e => { prev = null; wipe(e.offsetX, e.offsetY); });
['pointerleave', 'pointerup', 'pointercancel'].forEach(n => fog.addEventListener(n, () => prev = null));
$('#unfog').addEventListener('click', e => { wiped = true; fx.clearRect(0, 0, fog.width, fog.height); hint.style.opacity = 0; e.target.hidden = true; });

/* ---- 洗澡 ---- */
const SIZES = [
  { max: 34, n: 'Small wash', rm: 45, d: 'Warm bath, blow dry, nails and ears. About 45 minutes.' },
  { max: 54, n: 'Medium wash', rm: 65, d: 'Warm bath, blow dry, nails and ears. About 75 minutes.' },
  { max: 99, n: 'Large wash', rm: 95, d: 'Two people, two towels, nails and ears. About 2 hours.' },
];
const wash = () => SIZES.find(s => state.height <= s.max);
const DAYS = { Tue: 'Tuesday', Wed: 'Wednesday', Thu: 'Thursday', Fri: 'Friday', Sat: 'Saturday', Sun: 'Sunday' };
const [dayBox, timeBox] = $$('.days');
const chips = (box, list, key) => {
  box.innerHTML = list.map(v => `<button type="button" role="radio" aria-checked="${state[key] === v}">${v}</button>`).join('');
  radios(box, b => { state[key] = b.textContent; state.washOn = true; bill(); });
};
chips(dayBox, Object.keys(DAYS), 'day'); chips(timeBox, ['10:00', '11:00', '14:00', '16:00'], 'time');
$('#height').addEventListener('input', e => {
  state.height = +e.target.value; state.washOn = true; $('#hout').textContent = state.height + ' cm';
  const s = wash(); $('#sizeName').textContent = s.n; $('#washRM').textContent = 'RM' + s.rm; $('#sizeInc').textContent = s.d; bill();
});

$('#addwash').addEventListener('click', () => { state.washOn = true; bill(); });

/* ---- 小票 ---- */
function bill() {
  const rows = [[`Brass name tag`, `${state.shape}, stamped “${state.name}”`, 28]];
  if (state.grams) rows.push([state.treat.n, state.grams + ' g', Math.round(state.grams / 100 * state.treat.rm)]);
  for (const t of TOYS) if (state.toys.has(t.id)) rows.push([t.n, 'from the basket', t.rm]);
  if (state.washOn) rows.push([wash().n, `${DAYS[state.day]} ${state.time}, ${state.height} cm`, wash().rm]);
  const lines = $('#lines'); lines.textContent = '';
  for (const [a, b, c] of rows) {
    const d = document.createElement('div'), dt = document.createElement('dt'), sm = document.createElement('small'), dd = document.createElement('dd');
    dt.textContent = a; sm.textContent = b; dt.append(sm); dd.textContent = 'RM' + c; d.append(dt, dd); lines.append(d);
  }
  const total = 'RM' + rows.reduce((s, r) => s + r[2], 0);
  const pile = [];
  if (state.grams) pile.push(['scale' + Math.max(1, Math.min(5, Math.round(state.grams / 100))), 'big']);
  for (const id of state.toys) pile.push(['toy-' + id, '']);
  if (state.washOn && !state.toys.has('duck')) pile.push(['toy-duck', 'small']);
  $('#pile').innerHTML = pile.map(([n, c], i) => `<img class="${c}" style="--r:${(i % 2 ? 1 : -1) * (4 + i)}deg" src="img/${n}.webp" alt="">`).join('');
  $('#total').textContent = total; $('#pill').textContent = total; $('#dayBig').textContent = DAYS[state.day];
}
const paper = $('#paper');
new IntersectionObserver(([e]) => { if (e.isIntersecting) paper.classList.add('out'); }, { threshold: .15 }).observe($('.printer'));
const torn = on => { paper.classList.toggle('torn', on); $('#tear').hidden = on; $('#sent').hidden = !on; $('#reprint').hidden = !on; };
$('#tear').addEventListener('click', () => torn(true));
$('#reprint').addEventListener('click', () => torn(false));
bill();
