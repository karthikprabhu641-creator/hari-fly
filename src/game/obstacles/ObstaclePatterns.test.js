import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createGapPatternAnchor,
  getPatternedGapCenter,
} from './ObstaclePatterns.js';

test('gap patterns produce a bounded weave across each four-obstacle set', () => {
  const anchor = createGapPatternAnchor(100, 500, 0.5);
  const centers = Array.from({ length: 4 }, (_, index) =>
    getPatternedGapCenter(index, anchor, 100, 500)
  );

  assert.deepEqual(centers, [300, 282, 318, 300]);
  assert.ok(centers.every((center) => center >= 100 && center <= 500));
});

test('gap patterns shift toward alternating and rising routes on later sets', () => {
  const anchor = createGapPatternAnchor(100, 500, 0.5);
  const alternating = Array.from({ length: 4 }, (_, index) =>
    getPatternedGapCenter(index + 4, anchor, 100, 500)
  );
  const rising = Array.from({ length: 4 }, (_, index) =>
    getPatternedGapCenter(index + 8, anchor, 100, 500)
  );

  assert.deepEqual(alternating, [300, 334, 266, 334]);
  assert.deepEqual(rising, [300, 314, 328, 342]);
});

test('new pattern anchors stay close to the previous gap center', () => {
  const anchor = createGapPatternAnchor(100, 500, 0, 300);
  const nextCenter = getPatternedGapCenter(4, anchor, 100, 500);

  assert.equal(nextCenter, 276);
  assert.ok(Math.abs(nextCenter - 300) <= 24);
});
