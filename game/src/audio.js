// Emberfall Tactics — synthesized WebAudio sound effects. No audio files:
// every clink, thud, and sting is a few oscillators and a noise burst.

let audioContext = null;
let muted = false;

function ensureContext() {
  if (!audioContext) {
    const Ctor = window.AudioContext ?? window.webkitAudioContext;
    if (Ctor) audioContext = new Ctor();
  }
  if (audioContext?.state === 'suspended') audioContext.resume();
  return audioContext;
}

export function toggleMute() {
  muted = !muted;
  return muted;
}
export const isMuted = () => muted;

// One enveloped tone; the building block for every effect below.
function tone(freqFrom, freqTo, seconds, type = 'sine', volume = 0.16, delay = 0) {
  const ctx = ensureContext();
  if (!ctx || muted) return;
  const start = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freqFrom, start);
  osc.frequency.exponentialRampToValueAtTime(Math.max(30, freqTo), start + seconds);
  gain.gain.setValueAtTime(volume, start);
  gain.gain.exponentialRampToValueAtTime(0.001, start + seconds);
  osc.connect(gain).connect(ctx.destination);
  osc.start(start);
  osc.stop(start + seconds + 0.02);
}

function noiseBurst(seconds, volume = 0.12, delay = 0) {
  const ctx = ensureContext();
  if (!ctx || muted) return;
  const start = ctx.currentTime + delay;
  const buffer = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  const gain = ctx.createGain();
  gain.gain.value = volume;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 900;
  source.connect(filter).connect(gain).connect(ctx.destination);
  source.start(start);
}

export const sfx = {
  select() { tone(660, 880, 0.07, 'triangle', 0.08); },
  step() { noiseBurst(0.05, 0.05); },
  swing() { noiseBurst(0.12, 0.1); tone(320, 140, 0.12, 'sawtooth', 0.05); },
  hit() { tone(160, 60, 0.18, 'square', 0.14); noiseBurst(0.15, 0.14); },
  miss() { tone(900, 500, 0.14, 'sine', 0.07); },
  heal() { tone(523, 784, 0.22, 'sine', 0.1); tone(784, 1046, 0.25, 'sine', 0.08, 0.1); },
  fireball() { noiseBurst(0.4, 0.2); tone(220, 50, 0.4, 'sawtooth', 0.12); },
  death() { tone(300, 45, 0.45, 'triangle', 0.16); },
  banner() { tone(392, 392, 0.12, 'triangle', 0.1); tone(523, 523, 0.16, 'triangle', 0.1, 0.1); },
  victory() { [523, 659, 784, 1046].forEach((f, i) => tone(f, f, 0.3, 'triangle', 0.12, i * 0.14)); },
  defeat() { [392, 330, 262, 196].forEach((f, i) => tone(f, f * 0.97, 0.35, 'triangle', 0.12, i * 0.18)); },
};
