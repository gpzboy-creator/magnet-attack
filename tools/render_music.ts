/**
 * Offline preview of a stage tune: renders `songEvents()` from `src/game/musicScore.ts` to a WAV,
 * with the same voices the in-game Web Audio player uses (band-limited pulse = the same Fourier
 * series a PeriodicWave gets, triangle, noise drums, same envelopes and vibrato).
 *
 *   node --experimental-strip-types tools/render_music.ts dancing /tmp/dancing.wav
 *   ffmpeg -i /tmp/dancing.wav -b:a 160k /tmp/dancing.mp3   # optional, smaller to send
 *
 * Plays intro → loop once → hurry → `ending` (where the score has them), a short, complete preview.
 */
import { writeFileSync } from 'node:fs';
import {
  STAGE_SCORES,
  midiToFrequency,
  orderSeconds,
  songEvents,
  type DrumHit,
  type NoteEvent,
  type SongScore,
  type ToneVoice,
} from '../src/game/musicScore.ts';

const RATE = 44100;
const TABLE = 4096;

/** One cycle of a band-limited wave built from harmonics below `maxHarmonic`. */
const tables = new Map<string, Float32Array>();
function wavetable(voice: ToneVoice, maxHarmonic: number): Float32Array {
  const key = `${voice.wave}/${voice.duty}/${maxHarmonic}`;
  const cached = tables.get(key);
  if (cached) return cached;
  const table = new Float32Array(TABLE);
  const duty = voice.duty ?? 0.5;
  for (let n = 1; n <= maxHarmonic; n++) {
    let amp: number;
    if (voice.wave === 'saw') {
      amp = ((n % 2 === 1 ? 1 : -1) * 2) / (Math.PI * n);
      for (let i = 0; i < TABLE; i++) table[i] += amp * Math.sin((2 * Math.PI * n * i) / TABLE);
    } else if (voice.wave === 'triangle') {
      if (n % 2 === 0) continue;
      amp = (8 / (Math.PI * Math.PI)) * (((n - 1) / 2) % 2 === 0 ? 1 : -1) / (n * n);
      for (let i = 0; i < TABLE; i++) table[i] += amp * Math.sin((2 * Math.PI * n * i) / TABLE);
    } else {
      // Pulse of width `duty`: cosine series around the pulse centre.
      amp = (2 / (n * Math.PI)) * Math.sin(n * Math.PI * duty);
      for (let i = 0; i < TABLE; i++) table[i] += amp * Math.cos((2 * Math.PI * n * (i / TABLE - duty / 2)));
    }
  }
  let peak = 0;
  for (const v of table) peak = Math.max(peak, Math.abs(v));
  for (let i = 0; i < TABLE; i++) table[i] /= peak || 1;
  tables.set(key, table);
  return table;
}

function envelope(v: ToneVoice, t: number, dur: number): number {
  let level: number;
  if (t < v.attack) level = t / v.attack;
  else if (t < v.attack + v.decay) level = 1 - (1 - v.sustain) * ((t - v.attack) / v.decay);
  else level = v.sustain;
  if (t > dur) level *= Math.max(0, 1 - (t - dur) / v.release);
  return level;
}

function renderTone(out: Float32Array, e: NoteEvent, v: ToneVoice) {
  if (v.unisonCents) {
    // Two oscillators, ± detune, half the level each.
    const half = { ...e, velocity: e.velocity / 2 };
    renderOsc(out, half, v, Math.pow(2, v.unisonCents / 1200));
    renderOsc(out, half, v, Math.pow(2, -v.unisonCents / 1200));
  } else {
    renderOsc(out, e, v, 1);
  }
}

function renderOsc(out: Float32Array, e: NoteEvent, v: ToneVoice, detune: number) {
  const freq = midiToFrequency(e.midi ?? 60) * detune;
  const nyquistCap = Math.max(1, Math.floor(RATE / 2 / freq) - 1);
  const table = wavetable(v, Math.min(nyquistCap, v.maxHarmonics ?? nyquistCap));
  const start = Math.round(e.start * RATE);
  const total = Math.round((e.duration + v.release) * RATE);
  let phase = 0;
  for (let i = 0; i < total && start + i < out.length; i++) {
    const t = i / RATE;
    let f = freq;
    if (v.vibrato && t > v.vibrato.delay) {
      f *= Math.pow(2, (v.vibrato.depthCents / 1200) * Math.sin(2 * Math.PI * v.vibrato.rateHz * (t - v.vibrato.delay)));
    }
    phase = (phase + f / RATE) % 1;
    out[start + i] += table[Math.floor(phase * TABLE)] * envelope(v, t, e.duration) * v.gain * e.velocity;
  }
}

/** Deterministic noise so two renders are identical. */
function makeNoise(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x80000000 - 1;
  };
}

function renderDrum(out: Float32Array, hit: DrumHit, time: number, gain: number, noise: () => number) {
  const start = Math.round(time * RATE);
  const seconds = { kick: 0.24, snare: 0.18, openhat: 0.18, hat: 0.04, block: 0.08, shaker: 0.07 }[hit];
  const len = Math.round(seconds * RATE);
  let phase = 0;
  let lp = 0;
  let prev = 0;
  for (let i = 0; i < len && start + i < out.length; i++) {
    const t = i / RATE;
    let s: number;
    if (hit === 'kick') {
      // Sine whose pitch drops 180 → 48 Hz, softly clipped for punch, plus a short click on top
      // (the player: exponentialRamp on an oscillator into a WaveShaper, and a noise burst).
      const f = 48 + 132 * Math.exp(-t * 30);
      phase += f / RATE;
      const body = Math.tanh(2.2 * Math.sin(2 * Math.PI * phase) * Math.exp(-t * 11)) * 0.95;
      const click = noise() * Math.exp(-t * 900) * 0.5;
      s = body + click;
    } else if (hit === 'snare') {
      // Snare body plus a pop clap: three fast noise bursts and a short tail (band-ish noise).
      const n = noise();
      lp += 0.45 * (n - lp);
      const band = n - lp;
      const body = (0.6 * lp + 0.4 * Math.sin(2 * Math.PI * 185 * t)) * Math.exp(-t * 24) * 0.7;
      const burst = t < 0.03 ? Math.exp(-((t % 0.01) * 400)) : Math.exp(-(t - 0.03) * 16);
      const clap = band * burst * 0.75;
      s = body + clap;
    } else if (hit === 'block') {
      // Woodblock: a short hollow knock (two inharmonic sines that die in a few ms, plus a tick).
      const knock = Math.sin(2 * Math.PI * 880 * t) + 0.5 * Math.sin(2 * Math.PI * 1530 * t);
      s = (knock * Math.exp(-t * 70) + noise() * Math.exp(-t * 1200) * 0.3) * 0.45;
    } else if (hit === 'shaker') {
      // Shaker: high-passed noise with a soft swell instead of a hard hit.
      const n = noise();
      const hp = n - prev;
      prev = n;
      s = hp * Math.min(1, t / 0.012) * Math.exp(-t * 55) * 0.3;
    } else {
      // Hats: high-passed noise.
      const n = noise();
      const hp = n - prev;
      prev = n;
      s = hp * Math.exp(-t * (hit === 'hat' ? 90 : 18)) * 0.28;
    }
    out[start + i] += s * gain;
  }
}

function render(score: SongScore): Float32Array {
  const order = [...score.intro, ...score.loop, ...(score.hurry ?? []), ...(score.sections.ending ? ['ending'] : [])];
  const seconds = orderSeconds(score, order) + 0.6;
  const out = new Float32Array(Math.ceil(seconds * RATE));
  const noise = makeNoise(7);
  for (const e of songEvents(score, order)) {
    if (e.voice === 'drums') renderDrum(out, e.hit!, e.start, score.drumGain * e.velocity, noise);
    else renderTone(out, e, score.voices[e.voice]);
  }
  // Normalise the preview to -1 dBFS so it is easy to hear (the game mixes music low under effects).
  let peak = 0;
  for (const v of out) peak = Math.max(peak, Math.abs(v));
  const g = peak > 0 ? 0.89 / peak : 1;
  for (let i = 0; i < out.length; i++) out[i] *= g;
  return out;
}

function wav(samples: Float32Array): Buffer {
  const buf = Buffer.alloc(44 + samples.length * 2);
  buf.write('RIFF', 0);
  buf.writeUInt32LE(36 + samples.length * 2, 4);
  buf.write('WAVEfmt ', 8);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(1, 22);
  buf.writeUInt32LE(RATE, 24);
  buf.writeUInt32LE(RATE * 2, 28);
  buf.writeUInt16LE(2, 32);
  buf.writeUInt16LE(16, 34);
  buf.write('data', 36);
  buf.writeUInt32LE(samples.length * 2, 40);
  samples.forEach((v, i) => buf.writeInt16LE(Math.round(Math.max(-1, Math.min(1, v)) * 32767), 44 + i * 2));
  return buf;
}

const [id = 'dancing', outPath = `/tmp/${id}.wav`] = process.argv.slice(2);
const score = STAGE_SCORES[id];
if (!score) {
  console.error(`No score "${id}". Known: ${Object.keys(STAGE_SCORES).join(', ')}`);
  process.exit(1);
}
const samples = render(score);
writeFileSync(outPath, wav(samples));
console.log(`${outPath}: ${(samples.length / RATE).toFixed(1)} s`);
