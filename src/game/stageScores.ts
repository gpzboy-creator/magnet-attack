/**
 * The evening's soundtrack: one tune per stage, in the sound of the approved dancing tune (v12,
 * Shahar 12.12: a soft bossa with an Animal Crossing flavour). Shahar 13.12 on the first set: "the
 * same music at another tempo"; on the second (own melodies, but the same instruments, kit,
 * fanfare and hurry everywhere): "everything repeats". So now every stage also has its own band
 * (lead, chords and bass voices), its own drum kit, its own opening and its own hurry (its own
 * theme, faster and busier). Only the ceremony and the dancing open with the wedding-march fanfare
 * (the bride walks in; the couple enters the hall), and only the dancing plays the game theme.
 *
 * Also the pure rule for which tune plays when (`musicCue`); the Web Audio player lives in
 * `src/components/musicPlayer.ts`.
 */
import { isHallPhase, type EventPhaseId } from './eventPhases.ts';
import { DANCING_SCORE, type MusicSection, type SongScore, type ToneVoice } from './musicScore.ts';

/** The groove of one part: drums, chord stabs, bass and whether the plucked arpeggio plays. */
interface Feel {
  drums: string;
  drumFill: string;
  comp?: string;
  bass: MusicSection['bass'];
  arp: boolean;
}

/** One part of a stage tune: 8 bars of chords and melody, and its groove. */
interface Part {
  chords: string[];
  lead: string[];
  feel: Feel;
}

/** How a stage sounds: its band, kit levels and echo. */
interface Sound {
  voices: SongScore['voices'];
  drumLevels: NonNullable<SongScore['drumLevels']>;
  drumGain: number;
  echo: SongScore['echo'];
  swing?: number;
  /** Overall level (default 1), so every stage sits at about the same loudness as the dancing. */
  level?: number;
}

/** How long a hurry section is (the theme's first half), repeated while the clock runs out. */
const HURRY_BARS = 4;
const HURRY_TEMPO = 1.12;

/**
 * A stage tune: its own opening, its own A and B parts (looped), its own hurry (the first bars of
 * its theme, 12% faster, with a busier groove and the arpeggio), and its own last chord.
 */
function stageSong(
  id: string,
  bpm: number,
  sound: Sound,
  parts: {
    intro: MusicSection;
    theme: Part;
    answer: Part;
    hurry: Feel;
    ending: { chord: string; lead: string };
  },
): SongScore {
  const part = ({ chords, lead, feel }: Part): MusicSection => ({ chords, lead, ...feel });
  const { theme } = parts;
  const { level = 1, ...rest } = sound;
  const voices = Object.fromEntries(
    Object.entries(sound.voices).map(([k, v]) => [k, { ...v, gain: v.gain * level }]),
  ) as SongScore['voices'];
  return {
    ...rest,
    voices,
    drumGain: sound.drumGain * level,
    id,
    bpm,
    intro: ['intro'],
    loop: ['theme', 'answer'],
    hurry: ['hurry', 'hurry'],
    sections: {
      intro: parts.intro,
      theme: part(theme),
      answer: part(parts.answer),
      hurry: {
        chords: theme.chords.slice(0, HURRY_BARS),
        lead: theme.lead.slice(0, HURRY_BARS),
        ...parts.hurry,
        tempo: HURRY_TEMPO,
      },
      ending: {
        chords: [parts.ending.chord],
        lead: [parts.ending.lead],
        drums: 'k . . . . . . . k . . . . . . .',
        comp: 'x . . . . . . . . . . . . . . .',
        arp: false,
        bass: 'root',
      },
    },
  };
}

/** The wedding-march fanfare (three quick notes and a long one), for the stages that open with it. */
const FANFARE_INTRO: MusicSection = DANCING_SCORE.sections[DANCING_SCORE.intro[0]];

const tone = (wave: ToneVoice['wave'], gain: number, rest: Partial<ToneVoice> = {}): ToneVoice => ({
  wave, gain, attack: 0.005, decay: 0.2, sustain: 0.5, release: 0.08, ...rest,
});

/**
 * Reception and the couple shoot (קבלת פנים): a cheerful garden stroll in F, 100 BPM. The band: a
 * hollow clarinet-like lead (a soft square), a ukulele strum (a thin pulse), a plucked upright bass
 * walking, and a light kit of kick, rim and closed hat.
 */
const STROLL: Feel = {
  drums: 'k . h . s . h . k . h . s . h h',
  drumFill: 'k . h . s . h . k . s . s s s s',
  comp: '. . x . . . x . . . x . . . x .',
  bass: 'walk',
  arp: false,
};
const GARDEN_BAND: Sound = {
  voices: {
    lead: tone('pulse', 0.34, { duty: 0.5, maxHarmonics: 5, attack: 0.02, decay: 0.15, sustain: 0.7, release: 0.1,
      vibrato: { depthCents: 10, rateHz: 5, delay: 0.25 } }),
    echo: tone('pulse', 0.18, { duty: 0.5, maxHarmonics: 5, attack: 0.02, sustain: 0.5 }),
    arp: tone('triangle', 0.18, { maxHarmonics: 4, decay: 0.12, sustain: 0, release: 0.04 }),
    keys: tone('pulse', 0.1, { duty: 0.25, maxHarmonics: 10, attack: 0.002, decay: 0.18, sustain: 0, release: 0.05 }),
    bass: tone('triangle', 1.1, { maxHarmonics: 4, attack: 0.004, decay: 0.22, sustain: 0.25, release: 0.06 }),
  },
  drumLevels: { kick: 0.5, snare: 0.22, hat: 0.32, openhat: 0.3 },
  drumGain: 0.45,
  echo: { delaySteps: 3, gain: 0.08 },
  level: 1.16,
};
export const ARRIVAL_SCORE = stageSong('arrival', 100, GARDEN_BAND, {
  intro: {
    chords: ['F', 'C7'],
    lead: ['C5 . F5 . A5 . . . G5 . F5 . E5 . . .', '. . . . G5 . A5 . Bb5 . C6 - - - . .'],
    drums: 'k . h . s . h . k . h . s . h .',
    drumFill: 'k . h . s . h . k . s . s s s s',
    comp: '. . x . . . x . . . x . . . x .',
    bass: 'walk',
    arp: false,
  },
  theme: {
    chords: ['F', 'Dm7', 'Gm7', 'C7', 'F', 'Bb', 'Gm7 C7', 'F'],
    lead: [
      'C5 . F5 . A5 . C6 . A5 . F5 . G5 - - .',
      'A5 . G5 . F5 . D5 . F5 - - . . . . .',
      'Bb4 . D5 . G5 . Bb5 . A5 . G5 . F5 . D5 .',
      'E5 - - . G5 . C6 . Bb5 - - . . . . .',
      'C5 . F5 . A5 . C6 . D6 . C6 . A5 - - .',
      'Bb5 . A5 . G5 . F5 . D5 - - . F5 . . .',
      'G5 . Bb5 . A5 . G5 . E5 . G5 . Bb5 . C6 .',
      'A5 - - - F5 - - - . . . . . . . .',
    ],
    feel: STROLL,
  },
  answer: {
    chords: ['Bb', 'C7', 'Am7', 'Dm7', 'Gm7', 'C7', 'F D7', 'Gm7 C7'],
    lead: [
      'D6 - - . C6 . Bb5 . D6 - - . . . . .',
      'C6 - - . Bb5 . A5 . G5 - - . . . . .',
      'C6 . A5 . E5 . A5 . C6 - - . B5 . A5 .',
      'F5 - - . A5 . D6 . C6 - - . . . . .',
      'Bb5 . G5 . D5 . G5 . Bb5 . A5 . G5 . F5 .',
      'E5 . G5 . C6 . E6 . D6 - C6 . Bb5 - - .',
      'A5 . C6 . F6 - - . F#5 . A5 . D6 - - .',
      'G5 . A5 . Bb5 . C6 . E5 - - . . . . .',
    ],
    feel: { ...STROLL, comp: 'x . . x . . x . . . x . . x . .' },
  },
  hurry: { ...STROLL, drums: 'k h h h s h h h k h h k s h k h', drumFill: 'k h h h s h h h k s s s s s s s', arp: true },
  ending: { chord: 'F', lead: 'C6 . A5 . F5 . . . F6 - - - - - - -' },
});

/**
 * Ceremony (חופה): a slow, stately hymn in G, 72 BPM, opened by the wedding-march fanfare (the bride
 * walks in). The band: soft strings (two detuned saws with a slow swell), a held organ-like chord,
 * a harp arpeggio, a deep held bass, and only a soft timpani-like kick.
 */
const PROCESSION: Feel = {
  drums: 'k . . . . . . . . . . . . . . .',
  drumFill: 'k . . . . . . . k . . . k k k k',
  comp: 'x . . . . . . . x . . . . . . .',
  bass: 'root',
  arp: true,
};
const STRING_BAND: Sound = {
  voices: {
    lead: tone('saw', 0.17, { maxHarmonics: 8, unisonCents: 7, attack: 0.14, decay: 0.3, sustain: 0.85, release: 0.3,
      vibrato: { depthCents: 12, rateHz: 5, delay: 0.3 } }),
    echo: tone('saw', 0.08, { maxHarmonics: 6, attack: 0.14, sustain: 0.7, release: 0.3 }),
    arp: tone('triangle', 0.16, { maxHarmonics: 3, decay: 0.4, sustain: 0, release: 0.2 }),
    keys: tone('pulse', 0.06, { duty: 0.5, maxHarmonics: 6, attack: 0.08, decay: 0.5, sustain: 0.6, release: 0.3 }),
    bass: tone('triangle', 0.95, { maxHarmonics: 3, attack: 0.02, decay: 0.4, sustain: 0.6, release: 0.2 }),
  },
  drumLevels: { kick: 0.8 },
  drumGain: 0.4,
  echo: { delaySteps: 6, gain: 0.12 },
};
export const CEREMONY_SCORE = stageSong('ceremony', 72, STRING_BAND, {
  intro: FANFARE_INTRO,
  theme: {
    chords: ['G', 'D', 'Em', 'C', 'G', 'C', 'Am7 D7', 'G'],
    lead: [
      'D5 - - - G5 - - - B5 - - - A5 - G5 -',
      'F#5 - - - A5 - - - D6 - - - - - - -',
      'E5 - - - G5 - - - B5 - - - E6 - D6 -',
      'C6 - - - B5 - A5 - G5 - - - E5 - - -',
      'D5 - - - G5 - - - B5 - - - D6 - - -',
      'E6 - - - D6 - C6 - B5 - - - A5 - G5 -',
      'A5 - - - C6 - B5 - A5 - - - F#5 - - -',
      'G5 - - - - - - - - - - - . . . .',
    ],
    feel: PROCESSION,
  },
  answer: {
    chords: ['C', 'D', 'Bm', 'Em', 'Am7', 'D7', 'Cmaj7 D7', 'G'],
    lead: [
      'E6 - - - D6 - - - C6 - - - G5 - - -',
      'F#5 - - - A5 - - - D6 - - - - - - -',
      'D6 - - - B5 - - - F#5 - - - B5 - - -',
      'B5 - - - G5 - - - E5 - - - G5 - - -',
      'A5 - - - C6 - - - E6 - - - C6 - - -',
      'D6 - - - C6 - - - A5 - - - F#5 - - -',
      'E5 - - - G5 - B5 - A5 - - - F#5 - - -',
      'G5 - - - - - - - D6 - - - G6 - - -',
    ],
    feel: PROCESSION,
  },
  hurry: { ...PROCESSION, drums: 'k . . . k . . . k . . . k . k .', drumFill: 'k . . . k . . . k . k . k k k k', bass: 'walk' },
  ending: { chord: 'G', lead: 'D6 - - - B5 - - - G5 - - - - - - -' },
});

/**
 * Slow dance (סלואו): a tender ballad in D, 66 BPM. The band: a soft sung lead with a wide vibrato
 * (like a hummed voice), a warm held pad, finger-picked guitar (the arpeggio), a round bass, and
 * brushes (shaker and a soft rim).
 */
const BALLAD: Feel = {
  drums: 'k . . . z . . . s . . . z . . .',
  drumFill: 'k . . . z . . . s . z . z z z z',
  comp: 'x . . . . . . . x . . . . . . .',
  bass: 'root',
  arp: true,
};
const BALLAD_BAND: Sound = {
  voices: {
    lead: tone('triangle', 0.5, { maxHarmonics: 3, attack: 0.09, decay: 0.3, sustain: 0.85, release: 0.25,
      vibrato: { depthCents: 30, rateHz: 4.5, delay: 0.2 } }),
    echo: tone('triangle', 0.3, { maxHarmonics: 3, attack: 0.09, sustain: 0.7, release: 0.25 }),
    arp: tone('saw', 0.06, { maxHarmonics: 4, decay: 0.3, sustain: 0, release: 0.15 }),
    keys: tone('triangle', 0.12, { maxHarmonics: 2, unisonCents: 6, attack: 0.25, decay: 0.6, sustain: 0.7, release: 0.5 }),
    bass: tone('triangle', 1.0, { maxHarmonics: 2, attack: 0.02, decay: 0.4, sustain: 0.5, release: 0.15 }),
  },
  drumLevels: { kick: 0.45, snare: 0.14, shaker: 0.6 },
  drumGain: 0.4,
  echo: { delaySteps: 4, gain: 0.16 },
  level: 0.8,
};
export const SLOW_DANCE_SCORE = stageSong('slow_dance', 66, BALLAD_BAND, {
  intro: {
    chords: ['Dmaj7', 'A7'],
    drums: 'k . . . . . . . . . . . z . . .',
    comp: 'x . . . . . . . x . . . . . . .',
    bass: 'root',
    arp: true,
  },
  theme: {
    chords: ['Dmaj7', 'Bm7', 'Gmaj7', 'A7', 'F#m7', 'Bm7', 'Em7', 'A7'],
    lead: [
      'F#5 - - - E5 - D5 - A5 - - - - - . .',
      'B5 - - - A5 - F#5 - D5 - - - - - . .',
      'G5 - A5 - B5 - D6 - C#6 - - - B5 - A5 -',
      'A5 - - - - - - - E5 - F#5 - G5 - - -',
      'A5 - - - G5 - F#5 - C#6 - - - - - . .',
      'D6 - - - C#6 - B5 - F#5 - - - - - . .',
      'G5 - F#5 - E5 - G5 - B5 - - - A5 - G5 -',
      'A5 - - - - - - - . . . . . . . .',
    ],
    feel: BALLAD,
  },
  answer: {
    chords: ['Gmaj7', 'A7', 'F#m7', 'Bm7', 'Em7', 'A7', 'Dmaj7 Bm7', 'Em7 A7'],
    lead: [
      'B5 - - - D6 - - - F#6 - - - E6 - D6 -',
      'C#6 - - - - - - - A5 - - - . . . .',
      'A5 - - - C#6 - - - E6 - - - D6 - C#6 -',
      'D6 - - - - - - - F#5 - - - . . . .',
      'G5 - - - B5 - - - E6 - - - D6 - B5 -',
      'C#6 - - - A5 - - - E5 - F#5 - G5 - - -',
      'F#5 - - - A5 - D6 - B5 - - - A5 - F#5 -',
      'E5 - - - - - - - G5 - F#5 - E5 - - -',
    ],
    feel: BALLAD,
  },
  hurry: { ...BALLAD, drums: 'k . z . s . z . k . z . s . z z', drumFill: 'k . z . s . z . k . s . s s s s', bass: 'walk' },
  ending: { chord: 'Dmaj7', lead: 'A5 - - - F#5 - - - D6 - - - - - - -' },
});

/**
 * Dinner (הפסקת אוכל): lazy café jazz in E♭, lightly swung, lots of space, 88 BPM. The band: a
 * muted-trumpet lead (a soft, buzzy saw), an electric-piano comp, an upright bass walking, and a
 * jazz kit (ride cymbal, brush on 2 and 4).
 */
const CAFE: Feel = {
  drums: 'kh . . h s h . h k h . h s h . h',
  drumFill: 'kh . . h s h . h k . s . s s s s',
  comp: 'x . . . . . x . . . . . x . . .',
  bass: 'walk',
  arp: false,
};
const JAZZ_BAND: Sound = {
  voices: {
    lead: tone('saw', 0.2, { maxHarmonics: 5, attack: 0.03, decay: 0.25, sustain: 0.65, release: 0.1,
      vibrato: { depthCents: 14, rateHz: 6, delay: 0.2 } }),
    echo: tone('saw', 0.09, { maxHarmonics: 4, attack: 0.03, sustain: 0.5 }),
    arp: tone('triangle', 0.14, { maxHarmonics: 3, decay: 0.12, sustain: 0, release: 0.04 }),
    keys: tone('triangle', 0.2, { maxHarmonics: 5, attack: 0.004, decay: 0.5, sustain: 0.2, release: 0.15 }),
    bass: tone('triangle', 1.05, { maxHarmonics: 5, attack: 0.004, decay: 0.25, sustain: 0.3, release: 0.06 }),
  },
  drumLevels: { kick: 0.35, snare: 0.15, hat: 0.3, openhat: 0.25 },
  drumGain: 0.4,
  echo: { delaySteps: 3, gain: 0.08 },
  swing: 0.45,
  level: 1.3,
};
export const DINNER_SCORE = stageSong('dinner', 88, JAZZ_BAND, {
  intro: {
    chords: ['Fm7', 'Bb7'],
    drums: 'kh . . h s h . h k h . h s h . h',
    drumFill: 'kh . . h s h . h k . s . s s s s',
    comp: 'x . . . . . x . . . . . x . . .',
    bass: 'walk',
    arp: false,
  },
  theme: {
    chords: ['Ebmaj7', 'Cm7', 'Fm7', 'Bb7', 'Gm7', 'C7', 'Fm7', 'Bb7'],
    lead: [
      'G5 - - . Bb5 . . . Eb6 - - . D6 . Bb5 .',
      'C6 - - - . . G5 . Bb5 . C6 . Eb6 - - .',
      'Ab5 - - . C6 . . . F6 - - . Eb6 . C6 .',
      'D6 - - - - - . . . . Bb5 . C6 . D6 .',
      'Bb5 - - . D6 . . . G6 - - . F6 . D6 .',
      'E6 - - - . . C6 . Bb5 . G5 . E5 - - .',
      'F5 . Ab5 . C6 . Eb6 . D6 - C6 . Ab5 - - .',
      'Bb5 - - - - - - - . . . . . . . .',
    ],
    feel: CAFE,
  },
  answer: {
    chords: ['Abmaj7', 'Bb7', 'Gm7', 'Cm7', 'Fm7', 'Bb7', 'Ebmaj7 Cm7', 'Fm7 Bb7'],
    lead: [
      'Eb6 - - . C6 . Ab5 . Eb5 - - . . . . .',
      'D6 - - . Bb5 . F5 . D5 - - . . . . .',
      'G5 . Bb5 . D6 . F6 . Eb6 - - . D6 . Bb5 .',
      'C6 - - - - - . . G5 . Bb5 . C6 . Eb6 .',
      'F6 - - . Eb6 . C6 . Ab5 - - . F5 . . .',
      'D6 . C6 . Bb5 . Ab5 . F5 - - . D5 . . .',
      'Eb5 . G5 . Bb5 . D6 . C6 - - . Eb6 - - .',
      'D6 - - . C6 . Bb5 . Ab5 - - . F5 - - .',
    ],
    feel: { ...CAFE, comp: '. . x . . . . . . . x . . . . .' },
  },
  hurry: { ...CAFE, drums: 'kh h s h s h k h kh h s h s h s h', drumFill: 'kh h s h s h k h k s s s s s s s', arp: true },
  ending: { chord: 'Ebmaj7', lead: 'G5 . Bb5 . Eb6 . . . G6 - - - - - - -' },
});

/**
 * Dancing 2 (ריקודים 2): a punchy minor riff in A, 128 BPM — the one stage in real chiptune. The
 * band: a bright square lead, saw stabs, a pulse bass bouncing on octaves, and a full kit (kick on
 * every beat, snare, closed and open hats).
 */
const PARTY: Feel = {
  drums: 'k . h h ks . h . k . h h ks . o h',
  drumFill: 'k . h h ks . h . k s . s s s s s',
  comp: 'x . . x . . x . x . . x . . x .',
  bass: 'octave',
  arp: false,
};
const CHIP_BAND: Sound = {
  voices: {
    lead: tone('pulse', 0.2, { duty: 0.25, maxHarmonics: 24, attack: 0.004, decay: 0.12, sustain: 0.6, release: 0.05,
      vibrato: { depthCents: 15, rateHz: 6.5, delay: 0.15 } }),
    echo: tone('pulse', 0.1, { duty: 0.125, maxHarmonics: 24, attack: 0.004, sustain: 0.5 }),
    arp: tone('pulse', 0.07, { duty: 0.125, maxHarmonics: 20, decay: 0.08, sustain: 0, release: 0.03 }),
    keys: tone('saw', 0.09, { maxHarmonics: 12, attack: 0.002, decay: 0.12, sustain: 0, release: 0.04 }),
    bass: tone('pulse', 0.45, { duty: 0.5, maxHarmonics: 10, attack: 0.003, decay: 0.12, sustain: 0.4, release: 0.04 }),
  },
  drumLevels: { kick: 0.75, snare: 0.4, hat: 0.35, openhat: 0.3 },
  drumGain: 0.5,
  echo: { delaySteps: 3, gain: 0.1 },
  level: 1.6,
};
export const DANCING2_SCORE = stageSong('dancing2', 128, CHIP_BAND, {
  intro: {
    chords: ['Am7', 'E7'],
    drums: 'k . . . k . . . k . . . k . . .',
    drumFill: 'k . . . k . . . k s . s s s s s',
    bass: 'octave',
    arp: true,
  },
  theme: {
    chords: ['Am7', 'D7', 'Am7', 'D7', 'Fmaj7', 'E7', 'Am7', 'E7'],
    lead: [
      'A5 . . C6 . A5 . E5 . G5 . A5 - - . .',
      'F#5 . . A5 . F#5 . D5 . E5 . F#5 - - . .',
      'A5 . . C6 . A5 . E5 . G5 . A5 . C6 . D6',
      'E6 - - . D6 . C6 . A5 - - . . . . .',
      'C6 . . A5 . C6 . E6 . D6 . C6 - - . .',
      'B5 . . G#5 . B5 . E6 . D6 . B5 - - . .',
      'A5 . C6 . E6 . A6 . G6 . E6 . C6 . A5 .',
      'G#5 - - . B5 - - . E6 - - . . . . .',
    ],
    feel: PARTY,
  },
  answer: {
    chords: ['Dm7', 'G7', 'Cmaj7', 'Am7', 'Dm7', 'E7', 'Am7 D7', 'E7'],
    lead: [
      'D6 . . F6 . D6 . A5 . C6 . D6 - - . .',
      'B5 . . D6 . B5 . G5 . A5 . B5 - - . .',
      'C6 . E6 . G6 . E6 . C6 . G5 . E5 . G5 .',
      'A5 - - . C6 . E6 . D6 - C6 - A5 - - .',
      'F5 . A5 . D6 . A5 . F6 - - . E6 . D6 .',
      'E6 . . D6 . B5 . G#5 . B5 . E6 - - . .',
      'A5 . C6 . E6 . C6 . F#5 . A5 . D6 . C6 .',
      'B5 - - . G#5 - - . E5 - - . E6 - - .',
    ],
    feel: { ...PARTY, arp: true },
  },
  hurry: { ...PARTY, drums: 'k h h h ks h h h k h h k ks h k h', drumFill: 'k h h h ks h h h k s s s s s s s', arp: true },
  ending: { chord: 'Am7', lead: 'E6 . C6 . A5 . . . A6 - - - - - - -' },
});

/** Every stage tune, by id. */
export const STAGE_SCORES: Record<string, SongScore> = {
  arrival: ARRIVAL_SCORE,
  ceremony: CEREMONY_SCORE,
  slow_dance: SLOW_DANCE_SCORE,
  dancing: DANCING_SCORE,
  dinner: DINNER_SCORE,
  dancing2: DANCING2_SCORE,
};

/** Seconds before a hall stage ends when its tune switches to the hurry. */
export const HURRY_SECONDS = 20;

/** Which tune a stage plays (the couple shoot shares the reception's). */
export function stageTune(phase: EventPhaseId): string {
  return phase === 'couple_shoot' ? 'arrival' : phase;
}

/**
 * What the music should play now: the stage's tune, and whether it is in its hurry. Only the hall
 * stages run on a clock (`phaseTimeLeft`), so only they hurry, in their last `HURRY_SECONDS`.
 */
export function musicCue(phase: EventPhaseId, timeLeftSec: number): { tune: string; hurry: boolean } {
  const hurry = isHallPhase(phase) && timeLeftSec > 0 && timeLeftSec <= HURRY_SECONDS;
  return { tune: stageTune(phase), hurry };
}
