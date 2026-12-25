// The pause button. Every casual game shares this file. P or Esc works too, and leaving the tab pauses by itself.
import { rest } from './music.js';

/**
 * `can` says whether there's anything to pause right now, and `change` is told when a pause starts or ends.
 * `cover` hides the board completely, for games where a long look would be cheating. `auto` pauses when you leave. `go` is the button that starts a game.
 */
export function pausing({ can, change = () => {}, cover = false, auto = true, go = 'go' }) {
  let on = false, was = null; const sound = document.getElementById('sound'), start = document.getElementById(go);
  const button = document.createElement('button'); button.id = 'pause'; button.type = 'button'; button.textContent = 'Pause'; sound.before(button);
  const host = document.createElement('div'); document.body.append(host); const root = host.attachShadow({ mode: 'open' });
  root.innerHTML = `<style>
    :host { position: fixed; inset: 0; z-index: 60; display: grid; place-content: center; justify-items: center; gap: 20px; font: inherit; color: #fff; text-align: center; background: ${cover ? '#0d1026' : '#0d1026b8'}; } :host([hidden]) { display: none; }
    p { margin: 0; } p:first-of-type { font-size: clamp(44px, 9vw, 72px); line-height: 1; font-weight: 700; letter-spacing: -.02em; } p:last-of-type { font-size: 16px; color: #ccd2ee; } @media (pointer: coarse) { p:last-of-type { display: none; } }
    button { font: inherit; font-weight: 700; font-size: 20px; padding: 14px 32px; border: 0; border-radius: 10px; background: #ffd66b; color: #2b1c00; cursor: pointer; touch-action: manipulation; } button:hover { background: #ffe59c; } button:focus-visible { outline: 3px solid #fff; outline-offset: 3px; }
  </style><p>Paused</p><button type="button">Carry on</button><p>or press P</p>`;
  host.hidden = true; host.setAttribute('role', 'dialog'); host.setAttribute('aria-label', 'Paused'); const back = root.querySelector('button');
  function set(to) {
    if (to === on || (to && !can())) return; on = to; host.hidden = !on; rest(on); change(on);
    if (on) { was = document.activeElement; back.focus({ preventScroll: true }); } else { button.blur(); if (was && was !== button && was !== document.body) was.focus({ preventScroll: true }); }
  }
  button.addEventListener('click', () => set(true)); back.addEventListener('click', () => set(false)); host.addEventListener('contextmenu', (e) => e.preventDefault());
  for (const t of ['pointerdown', 'pointerup', 'click']) host.addEventListener(t, (e) => e.stopPropagation());
  if (auto) { addEventListener('blur', () => set(true)); document.addEventListener('visibilitychange', () => { if (document.hidden) set(true); }); }
  addEventListener('keydown', (e) => {
    const eat = () => { e.preventDefault(); e.stopImmediatePropagation(); }, press = e.code === 'Space' || e.key === 'Enter';
    if (on) { if (e.key === 'Tab') return e.preventDefault(); if (!e.repeat && (press || e.code === 'KeyP' || e.code === 'Escape')) set(false); return eat(); }
    if ((e.code === 'KeyP' || e.code === 'Escape') && !e.repeat && can()) { set(true); return eat(); }
    // Space or Enter starts a game whatever was clicked last, so a stray click can't leave the keyboard dead
    if (press && !e.repeat && !can() && start?.offsetParent && (document.activeElement === document.body || document.activeElement?.tagName === 'CANVAS') && !document.querySelector('dialog[open]')) { eat(); start.click(); }
  }, true);
  const show = () => { button.style.visibility = can() ? '' : 'hidden'; }; show(); setInterval(show, 200);
  return { get on() { return on; } };
}
