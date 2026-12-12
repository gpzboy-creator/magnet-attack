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

export type VoiceId = 'lead' | 'echo' | 'arp' | 'bass' | 'drums';
export type DrumHit = 'kick' | 'snare' | 'hat' | 'openhat';
export type Waveform = 'pulse' | 'triangle' | 'saw';

/** How one melodic voice sounds. Both players build the same tone from these numbers. */
export interface ToneVoice {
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
  /** `octave` = disco octave bounce on 8ths, `root` = root on every beat. */
  bass: 'octave' | 'root';
}

export interface SongScore {
  id: string;
  bpm: number;
  sections: Record<string, MusicSection>;
  /** Played once when the stage starts. */
  intro: string[];
  /** Then repeated for as long as the stage lasts. */
  loop: string[];
  voices: Record<Exclude<VoiceId, 'drums'>, ToneVoice>;
  /** Fake chiptune echo: a quieter copy of the lead, `delaySteps` sixteenths later. */
  echo: { delaySteps: number; gain: number };
  drumGain: number;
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

/** Total length in seconds of a list of section names. */
export function orderSeconds(score: SongScore, order: string[]): number {
  const bars = order.reduce((n, name) => n + sectionBars(score.sections[name]), 0);
  return bars * STEPS_PER_BAR * stepSeconds(score);
}

/** The chord sounding at a given step of a bar (handles `"F G"` half-bar chords). */
function chordAt(barChords: string, step: number): { root: number; intervals: number[] } {
  const parts = barChords.trim().split(/\s+/);
  const index = Math.min(parts.length - 1, Math.floor((step / STEPS_PER_BAR) * parts.length));
  return parseChord(parts[index]) ?? { root: 48, intervals: [0, 4, 7] };
}

/**
 * Turns the score, played in `order` (section names), into timed events. Pure and deterministic:
 * the in-game player and the offline renderer both start from this list.
 */
export function songEvents(score: SongScore, order: string[]): NoteEvent[] {
  const step = stepSeconds(score);
  const events: NoteEvent[] = [];
  let barIndex = 0;
  let open: NoteEvent | null = null; // the lead note a `-` would extend
  const closeLead = () => {
    if (open) events.push(open);
    open = null;
  };

  for (const name of order) {
    const section = score.sections[name];
    for (let b = 0; b < section.chords.length; b++, barIndex++) {
      const barStart = barIndex * STEPS_PER_BAR;
      const chords = section.chords[b];

      // Lead.
      const lead = section.lead?.[b];
      if (lead) {
        barTokens(lead).forEach((tok, i) => {
          const t = (barStart + i) * step;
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
            events.push({ voice: 'drums', start: (barStart + i) * step, duration: step, hit, velocity });
          }
        }
      });

      // Bass and arpeggio from the chords.
      for (let i = 0; i < STEPS_PER_BAR; i++) {
        const chord = chordAt(chords, i);
        const t = (barStart + i) * step;
        if (section.bass === 'octave' && i % 2 === 0) {
          const midi = chord.root - 12 + (i % 4 === 2 ? 12 : 0);
          events.push({ voice: 'bass', start: t, duration: step * 1.7, midi, velocity: 1 });
        } else if (section.bass === 'root' && i % 4 === 0) {
          events.push({ voice: 'bass', start: t, duration: step * 3.5, midi: chord.root - 12, velocity: 1 });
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
  const delay = score.echo.delaySteps * step;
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
 * Pixel-pop sound set (Shahar 12.12, after "softer" and "less chiptune": "a pixel-game sound"):
 * a retro 25% pulse lead like an 8-bit console, but with its top harmonics cut and a slight
 * detune so it is not harsh; a square echo, a thin 12.5% pulse arpeggio, and the v5 saw bass
 * (a few harmonics, so phone speakers carry it).
 */
const PIXEL_POP_VOICES: SongScore['voices'] = {
  lead: { wave: 'pulse', duty: 0.25, maxHarmonics: 24, unisonCents: 3, gain: 0.6, attack: 0.005, decay: 0.12, sustain: 0.65, release: 0.08,
    vibrato: { depthCents: 14, rateHz: 6, delay: 0.2 } },
  echo: { wave: 'pulse', duty: 0.5, maxHarmonics: 12, gain: 0.45, attack: 0.005, decay: 0.12, sustain: 0.6, release: 0.08 },
  arp: { wave: 'pulse', duty: 0.125, maxHarmonics: 20, gain: 0.11, attack: 0.002, decay: 0.07, sustain: 0.2, release: 0.03 },
  bass: { wave: 'saw', maxHarmonics: 6, gain: 0.3, attack: 0.004, decay: 0.08, sustain: 0.75, release: 0.04 },
};

/** Pop dance groove: kick on every beat, snare on 2 and 4, open hats on the off-beats (the bounce). */
const POP_BOUNCE = 'k . o . ks . o h k . o . ks . o h';
const POP_BOUNCE_DRIVE = 'k h o h ks h o h k h o h ks h o k';

/**
 * The game's tune (Shahar 12.12: "one theme for every stage" + "a hint of the wedding march").
 * It opens with the wedding-march fanfare rhythm — three quick notes and a long one on the same
 * pitch, as in Mendelssohn's Wedding March (1842, public domain) — then answers with an original
 * line. Every stage arranges these bars in its own tempo and sound, so the whole evening is heard
 * as one game. Chords: one per bar, G major.
 */
export const GAME_THEME = {
  chords: ['G', 'C', 'D', 'G'],
  lead: [
    'D6 D6 D6 D6 - - - . B5 - D6 - G6 - - -',
    'E6 - - D6 C6 - B5 - C6 - E6 - G6 - - -',
    'F#6 - - E6 D6 - C6 - B5 - A5 - D6 - - -',
    'B5 - - A5 G5 - - - . . . . . . . .',
  ],
};

/** The fanfare alone (the intro of a stage, and the tag that leads back into the theme). */
const FANFARE = [
  'D6 D6 D6 D6 - - - . D6 D6 D6 D6 - - - .',
  'D6 D6 D6 D6 . D6 D6 D6 D6 . D6 D6 D6 D6 . .',
];

/**
 * Dancing (ריקודים), v7: the game's tune as dance-floor pop in the pixel-pop sound (v6 had the v3
 * soft synth; Shahar asked for a pixel-game sound), v5's stronger bass and drums, 136 BPM. Intro = the fanfare; verse = the fanfare rhythm on chord
 * tones; hook = the game theme, then an answer that ends on the fanfare again.
 * Earlier versions are in git history: v1 C-major chiptune (b7d5707), v2 soft Mizrahi (24405d8),
 * v3 soft-synth pop (caef824), v4 dance-pop with a drop (eded973), v5 catchier v3 (b1c1474),
 * v6 the game theme in the soft-synth sound (e4a3d3f).
 */
export const DANCING_SCORE: SongScore = {
  id: 'dancing',
  bpm: 136,
  voices: PIXEL_POP_VOICES,
  echo: { delaySteps: 3, gain: 0.22 },
  drumGain: 0.62,
  drumLevels: { kick: 1, snare: 0.95, hat: 0.5, openhat: 0.6 },
  sections: {
    intro: {
      chords: ['G', 'D'],
      lead: FANFARE,
      drums: POP_BOUNCE,
      drumFill: 'k . o . ks . o . k s . s ks s s s',
      arp: true,
      bass: 'octave',
    },
    verse: {
      chords: ['G', 'D', 'Em', 'C', 'G', 'D', 'Em', 'C D'],
      lead: [
        'G5 G5 G5 B5 - - - . A5 A5 A5 G5 - - - .',
        'F#5 F#5 F#5 A5 - - - . D6 - - . A5 - - .',
        'G5 G5 G5 B5 - - - . E6 - D6 - B5 - - .',
        'C6 - B5 - A5 - G5 - E5 - - - . . . .',
        'G5 G5 G5 B5 - - - . A5 A5 A5 G5 - - - .',
        'F#5 F#5 F#5 A5 - - - . D6 - - . A5 - - .',
        'G5 G5 G5 B5 - - - . E6 - D6 - B5 - - .',
        'A5 - . B5 - . C6 - . D6 D6 D6 D6 - - -',
      ],
      drums: POP_BOUNCE,
      drumFill: 'k . o . ks . o . k s . s ks s s s',
      arp: true,
      bass: 'octave',
    },
    hook: {
      chords: [...GAME_THEME.chords, 'G', 'Em', 'C D', 'G'],
      lead: [
        ...GAME_THEME.lead,
        GAME_THEME.lead[0],
        'E6 - - D6 B5 - G5 - B5 - E6 - G6 - - -',
        'E6 - - D6 C6 - B5 - A5 - B5 - C6 - D6 -',
        'G6 - - - - - - . D6 D6 D6 D6 - - - .',
      ],
      drums: POP_BOUNCE_DRIVE,
      drumFill: 'k h o h ks h o h k s . s ks s s s',
      arp: true,
      bass: 'octave',
    },
    ending: {
      chords: ['G'],
      lead: ['G5 - - - - - - - - - - - - - - -'],
      drums: 'ko . . . . . . . . . . . . . . .',
      arp: false,
      bass: 'root',
    },
  },
  intro: ['intro'],
  loop: ['verse', 'hook'],
};

/** Every stage tune written so far (more stages after Shahar approves the dancing tune). */
export const STAGE_SCORES: Record<string, SongScore> = {
  dancing: DANCING_SCORE,
};
