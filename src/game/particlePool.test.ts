import test from 'node:test';
import assert from 'node:assert/strict';
import { MAX_PARTICLES, createParticlePool } from './particlePool.ts';

test('particle pool: a burst lights that many particles, and the pool wraps round instead of growing', () => {
  const pool = createParticlePool(() => 0.5);
  pool.spawnParticles(10, 20, 5, '#f00');
  assert.equal(pool.particles.filter((p) => p.active).length, 5);
  assert.equal(pool.particles[0].x, 10);
  assert.equal(pool.particles[0].color, '#f00');
  pool.spawnPaperScraps(0, 0, MAX_PARTICLES);
  assert.equal(pool.particles.length, MAX_PARTICLES);
  assert.equal(pool.particles.filter((p) => p.active).length, MAX_PARTICLES);
  assert.equal(pool.particles[5].z, 32, 'the scraps reused the oldest particles');
});
