/**
 * Background music as pure data: an original chiptune score per evening stage, written in a tiny
 * tracker-style notation, plus the pure function that turns it into timed note events.
 *
 * No browser code here (rule: `src/game` stays pure). Two players read the same events:
 *  - in the game, a Web Audio player (pulse/triangle oscillators + noise) — added after Shahar
 *    approves the first tune;
 *  - offline, `tools/render_music.ts`, which renders the same events to a WAV preview.
 *
 * Notation (one bar = 16 tokens = 16 sixteenth-notes, separated by spaces):
 *  - lead:  `E5` starts a note, `-` holds the previous note, `.` is silence.
 *  - drums: each token lists hits — `k` kick, `s` snare, `h` closed hat, `o` open hat; `.` is silence
 *           (`ks` = kick + snare on the same step).
 *  - chords: one per bar (`Am`), or two per bar split in halves (`F G`). The arpeggio and the bass
 *            are generated from the chords, so a new stage only writes chords, a lead line and drums.
 *
 * Stage 1 (12.12): only the dancing tune, for Shahar to hear before the other stages are written.
 */

export const STEPS_PER_BAR = 16;

export type VoiceId = 'lead' | 'echo' | 'arp' | 'keys' | 'bass' | 'drums';
export type DrumHit = 'kick' | 'snare' | 'hat' | 'openhat';
export type Waveform = 'pulse' | 'triangle' | 'saw' | 'mallet';

/** How one melodic voice sounds. Both players build the same tone from these numbers. */
export interface ToneVoice {
  /**
   * `mallet` = a marimba-like tone: the fundamental plus a quieter partial two octaves up (4×) and a
   * faint 10th — the same few sine coefficients become the in-game PeriodicWave.
   */
  wave: Waveform;
  /** Pulse width for `pulse` (0.125 thin, 0.25 classic, 0.5 square). */
  duty?: number;
  gain: number;
  /** Envelope, seconds / level 0..1. */
  attack: number;
  decay: number;
  sustain: number;
  release: number;
  /**
   * Highest harmonic used (default: all up to Nyquist). A low cap = a rounder, softer tone; the
   * in-game player gets the same effect by building its PeriodicWave from that many coefficients.
   */
  maxHarmonics?: number;
  /**
   * Two oscillators detuned by ± this many cents (a soft-synth chorus instead of a single chip
   * voice). The in-game player does the same with two oscillators.
   */
  unisonCents?: number;
  /** Delayed vibrato on long notes (cents peak, Hz, seconds before it starts). */
  vibrato?: { depthCents: number; rateHz: number; delay: number };
}

export interface MusicSection {
  /** One chord per bar; `"F G"` = two chords in one bar. */
  chords: string[];
  /** One string of 16 tokens per bar, or omitted for no lead (e.g. an intro). */
  lead?: string[];
  /** A one-bar drum pattern repeated on every bar of the section. */
  drums: string;
  /** Replaces `drums` on the section's last bar (a fill into the next section). */
  drumFill?: string;
  /** Fast chord arpeggio (16ths) under the lead. */
  arp: boolean;
  /**
   * `octave` = disco octave bounce on 8ths, `root` = root on every beat, `walk` = a walking bass
   * in quarters (root, third, fifth, then a half step below the next bar's chord).
   */
  bass: 'octave' | 'root' | 'walk';
  /**
   * Chord stabs on the `keys` voice: one bar of 16 tokens, `x` = play the chord (rootless, octave 4)
   * on that step, `.` = rest. The jazz "comping" under the melody.
   */
  comp?: string;
  /** Tempo multiplier for this section (default 1), e.g. 1.12 for the hurry at the end of a stage. */
  tempo?: number;
}

export interface SongScore {
  id: string;
  bpm: number;
  sections: Record<string, MusicSection>;
  /** Played once when the stage starts. */
  intro: string[];
  /** Then repeated for as long as the stage lasts. */
  loop: string[];
  /** Played instead of `loop` in the stage's last seconds (faster, busier: the clock is running out). */
  hurry?: string[];
  voices: Record<Exclude<VoiceId, 'drums'>, ToneVoice>;
  /** Fake chiptune echo: a quieter copy of the lead, `delaySteps` sixteenths later. */
  echo: { delaySteps: number; gain: number };
  drumGain: number;
  /**
   * Swing: every off-beat eighth (steps 2, 6, 10, 14) is played this many sixteenths late
   * (0 = straight, ~0.67 = triplet swing, as in jazz).
   */
  swing?: number;
  /** Per-drum level (default 1), e.g. a soft kick under the darbuka. */
  drumLevels?: Partial<Record<DrumHit, number>>;
}

export interface NoteEvent {
  voice: VoiceId;
  /** Seconds from the start of the played order. */
  start: number;
  duration: number;
  /** MIDI note number for melodic voices. */
  midi?: number;
  hit?: DrumHit;
  /** Extra gain multiplier (the echo uses it). */
  velocity: number;
}

const NOTE_OFFSETS: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

/** `C4` → 60, `F#5` → 78, `Bb3` → 58. Returns NaN for anything else. */
export function noteNameToMidi(name: string): number {
  const m = /^([A-G])([#b]?)(-?\d)$/.exec(name);
  if (!m) return NaN;
  const accidental = m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0;
  return 12 * (Number(m[3]) + 1) + NOTE_OFFSETS[m[1]] + accidental;
}

export function midiToFrequency(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

/** Chord symbol → MIDI root (octave 3) and the chord's intervals. `C`, `Am`, `G7`, `F#m`, `Bb`. */
export function parseChord(symbol: string): { root: number; intervals: number[] } | null {
  const m = /^([A-G][#b]?)(m|7|m7|maj7)?$/.exec(symbol);
  if (!m) return null;
  const root = noteNameToMidi(`${m[1]}3`);
  const quality = m[2] ?? '';
  const intervals =
    quality === 'm' ? [0, 3, 7]
      : quality === '7' ? [0, 4, 7, 10]
        : quality === 'm7' ? [0, 3, 7, 10]
          : quality === 'maj7' ? [0, 4, 7, 11]
            : [0, 4, 7];
  return { root, intervals };
}

export function barTokens(bar: string): string[] {
  return bar.trim().split(/\s+/);
}

const DRUM_CHARS: Record<string, DrumHit> = { k: 'kick', s: 'snare', h: 'hat', o: 'openhat' };

/** Seconds per sixteenth-note. */
export function stepSeconds(score: SongScore): number {
  return 60 / score.bpm / 4;
}

export function sectionBars(section: MusicSection): number {
  return section.chords.length;
}

/** Seconds per sixteenth-note inside one section (its own tempo multiplier). */
function sectionStep(score: SongScore, section: MusicSection): number {
  return stepSeconds(score) / (section.tempo ?? 1);
}

/** Total length in seconds of a list of section names. */
export function orderSeconds(score: SongScore, order: string[]): number {
  return order.reduce((t, name) => {
    const section = score.sections[name];
    return t + sectionBars(section) * STEPS_PER_BAR * sectionStep(score, section);
  }, 0);
}

/** The chord sounding at a given step of a bar (handles `"F G"` half-bar chords). */
function chordAt(barChords: string, step: number): { root: number; intervals: number[] } {
  const parts = barChords.trim().split(/\s+/);
  const index = Math.min(parts.length - 1, Math.floor((step / STEPS_PER_BAR) * parts.length));
  return parseChord(parts[index]) ?? { root: 48, intervals: [0, 4, 7] };
}

/**
 * Four quarter notes of a walking bass for one bar (octave 2): root, third, fifth and a half step
 * below the next bar's root. A two-chord bar (`"G7 C"`) walks root, fifth of the first chord, then
 * the second chord's root and the approach note.
 */
export function walkingBass(barChords: string, nextBarChords: string): number[] {
  const parts = barChords.trim().split(/\s+/).map((c) => parseChord(c) ?? { root: 48, intervals: [0, 4, 7] });
  const next = parseChord(nextBarChords.trim().split(/\s+/)[0]) ?? parts[0];
  const approach = next.root - 12 - 1;
  const [a, b] = parts;
  const notes = b
    ? [a.root, a.root + 7, b.root, approach]
    : [a.root, a.root + a.intervals[1], a.root + 7, approach];
  return notes.map((n, i) => (i === 3 ? n : n - 12));
}

/**
 * Turns the score, played in `order` (section names), into timed events. Pure and deterministic:
 * the in-game player and the offline renderer both start from this list.
 */
export function songEvents(score: SongScore, order: string[]): NoteEvent[] {
  const events: NoteEvent[] = [];
  let barTime = 0;
  let open: NoteEvent | null = null; // the lead note a `-` would extend
  const closeLead = () => {
    if (open) events.push(open);
    open = null;
  };

  for (const name of order) {
    const section = score.sections[name];
    const step = sectionStep(score, section);
    for (let b = 0; b < section.chords.length; b++, barTime += STEPS_PER_BAR * step) {
      const swing = (score.swing ?? 0) * step;
      const at = (i: number) => barTime + i * step + (i % 4 === 2 ? swing : 0);
      const chords = section.chords[b];

      // Lead.
      const lead = section.lead?.[b];
      if (lead) {
        barTokens(lead).forEach((tok, i) => {
          const t = at(i);
          if (tok === '-') {
            if (open) open.duration += step;
          } else if (tok === '.') {
            closeLead();
          } else {
            closeLead();
            open = { voice: 'lead', start: t, duration: step, midi: noteNameToMidi(tok), velocity: 1 };
          }
        });
      } else {
        closeLead();
      }

      // Drums.
      const isLastBar = b === section.chords.length - 1;
      const pattern = barTokens(isLastBar && section.drumFill ? section.drumFill : section.drums);
      pattern.forEach((tok, i) => {
        if (tok === '.') return;
        for (const ch of tok) {
          const hit = DRUM_CHARS[ch];
          if (hit) {
            const velocity = score.drumLevels?.[hit] ?? 1;
            events.push({ voice: 'drums', start: at(i), duration: step, hit, velocity });
          }
        }
      });

      // Bass and arpeggio from the chords.
      const walk = section.bass === 'walk' ? walkingBass(chords, section.chords[b + 1] ?? section.chords[0]) : [];
      for (let i = 0; i < STEPS_PER_BAR; i++) {
        const chord = chordAt(chords, i);
        const t = at(i);
        if (section.bass === 'octave' && i % 2 === 0) {
          const midi = chord.root - 12 + (i % 4 === 2 ? 12 : 0);
          events.push({ voice: 'bass', start: t, duration: step * 1.7, midi, velocity: 1 });
        } else if (section.bass === 'root' && i % 4 === 0) {
          events.push({ voice: 'bass', start: t, duration: step * 3.5, midi: chord.root - 12, velocity: 1 });
        } else if (section.bass === 'walk' && i % 4 === 0) {
          events.push({ voice: 'bass', start: t, duration: step * 2.6, midi: walk[i / 4], velocity: 1 });
        }
        if (section.comp && barTokens(section.comp)[i] === 'x') {
          const voicing = chord.intervals.length > 3 ? chord.intervals.slice(1) : chord.intervals;
          for (const interval of voicing) {
            events.push({ voice: 'keys', start: t, duration: step * 2.5, midi: chord.root + 12 + interval, velocity: 1 });
          }
        }
        if (section.arp) {
          const tones = [...chord.intervals, 12];
          const midi = chord.root + 24 + tones[i % tones.length];
          events.push({ voice: 'arp', start: t, duration: step * 0.9, midi, velocity: 1 });
        }
      }
    }
  }
  closeLead();

  // Echo: a quieter copy of every lead note, a few sixteenths later (cut at the order's end).
  const end = orderSeconds(score, order);
  const delay = score.echo.delaySteps * stepSeconds(score);
  for (const e of events.filter((ev) => ev.voice === 'lead')) {
    if (e.start + delay < end) {
      events.push({ ...e, voice: 'echo', start: e.start + delay, velocity: score.echo.gain });
    }
  }

  return events.sort((a, b) => a.start - b.start);
}

/* ------------------------------------------------------------------ */
/* Stage tunes                                                         */
/* ------------------------------------------------------------------ */

/**
 * Lounge-jazz sound set (Shahar 12.12: "something in the style of Theme Hospital" — a light, quirky
 * jazz score for a busy management game; original tunes, only the style is the reference):
 * a vibraphone lead (marimba-like tone with a long ring and a gentle wobble), electric-piano chord
 * stabs, a plucked walking bass, and a high vibraphone arpeggio for the hurry.
 */
const LOUNGE_VOICES: SongScore['voices'] = {
  lead: { wave: 'mallet', gain: 0.8, attack: 0.002, decay: 0.7, sustain: 0, release: 0.3,
    vibrato: { depthCents: 9, rateHz: 5, delay: 0.08 } },
  echo: { wave: 'mallet', gain: 0.5, attack: 0.002, decay: 0.5, sustain: 0, release: 0.2 },
  arp: { wave: 'mallet', gain: 0.14, attack: 0.002, decay: 0.14, sustain: 0, release: 0.06 },
  keys: { wave: 'triangle', maxHarmonics: 5, unisonCents: 5, gain: 0.11, attack: 0.004, decay: 0.35, sustain: 0.25, release: 0.15 },
  bass: { wave: 'saw', maxHarmonics: 5, gain: 0.5, attack: 0.004, decay: 0.2, sustain: 0.4, release: 0.06 },
};

/** Swung jazz groove (kick on 1 and 3, snare on 2 and 4, hats on the beats and the swung "and"s). */
const SWING_GROOVE = 'k . h . s . h h k . h . s . h .';
const SWING_FILL = 'k . h . s . h h k s . s s . s s';
const HURRY_GROOVE = 'k h h h s h h h k h h k s h k h';
const HURRY_FILL = 'k h h h s h h h k s s s s s s s';
/** Charleston comping (beat 1 and the "and" of 2) and its busier hurry form. */
const COMP = 'x . . . . . x . . . . . . . . .';
const HURRY_COMP = 'x . . x . . x . x . . x . . x .';

/**
 * The wedding hint: the fanfare rhythm of Mendelssohn's Wedding March (1842, public domain) —
 * three quick notes and a long one on one pitch. Every stage opens with it as a short sting.
 */
export const FANFARE = {
  chords: ['C', 'G7'],
  lead: [
    'G5 G5 G5 G5 - - - . G5 G5 G5 G5 - - - .',
    'G5 G5 G5 G5 . G5 G5 G5 G5 . G5 G5 G5 G5 . .',
  ],
};

/**
 * The game's tune (Shahar 12.12: "one theme for every stage"; v9: "a different melody", Theme
 * Hospital style): a cheeky swung vibraphone line over the jazz circle Cmaj7–Am7–Dm7–G7 — the
 * same rising figure three times, then a fall through a blue note (E♭ over G7). Every stage
 * arranges these bars in its own tempo and sound, so the whole evening is heard as one game.
 */
export const GAME_THEME = {
  chords: ['Cmaj7', 'Am7', 'Dm7', 'G7'],
  lead: [
    'G5 . A5 . B5 . D6 - . . B5 . A5 . G5 .',
    'E5 . G5 . A5 . C6 - . . A5 . G5 . E5 .',
    'F5 . A5 . C6 . E6 - . . D6 . C6 . A5 .',
    'B5 . D6 . F6 . Eb6 - D6 . B5 . G5 - - .',
  ],
};

/**
 * Dancing (ריקודים), v9: the photographer's music (brief approved 12.12) in the style Shahar named,
 * Theme Hospital: light swung lounge jazz, 120 BPM, C major, with a new theme melody, vibraphone
 * lead, electric-piano comping and a walking bass. Intro = the fanfare sting; loop = the game
 * theme (8 bars) and a lazy call-and-answer B part (8 bars); hurry = the theme 12% faster with
 * 16th hats, busier comping and an arpeggio, for the stage's last seconds.
 * Earlier versions are in git history: v1 chiptune (b7d5707), v2 soft Mizrahi (24405d8), v3 soft
 * synth pop (caef824), v4 dance-pop with a drop (eded973), v5 catchier v3 (b1c1474), v6 a theme
 * with the march fanfare (e4a3d3f), v7 v6 in a pixel sound (03f64dd), v8 the photographer's music
 * with a square lead at 150 BPM (ea79201).
 */
export const DANCING_SCORE: SongScore = {
  id: 'dancing',
  bpm: 120,
  voices: LOUNGE_VOICES,
  echo: { delaySteps: 3, gain: 0.12 },
  drumGain: 0.5,
  swing: 0.6,
  drumLevels: { kick: 0.75, snare: 0.7, hat: 0.7, openhat: 0.6 },
  sections: {
    intro: {
      chords: FANFARE.chords,
      lead: FANFARE.lead,
      drums: 'k . . . s . . . k . . . s . . .',
      drumFill: 'k . . . s . . . k s . s s s s s',
      comp: 'x . . . . . . . x . . . . . . .',
      arp: false,
      bass: 'root',
    },
    theme: {
      chords: [...GAME_THEME.chords, 'Cmaj7', 'Am7', 'Dm7', 'G7 Cmaj7'],
      lead: [
        ...GAME_THEME.lead,
        GAME_THEME.lead[0],
        GAME_THEME.lead[1],
        'F5 . A5 . C6 . E6 - . . F6 . E6 . D6 .',
        'B5 . G5 . D6 . B5 C6 - - - . . . . .',
      ],
      drums: SWING_GROOVE,
      drumFill: SWING_FILL,
      comp: COMP,
      arp: false,
      bass: 'walk',
    },
    answer: {
      chords: ['Fmaj7', 'Em7', 'Dm7', 'G7', 'Fmaj7', 'Em7', 'A7', 'Dm7 G7'],
      lead: [
        'A5 - - G5 A5 . C6 . E6 - - - . . . .',
        'G5 - - F#5 G5 . B5 . D6 - - - . . . .',
        'F5 - - E5 F5 . A5 . C6 - - - B5 . A5 .',
        'G5 . F5 . D5 . B4 . D5 . F5 . G5 . B5 .',
        'A5 - - G5 A5 . C6 . E6 - - - . . . .',
        'G5 - - F#5 G5 . B5 . D6 - - - . . . .',
        'C#6 - - B5 A5 . G5 . E5 - - - . . . .',
        'F5 . A5 . C6 . D6 . F6 . E6 . D6 . B5 .',
      ],
      drums: SWING_GROOVE,
      drumFill: SWING_FILL,
      comp: COMP,
      arp: false,
      bass: 'walk',
    },
    hurry: {
      chords: [...GAME_THEME.chords],
      lead: [...GAME_THEME.lead],
      drums: HURRY_GROOVE,
      drumFill: HURRY_FILL,
      comp: HURRY_COMP,
      arp: true,
      bass: 'walk',
      tempo: 1.12,
    },
    ending: {
      chords: ['Cmaj7'],
      lead: ['G5 . E5 . C5 . . . C6 - - - - - - -'],
      drums: 'k . . . . . . . ks . . . . . . .',
      comp: 'x . . . . . . . x . . . . . . .',
      arp: false,
      bass: 'root',
    },
  },
  intro: ['intro'],
  loop: ['theme', 'answer'],
  hurry: ['hurry', 'hurry'],
};

/** Every stage tune written so far (more stages after Shahar approves the dancing tune). */
export const STAGE_SCORES: Record<string, SongScore> = {
  dancing: DANCING_SCORE,
};
