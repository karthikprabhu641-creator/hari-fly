/**
 * Parallax Background System
 * Multi-layer 2D canvas renderer:
 * Atmospheric sky and map lighting, clouds, cached distant/midground scenery,
 * map details, then the foreground and scrolling ground plane.
 */

import { GAME_CONFIG } from '../../config/gameConfig';
import { ENVIRONMENTS, EnvironmentSystem } from '../environment/EnvironmentSystem';
import { DEFAULT_MAP_ID, getMap } from '../../config/mapConfig';
import { AmbientLifeRenderer } from './AmbientLifeRenderer';
import { getCachedCanvas } from './CanvasCache';
import { assetManager } from '../../assets/AssetManager';

const CLOUD_TEMPLATES = [
  { x: -104, y: 78, w: 274, h: 88, speed: 0.38 },
  { x: 108, y: 158, w: 316, h: 102, speed: 0.56 },
  { x: 302, y: 58, w: 246, h: 82, speed: 0.74 },
];

const DEFAULT_CLOUD_STYLE = {
  highlight: [255, 255, 255],
  body: [238, 248, 255],
  shadow: [151, 185, 207],
  opacity: 0.68,
  widthScale: 1,
  heightScale: 1,
  yOffset: 0,
  speedScale: 1,
};

const STAR_TEMPLATES = [
  { x: 34, y: 78, r: 1.2 },
  { x: 86, y: 142, r: 0.9 },
  { x: 145, y: 62, r: 1.1 },
  { x: 207, y: 118, r: 0.8 },
  { x: 258, y: 50, r: 1.3 },
  { x: 342, y: 92, r: 1 },
  { x: 370, y: 164, r: 0.8 },
];

const SCENERY_STYLES = {
  skyland: { far: '#7199ad', middle: '#78a989', foreground: '#356d5a', motif: 'island' },
  'sunset-valley': {
    far: '#70476d',
    middle: '#b25668',
    foreground: '#75464f',
    motif: 'mesa',
    profile: 'mesa',
  },
  'night-city': { far: '#121d38', middle: '#222d4d', foreground: '#11172c', motif: 'city' },
  snowfall: { far: '#789cb4', middle: '#a9cad9', foreground: '#5d8298', motif: 'pine' },
  jungle: { far: '#244c55', middle: '#326f50', foreground: '#174b3a', motif: 'jungle' },
  desert: { far: '#ae765f', middle: '#d49b5b', foreground: '#87513a', motif: 'cactus' },
  ocean: { far: '#17647d', middle: '#178b88', foreground: '#075565', motif: 'coral' },
  volcano: { far: '#4b303c', middle: '#793d43', foreground: '#36242c', motif: 'volcano' },
  christmas: { far: '#536f8b', middle: '#b5cfdf', foreground: '#285847', motif: 'pine' },
};

const SCENERY_PROFILES = {
  far: [
    [0, 180], [0.1, 105], [0.19, 151], [0.35, 54], [0.48, 127],
    [0.62, 68], [0.76, 144], [0.9, 88], [1, 180],
  ],
  mid: [
    [0, 110], [0.12, 72], [0.25, 86], [0.39, 43], [0.52, 74],
    [0.67, 55], [0.82, 88], [1, 110],
  ],
  mesaFar: [
    [0, 180], [0.08, 131], [0.26, 131], [0.31, 82], [0.52, 82],
    [0.58, 143], [0.75, 143], [0.82, 59], [0.94, 59], [1, 180],
  ],
  mesaMid: [
    [0, 110], [0.13, 74], [0.3, 74], [0.38, 48], [0.57, 48],
    [0.64, 83], [0.82, 83], [0.9, 60], [1, 110],
  ],
};

export class ParallaxBackground {
  constructor(options = {}) {
    this.width = options.width || GAME_CONFIG.VIEWPORT.WIDTH;
    this.height = GAME_CONFIG.VIEWPORT.HEIGHT;
    this.groundHeight = GAME_CONFIG.WORLD.GROUND_HEIGHT;
    this.groundY = this.height - this.groundHeight;

    this.cloudOffset = 0;
    this.farOffset = 0;
    this.midOffset = 0;
    this.nearOffset = 0;
    this.mountainOffset = 0;
    this.groundOffset = 0;
    this.causticPhase = 0;
    this.environmentSystem = new EnvironmentSystem();
    this.ambientLife = new AmbientLifeRenderer();
    this.map = getMap(DEFAULT_MAP_ID);
    this.externalSkyEnabled = false;
    this._skyGradients = new Map();
    this._groundGradients = new Map();
    this._tintGradients = new Map();
    this._lightingGradients = new Map();
    this._cloudSprites = new Map();
    this._scenerySprites = new Map();
    this._moonHaloGrad = null;
    this._moonBodyGrad = null;

    this.clouds = [];
    this.stars = [];
    this.setWidth(this.width);
  }

  setWidth(width) {
    if (!Number.isFinite(width) || width <= 0 || width === this.width && this.clouds.length) return;
    this.width = width;
    this._moonHaloGrad = null;
    this._moonBodyGrad = null;
    this._lightingGradients.clear();
    const repeats = Math.ceil(width / GAME_CONFIG.VIEWPORT.WIDTH);
    this.clouds = [];
    this.stars = [];
    for (let repeat = 0; repeat < repeats; repeat++) {
      const offset = repeat * GAME_CONFIG.VIEWPORT.WIDTH;
      for (let i = 0; i < CLOUD_TEMPLATES.length; i++) {
        const cloud = CLOUD_TEMPLATES[i];
        this.clouds.push({ ...cloud, x: cloud.x + offset });
      }
      for (let i = 0; i < STAR_TEMPLATES.length; i++) {
        const star = STAR_TEMPLATES[i];
        this.stars.push({ ...star, x: star.x + offset });
      }
    }
  }

  update(dt, speed) {
    this.environmentSystem.update(dt);
    this.ambientLife.update(dt);

    // Parallax scroll updates
    this.cloudOffset = (this.cloudOffset + speed * GAME_CONFIG.WORLD.PARALLAX_CLOUDS * dt) % this.width;
    this.farOffset = (this.farOffset + speed * GAME_CONFIG.WORLD.PARALLAX_FAR * dt) % this.width;
    this.midOffset = (this.midOffset + speed * GAME_CONFIG.WORLD.PARALLAX_MID * dt) % this.width;
    this.nearOffset = (this.nearOffset + speed * GAME_CONFIG.WORLD.PARALLAX_NEAR * dt) % this.width;
    this.mountainOffset = (this.mountainOffset + speed * GAME_CONFIG.WORLD.PARALLAX_MOUNTAINS * dt) % this.width;
    this.groundOffset = (this.groundOffset + speed * GAME_CONFIG.WORLD.PARALLAX_GROUND * dt) % 24; // 24px pattern repeat
    if (speed > 0) {
      this.causticPhase = (this.causticPhase + dt * 12) % 180;
    }
  }

  render(ctx) {
    if (this.externalSkyEnabled) return;

    const transition = this.environmentSystem.getTransition();

    if (transition.isTransitioning) {
      this.renderEnvironment(ctx, transition.previous);
      ctx.save();
      ctx.globalAlpha = transition.progress;
      this.renderEnvironment(ctx, transition.current);
      ctx.restore();
      return;
    }

    this.renderEnvironment(ctx, transition.current);
  }

  setScore(score) {
    return this.environmentSystem.setScore(score);
  }

  setMap(mapId) {
    this.map = getMap(mapId);
    this.backgroundImage = this.map.backgroundAssetId
      ? assetManager.getImage(this.map.backgroundAssetId)
      : null;
  }

  setExternalSkyEnabled(enabled) {
    this.externalSkyEnabled = Boolean(enabled);
  }

  reset(score = 0) {
    this.cloudOffset = 0;
    this.farOffset = 0;
    this.midOffset = 0;
    this.nearOffset = 0;
    this.mountainOffset = 0;
    this.groundOffset = 0;
    this.environmentSystem.reset(score);
  }

  renderEnvironment(ctx, environment) {
    if (this.map.backgroundAssetId) {
      this.backgroundImage = this.backgroundImage
        || assetManager.getImage(this.map.backgroundAssetId);
      if (this.backgroundImage) {
        const scale = Math.max(
          this.width / this.backgroundImage.width,
          this.height / this.backgroundImage.height
        );
        const sourceWidth = this.width / scale;
        const sourceHeight = this.height / scale;
        ctx.drawImage(
          this.backgroundImage,
          (this.backgroundImage.width - sourceWidth) / 2,
          (this.backgroundImage.height - sourceHeight) / 2,
          sourceWidth,
          sourceHeight,
          0,
          0,
          this.width,
          this.height
        );
        if (this.map.id === 'christmas') {
          ctx.fillStyle = 'rgba(0, 0, 0, 0.2)';
          ctx.fillRect(0, 0, this.width, this.height);
          this.renderClouds(ctx, environment);
          this.renderDistantScenery(ctx);
          this.renderMidgroundScenery(ctx);
        }
        return;
      }
    }

    if (this.externalSkyEnabled) {
      this.renderMapLighting(ctx);
      if (environment === ENVIRONMENTS.NIGHT || this.map.theme === 'night') {
        this.renderNightDetails(ctx);
      }
      this.renderClouds(ctx, environment);
      this.renderDistantScenery(ctx);
      this.renderMidgroundScenery(ctx);
      this.renderMapDetails(ctx);
      return;
    }

    this.renderSky(ctx, environment);
    this.renderMapLighting(ctx);

    if (environment === ENVIRONMENTS.NIGHT || this.map.theme === 'night') {
      this.renderNightDetails(ctx);
    }

    this.renderClouds(ctx, environment);
    this.renderDistantScenery(ctx);
    this.renderMidgroundScenery(ctx);
    this.renderMapDetails(ctx);
  }

  renderMapLighting(ctx) {
    const lighting = this.map.lighting;
    if (!lighting) return;

    if (lighting.type === 'caustics') {
      this.renderCaustics(ctx, lighting);
      return;
    }

    const key = `${this.map.id}:${this.width}`;
    let gradient = this._lightingGradients.get(key);
    if (!gradient) {
      const x = this.width * lighting.x;
      const y = this.groundY * lighting.y;
      const radius = Math.max(this.width, this.height) * lighting.radius;
      gradient = ctx.createRadialGradient(x, y, 0, x, y, radius);
      gradient.addColorStop(0, lighting.stops[0]);
      gradient.addColorStop(0.58, lighting.stops[1]);
      gradient.addColorStop(1, lighting.stops[2]);
      this._lightingGradients.set(key, gradient);
    }

    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, this.width, this.groundY);
  }

  renderCaustics(ctx, lighting) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, this.width, this.groundY);
    ctx.clip();
    ctx.globalAlpha = lighting.opacity;
    ctx.strokeStyle = lighting.color;
    ctx.lineWidth = 1.5;

    for (let band = 0; band < 7; band += 1) {
      const y = 55 + band * 100;
      ctx.beginPath();
      ctx.moveTo(-90, y);
      for (let x = -90; x < this.width + 90; x += 180) {
        const phase = this.causticPhase * 0.035 + band * 0.8 + x * 0.012;
        ctx.bezierCurveTo(
          x + 45,
          y + Math.sin(phase) * 13,
          x + 125,
          y + Math.cos(phase) * 13,
          x + 180,
          y + Math.sin(phase + 0.7) * 9
        );
      }
      ctx.stroke();
    }

    ctx.restore();
  }

  renderDistantScenery(ctx) {
    const sprite = this.getScenerySprite('far');
    if (!sprite) return;
    this.drawScrollingLayer(ctx, sprite, this.farOffset, this.groundY - sprite.height);
  }

  renderMidgroundScenery(ctx) {
    if (['night-city', 'snowfall', 'jungle'].includes(this.map.id)) {
      this.renderMapSpecificMidground(ctx);
      return;
    }

    const sprite = this.getScenerySprite('mid');
    if (!sprite) return;
    this.drawScrollingLayer(ctx, sprite, this.midOffset, this.groundY - sprite.height);
  }

  renderForeground(ctx) {
    if (this.externalSkyEnabled) return;

    const sprite = this.getScenerySprite('foreground');
    if (!sprite) return;
    this.drawScrollingLayer(ctx, sprite, this.nearOffset, this.groundY);
  }

  drawScrollingLayer(ctx, sprite, offset, y) {
    const normalizedOffset = ((offset % sprite.width) + sprite.width) % sprite.width;
    for (let x = -normalizedOffset; x < this.width; x += sprite.width) {
      ctx.drawImage(sprite, x, y);
    }
  }

  getScenerySprite(layer) {
    const key = `${this.map.id}:${layer}`;
    const height = layer === 'far' ? 180 : layer === 'mid' ? 110 : 48;
    const style = SCENERY_STYLES[this.map.id] || SCENERY_STYLES.skyland;

    return getCachedCanvas(
      this._scenerySprites,
      key,
      GAME_CONFIG.VIEWPORT.WIDTH,
      height,
      (ctx) => {
        if (layer === 'foreground') {
          this.drawForegroundMotif(ctx, style);
          return;
        }

        const color = layer === 'far' ? style.far : style.middle;
        const profile = style.profile === 'mesa'
          ? SCENERY_PROFILES[layer === 'far' ? 'mesaFar' : 'mesaMid']
          : SCENERY_PROFILES[layer];
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.moveTo(profile[0][0] * GAME_CONFIG.VIEWPORT.WIDTH, height);
        for (let i = 1; i < profile.length - 1; i += 1) {
          const [x, y] = profile[i];
          ctx.lineTo(x * GAME_CONFIG.VIEWPORT.WIDTH, height - (180 - y) * (height / 180));
        }
        ctx.lineTo(GAME_CONFIG.VIEWPORT.WIDTH, height);
        ctx.closePath();
        ctx.fill();
      }
    );
  }

  drawForegroundMotif(ctx, style) {
    const base = 48;
    ctx.fillStyle = style.foreground;

    if (style.motif === 'cactus') {
      for (const x of [68, 242, 346]) {
        ctx.fillRect(x, 12, 8, base - 12);
        ctx.fillRect(x - 9, 24, 9, 6);
        ctx.fillRect(x - 9, 19, 5, 11);
        ctx.fillRect(x + 8, 29, 9, 6);
        ctx.fillRect(x + 12, 23, 5, 12);
      }
      return;
    }

    if (style.motif === 'mesa') {
      for (const [x, width, height] of [[48, 48, 18], [188, 64, 28], [328, 42, 15]]) {
        ctx.beginPath();
        ctx.moveTo(x - width / 2, base);
        ctx.lineTo(x - width / 2, base - height + 5);
        ctx.lineTo(x - width / 2 + 7, base - height);
        ctx.lineTo(x + width / 2 - 7, base - height);
        ctx.lineTo(x + width / 2, base - height + 5);
        ctx.lineTo(x + width / 2, base);
        ctx.closePath();
        ctx.fill();
      }
      return;
    }

    if (style.motif === 'pine') {
      for (const x of [46, 156, 286, 365]) {
        ctx.fillRect(x - 2, 26, 4, 22);
        for (let tier = 0; tier < 3; tier += 1) {
          const y = 4 + tier * 11;
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x - 12 + tier * 2, y + 15);
          ctx.lineTo(x + 12 - tier * 2, y + 15);
          ctx.closePath();
          ctx.fill();
        }
      }
      return;
    }

    if (style.motif === 'city') {
      for (const building of [[28, 22, 18], [100, 34, 24], [202, 25, 15], [316, 32, 22]]) {
        const [x, width, height] = building;
        ctx.fillRect(x, base - height, width, height);
        ctx.fillRect(x + width * 0.35, base - height - 5, width * 0.3, 5);
      }
      return;
    }

    if (style.motif === 'coral') {
      for (const x of [42, 139, 255, 355]) {
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(x, base);
        ctx.lineTo(x, 20);
        ctx.moveTo(x, 34);
        ctx.lineTo(x - 10, 25);
        ctx.moveTo(x, 30);
        ctx.lineTo(x + 11, 18);
        ctx.strokeStyle = style.foreground;
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(x - 10, 24, 4, 0, Math.PI * 2);
        ctx.arc(x + 11, 17, 4, 0, Math.PI * 2);
        ctx.fill();
      }
      return;
    }

    if (style.motif === 'volcano') {
      for (const x of [36, 126, 238, 350]) {
        ctx.beginPath();
        ctx.moveTo(x - 17, base);
        ctx.lineTo(x, 17);
        ctx.lineTo(x + 18, base);
        ctx.closePath();
        ctx.fill();
      }
      return;
    }

    if (style.motif === 'jungle') {
      for (const x of [24, 112, 221, 329]) {
        ctx.beginPath();
        ctx.ellipse(x, 27, 21, 8, -0.5, 0, Math.PI * 2);
        ctx.ellipse(x + 15, 35, 18, 7, 0.45, 0, Math.PI * 2);
        ctx.fill();
      }
      return;
    }

    for (const x of [56, 184, 310]) {
      ctx.beginPath();
      ctx.ellipse(x, 35, 28, 8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(x - 19, 35);
      ctx.lineTo(x, 41);
      ctx.lineTo(x + 19, 35);
      ctx.closePath();
      ctx.fill();
    }
  }

  renderGround(ctx) {
    if (this.externalSkyEnabled) return;

    ctx.save();

    let dirtGrad = this._groundGradients.get(this.map.id);
    if (!dirtGrad) {
      dirtGrad = ctx.createLinearGradient(0, this.groundY, 0, this.height);
      dirtGrad.addColorStop(0, this.map.ground[0]);
      dirtGrad.addColorStop(0.15, this.map.ground[0]);
      dirtGrad.addColorStop(1, this.map.ground[1]);
      this._groundGradients.set(this.map.id, dirtGrad);
    }

    ctx.fillStyle = dirtGrad;
    ctx.fillRect(0, this.groundY, this.width, this.groundHeight);

    ctx.fillStyle = this.map.land;
    ctx.fillRect(0, this.groundY, this.width, 14);

    ctx.fillStyle = this.map.ground[1];
    ctx.fillRect(0, this.groundY + 14, this.width, 3);

    // 3. Scrolling decorative diagonal hash stripes
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, this.groundY + 17, this.width, 18);
    ctx.clip();

    ctx.strokeStyle = this.map.ground[0];
    ctx.lineWidth = 3;
    const stripeSpacing = 20;
    const startX = -stripeSpacing - this.groundOffset;

    ctx.beginPath();
    for (let x = startX; x < this.width + stripeSpacing; x += stripeSpacing) {
      ctx.moveTo(x, this.groundY + 17);
      ctx.lineTo(x - 10, this.groundY + 35);
    }
    ctx.stroke();
    ctx.restore();

    // Top border line
    ctx.strokeStyle = this.map.ground[1];
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(0, this.groundY);
    ctx.lineTo(this.width, this.groundY);
    ctx.stroke();

    ctx.restore();
  }

  renderSky(ctx, environment) {
    let sky = this._skyGradients.get(this.map.id);
    if (!sky) {
      sky = ctx.createLinearGradient(0, 0, 0, this.groundY);
      sky.addColorStop(0, this.map.sky[0]);
      sky.addColorStop(0.58, this.map.sky[1]);
      sky.addColorStop(1, this.map.sky[2]);
      this._skyGradients.set(this.map.id, sky);
    }

    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, this.width, this.groundY);

    if (environment !== ENVIRONMENTS.MORNING) {
      let tint = this._tintGradients.get(environment);
      if (!tint) {
        tint = ctx.createLinearGradient(0, 0, 0, this.groundY);
        if (environment === ENVIRONMENTS.NIGHT) {
          tint.addColorStop(0, 'rgba(5, 10, 38, 0.68)');
          tint.addColorStop(1, 'rgba(19, 29, 59, 0.26)');
        } else {
          tint.addColorStop(0, 'rgba(69, 24, 83, 0.2)');
          tint.addColorStop(1, 'rgba(255, 135, 99, 0.2)');
        }
        this._tintGradients.set(environment, tint);
      }
      ctx.fillStyle = tint;
      ctx.fillRect(0, 0, this.width, this.groundY);
    }
  }

  renderNightDetails(ctx) {
    ctx.save();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.82)';
    ctx.beginPath();
    for (let i = 0; i < this.stars.length; i++) {
      const star = this.stars[i];
      ctx.moveTo(star.x + star.r, star.y);
      ctx.arc(star.x, star.y, star.r, 0, Math.PI * 2);
    }
    ctx.fill();

    const moonX = this.width - 72;
    const moonY = 96;
    const moonRadius = 27;

    if (!this._moonHaloGrad) {
      this._moonHaloGrad = ctx.createRadialGradient(
        moonX, moonY, moonRadius * 0.8,
        moonX, moonY, moonRadius * 2.1
      );
      this._moonHaloGrad.addColorStop(0, 'rgba(255, 244, 190, 0.42)');
      this._moonHaloGrad.addColorStop(1, 'rgba(255, 244, 190, 0)');
    }
    ctx.fillStyle = this._moonHaloGrad;
    ctx.beginPath();
    ctx.arc(moonX, moonY, moonRadius * 2.1, 0, Math.PI * 2);
    ctx.fill();

    if (!this._moonBodyGrad) {
      this._moonBodyGrad = ctx.createRadialGradient(
        moonX - 7, moonY - 8, 3,
        moonX, moonY, moonRadius
      );
      this._moonBodyGrad.addColorStop(0, '#fffdf0');
      this._moonBodyGrad.addColorStop(0.75, '#fef3c7');
      this._moonBodyGrad.addColorStop(1, '#e8dca7');
    }
    ctx.fillStyle = this._moonBodyGrad;
    ctx.beginPath();
    ctx.arc(moonX, moonY, moonRadius, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(177, 168, 125, 0.18)';
    ctx.beginPath();
    ctx.arc(moonX - 9, moonY - 8, 5.5, 0, Math.PI * 2);
    ctx.moveTo(moonX + 12, moonY + 7);
    ctx.arc(moonX + 8, moonY + 7, 4, 0, Math.PI * 2);
    ctx.moveTo(moonX + 12.8, moonY - 10);
    ctx.arc(moonX + 10, moonY - 10, 2.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  renderClouds(ctx, environment) {
    const cloudStyle = this.map.cloudStyle || DEFAULT_CLOUD_STYLE;
    const sprite = this.getCloudSprite(cloudStyle);
    if (!sprite) return;

    ctx.save();
    let opacity = cloudStyle.opacity;
    if (environment === ENVIRONMENTS.NIGHT) opacity *= 0.58;
    if (environment === ENVIRONMENTS.SUNSET && this.map.id !== 'sunset-valley') {
      ctx.filter = 'sepia(0.28) saturate(1.15)';
    } else if (environment === ENVIRONMENTS.NIGHT) {
      ctx.filter = 'brightness(0.82) saturate(0.86)';
    }

    this.clouds.forEach((cloud) => {
      const renderX = ((cloud.x - this.cloudOffset * cloud.speed * cloudStyle.speedScale) % this.width + this.width) % this.width;
      const renderY = cloud.y * cloudStyle.heightScale + cloudStyle.yOffset;
      const renderWidth = cloud.w * cloudStyle.widthScale;
      const renderHeight = cloud.h * cloudStyle.heightScale;
      ctx.globalAlpha = opacity;
      ctx.drawImage(sprite, renderX, renderY, renderWidth, renderHeight);
      // Seamless wrap-around
      if (renderX + renderWidth > this.width) {
        ctx.drawImage(sprite, renderX - this.width, renderY, renderWidth, renderHeight);
      }
    });

    ctx.restore();
  }

  getCloudSprite(style) {
    const key = this.map.id;
    return getCachedCanvas(this._cloudSprites, key, 384, 160, (cloudCtx) => {
      this.drawCloudSprite(cloudCtx, style);
    });
  }

  drawCloudSprite(cloudCtx, style) {
    const rgba = (color, alpha) => `rgba(${color[0]}, ${color[1]}, ${color[2]}, ${alpha})`;
    const traceCloud = () => {
      cloudCtx.beginPath();
      cloudCtx.moveTo(14, 111);
      cloudCtx.bezierCurveTo(27, 93, 46, 89, 68, 91);
      cloudCtx.bezierCurveTo(82, 75, 102, 69, 123, 75);
      cloudCtx.bezierCurveTo(143, 57, 164, 54, 185, 66);
      cloudCtx.bezierCurveTo(205, 46, 228, 43, 250, 58);
      cloudCtx.bezierCurveTo(272, 54, 290, 64, 301, 79);
      cloudCtx.bezierCurveTo(326, 72, 347, 82, 352, 96);
      cloudCtx.bezierCurveTo(373, 100, 379, 114, 357, 122);
      cloudCtx.bezierCurveTo(290, 136, 105, 137, 31, 126);
      cloudCtx.bezierCurveTo(16, 123, 9, 117, 14, 111);
      cloudCtx.closePath();
    };

    cloudCtx.save();
    traceCloud();
    cloudCtx.clip();

    const baseGradient = cloudCtx.createLinearGradient(0, 47, 0, 139);
    baseGradient.addColorStop(0, rgba(style.highlight, 0.52));
    baseGradient.addColorStop(0.2, rgba(style.highlight, 0.32));
    baseGradient.addColorStop(0.52, rgba(style.body, 0.78));
    baseGradient.addColorStop(0.82, rgba(style.shadow, 0.56));
    baseGradient.addColorStop(1, rgba(style.shadow, 0.16));
    cloudCtx.fillStyle = baseGradient;
    cloudCtx.fillRect(0, 38, 384, 112);

    const diffuseLight = cloudCtx.createRadialGradient(167, 73, 8, 177, 80, 166);
    diffuseLight.addColorStop(0, rgba(style.highlight, 0.34));
    diffuseLight.addColorStop(0.62, rgba(style.body, 0.12));
    diffuseLight.addColorStop(1, rgba(style.body, 0));
    cloudCtx.fillStyle = diffuseLight;
    cloudCtx.fillRect(0, 38, 384, 112);

    const underside = cloudCtx.createLinearGradient(0, 89, 0, 136);
    underside.addColorStop(0, rgba(style.shadow, 0));
    underside.addColorStop(1, rgba(style.shadow, 0.46));
    cloudCtx.fillStyle = underside;
    cloudCtx.fillRect(0, 84, 384, 60);

    const wispGradient = cloudCtx.createLinearGradient(18, 0, 366, 0);
    wispGradient.addColorStop(0, rgba(style.shadow, 0));
    wispGradient.addColorStop(0.28, rgba(style.highlight, 0.15));
    wispGradient.addColorStop(0.68, rgba(style.body, 0.16));
    wispGradient.addColorStop(1, rgba(style.shadow, 0));
    cloudCtx.strokeStyle = wispGradient;
    cloudCtx.lineCap = 'round';
    for (let wisp = 0; wisp < 4; wisp += 1) {
      const y = 81 + wisp * 10;
      cloudCtx.globalAlpha = 0.48 - wisp * 0.07;
      cloudCtx.lineWidth = 7 - wisp;
      cloudCtx.beginPath();
      cloudCtx.moveTo(20, y + 8);
      cloudCtx.bezierCurveTo(108, y - 10, 242, y + 13, 364, y - 4);
      cloudCtx.stroke();
    }

    if (style.glow) {
      const glow = cloudCtx.createRadialGradient(192, 127, 0, 192, 127, 138);
      glow.addColorStop(0, rgba(style.glow, 0.24));
      glow.addColorStop(1, rgba(style.glow, 0));
      cloudCtx.globalAlpha = 0.72;
      cloudCtx.fillStyle = glow;
      cloudCtx.fillRect(0, 80, 384, 70);
    }

    cloudCtx.restore();
  }

  renderMapSpecificMidground(ctx) {
    if (this.map.id === 'night-city') {
      this.renderCityscape(ctx);
      return;
    }

    if (this.map.id === 'snowfall') {
      this.renderSnowyMountains(ctx);
      return;
    }

    if (this.map.id === 'jungle') {
      this.renderJungleCanopy(ctx);
    }
  }

  renderCityscape(ctx) {
    const heights = [32, 54, 37, 72, 44, 60, 35, 68, 48, 58];
    const base = this.groundY;
    const blockWidth = this.width / heights.length;
    ctx.save();
    heights.forEach((height, index) => {
      const x = (index * blockWidth - this.midOffset + this.width * 2) % this.width;
      ctx.fillStyle = index % 2 ? '#17243d' : '#202b48';
      ctx.fillRect(x, base - height, blockWidth + 1, height);
      ctx.fillStyle = 'rgba(250, 217, 130, 0.76)';
      for (let row = 0; row < Math.floor(height / 16); row += 1) {
        for (let column = 0; column < 2; column += 1) {
          if ((index + row + column) % 3 !== 0) {
            ctx.fillRect(x + 5 + column * 9, base - height + 8 + row * 13, 3, 4);
          }
        }
      }
    });
    ctx.restore();
  }

  renderSnowyMountains(ctx) {
    const base = this.groundY;
    const peaks = [0.1, 0.27, 0.44, 0.63, 0.8, 0.97];
    ctx.save();
    peaks.forEach((ratio, index) => {
      const x = (ratio * this.width - this.midOffset + this.width * 2) % this.width;
      const peakHeight = index % 2 ? 72 : 112;
      ctx.fillStyle = index % 2 ? '#91b9cd' : '#789eb7';
      ctx.beginPath();
      ctx.moveTo(x - 58, base);
      ctx.lineTo(x, base - peakHeight);
      ctx.lineTo(x + 58, base);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#f3fbff';
      ctx.beginPath();
      ctx.moveTo(x - 17, base - peakHeight + 32);
      ctx.lineTo(x, base - peakHeight);
      ctx.lineTo(x + 19, base - peakHeight + 35);
      ctx.lineTo(x + 5, base - peakHeight + 27);
      ctx.lineTo(x - 3, base - peakHeight + 38);
      ctx.closePath();
      ctx.fill();
    });
    ctx.restore();
  }

  renderJungleCanopy(ctx) {
    const base = this.groundY;
    ctx.save();
    ctx.fillStyle = '#174b3a';
    for (let index = 0; index < 7; index += 1) {
      const x = (index * 66 - this.midOffset + this.width * 2) % this.width;
      const height = index % 2 ? 90 : 122;
      ctx.fillRect(x, base - height, 12, height);
      ctx.beginPath();
      ctx.ellipse(x + 6, base - height, 38, 24, 0, 0, Math.PI * 2);
      ctx.ellipse(x - 11, base - height + 14, 26, 18, -0.45, 0, Math.PI * 2);
      ctx.ellipse(x + 24, base - height + 16, 29, 18, 0.45, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(47, 105, 65, 0.85)';
    ctx.lineWidth = 4;
    for (let vine = 0; vine < 3; vine += 1) {
      const x = ((vine + 1) * this.width / 4 - this.cloudOffset * 0.25 + this.width) % this.width;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.bezierCurveTo(x - 18, 42, x + 20, 74, x + 4, 116);
      ctx.stroke();
    }
    ctx.restore();
  }

  renderMapDetails(ctx) {
    if (this.map.id === 'skyland') {
      const islands = [
        { x: 58, y: this.groundY * 0.34, width: 34 },
        { x: 286, y: this.groundY * 0.43, width: 25 },
      ];
      ctx.save();
      islands.forEach(({ x, y, width }) => {
        const driftX = (x - this.nearOffset + this.width * 2) % this.width;
        ctx.fillStyle = '#71bd78';
        ctx.beginPath();
        ctx.ellipse(driftX, y, width, 8, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#6c9a6b';
        ctx.beginPath();
        ctx.moveTo(driftX - width * 0.72, y + 4);
        ctx.lineTo(driftX + width * 0.72, y + 4);
        ctx.lineTo(driftX, y + 18);
        ctx.closePath();
        ctx.fill();
      });
      ctx.restore();
    }

    this.ambientLife.render(ctx, this.map, this.width, this.groundY);
  }
}
