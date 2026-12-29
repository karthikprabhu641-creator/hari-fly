import assert from 'node:assert/strict';
import test from 'node:test';
import { getCollectibleXForObstacle } from './CollectibleSpawn.js';

const obstacle = { x: 100, width: 68 };

test('collectibles on hazardous obstacles spawn on the approach side', () => {
  const x = getCollectibleXForObstacle({
    ...obstacle,
    hazardActive: true,
    hazardHitbox: { radius: 12 },
  }, 16);

  assert.equal(x, 98);
});

test('collectibles without a hazard stay centered in the gap', () => {
  const x = getCollectibleXForObstacle({ ...obstacle, hazardActive: false }, 16);

  assert.equal(x, 134);
});
