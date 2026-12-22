// Block Builder: a tiny packing puzzle about building an Ethereum block. The rules live here, the 3D table is in scene.js.
import { makeScene } from './scene.js';
import * as sound from './sound.js';

const SIZE = 6, SECONDS = 12, BLOCKS = 5, POOL = 4, SEALING = 1.0;
const SHAPES = [
  ['1'], ['11'], ['111'], ['11', '10'], ['11', '11'], ['111', '010'], ['110', '011'], ['111', '100'], ['1111'], ['111', '111'], ['111', '100', '100'],
];
// Share of each shape: small ones fill gaps, big ones pay for themselves
const WEIGHT = [2, 3, 3, 3, 3, 2, 2, 3, 2, 2, 1];

const $ = (id) => document.getElementById(id), canvas = $('stage'), panel = $('panel');
const store = {
  get: () => { try { return Number(localStorage.getItem('block-builder-best')) || 0; } catch { return 0; } },
  set: (v) => { try { localStorage.setItem('block-builder-best', v); } catch { /* private mode */ } },
};
const s = { playing: false, sealing: 0, block: 1, total: 0, shown: 0, best: store.get(), grid: Array(SIZE * SIZE).fill(0), fees: 0, count: 0, full: 0, pool: [], left: SECONDS };
$('best').textContent = s.best;

const rotate = (m) => Array.from({ length: m[0].length }, (_, x) => m.map((row) => row[x]).reverse().join(''));
const area = (m) => m.join('').split('1').length - 1;

function newTx() {
  let roll = Math.random() * WEIGHT.reduce((a, b) => a + b), i = 0;
  while ((roll -= WEIGHT[i]) > 0) i++;
  let shape = SHAPES[i];
  for (let r = Math.floor(Math.random() * 4); r > 0; r--) shape = rotate(shape);
  const rate = [1, 1, 2, 2, 3, 4][Math.floor(Math.random() * 6)];
  return { shape, rate, fee: area(shape) * rate * 5 + Math.floor(Math.random() * 5) };
}

let world;
try { world = makeScene(canvas, SIZE); } catch (e) { console.error(e); $('text').textContent = 'This game needs 3D graphics, and this browser has them switched off.'; $('go').hidden = true; }
const tags = Array.from({ length: POOL }, () => $('tags').appendChild(document.createElement('b')));
function layLabels() { world?.labels().forEach((p, i) => { tags[i].style.transform = `translate(${p.x}px, ${p.y}px) translate(-50%, 0)`; }); }
function resize() { world?.resize(innerWidth, innerHeight); layLabels(); }
addEventListener('resize', resize);

function drawPool() { world?.setPool(s.pool); s.pool.forEach((tx, i) => { tags[i].textContent = `+${tx.fee}`; tags[i].className = `fee-${tx.rate}`; }); }

function newBlock() {
  s.grid.fill(0); s.fees = 0; s.count = 0; s.left = SECONDS; s.sealing = 0;
  $('block').textContent = `${s.block} / ${BLOCKS}`;
}

function start() {
  sound.wake(); s.block = 1; s.total = s.shown = 0; s.full = 0; s.pool = Array.from({ length: POOL }, newTx);
  $('score').textContent = 0; panel.hidden = true; document.body.classList.add('playing'); s.playing = true;
  world.clearBoard(); world.clearChain(); drawPool(); newBlock();
}

function seal() {
  const full = s.grid.every(Boolean); endDrag(); s.sealing = SEALING;
  if (full) { s.full++; s.total += s.fees; } // fees are added as you place; a full block pays them again
  world.seal(full, () => { sound.seal(full); if (full) world.pop('FULL BLOCK ×2', 0, 0, '#ffc233', 2); });
}

function afterSeal() {
  if (s.block < BLOCKS) { s.block++; newBlock(); return; }
  s.playing = false; sound.end();
  const record = s.total > s.best;
  if (record) { s.best = s.total; store.set(s.best); $('best').textContent = s.best; }
  $('title').textContent = `${s.total} in fees`;
  $('text').textContent = `${s.full ? `${s.full} full ${s.full === 1 ? 'block' : 'blocks'}. ` : ''}${record ? 'Your best run yet. The network thanks you.' : `Your best is ${s.best}.`}`;
  $('go').textContent = 'Build again'; panel.hidden = false; document.body.classList.remove('playing');
}

function spots(tx, col, row) {
  const out = [];
  tx.shape.forEach((line, y) => [...line].forEach((c, x) => { if (c === '1') out.push([col + x, row + y]); }));
  const inside = ([x, y]) => x >= 0 && y >= 0 && x < SIZE && y < SIZE;
  return { cells: new Set(out.filter(inside).map(([x, y]) => y * SIZE + x)), ok: out.every((c) => inside(c) && !s.grid[c[1] * SIZE + c[0]]) };
}

function place(i, col, row, from) {
  const tx = s.pool[i], { cells, ok } = spots(tx, col, row);
  if (!ok || s.sealing) return false;
  for (const c of cells) s.grid[c] = tx.rate;
  s.fees += tx.fee; s.total += tx.fee; sound.drop(s.count++);
  world.place(tx, col, row, from); world.pop(`+${tx.fee}`, col + tx.shape[0].length / 2 - world.HALF, row + tx.shape.length / 2 - world.HALF, tx.rate === 4 ? '#ffd873' : '#ffffff');
  s.pool[i] = newTx(); drawPool();
  if (s.grid.every(Boolean)) seal();
  return true;
}

// ---------- drag to place, tap to rotate ----------
let drag = null;
function endDrag() { if (drag) { drag = null; world.setDrag(null); world.showSpots(null); } }
function target(e) {
  const p = world.point(e.clientX, e.clientY - (e.pointerType === 'touch' ? 70 : 0), 0.6), tx = s.pool[drag.i]; // keep the piece visible above a thumb
  if (!p) return null;
  world.setDrag({ i: drag.i, x: p.x, z: p.z });
  return { ...p, col: Math.round(p.x + world.HALF - tx.shape[0].length / 2), row: Math.round(p.z + world.HALF - tx.shape.length / 2) };
}
canvas.addEventListener('pointerdown', (e) => {
  if (!s.playing || drag) return; e.preventDefault();
  const i = world.padAt(e.clientX, e.clientY); if (i < 0) return;
  drag = { i, x: e.clientX, y: e.clientY, moved: false, id: e.pointerId }; world.setDrag({ i }); sound.pick();
});
addEventListener('pointermove', (e) => {
  if (!drag) { if (s.playing && e.pointerType === 'mouse') canvas.style.cursor = world.padAt(e.clientX, e.clientY) >= 0 ? 'grab' : ''; return; }
  if (e.pointerId !== drag.id) return;
  if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 8) drag.moved = true;
  if (!drag.moved) return;
  const t = target(e); if (!t) return;
  const { cells, ok } = spots(s.pool[drag.i], t.col, t.row); world.showSpots(cells.size ? cells : null, ok);
});
addEventListener('pointerup', (e) => {
  if (!drag || e.pointerId !== drag.id) return;
  const { i, moved } = drag, t = moved ? target(e) : null; endDrag();
  if (t) { if (!place(i, t.col, t.row, t) && spots(s.pool[i], t.col, t.row).cells.size) sound.no(); }
  else if (!moved) { s.pool[i].shape = rotate(s.pool[i].shape); sound.turn(); drawPool(); }
});
addEventListener('pointercancel', endDrag);
canvas.addEventListener('contextmenu', (e) => e.preventDefault());

let last = 0, beep = 0;
function tick(now) {
  const dt = Math.min(0.05, (now - last) / 1000 || 0); last = now;
  if (s.playing) {
    if (s.sealing) { s.sealing -= dt; if (s.sealing <= 0) afterSeal(); }
    else {
      s.left -= dt; $('clock').style.transform = `scaleX(${Math.max(0, s.left / SECONDS)})`; $('clock').parentElement.classList.toggle('low', s.left < 3);
      const n = Math.ceil(s.left); if (n <= 3 && n > 0 && n !== beep) sound.tick(n === 1); beep = n;
      if (s.left <= 0) seal();
    }
    if (s.shown !== s.total) { s.shown = Math.min(s.total, s.shown + Math.max(1, Math.ceil((s.total - s.shown) * 0.2))); $('score').textContent = s.shown; }
  }
  world?.draw(now, dt, s.playing); requestAnimationFrame(tick);
}
$('go').addEventListener('click', start);
$('sound').addEventListener('click', (e) => { sound.mute(!sound.isMuted()); e.currentTarget.textContent = sound.isMuted() ? 'Sound off' : 'Sound on'; e.currentTarget.blur(); });
s.pool = Array.from({ length: POOL }, newTx); resize(); drawPool(); requestAnimationFrame(tick);

// A half-built block to look at behind the title
if (world) for (const [shape, rate, c, r] of [[['11', '11'], 3, 0, 0], [['111', '100'], 2, 2, 0], [['1111'], 1, 1, 3], [['1', '1', '1'], 4, 5, 0], [['11'], 2, 0, 4], [['110', '011'], 3, 3, 4]]) world.place({ shape, rate }, c, r);
window.__game = s; window.__place = place;
