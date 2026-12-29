/**
 * Lightweight canvas weather layer.
 * Rain starts active and transitions are controlled, infrequent, and pooled.
 */

import { GAME_CONFIG } from '../../config/gameConfig';
import { randomRange } from '../../utils/math';
import { DEFAULT_MAP_ID, getMap } from '../../config/mapConfig';

export class WeatherSystem {
  constructor(options = {}) {
    this.width = options.width || GAME_CONFIG.VIEWPORT.WIDTH;
    this.height = GAME_CONFIG.VIEWPORT.HEIGHT;
    this.groundY = this.height - GAME_CONFIG.WORLD.GROUND_HEIGHT;
    this.weatherTime = 0;
    this.fogOffset = 0;
    this.reducedMotion = false;
    this.rainDrops = Array.from(
      { length: GAME_CONFIG.WEATHER.RAIN_PARTICLE_COUNT },
      () => this.createRainDrop(true)
    );
    this.weatherTimer = 0;
    this.transitionTime = 1;
    this.map = getMap(DEFAULT_MAP_ID);
    this.profile = this.map.atmosphere;
    this.hasRain = this.map.weather.includes('rain');
    this.hasSnow = this.map.weather.includes('snow');
    this.hasFog = this.map.weather.includes('fog');
    this.rainCount = Math.round(this.rainDrops.length * this.profile.rainDensity);
    this.snowSlowCount = Math.round(28 * this.profile.snowDensity);
    this.snowFastCount = Math.round(18 * this.profile.snowDensity);
    this.particleCount = this.profile.particleCount;
    this.rainActive = this.hasRain;
    this.previousRainActive = this.rainActive;
    this.transitionDuration = 1;
    this.lightningTimer = 0;
    this.snowSlow = Array.from({ length: 28 }, () => this.createSnowflake(true, 0.35));
    this.snowFast = Array.from({ length: 18 }, () => this.createSnowflake(true, 0.9));
    this.atmosphereParticles = Array.from(
      { length: 24 },
      () => this.createAtmosphereParticle(true)
    );
    this.gustTimer = 7 + Math.random() * 5;
    this.gustRemaining = 0;
    this.gustStrength = 0;
    this.fogGradient = null;
  }

  setWidth(width) {
    if (!Number.isFinite(width) || width <= 0 || width === this.width) return;
    this.width = width;
    for (let i = 0; i < this.rainDrops.length; i++) {
      this.rainDrops[i].x = randomRange(0, width);
    }
    for (let i = 0; i < this.snowSlow.length; i++) {
      this.snowSlow[i].x = randomRange(0, width);
    }
    for (let i = 0; i < this.snowFast.length; i++) {
      this.snowFast[i].x = randomRange(0, width);
    }
    for (let i = 0; i < this.atmosphereParticles.length; i++) {
      this.atmosphereParticles[i].x = randomRange(0, width);
    }
    this.fogGradient = null;
  }

  createSnowflake(randomizeY = false, depth = 0.5) {
    return {
      x: randomRange(0, this.width),
      y: randomizeY ? randomRange(0, this.height) : -8,
      depth,
      phase: randomRange(0, Math.PI * 2),
      radius: randomRange(1, 2.5) * (0.55 + depth * 0.65),
      speed: randomRange(24, 58) * (0.55 + depth * 0.7),
      drift: randomRange(-16, 16),
    };
  }

  resetSnowflake(flake) {
    flake.x = randomRange(0, this.width);
    flake.y = -8;
    flake.phase = randomRange(0, Math.PI * 2);
    flake.radius = randomRange(1, 2.5) * (0.55 + flake.depth * 0.65);
    flake.speed = randomRange(24, 58) * (0.55 + flake.depth * 0.7);
    flake.drift = randomRange(-16, 16);
  }

  createAtmosphereParticle(randomizeY = false) {
    const depth = randomRange(0.2, 1);
    return {
      x: randomRange(0, this.width),
      y: randomizeY ? randomRange(0, this.groundY) : -8,
      depth,
      phase: randomRange(0, Math.PI * 2),
      size: randomRange(0.7, 1.8) * (0.55 + depth * 0.7),
      speed: randomRange(5, 16) * (0.4 + depth),
      drift: randomRange(-9, 9),
    };
  }

  resetAtmosphereParticle(particle, randomizeY = false) {
    particle.depth = randomRange(0.2, 1);
    particle.x = randomRange(0, this.width);
    particle.y = randomizeY
      ? this.groundY * randomRange(0.15, 0.92)
      : (this.profile.particleType === 'bubble' || this.profile.particleType === 'ember'
        ? this.groundY + 4
        : -8);
    particle.phase = randomRange(0, Math.PI * 2);
    particle.size = randomRange(0.7, 1.8) * (0.55 + particle.depth * 0.7);
    particle.speed = randomRange(5, 16) * (0.4 + particle.depth);
    particle.drift = randomRange(-9, 9);
  }

  setMap(mapId) {
    this.map = getMap(mapId);
    this.profile = this.map.atmosphere;
    this.hasRain = this.map.weather.includes('rain');
    this.hasSnow = this.map.weather.includes('snow');
    this.hasFog = this.map.weather.includes('fog');
    this.rainCount = Math.round(this.rainDrops.length * this.profile.rainDensity);
    this.snowSlowCount = Math.round(this.snowSlow.length * this.profile.snowDensity);
    this.snowFastCount = Math.round(this.snowFast.length * this.profile.snowDensity);
    this.particleCount = this.profile.particleCount;
    this.previousRainActive = this.hasRain;
    this.rainActive = this.previousRainActive;
    this.transitionTime = this.transitionDuration;
    this.weatherTimer = 0;
    this.weatherTime = 0;
    this.fogOffset = 0;
    this.fogGradient = null;
    for (let i = 0; i < this.rainDrops.length; i++) {
      this.resetRainDrop(this.rainDrops[i], true);
    }
    for (let i = 0; i < this.snowSlow.length; i++) {
      this.resetSnowflake(this.snowSlow[i]);
      this.snowSlow[i].y = randomRange(0, this.height);
    }
    for (let i = 0; i < this.snowFast.length; i++) {
      this.resetSnowflake(this.snowFast[i]);
      this.snowFast[i].y = randomRange(0, this.height);
    }
    for (let i = 0; i < this.atmosphereParticles.length; i++) {
      this.resetAtmosphereParticle(this.atmosphereParticles[i], true);
    }
  }

  setReducedMotion(enabled) {
    this.reducedMotion = Boolean(enabled);
  }

  resetRainDrop(drop, randomizeY = false) {
    drop.x = randomRange(-this.width * 0.1, this.width);
    drop.y = randomizeY
      ? randomRange(0, this.groundY)
      : randomRange(-40, -8);
    drop.depth = randomRange(0.15, 1);
    drop.length = randomRange(8, 16) * (0.55 + drop.depth * 0.65);
    drop.speed = randomRange(360, 520) * (0.5 + drop.depth * 0.6);
  }

  createRainDrop(randomizeY = false) {
    const depth = randomRange(0.15, 1);
    return {
      x: randomRange(-this.width * 0.1, this.width),
      y: randomizeY ? randomRange(0, this.groundY) : -20,
      depth,
      length: randomRange(8, 16) * (0.55 + depth * 0.65),
      speed: randomRange(360, 520) * (0.5 + depth * 0.6),
    };
  }

  update(dt) {
    this.weatherTime += dt;
    this.fogOffset = (this.fogOffset + dt * 7) % Math.max(1, this.width * 1.5);

    if (this.gustRemaining > 0) {
      this.gustRemaining = Math.max(0, this.gustRemaining - dt);
      if (this.gustRemaining === 0) this.gustStrength = 0;
    } else {
      this.gustTimer -= dt;
      if (this.gustTimer <= 0) {
        this.gustRemaining = randomRange(1, 2);
        this.gustStrength = randomRange(38, 72);
        this.gustTimer = randomRange(8, 14);
      }
    }

    this.weatherTimer += dt;
    if (this.weatherTimer >= GAME_CONFIG.WEATHER.WEATHER_CHANGE_INTERVAL) {
      this.weatherTimer = 0;
      this.previousRainActive = this.rainActive;
      this.rainActive = this.hasRain && Math.random() < GAME_CONFIG.WEATHER.RAIN_CHANCE;
      this.transitionTime = 0;
    }

    this.transitionTime = Math.min(
      this.transitionDuration,
      this.transitionTime + dt
    );

    const wind = GAME_CONFIG.WEATHER.WIND;
    if (this.hasRain) {
      for (let i = 0; i < this.rainCount; i++) {
        const drop = this.rainDrops[i];
        drop.x += (wind + this.gustStrength * 0.2) * (0.35 + drop.depth * 0.75) * dt;
        drop.y += drop.speed * dt;
        if (drop.y > this.groundY + drop.length || drop.x > this.width + 12) {
          this.resetRainDrop(drop);
        }
      }
    }

    if (this.hasSnow) {
      for (let i = 0; i < this.snowSlowCount; i++) {
        const flake = this.snowSlow[i];
        const sway = Math.sin(this.weatherTime * 0.9 + flake.phase) * 5 * flake.depth;
        flake.x += (flake.drift * 0.32 + wind * 0.1 + this.gustStrength * 0.28 + sway) * dt;
        flake.y += flake.speed * 0.72 * dt;
        if (flake.y > this.height || flake.x < -8 || flake.x > this.width + 8) {
          this.resetSnowflake(flake);
        }
      }
      for (let i = 0; i < this.snowFastCount; i++) {
        const flake = this.snowFast[i];
        const sway = Math.sin(this.weatherTime * 1.25 + flake.phase) * 9 * flake.depth;
        flake.x += (flake.drift * 0.45 + wind * 0.16 + this.gustStrength * 0.55 + sway) * dt;
        flake.y += flake.speed * 1.28 * dt;
        if (flake.y > this.height || flake.x < -8 || flake.x > this.width + 8) {
          this.resetSnowflake(flake);
        }
      }
    }

    for (let i = 0; i < this.particleCount; i++) {
      const particle = this.atmosphereParticles[i];
      const sway = Math.sin(this.weatherTime * 0.7 + particle.phase) * 3 * particle.depth;
      particle.x += (particle.drift + sway + wind * 0.12 * particle.depth) * dt;
      const rises = this.profile.particleType === 'bubble' || this.profile.particleType === 'ember';
      particle.y += particle.speed * particle.depth * (rises ? -0.7 : 0.18) * dt;
      if (
        particle.y < -8 ||
        particle.y > this.groundY + 8 ||
        particle.x < -8 ||
        particle.x > this.width + 8
      ) {
        this.resetAtmosphereParticle(particle);
      }
    }

    if (this.lightningTimer > 0) {
      this.lightningTimer = Math.max(0, this.lightningTimer - dt);
    }
  }

  getRainAlpha() {
    const progress = Math.min(1, this.transitionTime / this.transitionDuration);
    const easedProgress = progress * progress * (3 - 2 * progress);
    const from = this.previousRainActive ? 1 : 0;
    const to = this.rainActive ? 1 : 0;
    return from + (to - from) * easedProgress;
  }

  render(ctx) {
    if (this.hasFog && this.profile.fogOpacity > 0) {
      if (!this.fogGradient) {
        const [red, green, blue] = this.profile.fogColor;
        this.fogGradient = ctx.createLinearGradient(0, this.groundY * 0.52, 0, this.groundY);
        this.fogGradient.addColorStop(0, `rgba(${red}, ${green}, ${blue}, 0)`);
        this.fogGradient.addColorStop(1, `rgba(${red}, ${green}, ${blue}, ${this.profile.fogOpacity})`);
      }
      ctx.fillStyle = this.fogGradient;
      ctx.fillRect(0, 0, this.width, this.groundY);

      if (!this.reducedMotion) {
        const [red, green, blue] = this.profile.fogColor;
        const bandWidth = this.width * 0.76;
        ctx.save();
        ctx.fillStyle = `rgba(${red}, ${green}, ${blue}, 0.24)`;
        ctx.globalAlpha = this.profile.fogOpacity * 0.65;
        for (let band = 0; band < 2; band += 1) {
          const x = ((this.fogOffset + band * this.width * 0.76) % (this.width + bandWidth)) - bandWidth;
          const top = this.groundY * (0.76 + band * 0.035) +
            Math.sin(this.weatherTime * 0.18 + band) * 5;
          ctx.beginPath();
          ctx.moveTo(x, this.groundY);
          ctx.lineTo(x, top + 18);
          ctx.bezierCurveTo(
            x + bandWidth * 0.24, top - 4,
            x + bandWidth * 0.68, top + 26,
            x + bandWidth, top + 8
          );
          ctx.lineTo(x + bandWidth, this.groundY);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
      }
    }

    if (this.reducedMotion) return;

    const rainAlpha = this.hasRain ? this.getRainAlpha() : 0;
    if (rainAlpha > 0 && this.rainCount > 0) {
      ctx.save();
      ctx.strokeStyle = this.profile.rainColor;
      ctx.lineCap = 'round';
      const windSkew = GAME_CONFIG.WEATHER.WIND * 0.04;
      for (let bucket = 0; bucket < 3; bucket += 1) {
        ctx.lineWidth = 0.65 + bucket * 0.3;
        ctx.globalAlpha = (0.18 + bucket * 0.1) * rainAlpha;
        ctx.beginPath();
        for (let i = 0; i < this.rainCount; i += 1) {
          const drop = this.rainDrops[i];
          if (Math.min(2, Math.floor(drop.depth * 3)) !== bucket) continue;
          ctx.moveTo(drop.x, drop.y);
          ctx.lineTo(
            drop.x - windSkew * (0.45 + drop.depth),
            drop.y + drop.length
          );
        }
        ctx.stroke();
      }
      ctx.restore();
    }

    if (this.hasSnow) {
      ctx.save();
      ctx.fillStyle = this.profile.snowColor;
      ctx.globalAlpha = 0.44;
      ctx.beginPath();
      for (let i = 0; i < this.snowSlowCount; i++) {
        const flake = this.snowSlow[i];
        ctx.moveTo(flake.x + flake.radius, flake.y);
        ctx.arc(flake.x, flake.y, flake.radius, 0, Math.PI * 2);
      }
      ctx.fill();

      ctx.globalAlpha = 0.88;
      ctx.beginPath();
      for (let i = 0; i < this.snowFastCount; i++) {
        const flake = this.snowFast[i];
        const r = flake.radius * 1.55;
        ctx.moveTo(flake.x + r, flake.y);
        ctx.arc(flake.x, flake.y, r, 0, Math.PI * 2);
      }
      ctx.fill();
      ctx.restore();
    }

    if (this.particleCount > 0) {
      ctx.save();
      ctx.fillStyle = this.profile.particleColor;
      ctx.strokeStyle = this.profile.particleColor;
      for (let bucket = 0; bucket < 3; bucket += 1) {
        ctx.globalAlpha = 0.2 + bucket * 0.13;
        ctx.lineWidth = 0.7 + bucket * 0.35;
        ctx.beginPath();
        for (let i = 0; i < this.particleCount; i += 1) {
          const particle = this.atmosphereParticles[i];
          if (Math.min(2, Math.floor(particle.depth * 3)) !== bucket) continue;
          if (this.profile.particleType === 'bubble') {
            ctx.moveTo(particle.x + particle.size, particle.y);
            ctx.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2);
          } else {
            ctx.ellipse(
              particle.x,
              particle.y,
              particle.size * (this.profile.particleType === 'dust' ? 1.8 : 1),
              particle.size,
              Math.sin(particle.phase) * 0.35,
              0,
              Math.PI * 2
            );
          }
        }
        if (this.profile.particleType === 'bubble') ctx.stroke();
        else ctx.fill();
      }
      ctx.restore();
    }
  }

  reset() {
    this.weatherTime = 0;
    this.fogOffset = 0;
    this.weatherTimer = 0;
    this.transitionTime = this.transitionDuration;
    this.rainActive = this.map.weather.includes('rain');
    this.previousRainActive = this.rainActive;
    this.lightningTimer = 0;
    this.gustTimer = 7 + Math.random() * 5;
    this.gustRemaining = 0;
    this.gustStrength = 0;
    for (let i = 0; i < this.rainDrops.length; i++) {
      this.resetRainDrop(this.rainDrops[i], true);
    }
    for (let i = 0; i < this.snowSlow.length; i++) {
      this.resetSnowflake(this.snowSlow[i]);
      this.snowSlow[i].y = randomRange(0, this.height);
    }
    for (let i = 0; i < this.snowFast.length; i++) {
      this.resetSnowflake(this.snowFast[i]);
      this.snowFast[i].y = randomRange(0, this.height);
    }
    for (let i = 0; i < this.atmosphereParticles.length; i++) {
      this.resetAtmosphereParticle(this.atmosphereParticles[i], true);
    }
  }
}
