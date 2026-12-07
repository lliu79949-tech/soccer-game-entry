// audio.js — every sound is synthesised with WebAudio, no audio files: the
// referee's whistle, boot on ball, a post ringing, and a crowd that murmurs
// all match and roars when the ball crosses the line.

let context = null;
let masterGain = null;
let crowdGain = null;
let muted = false;

// Browsers only allow sound after a gesture, so the context is created on
// the first key press or click and the crowd fades in from there.
export function startAudio() {
  if (context) {
    if (context.state === 'suspended') context.resume();
    return;
  }
  const AudioCtor = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtor) return;
  context = new AudioCtor();
  masterGain = context.createGain();
  masterGain.gain.value = muted ? 0 : 0.9;
  masterGain.connect(context.destination);
  startCrowdLoop();
}

export function setMuted(value) {
  muted = value;
  if (masterGain) masterGain.gain.value = muted ? 0 : 0.9;
}

function noiseBuffer(seconds) {
  const buffer = context.createBuffer(1, context.sampleRate * seconds, context.sampleRate);
  const data = buffer.getChannelData(0);
  let last = 0;
  for (let i = 0; i < data.length; i += 1) {
    // Brownish noise: a crowd is a low wash, not white hiss.
    const white = Math.random() * 2 - 1;
    last = (last + 0.035 * white) / 1.035;
    data[i] = last * 3.2;
  }
  return buffer;
}

function startCrowdLoop() {
  const source = context.createBufferSource();
  source.buffer = noiseBuffer(4);
  source.loop = true;
  const filter = context.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = 620;
  filter.Q.value = 0.45;
  crowdGain = context.createGain();
  crowdGain.gain.value = 0.05;
  source.connect(filter).connect(crowdGain).connect(masterGain);
  source.start();
}

// Excitement 0..1 swells the crowd: an attack building, a shot, a goal.
export function setCrowdExcitement(level) {
  if (!context || !crowdGain) return;
  const target = 0.045 + Math.min(1, level) * 0.16;
  crowdGain.gain.setTargetAtTime(target, context.currentTime, 0.35);
}

export function playWhistle(blasts) {
  if (!context) return;
  const count = blasts || 1;
  for (let i = 0; i < count; i += 1) {
    const start = context.currentTime + i * 0.28;
    const osc = context.createOscillator();
    osc.type = 'square';
    osc.frequency.value = 2350;
    const vibrato = context.createOscillator();
    vibrato.frequency.value = 38;
    const vibratoGain = context.createGain();
    vibratoGain.gain.value = 260;
    vibrato.connect(vibratoGain).connect(osc.frequency);
    const gain = context.createGain();
    const length = count > 1 && i === count - 1 ? 0.55 : 0.18;
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(0.055, start + 0.02);
    gain.gain.setValueAtTime(0.055, start + length - 0.04);
    gain.gain.linearRampToValueAtTime(0, start + length);
    const filter = context.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 2400;
    filter.Q.value = 2.2;
    osc.connect(filter).connect(gain).connect(masterGain);
    osc.start(start);
    vibrato.start(start);
    osc.stop(start + length + 0.05);
    vibrato.stop(start + length + 0.05);
  }
}

export function playKick(strength) {
  if (!context) return;
  const now = context.currentTime;
  const osc = context.createOscillator();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(150 + strength * 60, now);
  osc.frequency.exponentialRampToValueAtTime(52, now + 0.11);
  const gain = context.createGain();
  gain.gain.setValueAtTime(0.22 * strength, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
  osc.connect(gain).connect(masterGain);
  osc.start(now);
  osc.stop(now + 0.15);
}

export function playTackle() {
  if (!context) return;
  const now = context.currentTime;
  const source = context.createBufferSource();
  source.buffer = noiseBuffer(0.16);
  const filter = context.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 480;
  const gain = context.createGain();
  gain.gain.setValueAtTime(0.16, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
  source.connect(filter).connect(gain).connect(masterGain);
  source.start(now);
}

export function playPostClang() {
  if (!context) return;
  const now = context.currentTime;
  for (const freq of [1180, 1760, 2630]) {
    const osc = context.createOscillator();
    osc.type = 'triangle';
    osc.frequency.value = freq;
    const gain = context.createGain();
    gain.gain.setValueAtTime(0.07, now);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.7);
    osc.connect(gain).connect(masterGain);
    osc.start(now);
    osc.stop(now + 0.75);
  }
}

export function playSave() {
  playTackle();
  playKick(0.4);
}

// The roar: crowd gain surges and a wash of noise rides over the top.
export function playGoalRoar() {
  if (!context) return;
  setCrowdExcitement(1);
  const now = context.currentTime;
  const source = context.createBufferSource();
  source.buffer = noiseBuffer(2.4);
  const filter = context.createBiquadFilter();
  filter.type = 'bandpass';
  filter.Q.value = 0.6;
  filter.frequency.setValueAtTime(700, now);
  filter.frequency.linearRampToValueAtTime(1150, now + 0.5);
  filter.frequency.linearRampToValueAtTime(760, now + 2.2);
  const gain = context.createGain();
  gain.gain.setValueAtTime(0, now);
  gain.gain.linearRampToValueAtTime(0.34, now + 0.22);
  gain.gain.exponentialRampToValueAtTime(0.01, now + 2.4);
  source.connect(filter).connect(gain).connect(masterGain);
  source.start(now);
}

export function playUiClick() {
  if (!context) return;
  const now = context.currentTime;
  const osc = context.createOscillator();
  osc.type = 'sine';
  osc.frequency.value = 660;
  const gain = context.createGain();
  gain.gain.setValueAtTime(0.06, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
  osc.connect(gain).connect(masterGain);
  osc.start(now);
  osc.stop(now + 0.1);
}
