import {
  ACESFilmicToneMapping,
  Color,
  DirectionalLight,
  DataTexture,
  EquirectangularReflectionMapping,
  Mesh,
  MeshPhysicalMaterial,
  PCFSoftShadowMap,
  PerspectiveCamera,
  PlaneGeometry,
  PMREMGenerator,
  RGBAFormat,
  RepeatWrapping,
  Scene,
  SphereGeometry,
  SRGBColorSpace,
  UnsignedByteType,
  Vector2,
  WebGLRenderer,
} from 'three';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { Reflector } from 'three/addons/objects/Reflector.js';
import hdriUrl from '../../assets/environment/kloofendal_48d_partly_cloudy_1k.hdr?url';
import { DEFAULT_MAP_ID, getMap } from '../../config/mapConfig';

const EXPOSURE_MIN = 0.5;
const EXPOSURE_MAX = 2;
const MATERIAL_SETTINGS_DEFAULTS = Object.freeze({
  displacementScale: 0.85,
  roughness: 0.88,
  aoIntensity: 0.8,
});
const MATERIAL_SETTING_RANGES = {
  displacementScale: [0, 1.5],
  roughness: [0, 1],
  aoIntensity: [0, 2],
};
const REFLECTION_SETTINGS_DEFAULTS = Object.freeze({
  enabled: true,
  strength: 0.7,
});
const REFLECTION_STRENGTH_RANGE = [0, 1];

const WET_REFLECTOR_SHADER = {
  ...Reflector.ReflectorShader,
  vertexShader: Reflector.ReflectorShader.vertexShader
    .replace(
      'varying vec4 vUv;',
      'varying vec4 vUv;\n\t\tvarying vec2 vSurfaceUv;'
    )
    .replace(
      'vUv = textureMatrix * vec4( position, 1.0 );',
      'vUv = textureMatrix * vec4( position, 1.0 );\n\t\t\tvSurfaceUv = uv;'
    ),
  fragmentShader: Reflector.ReflectorShader.fragmentShader
    .replace(
      'varying vec4 vUv;',
      `varying vec4 vUv;
      varying vec2 vSurfaceUv;
      uniform sampler2D uRoughnessMap;
      uniform float uWetStrength;
      uniform vec2 uTexelSize;
      uniform float uBlurRadius;`
    )
    .replace(
      'vec4 base = texture2DProj( tDiffuse, vUv );\n\t\t\tgl_FragColor = vec4( blendOverlay( base.rgb, color ), 1.0 );',
      `vec2 blurStep = uTexelSize * uBlurRadius * vUv.w;
      vec3 reflection = texture2DProj( tDiffuse, vUv ).rgb * 0.4;
      reflection += texture2DProj( tDiffuse, vUv + vec4( blurStep.x, 0.0, 0.0, 0.0 ) ).rgb * 0.15;
      reflection += texture2DProj( tDiffuse, vUv - vec4( blurStep.x, 0.0, 0.0, 0.0 ) ).rgb * 0.15;
      reflection += texture2DProj( tDiffuse, vUv + vec4( 0.0, blurStep.y, 0.0, 0.0 ) ).rgb * 0.15;
      reflection += texture2DProj( tDiffuse, vUv - vec4( 0.0, blurStep.y, 0.0, 0.0 ) ).rgb * 0.15;
      float surfaceRoughness = texture2D( uRoughnessMap, vSurfaceUv ).r;
      float wetMask = 1.0 - smoothstep( 0.34, 0.72, surfaceRoughness );
      gl_FragColor = vec4( blendOverlay( reflection, color ), wetMask * uWetStrength );`
    ),
};

function createSurfaceMaps() {
  const width = 256;
  const height = 256;
  const createTexture = (sample) => {
    const data = new Uint8Array(width * height * 4);
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        const u = x / width;
        const v = y / height;
        const index = (y * width + x) * 4;
        const value = Math.round(sample(u, v));
        data[index] = value;
        data[index + 1] = value;
        data[index + 2] = value;
        data[index + 3] = 255;
      }
    }

    const texture = new DataTexture(data, width, height, RGBAFormat, UnsignedByteType);
    texture.wrapS = RepeatWrapping;
    texture.wrapT = RepeatWrapping;
    texture.needsUpdate = true;
    return texture;
  };
  const tau = Math.PI * 2;

  return {
    displacement: createTexture((u, v) => (
      128
      + Math.sin(tau * u * 3) * Math.cos(tau * v * 2) * 26
      + Math.sin(tau * (u * 7 + v * 5)) * 12
      + Math.cos(tau * (u * 13 - v * 11)) * 5
    )),
    roughness: createTexture((u, v) => (
      150 + Math.sin(tau * u * 17) * Math.cos(tau * v * 13) * 43
      + Math.sin(tau * (u * 31 + v * 29)) * 24
    )),
    ao: createTexture((u, v) => (
      176 - Math.max(0, Math.sin(tau * u * 5) * Math.cos(tau * v * 4)) * 64
      + Math.sin(tau * (u * 19 - v * 17)) * 14
    )),
  };
}

export function clampEnvironmentMaterialSettings(settings = {}) {
  return Object.fromEntries(
    Object.entries(MATERIAL_SETTING_RANGES).map(([key, [min, max]]) => {
      const value = Number(settings[key]);
      return [key, Number.isFinite(value)
        ? Math.max(min, Math.min(max, value))
        : MATERIAL_SETTINGS_DEFAULTS[key]];
    })
  );
}

export function getDefaultEnvironmentMaterialSettings() {
  return { ...MATERIAL_SETTINGS_DEFAULTS };
}

export function clampEnvironmentReflectionSettings(settings = {}) {
  const strength = Number(settings.strength);
  return {
    enabled: settings.enabled === undefined
      ? REFLECTION_SETTINGS_DEFAULTS.enabled
      : Boolean(settings.enabled),
    strength: Number.isFinite(strength)
      ? Math.max(REFLECTION_STRENGTH_RANGE[0], Math.min(REFLECTION_STRENGTH_RANGE[1], strength))
      : REFLECTION_SETTINGS_DEFAULTS.strength,
  };
}

export function getDefaultEnvironmentReflectionSettings() {
  return { ...REFLECTION_SETTINGS_DEFAULTS };
}

export function clampEnvironmentExposure(value) {
  return Math.max(EXPOSURE_MIN, Math.min(EXPOSURE_MAX, Number(value) || 1));
}

export class GameEnvironmentRenderer {
  constructor(canvas, { exposure = 1, onReady, onError } = {}) {
    this.canvas = canvas;
    this.onReady = onReady;
    this.onError = onError;
    this.disposed = false;
    this.ready = false;
    this.hdriTexture = null;
    this.environmentTarget = null;
    this.width = 1;
    this.height = 1;
    this.materialSettings = getDefaultEnvironmentMaterialSettings();
    this.reflectionSettings = getDefaultEnvironmentReflectionSettings();

    this.renderer = new WebGLRenderer({
      canvas,
      antialias: false,
      alpha: false,
      powerPreference: 'low-power',
    });
    this.surfaceMaps = createSurfaceMaps();
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    this.renderer.outputColorSpace = SRGBColorSpace;
    this.renderer.toneMapping = ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = clampEnvironmentExposure(exposure);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = PCFSoftShadowMap;

    this.scene = new Scene();
    this.scene.background = new Color('#101b27');
    this.scene.environmentIntensity = 0.65;
    this.camera = new PerspectiveCamera(48, 1, 0.1, 240);
    this.camera.position.set(0, 3, 35);
    this.camera.lookAt(0, -1, 0);

    this.pmremGenerator = new PMREMGenerator(this.renderer);
    this.pmremGenerator.compileEquirectangularShader();

    this.keyLight = new DirectionalLight(0xffedcf, 3);
    this.keyLight.position.set(-13, 20, 17);
    this.keyLight.target.position.set(0, -8, 0);
    this.keyLight.castShadow = true;
    this.keyLight.shadow.mapSize.set(1024, 1024);
    this.keyLight.shadow.camera.left = -24;
    this.keyLight.shadow.camera.right = 24;
    this.keyLight.shadow.camera.top = 22;
    this.keyLight.shadow.camera.bottom = -20;
    this.keyLight.shadow.camera.near = 0.5;
    this.keyLight.shadow.camera.far = 90;
    this.keyLight.shadow.bias = -0.00015;
    this.keyLight.shadow.radius = 4;
    this.scene.add(this.keyLight, this.keyLight.target);

    this.groundGeometry = new PlaneGeometry(180, 130, 120, 88);
    this.groundGeometry.rotateX(-Math.PI / 2);
    this.groundGeometry.setAttribute('uv2', this.groundGeometry.attributes.uv);
    this.groundMaterial = new MeshPhysicalMaterial({
      color: '#49684f',
      roughness: this.materialSettings.roughness,
      metalness: 0,
      displacementMap: this.surfaceMaps.displacement,
      displacementScale: this.materialSettings.displacementScale,
      displacementBias: -this.materialSettings.displacementScale / 2,
      roughnessMap: this.surfaceMaps.roughness,
      aoMap: this.surfaceMaps.ao,
      aoMapIntensity: this.materialSettings.aoIntensity,
      clearcoat: 0,
      clearcoatRoughness: 0.4,
    });
    this.ground = new Mesh(this.groundGeometry, this.groundMaterial);
    this.ground.position.y = -10;
    this.ground.receiveShadow = true;
    this.scene.add(this.ground);

    this.reflectiveFloorGeometry = new PlaneGeometry(180, 130);
    this.reflectiveFloorGeometry.rotateX(-Math.PI / 2);
    this.reflectiveFloor = new Reflector(this.reflectiveFloorGeometry, {
      color: '#818a68',
      textureWidth: 512,
      textureHeight: 512,
      multisample: 0,
      shader: WET_REFLECTOR_SHADER,
    });
    this.reflectiveFloor.position.y = -9.5;
    this.reflectiveFloor.material.transparent = true;
    this.reflectiveFloor.material.depthWrite = false;
    this.reflectiveFloor.material.uniforms.uRoughnessMap = { value: this.surfaceMaps.roughness };
    this.reflectiveFloor.material.uniforms.uWetStrength = { value: this.reflectionSettings.strength };
    this.reflectiveFloor.material.uniforms.uTexelSize = {
      value: new Vector2(1 / 512, 1 / 512),
    };
    this.reflectiveFloor.material.uniforms.uBlurRadius = { value: 3.5 };
    this.reflectiveFloor.visible = this.reflectionSettings.enabled;
    this.scene.add(this.reflectiveFloor);

    this.hillGeometry = new SphereGeometry(1, 80, 56);
    this.hillGeometry.setAttribute('uv2', this.hillGeometry.attributes.uv);
    this.hillMaterials = [
      this.createTerrainMaterial('#527b61'),
      this.createTerrainMaterial('#345747'),
    ];
    this.hills = [
      { mesh: new Mesh(this.hillGeometry, this.hillMaterials[0]), x: -18, y: -11.8, z: -13, sx: 20, sy: 4.2, sz: 8 },
      { mesh: new Mesh(this.hillGeometry, this.hillMaterials[1]), x: 8, y: -12.4, z: -8, sx: 17, sy: 3.5, sz: 7 },
      { mesh: new Mesh(this.hillGeometry, this.hillMaterials[0]), x: 29, y: -12, z: -17, sx: 22, sy: 4, sz: 9 },
    ];
    this.hills.forEach(({ mesh, x, y, z, sx, sy, sz }) => {
      mesh.position.set(x, y, z);
      mesh.scale.set(sx, sy, sz);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.scene.add(mesh);
    });

    this.setMap(getMap(DEFAULT_MAP_ID));
    this.setMaterialSettings(this.materialSettings);
    this.render();

    new HDRLoader().load(
      hdriUrl,
      (texture) => {
        if (this.disposed) {
          texture.dispose();
          return;
        }

        texture.mapping = EquirectangularReflectionMapping;
        this.hdriTexture = texture;
        this.environmentTarget = this.pmremGenerator.fromEquirectangular(texture);
        this.scene.background = texture;
        this.scene.environment = this.environmentTarget.texture;
        this.ready = true;
        this.render();
        if (this.onReady) this.onReady();
      },
      undefined,
      (error) => {
        if (!this.disposed && this.onError) this.onError(error);
      }
    );
  }

  resize(width, height) {
    if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) return;
    this.width = width;
    this.height = height;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height, false);
    this.render();
  }

  setExposure(value) {
    this.renderer.toneMappingExposure = clampEnvironmentExposure(value);
    this.render();
  }

  createTerrainMaterial(color) {
    return new MeshPhysicalMaterial({
      color,
      roughness: this.materialSettings.roughness,
      metalness: 0,
      displacementMap: this.surfaceMaps.displacement,
      displacementScale: this.materialSettings.displacementScale,
      displacementBias: -this.materialSettings.displacementScale / 2,
      roughnessMap: this.surfaceMaps.roughness,
      aoMap: this.surfaceMaps.ao,
      aoMapIntensity: this.materialSettings.aoIntensity,
      clearcoat: 0,
      clearcoatRoughness: 0.32,
    });
  }

  setMaterialSettings(settings) {
    this.materialSettings = clampEnvironmentMaterialSettings({
      ...this.materialSettings,
      ...settings,
    });
    [this.groundMaterial, ...this.hillMaterials].forEach((material) => {
      material.displacementScale = this.materialSettings.displacementScale;
      material.displacementBias = -this.materialSettings.displacementScale / 2;
      material.roughness = this.materialSettings.roughness;
      material.aoMapIntensity = this.materialSettings.aoIntensity;
    });
    this.render();
    return { ...this.materialSettings };
  }

  setReflectionSettings(settings) {
    this.reflectionSettings = clampEnvironmentReflectionSettings({
      ...this.reflectionSettings,
      ...settings,
    });
    this.reflectiveFloor.visible = this.reflectionSettings.enabled;
    this.reflectiveFloor.material.uniforms.uWetStrength.value = this.reflectionSettings.strength;
    this.render();
    return { ...this.reflectionSettings };
  }

  setMap(map) {
    this.groundMaterial.color.set(map.ground[1]);
    this.hillMaterials[0].color.set(map.land);
    this.hillMaterials[1].color.set(map.ground[1]);
    const clearcoat = map.id === 'ocean' ? 0.72
      : map.id === 'volcano' ? 0.4
        : map.theme === 'snow' || map.id === 'christmas' ? 0.28
          : 0;
    [this.groundMaterial, ...this.hillMaterials].forEach((material) => {
      material.clearcoat = clearcoat;
    });
    const isNight = map.theme === 'night';
    const isVolcanic = map.theme === 'volcanic';
    this.scene.backgroundIntensity = isNight ? 0.32 : isVolcanic ? 0.5 : 0.82;
    this.scene.environmentIntensity = isNight ? 0.34 : isVolcanic ? 0.52 : 0.65;
    this.keyLight.intensity = isNight ? 0.9 : isVolcanic ? 1.6 : 2.4;
    this.render();
  }

  render() {
    if (this.disposed) return;
    this.renderer.render(this.scene, this.camera);
  }

  dispose() {
    this.disposed = true;
    if (this.hdriTexture) this.hdriTexture.dispose();
    if (this.environmentTarget) this.environmentTarget.dispose();
    this.pmremGenerator.dispose();
    this.groundGeometry.dispose();
    this.groundMaterial.dispose();
    this.reflectiveFloorGeometry.dispose();
    this.reflectiveFloor.dispose();
    this.hillGeometry.dispose();
    this.hillMaterials.forEach((material) => material.dispose());
    Object.values(this.surfaceMaps).forEach((texture) => texture.dispose());
    this.renderer.dispose();
  }
}
