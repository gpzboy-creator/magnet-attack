import test from 'node:test';
import assert from 'node:assert/strict';
import { SoundEngine } from './sound.ts';

/** A stand-in for the browser's AudioContext that starts suspended, as on a phone. */
function installFakeAudio() {
  const log = { created: 0, resumed: 0, silentStarts: 0 };
  class FakeCtx {
    state = 'suspended';
    currentTime = 0;
    destination = {};
    constructor() { log.created++; }
    resume() { log.resumed++; this.state = 'running'; return Promise.resolve(); }
    createBuffer() { return {}; }
    createBufferSource() { return { buffer: null, connect() {}, start() { log.silentStarts++; } }; }
  }
  (globalThis as unknown as { window: unknown }).window = { AudioContext: FakeCtx };
  return log;
}

test('unlock() starts the audio from a tap: creates, resumes and plays one silent sample', () => {
  const log = installFakeAudio();
  const s = new SoundEngine();
  assert.equal(s.unlock(), true);
  assert.equal(log.created, 1);
  assert.equal(log.resumed, 1);
  assert.equal(log.silentStarts, 1);
  s.unlock(); // later taps: same context, no extra silent sample
  assert.equal(log.created, 1);
  assert.equal(log.silentStarts, 1);
});

test('unlock() does nothing while muted', () => {
  const log = installFakeAudio();
  const s = new SoundEngine();
  s.muted = true;
  assert.equal(s.unlock(), false);
  assert.equal(log.created, 0);
});
