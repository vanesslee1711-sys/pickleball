// Tiny generated sounds, no files. Must be unlocked by a user gesture.
let ac = null, muted = false;
export function unlock() {
  if (ac) { if (ac.state === 'suspended') ac.resume().catch(() => {}); return; }
  try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch { ac = null; }
}
export const setMuted = (m) => { muted = m; };
function tone(freq, dur, type = 'sine', vol = 0.2, slide = 0) {
  const t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g).connect(ac.destination); o.start(t); o.stop(t + dur + 0.02);
}
export function play(name) {
  if (muted || !ac || ac.state !== 'running') return;
  if (name === 'hit') tone(520, 0.09, 'triangle', 0.25, -200);
  else if (name === 'bounce') tone(180, 0.07, 'sine', 0.18, -60);
  else if (name === 'point') { tone(660, 0.12, 'sine', 0.15); setTimeout(() => ac && tone(880, 0.16, 'sine', 0.15), 110); }
  else if (name === 'win') [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => ac && tone(f, 0.18, 'triangle', 0.18), i * 120));
}
