// Opt-in. Only the player's initials, score and pseudonymous device key are submitted.
function arcade(game){
 const daily=game==='before-or-after',host=document.createElement('div')
 document.body.append(host)
 const root=host.attachShadow({mode:'open'})
 root.innerHTML=`<style>
 :host{position:fixed;bottom:max(12px,env(safe-area-inset-bottom));right:12px;z-index:9999;font:15px system-ui;color:#fff}button,input{font:600 15px system-ui;border:1px solid #ffffff33;border-radius:14px;background:#142237;color:white;padding:10px 13px;cursor:pointer}dialog{font:15px system-ui;background:#101c30;color:white;max-width:85vw;width:320px;border:1px solid #425670;border-radius:20px;padding:19px}dialog::backdrop{background:#050f20aa}h2{margin:6px 0 16px}#close{float:right}button[aria-pressed=true],#send{background:#a2f4de;color:#102235}input{width:54px;text-transform:uppercase}form{margin:14px 0}ol{padding:0;list-style:none;max-height:36vh;overflow:auto}li{padding:7px;border-bottom:1px solid #ffffff1a;font:16px monospace;white-space:pre}b{float:right}.you{color:#a2f4de}small{color:#bbcfdf;display:block;margin-top:6px}#open{box-shadow:0 3px 12px #0003}#open[hidden]{display:none}</style>
 <button id="open">🏆 Scores</button><dialog><button id="close" aria-label="Close">×</button><h2>High scores</h2><button id="a">${daily?'Today':'All time'}</button> <button id="b">${daily?'Best streak':'This week'}</button>
 <form hidden><p id="result"></p><input aria-label="Three initials" required pattern="[A-Za-z]{3}" maxlength="3" placeholder="FOX"> <button id="send">Post score</button><small>Your initials and score will be public.</small></form><p id="msg" role="status"></p><ol></ol><div id="mine"></div></dialog>`
 const q=s=>root.querySelector(s),dialog=q('dialog'),btn=q('#open'),form=q('form')
 let key=crypto.randomUUID(),period='',last,version=0
 try{key=localStorage.arcadeKey||key;localStorage.arcadeKey=key;q('input').value=localStorage.arcadeName||''}catch{}
 let ticket,preparing
 const day=()=>Math.floor(Date.now()/864e5)
 const url='https://afox-arcade-scores.afoxx.chatgpt.site/'+game
 async function begin(){
  if(preparing)return preparing
  btn.hidden=true;last=null;ticket=null;form.hidden=true;btn.textContent='🏆 Scores'
  preparing=(async()=>{
   try{
    const res=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({key,action:'begin'}),signal:AbortSignal.timeout(3500)})
    if(res.ok){ticket=await res.json();return ticket.seed}
   }catch{}
   return Math.floor(Math.random()*4294967296)
  })()
  const seed=await preparing;preparing=null;return seed
 }
 async function load(post=false){
  const id=++version
  q('#msg').textContent='Loading…';q('ol').replaceChildren();q('#mine').textContent=''
  q('#a').setAttribute('aria-pressed',!period);q('#b').setAttribute('aria-pressed',!!period)
  try{
   let initials=q('input').value.toUpperCase()
   const res=await fetch('https://afox-arcade-scores.afoxx.chatgpt.site/'+game+'?period='+period+'&day='+(last?.day||day()),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(post?{key,initials,action:'finish',id:ticket.id,moves:last.moves}:{key}),signal:AbortSignal.timeout(8000)})
   if(!res.ok)throw Error(res.status)
   let {top,me}=await res.json()
   if(id!==version)return
   if(post){form.hidden=true;try{localStorage.arcadeName=initials}catch{}}
   q('#msg').textContent=top.length?(post?'Score saved.':''):'No scores yet.'
   let rank=0
   top.forEach((x,i)=>{if(!i||x.points!==top[i-1].points)rank=i+1
    const li=document.createElement('li'),b=document.createElement('b');li.textContent=String(rank).padStart(2,'0')+'   '+x.initials+(x.mine?'  You':'');b.textContent=x.points;li.append(b);if(x.mine)li.className='you';q('ol').append(li)})
   if(me)q('#mine').textContent='Your best · #'+me.rank+' · '+me.points
  }catch(e){if(id===version)q('#msg').textContent=e.message==='429'?'Try again in a minute.':['409','422'].includes(e.message)?'Could not verify this run, or already posted.':'Scores unavailable. You can still play.'}
 }
 btn.onclick=()=>{dialog.showModal();load()};q('#close').onclick=()=>dialog.close()
 q('#a').onclick=()=>{period='';load()};q('#b').onclick=()=>{period=daily?'streak':'week';load()}
 form.onsubmit=async e=>{e.preventDefault();q('#send').disabled=true;await load(true);q('#send').disabled=false}

 return {begin,hide(){btn.hidden=true;dialog.close()},show(){btn.hidden=false;form.hidden=true;btn.textContent='🏆 Scores'},async end(points,moves){
  if(preparing)await preparing
  last={moves:moves.slice()};form.hidden=!ticket;btn.hidden=false;btn.textContent=ticket?'🏆 Post '+points+' · Scores':'🏆 Scores';q('#result').textContent='Your score · '+points;period=''
 }}
}
function randomSource(seed){return ()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296}}

const board=arcade('block-builder');let random=Math.random,moves=[],ticks=0,acc=0,busy=false
async function ranked(){busy=true;board.hide();random=randomSource(await board.begin());moves=[];ticks=0;acc=0;busy=false}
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

async function start() {
  if(busy)return; sound.wake(); await ranked()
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
  s.playing = false; sound.end();board.end(s.total,moves);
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

function place(i, col, row, from) {
  const tx = s.pool[i], { cells, ok } = spots(tx, col, row);
  if (!ok || s.sealing) return false;
  moves.push([s.block,Math.max(moves.at(-1)?.[0]===s.block?moves.at(-1)[1]+1:0,Math.floor((SECONDS-s.left)*1000)),i,col,row]); for (const c of cells) s.grid[c] = tx.rate;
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
  else if (!moved && !s.sealing) {moves.push([s.block,Math.max(moves.at(-1)?.[0]===s.block?moves.at(-1)[1]+1:0,Math.floor((SECONDS-s.left)*1000)),i,'r']); s.pool[i].shape = rotate(s.pool[i].shape); sound.turn(); drawPool(); }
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
  world?.draw(now, dt, s.playing); if (s.playing) { nameThings(); if (now > litUntil && !drag) light('pick', now); } requestAnimationFrame(tick);
}
$('go').addEventListener('click', start);
$('sound').addEventListener('click', (e) => { sound.mute(!sound.isMuted()); e.currentTarget.textContent = sound.isMuted() ? 'Sound off' : 'Sound on'; e.currentTarget.blur(); });
s.pool = Array.from({ length: POOL }, newTx); resize(); drawPool(); requestAnimationFrame(tick);

// A half-built block to look at behind the title
if (world) for (const [shape, rate, c, r] of [[['11', '11'], 3, 0, 0], [['111', '100'], 2, 2, 0], [['1111'], 1, 1, 3], [['1', '1', '1'], 4, 5, 0], [['11'], 2, 0, 4], [['110', '011'], 3, 3, 4]]) world.place({ shape, rate }, c, r);
window.__game = s; window.__place = place;