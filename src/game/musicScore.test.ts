import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DANCING_SCORE,
  STAGE_SCORES,
  STEPS_PER_BAR,
  barTokens,
  midiToFrequency,
  noteNameToMidi,
  orderSeconds,
  parseChord,
  songEvents,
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
        for (const t of tokens) assert.match(t, /^(\.|[koshdt]+)$/, `${where}: bad drum token "${t}"`);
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

test('dancing: danceable, a (soft) kick on every beat, loop of whole bars', () => {
  assert.ok(DANCING_SCORE.bpm >= 120);
  const order = DANCING_SCORE.loop;
  const kicks = songEvents(DANCING_SCORE, order).filter((e) => e.hit === 'kick');
  const bars = order.reduce((n, s) => n + DANCING_SCORE.sections[s].chords.length, 0);
  assert.ok(kicks.length >= bars * 4 - 2, 'a kick on (almost) every beat');
  const barSeconds = (60 / DANCING_SCORE.bpm) * 4;
  assert.ok(Math.abs(orderSeconds(DANCING_SCORE, order) - bars * barSeconds) < 1e-9);
});

test('a held lead note (`-`) extends the note and the echo follows it', () => {
  const events = songEvents(DANCING_SCORE, ['verse']);
  const step = 60 / DANCING_SCORE.bpm / 4;
  const first = events.find((e) => e.voice === 'lead')!;
  assert.equal(first.midi, noteNameToMidi('E5'));
  assert.ok(Math.abs(first.duration - 2 * step) < 1e-9, 'E5 - = two sixteenths');
  const echo = events.find((e) => e.voice === 'echo')!;
  assert.ok(Math.abs(echo.start - (first.start + DANCING_SCORE.echo.delaySteps * step)) < 1e-9);
  assert.ok(echo.velocity < 1);
});

test('baladi bass follows the dums and drum levels scale the hits', () => {
  const events = songEvents(DANCING_SCORE, ['intro']);
  const step = 60 / DANCING_SCORE.bpm / 4;
  const firstBarBass = events.filter((e) => e.voice === 'bass' && e.start < 16 * step - 1e-9);
  assert.deepEqual(firstBarBass.map((e) => Math.round(e.start / step)), [0, 2, 8, 11, 14]);
  const kick = events.find((e) => e.hit === 'kick')!;
  assert.equal(kick.velocity, DANCING_SCORE.drumLevels?.kick);
  assert.ok(events.some((e) => e.hit === 'dum') && events.some((e) => e.hit === 'tek'));
});
