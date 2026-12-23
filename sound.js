// The effects are made here on the spot. The tune is tune.mp3.
import { playTune, quiet } from './music.js';
let ctx = null, out = null, tune = null, muted = quiet('block-builder');
export function wake() { if (!ctx) { ctx = new (window.AudioContext || window.webkitAudioContext)(); out = ctx.createGain(); out.gain.value = muted ? 0 : 1; out.connect(ctx.destination); tune = playTune(ctx, out, { length: 62.9508, volume: 0.32 }); } ctx.resume(); }
export function mute(on) { muted = on; quiet('block-builder', on); if (out) out.gain.setTargetAtTime(on ? 0 : 1, ctx.currentTime, 0.03); }
export const isMuted = () => muted;
function tone(from, to, length, volume, type = 'sine', wait = 0) {
  if (!ctx) return;
  const o = ctx.createOscillator(), v = ctx.createGain(), t = ctx.currentTime + wait;
  o.type = type; o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + length);
  v.gain.setValueAtTime(0.0001, t); v.gain.exponentialRampToValueAtTime(volume, t + 0.008); v.gain.exponentialRampToValueAtTime(0.0001, t + length);
  o.connect(v).connect(out); o.start(t); o.stop(t + length + 0.02);
}
const SCALE = [392, 440, 523, 587, 659, 784, 880, 1047, 1175, 1319, 1568, 1760];
export const pick = () => tone(520, 700, 0.07, 0.05, 'triangle');
export const turn = () => tone(700, 520, 0.06, 0.05, 'triangle');
export const no = () => tone(170, 120, 0.14, 0.09, 'square');
/** Each piece in a block plays the next note up */
export const drop = (n) => { tone(150, 70, 0.12, 0.2); const f = SCALE[Math.min(n, SCALE.length - 1)]; tone(f, f, 0.28, 0.08, 'triangle', 0.03); };
export const seal = (full) => { tone(110, 45, 0.3, 0.35); tone(220, 90, 0.12, 0.12, 'square'); if (full) for (const [i, f] of [523, 659, 784, 1047, 1319].entries()) tone(f, f, 0.4, 0.09, 'triangle', 0.08 + i * 0.07); };
export const tick = (last) => tone(last ? 1300 : 950, last ? 1300 : 950, 0.045, 0.06, 'square');
export const end = () => { for (const [i, f] of [784, 659, 784, 1047].entries()) tone(f, f, 0.35, 0.08, 'triangle', i * 0.13); };
