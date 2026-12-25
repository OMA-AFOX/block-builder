// The background tune: tune.mp3, which repeats without a gap. It's made by soundtrack/games.py in https://github.com/OMA-AFOX/tailwind
let held = null, resting = false;
/** Stops and starts every sound, for the pause button */
export const rest = (on) => { resting = on; if (on) held?.suspend(); else held?.resume(); };
export function playTune(ctx, out, { length, volume }) {
  held = ctx; const gain = ctx.createGain(), dull = ctx.createBiquadFilter(); dull.type = 'lowpass'; dull.frequency.value = 18000; gain.gain.value = 0.0001; gain.connect(dull).connect(out);
  fetch(new URL('./tune.mp3', import.meta.url)).then((r) => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }).then((b) => ctx.decodeAudioData(b)).then((b) => {
    const s = ctx.createBufferSource(); s.buffer = b; s.loop = true; s.loopStart = 0.5; s.loopEnd = 0.5 + length; s.connect(gain); s.start(0, 0.5); gain.gain.setTargetAtTime(volume * level, ctx.currentTime, 0.4);
  }).catch(() => { /* the game plays on without it */ });
  let level = 1, tone = 18000; document.addEventListener('visibilitychange', () => (document.hidden || resting ? ctx.suspend() : ctx.resume()));
  /** How loud (1 is normal) and how muffled (18000 is clear) the tune should be, for moments when the game needs quiet */
  return (loud = 1, clear = 18000, time = 0.15) => { if (loud === level && clear === tone) return; level = loud; tone = clear; gain.gain.setTargetAtTime(volume * loud, ctx.currentTime, time); dull.frequency.setTargetAtTime(clear, ctx.currentTime, time); };
}
/** Whether this game was left with its sound off */
export const quiet = (game, set) => { try { if (set !== undefined) localStorage.setItem(`${game}-muted`, set ? 1 : 0); return localStorage.getItem(`${game}-muted`) === '1'; } catch { return !!set; } };
