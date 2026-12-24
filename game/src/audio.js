// Synthesized sound: no audio files, just small WebAudio voices for
// footsteps of the story — talk blips, coin chimes, a sword swish,
// the lighthouse bell. Starts on first input, as browsers require.

let ctx = null;
export function wakeAudio() {
  if (!ctx) {
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; }
  }
  if (ctx && ctx.state === 'suspended') ctx.resume();
}

function tone(freq, dur, type = 'sine', gain = 0.08, slide = 0) {
  if (!ctx) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator(), g = ctx.createGain();
  osc.type = type; osc.frequency.setValueAtTime(freq, t);
  if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), t + dur);
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g).connect(ctx.destination);
  osc.start(t); osc.stop(t + dur);
}

export const sfx = {
  talk: () => tone(520, 0.09, 'triangle', 0.05, 120),
  coin: () => { tone(1180, 0.08, 'square', 0.03); setTimeout(() => tone(1560, 0.12, 'square', 0.03), 55); },
  quest: () => [523, 659, 784].forEach((f, i) => setTimeout(() => tone(f, 0.22, 'triangle', 0.06), i * 110)),
  swing: () => tone(900, 0.12, 'sawtooth', 0.025, -620),
  hurt: () => tone(170, 0.18, 'sawtooth', 0.06, -70),
  splash: () => tone(320, 0.2, 'sine', 0.04, -180),
  bell: () => { tone(660, 1.4, 'sine', 0.09); tone(990, 1.1, 'sine', 0.04); },
  mount: () => tone(392, 0.14, 'triangle', 0.05, 90),
};
