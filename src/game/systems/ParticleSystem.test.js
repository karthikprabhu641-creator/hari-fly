import assert from 'node:assert/strict';
import test from 'node:test';
import { ParticleSystem } from './ParticleSystem.js';

test('reduced motion clears existing particles and suppresses new emissions', () => {
  const particles = new ParticleSystem();
  particles.emitFlapPuff(20, 30);
  assert.ok(particles.pool.some((particle) => particle.active));

  particles.setReducedMotion(true);
  assert.ok(particles.pool.every((particle) => !particle.active));
  particles.emitScoreSparkles(20, 30);
  particles.emitImpactBurst(20, 30);
  assert.ok(particles.pool.every((particle) => !particle.active));

  particles.setReducedMotion(false);
  particles.emitFlapPuff(20, 30);
  assert.ok(particles.pool.some((particle) => particle.active));
});
