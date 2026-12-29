const GAP_PATTERNS = [
  [0, -18, 18, 0],
  [0, 34, -34, 34],
  [0, 14, 28, 42],
  [0, -14, -28, -42],
];

const MAX_PATTERN_OFFSET = 42;
const MAX_ANCHOR_SHIFT = 24;

export function createGapPatternAnchor(minCenter, maxCenter, randomValue, previousCenter = null) {
  const availableOffset = Math.min(
    MAX_PATTERN_OFFSET,
    Math.max(0, (maxCenter - minCenter) / 2)
  );
  const anchorMin = minCenter + availableOffset;
  const anchorMax = maxCenter - availableOffset;
  const randomAnchor = anchorMin + (anchorMax - anchorMin) * randomValue;
  if (previousCenter === null) return randomAnchor;

  const nearestAnchorMin = Math.max(anchorMin, previousCenter - MAX_ANCHOR_SHIFT);
  const nearestAnchorMax = Math.min(anchorMax, previousCenter + MAX_ANCHOR_SHIFT);
  return Math.max(nearestAnchorMin, Math.min(nearestAnchorMax, randomAnchor));
}

export function getPatternedGapCenter(spawnIndex, anchor, minCenter, maxCenter) {
  const patternIndex = Math.floor(spawnIndex / 4) % GAP_PATTERNS.length;
  const stepIndex = spawnIndex % 4;
  const center = anchor + GAP_PATTERNS[patternIndex][stepIndex];
  return Math.max(minCenter, Math.min(maxCenter, center));
}
