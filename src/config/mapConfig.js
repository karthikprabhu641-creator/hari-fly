import skylandPreview from '../assets/maps/skyland.svg';
import sunsetPreview from '../assets/maps/sunset-valley.svg';
import nightCityPreview from '../assets/maps/night-city.svg';
import snowfallPreview from '../assets/maps/snowfall.svg';
import junglePreview from '../assets/maps/jungle.svg';
import desertPreview from '../assets/maps/desert.svg';
import oceanPreview from '../assets/maps/ocean.svg';
import volcanoPreview from '../assets/maps/volcano.svg';
import christmasPreview from '../assets/maps-real/christmas.svg';
import skylandPhoto from '../assets/maps-real/skyland.webp';
import sunsetPhoto from '../assets/maps-real/sunset-valley.webp';
import nightCityPhoto from '../assets/maps-real/night-city.webp';
import snowfallPhoto from '../assets/maps-real/snowfall.webp';
import junglePhoto from '../assets/maps-real/jungle.webp';
import desertPhoto from '../assets/maps-real/desert.webp';
import oceanPhoto from '../assets/maps-real/ocean.webp';
import volcanoPhoto from '../assets/maps-real/volcano.webp';
import { safeStorage } from '../utils/storage';

export const DEFAULT_MAP_ID = 'skyland';
export const SELECTED_MAP_STORAGE_KEY = 'selectedMap';

export const MAPS = {
  skyland: {
    id: 'skyland',
    name: 'Skyland',
    description: 'Bright clouds and floating islands',
    theme: 'day',
    cloudStyle: {
      highlight: [255, 255, 255], body: [238, 248, 255], shadow: [151, 185, 207],
      opacity: 0.68, widthScale: 1, heightScale: 1, yOffset: 0, speedScale: 1,
    },
    preview: skylandPreview,
    photo: skylandPhoto,
    sky: ['#38a9ec', '#8bd9f2', '#e3f5f4'],
    land: '#4b9a79',
    ground: ['#d9ce86', '#85bd54'],
    weather: ['clouds', 'rain', 'wind'],
    accent: '#2bb5f0',
    backdrop: ['#07141a', '#0c2a2a'],
    atmosphere: {
      rainDensity: 0.48,
      snowDensity: 0,
      fogOpacity: 0,
      fogColor: [174, 191, 211],
      rainColor: '#d9f4ff',
      snowColor: '#f5fcff',
      particleCount: 6,
      particleColor: '#effbff',
      particleType: 'mote',
    },
    pipeTheme: {
      colors: ['#7898a2', '#e9f5ee', '#b6d4d0', '#567d8b'],
      outline: '#456773',
      highlight: '#ffffff',
      detail: '#d9f5f0',
      pattern: 'cloud',
    },
  },
  'sunset-valley': {
    id: 'sunset-valley',
    name: 'Sunset Valley',
    description: 'Golden light over a warm valley',
    theme: 'sunset',
    cloudStyle: {
      highlight: [255, 218, 191], body: [239, 157, 151], shadow: [113, 70, 103],
      opacity: 0.62, widthScale: 1.12, heightScale: 0.86, yOffset: 16, speedScale: 0.75,
    },
    preview: sunsetPreview,
    photo: sunsetPhoto,
    sky: ['#5e397f', '#e16a7c', '#ffc27e'],
    land: '#a74d62',
    ground: ['#bc8051', '#6b513b'],
    weather: ['rain', 'wind'],
    accent: '#ffc21a',
    backdrop: ['#24101f', '#8a3d32'],
    atmosphere: {
      rainDensity: 0.28,
      snowDensity: 0,
      fogOpacity: 0,
      fogColor: [255, 195, 160],
      rainColor: '#ffe0c2',
      snowColor: '#fff7ed',
      particleCount: 8,
      particleColor: '#ffc27e',
      particleType: 'dust',
    },
    lighting: {
      type: 'sunset',
      x: 0.72,
      y: 0.82,
      radius: 0.95,
      stops: ['rgba(255, 176, 112, 0.18)', 'rgba(255, 136, 102, 0.08)', 'rgba(255, 110, 82, 0)'],
    },
    pipeTheme: {
      colors: ['#9a482e', '#f28c45', '#d96337', '#652e36'],
      outline: '#572a31',
      highlight: '#ffe0a3',
      detail: '#ffc27e',
      pattern: 'bands',
    },
  },
  'night-city': {
    id: 'night-city',
    name: 'Night City',
    description: 'Moonlight over a glowing skyline',
    theme: 'night',
    cloudStyle: {
      highlight: [163, 183, 220], body: [100, 122, 162], shadow: [29, 42, 70],
      opacity: 0.38, widthScale: 1.22, heightScale: 0.78, yOffset: 18, speedScale: 0.52,
    },
    preview: nightCityPreview,
    photo: nightCityPhoto,
    sky: ['#08142e', '#172b50', '#536084'],
    land: '#18243c',
    ground: ['#56536b', '#24263c'],
    weather: ['rain', 'fog'],
    accent: '#ff5fa2',
    backdrop: ['#050711', '#17294f'],
    atmosphere: {
      rainDensity: 0.4,
      snowDensity: 0,
      fogOpacity: 0.2,
      fogColor: [149, 178, 222],
      rainColor: '#a9caff',
      snowColor: '#eaf2ff',
      particleCount: 7,
      particleColor: '#9eeaff',
      particleType: 'mote',
    },
    lighting: {
      type: 'moonlight',
      x: 0.82,
      y: 0.16,
      radius: 0.9,
      stops: ['rgba(147, 190, 255, 0.16)', 'rgba(110, 157, 238, 0.05)', 'rgba(110, 157, 238, 0)'],
    },
    pipeTheme: {
      colors: ['#20244d', '#5546a8', '#393b82', '#11152f'],
      outline: '#100e2b',
      highlight: '#ff5fa2',
      detail: '#9eeaff',
      pattern: 'circuit',
    },
  },
  snowfall: {
    id: 'snowfall',
    name: 'Snowfall',
    description: 'Blue ice and snow-capped peaks',
    theme: 'snow',
    cloudStyle: {
      highlight: [255, 255, 255], body: [220, 241, 250], shadow: [130, 172, 192],
      opacity: 0.76, widthScale: 1.08, heightScale: 1.05, yOffset: -8, speedScale: 0.82,
    },
    preview: snowfallPreview,
    photo: snowfallPhoto,
    sky: ['#70b9e5', '#b9e2f2', '#edf8f7'],
    land: '#8fb9cb',
    ground: ['#e5f3f4', '#9ccbd7'],
    weather: ['snow', 'wind'],
    accent: '#2bb5f0',
    backdrop: ['#07141a', '#0c2a2a'],
    atmosphere: {
      rainDensity: 0,
      snowDensity: 0.62,
      fogOpacity: 0,
      fogColor: [204, 230, 242],
      rainColor: '#d9f4ff',
      snowColor: '#f6fdff',
      particleCount: 5,
      particleColor: '#ffffff',
      particleType: 'mote',
    },
    pipeTheme: {
      colors: ['#5c91aa', '#dff7ff', '#9fd1e7', '#477b96'],
      outline: '#38677f',
      highlight: '#ffffff',
      detail: '#eafaff',
      pattern: 'ice',
    },
  },
  jungle: {
    id: 'jungle',
    name: 'Jungle',
    description: 'Tropical canopy, vines and mist',
    theme: 'jungle',
    cloudStyle: {
      highlight: [197, 220, 183], body: [134, 174, 143], shadow: [49, 91, 73],
      opacity: 0.42, widthScale: 1.32, heightScale: 0.9, yOffset: 72, speedScale: 0.42,
    },
    preview: junglePreview,
    photo: junglePhoto,
    sky: ['#1d5361', '#539783', '#b1cc83'],
    land: '#205e45',
    ground: ['#6b9b47', '#294b35'],
    weather: ['rain', 'fog', 'wind'],
    accent: '#b6f23a',
    backdrop: ['#071913', '#1d5361'],
    atmosphere: {
      rainDensity: 0.38,
      snowDensity: 0,
      fogOpacity: 0.2,
      fogColor: [145, 190, 160],
      rainColor: '#d4f4e3',
      snowColor: '#f5fff5',
      particleCount: 12,
      particleColor: '#b6f23a',
      particleType: 'mote',
    },
    pipeTheme: {
      colors: ['#4b3022', '#91623d', '#70482d', '#30251d'],
      outline: '#281d17',
      highlight: '#c89b65',
      detail: '#75b84e',
      pattern: 'vines',
    },
    hazard: { type: 'thorn', color: '#b6f23a', outline: '#294b35' },
  },
  desert: {
    id: 'desert',
    name: 'Desert Dunes',
    description: 'Sun-baked canyons and golden sands',
    theme: 'desert',
    cloudStyle: {
      highlight: [255, 235, 194], body: [224, 185, 137], shadow: [149, 112, 82],
      opacity: 0.42, widthScale: 1.55, heightScale: 0.62, yOffset: 80, speedScale: 0.36,
    },
    preview: desertPreview,
    photo: desertPhoto,
    sky: ['#70b5c8', '#f0c77b', '#ffe4a3'],
    land: '#bd7644',
    ground: ['#e5b968', '#a85c37'],
    weather: ['wind'],
    accent: '#ffcf70',
    backdrop: ['#26171a', '#8e4a35'],
    atmosphere: {
      rainDensity: 0,
      snowDensity: 0,
      fogOpacity: 0,
      fogColor: [235, 190, 135],
      rainColor: '#ffe0c2',
      snowColor: '#fff7ed',
      particleCount: 15,
      particleColor: '#f5c979',
      particleType: 'dust',
    },
    pipeTheme: {
      colors: ['#8c4d35', '#e3a34f', '#c57a3e', '#713c32'],
      outline: '#5e342d',
      highlight: '#ffe0a3',
      detail: '#f5c979',
      pattern: 'sandstone',
    },
  },
  ocean: {
    id: 'ocean',
    name: 'Coral Ocean',
    description: 'A blue deep-sea flight through coral reefs',
    theme: 'ocean',
    cloudStyle: {
      highlight: [209, 250, 244], body: [139, 213, 211], shadow: [61, 133, 154],
      opacity: 0.52, widthScale: 1.42, heightScale: 0.72, yOffset: 64, speedScale: 0.48,
    },
    preview: oceanPreview,
    photo: oceanPhoto,
    sky: ['#087eaa', '#22b8b2', '#b5e7cc'],
    land: '#087e8b',
    ground: ['#62c7ae', '#087d88'],
    weather: ['rain', 'wind'],
    accent: '#4be4d2',
    backdrop: ['#041c37', '#087e8b'],
    atmosphere: {
      rainDensity: 0.22,
      snowDensity: 0,
      fogOpacity: 0,
      fogColor: [150, 231, 220],
      rainColor: '#b7fff1',
      snowColor: '#f2fffc',
      particleCount: 8,
      particleColor: '#a7fff0',
      particleType: 'bubble',
    },
    lighting: { type: 'caustics', color: '#b7fff1', opacity: 0.075 },
    pipeTheme: {
      colors: ['#075985', '#22b8b2', '#0e8e9b', '#063b63'],
      outline: '#032f4d',
      highlight: '#a7fff0',
      detail: '#70f0dc',
      pattern: 'bubbles',
    },
    hazard: { type: 'whirlpool', color: '#4be4d2', outline: '#063b63' },
  },
  volcano: {
    id: 'volcano',
    name: 'Volcano',
    description: 'Smoldering volcanic rock and glowing lava',
    theme: 'volcanic',
    cloudStyle: {
      highlight: [178, 145, 147], body: [94, 72, 81], shadow: [35, 29, 39],
      opacity: 0.58, widthScale: 1.3, heightScale: 0.88, yOffset: 42, speedScale: 0.3,
      glow: [238, 100, 55],
    },
    preview: volcanoPreview,
    photo: volcanoPhoto,
    sky: ['#281b35', '#8e3d42', '#f08345'],
    land: '#4b3038',
    ground: ['#6c4140', '#241e2a'],
    weather: ['fog', 'wind'],
    accent: '#ff7445',
    backdrop: ['#170f1d', '#5f2634'],
    atmosphere: {
      rainDensity: 0,
      snowDensity: 0,
      fogOpacity: 0.16,
      fogColor: [210, 142, 128],
      rainColor: '#ffd0b5',
      snowColor: '#fff7ed',
      particleCount: 12,
      particleColor: '#ff9a54',
      particleType: 'ember',
    },
    lighting: {
      type: 'volcano',
      x: 0.5,
      y: 1,
      radius: 1.05,
      stops: ['rgba(255, 115, 55, 0.2)', 'rgba(237, 80, 48, 0.08)', 'rgba(237, 80, 48, 0)'],
    },
    pipeTheme: {
      colors: ['#28252d', '#66505a', '#49343e', '#1c1a22'],
      outline: '#17151b',
      highlight: '#ff8a45',
      detail: '#ffc15e',
      pattern: 'lava',
    },
    hazard: { type: 'ember', color: '#ff7445', outline: '#ffc15e' },
  },
  christmas: {
    id: 'christmas',
    name: 'Christmas',
    description: 'A snowy Nativity scene with festive lights and exclusive Yesappa music',
    theme: 'christmas',
    cloudStyle: {
      highlight: [255, 255, 255], body: [224, 241, 250], shadow: [134, 171, 192],
      opacity: 0.7, widthScale: 1.15, heightScale: 0.95, yOffset: 4, speedScale: 0.62,
    },
    preview: christmasPreview,
    photo: christmasPreview,
    backgroundAssetId: 'background.christmas',
    exclusiveTrackId: 'yesappa',
    sky: ['#07142d', '#173a5b', '#a9cfdf'],
    land: '#d9edf4',
    ground: ['#f8fdff', '#b9dbe8'],
    weather: ['snow', 'wind'],
    accent: '#e8c85b',
    backdrop: ['#07142d', '#173a5b'],
    atmosphere: {
      rainDensity: 0,
      snowDensity: 0.42,
      fogOpacity: 0,
      fogColor: [199, 224, 240],
      rainColor: '#d9f4ff',
      snowColor: '#fff9e8',
      particleCount: 4,
      particleColor: '#fff5db',
      particleType: 'mote',
    },
    pipeTheme: {
      colors: ['#a51d35', '#f4e9d1', '#22835d', '#702138'],
      outline: '#592034',
      highlight: '#fff5db',
      detail: '#e8c85b',
      pattern: 'bands',
    },
  },
};

export const MAP_LIST = Object.values(MAPS);

export function getMap(mapId) {
  return MAPS[mapId] || MAPS[DEFAULT_MAP_ID];
}

export function getSelectedMapId() {
  const storedMapId = safeStorage.getItem(SELECTED_MAP_STORAGE_KEY, DEFAULT_MAP_ID);
  return MAPS[storedMapId] ? storedMapId : DEFAULT_MAP_ID;
}

export function saveSelectedMap(mapId) {
  const selectedMapId = MAPS[mapId] ? mapId : DEFAULT_MAP_ID;
  safeStorage.setItem(SELECTED_MAP_STORAGE_KEY, selectedMapId);
  return selectedMapId;
}