// The scoreboard button. The game never waits for it and works without it.
// Nothing is sent until someone opens the scores or posts one. If a post can't get through, it's kept
// on this device and sent the next time they're here. The server plays the run again to work out the score.
const HOME = '__SCORES_URL__'; // filled in when the site is published
const load = (k, or) => { try { return JSON.parse(localStorage.getItem(k)) ?? or; } catch { return or; } };
const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode */ } };
const NEXT = 'Couldn’t reach the scoreboard. Your score is safe on this device and will be posted next time you’re here.';

async function call(path, body) {
  const res = await fetch(HOME + path, { ...(body ? { method: 'POST', body: JSON.stringify(body) } : {}), signal: AbortSignal.timeout(9000) });
  if (res.status >= 500 || res.status === 429) throw new Error('later');
  return { ok: res.ok, ...(await res.json()) };
}
function me() { let k = load('arcade-id'); if (!k) { k = crypto.randomUUID(); save('arcade-id', k); } return k; }
async function tag() { const k = load('arcade-id'); if (!k) return ''; const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(k)); return [...new Uint8Array(h)].slice(0, 6).map((b) => b.toString(16).padStart(2, '0')).join(''); }

let sending = null;
/** Sends any scores that were waiting, oldest first */
function flush() {
  const others = (run) => load('arcade-waiting', []).filter((r) => r.id !== run.id);
  return sending ??= (async () => {
    for (let run; (run = load('arcade-waiting', [])[0]);) {
      try { await call(`/scores/${run.game}`, run); save('arcade-waiting', others(run)); }
      catch (e) { const tries = (run.tries ?? 0) + 1; save('arcade-waiting', tries < 10 ? [...others(run), { ...run, tries }] : others(run)); throw e; } // give up after ten visits
    }
  })().finally(() => { sending = null; });
}

/** `boards` is for a game with several: a list of [id, name], where the lowest number of sixtieths of a second wins. `own` means the game has its own button. */
export function arcade(game, { boards = null, own = false } = {}) {
  const daily = game === 'before-or-after', live = HOME.startsWith('http');
  let seed = 0, run = null, tab = 0;
  const quiet = { begin: () => (seed = crypto.getRandomValues(new Uint32Array(1))[0]), hide() {}, show() {}, end() {}, open() {}, live: false }, clock = (n) => (n < 3600 ? `${(n / 60).toFixed(2)}s` : `${Math.floor(n / 3600)}:${((n % 3600) / 60).toFixed(2).padStart(5, '0')}`), say = (n) => (boards ? clock(n) : n.toLocaleString('en-GB'));
  let which = boards ? boards[0][0] : game;
  if (!live) return quiet; // running from its own repo, with no scoreboard
  const host = document.createElement('div'); document.body.append(host); const root = host.attachShadow({ mode: 'open' });
  root.innerHTML = `<style>
    * { box-sizing: border-box; }
    :host { position: fixed; right: max(14px, env(safe-area-inset-right)); bottom: max(14px, env(safe-area-inset-bottom)); z-index: 50; font: 16px/1.45 system-ui, sans-serif; }
    button, input { font: 600 16px system-ui, sans-serif; border: 0; border-radius: 8px; padding: 11px 16px; } button { cursor: pointer; background: #ffffffe8; color: #15182b; } button:focus-visible, input:focus-visible { outline: 3px solid #6aa5ff; outline-offset: 2px; }
    #open { box-shadow: 0 2px 10px #0005; } #open.new { background: #ffd34d; } [hidden] { display: none !important; }
    dialog { width: min(370px, calc(100vw - 32px)); max-height: calc(100dvh - 48px); overflow: auto; border: 0; border-radius: 12px; padding: 22px; background: #fff; color: #15182b; box-shadow: 0 20px 60px #0007; } dialog::backdrop { background: #070a18b0; }
    header { display: flex; justify-content: space-between; align-items: center; } h2 { margin: 0; font-size: 25px; letter-spacing: -.02em; } #close { background: none; padding: 6px 10px; font-size: 22px; line-height: 1; }
    form { background: #fff3c9; border-radius: 8px; padding: 15px; margin: 15px 0 2px; } form p { margin: 0 0 10px; font-weight: 600; } form div { display: flex; gap: 8px; } select { width: 100%; margin-top: 14px; font: 600 16px system-ui, sans-serif; padding: 10px; border: 1.5px solid #15182b; border-radius: 8px; background: #fff; color: #15182b; } input { width: 92px; text-transform: uppercase; letter-spacing: .14em; background: #fff; box-shadow: inset 0 0 0 1.5px #15182b; } #send { background: #15182b; color: #fff; } small { display: block; margin-top: 9px; font-size: 14px; color: #56502f; }
    nav { display: flex; gap: 6px; margin: 16px 0 6px; } nav button { background: #edf0f7; padding: 8px 13px; font-size: 15px; } nav [aria-pressed=true] { background: #15182b; color: #fff; }
    ol { list-style: none; margin: 0; padding: 0; } li { display: grid; grid-template-columns: 34px 1fr auto; padding: 9px 8px; border-bottom: 1px solid #e8ebf3; font-variant-numeric: tabular-nums; } li span { color: #6a7086; } li b { letter-spacing: .08em; } .me { background: #e4f0ff; border-radius: 6px; } #msg { margin: 10px 0 0; color: #474d63; }
  </style><button id="open">Scores</button><dialog aria-labelledby="t"><header><h2 id="t">${boards ? 'Best times' : 'High scores'}</h2><button id="close" aria-label="Close">×</button></header>${boards ? '<select aria-label="Which board"></select>' : ''}
  <form hidden><p id="mine"></p><div><input aria-label="Your three initials" required pattern="[A-Za-z]{3}" maxlength="3" autocomplete="off" placeholder="ABC"><button id="send">Post it</button></div><small>${boards ? 'Your initials and time will be public.' : 'Your initials and score will be public.'}</small></form>
  <nav><button id="a">${daily ? 'Today' : 'All time'}</button><button id="b">${daily ? 'Longest streaks' : 'This week'}</button></nav><ol></ol><p id="msg" role="status"></p></dialog>`;
  const q = (s) => root.querySelector(s), btn = q('#open'), dialog = q('dialog'), form = q('form'), msg = q('#msg'); q('input').value = load('arcade-initials', ''); if (own) btn.style.display = 'none'; if (boards) { q('select').append(...boards.map(([v, n]) => new Option(n, v))); q('select').onchange = (e) => { which = e.target.value; show(); }; }
  const offer = () => { form.hidden = !run; btn.classList.toggle('new', Boolean(run)); btn.textContent = run ? `Post your score: ${run.points}` : 'Scores'; if (run) q('#mine').textContent = boards ? `Your time on ${boards.find((b) => b[0] === run.game)[1].slice(3)}: ${clock(run.points)}` : `You scored ${run.points}`; };

  let version = 0;
  async function show(done = '') {
    const v = ++version, day = run?.day ?? today(); q('#a').setAttribute('aria-pressed', tab === 0); q('#b').setAttribute('aria-pressed', tab === 1); msg.textContent = done || 'Loading…'; q('ol').replaceChildren();
    try {
      const { top } = await call(`/scores/${which}?${new URLSearchParams(daily ? (tab ? { by: 'streak', day } : { by: 'day', day }) : { by: tab ? 'week' : 'all' })}`), mine = await tag(); if (v !== version) return;
      q('ol').replaceChildren(...top.map((x, i) => { const li = document.createElement('li'), n = document.createElement('span'), who = document.createElement('b'), p = document.createElement('span'); n.textContent = top.findIndex((y) => y.points === x.points) + 1; who.textContent = x.initials; p.textContent = tab && daily ? `${x.points} ${x.points === 1 ? 'day' : 'days'}` : say(x.points); if (mine && x.tag === mine) { li.className = 'me'; who.textContent += ' (you)'; } li.append(n, who, p); return li; }));
      msg.textContent = done || (top.length ? '' : which !== boards?.at(-1)[0] ? `No ${boards ? 'times' : 'scores'} yet. Yours could be the first.` : 'Nobody has posted a time for all eight levels yet.');
    } catch { if (v === version) msg.textContent = done || 'The scoreboard can’t be reached right now. The game still works.'; }
  }
  function today() { const d = new Date(); return Math.round((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - Date.UTC(2026, 0, 1)) / 864e5) + 1; }

  btn.onclick = () => { if (run && boards) q('select').value = which = run.game; dialog.showModal(); show(); }; q('#close').onclick = () => dialog.close(); dialog.onclick = (e) => { if (e.target === dialog) dialog.close(); };
  q('#a').onclick = () => { tab = 0; show(); }; q('#b').onclick = () => { tab = 1; show(); };
  for (const t of ['keydown', 'keyup', 'pointerdown', 'pointerup']) host.addEventListener(t, (e) => e.stopPropagation()); // typing initials mustn't play the game
  form.onsubmit = async (e) => {
    e.preventDefault(); const initials = q('input').value.toUpperCase(), post = { ...run, initials, key: me() }; save('arcade-initials', initials); q('#send').disabled = true;
    save('arcade-waiting', [...load('arcade-waiting', []), post].slice(-20)); let done;
    if (daily) save('arcade-day', run.day);
    try { const r = await call(`/scores/${post.game}`, post); save('arcade-waiting', load('arcade-waiting', []).filter((x) => x.id !== post.id)); done = r.ok ? 'Posted.' : r.error; } catch { done = NEXT; }
    if (boards) q('select').value = which = post.game; run = null; offer(); q('#send').disabled = false; show(done);
  };
  if (load('arcade-waiting', []).length) flush().catch(() => {});

  return {
    begin() { run = null; offer(); btn.hidden = true; return quiet.begin(); },
    hide() { btn.hidden = true; if (dialog.open) dialog.close(); },
    show() { btn.hidden = false; run = null; offer(); },
    live: true,
    open(board) { if (boards) q('select').value = which = board ?? run?.game ?? which; dialog.showModal(); show(); },
    end(points, moves, day, board = game) {
      btn.hidden = false; run = points > 0 && !(daily && load('arcade-day') === day) ? { id: crypto.randomUUID(), game: board, seed, moves: structuredClone(moves), points, ...(daily ? { day } : {}) } : null; offer();
    },
  };
}
