/**
 * In-game Web Audio player for the stage tunes (`src/game/stageScores.ts`). It plays a score's
 * `songEvents()` with the same voices the offline preview (`tools/render_music.ts`) renders:
 * PeriodicWaves from `waveCoefficients()`, the same envelopes, unison and vibrato, and synthesized
 * drums. Intro once, then the loop over and over; `hurry` switches to the faster version at the
 * next bar. A new stage fades the old tune out while its own starts with the fanfare.
 *
 * Scheduling is the usual look-ahead: a timer every 100 ms schedules the notes of the next 0.4 s
 * on the AudioContext clock, so the timing never depends on the frame rate.
 */
import {
  STEPS_PER_BAR,
  midiToFrequency,
  songEvents,
  waveCoefficients,
  type DrumHit,
  type NoteEvent,
  type SongScore,
  type ToneVoice,
} from '../game/musicScore';
import { STAGE_SCORES } from '../game/stageScores';

/** Music level under the effects: the scores peak at about 2, the effects at about 0.2. */
const MUSIC_LEVEL = 0.11;
const LOOKAHEAD = 0.4;
const TICK_MS = 100;
const FADE = 1.5;

interface Playing {
  tune: string;
  score: SongScore;
  out: GainNode;
  /** Sections still to come after the current one (refilled from loop / hurry). */
  queue: string[];
  section: string;
  sectionEvents: NoteEvent[];
  sectionStart: number;
  sectionEnd: number;
  /** Index of the next event of the current section to schedule. */
  next: number;
  hurry: boolean;
}

export class MusicPlayer {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private playing: Playing | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;
  private noise: AudioBuffer | null = null;
  private waves = new Map<string, PeriodicWave>();
  private paused = false;

  private readonly getContext: () => AudioContext | null;

  /** `getContext` returns the shared AudioContext, or null while muted / not available. */
  constructor(getContext: () => AudioContext | null) {
    this.getContext = getContext;
  }

  /**
   * Play `tune` (an id in STAGE_SCORES), in its hurry or not; null = silence. Cheap to call every
   * frame: only a change does anything.
   */
  update(tune: string | null, hurry: boolean) {
    if (!tune || !STAGE_SCORES[tune]) {
      this.stop();
      return;
    }
    if (this.playing?.tune === tune) {
      if (hurry !== this.playing.hurry) this.setHurry(this.playing, hurry);
      return;
    }
    const ctx = this.ensureContext();
    if (!ctx || !this.master) return;
    this.fadeOut();
    const score = STAGE_SCORES[tune];
    const out = ctx.createGain();
    out.gain.setValueAtTime(0, ctx.currentTime);
    out.gain.linearRampToValueAtTime(1, ctx.currentTime + 0.05);
    out.connect(this.master);
    const start = ctx.currentTime + 0.1;
    const playing: Playing = {
      tune, score, out, queue: [...score.intro, ...(hurry && score.hurry ? score.hurry : score.loop)],
      section: '', sectionEvents: [], sectionStart: start, sectionEnd: start, next: 0, hurry,
    };
    this.playing = playing;
    this.advanceSection(playing);
    this.startTimer();
  }

  /** The game is paused: the music goes quiet (and keeps its place). */
  setPaused(paused: boolean) {
    if (paused === this.paused) return;
    this.paused = paused;
    if (this.ctx && this.master) {
      const now = this.ctx.currentTime;
      this.master.gain.cancelScheduledValues(now);
      this.master.gain.setValueAtTime(this.master.gain.value, now);
      this.master.gain.linearRampToValueAtTime(paused ? 0 : MUSIC_LEVEL, now + 0.3);
    }
  }

  /** Fade out and stop (muted, back to the title, game over). */
  stop() {
    this.fadeOut();
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }

  private ensureContext(): AudioContext | null {
    const ctx = this.getContext();
    if (!ctx) return null;
    if (ctx !== this.ctx) {
      this.ctx = ctx;
      this.master = ctx.createGain();
      this.master.gain.value = this.paused ? 0 : MUSIC_LEVEL;
      this.master.connect(ctx.destination);
      this.waves.clear();
      this.noise = makeNoiseBuffer(ctx);
    }
    return ctx;
  }

  private fadeOut() {
    const old = this.playing;
    this.playing = null;
    if (!old || !this.ctx) return;
    const now = this.ctx.currentTime;
    old.out.gain.cancelScheduledValues(now);
    old.out.gain.setValueAtTime(old.out.gain.value, now);
    old.out.gain.linearRampToValueAtTime(0, now + FADE);
    setTimeout(() => old.out.disconnect(), (FADE + LOOKAHEAD + 2) * 1000);
  }

  private startTimer() {
    if (this.timer) return;
    this.timer = setInterval(() => this.schedule(), TICK_MS);
    this.schedule();
  }

  private setHurry(p: Playing, hurry: boolean) {
    p.hurry = hurry;
    const order = hurry && p.score.hurry ? p.score.hurry : p.score.loop;
    p.queue = [...order];
    if (!this.ctx) return;
    // Cut the current section at the next bar line after what is already scheduled.
    const step = 60 / p.score.bpm / 4 / (p.score.sections[p.section]?.tempo ?? 1);
    const bar = step * STEPS_PER_BAR;
    const from = Math.max(this.ctx.currentTime + LOOKAHEAD, p.sectionStart);
    const cut = p.sectionStart + Math.ceil((from - p.sectionStart) / bar - 1e-9) * bar;
    if (cut < p.sectionEnd) {
      p.sectionEnd = cut;
      p.sectionEvents = p.sectionEvents.filter((e) => p.sectionStart + e.start < cut - 1e-6);
      p.next = Math.min(p.next, p.sectionEvents.length);
    }
  }

  private advanceSection(p: Playing) {
    if (p.queue.length === 0) p.queue = [...(p.hurry && p.score.hurry ? p.score.hurry : p.score.loop)];
    const name = p.queue.shift()!;
    const events = songEvents(p.score, [name]);
    const sec = p.score.sections[name];
    const step = 60 / p.score.bpm / 4 / (sec.tempo ?? 1);
    p.section = name;
    p.sectionEvents = events;
    p.sectionStart = p.sectionEnd;
    p.sectionEnd = p.sectionStart + sec.chords.length * STEPS_PER_BAR * step;
    p.next = 0;
  }

  private schedule() {
    const ctx = this.ctx;
    const p = this.playing;
    if (!ctx || !p) return;
    const horizon = ctx.currentTime + LOOKAHEAD;
    // Fell far behind (tab in the background): skip ahead instead of playing a burst of notes.
    if (p.sectionEnd < ctx.currentTime - 1) {
      p.sectionEnd = ctx.currentTime + 0.05;
      p.next = p.sectionEvents.length;
    }
    let guard = 0;
    while (guard++ < 64) {
      while (p.next < p.sectionEvents.length && p.sectionStart + p.sectionEvents[p.next].start < horizon) {
        const e = p.sectionEvents[p.next++];
        const t = p.sectionStart + e.start;
        if (t >= ctx.currentTime - 0.02) this.play(ctx, p, e, Math.max(t, ctx.currentTime));
      }
      if (p.next < p.sectionEvents.length || p.sectionEnd >= horizon) break;
      this.advanceSection(p);
    }
  }

  private play(ctx: AudioContext, p: Playing, e: NoteEvent, t: number) {
    if (e.voice === 'drums') {
      this.drum(ctx, p.out, e.hit!, t, p.score.drumGain * e.velocity);
      return;
    }
    const v = p.score.voices[e.voice];
    if (v.unisonCents) {
      this.tone(ctx, p.out, v, e, t, v.unisonCents, 0.5);
      this.tone(ctx, p.out, v, e, t, -v.unisonCents, 0.5);
    } else {
      this.tone(ctx, p.out, v, e, t, 0, 1);
    }
  }

  private wave(ctx: AudioContext, v: ToneVoice, freq: number): PeriodicWave {
    const nyquistCap = Math.max(1, Math.floor(ctx.sampleRate / 2 / freq) - 1);
    const maxH = Math.min(nyquistCap, v.maxHarmonics ?? 24);
    const key = `${v.wave}/${v.duty}/${maxH}`;
    let w = this.waves.get(key);
    if (!w) {
      const { real, imag } = waveCoefficients(v.wave, v.duty ?? 0.5, maxH);
      w = ctx.createPeriodicWave(Float32Array.from(real), Float32Array.from(imag));
      this.waves.set(key, w);
    }
    return w;
  }

  private tone(ctx: AudioContext, out: AudioNode, v: ToneVoice, e: NoteEvent, t: number, cents: number, level: number) {
    const freq = midiToFrequency(e.midi ?? 60);
    const osc = ctx.createOscillator();
    osc.setPeriodicWave(this.wave(ctx, v, freq));
    osc.frequency.setValueAtTime(freq, t);
    osc.detune.setValueAtTime(cents, t);
    const g = ctx.createGain();
    const peak = v.gain * e.velocity * level;
    const { attack: a, decay: d, sustain: s, release: r } = v;
    const dur = e.duration;
    g.gain.setValueAtTime(0, t);
    if (dur <= a) {
      g.gain.linearRampToValueAtTime(peak * (dur / a), t + dur);
    } else {
      g.gain.linearRampToValueAtTime(peak, t + a);
      const held = dur >= a + d ? s : 1 - (1 - s) * ((dur - a) / d);
      g.gain.linearRampToValueAtTime(peak * held, t + Math.min(dur, a + d));
      g.gain.setValueAtTime(peak * held, t + dur);
    }
    g.gain.linearRampToValueAtTime(0, t + dur + r);
    if (v.vibrato && dur + r > v.vibrato.delay) {
      const lfo = ctx.createOscillator();
      const depth = ctx.createGain();
      lfo.frequency.value = v.vibrato.rateHz;
      depth.gain.value = v.vibrato.depthCents;
      lfo.connect(depth);
      depth.connect(osc.detune);
      lfo.start(t + v.vibrato.delay);
      lfo.stop(t + dur + r);
    }
    osc.connect(g);
    g.connect(out);
    osc.start(t);
    osc.stop(t + dur + r + 0.02);
  }

  private noiseSource(ctx: AudioContext, t: number, seconds: number): AudioBufferSourceNode {
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    src.start(t, Math.random() * 0.5, seconds);
    return src;
  }

  private drum(ctx: AudioContext, out: AudioNode, hit: DrumHit, t: number, gain: number) {
    const g = ctx.createGain();
    g.connect(out);
    if (hit === 'kick') {
      // Sine dropping 180 → 48 Hz, softly clipped, with a short click.
      const osc = ctx.createOscillator();
      osc.frequency.setValueAtTime(180, t);
      osc.frequency.exponentialRampToValueAtTime(48, t + 0.15);
      const shape = ctx.createWaveShaper();
      shape.curve = TANH_CURVE;
      const body = ctx.createGain();
      body.gain.setValueAtTime(1, t);
      body.gain.exponentialRampToValueAtTime(0.07, t + 0.24);
      osc.connect(body);
      body.connect(shape);
      shape.connect(g);
      g.gain.setValueAtTime(gain * 0.95, t);
      osc.start(t);
      osc.stop(t + 0.25);
      const click = this.noiseSource(ctx, t, 0.01);
      const cg = ctx.createGain();
      cg.gain.setValueAtTime(gain * 0.5, t);
      cg.gain.exponentialRampToValueAtTime(0.001, t + 0.008);
      click.connect(cg);
      cg.connect(out);
    } else if (hit === 'snare') {
      const n = this.noiseSource(ctx, t, 0.18);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 1800;
      n.connect(bp);
      bp.connect(g);
      g.gain.setValueAtTime(gain * 0.7, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
      const osc = ctx.createOscillator();
      osc.frequency.value = 185;
      const og = ctx.createGain();
      og.gain.setValueAtTime(gain * 0.3, t);
      og.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
      osc.connect(og);
      og.connect(out);
      osc.start(t);
      osc.stop(t + 0.13);
    } else if (hit === 'block') {
      // Woodblock: two inharmonic sines that die in a few ms.
      for (const [f, level] of [[880, 1], [1530, 0.5]] as const) {
        const osc = ctx.createOscillator();
        osc.frequency.value = f;
        const og = ctx.createGain();
        og.gain.setValueAtTime(gain * 0.45 * level, t);
        og.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
        osc.connect(og);
        og.connect(out);
        osc.start(t);
        osc.stop(t + 0.09);
      }
    } else {
      // Hats and shaker: high-passed noise; the shaker swells in softly.
      const seconds = hit === 'hat' ? 0.04 : hit === 'shaker' ? 0.07 : 0.18;
      const n = this.noiseSource(ctx, t, seconds);
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = hit === 'shaker' ? 5000 : 7000;
      n.connect(hp);
      hp.connect(g);
      const level = gain * 0.28 * (hit === 'shaker' ? 1.1 : 1);
      if (hit === 'shaker') {
        g.gain.setValueAtTime(0, t);
        g.gain.linearRampToValueAtTime(level, t + 0.012);
      } else {
        g.gain.setValueAtTime(level, t);
      }
      g.gain.exponentialRampToValueAtTime(0.001, t + seconds);
    }
    setTimeout(() => g.disconnect(), (t - ctx.currentTime + 1) * 1000);
  }
}

const TANH_CURVE = (() => {
  const curve = new Float32Array(1024);
  for (let i = 0; i < curve.length; i++) curve[i] = Math.tanh(((i / (curve.length - 1)) * 2 - 1) * 2.2);
  return curve;
})();

function makeNoiseBuffer(ctx: AudioContext): AudioBuffer {
  const buf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return buf;
}
