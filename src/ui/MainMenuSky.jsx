import { useEffect, useRef } from 'react';
import {
  MathUtils,
  Mesh,
  OrthographicCamera,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  SRGBColorSpace,
  Vector2,
  WebGLRenderer,
} from 'three';

const SKY_VERTEX_SHADER = `
  varying vec2 vUv;

  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const SKY_FRAGMENT_SHADER = `
  precision highp float;

  uniform vec2 uResolution;
  uniform float uTime;
  uniform float uNight;
  varying vec2 vUv;

  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  float valueNoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x),
      mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x),
      f.y
    );
  }

  float fbm(vec2 p) {
    float result = 0.0;
    float amplitude = 0.5;
    for (int octave = 0; octave < 5; octave++) {
      result += valueNoise(p) * amplitude;
      p = p * 2.03 + vec2(17.1, 9.2);
      amplitude *= 0.5;
    }
    return result;
  }

  vec3 renderSky(vec2 uv) {
    float daylight = 1.0 - uNight;
    float horizonBlend = pow(1.0 - uv.y, 1.35);

    vec3 dayZenith = vec3(0.10, 0.36, 0.69);
    vec3 dayHorizon = vec3(0.69, 0.83, 0.91);
    vec3 nightZenith = vec3(0.012, 0.027, 0.085);
    vec3 nightHorizon = vec3(0.16, 0.24, 0.38);
    vec3 sky = mix(
      mix(dayZenith, dayHorizon, horizonBlend),
      mix(nightZenith, nightHorizon, horizonBlend),
      uNight
    );

    float sunDistance = length((uv - vec2(0.88, 0.82)) * vec2(uResolution.x / uResolution.y, 1.0));
    float sunGlow = exp(-sunDistance * 5.2);
    float sunDisc = 1.0 - smoothstep(0.025, 0.028, sunDistance);
    sky += vec3(0.96, 0.62, 0.31) * sunGlow * daylight * 0.32;
    sky = mix(sky, vec3(1.0, 0.86, 0.62), sunDisc * daylight * 0.92);

    float moonDistance = length((uv - vec2(0.88, 0.82)) * vec2(uResolution.x / uResolution.y, 1.0));
    float moonDisc = 1.0 - smoothstep(0.024, 0.027, moonDistance);
    float moonGlow = exp(-moonDistance * 6.0);
    vec2 moonUv = (uv - vec2(0.88, 0.82)) / 0.027;
    float craterOne = 1.0 - smoothstep(0.055, 0.08, length(moonUv - vec2(-0.3, 0.2)));
    float craterTwo = 1.0 - smoothstep(0.04, 0.065, length(moonUv - vec2(0.32, -0.22)));
    float craterThree = 1.0 - smoothstep(0.035, 0.06, length(moonUv - vec2(-0.08, -0.42)));
    float moonShade = smoothstep(-0.9, 0.55, moonUv.x - moonUv.y * 0.28);
    vec3 moonColor = mix(vec3(0.37, 0.46, 0.64), vec3(0.96, 0.94, 0.82), moonShade);
    moonColor *= 1.0 - (craterOne + craterTwo + craterThree) * 0.13;
    sky += vec3(0.53, 0.66, 0.95) * moonGlow * uNight * 0.3;
    sky = mix(sky, moonColor, moonDisc * uNight);

    vec2 cloudUv = vec2(uv.x * uResolution.x / uResolution.y, uv.y);
    float broadCloud = fbm(cloudUv * vec2(2.2, 3.0) + vec2(uTime * 0.009, uTime * 0.002));
    float softDetail = fbm(cloudUv * vec2(5.3, 7.0) + vec2(uTime * 0.016, -uTime * 0.004));
    float fineDetail = valueNoise(cloudUv * vec2(25.0, 34.0) + vec2(uTime * 0.025, 0.0));
    float cloudField = broadCloud + (softDetail - 0.5) * 0.24 + (fineDetail - 0.5) * 0.06;
    float cloudDensity = smoothstep(0.49, 0.65, cloudField);
    cloudDensity *= smoothstep(0.17, 0.34, uv.y) * (1.0 - smoothstep(0.87, 0.99, uv.y));

    float cloudLight = smoothstep(0.3, 0.95, 1.0 - sunDistance);
    vec3 dayCloud = mix(vec3(0.46, 0.57, 0.67), vec3(0.98, 0.98, 0.94), cloudLight * 0.7 + 0.22);
    vec3 nightCloud = mix(vec3(0.12, 0.17, 0.27), vec3(0.49, 0.58, 0.73), cloudLight * 0.45 + 0.22);
    vec3 cloudColor = mix(dayCloud, nightCloud, uNight);
    float cloudOpacity = mix(0.78, 0.42, uNight) * cloudDensity;
    sky = mix(sky, cloudColor, cloudOpacity);
    sky = mix(sky, moonColor, moonDisc * uNight * (1.0 - cloudDensity * 0.45));
    sky += vec3(0.53, 0.66, 0.95) * moonGlow * uNight * (1.0 - cloudDensity * 0.55) * 0.3;

    vec2 starGrid = floor(uv * vec2(104.0, 62.0));
    vec2 starLocal = fract(uv * vec2(104.0, 62.0)) - 0.5;
    float starSeed = hash21(starGrid);
    vec2 starOffset = vec2(hash21(starGrid + 3.7), hash21(starGrid + 8.3)) * 0.58 - 0.29;
    float starPoint = 1.0 - smoothstep(0.018, 0.045, length(starLocal - starOffset));
    float starTwinkle = 0.55 + 0.45 * sin(uTime * (1.2 + starSeed * 2.4) + starSeed * 80.0);
    float stars = step(0.985, starSeed) * starPoint * starTwinkle;
    float nightVisibility = uNight * smoothstep(0.2, 0.58, uv.y) * (1.0 - cloudDensity * 0.8);
    sky += vec3(0.75, 0.83, 1.0) * stars * nightVisibility;

    float distantRidge = 0.18
      + (valueNoise(vec2(uv.x * 5.5, 0.7)) - 0.5) * 0.09
      + sin(uv.x * 17.0 + 1.1) * 0.012
      + sin(uv.x * 39.0) * 0.006;
    float distantLand = 1.0 - smoothstep(distantRidge - 0.002, distantRidge + 0.002, uv.y);
    vec3 dayDistantLand = vec3(0.22, 0.40, 0.38);
    vec3 nightDistantLand = vec3(0.045, 0.09, 0.15);
    sky = mix(sky, mix(dayDistantLand, nightDistantLand, uNight), distantLand);

    float nearRidge = 0.075
      + (valueNoise(vec2(uv.x * 3.8, 2.4)) - 0.5) * 0.065
      + sin(uv.x * 12.0 + 2.0) * 0.012;
    float nearLand = 1.0 - smoothstep(nearRidge - 0.002, nearRidge + 0.002, uv.y);
    vec3 dayNearLand = vec3(0.16, 0.34, 0.23);
    vec3 nightNearLand = vec3(0.025, 0.055, 0.095);
    sky = mix(sky, mix(dayNearLand, nightNearLand, uNight), nearLand);

    return sky;
  }

  void main() {
    vec3 color = renderSky(vUv);
    gl_FragColor = vec4(color, 1.0);
    #include <colorspace_fragment>
  }
`;

export function MainMenuSky({ isNight }) {
  const canvasRef = useRef(null);
  const sceneStateRef = useRef(null);
  const isNightRef = useRef(isNight);

  useEffect(() => {
    isNightRef.current = isNight;
    const state = sceneStateRef.current;
    if (!state) return;

    state.transitionFrom = state.uniforms.uNight.value;
    state.targetNight = isNight ? 1 : 0;
    state.transitionStarted = performance.now();
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      state.renderStatic();
    }
  }, [isNight]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;

    let renderer;
    try {
      renderer = new WebGLRenderer({
        canvas,
        antialias: false,
        alpha: false,
        powerPreference: 'low-power',
      });
    } catch (error) {
      console.error('Unable to initialize the Three.js main-menu sky.', error);
      return undefined;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.35));
    renderer.outputColorSpace = SRGBColorSpace;

    const scene = new Scene();
    const camera = new OrthographicCamera(-1, 1, 1, -1, 0.1, 10);
    camera.position.z = 1;

    const uniforms = {
      uResolution: { value: new Vector2(1, 1) },
      uTime: { value: 0 },
      uNight: { value: isNightRef.current ? 1 : 0 },
    };
    const material = new ShaderMaterial({
      uniforms,
      vertexShader: SKY_VERTEX_SHADER,
      fragmentShader: SKY_FRAGMENT_SHADER,
      depthTest: false,
      depthWrite: false,
    });
    const geometry = new PlaneGeometry(2, 2);
    const sky = new Mesh(geometry, material);
    sky.frustumCulled = false;
    scene.add(sky);

    const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)');
    const state = {
      uniforms,
      transitionFrom: uniforms.uNight.value,
      targetNight: uniforms.uNight.value,
      transitionStarted: performance.now(),
      renderStatic: () => {
        uniforms.uNight.value = state.targetNight;
        renderer.render(scene, camera);
      },
    };
    sceneStateRef.current = state;

    let frameId = 0;
    let lastFrameTime = 0;
    let elapsed = 0;
    let disposed = false;

    const resize = () => {
      const { width, height } = canvas.getBoundingClientRect();
      if (!width || !height) return;
      renderer.setSize(width, height, false);
      uniforms.uResolution.value.set(width, height);
      if (motionPreference.matches) renderer.render(scene, camera);
    };

    const renderFrame = (now) => {
      frameId = 0;
      if (disposed || document.hidden) return;

      if (now - lastFrameTime >= 33) {
        const delta = lastFrameTime ? Math.min((now - lastFrameTime) / 1000, 0.1) : 0;
        lastFrameTime = now;
        if (!motionPreference.matches) elapsed += delta;

        const transitionProgress = Math.min(1, (now - state.transitionStarted) / 4000);
        const easedProgress = transitionProgress * transitionProgress * (3 - 2 * transitionProgress);
        uniforms.uNight.value = motionPreference.matches
          ? state.targetNight
          : MathUtils.lerp(state.transitionFrom, state.targetNight, easedProgress);
        uniforms.uTime.value = elapsed;
        renderer.render(scene, camera);
      }

      if (!motionPreference.matches) frameId = window.requestAnimationFrame(renderFrame);
    };

    const startRendering = () => {
      if (!frameId && !disposed && !document.hidden && !motionPreference.matches) {
        frameId = window.requestAnimationFrame(renderFrame);
      } else if (motionPreference.matches && !document.hidden) {
        uniforms.uNight.value = state.targetNight;
        renderer.render(scene, camera);
      }
    };

    const handleVisibilityChange = () => {
      if (document.hidden) {
        if (frameId) window.cancelAnimationFrame(frameId);
        frameId = 0;
        lastFrameTime = 0;
      } else {
        startRendering();
      }
    };

    const handleMotionChange = () => {
      if (frameId) window.cancelAnimationFrame(frameId);
      frameId = 0;
      lastFrameTime = 0;
      startRendering();
    };

    resize();
    renderer.render(scene, camera);
    startRendering();
    window.addEventListener('resize', resize);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    motionPreference.addEventListener('change', handleMotionChange);

    return () => {
      disposed = true;
      if (frameId) window.cancelAnimationFrame(frameId);
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      motionPreference.removeEventListener('change', handleMotionChange);
      sceneStateRef.current = null;
      geometry.dispose();
      material.dispose();
      renderer.dispose();
    };
  }, []);

  return <canvas className="menu-sky-canvas" ref={canvasRef} aria-hidden="true" />;
}
