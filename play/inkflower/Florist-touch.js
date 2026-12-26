// 实物控件：露珠开关、拆花纸、课堂四根滑条、擦玻璃。
(() => {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const clamp = v => Math.min(1, Math.max(0, v));

  // 通用滑动：拖把手或点着轨道横向拖；键盘左右键、回车也走得通。
  function slider(el, { set, end, inset = () => 40, from = 0, reverse = false }) {
    let t = from, down = false, raf = 0;
    const apply = v => { t = clamp(v); el.style.setProperty('--t', t); el.setAttribute('aria-valuenow', Math.round(t * 100)); set(t); };
    const at = e => { const r = el.getBoundingClientRect(), i = inset(el), v = (e.clientX - r.left - i) / (r.width - i * 2); return reverse ? 1 - v : v; };
    const glide = (to, then) => {
      cancelAnimationFrame(raf);
      if (still) { apply(to); then && then(); return; }
      const a = t, t0 = performance.now();
      const step = now => { const k = Math.min(1, (now - t0) / 420); apply(a + (to - a) * (1 - (1 - k) ** 3)); if (k < 1) raf = requestAnimationFrame(step); else then && then(); };
      raf = requestAnimationFrame(step);
    };
    el.addEventListener('pointerdown', e => { if (e.button) return; down = true; cancelAnimationFrame(raf); el.classList.add('held'); el.setPointerCapture(e.pointerId); apply(at(e)); });
    el.addEventListener('pointermove', e => { if (down) apply(at(e)); });
    const up = () => { if (!down) return; down = false; el.classList.remove('held'); end && end(t, glide); };
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
    el.addEventListener('keydown', e => {
      const d = { ArrowRight: .12, ArrowLeft: -.12 }[e.key];
      if (d) { e.preventDefault(); apply(t + (reverse ? -d : d)); end && end(t, glide); }
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); glide(t > .5 ? 0 : 1, () => end && end(t, glide)); }
    });
    apply(from);
    return { apply, glide, get t() { return t; } };
  }

  // ---------- 露珠开关：推过去，花园醒来 ----------
  const sw = $('#dew'), drop = $('.drop', sw), lens = $('.lens', sw);
  let lastT = 0, squish = 0;
  const dew = slider(sw, {
    inset: el => el.offsetHeight * .5,
    set: t => {
      const W = sw.offsetWidth, H = sw.offsetHeight, d = drop.offsetWidth, cx = H * .5 + (W - H) * t;
      squish = Math.max(-.14, Math.min(.14, (t - lastT) * 3)); lastT = t;
      drop.style.transform = `translateX(${cx - d / 2}px) scale(${1 + Math.abs(squish)}, ${1 - Math.abs(squish) * .7})`;
      // 透过水珠看苔藓：同一张图放大，位置对着水珠下面那一块
      lens.style.backgroundSize = `${W * 1.7}px auto`;
      lens.style.backgroundPosition = `${d / 2 - cx * 1.7}px ${d / 2 - (W * 1.7 * .667) / 2}px`;
      Garden.wake(t);
      $('.hint').textContent = t > .95 ? 'Now scroll to walk in' : 'Slide the dewdrop to wake the garden';
    },
    end: (t, glide) => { drop.style.transition = 'transform .5s cubic-bezier(.3,2.2,.5,1)'; setTimeout(() => drop.style.transition = '', 520); glide(t > .4 ? 1 : 0); },
  });
  addEventListener('resize', () => dew.apply(dew.t));
  // 直接往下滚的人，花园自己醒
  addEventListener('scroll', () => { if (scrollY > 60 && dew.t < .05) dew.glide(1); }, { passive: true });

  // ---------- 拆花纸 ----------
  $$('.parcel').forEach(box => {
    const zip = $('.zip', box), shot = box.closest('.shot');
    const s = slider(zip, {
      inset: () => 56,
      set: t => box.style.setProperty('--t', t),
      end: (t, glide) => t > .55 ? glide(1, () => { shot.classList.add('open'); zip.tabIndex = -1; $('.rewrap', shot).hidden = false; }) : glide(0),
    });
    $('.rewrap', shot).addEventListener('click', e => { shot.classList.remove('open'); e.currentTarget.hidden = true; zip.tabIndex = 0; s.glide(0); });
  });

  // ---------- 课堂 1：滑着挑花 ----------
  const PICK = [['anemone', 'Anemone'], ['carn_pink', 'Carnation'], ['rose_blush', 'Garden rose'], ['cosmos', 'Cosmos'], ['tulip', 'Tulip'], ['rose_deep', 'Plum rose']];
  const choose = $('#choose'), pickImg = $('.knob img', choose), pickName = $('.say', choose);
  let cur = -1;
  slider(choose, {
    from: .0, set: t => {
      const i = Math.min(PICK.length - 1, Math.floor(t * PICK.length));
      if (i === cur) return; cur = i;
      pickImg.src = `img/f_${PICK[i][0]}_0.webp`; pickName.textContent = t ? PICK[i][1] : 'Slide to choose';
      pickImg.classList.remove('pop'); void pickImg.offsetWidth; pickImg.classList.add('pop');
    },
  });

  // ---------- 课堂 2：剪刀沿着花茎走，松手剪下 ----------
  const cut = $('#cut'), say = $('.say', cut);
  const snip = slider(cut, {
    reverse: true, inset: () => 48,
    set: t => cut.classList.toggle('snipped', false),
    end: (t) => {
      if (t < .06) return;
      const x = (1 - t) * (cut.offsetWidth - 96) + 48;
      cut.style.setProperty('--x', x + 'px');
      cut.classList.add('snipped'); say.textContent = t > .5 ? 'Much shorter. Brave.' : 'Cut on a slant.';
    },
  });

  // ---------- 课堂 3、4：放进瓶子、系蝴蝶结 ----------
  for (const [id, before, after] of [['place', 'Slide it into the jar', 'Placed'], ['tie', 'Pull the ribbon', 'Tied. Carry it home.']]) {
    const el = $('#' + id);
    slider(el, {
      set: t => { if (t < .97) { el.classList.remove('done'); $('.say', el).textContent = before; } },
      end: (t, glide) => t > .7 ? glide(1, () => { el.classList.add('done'); $('.say', el).textContent = after; }) : glide(0),
    });
  }

  // ---------- 到访：玻璃起雾，擦开才看见门 ----------
  const visit = $('.visit .shot'), fog = $('.fog', visit), photo = $('.bg', visit), clear = $('.clear', visit), g = fog.getContext('2d');
  let cells, wiped = 0, px = null, py = null;
  const COLS = 24, ROWS = 14;
  function mist() {
    const W = fog.clientWidth, H = photo.offsetHeight;
    if (!W || !photo.naturalWidth || visit.classList.contains('clear-glass')) return;
    fog.style.height = H + 'px'; fog.width = W; fog.height = H;
    const small = document.createElement('canvas'); small.width = 48; small.height = Math.max(1, Math.round(48 * H / W));
    const s = Math.max(small.width / photo.naturalWidth, small.height / photo.naturalHeight);
    small.getContext('2d').drawImage(photo, (small.width - photo.naturalWidth * s) / 2, (small.height - photo.naturalHeight * s) / 2, photo.naturalWidth * s, photo.naturalHeight * s);
    g.globalCompositeOperation = 'source-over'; g.imageSmoothingQuality = 'high';
    g.drawImage(small, 0, 0, W, H);
    g.fillStyle = 'rgba(232,226,222,.46)'; g.fillRect(0, 0, W, H);
    for (let i = 0; i < W * H / 1400; i++) {                  // 凝在玻璃上的小水珠
      const x = Math.random() * W, y = Math.random() * H, r = .6 + Math.random() ** 4 * 5;
      g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = 'rgba(60,45,45,.16)'; g.fill();
      g.beginPath(); g.arc(x - r * .3, y - r * .3, r * .45, 0, 7); g.fillStyle = 'rgba(255,255,255,.75)'; g.fill();
    }
    cells = new Set(); wiped = 0;
  }
  function wipe(x, y) {
    const r = Math.max(46, fog.width * .055);
    g.globalCompositeOperation = 'destination-out';
    const n = px === null ? 1 : Math.ceil(Math.hypot(x - px, y - py) / (r * .3)) || 1;
    for (let i = 1; i <= n; i++) {
      const cx = px === null ? x : px + (x - px) * i / n, cy = px === null ? y : py + (y - py) * i / n;
      const gr = g.createRadialGradient(cx, cy, r * .4, cx, cy, r);
      gr.addColorStop(0, 'rgba(0,0,0,.95)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.fill();
      cells.add(Math.floor(cx / fog.width * COLS) + ',' + Math.floor(cy / fog.height * ROWS));
    }
    px = x; py = y;
    if (cells.size > COLS * ROWS * .34) open();
  }
  const open = () => { visit.classList.add('clear-glass'); clear.hidden = true; };
  fog.addEventListener('pointermove', e => { const r = fog.getBoundingClientRect(); if (cells) wipe(e.clientX - r.left, e.clientY - r.top); });
  for (const ev of ['pointerleave', 'pointerup', 'pointercancel']) fog.addEventListener(ev, () => { px = py = null; });
  clear.addEventListener('click', open);
  photo.complete ? mist() : photo.addEventListener('load', mist);
  let wid = innerWidth; addEventListener('resize', () => { if (innerWidth !== wid) { wid = innerWidth; mist(); } });
})();
