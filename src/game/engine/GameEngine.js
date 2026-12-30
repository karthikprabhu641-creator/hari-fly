/**
 * Master Game Engine
 * Central coordinator integrating simulation loop, state machine, rendering,
 * physics, audio, and input.
 * Exposes a subscription API for React UI so React NEVER re-renders per frame.
 */

import { GAME_CONFIG } from '../../config/gameConfig';
import { GAME_STATE } from '../state/GameState';
import { StateMachine } from '../state/StateMachine';
import { eventBus, GAME_EVENTS } from '../systems/EventBus';
import { ScoreSystem } from '../systems/ScoreSystem';
import { CollectibleManager } from '../systems/CollectibleManager';
import { InputManager } from '../systems/InputManager';
import { ParticleSystem } from '../systems/ParticleSystem';
import { PhysicsSystem } from '../physics/PhysicsSystem';
import { CollisionSystem } from '../collision/CollisionSystem';
import { Player } from '../player/Player';
import { PlayerRenderer } from '../player/PlayerRenderer';
import { ObstacleManager } from '../obstacles/ObstacleManager';
import { ParallaxBackground } from '../renderer/ParallaxBackground';
import { WeatherSystem } from '../renderer/WeatherSystem';
import { PowerUpManager } from '../powerups/PowerUpManager';
import { CanvasRenderer } from '../renderer/CanvasRenderer';
import {
  clampEnvironmentExposure,
  clampEnvironmentMaterialSettings,
  clampEnvironmentReflectionSettings,
  getDefaultEnvironmentMaterialSettings,
  getDefaultEnvironmentReflectionSettings,
} from '../renderer/GameEnvironmentRenderer';
import { Viewport } from './Viewport';
import { GameLoop } from './GameLoop';
import { assetManager } from '../../assets/AssetManager';
import { audioManager } from '../../audio/AudioManager';
import { getSelectedMapId, getMap, saveSelectedMap } from '../../config/mapConfig';
import { getSelectedGameModeId, GAME_MODES, saveSelectedGameMode } from '../../config/gameModeConfig';
import { isMobileDevice, isFullscreen, requestFullscreen } from '../../utils/device';
import { showToast } from '../../utils/toast';
import { vibrate } from '../../utils/haptics';
import { safeStorage } from '../../utils/storage';
import { getSelectedSkin, getSkinImage, SKINS, updateMissions } from '../../services/localProgressService';

const ENVIRONMENT_EXPOSURE_KEY = 'renderer.environmentExposure';
const ENVIRONMENT_MATERIAL_STORAGE_KEYS = {
  displacementScale: 'renderer.displacementScale',
  roughness: 'renderer.roughness',
  aoIntensity: 'renderer.aoIntensity',
};
const ENVIRONMENT_REFLECTION_STORAGE_KEYS = {
  enabled: 'renderer.wetReflectionEnabled',
  strength: 'renderer.wetReflectionStrength',
};

function getLogicalWidth(width, height) {
  if (width > height && height > 0) {
    return Math.round(GAME_CONFIG.VIEWPORT.HEIGHT * width / height);
  }
  return GAME_CONFIG.VIEWPORT.WIDTH;
}

export class GameEngine {
  constructor() {
    const initialWidth = typeof window !== 'undefined' ? window.innerWidth : GAME_CONFIG.VIEWPORT.WIDTH;
    const initialHeight = typeof window !== 'undefined' ? window.innerHeight : GAME_CONFIG.VIEWPORT.HEIGHT;
    const isLandscape = initialWidth > initialHeight;
    this.logicalWidth = getLogicalWidth(initialWidth, initialHeight);
    this.canvas = null;
    this.viewport = null;
    this.loop = null;
    this.environmentRenderer = null;
    this.environmentExposure = clampEnvironmentExposure(
      safeStorage.getNumber(ENVIRONMENT_EXPOSURE_KEY, 1)
    );
    const materialDefaults = getDefaultEnvironmentMaterialSettings();
    this.environmentMaterialSettings = clampEnvironmentMaterialSettings(
      Object.fromEntries(
        Object.entries(ENVIRONMENT_MATERIAL_STORAGE_KEYS).map(([setting, key]) => [
          setting,
          safeStorage.getNumber(key, materialDefaults[setting]),
        ])
      )
    );
    const reflectionDefaults = getDefaultEnvironmentReflectionSettings();
    this.environmentReflectionSettings = clampEnvironmentReflectionSettings({
      enabled: safeStorage.getBoolean(
        ENVIRONMENT_REFLECTION_STORAGE_KEYS.enabled,
        reflectionDefaults.enabled
      ),
      strength: safeStorage.getNumber(
        ENVIRONMENT_REFLECTION_STORAGE_KEYS.strength,
        reflectionDefaults.strength
      ),
    });

    // Subsystems
    this.fsm = new StateMachine(GAME_STATE.LOADING);
    this.scoreSystem = new ScoreSystem();
    this.particleSystem = new ParticleSystem();
    this.physicsSystem = new PhysicsSystem();
    this.collisionSystem = new CollisionSystem();
    this.weatherSystem = new WeatherSystem({ width: this.logicalWidth });
    this.weatherSystem.setReducedMotion(audioManager.reduceMotion);
    this.particleSystem.setReducedMotion(audioManager.reduceMotion);
    this.powerUpManager = new PowerUpManager({
      viewportWidth: this.logicalWidth,
      onChange: () => this.notifyUI(),
      onScoreMultiplierChange: (multiplier) => this.scoreSystem.setMultiplier(multiplier),
    });
    this.collectibleManager = new CollectibleManager({
      onChange: () => this.notifyUI(),
    });
    this.continuesUsed = 0;

    this.player = new Player({
      startX: isLandscape
        ? this.logicalWidth * 0.22
        : GAME_CONFIG.PLAYER.START_X,
    });
    this.playerRenderer = new PlayerRenderer({ assetId: 'player.selected' });
    this.parallaxBg = new ParallaxBackground({ width: this.logicalWidth });
    this.selectedMapId = getSelectedMapId();
    this.selectedGameModeId = getSelectedGameModeId();
    audioManager.setGameplayMusicOverride(getMap(this.selectedMapId).exclusiveTrackId || null);
    this.parallaxBg.setMap(this.selectedMapId);
    this.weatherSystem.setMap(this.selectedMapId);
    this.obstacleManager = new ObstacleManager({
      viewportWidth: this.logicalWidth,
      onScore: (obstacle) => this.handleScoreTrigger(obstacle),
      onSpawn: (obstacle) => this.collectibleManager.onObstacleSpawned(obstacle),
    });
    this.obstacleManager.setMap(this.selectedMapId);
    this.setGameMode(this.selectedGameModeId, false);

    this.inputManager = new InputManager({
      onFlap: () => this.handleFlapInput(),
      onPause: () => this.togglePause(),
    });

    this.canvasRenderer = null;
    this.uiListeners = new Set();
    this.unsubscribers = [];
    this.loadingProgress = 0;
    this.initialized = false;
    this.destroyed = false;
    this.eventListenersSetup = false;
  }

  /**
   * Initialize canvas binding, viewport, renderer, input listeners, and assets
   */
  async init(canvas) {
    if (this.destroyed) return;

    this.canvas = canvas;
    this.viewport = new Viewport(canvas, this.logicalWidth);
    this.canvasRenderer = new CanvasRenderer(
      this.viewport,
      this.playerRenderer,
      this.parallaxBg,
      this.weatherSystem,
      this.powerUpManager,
      this.collectibleManager
    );
    this.canvasRenderer.setScreenShakeEnabled(audioManager.screenShakeEnabled);

    // Attach input listeners to canvas
    this.inputManager.attach(canvas);

    // Setup internal event subscriptions only once
    if (!this.eventListenersSetup) {
      this.setupEventListeners();
    }

    // Setup Game Loop
    if (!this.loop) {
      this.loop = new GameLoop(
        (dt, now) => this.update(dt, now),
        () => this.render()
      );
      this.loop.onFrameTime = (rawDt) => {
        this.particleSystem.setFallbackEnabled(rawDt > 0.020);
        if (this.canvasRenderer) {
          this.canvasRenderer.setScreenShakeEnabled(
            audioManager.screenShakeEnabled && !audioManager.reduceMotion
          );
        }
      };
    }

    // Initial resize based on parent container
    const parent = canvas.parentElement || document.body;
    this.resize(parent.clientWidth, parent.clientHeight);

    if (!this.initialized) {
      this.initialized = true;
      const loadingStartedAt = performance.now();
      await assetManager.preload((progress) => {
        this.loadingProgress = progress;
        this.notifyUI();
      });
      if (this.destroyed) return;

      const selectedSkin = SKINS.find((skin) => skin.id === getSelectedSkin()) || SKINS[0];
      const selectedImage = await assetManager.registerImage('player.selected', getSkinImage(selectedSkin));
      if (this.destroyed) return;

      if (!selectedImage) this.playerRenderer.setAssetId('player.default');
      // 5-second cinematic flight intro sequence
      const INTRO_DURATION_MS = 5000;
      const remainingLoadingTime = Math.max(0, INTRO_DURATION_MS - (performance.now() - loadingStartedAt));
      if (remainingLoadingTime > 0 && this.fsm.is(GAME_STATE.LOADING)) {
        await new Promise((resolve) => {
          this._introResolve = resolve;
          this._introTimer = window.setTimeout(() => {
            this._introResolve = null;
            this._introTimer = null;
            resolve();
          }, remainingLoadingTime);
        });
      }

      if (this.destroyed) return;

      // Transition from LOADING to MAIN_MENU
      if (this.fsm.is(GAME_STATE.LOADING)) {
        this.fsm.transitionTo(GAME_STATE.MAIN_MENU);
        this.notifyUI();
      }
    } else {
      // Re-attached in existing state
      if (this.fsm.is(GAME_STATE.PLAYING) || this.fsm.is(GAME_STATE.GAME_OVER)) {
        this.loop.resume();
      }
      this.notifyUI();
    }
  }

  /**
   * Skip flight intro sequence immediately
   */
  skipIntro() {
    if (this._introTimer) {
      window.clearTimeout(this._introTimer);
      this._introTimer = null;
    }
    if (this._introResolve) {
      this._introResolve();
      this._introResolve = null;
    }
    if (this.fsm.is(GAME_STATE.LOADING)) {
      this.fsm.transitionTo(GAME_STATE.MAIN_MENU);
      this.notifyUI();
    }
  }

  setupEventListeners() {
    if (this.eventListenersSetup) return;
    this.eventListenersSetup = true;

    const applyMissionProgress = (progress) => {
      const { rewards } = updateMissions(progress);
      const reward = rewards.reduce((total, item) => ({
        coins: total.coins + item.coins,
        keys: total.keys + item.keys,
      }), { coins: 0, keys: 0 });

      if (reward.coins === 0 && reward.keys === 0) return;

      this.collectibleManager.addReward(reward);
      const rewardText = [
        reward.coins > 0 ? `${reward.coins} coins` : '',
        reward.keys > 0 ? `${reward.keys} ${reward.keys === 1 ? 'key' : 'keys'}` : '',
      ].filter(Boolean).join(' and ');
      showToast(`Daily mission reward: ${rewardText}`);
    };

    // 1. Collision Handler
    const unsubCollide = eventBus.on(GAME_EVENTS.PLAYER_COLLIDED, (data) => {
      if (!this.fsm.is(GAME_STATE.PLAYING)) return;

      if (this.powerUpManager.tryProtectCollision(data.source)) {
        this.canvasRenderer.triggerScreenShake(4, 0.12);
        return;
      }

      this.gameOverTime = performance.now();
      this.deathFreezeUntil = this.gameOverTime + 80;
      this.powerUpManager.reset();
      this.player.kill();
      audioManager.playHit();
      audioManager.playGameOver();
      if (audioManager.vibrationEnabled) vibrate(40);
      this.canvasRenderer.setScreenShakeEnabled(audioManager.screenShakeEnabled);
      this.canvasRenderer.triggerScreenShake();
      this.particleSystem.emitImpactBurst(data.point.x, data.point.y);

      this.fsm.transitionTo(GAME_STATE.GAME_OVER);
      if (this.gameOverUiTimer) window.clearTimeout(this.gameOverUiTimer);
      this.gameOverUiTimer = window.setTimeout(() => {
        this.gameOverUiTimer = null;
        if (this.fsm.is(GAME_STATE.GAME_OVER)) this.notifyUI();
      }, 500);
    });

    // 2. Flap VFX / Audio
    const unsubFlap = eventBus.on(GAME_EVENTS.PLAYER_FLAPPED, (data) => {
      audioManager.playFlap();
      this.particleSystem.emitFlapPuff(data.x, data.y);
    });

    // 3. Score VFX / Audio
    const unsubScore = eventBus.on(GAME_EVENTS.SCORE_INCREMENTED, (data) => {
      this.parallaxBg.setScore(data.score);
      audioManager.playScore();
      this.particleSystem.emitScoreSparkles(this.player.x, this.player.y);
      applyMissionProgress({ score: data.score });
      this.notifyUI();
    });

    const unsubCoin = eventBus.on(GAME_EVENTS.COIN_COLLECTED, (data) => {
      applyMissionProgress({ coinDelta: data.coinDelta });
    });

    const unsubKey = eventBus.on(GAME_EVENTS.KEY_COLLECTED, (data) => {
      applyMissionProgress({ keyDelta: data.keyDelta });
    });

    this.unsubscribers.push(unsubCollide, unsubFlap, unsubScore, unsubCoin, unsubKey);
  }

  handleFlapInput() {
    if (isMobileDevice() && !isFullscreen()) {
      requestFullscreen();
    }

    const currentState = this.fsm.getState();

    if (currentState === GAME_STATE.MAIN_MENU) {
      // First tap begins game immediately with a flap
      audioManager.unlock();
      audioManager.playMusic();
      this.continuesUsed = 0;
      this.collectibleManager.startNewRun();
      this.obstacleManager.startNewRun(this.player.x);
      this.fsm.transitionTo(GAME_STATE.PLAYING);
      this.loop.resume();
      this.player.flap();
      this.notifyUI();
      return;
    }

    if (currentState === GAME_STATE.PLAYING) {
      this.player.flap();
      return;
    }

    if (currentState === GAME_STATE.GAME_OVER) {
      // Allow restarting via tap / Space after a brief cooldown
      if (this.gameOverTime && performance.now() - this.gameOverTime > 450) {
        this.restart();
      }
      return;
    }

    if (currentState === GAME_STATE.PAUSED) {
      // Ignored during pause
      return;
    }
  }

  handleScoreTrigger(obstacle) {
    if (this.fsm.is(GAME_STATE.PLAYING)) {
      this.scoreSystem.increment();
      this.powerUpManager.onObstaclePassed(this.player.x, obstacle);
    }
  }

  togglePause() {
    if (this.fsm.is(GAME_STATE.PLAYING)) {
      this.fsm.transitionTo(GAME_STATE.PAUSED);
      this.loop.pause();
      audioManager.pauseMusic();
      this.notifyUI();
    } else if (this.fsm.is(GAME_STATE.PAUSED)) {
      this.fsm.transitionTo(GAME_STATE.PLAYING);
      this.loop.resume();
      audioManager.playMusic();
      this.notifyUI();
    }
  }

  resume() {
    if (this.fsm.is(GAME_STATE.PAUSED)) {
      this.fsm.transitionTo(GAME_STATE.PLAYING);
      this.loop.resume();
      audioManager.playMusic();
      this.notifyUI();
    }
  }

  restart() {
    if (this.gameOverUiTimer) {
      window.clearTimeout(this.gameOverUiTimer);
      this.gameOverUiTimer = null;
    }
    this.deathFreezeUntil = 0;
    // Complete reset of simulation without reloading webpage
    this.scoreSystem.reset();
    this.player.reset();
    this.obstacleManager.startNewRun(this.player.x);
    this.particleSystem.reset();
    this.parallaxBg.reset();
    this.powerUpManager.reset();
    this.collectibleManager.startNewRun();
    this.weatherSystem.reset();
    this.canvasRenderer.reset();
    this.continuesUsed = 0;

    this.loop.resume();
    audioManager.restartMusic();

    this.fsm.transitionTo(GAME_STATE.PLAYING);
    this.player.flap();
    this.notifyUI();
  }

  getContinueCost() {
    return this.continuesUsed * 2 + 1;
  }

  continueRun() {
    if (!this.fsm.is(GAME_STATE.GAME_OVER)) return false;
    if (this.gameOverUiTimer) {
      window.clearTimeout(this.gameOverUiTimer);
      this.gameOverUiTimer = null;
    }
    this.deathFreezeUntil = 0;
    if (!this.collectibleManager.spendKeys(this.getContinueCost())) return false;

    this.continuesUsed += 1;
    this.gameOverTime = 0;
    this.player.reset();
    this.obstacleManager.startNewRun(this.player.x);
    this.powerUpManager.reset();
    this.powerUpManager.grantCollisionGrace(GAME_CONFIG.CURRENCY.CONTINUE_PROTECTION_DURATION);
    this.collectibleManager.startNewRun();
    this.canvasRenderer.reset();
    this.fsm.transitionTo(GAME_STATE.PLAYING);
    this.loop.resume();
    audioManager.playMusic();
    this.player.flap();
    this.notifyUI();
    return true;
  }

  goToMenu() {
    if (this.gameOverUiTimer) {
      window.clearTimeout(this.gameOverUiTimer);
      this.gameOverUiTimer = null;
    }
    this.deathFreezeUntil = 0;
    // Keep all music silent while the main menu is visible.
    audioManager.pauseMusic();

    this.scoreSystem.reset();
    this.player.reset();
    this.obstacleManager.reset();
    this.particleSystem.reset();
    this.parallaxBg.reset();
    this.powerUpManager.reset();
    this.collectibleManager.reset();
    this.weatherSystem.reset();
    this.canvasRenderer.reset();
    this.continuesUsed = 0;

    this.loop.pause();
    this.fsm.transitionTo(GAME_STATE.MAIN_MENU);
    this.notifyUI();
  }

  setMap(mapId) {
    this.selectedMapId = saveSelectedMap(mapId);
    const map = getMap(this.selectedMapId);
    audioManager.setGameplayMusicOverride(map.exclusiveTrackId || null);
    if (typeof document !== 'undefined' && map) {
      document.documentElement.style.setProperty('--bg-0', map.backdrop[0]);
      document.documentElement.style.setProperty('--bg-1', map.backdrop[1]);
      document.documentElement.style.setProperty('--cyan', map.accent);
    }
    this.parallaxBg.setMap(this.selectedMapId);
    this.weatherSystem.setMap(this.selectedMapId);
    if (this.environmentRenderer) this.environmentRenderer.setMap(map);
    this.obstacleManager.setMap(this.selectedMapId);
    this.notifyUI();
  }

  setEnvironmentRenderer(renderer) {
    this.environmentRenderer = renderer;
    if (!renderer) return;
    renderer.setExposure(this.environmentExposure);
    renderer.setMaterialSettings(this.environmentMaterialSettings);
    renderer.setReflectionSettings(this.environmentReflectionSettings);
    renderer.setMap(getMap(this.selectedMapId));
  }

  setEnvironmentExposure(value) {
    this.environmentExposure = clampEnvironmentExposure(value);
    safeStorage.setNumber(ENVIRONMENT_EXPOSURE_KEY, this.environmentExposure);
    if (this.environmentRenderer) {
      this.environmentRenderer.setExposure(this.environmentExposure);
    }
    return this.environmentExposure;
  }

  getEnvironmentExposure() {
    return this.environmentExposure;
  }

  setEnvironmentMaterialSettings(settings) {
    this.environmentMaterialSettings = clampEnvironmentMaterialSettings({
      ...this.environmentMaterialSettings,
      ...settings,
    });
    Object.entries(ENVIRONMENT_MATERIAL_STORAGE_KEYS).forEach(([setting, key]) => {
      safeStorage.setNumber(key, this.environmentMaterialSettings[setting]);
    });
    if (this.environmentRenderer) {
      this.environmentRenderer.setMaterialSettings(this.environmentMaterialSettings);
    }
    return { ...this.environmentMaterialSettings };
  }

  getEnvironmentMaterialSettings() {
    return { ...this.environmentMaterialSettings };
  }

  setEnvironmentReflectionSettings(settings) {
    this.environmentReflectionSettings = clampEnvironmentReflectionSettings({
      ...this.environmentReflectionSettings,
      ...settings,
    });
    safeStorage.setBoolean(
      ENVIRONMENT_REFLECTION_STORAGE_KEYS.enabled,
      this.environmentReflectionSettings.enabled
    );
    safeStorage.setNumber(
      ENVIRONMENT_REFLECTION_STORAGE_KEYS.strength,
      this.environmentReflectionSettings.strength
    );
    if (this.environmentRenderer) {
      this.environmentRenderer.setReflectionSettings(this.environmentReflectionSettings);
    }
    return { ...this.environmentReflectionSettings };
  }

  getEnvironmentReflectionSettings() {
    return { ...this.environmentReflectionSettings };
  }

  setExternalSkyEnabled(enabled) {
    this.parallaxBg.setExternalSkyEnabled(enabled);
  }

  setGameMode(modeId, notify = true) {
    this.selectedGameModeId = saveSelectedGameMode(modeId);
    const mode = GAME_MODES.find((item) => item.id === this.selectedGameModeId);
    this.obstacleManager.setDifficulty(mode);
    if (notify) this.notifyUI();
  }

  claimLuckyReward({ coins = 0, keys = 0 }) {
    this.collectibleManager.addReward({ coins, keys });
    this.notifyUI();
  }

  spendCoins(amount) {
    const ok = this.collectibleManager.spendCoins(amount);
    if (ok) this.notifyUI();
    return ok;
  }

  spendKeys(amount) {
    const ok = this.collectibleManager.spendKeys(amount);
    if (ok) this.notifyUI();
    return ok;
  }

  update(dt, now = performance.now()) {
    const state = this.fsm.getState();
    if (state === GAME_STATE.LOADING) return;

    // 1. Update visual effects & particles (always active)
    this.canvasRenderer.updateVFX(dt);
    this.weatherSystem.setReducedMotion(audioManager.reduceMotion);
    this.particleSystem.setReducedMotion(audioManager.reduceMotion);
    if (!audioManager.reduceMotion) this.weatherSystem.update(dt);
    this.particleSystem.update(dt);
    this.player.updateAnimation(dt);

    if (state === GAME_STATE.MAIN_MENU) {
      // Gentle idle hover animation on main menu
      this.player.y = GAME_CONFIG.PLAYER.START_Y + Math.sin(now * 0.0035) * 8;
      this.player.hitbox.update(this.player.x, this.player.y);
      this.parallaxBg.update(dt, audioManager.reduceMotion ? 0 : GAME_CONFIG.OBSTACLES.SPEED * 0.5);
      return;
    }

    if (state === GAME_STATE.PLAYING) {
      const gameplayDt = dt * this.powerUpManager.getTimeScale();

      // 1. Physics
      this.physicsSystem.update(this.player, gameplayDt);

      // 2. Obstacles
      this.obstacleManager.update(gameplayDt, this.player.x);
      this.powerUpManager.update(gameplayDt, dt, this.player, this.obstacleManager.speed);
      this.collectibleManager.update(
        gameplayDt,
        this.player,
        this.obstacleManager.speed,
        this.powerUpManager.isCoinMagnetActive()
      );

      // 3. Parallax background
      this.parallaxBg.update(gameplayDt, audioManager.reduceMotion ? 0 : this.obstacleManager.speed);

      // 4. Collision check
      this.collisionSystem.checkCollisions(this.player, this.obstacleManager);
      return;
    }

    if (state === GAME_STATE.GAME_OVER) {
      if (this.deathFreezeUntil && now < this.deathFreezeUntil) {
        return;
      }
      // Fall down to ground after collision if not already at ground
      if (this.player.y < this.collisionSystem.groundY - this.player.hitbox.radius) {
        this.player.velocity += this.physicsSystem.gravity * dt;
        this.player.y += this.player.velocity * dt;
        this.player.rotation = GAME_CONFIG.PHYSICS.MAX_ROTATION;
      }
    }
  }

  render() {
    if (!this.canvasRenderer || this.fsm.is(GAME_STATE.LOADING)) return;
    this.canvasRenderer.render(
      this.player,
      this.obstacleManager,
      this.particleSystem
    );
  }

  resize(width, height) {
    if (width <= 0 || height <= 0) return;

    const nextLogicalWidth = getLogicalWidth(width, height);
    if (nextLogicalWidth !== this.logicalWidth) {
      const previousPlayerX = this.player.x;
      const nextPlayerX = width > height
        ? nextLogicalWidth * 0.22
        : GAME_CONFIG.PLAYER.START_X;
      const playerShift = nextPlayerX - previousPlayerX;

      this.logicalWidth = nextLogicalWidth;
      this.player.startX = nextPlayerX;
      this.player.x = nextPlayerX;
      this.player.hitbox.update(this.player.x, this.player.y);

      this.obstacleManager.setViewportWidth(nextLogicalWidth);
      this.obstacleManager.shiftActiveObstacles(playerShift);
      this.powerUpManager.viewportWidth = nextLogicalWidth;
      this.powerUpManager.shiftActivePowerUps(playerShift);
      this.collectibleManager.shiftActiveCollectibles(playerShift);
      this.parallaxBg.setWidth(nextLogicalWidth);
      this.weatherSystem.setWidth(nextLogicalWidth);
      if (this.viewport) this.viewport.logicalWidth = nextLogicalWidth;
    }

    if (this.viewport) {
      this.viewport.resize(width, height);
    }
    if (this.loop) {
      this.loop.requestRender();
    }
  }

  // React UI Observer
  subscribe(fn) {
    this.uiListeners.add(fn);
    // Initial emission
    fn(this.getUIState());
    return () => this.uiListeners.delete(fn);
  }

  notifyUI() {
    const uiState = this.getUIState();
    this.uiListeners.forEach((fn) => {
      try {
        fn(uiState);
      } catch (err) {
        console.error('[GameEngine] UI Listener error:', err);
      }
    });
  }

  getUIState() {
    return {
      gameState: this.fsm.getState(),
      selectedMapId: this.selectedMapId,
      selectedGameModeId: this.selectedGameModeId,
      loadingProgress: this.loadingProgress,
      score: this.scoreSystem.getScore(),
      bestScore: this.scoreSystem.getBestScore(),
      isNewBest: this.scoreSystem.isHighScoreBroken(),
      powerUps: this.powerUpManager.getUiState(),
      ...this.collectibleManager.getWallet(),
      nextContinueCost: this.getContinueCost(),
    };
  }

  detachCanvas() {
    if (this.loop) {
      this.loop.stop();
    }
    if (this.inputManager) {
      this.inputManager.detach();
    }
  }

  destroy() {
    if (this.destroyed) return;
    this.destroyed = true;

    if (this._introTimer) {
      window.clearTimeout(this._introTimer);
      this._introTimer = null;
    }
    if (this._introResolve) {
      this._introResolve();
      this._introResolve = null;
    }
    if (this.gameOverUiTimer) {
      window.clearTimeout(this.gameOverUiTimer);
      this.gameOverUiTimer = null;
    }
    this.detachCanvas();
    audioManager.pauseMusic();
    this.unsubscribers.splice(0).forEach((unsub) => unsub());
    this.uiListeners.clear();
    this.eventListenersSetup = false;
  }
}
