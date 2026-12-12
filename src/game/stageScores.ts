/**
 * The evening's soundtrack: one tune per stage, all arranged from the approved dancing tune (v12,
 * Shahar 12.12: the game theme as a soft bossa with an Animal Crossing flavour — whistle lead,
 * plucked guitar, bouncy bass, woodblock and shaker). Every stage keeps the same melody, the
 * wedding-march fanfare as its opening sting and the same hurry for its last seconds; what changes
 * is the tempo and the groove, so the whole evening is heard as one game.
 *
 * Also the pure rule for which tune plays when (`musicCue`); the Web Audio player lives in
 * `src/components/musicPlayer.ts`.
 */
import { isHallPhase, type EventPhaseId } from './eventPhases.ts';
import { BOSSA_FILL, BOSSA_GROOVE, COMP, DANCING_SCORE, type MusicSection, type SongScore } from './musicScore.ts';

/** The groove of one stage: drums, guitar comping, bass and whether the plucked arpeggio plays. */
interface Feel {
  drums: string;
  drumFill: string;
  comp?: string;
  bass: MusicSection['bass'];
  arp: boolean;
}

const BASE = DANCING_SCORE.sections;

/** The dancing tune's sections with another groove under the same melody and chords. */
function arrange(
  id: string,
  bpm: number,
  theme: Feel,
  answer: Feel,
  extra: Partial<Pick<SongScore, 'drumGain' | 'drumLevels' | 'echo'>> = {},
): SongScore {
  const withFeel = (section: MusicSection, feel: Feel): MusicSection => ({
    ...section,
    drums: feel.drums,
    drumFill: feel.drumFill,
    comp: feel.comp,
    bass: feel.bass,
    arp: feel.arp,
  });
  return {
    ...DANCING_SCORE,
    ...extra,
    id,
    bpm,
    sections: {
      ...BASE,
      theme: withFeel(BASE.theme, theme),
      answer: withFeel(BASE.answer, answer),
    },
  };
}

/** Reception and the couple shoot (קבלת פנים): an easy garden stroll, walking bass, 96 BPM. */
const STROLL: Feel = {
  drums: 'kz . z . wz . z . kz . z . wz . z .',
  drumFill: 'kz . z . wz . z . kz . w . w w w w',
  comp: '. . x . . . x . . . x . . . x .',
  bass: 'walk',
  arp: false,
};
export const ARRIVAL_SCORE = arrange('arrival', 96, STROLL, { ...STROLL, comp: COMP });

/** Ceremony (חופה): slow and festive, a harp-like plucked arpeggio, almost no drums, 76 BPM. */
const PROCESSION: Feel = {
  drums: 'k . . . . . . . z . . . . . . .',
  drumFill: 'k . . . . . . . w . w . w w w w',
  bass: 'root',
  arp: true,
};
export const CEREMONY_SCORE = arrange('ceremony', 76, PROCESSION, PROCESSION, { drumGain: 0.35 });

/** Slow dance (סלואו): a ballad, finger-picked guitar (the arpeggio), soft beats, 68 BPM. */
const BALLAD: Feel = {
  drums: 'k . . . z . . . k . . . wz . . .',
  drumFill: 'k . . . z . . . k . w . w w w w',
  bass: 'root',
  arp: true,
};
export const SLOW_DANCE_SCORE = arrange('slow_dance', 68, BALLAD, BALLAD, { drumGain: 0.4 });

/** Dinner (הפסקת אוכל): the calm bossa, slower and quieter, 90 BPM. */
const SUPPER: Feel = { drums: BOSSA_GROOVE, drumFill: BOSSA_FILL, comp: COMP, bass: 'bossa', arp: false };
export const DINNER_SCORE = arrange('dinner', 90, SUPPER, SUPPER, { drumGain: 0.35 });

/** Dancing 2 (ריקודים 2): the most energetic, a kick on every beat, octave bass, 126 BPM. */
const PARTY: Feel = {
  drums: 'kz . wz . kz . wz z kz . wz . kz w wz z',
  drumFill: 'kz . wz . kz . wz z kz w . w w w w w',
  comp: 'x . . x . . x . x . . x . . x .',
  bass: 'octave',
  arp: false,
};
export const DANCING2_SCORE = arrange('dancing2', 126, PARTY, { ...PARTY, arp: true });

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
