/**
 * Centralized Game Loop
 * Driven by requestAnimationFrame with clamped delta-time.
 * Manages lifecycle: start, pause, resume, stop, and clean RAF cancellation.
 */

import { GAME_CONFIG } from '../../config/gameConfig';

export class GameLoop {
  constructor(updateFn, renderFn) {
    this.updateFn = updateFn;
    this.renderFn = renderFn;
    this.onFrameTime = null;

    this.rafId = null;
    this.lastTime = 0;
    this.frameInterval = 1000 / GAME_CONFIG.ENGINE.TARGET_FPS;
    this.isRunning = false;
    this.isPaused = false;

    this.maxDelta = GAME_CONFIG.ENGINE.MAX_DELTA_TIME; // Clamp at 80ms
    this.boundTick = this.tick.bind(this);
  }

  start() {
    if (this.isRunning) return;
    this.isRunning = true;
    this.isPaused = false;
    this.lastTime = performance.now();
    this.rafId = requestAnimationFrame(this.boundTick);
  }

  pause() {
    if (!this.isRunning || this.isPaused) return;
    this.isPaused = true;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.renderFn();
  }

  resume() {
    if (!this.isRunning) {
      this.start();
      return;
    }
    if (!this.isPaused) return;
    this.isPaused = false;
    this.lastTime = performance.now(); // Reset time to prevent delta jump on resume
    this.rafId = requestAnimationFrame(this.boundTick);
  }

  requestRender() {
    if (this.isPaused) {
      this.renderFn();
    }
  }

  stop() {
    this.isRunning = false;
    this.isPaused = false;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  tick(currentTime) {
    if (!this.isRunning || this.isPaused) {
      this.rafId = null;
      return;
    }

    // Schedule next frame immediately
    this.rafId = requestAnimationFrame(this.boundTick);

    // Delta-time in seconds
    const elapsed = currentTime - this.lastTime;
    if (elapsed < this.frameInterval * 0.9) return;

    let rawDt = elapsed / 1000;
    if (this.onFrameTime) this.onFrameTime(rawDt);
    let dt = rawDt;
    this.lastTime = currentTime;

    // Safety clamp: protects against huge delta after tab switch, app backgrounding, or lag spikes
    if (dt > this.maxDelta) {
      dt = this.maxDelta;
    }

    // 1. Simulation Step
    this.updateFn(dt, currentTime);

    // 2. Render Step
    this.renderFn();
  }
}
