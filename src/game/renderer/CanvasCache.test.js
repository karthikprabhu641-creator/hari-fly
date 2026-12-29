import assert from 'node:assert/strict';
import test from 'node:test';
import { getCachedCanvas } from './CanvasCache.js';

class TestOffscreenCanvas {
  constructor(width, height) {
    this.width = width;
    this.height = height;
    this.context = {};
  }

  getContext() {
    return this.context;
  }
}

test('cached canvas draws once for a key and size', () => {
  const previousOffscreenCanvas = globalThis.OffscreenCanvas;
  globalThis.OffscreenCanvas = TestOffscreenCanvas;
  const cache = new Map();
  let drawCount = 0;
  const draw = (context) => {
    assert.ok(context);
    drawCount += 1;
  };

  try {
    const first = getCachedCanvas(cache, 'clouds', 384, 160, draw);
    const second = getCachedCanvas(cache, 'clouds', 384, 160, draw);

    assert.equal(first, second);
    assert.equal(drawCount, 1);
  } finally {
    if (previousOffscreenCanvas === undefined) {
      delete globalThis.OffscreenCanvas;
    } else {
      globalThis.OffscreenCanvas = previousOffscreenCanvas;
    }
  }
});

test('cached canvas recreates when its requested size changes', () => {
  const previousOffscreenCanvas = globalThis.OffscreenCanvas;
  globalThis.OffscreenCanvas = TestOffscreenCanvas;
  const cache = new Map();

  try {
    const first = getCachedCanvas(cache, 'layer', 20, 10, () => {});
    const resized = getCachedCanvas(cache, 'layer', 40, 10, () => {});

    assert.notEqual(first, resized);
    assert.equal(resized.width, 40);
  } finally {
    if (previousOffscreenCanvas === undefined) {
      delete globalThis.OffscreenCanvas;
    } else {
      globalThis.OffscreenCanvas = previousOffscreenCanvas;
    }
  }
});

test('cached canvas rejects invalid sizes', () => {
  assert.throws(
    () => getCachedCanvas(new Map(), 'invalid', 0, 10, () => {}),
    RangeError
  );
});
