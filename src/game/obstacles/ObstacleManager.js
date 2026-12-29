/**
 * Obstacle Manager
 * Manages object pooling, timed spawning, scrolling, score triggers, and recycling.
 * Zero object allocations during gameplay.
 */

import { GAME_CONFIG } from '../../config/gameConfig';
import { createGapPatternAnchor, getPatternedGapCenter } from './ObstaclePatterns';
import { Obstacle } from './Obstacle';

export class ObstacleManager {
  constructor(options = {}) {
    this.onScore = options.onScore || (() => {});
    this.onSpawn = options.onSpawn || (() => {});
    this.viewportWidth = options.viewportWidth || GAME_CONFIG.VIEWPORT.WIDTH;
    this.poolSize = GAME_CONFIG.OBSTACLES.MAX_POOL_SIZE;
    this.pool = Array.from({ length: this.poolSize }, () => new Obstacle());

    this.spawnInterval = GAME_CONFIG.OBSTACLES.SPAWN_INTERVAL;
    this.speed = GAME_CONFIG.OBSTACLES.SPEED;
    this.gapSize = GAME_CONFIG.OBSTACLES.GAP_SIZE;
    this.spawnTimer = 0;
    this.spawnIndex = 0;
    this.patternAnchor = null;
    this.lastGapCenter = null;
    this.isEnabled = true;

    this.groundY = GAME_CONFIG.VIEWPORT.HEIGHT - GAME_CONFIG.WORLD.GROUND_HEIGHT;
    this.mapId = 'skyland';
  }

  getActiveObstacles() {
    return this.pool.filter((obs) => obs.active);
  }

  setViewportWidth(width) {
    this.viewportWidth = width;
  }

  shiftActiveObstacles(deltaX) {
    if (!deltaX) return;
    for (let i = 0; i < this.poolSize; i++) {
      const obstacle = this.pool[i];
      if (!obstacle.active) continue;
      obstacle.x += deltaX;
      obstacle.updateHitboxes();
    }
  }

  getAvailableObstacle() {
    for (let i = 0; i < this.poolSize; i++) {
      if (!this.pool[i].active) {
        return this.pool[i];
      }
    }
    return null;
  }

  spawn(x = this.viewportWidth + 20) {
    const obstacle = this.getAvailableObstacle();
    if (!obstacle) return;

    const gapSize = this.gapSize;
    const minBottom = 80;
    const minCenter = GAME_CONFIG.OBSTACLES.MIN_TOP_HEIGHT + gapSize / 2;
    const maxCenter = this.groundY - minBottom - gapSize / 2;
    if (this.spawnIndex % 4 === 0) {
      this.patternAnchor = createGapPatternAnchor(
        minCenter,
        maxCenter,
        Math.random(),
        this.lastGapCenter
      );
    }
    const gapCenter = getPatternedGapCenter(
      this.spawnIndex,
      this.patternAnchor,
      minCenter,
      maxCenter
    );
    obstacle.init(x, gapCenter - gapSize / 2, gapSize, this.mapId, this.spawnIndex);
    this.lastGapCenter = gapCenter;
    this.spawnIndex += 1;
    this.onSpawn(obstacle);
  }

  startNewRun(playerX) {
    this.reset();
    if (this.viewportWidth <= GAME_CONFIG.VIEWPORT.WIDTH) return;

    const rightEdge = this.viewportWidth + 20;
    const spacing = this.speed * this.spawnInterval;
    const obstacleCount = Math.min(
      this.poolSize,
      Math.max(2, Math.round((rightEdge - playerX - spacing) / spacing) + 1)
    );

    for (let index = 0; index < obstacleCount; index += 1) {
      this.spawn(rightEdge - (obstacleCount - index - 1) * spacing);
    }
  }

  update(dt, playerX) {
    if (!this.isEnabled) return;

    // 1. Spawning countdown
    this.spawnTimer += dt;
    if (this.spawnTimer >= this.spawnInterval) {
      this.spawnTimer = 0;
      this.spawn();
    }

    // 2. Update all active obstacles
    for (let i = 0; i < this.poolSize; i++) {
      const obs = this.pool[i];
      if (!obs.active) continue;

      obs.update(dt, this.speed);

      // Score check: player passed through the pipe center
      if (!obs.passed && playerX > obs.x + obs.width / 2) {
        obs.passed = true;
        this.onScore(obs);
      }

      // Recycle when offscreen left
      if (obs.x + obs.width < -10) {
        obs.active = false;
      }
    }
  }

  render(ctx) {
    for (let i = 0; i < this.poolSize; i++) {
      if (this.pool[i].active) {
        this.pool[i].render(ctx);
      }
    }
  }

  setDifficulty({ obstacleSpeed, gapSize, spawnInterval }) {
    this.speed = obstacleSpeed;
    this.gapSize = gapSize;
    this.spawnInterval = spawnInterval;
    this.reset();
  }

  setMap(mapId) {
    this.mapId = mapId;
  }

  reset() {
    this.spawnTimer = 0;
    this.spawnIndex = 0;
    this.patternAnchor = null;
    this.lastGapCenter = null;
    for (let i = 0; i < this.poolSize; i++) {
      this.pool[i].active = false;
      this.pool[i].passed = false;
    }
  }
}
