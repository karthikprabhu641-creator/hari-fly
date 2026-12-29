import {
  ACESFilmicToneMapping,
  Color,
  DirectionalLight,
  EquirectangularReflectionMapping,
  Mesh,
  MeshStandardMaterial,
  PCFSoftShadowMap,
  PerspectiveCamera,
  PlaneGeometry,
  PMREMGenerator,
  Scene,
  SphereGeometry,
  SRGBColorSpace,
  WebGLRenderer,
} from 'three';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import hdriUrl from '../../assets/environment/kloofendal_48d_partly_cloudy_1k.hdr?url';
import { DEFAULT_MAP_ID, getMap } from '../../config/mapConfig';

const EXPOSURE_MIN = 0.5;
const EXPOSURE_MAX = 2;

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

    this.renderer = new WebGLRenderer({
      canvas,
      antialias: false,
      alpha: false,
      powerPreference: 'low-power',
    });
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

    this.groundGeometry = new PlaneGeometry(180, 130);
    this.groundGeometry.rotateX(-Math.PI / 2);
    this.groundMaterial = new MeshStandardMaterial({
      color: '#49684f',
      roughness: 0.96,
      metalness: 0,
    });
    this.ground = new Mesh(this.groundGeometry, this.groundMaterial);
    this.ground.position.y = -10;
    this.ground.receiveShadow = true;
    this.scene.add(this.ground);

    this.hillGeometry = new SphereGeometry(1, 24, 14);
    this.hillMaterials = [
      new MeshStandardMaterial({ color: '#527b61', roughness: 1 }),
      new MeshStandardMaterial({ color: '#345747', roughness: 1 }),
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

  setMap(map) {
    this.groundMaterial.color.set(map.ground[1]);
    this.hillMaterials[0].color.set(map.land);
    this.hillMaterials[1].color.set(map.ground[1]);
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
    this.hillGeometry.dispose();
    this.hillMaterials.forEach((material) => material.dispose());
    this.renderer.dispose();
  }
}
