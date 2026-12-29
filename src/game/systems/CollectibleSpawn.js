export function getCollectibleXForObstacle(obstacle, collectibleRadius) {
  const hazardApproachOffset = obstacle.hazardActive
    ? obstacle.hazardHitbox.radius + collectibleRadius + 8
    : 0;
  return obstacle.x + obstacle.width / 2 - hazardApproachOffset;
}
