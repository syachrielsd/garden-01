// Moonpetal Garden — sound. One job: every sound is synthesised live
// with WebAudio (no audio files, no network). Silent until a gesture unlocks it.

let ctx = null;
let muted = false;
let master = null;

export function isMuted() { return muted; }

export function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 0.5;
  return muted;
}

// Call from the first pointer/key gesture: browsers keep AudioContext
// suspended until the player interacts.
export function unlockAudio() {
  try {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : 0.5;
      master.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') void ctx.resume();
  } catch (_e) { /* audio is decoration; never break the game */ }
}

function tone(freq, dur, type, vol, when = 0, slideTo = null) {
  if (!ctx || muted) return;
  try {
    const t0 = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g);
    g.connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  } catch (_e) { /* ignore */ }
}

function noiseBurst(dur, vol, lowpass = 1200) {
  if (!ctx || muted) return;
  try {
    const t0 = ctx.currentTime;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpass;
    const g = ctx.createGain();
    g.gain.value = vol;
    src.connect(filter);
    filter.connect(g);
    g.connect(master);
    src.start(t0);
  } catch (_e) { /* ignore */ }
}

// One short pluck when a seed goes into the soil.
export function sfxPlant() { tone(520, 0.12, 'triangle', 0.25, 0, 780); }
// A soft splash when water lands on a bed.
export function sfxWater() { noiseBurst(0.28, 0.22, 900); tone(300, 0.2, 'sine', 0.1, 0, 180); }
// A bright chime when a crop is harvested.
export function sfxHarvest() { tone(880, 0.14, 'sine', 0.28); tone(1318, 0.2, 'sine', 0.22, 0.07); }
// Coins: a little arpeggio when a sale lands.
export function sfxCoins() { [660, 880, 1108].forEach((f, i) => tone(f, 0.12, 'square', 0.12, i * 0.06)); }
// A gentle two-note jingle when the day ends.
export function sfxDayEnd() { [392, 523, 659].forEach((f, i) => tone(f, 0.22, 'triangle', 0.2, i * 0.12)); }
// A soft error buzz for an action that cannot happen.
export function sfxDenied() { tone(160, 0.18, 'sawtooth', 0.12, 0, 110); }
// A click for buttons and tool changes.
export function sfxClick() { tone(700, 0.06, 'square', 0.1); }
// A rustle when weeds are cleared.
export function sfxWeed() { noiseBurst(0.18, 0.18, 2400); }
