import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

import { createChapelEnvMap, loadChapelPhotoEnvMap } from './envmap.js';
import { buildChapel } from './chapel.js';
import { CandleSystem } from './candle.js';
import { AtmosphereController } from './atmosphere.js';
import { ChapelAudioEngine } from './audio.js';
import { setupUI, PIVOT_EPS } from './ui.js';

const FilmicFinishShader = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uVignette: { value: 0.20 },
    uGrain: { value: 0.012 }
  },
  vertexShader: /* glsl */`
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */`
    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform float uVignette;
    uniform float uGrain;
    varying vec2 vUv;

    float hash12(vec2 p) {
      vec3 p3 = fract(vec3(p.xyx) * 0.1031);
      p3 += dot(p3, p3.yzx + 33.33);
      return fract((p3.x + p3.y) * p3.z);
    }

    void main() {
      vec4 col = texture2D(tDiffuse, vUv);
      // Restrained photographic color grade matching aged limestone chapel reference
      float lum = dot(col.rgb, vec3(0.2126, 0.7152, 0.0722));
      col.rgb = mix(vec3(lum), col.rgb, 0.88);
      // Soft shadow toe lift prevents dead black crush in stone crevices
      col.rgb = col.rgb * 0.985 + vec3(0.008, 0.0075, 0.007);

      vec2 centered = vUv - 0.5;
      float r2 = dot(centered, centered);
      float vig = 1.0 - smoothstep(0.20, 0.80, r2) * uVignette;
      col.rgb *= vig;

      // Subtle dithered film grain eliminates 8-bit dark shadow banding
      float n = hash12(gl_FragCoord.xy + fract(uTime * 13.7) * 100.0) - 0.5;
      col.rgb = clamp(col.rgb + n * uGrain, 0.0, 1.0);
      gl_FragColor = col;
    }
  `
};

const container = document.getElementById('canvas-wrap');
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.AgXToneMapping;
renderer.toneMappingExposure = 1.06;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
container.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#040406');
const fallbackEnv = createChapelEnvMap(renderer);
scene.environment = fallbackEnv;
loadChapelPhotoEnvMap(renderer, './assets/chapel_env.webp', (photoEnv) => {
  scene.environment = photoEnv;
  fallbackEnv.dispose();
});
scene.environmentIntensity = 0.45;
const sceneFog = new THREE.FogExp2('#040406', 0.015);
scene.fog = sceneFog;

const camera = new THREE.PerspectiveCamera(48, window.innerWidth / window.innerHeight, 0.03, 60);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.07;
controls.enablePan = false;
controls.enableZoom = false;
controls.minDistance = PIVOT_EPS;
controls.maxDistance = PIVOT_EPS;
controls.minAzimuthAngle = -Infinity;
controls.maxAzimuthAngle = Infinity;
controls.minPolarAngle = 0.06;
controls.maxPolarAngle = Math.PI - 0.06;

const initW = window.innerWidth;
const initH = window.innerHeight;
const hdrTarget = new THREE.WebGLRenderTarget(initW, initH, {
  type: THREE.HalfFloatType,
  samples: 4
});

const composer = new EffectComposer(renderer, hdrTarget);
composer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
composer.setSize(initW, initH);
composer.addPass(new RenderPass(scene, camera));

const gtaoPass = new GTAOPass(scene, camera, initW, initH);
gtaoPass.output = GTAOPass.OUTPUT.Default;
gtaoPass.blendIntensity = 0.68;
gtaoPass.updateGtaoMaterial({
  radius: 0.36,
  distanceExponent: 1.5,
  thickness: 0.9,
  scale: 1.0,
  samples: 8,
  distanceFallOff: 1.0
});
composer.addPass(gtaoPass);

const bloomPass = new UnrealBloomPass(
  new THREE.Vector2(initW, initH),
  0.34,
  0.45,
  1.10
);
composer.addPass(bloomPass);
composer.addPass(new OutputPass());

const filmicPass = new ShaderPass(FilmicFinishShader);
composer.addPass(filmicPass);

const chapel = buildChapel(scene);
const candleSys = new CandleSystem(scene, chapel.altarGroup, chapel.brassMat);
const atmosphere = new AtmosphereController(scene, sceneFog, chapel, candleSys.sharedUniforms);
const audioEngine = new ChapelAudioEngine();

let useComposer = true;
function setQualityMode(mode) {
  candleSys.setQuality(mode);
  atmosphere.setQuality(mode);
  if (mode === 'high') {
    const pr = Math.min(window.devicePixelRatio, 1.5);
    renderer.setPixelRatio(pr);
    composer.setPixelRatio(pr);
    renderer.shadowMap.enabled = true;
    gtaoPass.enabled = true;
    filmicPass.enabled = true;
    useComposer = true;
  } else if (mode === 'medium') {
    const pr = Math.min(window.devicePixelRatio, 1.5);
    renderer.setPixelRatio(pr);
    composer.setPixelRatio(pr);
    renderer.shadowMap.enabled = true;
    gtaoPass.enabled = false;
    filmicPass.enabled = true;
    useComposer = true;
  } else {
    renderer.setPixelRatio(1);
    renderer.shadowMap.enabled = false;
    gtaoPass.enabled = false;
    useComposer = false;
  }
  const w = window.innerWidth;
  const h = window.innerHeight;
  renderer.setSize(w, h);
  composer.setSize(w, h);
  gtaoPass.setSize(w, h);
}

const ui = setupUI({ camera, controls, chapel, candleSys, atmosphere, audioEngine, bloomPass, setQualityMode });

const clock = new THREE.Clock();

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  const elapsed = clock.getElapsedTime();

  chapel.windowUniforms.uTime.value = elapsed;
  chapel.shaftUniforms.uTime.value = elapsed;
  filmicPass.uniforms.uTime.value = elapsed;

  const heightChanged = candleSys.update(dt, elapsed, atmosphere.candleDominance);
  atmosphere.updateDynamic(elapsed, candleSys);
  audioEngine.updateDynamic(candleSys.sharedUniforms.uWind.value, candleSys.anyLit());
  ui.update(dt, heightChanged);

  controls.update();
  if (useComposer) {
    composer.render();
  } else {
    renderer.render(scene, camera);
  }
}

window.addEventListener('resize', () => {
  const w = window.innerWidth;
  const h = window.innerHeight;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
  composer.setSize(w, h);
  gtaoPass.setSize(w, h);
});

animate();
