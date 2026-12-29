export function getCachedCanvas(cache, key, width, height, draw) {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
    throw new RangeError('Cached canvas dimensions must be positive finite numbers.');
  }
  if (typeof draw !== 'function') {
    throw new TypeError('Cached canvas renderer must be a function.');
  }

  const pixelWidth = Math.ceil(width);
  const pixelHeight = Math.ceil(height);
  const cachedCanvas = cache.get(key);
  if (
    cachedCanvas &&
    cachedCanvas.width === pixelWidth &&
    cachedCanvas.height === pixelHeight
  ) {
    return cachedCanvas;
  }

  let canvas;
  if (typeof OffscreenCanvas !== 'undefined') {
    canvas = new OffscreenCanvas(pixelWidth, pixelHeight);
  } else if (typeof document !== 'undefined') {
    canvas = document.createElement('canvas');
    canvas.width = pixelWidth;
    canvas.height = pixelHeight;
  } else {
    return null;
  }

  const context = canvas.getContext('2d');
  if (!context) return null;

  draw(context, canvas);
  cache.set(key, canvas);
  return canvas;
}
