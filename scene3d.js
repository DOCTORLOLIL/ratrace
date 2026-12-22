/* 3D views (Three.js): the hamster wheel with the mouse, the fast track, and the opening screen.
   Same API as the 2D views: sync(S), play(S, prev, done), plus dispose(). If 3D can't start, the game keeps the 2D views. */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js';
import { clone as skClone } from 'three/addons/utils/SkeletonUtils.js';

const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const COL = { opp: '#1f8a5c', doodad: '#c8202f', market: '#1f4e9c', pay: '#e0a100', charity: '#d4537e', baby: '#00a383', down: '#5b5b5b',
  deal: '#1f8a5c', dream: '#7b4fc9', cfday: '#e0a100', lawsuit: '#3d3d3d', audit: '#3d3d3d', divorce: '#3d3d3d', health: '#3d3d3d', partner: '#3d3d3d', repairs: '#3d3d3d' };
const ICO = { opp: '💼', doodad: '🛍️', market: '📈', pay: '💵', charity: '❤️', baby: '🍼', down: '📉', deal: '💼', dream: '⭐', cfday: '💰', lawsuit: '⚖️', audit: '📋', divorce: '💔', health: '🩺', partner: '🤝', repairs: '🔧' };
function words(C) {
  const T = { opp: 'הזדמנות', doodad: 'הוצאה', market: 'שוק', pay: 'משכורת', charity: 'צדקה', baby: 'ילד', down: 'פיטורים' };
  const B = { opp: 'הזדמנות! עסקה קטנה או גדולה?', doodad: 'הוצאה מותרת…', market: 'קלף שוק!', pay: 'יום משכורת!', charity: 'רוצה לתרום?', baby: 'נולד ילד!', down: 'פיטורים…',
    deal: 'עסק למכירה!', dream: 'משבצת חלום!', cfday: 'יום תזרים!', lawsuit: 'תביעה…', audit: 'ביקורת מס…', divorce: 'גירושין…', health: 'הוצאה רפואית?', partner: 'שותף רע…', repairs: 'תיקונים…' };
  const I = { ...ICO };
  if (C && C.mode === 'kids') { T.baby = 'חיית מחמד'; B.baby = 'אימצת חיית מחמד!'; I.baby = '🐶'; T.pay = 'דמי כיס'; B.pay = 'דמי כיס!'; T.down = 'חופש'; B.down = 'אין עבודה החודש…'; }
  return { T, B, I };
}
const anim = (ms, fn) => new Promise(res => { if (reduce) { fn(1); return res(); } const t0 = performance.now(); const f = t => { const k = Math.min(1, (t - t0) / ms); fn(k); k < 1 ? requestAnimationFrame(f) : res(); }; requestAnimationFrame(f); });
const wait = ms => new Promise(r => setTimeout(r, reduce ? 0 : ms));

// ---------- shared stage: renderer, lights, gold environment, render loop ----------
function stage(el, cls, aspect, camPos, look) {
  el.innerHTML = `<div class="${cls}" style="position:relative;aspect-ratio:${aspect}"><canvas style="width:100%;height:100%;display:block"></canvas><div class="bub" hidden></div></div>`;
  const box = el.firstElementChild, canvas = box.querySelector('canvas');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1.0; // keeps the slice colors strong
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene();
  const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; pm.dispose();
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 200); camera.position.set(...camPos); camera.lookAt(...look);
  scene.add(new THREE.AmbientLight(0xffffff, 0.35));
  const key = new THREE.DirectionalLight(0xfff2d6, 1.5); key.position.set(-6, 10, 12); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); scene.add(key);
  const rim = new THREE.PointLight(0x7aa2ff, 40, 40); rim.position.set(8, -4, 6); scene.add(rim);
  const size = () => { const w = box.clientWidth || 300, h = box.clientHeight || 300; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); };
  const ro = new ResizeObserver(size); ro.observe(box); size();
  const ticks = []; let raf = 0, alive = true;
  const loop = t => { if (!alive) return; raf = requestAnimationFrame(loop); if (document.hidden || !box.isConnected || box.offsetParent === null) return; for (const f of ticks) f(t / 1000); renderer.render(scene, camera); };
  raf = requestAnimationFrame(loop);
  const bub = box.querySelector('.bub');
  return { box, scene, camera, renderer, ticks, bub,
    showBubble(text) { bub.textContent = text || ''; bub.hidden = !text; bub.classList.remove('pop'); void bub.offsetWidth; bub.classList.add('pop'); },
    dispose() { alive = false; cancelAnimationFrame(raf); ro.disconnect(); scene.traverse(o => { if (o.geometry) o.geometry.dispose(); const m = o.material; (Array.isArray(m) ? m : m ? [m] : []).forEach(x => { if (x.map) x.map.dispose(); x.dispose(); }); }); renderer.dispose(); } };
}
const gold = () => new THREE.MeshStandardMaterial({ color: 0xe0b33c, metalness: 1, roughness: 0.22 });
const chrome = () => new THREE.MeshStandardMaterial({ color: 0xe6edf2, metalness: 1, roughness: 0.15 });
const canvasTex = (r, cv) => { const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = r.capabilities.getMaxAnisotropy(); return t; };
const FONT = 'Rubik, Arial, sans-serif';

// ---------- the pizza of spaces (one texture for the whole face) ----------
function drawDisk(cv, B, W) {
  const n = B.length, S = cv.width, c = S / 2, R = S * 0.47, x = cv.getContext('2d'), w = Math.PI * 2 / n, small = n > 30;
  x.clearRect(0, 0, S, S);
  for (let k = 0; k < n; k++) {
    const t = B[k], a0 = -Math.PI / 2 + k * w - w / 2;
    x.beginPath(); x.moveTo(c, c); x.arc(c, c, R, a0, a0 + w); x.closePath();
    const g = x.createRadialGradient(c, c, R * 0.2, c, c, R); g.addColorStop(0, COL[t]); g.addColorStop(1, shade(COL[t], -0.25));
    x.fillStyle = g; x.fill(); x.strokeStyle = '#f6e2b3'; x.lineWidth = S * 0.004; x.stroke();
    x.save(); x.translate(c, c); x.rotate(k * w); x.textAlign = 'center'; x.textBaseline = 'middle';
    if (small) { x.fillStyle = (t === 'pay' || t === 'cfday') ? '#2b2000' : '#fff'; x.font = `900 ${S * 0.026}px ${FONT}`; x.fillText(W.T[t] || '', 0, -R * 0.8); x.font = `${S * 0.03}px ${FONT}`; x.fillText(W.I[t] || '', 0, -R * 0.66); }
    else { x.shadowColor = '#000a'; x.shadowBlur = S * 0.01; x.font = `${S * 0.085}px ${FONT}`; x.fillText(W.I[t] || '', 0, -R * 0.74); x.shadowBlur = 0; }
    x.restore();
  }
}
function shade(hex, p) { const n = parseInt(hex.slice(1), 16); let r = n >> 16, g = (n >> 8) & 255, b = n & 255; const f = v => Math.max(0, Math.min(255, Math.round(v + (p < 0 ? v * p : (255 - v) * p)))); return '#' + ((f(r) << 16) | (f(g) << 8) | f(b)).toString(16).padStart(6, '0'); }

// ---------- the real mouse model (European Field Mouse by ichbin1nasenbaer, CGTrader), loaded once ----------
let mouseModel = null;
function loadMouse() {
  if (mouseModel) return mouseModel;
  const tl = new THREE.TextureLoader(), base = 'assets/mouse/';
  const tex = f => { const t = tl.load(base + f); t.colorSpace = f === 'diffuse.jpg' ? THREE.SRGBColorSpace : THREE.NoColorSpace; return t; };
  const mat = new THREE.MeshStandardMaterial({ map: tex('diffuse.jpg'), bumpMap: tex('bump.jpg'), bumpScale: 0.8, roughness: 0.9, metalness: 0, envMapIntensity: 0.3 }); // matte fur, no shiny spots
  return mouseModel = new FBXLoader().loadAsync(base + 'mouse.fbx').then(obj => {
    obj.traverse(o => { if (o.isMesh) { o.material = mat; o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; } });
    return obj;
  });
}
// a copy of the model fitted to a body length, lying along the X axis, standing on y = 0
function fitMouse(src, length) {
  const obj = skClone(src); // each scene gets its own copy with its own skeleton
  const box = new THREE.Box3().setFromObject(src), sz = box.getSize(new THREE.Vector3());
  const along = sz.z > sz.x ? 'z' : 'x', len = Math.max(sz.x, sz.z), k = length / len;
  const holder = new THREE.Group(), inner = new THREE.Group(); holder.add(inner); inner.add(obj);
  if (along === 'z') inner.rotation.y = Math.PI / 2;
  inner.scale.setScalar(k);
  const c = box.getCenter(new THREE.Vector3()); obj.position.set(-c.x, -box.min.y, -c.z);
  return { holder, obj, along };
}

// ---------- the hamster wheel and the mouse ----------
function hamster(scene) {
  const g = new THREE.Group(); scene.add(g);
  const wheel = new THREE.Group(); g.add(wheel);
  const RW = 2.3, D = 1.7, mat = chrome();
  for (const z of [-D / 2, D / 2]) { const t = new THREE.Mesh(new THREE.TorusGeometry(RW, 0.07, 12, 96), mat); t.position.z = z; t.castShadow = true; wheel.add(t); }
  for (let i = 0; i < 28; i++) { const a = i / 28 * Math.PI * 2, rung = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, D, 8), mat); rung.rotation.x = Math.PI / 2; rung.position.set(Math.cos(a) * RW, Math.sin(a) * RW, 0); wheel.add(rung); }
  for (let i = 0; i < 8; i++) { const s = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, RW * 2, 8), mat); s.rotation.z = i * Math.PI / 8; s.position.z = -D / 2; wheel.add(s); }
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.25, 24), gold()); hub.rotation.x = Math.PI / 2; hub.position.z = -D / 2; wheel.add(hub);
  // stand
  const wood = new THREE.MeshStandardMaterial({ color: 0x8a6d3b, roughness: 0.6, metalness: 0.2 });
  for (const sx of [-1, 1]) { const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, RW + 0.9, 12), wood); leg.position.set(sx * 0.9, -(RW + 0.9) / 2 + 0.1, -D / 2 - 0.25); leg.rotation.z = sx * 0.38; g.add(leg); }
  const base = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.18, 1.2), wood); base.position.set(0, -RW - 0.75, -D / 2 - 0.25); base.receiveShadow = true; g.add(base);
  // mouse (stays at the bottom of the wheel, running)
  const m = new THREE.Group(); g.add(m); m.position.set(0, -RW + 0.62, 0.1);
  const fur = new THREE.MeshStandardMaterial({ color: 0xb0b0ba, roughness: 0.75 }), belly = new THREE.MeshStandardMaterial({ color: 0xd8d8de, roughness: 0.8 });
  const pink = new THREE.MeshStandardMaterial({ color: 0xf4a3b4, roughness: 0.6 }), black = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.2, metalness: 0.3 });
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.5, 32, 24), fur); body.scale.set(1.25, 0.78, 0.78); body.castShadow = true; m.add(body);
  const bel = new THREE.Mesh(new THREE.SphereGeometry(0.42, 24, 16), belly); bel.scale.set(1.1, 0.6, 0.7); bel.position.set(0.05, -0.12, 0.08); m.add(bel);
  const head = new THREE.Group(); head.position.set(-0.68, 0.12, 0); m.add(head);
  const hd = new THREE.Mesh(new THREE.SphereGeometry(0.33, 32, 24), fur); hd.scale.set(1.25, 0.95, 0.95); hd.castShadow = true; head.add(hd);
  for (const z of [-0.2, 0.2]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.17, 20, 16), fur); ear.scale.set(1, 1, 0.35); ear.position.set(0.12, 0.3, z); ear.rotation.y = z > 0 ? -0.4 : 0.4; head.add(ear);
    const inner = new THREE.Mesh(new THREE.SphereGeometry(0.11, 16, 12), pink); inner.scale.set(1, 1, 0.3); inner.position.set(0.1, 0.3, z + (z > 0 ? 0.03 : -0.03)); inner.rotation.y = ear.rotation.y; head.add(inner);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.055, 12, 10), black); eye.position.set(-0.25, 0.07, z * 0.75); head.add(eye);
    const shine = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff })); shine.position.set(-0.29, 0.1, z * 0.75 + (z > 0 ? 0.02 : -0.02)); head.add(shine);
  }
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 10), new THREE.MeshStandardMaterial({ color: 0xf06292, roughness: 0.4 })); nose.position.set(-0.41, -0.02, 0); head.add(nose);
  const wh = new THREE.LineBasicMaterial({ color: 0x666666 });
  for (const z of [-1, 1]) for (const dy of [-0.04, 0, 0.04]) { const geo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(-0.38, -0.02, z * 0.05), new THREE.Vector3(-0.6, -0.02 + dy * 2.5, z * 0.28)]); head.add(new THREE.Line(geo, wh)); }
  const tail = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CubicBezierCurve3(new THREE.Vector3(0.6, 0, 0), new THREE.Vector3(1.1, 0.1, 0), new THREE.Vector3(1.2, 0.6, 0.1), new THREE.Vector3(1.0, 0.9, 0.15)), 24, 0.035, 8), pink);
  m.add(tail);
  const legs = [];
  for (const [x, z] of [[-0.35, -0.22], [-0.35, 0.22], [0.35, -0.22], [0.35, 0.22]]) {
    const pivot = new THREE.Group(); pivot.position.set(x, -0.25, z); m.add(pivot);
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.04, 0.28, 8), fur); leg.position.y = -0.14; pivot.add(leg);
    const paw = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), pink); paw.scale.set(1.4, 0.6, 1); paw.position.y = -0.29; pivot.add(paw);
    legs.push(pivot);
  }
  let run = 0, spin = 0, mixer = null, acts = null, cur = null, last = 0;
  loadMouse().then(src => {
    const { holder, obj } = fitMouse(src, 3.4); // length includes the long tail
    holder.position.set(0, -0.62, 0);
    m.children.slice().forEach(ch => { ch.visible = false; });
    m.add(holder);
    mixer = new THREE.AnimationMixer(obj);
    const clips = src.animations || [], find = re => clips.find(c => re.test(c.name));
    const runC = find(/Running close/i) || find(/Gallop/i) || clips[0], idleC = find(/Chilling on Ground/i) || find(/Chilling/i) || clips[0];
    acts = { run: runC && mixer.clipAction(runC), idle: idleC && mixer.clipAction(idleC) };
    cur = acts.idle || acts.run; if (cur) cur.play();
    legs.length = 0; tail.visible = false;
  }).catch(e => console.warn('mouse model not loaded', e));
  const swap = a => { if (!acts || !a || a === cur) return; a.reset().play(); if (cur) cur.crossFadeTo(a, 0.25, false); cur = a; };
  return { group: g, wheel, mouse: m, RW,
    set running(v) { run = v ? 1 : 0; if (acts) swap(run ? acts.run : acts.idle); },
    tick(t, speed) {
      if (mixer) { const dt = last ? Math.min(0.05, t - last) : 0; last = t; mixer.update(dt * (run ? 1.6 : 1)); }
      const s = run ? (speed ?? 1) : 0;
      legs.forEach((l, i) => { l.rotation.z = run ? Math.sin(t * 22 + (i % 2 ? 0 : Math.PI) + (i > 1 ? Math.PI / 2 : 0)) * 0.9 : Math.sin(t * 2 + i) * 0.05; });
      m.position.y = -RW + 0.62 + (run ? Math.abs(Math.sin(t * 22)) * 0.06 : Math.sin(t * 2) * 0.01);
      tail.rotation.y = Math.sin(t * (run ? 14 : 2)) * 0.25; head.rotation.z = run ? Math.sin(t * 22) * 0.05 : Math.sin(t * 1.3) * 0.08;
      if (s) { spin += 0.05 * s; wheel.rotation.z = spin; }
    },
    spinBy(a) { spin += a; wheel.rotation.z = spin; } };
}

// ---------- board on the wheel ----------
function wheelScene(st, C) {
  const W = words(C), R = 4.6, scene = st.scene;
  const diskG = new THREE.Group(); scene.add(diskG); diskG.position.set(0, 0.9, -2.6); diskG.rotation.x = -0.32;
  const back = new THREE.Mesh(new THREE.CylinderGeometry(R + 0.12, R + 0.12, 0.45, 128), gold()); back.rotation.x = Math.PI / 2; back.position.z = -0.24; back.receiveShadow = true; diskG.add(back);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(R + 0.12, 0.16, 20, 160), gold()); diskG.add(rim);
  const face = new THREE.Group(); diskG.add(face);
  const cv = document.createElement('canvas'); cv.width = cv.height = 2048;
  const tex = canvasTex(st.renderer, cv);
  const plane = new THREE.Mesh(new THREE.CircleGeometry(R, 128), new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: 0.45, roughness: 0.8, metalness: 0, envMapIntensity: 0.15 }));
  plane.position.z = 0.005; plane.receiveShadow = true; face.add(plane);
  const bulbs = [];
  for (let i = 0; i < 40; i++) { const a = i / 40 * Math.PI * 2, b = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), new THREE.MeshStandardMaterial({ color: 0xfff6c2, emissive: 0xffd76a, emissiveIntensity: 1 })); b.position.set(Math.sin(a) * (R + 0.12), Math.cos(a) * (R + 0.12), 0.16); diskG.add(b); bulbs.push(b); }
  const ptr = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.7, 4), gold()); ptr.rotation.z = Math.PI; ptr.position.set(0, R + 0.45, 0.3); ptr.castShadow = true; diskG.add(ptr);
  const hotMat = new THREE.MeshBasicMaterial({ color: 0xfff1b8, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
  let hot = null;
  const tokens = new THREE.Group(); face.add(tokens);
  let board = null, n = 0;
  function build(B) {
    if (board === B) return; board = B; n = B.length;
    drawDisk(cv, B, W); tex.needsUpdate = true;
    if (hot) { diskG.remove(hot); hot.geometry.dispose(); }
    const w = Math.PI * 2 / n; hot = new THREE.Mesh(new THREE.RingGeometry(R * 0.32, R * 0.99, 24, 1, Math.PI / 2 - w / 2, w), hotMat); hot.position.z = 0.03; diskG.add(hot);
  }
  document.fonts && document.fonts.ready.then(() => { if (board) { drawDisk(cv, board, W); tex.needsUpdate = true; } });
  const ham = hamster(scene); ham.group.position.set(-0.6, -1.55, 2.6); ham.group.scale.setScalar(0.82);
  const floor = new THREE.Mesh(new THREE.CylinderGeometry(6.6, 6.9, 0.5, 96), new THREE.MeshStandardMaterial({ color: 0x0b1538, metalness: 0.5, roughness: 0.35, envMapIntensity: 0.0 }));
  floor.position.y = -4.4; floor.receiveShadow = true; scene.add(floor);
  const edge = new THREE.Mesh(new THREE.TorusGeometry(6.75, 0.09, 12, 160), gold()); edge.rotation.x = Math.PI / 2; edge.position.y = -4.15; scene.add(edge);
  const spot = new THREE.SpotLight(0xfff1cc, 70, 40, 0.3, 0.6, 1.6); spot.position.set(0, 14, 6); spot.target.position.set(0, -1, 0); spot.castShadow = true; spot.shadow.mapSize.set(1024, 1024); scene.add(spot, spot.target);
  let glow = 0;
  st.ticks.push(t => { ham.tick(t); bulbs.forEach((b, i) => b.material.emissiveIntensity = 0.6 + 0.6 * ((Math.floor(t * 2) + i) % 2)); hotMat.opacity = glow ? 0.25 + 0.2 * Math.sin(t * 6) : 0; });
  return { face, tokens, ham, build, R, get n() { return n; }, set glow(v) { glow = v; }, W };
}

export function Wheel3D(el, C, colors) {
  const st = stage(el, 'wh3', '1 / 1.02', [5.5, 3.2, 19], [0, -0.4, 0]);
  // camera: a slow drift around the wheel, and a dolly in while the mouse runs
  let zoom = 0, zt = 0; const cam = st.camera;
  st.ticks.unshift(t => { zoom += (zt - zoom) * 0.06; const a = 0.28 + Math.sin(t * 0.2) * 0.08 - zoom * 0.15, d = 19.8 - zoom * 3.2; cam.position.set(Math.sin(a) * d, 3.2 - zoom * 1.6 + Math.sin(t * 0.3) * 0.2, Math.cos(a) * d); cam.lookAt(0, -0.2 + zoom * 0.2, 0); });
  const w = wheelScene(st, C);
  let phi = 0, lastKey = '';
  const setPhi = () => { w.face.rotation.z = phi; };
  function dots(S) {
    w.tokens.clear(); const cur = S.players[S.cur], cnt = {};
    S.players.forEach((p, i) => { if (!!p.fast !== !!cur.fast || p.quit) return; const k = p.pos, j = cnt[k] = (cnt[k] || 0) + 1, a = k * Math.PI * 2 / w.n, r = w.R * 0.42 - (j - 1) * 0.3;
      const tok = new THREE.Mesh(new THREE.SphereGeometry(0.17, 20, 16), new THREE.MeshStandardMaterial({ color: colors[i % colors.length], metalness: 0.3, roughness: 0.3 }));
      tok.position.set(Math.sin(a) * r, Math.cos(a) * r, 0.18); tok.castShadow = true; w.tokens.add(tok); });
  }
  const target = pos => pos * Math.PI * 2 / w.n;
  return {
    sync(S) { const p = S.players[S.cur]; if (p.fast) return; w.build(C.board); const key = S.cur + ':' + p.pos; if (key !== lastKey) { lastKey = key; const tg = target(p.pos); phi = tg + Math.PI * 2 * Math.round((phi - tg) / (Math.PI * 2)); setPhi(); st.bub.hidden = true; } dots(S); w.glow = 1; },
    async play(S, prev, done) {
      const p = S.players[S.cur], pv = prev[S.cur];
      if (pv.fast !== p.fast) { this.sync(S); return done && done(); }
      w.build(C.board); st.bub.hidden = true; w.glow = 0;
      const steps = S.dice.reduce((a, b) => a + b, 0), sl = Math.PI * 2 / w.n, from = phi, to = phi + steps * Math.PI * 2 + steps * sl;
      w.ham.running = true; zt = 1; let last = Math.floor(from / sl);
      await anim(Math.min(2600, 900 + steps * 280), k => { const e = 1 - Math.pow(1 - k, 3); phi = from + (to - from) * e; setPhi(); const s = Math.floor(phi / sl); if (s !== last) { last = s; window.RRplay && window.RRplay('tick'); } w.ham.spinBy(-0.09 * (1 - e) - 0.01); });
      w.ham.running = false; zt = 0; lastKey = S.cur + ':' + p.pos; dots(S); w.glow = 1;
      await wait(450); st.showBubble(w.W.B[C.board[p.pos]]);
      setTimeout(() => done && done(), reduce ? 0 : 600);
    },
    dispose: st.dispose
  };
}

// ---------- fast track: a golden racetrack on a table ----------
export function Track3D(el, C, colors) {
  const st = stage(el, 'tr3', '1.35 / 1', [0, 10.5, 9.5], [0, -0.6, 0.4]);
  const W = words(C), scene = st.scene, B = C.ft_board, n = B.length;
  const L1 = 4, r = 2.6, arc = Math.PI * r, P = 2 * L1 + 2 * arc, cx1 = -L1 / 2, cx2 = L1 / 2;
  const at = d => { d = ((d % P) + P) % P; if (d < L1) return [cx2 - d, -r]; d -= L1; if (d < arc) { const a = d / r; return [cx1 - r * Math.sin(a), -r * Math.cos(a)]; } d -= arc; if (d < L1) return [cx1 + d, r]; d -= L1; const a = d / r; return [cx2 + r * Math.sin(a), r * Math.cos(a)]; };
  const pos = k => at(k * P / n + L1 / 2);
  // table and golden rail
  const felt = new THREE.Mesh(new THREE.BoxGeometry(L1 + 2 * r + 2.2, 0.3, 2 * r + 2.2), new THREE.MeshStandardMaterial({ color: 0x0d1a45, roughness: 0.9 })); felt.position.y = -0.2; felt.receiveShadow = true; scene.add(felt);
  const shape = new THREE.Shape(); { const o = 0.6, R2 = r + o; shape.moveTo(cx2, -R2); shape.lineTo(cx1, -R2); shape.absarc(cx1, 0, R2, -Math.PI / 2, Math.PI / 2, true); shape.lineTo(cx2, R2); shape.absarc(cx2, 0, R2, Math.PI / 2, -Math.PI / 2, true);
    const hole = new THREE.Path(), R3 = r - o; hole.moveTo(cx2, -R3); hole.lineTo(cx1, -R3); hole.absarc(cx1, 0, R3, -Math.PI / 2, Math.PI / 2, true); hole.lineTo(cx2, R3); hole.absarc(cx2, 0, R3, Math.PI / 2, -Math.PI / 2, true); shape.holes.push(hole); }
  const ring = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: 0.12, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.04, bevelSegments: 3 }), gold()); ring.rotation.x = Math.PI / 2; ring.position.y = 0.1; ring.receiveShadow = true; scene.add(ring);
  // coins with icons
  const icoTex = {};
  const mkIco = t => { if (icoTex[t]) return icoTex[t]; const cv = document.createElement('canvas'); cv.width = cv.height = 128; const x = cv.getContext('2d'); x.fillStyle = COL[t]; x.beginPath(); x.arc(64, 64, 64, 0, 7); x.fill(); x.font = `72px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(W.I[t] || '', 64, 70); return icoTex[t] = canvasTex(st.renderer, cv); };
  const coins = B.map((b, k) => { const [x, z] = pos(k); const side = new THREE.MeshStandardMaterial({ color: COL[b.t], metalness: 0.4, roughness: 0.4 });
    const c = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.12, 28), [side, new THREE.MeshStandardMaterial({ map: mkIco(b.t), roughness: 0.5 }), side]);
    c.position.set(x, 0.3, z); c.rotation.y = Math.PI; c.castShadow = true; scene.add(c); return c; });
  // title and progress, drawn on the felt
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 512; const tex = canvasTex(st.renderer, cv);
  const label = new THREE.Mesh(new THREE.PlaneGeometry(L1 + 1.6, (L1 + 1.6) / 2), new THREE.MeshBasicMaterial({ map: tex, transparent: true })); label.rotation.x = -Math.PI / 2; label.position.y = 0.0; scene.add(label);
  const M = v => '$' + Math.round(v).toLocaleString('en-US');
  function drawLabel(p) { const x = cv.getContext('2d'); x.clearRect(0, 0, 1024, 512); x.textAlign = 'center';
    const g = x.createLinearGradient(0, 120, 0, 230); g.addColorStop(0, '#fff3c4'); g.addColorStop(0.5, '#e2b93b'); g.addColorStop(1, '#8a6416');
    x.fillStyle = g; x.font = `900 120px ${FONT}`; x.fillText('המסלול המהיר', 512, 210);
    if (p && p.ft) { x.fillStyle = '#fff'; x.font = `700 56px ${FONT}`; x.fillText(`יום תזרים ${M(p.ft.cfday)} · יעד +${M(C.rules.ft_goal)}`, 512, 320);
      x.fillStyle = '#ffffff22'; x.fillRect(212, 370, 600, 40); x.fillStyle = g; x.fillRect(212, 370, Math.max(0, Math.min(600, (p.ft.cfday - p.ft.base) / C.rules.ft_goal * 600)), 40); }
    tex.needsUpdate = true; }
  // pawns
  const pawns = []; const pawn = i => { if (pawns[i]) return pawns[i]; const g = new THREE.Group(), m = new THREE.MeshStandardMaterial({ color: colors[i % colors.length], metalness: 0.35, roughness: 0.3 });
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.08, 20), m), cone = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.42, 20), m), head = new THREE.Mesh(new THREE.SphereGeometry(0.12, 20, 16), m);
    cone.position.y = 0.25; head.position.y = 0.5; [base, cone, head].forEach(x => { x.castShadow = true; g.add(x); }); scene.add(g); return pawns[i] = g; };
  const glow = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.05, 12, 48), new THREE.MeshBasicMaterial({ color: 0xfff1b8, transparent: true, opacity: 0.8 })); glow.rotation.x = Math.PI / 2; glow.visible = false; scene.add(glow);
  st.ticks.push(t => { coins.forEach((c, i) => c.position.y = 0.3 + Math.sin(t * 1.5 + i * 0.4) * 0.015); if (glow.visible) { glow.material.opacity = 0.5 + 0.4 * Math.sin(t * 6); glow.scale.setScalar(1 + 0.1 * Math.sin(t * 6)); } });
  function place(S, skip) { const cnt = {}; S.players.forEach((p, i) => { const pw = pawn(i); pw.visible = !!p.fast && !p.quit; if (!pw.visible || i === skip) return; const j = cnt[p.pos] = (cnt[p.pos] || 0) + 1; const [x, z] = pos(p.pos); pw.position.set(x + (j - 1) * 0.22, 0.38, z - (j - 1) * 0.1); }); }
  function hi(k) { if (k == null) { glow.visible = false; return; } const [x, z] = pos(k); glow.position.set(x, 0.4, z); glow.visible = true; }
  let lastKey = '';
  return {
    sync(S) { const p = S.players[S.cur]; if (!p.fast) return; const key = S.cur + ':' + p.pos; if (key !== lastKey) { lastKey = key; st.bub.hidden = true; } place(S); hi(p.pos); drawLabel(p); },
    async play(S, prev, done) {
      const p = S.players[S.cur], i = S.cur, from = prev[i].pos, steps = ((p.pos - from) % n + n) % n || S.dice.reduce((a, b) => a + b, 0);
      st.bub.hidden = true; hi(null); place(S, i); const pw = pawn(i); pw.visible = true;
      for (let s = 1; s <= steps && !reduce; s++) {
        const [x0, z0] = pos(from + s - 1), [x1, z1] = pos(from + s);
        await anim(Math.max(70, 170 - steps * 4), e => pw.position.set(x0 + (x1 - x0) * e, 0.38 + Math.sin(e * Math.PI) * 0.45, z0 + (z1 - z0) * e));
        window.RRplay && window.RRplay('tick');
      }
      lastKey = S.cur + ':' + p.pos; place(S); hi(p.pos); drawLabel(p);
      await wait(350); st.showBubble(W.B[B[p.pos].t]);
      setTimeout(() => done && done(), reduce ? 0 : 600);
    },
    dispose: st.dispose
  };
}

// ---------- opening screen: the golden wheel turning, the mouse running, gold sparkles ----------
export function Intro3D(el, C) {
  const st = stage(el, 'in3', '1 / 1', [0, 0.6, 22], [0, 0, 0]);
  const w = wheelScene(st, C); w.build(C.board); w.ham.running = true;
  const N = 220, pos = new Float32Array(N * 3), sp = new Float32Array(N);
  for (let i = 0; i < N; i++) { pos[i * 3] = (Math.random() - 0.5) * 14; pos[i * 3 + 1] = (Math.random() - 0.5) * 12; pos[i * 3 + 2] = (Math.random() - 0.5) * 6; sp[i] = 0.2 + Math.random() * 0.6; }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const dot = document.createElement('canvas'); dot.width = dot.height = 64; { const x = dot.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, '#fff8d8'); g.addColorStop(0.3, '#ffd76a'); g.addColorStop(1, 'rgba(255,200,80,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); }
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.28, map: canvasTex(st.renderer, dot), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); st.scene.add(pts);
  let last = 0;
  st.ticks.push(t => { const dt = Math.min(0.05, t - (last || t)); last = t; w.face.rotation.z += dt * 0.35;
    for (let i = 0; i < N; i++) { pos[i * 3 + 1] += sp[i] * dt; if (pos[i * 3 + 1] > 6) pos[i * 3 + 1] = -6; } geo.attributes.position.needsUpdate = true;
    st.camera.position.x = Math.sin(t * 0.25) * 3; st.camera.position.y = 0.6 + Math.sin(t * 0.18) * 1.2; st.camera.lookAt(0, 0, 0); });
  return { dispose: st.dispose };
}

// tell the game that 3D is ready (only if WebGL works on this device)
try { const c = document.createElement('canvas'); if (c.getContext('webgl2') || c.getContext('webgl')) { window.RR3D = { Wheel3D, Track3D, Intro3D }; dispatchEvent(new Event('rr3d')); } } catch (e) { }
