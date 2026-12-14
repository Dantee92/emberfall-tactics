// Emberfall Tactics — the chiptune battle loop. A tiny lookahead sequencer
// plays a heroic A-minor progression (Am F C G) with square-wave arpeggios,
// a triangle bass, a sparse lead line, and noise hats. Zero audio assets;
// the M mute key silences music and effects together.
import { ensureAudioContext, isMuted } from './audio.js';
const STEP_SECONDS = 60 / 132 / 2; // eighth notes at 132 bpm
const BARS = [
  { bass: 110.0, arp: [220.0, 261.6, 329.6, 440.0], lead: [440.0, 0, 523.3, 0, 659.3, 0, 523.3, 440.0] },
  { bass: 87.3, arp: [174.6, 220.0, 261.6, 349.2], lead: [349.2, 0, 440.0, 0, 523.3, 440.0, 0, 0] },
  { bass: 130.8, arp: [261.6, 329.6, 392.0, 523.3], lead: [523.3, 0, 659.3, 0, 784.0, 0, 659.3, 523.3] },
  { bass: 98.0, arp: [196.0, 246.9, 293.7, 392.0], lead: [392.0, 0, 493.9, 0, 587.3, 493.9, 392.0, 0] },
]; let timer = null; let step = 0; let nextStepTime = 0;
function note(ctx, freq, at, seconds, type, volume) {
  const osc = ctx.createOscillator(); const gain = ctx.createGain(); osc.type = type; osc.frequency.value = freq;
  gain.gain.setValueAtTime(volume, at); gain.gain.exponentialRampToValueAtTime(0.001, at + seconds);
  osc.connect(gain).connect(ctx.destination); osc.start(at); osc.stop(at + seconds + 0.02);
}
function hat(ctx, at, volume) {
  const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.04), ctx.sampleRate); const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
  const source = ctx.createBufferSource(); source.buffer = buffer; const gain = ctx.createGain();
  gain.gain.value = volume; const filter = ctx.createBiquadFilter(); filter.type = 'highpass';
  filter.frequency.value = 6000; source.connect(filter).connect(gain).connect(ctx.destination); source.start(at);
}
function scheduleStep(ctx, at, stepIndex) {
  const bar = BARS[Math.floor(stepIndex / 8) % BARS.length]; const beat = stepIndex % 8;
  if (beat % 2 === 0) note(ctx, bar.bass, at, STEP_SECONDS * 1.8, 'triangle', 0.11);
  if (beat === 6) note(ctx, bar.bass * 1.5, at, STEP_SECONDS * 1.6, 'triangle', 0.08);
  note(ctx, bar.arp[beat % 4] * (beat >= 4 ? 2 : 1), at, STEP_SECONDS * 0.95, 'square', 0.028);
  const lead = bar.lead[beat]; if (lead) note(ctx, lead, at, STEP_SECONDS * 1.9, 'square', 0.045); hat(ctx, at, beat % 2 === 0 ? 0.018 : 0.032);
}
export function startMusic() {
  const ctx = ensureAudioContext(); if (!ctx || timer !== null) return; step = 0; nextStepTime = ctx.currentTime + 0.08;
  timer = setInterval(() => {
    if (isMuted()) { nextStepTime = ctx.currentTime + 0.08; return; }
    while (nextStepTime < ctx.currentTime + 0.28) {
      scheduleStep(ctx, nextStepTime, step); step += 1; nextStepTime += STEP_SECONDS;
    }
  }, 90);
}
export function stopMusic() {
  if (timer !== null) clearInterval(timer); timer = null;
}

