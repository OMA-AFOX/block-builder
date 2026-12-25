// Block Builder: a tiny packing puzzle about building an Ethereum block. The rules live here, the 3D table is in scene.js.
import { makeScene } from './scene.js';
import * as sound from './sound.js';
import { pausing } from './pause.js';
import { arcade } from './scores.js';

// Every run starts from one random number and keeps a list of moves, so the scoreboard can play it again to check it.
const board = arcade('block-builder'), randomSource = (seed) => () => { seed = (Math.imul(1664525, seed) + 1013904223) >>> 0; return seed / 4294967296; };
let random = Math.random, moves = [], ticks = 0, acc = 0;
function ranked() { board.hide(); random = randomSource(board.begin()); moves = []; ticks = 0; acc = 0; }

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
const s = { playing: false, sealing: 0, block: 1, total: 0, shown: 0, best: store.get(), grid: Array(SIZE * SIZE).fill(0), fees: 0, count: 0, full: 0, pool: [], left: SECONDS, history: [] };
$('best').textContent = s.best;

const rotate = (m) => Array.from({ length: m[0].length }, (_, x) => m.map((row) => row[x]).reverse().join(''));
const area = (m) => m.join('').split('1').length - 1;

function newTx() {
  let roll = random() * WEIGHT.reduce((a, b) => a + b), i = 0;
  while ((roll -= WEIGHT[i]) > 0) i++;
  let shape = SHAPES[i];
  for (let r = Math.floor(random() * 4); r > 0; r--) shape = rotate(shape);
  const rate = [1, 1, 2, 2, 3, 4][Math.floor(random() * 6)];
  return { shape, rate, fee: area(shape) * rate * 5 + Math.floor(random() * 5) };
}

let world;
try { world = makeScene(canvas, SIZE); } catch (e) { console.error(e); $('text').textContent = 'This game needs 3D graphics, and this browser has them switched off.'; $('go').hidden = true; }
const tags = Array.from({ length: POOL }, () => $('tags').appendChild(document.createElement('b')));
function layLabels() { world?.labels().forEach((p, i) => { tags[i].style.transform = `translate(${p.x}px, ${p.y}px) translate(-50%, 0)`; }); }
function resize() { world?.resize(innerWidth, innerHeight); layLabels(); }
addEventListener('resize', resize);

// What someone might be doing with a transaction of each size
const JOBS = ['', 'Send', 'Send', 'Swap', 'Swap', 'App', 'App'];
function drawPool() { world?.setPool(s.pool); s.pool.forEach((tx, i) => { tags[i].innerHTML = `<span>${JOBS[area(tx.shape)]}</span> +${tx.fee}`; tags[i].className = `fee-${tx.rate}`; }); }

// Names on the table, and the guide that lights up as things happen
const fullness = () => Math.round((s.grid.filter(Boolean).length / s.grid.length) * 100), done = [];
let lit = '', litUntil = 0;
function light(step, now = performance.now()) { litUntil = now + (step === 'seal' ? 2600 : 1500); if (lit === step) return; lit = step; for (const k of ['pick', 'pack', 'seal']) $(`step-${k}`).classList.toggle('on', k === step); }
function nameThings() {
  const m = world.marks(), at = (o, p, x) => { o.style.transform = `translate(${p.x}px, ${p.y}px) translate(${x}, -100%)`; }; at($('waiting'), m.waiting, '0');
  while (done.length < m.chain.length) { const o = document.createElement('span'); o.className = 'joined'; o.innerHTML = `Block ${done.length + 1}<br>${s.history[done.length]}% full`; $('names').append(o); done.push(o); } while (done.length > m.chain.length) done.pop().remove();
  m.chain.forEach((p, i) => { done[i].style.transform = `translate(${p.x}px, ${p.y}px) translate(${innerWidth < innerHeight ? '-50%, -100%' : '-100%, -50%'})`; });
}

function newBlock() {
  s.grid.fill(0); s.fees = 0; s.count = 0; s.left = SECONDS; s.sealing = 0;
  $('block').textContent = `${s.block} / ${BLOCKS}`; $('fill').textContent = '0%';
}

function start() {
  ranked();
  sound.wake(); s.history = []; s.block = 1; s.total = s.shown = 0; s.full = 0; s.pool = Array.from({ length: POOL }, newTx);
  $('score').textContent = 0; panel.hidden = true; document.body.classList.add('playing'); s.playing = true;
  world.clearBoard(); world.clearChain(); drawPool(); newBlock();
}

function seal() {
  s.history.push(fullness()); light('seal');
  const full = s.grid.every(Boolean); endDrag(); s.sealing = SEALING;
  if (full) { s.full++; s.total += s.fees; } // fees are added as you place; a full block pays them again
  world.seal(full, () => { sound.seal(full); if (full) world.pop('FULL BLOCK ×2', 0, 0, '#ffc233', 2); else world.pop(`Block ${s.block} sealed`, 0, 0, '#ffffff', 1.5); });
}

function afterSeal() {
  if (s.block < BLOCKS) { s.block++; newBlock(); return; }
  s.playing = false; sound.end(); board.end(s.total, moves);
  const record = s.total > s.best;
  if (record) { s.best = s.total; store.set(s.best); $('best').textContent = s.best; }
  $('title').textContent = `${s.total} in fees`; $('how').hidden = true;
  $('text').textContent = `You added ${BLOCKS} blocks to the chain${s.full ? `, ${s.full} of them completely full` : ''}. ${record ? 'That’s your best run yet.' : `Your best is ${s.best}.`} On the real Ethereum this never stops: a new block every 12 seconds, day and night.`;
  $('go').textContent = 'Build again'; panel.hidden = false; document.body.classList.remove('playing');
}

function spots(tx, col, row) {
  const out = [];
  tx.shape.forEach((line, y) => [...line].forEach((c, x) => { if (c === '1') out.push([col + x, row + y]); }));
  const inside = ([x, y]) => x >= 0 && y >= 0 && x < SIZE && y < SIZE;
  return { cells: new Set(out.filter(inside).map(([x, y]) => y * SIZE + x)), ok: out.every((c) => inside(c) && !s.grid[c[1] * SIZE + c[0]]) };
}

const note = (...move) => moves.push([s.block, Math.max(moves.at(-1)?.[0] === s.block ? moves.at(-1)[1] + 1 : 0, Math.floor((SECONDS - s.left) * 1000)), ...move]);

function place(i, col, row, from) {
  const tx = s.pool[i], { cells, ok } = spots(tx, col, row);
  if (!ok || s.sealing) return false;
  note(i, col, row); for (const c of cells) s.grid[c] = tx.rate;
  s.fees += tx.fee; s.total += tx.fee; sound.drop(s.count++);
  world.place(tx, col, row, from); world.pop(`+${tx.fee}`, col + tx.shape[0].length / 2 - world.HALF, row + tx.shape.length / 2 - world.HALF, tx.rate === 4 ? '#ffd873' : '#ffffff');
  s.pool[i] = newTx(); drawPool(); $('fill').textContent = `${fullness()}%`; light('pack');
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
  drag = { i, x: e.clientX, y: e.clientY, moved: false, id: e.pointerId }; world.setDrag({ i }); sound.pick(); light('pack');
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
  else if (!moved && !s.sealing) { note(i, 'r'); s.pool[i].shape = rotate(s.pool[i].shape); sound.turn(); drawPool(); }
});
addEventListener('pointercancel', endDrag);
canvas.addEventListener('contextmenu', (e) => e.preventDefault());

const pause = pausing({ can: () => s.playing, change: endDrag, cover: true });
let last = 0, beep = 0;
function tick(now) {
  requestAnimationFrame(tick);
  const dt = Math.min(0.05, (now - last) / 1000 || 0); last = now; if (pause.on) { world?.draw(now, 0, true); return; }
  if (s.playing) {
    if (s.sealing) { s.sealing -= dt; if (s.sealing <= 0) afterSeal(); }
    else {
      s.left -= dt; $('clock').style.transform = `scaleX(${Math.max(0, s.left / SECONDS)})`; $('clock').parentElement.classList.toggle('low', s.left < 3);
      const n = Math.ceil(s.left); if (n <= 3 && n > 0 && n !== beep) sound.tick(n === 1); beep = n;
      if (s.left <= 0) seal();
    }
    if (s.shown !== s.total) { s.shown = Math.min(s.total, s.shown + Math.max(1, Math.ceil((s.total - s.shown) * 0.2))); $('score').textContent = s.shown; }
  }
  world?.draw(now, dt, s.playing); if (s.playing) { nameThings(); if (now > litUntil && !drag) light('pick', now); }
}
$('go').addEventListener('click', start);
$('sound').addEventListener('click', (e) => { sound.mute(!sound.isMuted()); e.currentTarget.textContent = sound.isMuted() ? 'Sound off' : 'Sound on'; e.currentTarget.blur(); }); if (sound.isMuted()) $('sound').textContent = 'Sound off';
s.pool = Array.from({ length: POOL }, newTx); resize(); drawPool(); requestAnimationFrame(tick);

// A half-built block to look at behind the title
if (world) for (const [shape, rate, c, r] of [[['11', '11'], 3, 0, 0], [['111', '100'], 2, 2, 0], [['1111'], 1, 1, 3], [['1', '1', '1'], 4, 5, 0], [['11'], 2, 0, 4], [['110', '011'], 3, 3, 4]]) world.place({ shape, rate }, c, r);
window.__game = s; window.__place = place;
