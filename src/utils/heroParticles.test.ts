import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DEFAULT_PARTICLE_COUNT,
  FOREGROUND_DEPTH_THRESHOLD,
  MAX_PARTICLE_COUNT,
  MIN_PARTICLE_COUNT,
  PARTICLE_COLORS,
  clampParticleCount,
  createHeroParticle,
  getParticleOpacity,
  stepHeroParticles,
  syncParticleCount,
} from './heroParticles';

test('particle invariants hold across radius, depth, color, and alpha bounds', () => {
  const samples = Array.from({ length: 120 }, () => createHeroParticle(1440, 900));
  for (const p of samples) {
    assert.ok(p.radius >= 0.6 && p.radius <= 2.1, `radius out of range: ${p.radius}`);
    assert.ok(p.depth >= 0.2 && p.depth <= 1.0, `depth out of range: ${p.depth}`);
    assert.ok(PARTICLE_COLORS.includes(p.color as (typeof PARTICLE_COLORS)[number]));
    const opacity = getParticleOpacity(p);
    assert.ok(opacity >= 0.08 && opacity <= 1.0);
    if (p.depth > FOREGROUND_DEPTH_THRESHOLD) {
      assert.ok(p.baseAlpha >= 0.55);
    }
  }
});

test('syncParticleCount dynamically adds and trims particles cleanly within [40, 1000]', () => {
  assert.equal(clampParticleCount(10), MIN_PARTICLE_COUNT);
  assert.equal(clampParticleCount(1500), MAX_PARTICLE_COUNT);
  assert.equal(clampParticleCount(Number.NaN), DEFAULT_PARTICLE_COUNT);

  const initial = syncParticleCount([], DEFAULT_PARTICLE_COUNT, 1200, 800);
  assert.equal(initial.length, 140);
  const firstRef = initial[0];

  const grown = syncParticleCount(initial, 1000, 1200, 800);
  assert.equal(grown.length, 1000);
  assert.equal(grown[0], firstRef, 'existing particles stay intact when count increases');

  const shrunk = syncParticleCount(grown, 40, 1200, 800);
  assert.equal(shrunk.length, 40);
  assert.equal(shrunk[0], firstRef, 'remaining particles stay intact when count decreases');
});

test('stepHeroParticles drifts organically, wraps edges, and repels particles within 100px of cursor', () => {
  const pNear = createHeroParticle(1000, 800);
  pNear.x = 540;
  pNear.y = 400;
  pNear.vx = 0;
  pNear.vy = 0;

  const pOutside = createHeroParticle(1000, 800);
  pOutside.x = 620; // 120px away (> 100px radius)
  pOutside.y = 400;
  pOutside.vx = 0;
  pOutside.vy = 0;

  const pointer = { x: 500, y: 400, active: true };
  stepHeroParticles([pNear, pOutside], 1000, 800, pointer, 1);

  // Near particle (40px away) must be pushed right (+x) away from cursor at x=500
  assert.ok(pNear.vx > 0.2, `expected strong outward push on near particle, got vx=${pNear.vx}`);
  assert.ok(pNear.x > 540);

  // Outside particle (120px away, beyond 100px radius) should stay gently drifting without repulsion impulse
  assert.ok(Math.abs(pOutside.vx) < 0.08);

  // Edge wrapping check
  const pEdge = createHeroParticle(1000, 800);
  pEdge.x = 1008;
  pEdge.vx = 1;
  pEdge.y = -8;
  pEdge.vy = -1;
  stepHeroParticles([pEdge], 1000, 800, { x: 0, y: 0, active: false }, 1);
  assert.ok(pEdge.x < 100, 'wrapped smoothly from right edge to left');
  assert.ok(pEdge.y > 700, 'wrapped smoothly from top edge to bottom');
});
