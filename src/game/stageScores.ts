/**
 * The evening's soundtrack: one tune per stage, in the sound of the approved dancing tune (v12,
 * Shahar 12.12: a soft bossa with an Animal Crossing flavour — whistle lead, plucked guitar,
 * bouncy bass, woodblock and shaker). Shahar 13.12 on the first set: "the same music at another
 * tempo" — so every stage now has its own melody, chords, key and groove. What they share is the
 * wedding-march fanfare that opens each stage and the hurry for a hall stage's last seconds,
 * which is always the game theme (the dancing tune's melody), so the clock running out always
 * sounds the same.
 *
 * Also the pure rule for which tune plays when (`musicCue`); the Web Audio player lives in
 * `src/components/musicPlayer.ts`.
 */
import { isHallPhase, type EventPhaseId } from './eventPhases.ts';
import { BOSSA_FILL, BOSSA_GROOVE, COMP, DANCING_SCORE, type MusicSection, type SongScore } from './musicScore.ts';

/** The groove of one part: drums, guitar comping, bass and whether the plucked arpeggio plays. */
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

const BASE = DANCING_SCORE.sections;

/** A stage tune: fanfare, its own A and B parts (looped), the shared hurry, its own last chord. */
function stageSong(
  id: string,
  bpm: number,
  parts: { theme: Part; answer: Part; ending: { chord: string; lead: string } },
  extra: Partial<Pick<SongScore, 'drumGain' | 'drumLevels' | 'echo' | 'swing'>> = {},
): SongScore {
  const part = ({ chords, lead, feel }: Part): MusicSection => ({ chords, lead, ...feel });
  return {
    ...DANCING_SCORE,
    ...extra,
    id,
    bpm,
    sections: {
      intro: BASE.intro,
      theme: part(parts.theme),
      answer: part(parts.answer),
      hurry: BASE.hurry,
      ending: { ...BASE.ending, chords: [parts.ending.chord], lead: [parts.ending.lead] },
    },
  };
}

/** Reception and the couple shoot (קבלת פנים): a cheerful garden stroll in F, walking bass, 100 BPM. */
const STROLL: Feel = {
  drums: 'kz . z . wz . z . kz . z . wz . z .',
  drumFill: 'kz . z . wz . z . kz . w . w w w w',
  comp: '. . x . . . x . . . x . . . x .',
  bass: 'walk',
  arp: false,
};
export const ARRIVAL_SCORE = stageSong('arrival', 100, {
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
    feel: { ...STROLL, comp: COMP },
  },
  ending: { chord: 'F', lead: 'C6 . A5 . F5 . . . F6 - - - - - - -' },
});

/** Ceremony (חופה): a slow, stately hymn in G with long notes, a harp-like arpeggio, 72 BPM. */
const PROCESSION: Feel = {
  drums: 'k . . . . . . . z . . . . . . .',
  drumFill: 'k . . . . . . . w . w . w w w w',
  bass: 'root',
  arp: true,
};
export const CEREMONY_SCORE = stageSong('ceremony', 72, {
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
  ending: { chord: 'G', lead: 'D6 - - - B5 - - - G5 - - - - - - -' },
}, { drumGain: 0.35 });

/** Slow dance (סלואו): a tender ballad in D, finger-picked guitar (the arpeggio), 66 BPM. */
const BALLAD: Feel = {
  drums: 'k . . . z . . . k . . . wz . . .',
  drumFill: 'k . . . z . . . k . w . w w w w',
  bass: 'root',
  arp: true,
};
export const SLOW_DANCE_SCORE = stageSong('slow_dance', 66, {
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
  ending: { chord: 'Dmaj7', lead: 'A5 - - - F#5 - - - D6 - - - - - - -' },
}, { drumGain: 0.4, echo: { delaySteps: 4, gain: 0.16 } });

/** Dinner (הפסקת אוכל): lazy café jazz in E♭, lightly swung, lots of space, 88 BPM. */
const CAFE: Feel = {
  drums: 'kz . z w z . z . kz . z . z w z .',
  drumFill: 'kz . z w z . z . kz . w . w w w w',
  comp: 'x . . . . . x . . . . . x . . .',
  bass: 'walk',
  arp: false,
};
export const DINNER_SCORE = stageSong('dinner', 88, {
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
    feel: { ...CAFE, drums: BOSSA_GROOVE, drumFill: BOSSA_FILL, bass: 'bossa' },
  },
  ending: { chord: 'Ebmaj7', lead: 'G5 . Bb5 . Eb6 . . . G6 - - - - - - -' },
}, { drumGain: 0.35, swing: 0.45 });

/** Dancing 2 (ריקודים 2): a punchy minor riff in A, kick on every beat, octave bass, 128 BPM. */
const PARTY: Feel = {
  drums: 'kz . wz . kz . wz z kz . wz . kz w wz z',
  drumFill: 'kz . wz . kz . wz z kz w . w w w w w',
  comp: 'x . . x . . x . x . . x . . x .',
  bass: 'octave',
  arp: false,
};
export const DANCING2_SCORE = stageSong('dancing2', 128, {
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
