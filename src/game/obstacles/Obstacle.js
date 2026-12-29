/**
 * Obstacle Entity
 * Represents an upper and lower pipe pair with a passable gap.
 * Hitboxes are updated independently from visual rendering.
 */

import { GAME_CONFIG } from '../../config/gameConfig';
import { getMap } from '../../config/mapConfig';
import { CircleHitbox, RectHitbox } from '../collision/Hitbox';
import { getCachedCanvas } from '../renderer/CanvasCache';

const pipeGradientCache = new WeakMap();
const pipeBodyTextureCache = new Map();
const hazardTextureCache = new Map();

function getCachedPipeGradients(ctx, mapId, theme, bodyWidth, lipWidth) {
  let gradients = pipeGradientCache.get(ctx);
  if (!gradients) {
    gradients = new Map();
    pipeGradientCache.set(ctx, gradients);
  }

  let entry = gradients.get(mapId);
  if (entry) return entry;

  const bodyGrad = ctx.createLinearGradient(0, 0, bodyWidth, 0);
  theme.colors.forEach((color, index) => {
    bodyGrad.addColorStop(index / (theme.colors.length - 1), color);
  });

  const lipGrad = ctx.createLinearGradient(0, 0, lipWidth, 0);
  lipGrad.addColorStop(0, theme.colors[0]);
  lipGrad.addColorStop(0.25, theme.colors[1]);
  lipGrad.addColorStop(0.75, theme.colors[2]);
  lipGrad.addColorStop(1, theme.colors[theme.colors.length - 1]);

  entry = { bodyGrad, lipGrad };
  gradients.set(mapId, entry);
  return entry;
}

function getCachedPipeBodyTexture(obstacle) {
  const maxHeight = obstacle.groundY;
  return getCachedCanvas(
    pipeBodyTextureCache,
    obstacle.mapId,
    obstacle.width,
    maxHeight,
    (ctx) => {
      const lipWidth = obstacle.width + GAME_CONFIG.OBSTACLES.LIP_OVERHANG * 2;
      const { bodyGrad } = getCachedPipeGradients(
        ctx,
        obstacle.mapId,
        obstacle.pipeTheme,
        obstacle.width,
        lipWidth
      );
      ctx.fillStyle = bodyGrad;
      ctx.fillRect(0, 0, obstacle.width, maxHeight);
      const edgeShade = ctx.createLinearGradient(0, 0, obstacle.width, 0);
      edgeShade.addColorStop(0, 'rgba(0, 0, 0, 0.28)');
      edgeShade.addColorStop(0.16, 'rgba(0, 0, 0, 0)');
      edgeShade.addColorStop(0.78, 'rgba(0, 0, 0, 0)');
      edgeShade.addColorStop(1, 'rgba(0, 0, 0, 0.34)');
      ctx.fillStyle = edgeShade;
      ctx.fillRect(0, 0, obstacle.width, maxHeight);
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, obstacle.width, maxHeight);
      ctx.clip();
      ctx.globalAlpha = 0.32;
      ctx.fillStyle = obstacle.pipeTheme.highlight;
      ctx.fillRect(7, 0, 6, maxHeight);
      ctx.globalAlpha = 0.18;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(3, 0, 1, maxHeight);
      obstacle.drawPipePattern(ctx, 0, 0, obstacle.width, maxHeight, obstacle.pipeTheme);
      ctx.restore();
    }
  );
}

function getCachedHazardTexture(obstacle) {
  const { type, color, outline, radius } = obstacle.hazardConfig;
  const key = `${obstacle.mapId}:${type}:${color}:${outline}:${radius}`;
  const size = radius * 2 + 12;

  return getCachedCanvas(hazardTextureCache, key, size, size, (ctx) => {
    const center = size / 2;
    const halo = ctx.createRadialGradient(center, center, radius * 0.35, center, center, radius + 6);
    halo.addColorStop(0, color);
    halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.globalAlpha = 0.2;
    ctx.fillStyle = halo;
    ctx.fillRect(0, 0, size, size);
    ctx.globalAlpha = 1;
    ctx.translate(center, center);
    ctx.lineWidth = Math.max(1.5, radius * 0.14);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    if (type === 'whirlpool') {
      const water = ctx.createRadialGradient(-radius * 0.3, -radius * 0.35, 1, 0, 0, radius);
      water.addColorStop(0, '#d8fff7');
      water.addColorStop(0.42, color);
      water.addColorStop(1, '#07506d');
      ctx.fillStyle = water;
      ctx.strokeStyle = outline;
      ctx.beginPath();
      ctx.arc(0, 0, radius * 0.9, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.globalAlpha = 0.72;
      ctx.strokeStyle = '#c9fff5';
      ctx.lineWidth = Math.max(1, radius * 0.08);
      ctx.beginPath();
      ctx.arc(0, 0, radius * 0.62, Math.PI * 0.12, Math.PI * 1.68);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, radius * 0.34, Math.PI * 0.25, Math.PI * 1.85);
      ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#e5fff8';
      ctx.beginPath();
      ctx.arc(0, 0, radius * 0.13, 0, Math.PI * 2);
      ctx.fill();
      return;
    }

    if (type === 'thorn') {
      const thorn = ctx.createLinearGradient(-radius, -radius, radius, radius);
      thorn.addColorStop(0, '#dfff79');
      thorn.addColorStop(0.5, color);
      thorn.addColorStop(1, '#527d2d');
      ctx.fillStyle = thorn;
      ctx.strokeStyle = outline;
      ctx.beginPath();
      ctx.moveTo(-radius, 0);
      ctx.lineTo(-radius * 0.4, -radius * 0.35);
      ctx.lineTo(0, -radius);
      ctx.lineTo(radius * 0.35, -radius * 0.35);
      ctx.lineTo(radius, 0);
      ctx.lineTo(radius * 0.35, radius * 0.35);
      ctx.lineTo(0, radius);
      ctx.lineTo(-radius * 0.4, radius * 0.35);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#efffa7';
      ctx.globalAlpha = 0.82;
      ctx.lineWidth = Math.max(1, radius * 0.07);
      ctx.beginPath();
      ctx.moveTo(-radius * 0.55, -radius * 0.14);
      ctx.lineTo(0, -radius * 0.74);
      ctx.lineTo(radius * 0.47, -radius * 0.2);
      ctx.stroke();
      ctx.globalAlpha = 0.48;
      ctx.strokeStyle = '#294b35';
      ctx.beginPath();
      ctx.moveTo(-radius * 0.54, radius * 0.26);
      ctx.lineTo(0, radius * 0.78);
      ctx.lineTo(radius * 0.5, radius * 0.23);
      ctx.stroke();
      return;
    }

    const ember = ctx.createLinearGradient(0, -radius, 0, radius);
    ember.addColorStop(0, '#ffd36e');
    ember.addColorStop(0.38, color);
    ember.addColorStop(1, '#a9302e');
    ctx.fillStyle = ember;
    ctx.strokeStyle = outline;
    ctx.beginPath();
    ctx.moveTo(0, -radius);
    ctx.lineTo(radius * 0.72, -radius * 0.1);
    ctx.lineTo(radius * 0.42, radius * 0.82);
    ctx.lineTo(-radius * 0.42, radius * 0.82);
    ctx.lineTo(-radius * 0.72, -radius * 0.1);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.globalAlpha = 0.88;
    ctx.fillStyle = '#fff0a6';
    ctx.beginPath();
    ctx.moveTo(0, -radius * 0.46);
    ctx.lineTo(radius * 0.26, 0);
    ctx.lineTo(radius * 0.12, radius * 0.43);
    ctx.lineTo(-radius * 0.2, radius * 0.36);
    ctx.lineTo(-radius * 0.28, -radius * 0.05);
    ctx.closePath();
    ctx.fill();
  });
}

export class Obstacle {
  constructor() {
    this.x = 0;
    this.width = GAME_CONFIG.OBSTACLES.WIDTH;
    this.gapTopY = 0;
    this.gapSize = GAME_CONFIG.OBSTACLES.GAP_SIZE;
    this.passed = false;
    this.active = false;
    this.mapId = 'skyland';
    this.pipeTheme = getMap(this.mapId).pipeTheme;

    this.groundY = GAME_CONFIG.VIEWPORT.HEIGHT - GAME_CONFIG.WORLD.GROUND_HEIGHT;

    // Independent collision hitboxes
    this.topHitbox = new RectHitbox(0, 0, this.width, 0);
    this.bottomHitbox = new RectHitbox(0, 0, this.width, 0);
    this.hazardHitbox = new CircleHitbox(0, 0, 12);
    this.hazardConfig = null;
    this.hazardActive = false;
    this.hazardPhase = 0;
  }

  init(
    x,
    gapTopY,
    gapSize = GAME_CONFIG.OBSTACLES.GAP_SIZE,
    mapId = 'skyland',
    spawnIndex = 0
  ) {
    this.x = x;
    this.gapTopY = gapTopY;
    this.gapSize = gapSize;
    if (this.mapId !== mapId) {
      this.mapId = mapId;
      this.pipeTheme = getMap(mapId).pipeTheme;
    }
    this.hazardConfig = getMap(mapId).hazard || null;
    this.hazardActive = Boolean(this.hazardConfig) && spawnIndex % 3 === 2;
    this.hazardHitbox.radius = this.hazardConfig?.radius || 12;
    this.hazardPhase = (spawnIndex % 7) * 0.8;
    this.passed = false;
    this.active = true;

    this.updateHitboxes();
  }

  updateHitboxes() {
    const bottomPipeY = this.gapTopY + this.gapSize;
    const bottomPipeHeight = Math.max(0, this.groundY - bottomPipeY);

    this.topHitbox.update(this.x, 0, this.width, this.gapTopY);
    this.bottomHitbox.update(this.x, bottomPipeY, this.width, bottomPipeHeight);
    if (this.hazardActive) {
      this.hazardHitbox.update(
        this.x + this.width / 2,
        this.getHazardY(),
        this.hazardHitbox.radius
      );
    }
  }

  getTopHitbox() {
    return this.topHitbox;
  }

  getBottomHitbox() {
    return this.bottomHitbox;
  }

  update(dt, speed) {
    if (!this.active) return;
    this.x -= speed * dt;
    if (this.hazardActive) this.hazardPhase += dt * 1.7;
    this.updateHitboxes();
  }

  getHazardY() {
    const travelRange = Math.max(
      0,
      Math.min(20, this.gapSize / 2 - this.hazardHitbox.radius - GAME_CONFIG.PLAYER.HITBOX_RADIUS - 4)
    );
    return this.gapTopY + this.gapSize / 2 + Math.sin(this.hazardPhase) * travelRange;
  }

  render(ctx) {
    if (!this.active) return;

    const lipH = GAME_CONFIG.OBSTACLES.LIP_HEIGHT;
    const lipOverhang = GAME_CONFIG.OBSTACLES.LIP_OVERHANG;
    const bottomPipeY = this.gapTopY + this.gapSize;
    const bottomPipeHeight = Math.max(0, this.groundY - bottomPipeY);

    ctx.save();

    // 1. Top Pipe Body
    this.drawPipeBody(ctx, this.x, 0, this.width, this.gapTopY - lipH);

    // 1b. Top Pipe Rim/Lip
    this.drawPipeLip(
      ctx,
      this.x - lipOverhang,
      this.gapTopY - lipH,
      this.width + lipOverhang * 2,
      lipH
    );

    // 2. Bottom Pipe Rim/Lip
    this.drawPipeLip(
      ctx,
      this.x - lipOverhang,
      bottomPipeY,
      this.width + lipOverhang * 2,
      lipH
    );

    // 2b. Bottom Pipe Body
    this.drawPipeBody(
      ctx,
      this.x,
      bottomPipeY + lipH,
      this.width,
      Math.max(0, bottomPipeHeight - lipH)
    );

    if (this.hazardActive) this.drawMapHazard(ctx);
    ctx.restore();
  }

  drawMapHazard(ctx) {
    const { x, y, radius } = this.hazardHitbox;
    const texture = getCachedHazardTexture(this);

    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(this.hazardPhase);
    if (texture) {
      const size = radius * 2 + 12;
      ctx.drawImage(texture, -size / 2, -size / 2, size, size);
      ctx.restore();
      return;
    }

    const { type, color, outline } = this.hazardConfig;
    ctx.fillStyle = color;
    ctx.strokeStyle = outline;
    ctx.lineWidth = 2;

    if (type === 'whirlpool') {
      ctx.globalAlpha = 0.9;
      ctx.beginPath();
      ctx.arc(0, 0, radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, radius * 0.58, Math.PI * 0.2, Math.PI * 1.7);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, radius * 0.2, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.beginPath();
      if (type === 'thorn') {
        ctx.moveTo(-radius, 0);
        ctx.lineTo(-radius * 0.4, -radius * 0.35);
        ctx.lineTo(0, -radius);
        ctx.lineTo(radius * 0.35, -radius * 0.35);
        ctx.lineTo(radius, 0);
        ctx.lineTo(radius * 0.35, radius * 0.35);
        ctx.lineTo(0, radius);
        ctx.lineTo(-radius * 0.4, radius * 0.35);
      } else {
        ctx.moveTo(0, -radius);
        ctx.lineTo(radius * 0.72, -radius * 0.1);
        ctx.lineTo(radius * 0.42, radius * 0.82);
        ctx.lineTo(-radius * 0.42, radius * 0.82);
        ctx.lineTo(-radius * 0.72, -radius * 0.1);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      if (type === 'ember') {
        ctx.fillStyle = '#fff0a6';
        ctx.beginPath();
        ctx.arc(0, 0, radius * 0.25, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.restore();
  }

  drawPipeBody(ctx, x, y, width, height) {
    if (height <= 0) return;

    const theme = this.pipeTheme;
    const texture = getCachedPipeBodyTexture(this);

    ctx.save();
    ctx.translate(x, y);
    ctx.strokeStyle = theme.outline;
    ctx.lineWidth = GAME_CONFIG.OBSTACLES.BORDER_WIDTH;
    if (texture) {
      ctx.drawImage(texture, 0, 0, width, height, 0, 0, width, height);
    } else {
      const lipWidth = this.width + GAME_CONFIG.OBSTACLES.LIP_OVERHANG * 2;
      const { bodyGrad } = getCachedPipeGradients(ctx, this.mapId, theme, this.width, lipWidth);
      ctx.fillStyle = bodyGrad;
      ctx.fillRect(0, 0, width, height);
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, width, height);
      ctx.clip();
      ctx.globalAlpha = 0.24;
      ctx.fillStyle = '#000000';
      ctx.fillRect(0, 0, 4, height);
      ctx.fillRect(Math.max(0, width - 4), 0, 4, height);
      ctx.globalAlpha = 0.32;
      ctx.fillStyle = theme.highlight;
      ctx.fillRect(7, 0, 6, height);
      ctx.globalAlpha = 0.18;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(3, 0, 1, height);
      this.drawPipePattern(ctx, 0, 0, width, height, theme);
      ctx.restore();
    }
    ctx.strokeRect(0, 0, width, height);
    ctx.restore();
  }

  drawPipeLip(ctx, x, y, width, height) {
    const theme = this.pipeTheme;
    const { lipGrad } = getCachedPipeGradients(ctx, this.mapId, theme, this.width, width);

    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = lipGrad;
    ctx.fillRect(0, 0, width, height);

    ctx.strokeStyle = theme.outline;
    ctx.lineWidth = GAME_CONFIG.OBSTACLES.BORDER_WIDTH;
    ctx.strokeRect(0, 0, width, height);

    ctx.globalAlpha = 0.22;
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, height - Math.min(3, height), width, Math.min(3, height));
    ctx.globalAlpha = 0.28;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(2, 1, Math.max(0, width - 4), 1);
    ctx.globalAlpha = 1;

    ctx.fillStyle = theme.highlight;
    ctx.globalAlpha = 0.48;
    ctx.fillRect(8, 3, 7, Math.max(0, height - 6));
    ctx.restore();
  }

  drawPipePattern(ctx, x, y, width, height, theme) {
    ctx.strokeStyle = theme.detail;
    ctx.fillStyle = theme.detail;
    ctx.lineWidth = 2;

    if (theme.pattern === 'vines') {
      for (let side = 0; side < 2; side += 1) {
        const vineX = x + (side === 0 ? 21 : width - 18);
        ctx.beginPath();
        ctx.moveTo(vineX, y);
        for (let offset = 36; offset < height; offset += 36) {
          ctx.quadraticCurveTo(
            vineX + (side === 0 ? 12 : -12),
            y + offset - 18,
            vineX,
            y + offset
          );
        }
        ctx.stroke();
        for (let offset = 28; offset < height; offset += 54) {
          ctx.beginPath();
          ctx.ellipse(
            vineX + (side === 0 ? 7 : -7),
            y + offset,
            7,
            3,
            side === 0 ? -0.5 : 0.5,
            0,
            Math.PI * 2
          );
          ctx.fill();
        }
      }
      ctx.globalAlpha = 0.42;
      ctx.strokeStyle = theme.highlight;
      for (let grain = 0; grain < 3; grain += 1) {
        const grainX = x + 12 + grain * 19;
        ctx.beginPath();
        ctx.moveTo(grainX, y);
        ctx.bezierCurveTo(grainX - 3, y + height * 0.28, grainX + 4, y + height * 0.62, grainX, y + height);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      return;
    }

    if (theme.pattern === 'cloud') {
      for (let offset = 30; offset < height; offset += 62) {
        const cloudX = x + (offset % 2 === 0 ? 20 : width - 19);
        ctx.beginPath();
        ctx.ellipse(cloudX, y + offset, 11, 5, 0, 0, Math.PI * 2);
        ctx.ellipse(cloudX - 7, y + offset + 1, 6, 3, 0, 0, Math.PI * 2);
        ctx.ellipse(cloudX + 7, y + offset + 1, 6, 3, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      return;
    }

    if (theme.pattern === 'circuit') {
      for (let offset = 22; offset < height; offset += 42) {
        const lineX = x + (offset % 2 === 0 ? 18 : width - 18);
        ctx.beginPath();
        ctx.moveTo(lineX, y + offset);
        ctx.lineTo(x + width / 2, y + offset);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(lineX, y + offset, 3, 0, Math.PI * 2);
        ctx.fill();
      }
      return;
    }

    if (theme.pattern === 'ice' || theme.pattern === 'lava') {
      const step = theme.pattern === 'ice' ? 58 : 72;
      for (let offset = 18; offset < height; offset += step) {
        ctx.beginPath();
        ctx.moveTo(x + 17, y + offset);
        ctx.lineTo(x + 26, y + offset + 10);
        ctx.lineTo(x + 21, y + offset + 20);
        ctx.lineTo(x + 34, y + offset + 30);
        ctx.stroke();
      }
      return;
    }

    if (theme.pattern === 'bubbles') {
      for (let offset = 24; offset < height; offset += 48) {
        const bubbleX = x + (offset % 3 === 0 ? 22 : width - 20);
        ctx.beginPath();
        ctx.arc(bubbleX, y + offset, 4 + (offset % 2) * 2, 0, Math.PI * 2);
        ctx.stroke();
      }
      return;
    }

    const step = theme.pattern === 'sandstone' ? 30 : 44;
    for (let offset = step; offset < height; offset += step) {
      ctx.globalAlpha = theme.pattern === 'sandstone' ? 0.55 : 0.35;
      ctx.beginPath();
      ctx.moveTo(x + 2, y + offset);
      ctx.lineTo(x + width - 2, y + offset);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
}
