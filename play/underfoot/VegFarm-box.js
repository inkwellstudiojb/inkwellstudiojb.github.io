// 实时 3D 木箱：和渲染图同一批模型（img/farm.glb），数量跟着清单走，新放的菜从上面掉进来。
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { crate, VEG } from './VegFarm-app.js?v=12';

const canvas = document.querySelector('#crate3d');
const hint = document.querySelector('#hint3d');
const still = matchMedia('(prefers-reduced-motion: reduce)');

function start() {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene();
  const pm = new THREE.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(new RoomEnvironment(), .04).texture;
  scene.environmentIntensity = .38;
  const sun = new THREE.DirectionalLight('#FFE2B8', 2.7);
  sun.position.set(-1, 1.25, .7);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -.5, right: .5, top: .5, bottom: -.5, near: .5, far: 4 });
  sun.shadow.bias = -.0004; sun.shadow.normalBias = .004; sun.shadow.radius = 4;
  const rim = new THREE.DirectionalLight('#FFD08A', 1.4); rim.position.set(.9, .6, -1);
  scene.add(sun, rim);
  const camera = new THREE.PerspectiveCamera(30, 1, .1, 10);
  const table = new THREE.Group(); scene.add(table);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(3, 3), new THREE.ShadowMaterial({ opacity: .38 }));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; table.add(floor);

  const protos = {}, items = Object.fromEntries(Object.keys(VEG).map((k) => [k, []]));
  // 每种菜在箱里的位置 [x, y, z, 水平朝向(度), 翘起(度)]
  const SLOTS = {
    daikon: [[-.04, .075, -.07, 4, 6], [-.015, .085, -.008, 14, -6], [-.03, .125, -.045, -6, 2]],
    carrot: [[-.06, .1, .045, -9, 0], [-.085, .08, .085, 4, -7], [-.05, .128, .002, -20, 10], [-.04, .12, -.055, 17, -8], [-.06, .15, .05, 6, 0], [-.07, .155, -.02, -5, 4]],
    radish: [[.075, .15, .085, 25, -55], [.125, .15, .045, -20, -38], [.045, .165, .04, 50, -62], [.14, .14, -.02, 0, -48], [.095, .175, .075, -45, -42], [.06, .17, -.04, 35, -68], [.12, .185, .02, 15, -52], [.02, .18, .075, -30, -70]],
    beet: [[.11, .11, -.07, 8, -52], [.085, .1, -.005, -15, -62], [.14, .14, -.04, 30, -45], [.07, .15, -.06, -40, -60]],
    onion: [[.02, .14, .095, 7, -1], [-.01, .165, .06, -6, 2], [.03, .18, .03, 12, -2], [.0, .19, .09, -12, 3]],
  };
  const D = Math.PI / 180;
  const falling = new Set();
  let ready = false, visible = false, raf = 0, yaw = -.35, vel = 0, drag = null, idle = 0, last = 0;

  function sync() {
    if (!ready) return;
    for (const k of Object.keys(VEG)) {
      const have = items[k];
      while (have.length > crate[k]) { const g = have.pop(); falling.delete(g); table.remove(g); }
      while (have.length < crate[k]) {
        const [x, y, z, h, t] = SLOTS[k][have.length];
        const g = new THREE.Group(), inner = new THREE.Group();
        inner.add(protos[k].clone());
        inner.rotation.z = -Math.PI / 2 - t * D;           // 躺下：根朝左，叶朝右
        inner.rotation.x = (have.length * 1.7) % (Math.PI * 2);
        g.add(inner); g.position.set(x, y, z); g.rotation.y = h * D;
        g.userData = { y, v: 0, bounces: 0 };
        if (!still.matches) { g.position.y = y + .42 + Math.random() * .12; falling.add(g); }
        have.push(g); table.add(g);
      }
    }
    wake();
  }

  function frame(t) {
    raf = 0;
    const dt = Math.min(.033, (t - last) / 1000 || .016); last = t;
    for (const g of falling) {
      const u = g.userData;
      u.v -= 4.2 * dt; g.position.y += u.v * dt;
      if (g.position.y <= u.y) {
        g.position.y = u.y; u.v = -u.v * .26;
        if (++u.bounces > 2 || u.v < .08) falling.delete(g);
      }
    }
    if (!drag) {
      yaw += vel; vel *= .92;
      if (!still.matches) { idle += dt; yaw += Math.sin(idle * .5) * .0007; }
    }
    table.rotation.y = yaw;
    renderer.render(scene, camera);
    wake();
  }
  const wake = () => { if (!raf && visible && !document.hidden) raf = requestAnimationFrame(frame); };

  function size() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    const fit = Math.max(1, .98 / camera.aspect);        // 窄屏退远一点，整个箱子看得到
    camera.position.set(0, .82 * fit, 1.22 * fit);
    camera.lookAt(0, .13, 0);
    camera.updateProjectionMatrix();
    if (ready) renderer.render(scene, camera);
  }

  function load() {
    const draco = new DRACOLoader().setDecoderPath('https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/libs/draco/gltf/');
    new GLTFLoader().setDRACOLoader(draco).load('img/farm.glb?v=3', (gltf) => {
      for (const o of [...gltf.scene.children]) {
        o.traverse((m) => {
          if (!m.isMesh) return;
          m.castShadow = true; m.receiveShadow = true;
          m.material.side = THREE.DoubleSide;
          m.material.shadowSide = THREE.DoubleSide;
        });
        o.position.set(0, 0, 0);
        // 装箱时叶子会被收拢：土面以上的部分往中间压，免得穿过木板
        if (o.name !== 'crate') o.traverse((m) => {
          if (!m.isMesh) return;
          const a = m.geometry.attributes.position;
          for (let i = 0; i < a.count; i++) {
            const y = a.getY(i); if (y <= .02) continue;
            const k = 1 - .55 * Math.min(1, (y - .02) / .09);
            a.setXYZ(i, a.getX(i) * k, .02 + (y - .02) * .78, a.getZ(i) * k);
          }
        });
        protos[o.name] = o;
      }
      table.add(protos.crate);
      ready = true; size(); sync();
      renderer.render(scene, camera);
    }, undefined, () => { hint.textContent = 'The 3D crate did not load. Your list still works.'; });
  }

  canvas.addEventListener('pointerdown', (e) => { drag = e.clientX; vel = 0; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', (e) => {
    if (drag === null) return;
    vel = (e.clientX - drag) * .008; yaw += vel; drag = e.clientX;
  });
  const up = () => (drag = null);
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
  canvas.tabIndex = 0;
  canvas.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { vel = e.key === 'ArrowLeft' ? -.04 : .04; e.preventDefault(); }
  });

  addEventListener('crate', sync);
  new ResizeObserver(size).observe(canvas);
  new IntersectionObserver((es, o) => { if (es[0].isIntersecting) { load(); o.disconnect(); } }, { rootMargin: '900px' }).observe(canvas);
  new IntersectionObserver((es) => { visible = es[0].isIntersecting; if (visible) wake(); }).observe(canvas);
  document.addEventListener('visibilitychange', wake);
}

try { start(); } catch (e) { console.warn(e); hint.textContent = 'This browser cannot show the 3D crate. Your list still works.'; }
