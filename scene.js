// The table, the block being built, and the chain of finished ones. It draws; main.js decides.
// The board's cell (0,0) is its far left corner. One cell is one unit, columns run along x and rows along z.
import {
  CanvasTexture, Color, CylinderGeometry, DirectionalLight, Group, HemisphereLight, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, NeutralToneMapping, PerspectiveCamera, Plane, PlaneGeometry, PointLight, Raycaster,
  RoundedBoxGeometry, SRGBColorSpace, Scene, TorusGeometry, Vector2, Vector3, WebGLRenderer,
} from './vendor/three.js';

export const FEE_COLOURS = { 1: '#cdbcff', 2: '#8f6bff', 3: '#ff5fa2', 4: '#ffc233' };
const ease = (now, to, speed, dt) => now + (to - now) * (1 - Math.exp(-speed * dt));
const spring = (o, key, to, dt, stiff = 260, damp = 22) => { const v = `${key}V`; o[v] = (o[v] ?? 0) + ((to - o[key]) * stiff - (o[v] ?? 0) * damp) * dt; o[key] += o[v] * dt; };

export function makeScene(canvas, SIZE) {
  const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.toneMapping = NeutralToneMapping; renderer.toneMappingExposure = 1.1; renderer.shadowMap.enabled = true;
  const scene = new Scene(), camera = new PerspectiveCamera(32, 1, 0.1, 200), HALF = SIZE / 2;
  scene.background = new Color('#22124f');

  const sun = new DirectionalLight('#fff1e0', 2.6), hemi = new HemisphereLight('#cfc4ff', '#3a1f7a', 1.5), pink = new PointLight('#ff4f9a', 60, 24, 1.6), blue = new PointLight('#5a7dff', 90, 30, 1.6);
  sun.position.set(-6, 14, 7); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.normalBias = 0.03; sun.shadow.bias = -0.001; Object.assign(sun.shadow.camera, { left: -13, right: 13, top: 13, bottom: -13, near: 1, far: 40 });
  pink.position.set(9, 3, 6); blue.position.set(-10, 5, -9); scene.add(sun, hemi, pink, blue);

  // ---------- table and tray ----------
  const floor = new Mesh(new PlaneGeometry(160, 160).rotateX(-Math.PI / 2), new MeshStandardMaterial({ color: '#3b2388', roughness: 0.55, metalness: 0.15 })); floor.position.y = -0.62; floor.receiveShadow = true; scene.add(floor);
  const tray = new Group(), rim = new MeshStandardMaterial({ color: '#1a0d42', roughness: 0.35, metalness: 0.4 });
  const plate = new Mesh(new RoundedBoxGeometry(SIZE + 0.7, 0.5, SIZE + 0.7, 4, 0.2), rim); plate.position.y = -0.36; plate.receiveShadow = plate.castShadow = true; tray.add(plate);
  const well = new InstancedMesh(new RoundedBoxGeometry(0.92, 0.12, 0.92, 2, 0.05), new MeshStandardMaterial({ color: '#ffffff', roughness: 0.7 }), SIZE * SIZE), m = new Matrix4(), tone = new Color();
  for (let i = 0; i < SIZE * SIZE; i++) { m.makeTranslation((i % SIZE) - HALF + 0.5, -0.12, Math.floor(i / SIZE) - HALF + 0.5); well.setMatrixAt(i, m); well.setColorAt(i, tone.set('#4a2fa0')); }
  well.receiveShadow = true; tray.add(well); scene.add(tray);

  // ---------- blocks ----------
  const cube = new RoundedBoxGeometry(0.94, 0.8, 0.94, 4, 0.14);
  const paint = Object.fromEntries(Object.entries(FEE_COLOURS).map(([k, c]) => [k, new MeshStandardMaterial({ color: c, roughness: 0.28, metalness: k === '4' ? 0.55 : 0.02, emissive: c, emissiveIntensity: k === '4' ? 0.12 : 0.07 })]));
  const makePiece = (tx) => {
    const g = new Group(), w = tx.shape[0].length, h = tx.shape.length;
    tx.shape.forEach((line, y) => [...line].forEach((c, x) => { if (c !== '1') return; const b = new Mesh(cube, paint[tx.rate]); b.position.set(x - w / 2 + 0.5, 0.4, y - h / 2 + 0.5); b.castShadow = b.receiveShadow = true; g.add(b); }));
    g.userData = { w, h }; return g;
  };
  const padShape = new RoundedBoxGeometry(2.5, 0.14, 2.5, 3, 0.07), padPaint = new MeshStandardMaterial({ color: '#4b2ea6', roughness: 0.5 });
  const pads = Array.from({ length: 4 }, () => { const o = new Mesh(padShape, padPaint); o.receiveShadow = true; scene.add(o); return { o, piece: null, tx: null, scale: 0, lift: 0, spin: 0 }; });

  const board = new Group(); scene.add(board);
  let laid = [], chain = [], flying = null, shake = 0, drag = null, wide = 1, space = { pads: 6, padZ: 5.4 };

  // Text that pops up where fees land
  const pops = [];
  function pop(text, x, z, colour = '#ffffff', big = 1) {
    const c = document.createElement('canvas'); c.width = 384; c.height = 128; const g = c.getContext('2d'); const face = (px) => { g.font = `900 ${px}px ui-rounded, "SF Pro Rounded", system-ui, sans-serif`; }; face(84); face(84 * Math.min(1, 350 / g.measureText(text).width)); g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 16; g.lineJoin = 'round'; g.strokeStyle = '#1a0d42'; g.strokeText(text, 192, 66); g.fillStyle = colour; g.fillText(text, 192, 66);
    const map = new CanvasTexture(c); map.colorSpace = SRGBColorSpace; const o = new Mesh(new PlaneGeometry(3 * big, big), new MeshBasicMaterial({ map, transparent: true, depthTest: false, toneMapped: false })); o.position.set(x, 1.4, z); o.renderOrder = 5; o.quaternion.copy(camera.quaternion); scene.add(o); pops.push({ o, t: 0 });
  }
  const bits = new InstancedMesh(new RoundedBoxGeometry(0.16, 0.16, 0.16, 1, 0.03), new MeshStandardMaterial({ roughness: 0.4, emissiveIntensity: 0.2 }), 160); bits.frustumCulled = false; bits.castShadow = true; scene.add(bits);
  const spray = Array.from({ length: 160 }, () => ({ life: 0, p: new Vector3(0, -50, 0), v: new Vector3(), r: 0 })); let nextBit = 0;
  spray.forEach((_, i) => bits.setColorAt(i, tone.set('#fff')));
  function burst(x, z, colour, n, power = 1) { for (let i = 0; i < n; i++) { const b = spray[nextBit]; bits.setColorAt(nextBit, tone.set(colour)); nextBit = (nextBit + 1) % 160; b.life = 0.7 + Math.random() * 0.6; b.p.set(x + (Math.random() - 0.5) * 0.7, 0.6, z + (Math.random() - 0.5) * 0.7); b.v.set((Math.random() - 0.5) * 5 * power, 3 + Math.random() * 4 * power, (Math.random() - 0.5) * 5 * power); } bits.instanceColor.needsUpdate = true; }

  // ---------- what main.js calls ----------
  function setPool(pool) {
    pads.forEach((p, i) => { if (p.tx === pool[i] && p.key === pool[i]?.shape.join()) return; const turned = p.tx === pool[i]; if (p.piece) scene.remove(p.piece); p.tx = pool[i]; p.key = p.tx?.shape.join(); p.piece = p.tx ? makePiece(p.tx) : null; if (p.piece) { p.piece.traverse((o) => { o.frustumCulled = false; }); scene.add(p.piece); if (turned) p.spin = Math.PI / 2; else p.scale = 0; } });
  }
  function clearBoard() { laid.forEach((l) => board.remove(l.g)); laid = []; }
  function place(tx, col, row, from) {
    const g = makePiece(tx), x = col + g.userData.w / 2 - HALF, z = row + g.userData.h / 2 - HALF; board.add(g); laid.push({ g, x, z, y: 1.1, px: from?.x ?? x, pz: from?.z ?? z, age: 0, landed: false, tx });
  }
  /** Shuts the block and sends it off to join the chain */
  function seal(full, onDone) {
    const box = new Group(), size = SIZE + 0.35; laid.forEach((l) => { l.g.position.set(l.x, 0, l.z); board.remove(l.g); box.add(l.g); }); laid = [];
    const lid = new Mesh(new RoundedBoxGeometry(size, 0.28, size, 3, 0.12), new MeshStandardMaterial({ color: full ? '#ffc233' : '#e9e0ff', roughness: 0.12, metalness: 0.1, transparent: true, opacity: full ? 0.5 : 0.34, depthWrite: false })), base = new Mesh(lid.geometry, rim); lid.position.y = 7; base.position.y = -0.1; lid.castShadow = true;
    box.add(lid, base); scene.add(box); flying = { box, lid, t: 0, full, onDone };
  }
  function clearChain() { chain.forEach((c) => scene.remove(c)); chain = []; }
  // The chain didn't start with you: an older block trails off the edge of the screen
  const older = new Group(), oldLink = new Mesh(new TorusGeometry(0.3, 0.09, 8, 18).rotateX(Math.PI / 2), rim); { const size = (SIZE + 0.35) * 0.29, b = new Mesh(new RoundedBoxGeometry(size, 0.3, size, 3, 0.05), new MeshStandardMaterial({ color: '#7f68cf', roughness: 0.5 })); b.castShadow = true; older.add(b); scene.add(older, oldLink); }
  const slot = (i) => (wide < 0.95 ? { x: -3.1 + i * 1.95, y: 0, z: -HALF - 1.75 } : { x: -HALF - 4.1 + (i % 2) * 0.3, y: 0.3, z: 4.6 - i * 2.75 });

  // Where a finger or mouse is pointing, on a flat sheet at height y
  const ray = new Raycaster(), ndc = new Vector2(), sheet = new Plane(new Vector3(0, 1, 0), 0), hit = new Vector3();
  function point(cx, cy, y = 0.4) { const r = canvas.getBoundingClientRect(); ndc.set(((cx - r.left) / r.width) * 2 - 1, 1 - ((cy - r.top) / r.height) * 2); ray.setFromCamera(ndc, camera); sheet.constant = -y; return ray.ray.intersectPlane(sheet, hit) ? { x: hit.x, z: hit.z } : null; }
  function padAt(cx, cy) { const p = point(cx, cy, 0.2); if (!p) return -1; return pads.findIndex(({ o }) => Math.abs(p.x - o.position.x) < 1.4 * o.scale.x && Math.abs(p.z - o.position.z) < 1.5 * o.scale.x); }
  function setDrag(d) { drag = d; }
  function showSpots(list, ok) { for (let i = 0; i < SIZE * SIZE; i++) well.setColorAt(i, tone.set(list?.has(i) ? (ok ? '#57f0a8' : '#ff5470') : '#4a2fa0')); well.instanceColor.needsUpdate = true; }
  const toScreen = (v) => { const p = v.clone().project(camera), r = canvas.getBoundingClientRect(); return { x: ((p.x + 1) / 2) * r.width, y: ((1 - p.y) / 2) * r.height }; };
  const labels = () => pads.map((p) => toScreen(new Vector3(p.o.position.x, 0, p.o.position.z + 1.62 * p.o.scale.x)));

  function resize(w, h) {
    renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1)); renderer.setSize(w, h, false); wide = w / h; camera.aspect = wide;
    const tall = wide < 0.95, needW = tall ? SIZE + 2.1 : 19, needH = tall ? 15.4 : 12.4, half = Math.tan((camera.fov * Math.PI) / 360), d = Math.max(needH / (2 * half), needW / (2 * half * wide));
    const lift = tall ? 0.95 : 0.86, cz = tall ? 0.9 : 1.5; camera.home = new Vector3(0, d * Math.sin(lift * 1.2), cz + d * Math.cos(lift * 1.2)); camera.aim = new Vector3(0, 0, cz); camera.position.copy(camera.home); camera.lookAt(camera.aim); camera.updateProjectionMatrix(); camera.updateMatrixWorld(true);
    space = tall ? { step: 1.92, z: HALF + 1.95, k: 0.7 } : { step: 2.75, z: HALF + 2.0, k: 1 };
    pads.forEach((p, i) => { p.o.scale.setScalar(space.k); p.o.position.set((i - 1.5) * space.step, -0.52, space.z); });
    chain.forEach((c, i) => Object.assign(c.position, slot(i))); const a = slot(-1), z = slot(0); older.position.set(a.x, 0.1, a.z); oldLink.position.set((a.x + z.x) / 2, 0.15, (a.z + z.z) / 2);
  }

  function draw(now, dt, playing) {
    const t = now / 1000;
    pads.forEach((p, i) => {
      if (!p.piece) return; const held = drag?.i === i, fit = Math.min(0.62, 2.1 / Math.max(p.piece.userData.w, p.piece.userData.h)) * space.k;
      spring(p, 'scale', held ? 1 : fit, dt); p.spin = ease(p.spin, 0, 14, dt); p.piece.scale.setScalar(Math.max(0.001, p.scale)); p.piece.rotation.y = p.spin + (held ? 0 : Math.sin(t * 1.1 + i) * 0.07);
      if (held && drag.x != null) { const lean = drag.x - p.piece.position.x; p.piece.position.x = ease(p.piece.position.x, drag.x, 26, dt); p.piece.position.z = ease(p.piece.position.z, drag.z, 26, dt); p.piece.position.y = ease(p.piece.position.y, 1.1, 18, dt); p.piece.rotation.z = -lean * 0.16; }
      else { p.piece.position.x = ease(p.piece.position.x, p.o.position.x, p.scale < 0.1 ? 1e3 : 16, dt); p.piece.position.z = ease(p.piece.position.z, p.o.position.z, p.scale < 0.1 ? 1e3 : 16, dt); p.piece.position.y = ease(p.piece.position.y, -0.38 + Math.sin(t * 1.8 + i * 1.3) * 0.05, 16, dt); p.piece.rotation.z = 0; }
    });
    laid.forEach((l) => { l.age += dt; l.y = Math.max(0, l.y - (6 + l.age * 60) * dt); l.g.position.set(ease(l.px, l.x, 40, l.age), l.y, ease(l.pz, l.z, 40, l.age)); if (!l.landed && l.y === 0) { l.landed = true; shake = Math.max(shake, 0.06); l.g.children.forEach((b) => burst(l.x + b.position.x, l.z + b.position.z, FEE_COLOURS[l.tx.rate], 3)); } const squash = Math.max(0, 0.18 - Math.abs(l.age - 0.2)) * 0.9; l.g.scale.set(1 + squash * 0.25, 1 - squash, 1 + squash * 0.25); });
    if (flying) {
      const f = flying; f.t += dt; f.lid.position.y = f.t < 0.24 ? 7 - (f.t / 0.24) ** 2 * 6.05 : 0.95;
      if (f.t >= 0.24 && !f.shut) { f.shut = true; shake = f.full ? 0.5 : 0.22; for (let i = 0; i < 6; i++) burst((i - 2.5) * 1.1, HALF, f.full ? '#ffc233' : '#f4efff', f.full ? 12 : 4, 1.3); f.onDone?.(); }
      if (f.t > 0.42) { const k = Math.min(1, (f.t - 0.42) / 0.62), e = k * k * (3 - 2 * k), to = slot(chain.length); f.box.position.set(to.x * e, to.y * e + Math.sin(k * Math.PI) * 4.2, to.z * e); f.box.rotation.y = e * Math.PI * 0.5; f.box.scale.setScalar(1 + ((wide < 0.95 ? 0.24 : 0.29) - 1) * e); if (k === 1) { if (chain.length) { const a = slot(chain.length - 1), link = new Mesh(new TorusGeometry(0.3, 0.09, 8, 18), rim); link.position.set((a.x + to.x) / 2, 0.15, (a.z + to.z) / 2); link.rotation.set(Math.PI / 2, 0, 0); f.box.userData.link = link; } chain.push(f.box); flying = null; } }
    }
    for (let i = pops.length - 1; i >= 0; i--) { const p = pops[i]; p.t += dt; p.o.position.y += dt * (2.4 - p.t * 1.6); p.o.scale.setScalar(Math.min(1, p.t * 9)); p.o.material.opacity = Math.min(1, (1.1 - p.t) * 3); if (p.t > 1.1) { scene.remove(p.o); p.o.material.map.dispose(); p.o.geometry.dispose(); pops.splice(i, 1); } }
    spray.forEach((b, i) => { if (b.life > 0) { b.life -= dt; b.v.y -= 20 * dt; b.p.addScaledVector(b.v, dt); if (b.p.y < -0.5) { b.p.y = -0.5; b.v.y *= -0.4; b.v.x *= 0.7; b.v.z *= 0.7; } b.r += dt * 6; m.makeRotationY(b.r).scale(tmp.setScalar(Math.min(1, b.life * 3))).setPosition(b.p); } else m.makeTranslation(0, -60, 0); bits.setMatrixAt(i, m); }); bits.instanceMatrix.needsUpdate = true;
    shake = Math.max(0, shake - dt * 1.1); camera.position.copy(camera.home); camera.position.x += Math.sin(t * 61) * shake * 0.5 + (playing ? 0 : Math.sin(t * 0.4) * 1.6); camera.position.y += Math.sin(t * 47) * shake * 0.5; camera.lookAt(camera.aim);
    renderer.render(scene, camera);
  }
  const tmp = new Vector3();
  /** Where to write names on the screen: above the waiting pieces, and under each block in the chain */
  const marks = () => ({ waiting: toScreen(new Vector3(pads[0].o.position.x - 1.25 * space.k, 0, space.z - 1.45 * space.k)), chain: chain.map((_, i) => { const p = slot(i); return wide < 0.95 ? toScreen(new Vector3(p.x, 0, p.z - 1)) : toScreen(new Vector3(p.x - 1.3, 0, p.z)); }) });
  return { draw, marks, resize, setPool, place, seal, clearBoard, clearChain, point, padAt, setDrag, showSpots, pop, labels, HALF };
}
