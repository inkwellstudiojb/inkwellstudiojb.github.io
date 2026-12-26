// “切开看里面”：拖刀线看剖面，选五种菜。
import { VEG, change } from './VegFarm-app.js?v=12';
const $ = (s) => document.querySelector(s);
const still = matchMedia('(prefers-reduced-motion: reduce)');
// pct = 100 g 生菜占美国每日参考值；tones = 深、中、亮
const GOOD = {
  carrot: { pct: 93, what: 'of a day’s vitamin A', why: 'The orange is beta-carotene. Your body turns it into vitamin A, which your eyes need to see in low light.', eat: 'Raw in sticks, or roasted with the skin on.', tones: ['#2A1202', '#8C4E03', '#E8961E'], alt: 'A carrot sliced lengthways, showing the pale core and deep orange flesh' },
  daikon: { pct: 24, what: 'of a day’s vitamin C', why: 'Crisp, mild and mostly water, at about 18 kcal per 100 g. Vitamin C helps your body take up iron from plants.', eat: 'Grated with soy, or simmered in soup.', tones: ['#1E2409', '#56621F', '#A0A474'], alt: 'A daikon sliced lengthways, white and juicy' },
  radish: { pct: 16, what: 'of a day’s vitamin C', why: 'The peppery bite comes from the same family of compounds as mustard. Ready in only 30 days.', eat: 'Sliced thin with butter and salt.', tones: ['#2C0D06', '#8A2E14', '#D9693A'], alt: 'A red radish sliced in half, snow white inside' },
  beet: { pct: 27, what: 'of a day’s folate', why: 'Folate is what the body uses to build new cells. The deep red is a plant pigment called betanin.', eat: 'Roasted whole, then rubbed out of its skin.', tones: ['#160A01', '#4A2F05', '#B4933C'], alt: 'A beetroot sliced in half, showing dark red and pink growth rings' },
  onion: { pct: 172, what: 'of a day’s vitamin K', why: 'Mostly in the green tops, so keep them on. Vitamin K is needed for blood to clot normally.', eat: 'Chopped over rice, or charred on a hot pan.', tones: ['#111806', '#35461A', '#7E9440'], alt: 'Three spring onions sliced lengthways, showing their layers' },
};
const meta = (await (await fetch('img/meta.json')).json()).cut;
const section = $('#inside'), pair = $('#pair'), range = $('#slice');
let current = 'carrot', raf;

const at = (v) => { range.value = v; pair.style.setProperty('--x', v + '%'); };
function sweep() {                       // 刀划一下，停在一半多一点，两边都看得到
  cancelAnimationFrame(raf);
  if (still.matches) return at(58);
  const t0 = performance.now();
  (function step(t) {
    const k = Math.min(1, Math.max(0, (t - t0) / 600)), e = 1 - (1 - k) ** 3;
    at(e * 58);
    if (k < 1) raf = requestAnimationFrame(step);
  })(t0);
}
function show(k) {
  current = k;
  const g = GOOD[k], [w, h] = meta[k];
  pair.style.aspectRatio = Math.max(w / h, .46);
  $('#whole').src = `img/whole_${k}.webp`; $('#cut').src = `img/cut_${k}.webp`; $('#cut').alt = g.alt;
  $('#pct').textContent = g.pct;
  $('#nutrient').textContent = g.what;
  $('#why').textContent = g.why;
  $('#eat').textContent = g.eat;
  $('#add-cut').textContent = `Add ${VEG[k].name.toLowerCase()} to crate`;
  ['deep', 'mid', 'lit'].forEach((n, i) => section.style.setProperty('--' + n, g.tones[i]));
  $('#pick').querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.k === k));
}
for (const k of Object.keys(GOOD)) {
  const b = document.createElement('button');
  b.type = 'button'; b.dataset.k = k;
  b.innerHTML = `<img src="img/whole_${k}.webp" alt="" loading="lazy">${VEG[k].name}`;
  b.onclick = () => { show(k); sweep(); };
  $('#pick').append(b);
}
range.oninput = () => { cancelAnimationFrame(raf); at(range.value); };
$('#add-cut').onclick = () => change(current, 1);
show('carrot');
new IntersectionObserver((es, o) => { if (es[0].isIntersecting) { sweep(); o.disconnect(); } }, { threshold: .4 }).observe(pair);
