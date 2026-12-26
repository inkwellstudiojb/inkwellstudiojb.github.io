// 悬吊花海：每朵花有自己的纵深，滚动 = 往里走；鼠标经过像碰到一根垂线，摆开再荡回来。
(() => {
  const cv = document.getElementById('garden'), g = cv.getContext('2d');
  const walk = document.querySelector('.walk'), hero = document.getElementById('hero'), inside = document.getElementById('inside');
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const NAMES = ['rose_blush', 'carn_pink', 'carn_cream', 'anemone', 'cosmos', 'tulip', 'rose_deep', 'filler', 'leaves'];
  const img = {};
  for (const n of NAMES) img[n] = [0, 1, 2].map(i => {
    const im = new Image(); im.onload = () => { dirty = true; }; im.src = `img/f_${n}_${i}.webp`; return im;
  });

  // [花, 横向(-1..1 = 屏幕宽), 花头高度(0 顶..1 底), 纵深(1 = 对焦处), 大小(占屏高或宽)]
  const WIDE = [
    // 近景：虚的大花压住四角
    ['rose_blush', -.98, .16, .52, .25], ['carn_cream', 1.0, .7, .56, .23], ['leaves', .84, .2, .62, .3],
    // 对焦层：左右两团，中间留给标题
    ['anemone', -.74, .2, 1.0, .21], ['carn_pink', -.5, .07, 1.08, .17], ['leaves', -.86, .42, 1.14, .3],
    ['rose_deep', -.8, .68, 1.02, .15], ['filler', -.6, .8, 1.2, .18],
    ['carn_cream', .56, .13, 1.04, .18], ['rose_blush', .77, .42, 1.0, .2], ['cosmos', .5, .83, 1.1, .14],
    ['tulip', .9, .12, 1.18, .17], ['filler', .26, .05, 1.3, .17],
    // 中景
    ['tulip', -.3, .12, 1.7, .17], ['cosmos', -.58, .5, 1.8, .16], ['carn_pink', .68, .66, 1.65, .17],
    ['anemone', .34, .02, 1.9, .17], ['rose_blush', -.12, -.06, 2.1, .18], ['leaves', .5, .36, 2.0, .34],
    ['carn_cream', -.42, .8, 2.0, .18], ['rose_deep', .42, .6, 2.3, .16], ['filler', -.74, .06, 1.9, .2],
    // 远景
    ...Array.from({ length: 34 }, (_, i) => {
      const r = k => (Math.sin((i + 1) * 91.7 * k) * 43758.5) % 1, u = k => Math.abs(r(k));
      const z = 2.7 + u(3) * 1.8;      // 远处的花分在标题上方和按钮下方，中间留白
      return [NAMES[i % 8], ((i * .618) % 1) * 2.3 - 1.15, .5 + z * (i % 4 ? -(.2 + u(2) * .22) : .22 + u(2) * .12), z, .17 + u(4) * .06];
    }),
  ];

  let wake = still ? 1 : 0;
  const stage = cv.parentElement, bloom = hero.querySelector('.ribbon');
  window.Garden = { wake: v => { wake = still ? 1 : v; dirty = true; stage.style.setProperty('--w', wake); bloom.style.clipPath = `inset(0 ${(1 - wake) * 100}% 0 0)`; } };
  let W, H, dirty = true, items = [], mx = -999, my = -999, mvx = 0, p = 0, shown = 0, last = 0;

  function build() {
    const dpr = Math.min(devicePixelRatio || 1, 1.6);
    W = cv.clientWidth; H = cv.clientHeight;
    cv.width = W * dpr; cv.height = H * dpr; g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const narrow = W < 640;
    items = WIDE.map(([n, x, y, z, s], i) => {
      // 手机：左右的花推到上下两端，把中间让给标题
      if (narrow && y > .24 && y < .76) y = y < .5 ? y * .45 : .76 + (y - .5) * .7;
      return { n, x, y, z, s: s * (narrow ? Math.min(H * .72, W * 1.45) : Math.min(H * 1.15, W * .8)), a: 0, v: 0, ph: i * 1.7 };
    }).sort((a, b) => b.z - a.z);
    dirty = true;
  }

  function draw(t, dt) {
    g.clearRect(0, 0, W, H);
    const cam = shown * 1.25;                       // 往里走的距离
    let n = 0;
    for (const f of items) {
      // 没醒的时候花都收在上面，露珠推过去才一朵一朵垂下来
      const e = 1 - (1 - Math.min(1, Math.max(0, wake * 1.5 - (n++ % 6) * .1))) ** 3;
      const d = f.z - cam;
      if (d < .2) continue;
      const k = 1 / d;                             // 透视
      const size = f.s * k;
      // 以画面中心为消失点
      const ax = W / 2 + f.x * (W / 2) * k, top = H / 2 - (H / 2) * 1.15 * k;
      const hy = H / 2 + (f.y - .5) * H * k;
      const len = (hy - top) * (.16 + .84 * e);    // 铜线长度
      // 摆动：弹簧 + 鼠标拨动
      const idle = still ? 0 : Math.sin(t / 1700 + f.ph) * .012;
      if (!still) {
        const hx = ax + Math.sin(f.a) * len;
        const dist = Math.hypot(mx - hx, my - hy), reach = size * .55 + 40;
        if (dist < reach && d > .6) f.v += ((hx - mx) / reach * 1.4 + mvx * .02) * (1 - dist / reach) * dt * 3 / Math.max(1, len / 260);
        f.v += (-9 * f.a - 1.5 * f.v) * dt; f.a += f.v * dt;
      }
      const ang = Math.max(-.22, Math.min(.22, f.a)) + idle;
      // 虚实：离对焦面越远越虚，远处再淡一点
      const lvl = d < .62 || d > 2.5 ? 2 : d < .82 || d > 1.5 ? 1 : 0;
      const fade = Math.min(1, (d - .2) / .3) * (d > 2.5 ? .55 : d > 1.5 ? .84 : 1) * (.55 + .45 * e);
      const im = img[f.n][lvl];
      if (!im.complete || !im.naturalWidth) continue;
      g.save();
      g.translate(ax, top);
      g.rotate(-ang);
      g.globalAlpha = fade * (d > 1.5 ? .25 : .55);
      g.strokeStyle = '#8a6a58'; g.lineWidth = Math.min(1.6, k);
      g.beginPath(); g.moveTo(0, -H); g.lineTo(0, len - size * .45); g.stroke();
      g.globalAlpha = fade;
      // 花图里花萼顶端大约在上缘；虚化版本是 900 画布里缩小的同一张图
      g.drawImage(im, -size / 2, len - size / 2, size, size);
      g.restore();
    }
    mvx *= .85;
  }

  function scroll() {
    const r = walk.getBoundingClientRect();
    p = Math.min(1, Math.max(0, -r.top / Math.max(1, r.height - innerHeight)));
  }

  function frame(t) {
    if (scrollY > walk.offsetHeight) { last = t; return requestAnimationFrame(frame); }   // 花海不在画面里就停画
    const dt = Math.min(.033, (t - last) / 1000 || .016); last = t;
    const before = shown;
    shown += (p - shown) * Math.min(1, dt * 12);
    if (!still || dirty || Math.abs(shown - before) > 1e-4) { draw(t, dt); dirty = false; }
    hero.style.opacity = Math.max(0, 1 - shown * 3.2);
    hero.style.transform = `scale(${1 + shown * .5})`;
    hero.style.visibility = shown > .32 ? 'hidden' : 'visible';
    inside.style.opacity = Math.min(1, Math.max(0, (shown - .5) * 4));
    requestAnimationFrame(frame);
  }

  addEventListener('resize', build);
  addEventListener('scroll', scroll, { passive: true });
  cv.parentElement.addEventListener('pointermove', e => {
    const r = cv.getBoundingClientRect(), x = e.clientX - r.left;
    mvx = mx < -900 ? 0 : x - mx; mx = x; my = e.clientY - r.top;
  });
  for (const ev of ['pointerleave', 'pointerup', 'pointercancel']) cv.parentElement.addEventListener(ev, () => { mx = my = -999; });

  build(); scroll(); requestAnimationFrame(frame);

  // 下面几屏：进画面时缎带写出来、场景浮上来；背景虚花慢一拍
  const io = new IntersectionObserver(es => es.forEach(e => {
    if (e.isIntersecting) { (e.target.querySelector('.ribbon') || e.target).classList.add('on'); io.unobserve(e.target); }
  }), { threshold: .2 });
  document.querySelectorAll('h2, .rise').forEach(el => io.observe(el));
  // 照片比画框高一点，滚动时慢半拍，拉出纵深；导航压在深色画面上时换白字
  const bgs = [...document.querySelectorAll('.shot .bg')], darks = [...document.querySelectorAll('.dark, .class')], head = document.querySelector('header');
  const drift = () => {
    head.classList.toggle('on-dark', darks.some(d => { const r = d.getBoundingClientRect(); return r.top <= 40 && r.bottom > 40; }));
    if (still) return;
    for (const im of bgs) {
      const r = im.parentElement.getBoundingClientRect();
      if (r.bottom > 0 && r.top < innerHeight) im.style.translate = `0 ${(-r.top / innerHeight) * 5}%`;
    }
  };
  addEventListener('scroll', drift, { passive: true }); drift();
})();
