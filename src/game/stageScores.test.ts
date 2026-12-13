import test from 'node:test';
import assert from 'node:assert/strict';
import { EVENT_PHASES } from './eventPhases.ts';
import { FANFARE, GAME_THEME, orderSeconds, songEvents } from './musicScore.ts';
import { HURRY_SECONDS, STAGE_SCORES, musicCue, stageTune } from './stageScores.ts';

test('every stage of the evening has a tune (the couple shoot shares the reception\'s)', () => {
  for (const phase of EVENT_PHASES) {
    assert.ok(STAGE_SCORES[stageTune(phase.id)], `${phase.id} has a tune`);
  }
  assert.equal(stageTune('couple_shoot'), 'arrival');
});

test('stage tunes: each has its own melody and chords, the ceremony and the slow dance are the slowest, dancing 2 the fastest', () => {
  const bpm = (id: string) => STAGE_SCORES[id].bpm;
  assert.ok(bpm('slow_dance') < bpm('ceremony') && bpm('ceremony') < bpm('dinner'));
  assert.ok(bpm('dinner') < bpm('dancing') && bpm('dancing') < bpm('dancing2'));
  // Shahar 13.12: "the same music at another tempo" — no two stages share a melody bar or a chord row.
  const seen = new Map<string, string>();
  for (const score of Object.values(STAGE_SCORES)) {
    for (const part of ['theme', 'answer']) {
      const section = score.sections[part];
      for (const bar of section.lead ?? []) {
        const owner = seen.get(bar);
        assert.ok(!owner || owner === score.id, `${score.id} and ${owner} share the melody bar "${bar}"`);
        seen.set(bar, score.id);
      }
      const chords = `chords:${section.chords.join(' ')}`;
      assert.ok(!seen.has(chords) || seen.get(chords) === score.id, `${score.id} repeats ${seen.get(chords)}'s chords`);
      seen.set(chords, score.id);
    }
  }
  // Every loop is whole bars, so the player can repeat it seamlessly.
  for (const score of Object.values(STAGE_SCORES)) {
    const bars = score.loop.reduce((n, s) => n + score.sections[s].chords.length, 0);
    assert.ok(Math.abs(orderSeconds(score, score.loop) - (bars * 240) / score.bpm) < 1e-9, score.id);
  }
});

test('stage tunes: each has its own band, drums, opening and hurry (Shahar 13.12: "everything repeats")', () => {
  const scores = Object.values(STAGE_SCORES);
  for (const [i, a] of scores.entries()) {
    for (const b of scores.slice(i + 1)) {
      assert.notDeepEqual(a.voices.lead, b.voices.lead, `${a.id} and ${b.id} share a lead sound`);
      assert.notDeepEqual(a.voices.bass, b.voices.bass, `${a.id} and ${b.id} share a bass sound`);
      assert.notEqual(a.sections.theme.drums, b.sections.theme.drums, `${a.id} and ${b.id} share a groove`);
      assert.notDeepEqual(a.sections.hurry.lead, b.sections.hurry.lead, `${a.id} and ${b.id} share a hurry`);
    }
  }
  // The fanfare opens only the ceremony (the bride walks in) and the dancing (the couple enters).
  const withFanfare = scores.filter((s) => JSON.stringify(s.sections[s.intro[0]].lead) === JSON.stringify(FANFARE.lead));
  assert.deepEqual(withFanfare.map((s) => s.id).sort(), ['ceremony', 'dancing']);
  // Each hurry is its own theme, faster; only the dancing plays the game theme.
  for (const score of scores) {
    const hurry = score.sections.hurry;
    assert.ok((hurry.tempo ?? 1) > 1, `${score.id}: the hurry is faster`);
    assert.ok(hurry.lead!.every((bar) => score.sections.theme.lead!.includes(bar)), `${score.id}: the hurry is its own theme`);
    if (score.id === 'dancing') continue;
    const bars = Object.values(score.sections).flatMap((s) => s.lead ?? []);
    assert.ok(!GAME_THEME.lead.some((bar) => bars.includes(bar)), `${score.id}: plays the game theme`);
  }
});

test('dancing 2 is busier than dinner: more drum hits per bar', () => {
  const hitsPerBar = (id: string) => {
    const score = STAGE_SCORES[id];
    return songEvents(score, ['theme']).filter((e) => e.voice === 'drums').length / score.sections.theme.chords.length;
  };
  assert.ok(hitsPerBar('dancing2') > hitsPerBar('dinner'));
});

test('music cue: the hall stages hurry in their last seconds, the outside stages never do', () => {
  assert.deepEqual(musicCue('dancing', 60), { tune: 'dancing', hurry: false });
  assert.deepEqual(musicCue('dancing', HURRY_SECONDS), { tune: 'dancing', hurry: true });
  assert.deepEqual(musicCue('dinner', 3), { tune: 'dinner', hurry: true });
  assert.equal(musicCue('dancing', 0).hurry, false, 'the stage is over: the next tune takes over');
  assert.deepEqual(musicCue('ceremony', 5), { tune: 'ceremony', hurry: false });
  assert.deepEqual(musicCue('couple_shoot', 5), { tune: 'arrival', hurry: false });
});
