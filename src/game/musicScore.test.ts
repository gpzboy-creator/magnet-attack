import test from 'node:test';
import { STAGE_SCORES } from './stageScores.ts';
import assert from 'node:assert/strict';
import {
  DANCING_SCORE,
  FANFARE,
  GAME_THEME,
  STEPS_PER_BAR,
  barTokens,
  midiToFrequency,
  noteNameToMidi,
  orderSeconds,
  parseChord,
  songEvents,
  walkingBass,
  type SongScore,
} from './musicScore.ts';

test('note names and frequencies', () => {
  assert.equal(noteNameToMidi('C4'), 60);
  assert.equal(noteNameToMidi('A4'), 69);
  assert.equal(noteNameToMidi('F#5'), 78);
  assert.equal(noteNameToMidi('Bb3'), 58);
  assert.ok(Number.isNaN(noteNameToMidi('H2')));
  assert.equal(midiToFrequency(69), 440);
  assert.deepEqual(parseChord('Am'), { root: 57, intervals: [0, 3, 7] });
  assert.equal(parseChord('Xm'), null);
});

for (const score of Object.values(STAGE_SCORES)) {
  test(`${score.id}: every bar is well formed`, () => {
    for (const [name, section] of Object.entries(score.sections)) {
      const where = `${score.id}/${name}`;
      for (const chordBar of section.chords) {
        for (const c of chordBar.split(/\s+/)) assert.ok(parseChord(c), `${where}: bad chord "${c}"`);
      }
      for (const drums of [section.drums, section.drumFill].filter(Boolean) as string[]) {
        const tokens = barTokens(drums);
        assert.equal(tokens.length, STEPS_PER_BAR, `${where}: drum bar must have 16 steps`);
        for (const t of tokens) assert.match(t, /^(\.|[koshwz]+)$/, `${where}: bad drum token "${t}"`);
      }
      if (section.lead) {
        assert.equal(section.lead.length, section.chords.length, `${where}: one lead bar per chord bar`);
        section.lead.forEach((bar, i) => {
          const tokens = barTokens(bar);
          assert.equal(tokens.length, STEPS_PER_BAR, `${where} bar ${i + 1}: 16 steps`);
          for (const t of tokens) {
            if (t === '-' || t === '.') continue;
            const midi = noteNameToMidi(t);
            assert.ok(midi >= 60 && midi <= 96, `${where} bar ${i + 1}: lead note "${t}" out of range`);
          }
        });
      }
    }
    for (const name of [...score.intro, ...score.loop]) assert.ok(score.sections[name], `missing section ${name}`);
  });

  test(`${score.id}: events stay inside the song and have positive lengths`, () => {
    const order = [...score.intro, ...score.loop];
    const end = orderSeconds(score, order);
    const events = songEvents(score, order);
    assert.ok(events.length > 0);
    for (const e of events) {
      assert.ok(e.start >= 0 && e.start < end, `event starts outside the song: ${e.start}`);
      assert.ok(e.duration > 0);
      if (e.voice !== 'drums') assert.ok(Number.isFinite(e.midi), `${e.voice} note without pitch`);
    }
    for (let i = 1; i < events.length; i++) assert.ok(events[i].start >= events[i - 1].start, 'sorted by time');
  });
}

test('dancing: woodblock on the bossa clave, kick on 1, and the loop is whole bars', () => {
  const order = [...DANCING_SCORE.intro, ...DANCING_SCORE.loop];
  const events = songEvents(DANCING_SCORE, order);
  const step = 60 / DANCING_SCORE.bpm / 4;
  const inBar = (e: { start: number }) => Math.round(e.start / step) % 16;
  const bars = order.reduce((n, s) => n + DANCING_SCORE.sections[s].chords.length, 0);
  // Bossa clave (3-3-4-3-3): steps 0, 3, 6, 10 and 13 of every loop bar.
  const loopEvents = songEvents(DANCING_SCORE, DANCING_SCORE.loop);
  const loopBars = DANCING_SCORE.loop.reduce((n, s) => n + DANCING_SCORE.sections[s].chords.length, 0);
  const clave = loopEvents.filter((e) => e.hit === 'block' && [0, 3, 6, 10, 13].includes(inBar(e)));
  const kicks = events.filter((e) => e.hit === 'kick' && inBar(e) === 0);
  assert.ok(clave.length >= loopBars * 5 - 4, 'a woodblock on (almost) every clave beat');
  assert.ok(kicks.length >= bars - 1, 'a kick on (almost) every downbeat');
  const barSeconds = (60 / DANCING_SCORE.bpm) * 4;
  assert.ok(Math.abs(orderSeconds(DANCING_SCORE, order) - bars * barSeconds) < 1e-9);
});

test('a held lead note (`-`) extends the note and the echo follows it', () => {
  const score: SongScore = {
    ...DANCING_SCORE,
    sections: {
      one: { chords: ['C'], lead: ['E5 - . G5 . . . . . . . . . . . .'], drums: '. . . . . . . . . . . . . . . .', arp: false, bass: 'root' },
    },
  };
  const events = songEvents(score, ['one']);
  const step = 60 / score.bpm / 4;
  const [first, second] = events.filter((e) => e.voice === 'lead');
  assert.equal(first.midi, noteNameToMidi('E5'));
  assert.ok(Math.abs(first.duration - 2 * step) < 1e-9, 'E5 - = two sixteenths');
  assert.ok(Math.abs(second.start - 3 * step) < 1e-9 && Math.abs(second.duration - step) < 1e-9);
  const echo = events.find((e) => e.voice === 'echo')!;
  assert.ok(Math.abs(echo.start - (first.start + score.echo.delaySteps * step)) < 1e-9);
  assert.ok(echo.velocity < 1);
});

test('walking bass: root, third, fifth, then a half step below the next chord', () => {
  // C3 = 48, the bass plays an octave down; the next chord A7 has its root on A2 = 45.
  assert.deepEqual(walkingBass('C', 'A7'), [36, 40, 43, 44]);
  // Two chords in a bar: root and fifth of the first, root of the second, approach to the next.
  assert.deepEqual(walkingBass('G7 C', 'C'), [43, 50, 36, 35]);
  // The hurry walks: one bass note per beat, at the hurry's faster tempo.
  const events = songEvents(DANCING_SCORE, ['hurry']);
  const step = 60 / DANCING_SCORE.bpm / 4 / (DANCING_SCORE.sections.hurry.tempo ?? 1);
  const firstBar = events.filter((e) => e.voice === 'bass' && e.start < 16 * step - 1e-9);
  assert.deepEqual(firstBar.map((e) => e.midi), [36, 40, 43, 44], 'one bass note per beat');
});

test('bossa bass: a long root on 1 and 3, a short fifth leading into each', () => {
  const events = songEvents(DANCING_SCORE, ['theme']);
  const step = 60 / DANCING_SCORE.bpm / 4;
  const firstBar = events.filter((e) => e.voice === 'bass' && e.start < 16 * step - 1e-9);
  assert.deepEqual(firstBar.map((e) => Math.round(e.start / step)), [0, 6, 8, 14]);
  // Cmaj7: C2 = 36 and its fifth G2 = 43.
  assert.deepEqual(firstBar.map((e) => e.midi), [36, 43, 36, 43]);
  assert.ok(firstBar[0].duration > firstBar[1].duration, 'the root rings, the fifth is short');
});

test('the hurry: a faster, busier version of the theme for the stage\'s last seconds', () => {
  const hurry = DANCING_SCORE.sections.hurry;
  assert.ok((hurry.tempo ?? 1) > 1, 'faster than the loop');
  const bars = hurry.chords.length;
  const loopBarSeconds = (60 / DANCING_SCORE.bpm) * 4;
  assert.ok(orderSeconds(DANCING_SCORE, ['hurry']) < bars * loopBarSeconds);
  const events = songEvents(DANCING_SCORE, ['hurry']);
  const hats = events.filter((e) => e.hit === 'hat').length;
  const loopHats = songEvents(DANCING_SCORE, ['theme']).filter((e) => e.hit === 'hat').length;
  assert.ok(hats / bars > loopHats / DANCING_SCORE.sections.theme.chords.length, 'busier hats');
  assert.ok(events.some((e) => e.voice === 'arp'), 'the arpeggio comes in');
});

test('bossa feel: straight shaker eighths and plucked guitar chords without the root', () => {
  const events = songEvents(DANCING_SCORE, ['theme']);
  const step = 60 / DANCING_SCORE.bpm / 4;
  const hatAt2 = events.find((e) => e.hit === 'shaker' && e.start > 1.5 * step && e.start < 3 * step)!;
  assert.ok(Math.abs(hatAt2.start - 2 * step) < 1e-9, 'the "and" is on time (bossa is straight)');
  const firstStab = events.filter((e) => e.voice === 'keys' && e.start < 1e-9).map((e) => e.midi);
  // Cmaj7 rootless in octave 4: E4 G4 B4.
  assert.deepEqual(firstStab, [64, 67, 71]);
});

test('every stage: opens with the wedding-march fanfare, carries the game theme, has a hurry', () => {
  // Fanfare rhythm: three short notes and a long one, all on one pitch.
  const first = barTokens(FANFARE.lead[0]).slice(0, 8);
  assert.deepEqual(first.slice(1, 4), [first[0], first[0], first[0]]);
  assert.deepEqual(first.slice(4, 7), ['-', '-', '-']);
  for (const score of Object.values(STAGE_SCORES)) {
    const intro = score.sections[score.intro[0]];
    assert.deepEqual(intro.lead, FANFARE.lead, `${score.id}: the intro is the fanfare`);
    const bars = Object.values(score.sections).flatMap((s) => s.lead ?? []);
    for (const themeBar of GAME_THEME.lead) {
      assert.ok(bars.includes(themeBar), `${score.id}: plays the theme bar "${themeBar}"`);
    }
    assert.ok(score.hurry && score.hurry.length > 0, `${score.id}: has a hurry for the last seconds`);
  }
});
