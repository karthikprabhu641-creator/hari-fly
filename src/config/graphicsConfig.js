import { safeStorage } from '../utils/storage';

export const GRAPHICS_STORAGE_KEY = 'hraifly_graphics_settings';

export const GRAPHICS_PRESETS = {
  ultra: {
    id: 'ultra',
    label: 'Ultra',
    description: 'Highest detail',
    maxDpr: 2,
    particleScale: 1,
    weatherEnabled: true,
    shadowsEnabled: true,
    highDetailEnabled: true,
  },
  balanced: {
    id: 'balanced',
    label: 'Balanced',
    description: 'Recommended',
    maxDpr: 1.5,
    particleScale: 0.7,
    weatherEnabled: true,
    shadowsEnabled: true,
    highDetailEnabled: true,
  },
  performance: {
    id: 'performance',
    label: 'Performance',
    description: 'Maximum FPS',
    maxDpr: 1,
    particleScale: 0.35,
    weatherEnabled: false,
    shadowsEnabled: false,
    highDetailEnabled: false,
  },
};

const listeners = new Set();

function getDefaultPreset() {
  if (typeof window === 'undefined') return 'balanced';
  return window.innerWidth >= 900 ? 'ultra' : 'balanced';
}

export function getGraphicsSettings() {
  const stored = safeStorage.getItem(GRAPHICS_STORAGE_KEY, null);
  const presetId = stored?.preset === 'custom'
    ? 'custom'
    : GRAPHICS_PRESETS[stored?.preset]
    ? stored.preset
    : getDefaultPreset();
  const preset = GRAPHICS_PRESETS[presetId] || GRAPHICS_PRESETS.balanced;

  return {
    preset: presetId,
    maxDpr: Number.isFinite(stored?.maxDpr) ? stored.maxDpr : preset.maxDpr,
    particleScale: Number.isFinite(stored?.particleScale)
      ? stored.particleScale
      : preset.particleScale,
    weatherEnabled: typeof stored?.weatherEnabled === 'boolean'
      ? stored.weatherEnabled
      : preset.weatherEnabled,
    shadowsEnabled: typeof stored?.shadowsEnabled === 'boolean'
      ? stored.shadowsEnabled
      : preset.shadowsEnabled,
    highDetailEnabled: typeof stored?.highDetailEnabled === 'boolean'
      ? stored.highDetailEnabled
      : preset.highDetailEnabled,
  };
}

export function saveGraphicsSettings(settings) {
  const presetId = settings.preset === 'custom'
    ? 'custom'
    : GRAPHICS_PRESETS[settings.preset]
      ? settings.preset
      : 'balanced';
  const next = {
    preset: presetId,
    maxDpr: settings.maxDpr,
    particleScale: settings.particleScale,
    weatherEnabled: !!settings.weatherEnabled,
    shadowsEnabled: !!settings.shadowsEnabled,
    highDetailEnabled: !!settings.highDetailEnabled,
  };
  safeStorage.setItem(GRAPHICS_STORAGE_KEY, next);
  listeners.forEach((listener) => listener(next));
  return next;
}

export function setGraphicsPreset(presetId) {
  if (!GRAPHICS_PRESETS[presetId]) return getGraphicsSettings();
  const preset = GRAPHICS_PRESETS[presetId];
  return saveGraphicsSettings({
    preset: presetId,
    maxDpr: preset.maxDpr,
    particleScale: preset.particleScale,
    weatherEnabled: preset.weatherEnabled,
    shadowsEnabled: preset.shadowsEnabled,
    highDetailEnabled: preset.highDetailEnabled,
  });
}

export function updateGraphicsSettings(patch) {
  return saveGraphicsSettings({ ...getGraphicsSettings(), preset: 'custom', ...patch });
}

export function subscribeGraphicsSettings(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
