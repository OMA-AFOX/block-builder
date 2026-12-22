// Block Builder: a tiny packing puzzle about building an Ethereum block.
const SIZE = 6, SECONDS = 12, BLOCKS = 5, POOL = 4;
const SHAPES = [
  ['1'], ['11'], ['111'], ['11', '10'], ['11', '11'], ['111', '010'], ['110', '011'], ['111', '100'], ['1111'], ['111', '111'], ['111', '100', '100'],
];
// Share of each shape: small ones fill gaps, big ones pay for themselves
const WEIGHT = [2, 3, 3, 3, 3, 2, 2, 3, 2, 2, 1];

const $ = (id) => document.getElementById(id);
const board = $('board'), pool = $('pool'), panel = $('panel');
const cells = Array.from({ length: SIZE * SIZE }, () => board.appendChild(document.createElement('div')));
const store = {
  get: () => { try { return Number(localStorage.getItem('block-builder-best')) || 0; } catch { return 0; } },
  set: (v) => { try { localStorage.setItem('block-builder-best', v); } catch { /* private mode */ } },
};

const s = { playing: false, block: 1, total: 0, best: store.get(), grid: [], fees: 0, pool: [], ends: 0 };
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

function shapeEl(tx) {
  const el = document.createElement('div');
  el.className = 'shape';
  el.style.gridTemplateColumns = `repeat(${tx.shape[0].length}, auto)`;
  for (const c of tx.shape.join('')) { const i = el.appendChild(document.createElement('i')); if (c === '1') i.className = `fee-${tx.rate}`; }
  return el;
}

function drawPool() {
  pool.replaceChildren(...s.pool.map((tx, i) => {
    const el = document.createElement('div');
    el.className = 'tx'; el.dataset.i = i;
    const fee = document.createElement('small'); fee.textContent = `+${tx.fee}`;
    el.append(shapeEl(tx), fee);
    return el;
  }));
}

function drawBoard() { cells.forEach((c, i) => { c.className = s.grid[i] ? `fee-${s.grid[i]}` : ''; }); }

function newBlock() {
  s.grid = Array(SIZE * SIZE).fill(0); s.fees = 0; s.ends = performance.now() + SECONDS * 1000;
  $('block').textContent = `${s.block} / ${BLOCKS}`;
  drawBoard();
}

function start() {
  s.block = 1; s.total = 0; s.pool = Array.from({ length: POOL }, newTx);
  $('score').textContent = 0; panel.hidden = true; s.playing = true;
  drawPool(); newBlock();
}

function seal() {
  const full = s.grid.every(Boolean);
  s.total += full ? s.fees : 0; // fees are added as you place; a full block pays them again
  $('score').textContent = s.total;
  board.classList.remove('sealed'); void board.offsetWidth; board.classList.add('sealed');
  if (s.block < BLOCKS) { s.block++; newBlock(); return; }
  s.playing = false; endDrag();
  const record = s.total > s.best;
  if (record) { s.best = s.total; store.set(s.best); $('best').textContent = s.best; }
  $('title').textContent = `${s.total} in fees`;
  $('text').textContent = record ? 'Your best run yet. The network thanks you.' : `Five blocks sealed. Your best is ${s.best}.`;
  $('go').textContent = 'Build again'; panel.hidden = false;
}

function spots(tx, col, row) {
  const out = [];
  tx.shape.forEach((line, y) => [...line].forEach((c, x) => { if (c === '1') out.push([col + x, row + y]); }));
  const ok = out.every(([x, y]) => x >= 0 && y >= 0 && x < SIZE && y < SIZE && !s.grid[y * SIZE + x]);
  return { out, ok };
}

function place(i, col, row) {
  const tx = s.pool[i], { out, ok } = spots(tx, col, row);
  if (!ok) return false;
  for (const [x, y] of out) s.grid[y * SIZE + x] = tx.rate;
  s.fees += tx.fee; s.total += tx.fee; $('score').textContent = s.total;
  s.pool[i] = newTx();
  drawPool(); drawBoard();
  if (s.grid.every(Boolean)) seal();
  return true;
}

// ---------- drag to place, tap to rotate ----------
let drag = null;
function endDrag() { if (drag) { drag.el.remove(); drag.from.classList.remove('gone'); drag = null; } }

function target(e) {
  const box = board.getBoundingClientRect(), size = cells[0].offsetWidth, tx = s.pool[drag.i];
  const w = tx.shape[0].length * size, h = tx.shape.length * size;
  const lift = e.pointerType === 'touch' ? h / 2 + 34 : 0; // keep the piece visible above a thumb
  const left = e.clientX - w / 2, top = e.clientY - h / 2 - lift;
  drag.el.style.transform = `translate(${left}px, ${top}px)`;
  return { col: Math.round((left - box.left - 3) / size), row: Math.round((top - box.top - 3) / size) };
}

pool.addEventListener('pointerdown', (e) => {
  const from = e.target.closest('.tx');
  if (!from || !s.playing || drag) return;
  e.preventDefault();
  const i = Number(from.dataset.i), el = shapeEl(s.pool[i]);
  el.classList.add('drag'); document.body.append(el); from.classList.add('gone');
  drag = { i, el, from, x: e.clientX, y: e.clientY, moved: false, id: e.pointerId };
  target(e);
});
addEventListener('pointermove', (e) => {
  if (!drag || e.pointerId !== drag.id) return;
  if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 8) drag.moved = true;
  const { col, row } = target(e), { out, ok } = spots(s.pool[drag.i], col, row);
  drawBoard();
  if (out.some(([x, y]) => x >= 0 && y >= 0 && x < SIZE && y < SIZE))
    for (const [x, y] of out) if (x >= 0 && y >= 0 && x < SIZE && y < SIZE && !s.grid[y * SIZE + x]) cells[y * SIZE + x].className = ok ? 'can' : 'cannot';
});
addEventListener('pointerup', (e) => {
  if (!drag || e.pointerId !== drag.id) return;
  const { i, moved } = drag, { col, row } = target(e);
  endDrag(); drawBoard();
  if (moved) place(i, col, row);
  else { s.pool[i].shape = rotate(s.pool[i].shape); drawPool(); }
});
addEventListener('pointercancel', () => { endDrag(); drawBoard(); });

function tick(now) {
  if (s.playing) {
    const left = Math.max(0, (s.ends - now) / 1000);
    $('clock').style.transform = `scaleX(${left / SECONDS})`;
    $('clock').parentElement.classList.toggle('low', left < 3);
    if (left <= 0) seal();
  }
  requestAnimationFrame(tick);
}
requestAnimationFrame(tick);
$('go').addEventListener('click', start);
drawBoard();
s.pool = Array.from({ length: POOL }, newTx); drawPool();
window.__game = s;
