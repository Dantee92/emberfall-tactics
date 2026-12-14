// Emberfall Tactics — synthesized WebAudio sound effects. No audio files:
// every clink, thud, and sting is a few oscillators and a noise burst, with
// a little random pitch on repeats so hits never sound stamped out. The
// chiptune battle loop lives in music.js and shares this context.
let audioContext = null; let muted = false;
export function ensureAudioContext() {
  if (!audioContext) {
    const Ctor = window.AudioContext ?? window.webkitAudioContext; if (Ctor) audioContext = new Ctor();
  }
  if (audioContext?.state === 'suspended') audioContext.resume(); return audioContext;
}
export function toggleMute() {
  muted = !muted; return muted;
}
export const isMuted = () => muted;
const vary = (freq) => freq * (0.94 + Math.random() * 0.12);
function tone(freqFrom, freqTo, seconds, type = 'sine', volume = 0.16, delay = 0) {
  const ctx = ensureAudioContext(); if (!ctx || muted) return; const start = ctx.currentTime + delay;
  const osc = ctx.createOscillator(); const gain = ctx.createGain(); osc.type = type; osc.frequency.setValueAtTime(freqFrom, start);
  osc.frequency.exponentialRampToValueAtTime(Math.max(30, freqTo), start + seconds);
  gain.gain.setValueAtTime(volume, start); gain.gain.exponentialRampToValueAtTime(0.001, start + seconds);
  osc.connect(gain).connect(ctx.destination); osc.start(start); osc.stop(start + seconds + 0.02);
}
function noiseBurst(seconds, volume = 0.12, delay = 0, cutoff = 900) {
  const ctx = ensureAudioContext(); if (!ctx || muted) return; const start = ctx.currentTime + delay;
  const buffer = ctx.createBuffer(1, Math.max(1, ctx.sampleRate * seconds), ctx.sampleRate); const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
  const source = ctx.createBufferSource(); source.buffer = buffer; const gain = ctx.createGain();
  gain.gain.value = volume; const filter = ctx.createBiquadFilter(); filter.type = 'lowpass';
  filter.frequency.value = cutoff; source.connect(filter).connect(gain).connect(ctx.destination); source.start(start);
}
export const sfx = {
  select() { tone(vary(660), 880, 0.07, 'triangle', 0.08); }, step() { noiseBurst(0.05, 0.045, 0, 600); },
  swing() { noiseBurst(0.12, 0.1, 0, 2400); tone(vary(320), 140, 0.12, 'sawtooth', 0.045); },
  bow() { tone(vary(520), 180, 0.1, 'triangle', 0.07); noiseBurst(0.08, 0.05, 0, 3000); },
  hit() { tone(vary(160), 60, 0.18, 'square', 0.14); noiseBurst(0.15, 0.14); },
  crit() {
    tone(880, 1560, 0.14, 'square', 0.1); tone(vary(190), 50, 0.3, 'square', 0.18, 0.03); noiseBurst(0.28, 0.18, 0.02, 1600);
  },
  miss() { tone(vary(900), 500, 0.14, 'sine', 0.07); },
  heal() { tone(523, 784, 0.22, 'sine', 0.1); tone(784, 1046, 0.25, 'sine', 0.08, 0.1); tone(1046, 1318, 0.2, 'sine', 0.05, 0.2); },
  fireball() { noiseBurst(0.45, 0.2, 0, 700); tone(220, 45, 0.45, 'sawtooth', 0.12); },
  bomb() { noiseBurst(0.35, 0.18, 0, 500); tone(140, 40, 0.35, 'triangle', 0.16); },
  stun() { tone(1200, 900, 0.09, 'square', 0.07); tone(900, 1200, 0.09, 'square', 0.07, 0.1); tone(1200, 700, 0.14, 'square', 0.06, 0.2); },
  poison() { tone(vary(340), 190, 0.2, 'sawtooth', 0.05); noiseBurst(0.18, 0.04, 0, 1200); },
  burn() { noiseBurst(0.3, 0.09, 0, 1800); tone(vary(420), 240, 0.25, 'sawtooth', 0.04); },
  death() { tone(vary(300), 45, 0.45, 'triangle', 0.16); noiseBurst(0.3, 0.08, 0, 500); },
  levelUp() { [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, f, 0.26, 'square', 0.07, i * 0.09)); },
  seize() { [392, 523, 659, 784].forEach((f, i) => tone(f, f * 1.01, 0.3, 'triangle', 0.11, i * 0.12)); },
  banner() { tone(392, 392, 0.12, 'triangle', 0.1); tone(523, 523, 0.16, 'triangle', 0.1, 0.1); },
  enemyBanner() { tone(233, 220, 0.16, 'sawtooth', 0.07); tone(220, 208, 0.2, 'sawtooth', 0.07, 0.13); },
  victory() { [523, 659, 784, 1046, 784, 1046].forEach((f, i) => tone(f, f, 0.32, 'triangle', 0.12, i * 0.15)); },
  defeat() { [392, 330, 262, 196].forEach((f, i) => tone(f, f * 0.97, 0.38, 'triangle', 0.12, i * 0.19)); },
};

