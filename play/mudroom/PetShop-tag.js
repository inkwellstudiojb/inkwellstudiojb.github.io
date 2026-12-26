// 实时 3D 铜牌：反射用同一场景渲出的环境图，刻字用画布高度图转法线
import * as THREE from 'three';
import { state, anchor } from './PetShop-app.js';

const hero = document.getElementById('tag'), canvas = document.getElementById('tag3d');
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.toneMappingExposure = 1.15;
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(24, 1, 10, 20000);
scene.environmentIntensity = 1.7;
const pmrem = new THREE.PMREMGenerator(renderer);
new THREE.TextureLoader().load('img/env.webp', t => {
  t.mapping = THREE.EquirectangularReflectionMapping; t.colorSpace = THREE.SRGBColorSpace;
  scene.environment = pmrem.fromEquirectangular(t).texture; t.dispose(); wake(); setTimeout(snap, 1500);
});
const key = new THREE.DirectionalLight(0xffe9c9, 1.5); key.position.set(-1, 1.2, 1); scene.add(key);

/* ---- 牌子外形（半径 1） ---- */
function shape(kind) {
  const s = new THREE.Shape();
  if (kind === 'round') s.absarc(0, 0, 1, 0, Math.PI * 2);
  else if (kind === 'heart') {
    s.moveTo(0, .72);
    s.bezierCurveTo(.3, 1.2, 1.18, 1.05, 1.16, .3);
    s.bezierCurveTo(1.14, -.3, .45, -.72, 0, -1.05);
    s.bezierCurveTo(-.45, -.72, -1.14, -.3, -1.16, .3);
    s.bezierCurveTo(-1.18, 1.05, -.3, 1.2, 0, .72);
  } else {
    const r = .42, x = .84, y = .34, D = Math.PI / 180;   // 杆 y=±.42 在 169° 处接上圆头
    s.moveTo(-.43, .42);
    s.lineTo(.43, .42);
    s.absarc(x, y, r, 169 * D, -45 * D, true);
    s.absarc(x, -y, r, 45 * D, -169 * D, true);
    s.lineTo(-.43, -.42);
    s.absarc(-x, -y, r, -11 * D, -225 * D, true);
    s.absarc(-x, y, r, 225 * D, 11 * D, true);
  }
  return s;
}
const TOP = { round: 1, heart: .74, bone: .42 };

/* ---- 表面贴图 ---- */
const N = 768, SPAN = 2.6;   // 贴图覆盖 [-1.3, 1.3]
const mk = () => { const c = document.createElement('canvas'); c.width = c.height = N; return c; };
const hC = mk(), nC = mk(), cC = mk(), rC = mk();
const scratches = (() => {
  const c = mk(), x = c.getContext('2d'); let seed = 9; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  x.lineCap = 'round';
  for (let i = 0; i < 420; i++) {
    const px = rnd() * N, py = rnd() * N, a = rnd() * 7, l = 6 + rnd() ** 3 * 120;
    x.strokeStyle = `rgba(255,255,255,${.05 + rnd() * .2})`; x.lineWidth = .5 + rnd() * 1.1;
    x.beginPath(); x.moveTo(px, py); x.quadraticCurveTo(px + Math.cos(a) * l / 2 + 4, py + Math.sin(a) * l / 2, px + Math.cos(a) * l, py + Math.sin(a) * l); x.stroke();
  }
  return c;
})();
const tex = (c, srgb) => { const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.repeat.set(1 / SPAN, 1 / SPAN); t.offset.set(.5, .5); return t; };
function makeFace() { const c = [mk(), mk(), mk()]; return { c, map: tex(c[0], true), normalMap: tex(c[1]), roughnessMap: tex(c[2]) }; }
const front = makeFace(), back = makeFace();

function engrave(face, lines, kind) {
  const h = hC.getContext('2d', { willReadFrequently: true });
  h.fillStyle = '#808080'; h.fillRect(0, 0, N, N);
  const px = N / SPAN, mid = N / 2;
  h.save(); h.translate(mid, mid);
  // 边缘一圈压线
  h.strokeStyle = '#333'; h.lineWidth = 7;
  const pts = shape(kind).getSpacedPoints(200);
  if (kind !== 'bone') { h.beginPath(); pts.forEach((p, i) => h[i ? 'lineTo' : 'moveTo'](p.x * .86 * px, -p.y * .86 * px)); h.closePath(); h.stroke(); }
  h.fillStyle = '#161616'; h.textAlign = 'center'; h.textBaseline = 'middle';
  for (const [text, y, max, size] of lines) {
    let s = size * px; h.font = `800 ${s}px "Bricolage Grotesque", system-ui`;
    const w = h.measureText(text).width; if (w > max * px) { s *= max * px / w; h.font = `800 ${s}px "Bricolage Grotesque", system-ui`; }
    h.fillText(text, 0, y * px);
  }
  h.restore();
  h.filter = 'blur(1.6px)'; h.drawImage(hC, 0, 0); h.filter = 'none';
  const H = h.getImageData(0, 0, N, N).data, S = scratches.getContext('2d').getImageData(0, 0, N, N).data;
  const [col, nor, rou] = face.c.map(c => c.getContext('2d'));
  const C = col.createImageData(N, N), Nm = nor.createImageData(N, N), R = rou.createImageData(N, N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = (y * N + x) * 4, at = (a, b) => H[(Math.min(N - 1, Math.max(0, b)) * N + Math.min(N - 1, Math.max(0, a))) * 4];
    let nx = -(at(x + 1, y) - at(x - 1, y)) / 255 * 3.2 + (x - mid) / N * .55;   // 后一项：牌面微微鼓起
    let ny = (at(x, y + 1) - at(x, y - 1)) / 255 * 3.2 - (y - mid) / N * .55;
    nx += (S[i + 3] > 20 ? .05 : 0);
    const l = Math.hypot(nx, ny, 1);
    Nm.data[i] = (nx / l * .5 + .5) * 255; Nm.data[i + 1] = (ny / l * .5 + .5) * 255; Nm.data[i + 2] = (1 / l * .5 + .5) * 255; Nm.data[i + 3] = 255;
    const groove = Math.max(0, (128 - H[i]) / 106);                              // 刻槽里积了氧化
    const blot = Math.sin(x * .021 + Math.sin(y * .017) * 2) * Math.sin(y * .026 + x * .006) * 6 + ((x * 7 + y * 13) % 11) - 5;
    const k = 1 - groove * .72;
    C.data[i] = (222 + blot) * k; C.data[i + 1] = (178 + blot) * k; C.data[i + 2] = (98 + blot * .5) * k; C.data[i + 3] = 255;
    const r = 62 + blot * 1.6 + groove * 90 + S[i + 3] * .5;
    R.data[i] = R.data[i + 1] = R.data[i + 2] = r; R.data[i + 3] = 255;
  }
  col.putImageData(C, 0, 0); nor.putImageData(Nm, 0, 0); rou.putImageData(R, 0, 0);
  face.map.needsUpdate = face.normalMap.needsUpdate = face.roughnessMap.needsUpdate = true;
}

/* ---- 组装 ---- */
const brass = new THREE.MeshStandardMaterial({ color: 0xd9ae62, metalness: 1, roughness: .26 });
const faceMat = f => new THREE.MeshStandardMaterial({ metalness: 1, roughness: 1, map: f.map, normalMap: f.normalMap, roughnessMap: f.roughnessMap });
const root = new THREE.Group(), swing = new THREE.Group(), tag = new THREE.Group();
scene.add(root); root.add(swing); swing.add(tag);
const ring = new THREE.Mesh(new THREE.TorusGeometry(.24, .055, 20, 64), brass);
ring.rotation.y = .55; swing.add(ring);
let parts = [];
function buildShape(kind) {
  parts.forEach(m => { tag.remove(m); m.geometry.dispose(); }); parts = [];
  const s = shape(kind);
  const body = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: .1, bevelEnabled: true, bevelThickness: .05, bevelSize: .045, bevelSegments: 5, curveSegments: 64 }), brass);
  body.position.z = -.05;
  const g = new THREE.ShapeGeometry(s, 64);
  const a = new THREE.Mesh(g, faceMat(front)); a.position.z = .1015;
  const b = new THREE.Mesh(g.clone(), faceMat(back)); b.position.z = -.1015; b.rotation.y = Math.PI;
  const loop = new THREE.Mesh(new THREE.TorusGeometry(.15, .06, 16, 40), brass); loop.position.y = TOP[kind] + .09;
  parts = [body, a, b, loop]; tag.add(...parts);
  tag.position.y = -(TOP[kind] + .36);
  shadowTex(kind);
}

/* 墙上的影子：牌子轮廓糊掉 */
const sC = document.createElement('canvas'); sC.width = sC.height = 256;
const sT = new THREE.CanvasTexture(sC);
const shadow = new THREE.Mesh(new THREE.PlaneGeometry(4, 4), new THREE.MeshBasicMaterial({ map: sT, transparent: true, depthWrite: false, toneMapped: false }));
root.add(shadow);
function shadowTex(kind) {
  const x = sC.getContext('2d'); x.clearRect(0, 0, 256, 256);
  x.save(); x.filter = 'blur(9px)'; x.fillStyle = 'rgba(1,18,40,.55)'; x.translate(128, 128);
  x.beginPath(); shape(kind).getSpacedPoints(120).forEach((p, i) => x[i ? 'lineTo' : 'moveTo'](p.x * 64, -p.y * 64)); x.fill(); x.restore(); sT.needsUpdate = true;
}

/* ---- 文字：一个字母一个字母敲上去 ---- */
let shownName = '', timer = 0, ac = null;
const drawFront = () => engrave(front, [[shownName || ' ', state.shape === 'heart' ? -.02 : 0, state.shape === 'bone' ? 1.7 : 1.45, state.shape === 'bone' ? .5 : .56]], state.shape);
const drawBack = () => engrave(back, state.shape === 'bone'
  ? [['I’M LOST', -.14, 1.5, .24], ['012-000 0000', .14, 1.6, .22]]
  : [['IF I’M LOST', -.3, 1.3, .2], ['CALL MY HUMAN', -.04, 1.4, .18], ['012-000 0000', .26, 1.4, .2]], state.shape);
function tink() {
  if (!ac) return;
  const t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain();
  o.type = 'triangle'; o.frequency.setValueAtTime(2300 + Math.random() * 500, t); o.frequency.exponentialRampToValueAtTime(900, t + .08);
  g.gain.setValueAtTime(.05, t); g.gain.exponentialRampToValueAtTime(.001, t + .09);
  o.connect(g).connect(ac.destination); o.start(t); o.stop(t + .1);
}
function type() {
  clearTimeout(timer);
  const want = state.name === 'your dog' ? '' : state.name;
  let keep = 0; while (keep < shownName.length && shownName[keep] === want[keep]) keep++;
  if (keep < shownName.length) shownName = shownName.slice(0, keep);
  else if (shownName.length < want.length) { shownName = want.slice(0, shownName.length + 1); tink(); vx += (Math.random() - .5) * 1.1; vd -= 2.4; }
  drawFront(); wake();
  if (shownName !== want) timer = setTimeout(type, still ? 0 : 95);
  else snap();
}
addEventListener('dogname', () => { ac ||= new (window.AudioContext || window.webkitAudioContext)(); ac.resume(); type(); });
addEventListener('shape', () => { buildShape(state.shape); drawFront(); drawBack(); vx += 2; wake(); snap(); });

/* 小票那屏也放一块同样的牌子：摆正渲一帧，抠下来 */
const shot = document.getElementById('tagsnap');
function snap() {
  if (!anchor.x) return;
  const keep = [swing.rotation.z, swing.rotation.x, tag.rotation.y];
  swing.rotation.set(0, 0, 0); tag.rotation.y = -.18; shadow.visible = false;
  renderer.render(scene, cam);
  const k = renderer.getPixelRatio(), R = anchor.r, x = shot.getContext('2d');
  x.clearRect(0, 0, shot.width, shot.height);
  x.drawImage(renderer.domElement, (anchor.x - 1.25 * R) * k, (anchor.y - .1 * R) * k, 2.5 * R * k, 3.2 * R * k, 0, 0, shot.width, shot.height);
  shadow.visible = true; [swing.rotation.z, swing.rotation.x, tag.rotation.y] = keep;
  renderer.render(scene, cam);
}
new IntersectionObserver(([e]) => { if (e.isIntersecting) { shownName = state.name === 'your dog' ? '' : state.name; drawFront(); snap(); } }, { threshold: .1 }).observe(document.getElementById('ticket'));

/* ---- 摆动 ---- */
let ang = still ? 0 : .5, vx = 0, depth = 0, vd = 0, yaw = 0, yawV = 0, face = 0, drag = null, hover = 0;
const flip = () => { face += Math.PI; vx += .6; wake(); };
document.getElementById('flip').addEventListener('click', flip);
canvas.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); flip(); } });
const hit = e => {
  const r = canvas.getBoundingClientRect(), R = anchor.r;
  return Math.hypot(e.clientX - r.left - anchor.x, e.clientY - r.top - (anchor.y + R * 1.3)) < R * 1.6;
};
canvas.addEventListener('pointerdown', e => {
  if (!hit(e)) return;
  canvas.setPointerCapture(e.pointerId); canvas.classList.add('drag');
  drag = { x: e.clientX, y: e.clientY, moved: 0 };
});
canvas.addEventListener('pointermove', e => {
  if (drag) {
    const r = canvas.getBoundingClientRect();
    const t = Math.atan2(e.clientX - r.left - anchor.x, Math.max(anchor.r * .7, e.clientY - r.top - anchor.y));
    drag.moved += Math.abs(e.clientX - drag.x) + Math.abs(e.clientY - drag.y);
    vx = (t - ang) * 18; ang = Math.max(-1.3, Math.min(1.3, t));
    yawV += (e.clientX - drag.x) * .02; drag.x = e.clientX; drag.y = e.clientY; wake();
  } else if (e.pointerType === 'mouse' && hit(e)) {   // 鼠标扫过就拨一下
    vx += e.movementX * .012; yawV += e.movementX * .01; wake();
  }
});
const up = () => { if (!drag) return; if (drag.moved < 8) flip(); drag = null; canvas.classList.remove('drag'); };
canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', () => { drag = null; });

function place() {
  const w = hero.clientWidth, h = hero.clientHeight;
  renderer.setSize(w, h, false);
  cam.aspect = w / h; cam.position.set(0, 0, h / 2 / Math.tan(THREE.MathUtils.degToRad(12))); cam.updateProjectionMatrix();
  root.position.set(anchor.x - w / 2, h / 2 - anchor.y, 0);
  root.scale.setScalar(anchor.r);
  ring.position.set(0, -.2, 0);
  wake();
}
addEventListener('anchor', place);

let raf = 0, last = 0, on = true;
function frame(t) {
  const dt = Math.min(.033, (t - last) / 1000 || .016); last = t;
  if (!drag) { vx += -Math.sin(ang) * 30 * dt; vx *= Math.pow(.28, dt); ang += vx * dt; }
  vd += -depth * 90 * dt; vd *= Math.pow(.02, dt); depth += vd * dt;
  yawV += -(yaw - face) * 40 * dt; yawV *= Math.pow(.04, dt); yaw += yawV * dt;
  swing.rotation.z = ang; swing.rotation.x = depth * .25;
  const idle = still ? 0 : Math.sin(t / 1400) * .16;   // 轻轻转，让反光会走
  tag.rotation.y = yaw + idle; tag.rotation.x = -.06;
  const L = -tag.position.y;
  shadow.position.set(Math.sin(ang) * L + .34, -.2 - Math.cos(ang) * L - .34, -.5);
  shadow.rotation.z = ang; shadow.scale.x = .4 + .6 * Math.abs(Math.cos(yaw));
  renderer.render(scene, cam);
  raf = on && !document.hidden && (!still || Math.abs(vx) > .01 || Math.abs(yaw - face) > .01) ? requestAnimationFrame(frame) : 0;
}
function wake() { if (!raf && on) { last = performance.now(); raf = requestAnimationFrame(frame); } }
new IntersectionObserver(([e]) => { on = e.isIntersecting; wake(); }).observe(hero);
document.addEventListener('visibilitychange', wake);

buildShape(state.shape);
await document.fonts.load('800 100px "Bricolage Grotesque"').catch(() => {});
drawBack();
place();
if (still) { shownName = state.name; drawFront(); snap(); } else { drawFront(); setTimeout(type, 350); }
