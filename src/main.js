import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

import { createChapelEnvMap, loadChapelPhotoEnvMap } from './envmap.js';
import { buildChapel } from './chapel.js';
import { CandleSystem } from './candle.js';
import { AtmosphereController } from './atmosphere.js';
import { ChapelAudioEngine } from './audio.js';
import { setupUI, PIVOT_EPS } from './ui.js';

const container = document.getElementById('canvas-wrap');
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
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
scene.environmentIntensity = 0.42;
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

const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));

const bloomPass = new UnrealBloomPass(
  new THREE.Vector2(window.innerWidth, window.innerHeight),
  0.36,
  0.45,
  1.12
);
composer.addPass(bloomPass);
composer.addPass(new OutputPass());

const chapel = buildChapel(scene);
const candleSys = new CandleSystem(scene, chapel.altarGroup, chapel.brassMat);
const atmosphere = new AtmosphereController(scene, sceneFog, chapel, candleSys.sharedUniforms);
const audioEngine = new ChapelAudioEngine();

let useComposer = true;
function setQualityMode(mode) {
  candleSys.setQuality(mode);
  if (mode === 'high') {
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    useComposer = true;
  } else if (mode === 'medium') {
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    renderer.shadowMap.enabled = true;
    useComposer = true;
  } else {
    renderer.setPixelRatio(1);
    renderer.shadowMap.enabled = false;
    useComposer = false;
  }
  const w = window.innerWidth;
  const h = window.innerHeight;
  renderer.setSize(w, h);
  composer.setSize(w, h);
}

const ui = setupUI({ camera, controls, chapel, candleSys, atmosphere, audioEngine, bloomPass, setQualityMode });

const clock = new THREE.Clock();

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  const elapsed = clock.getElapsedTime();

  chapel.windowUniforms.uTime.value = elapsed;
  chapel.shaftUniforms.uTime.value = elapsed;

  const heightChanged = candleSys.update(dt, elapsed, atmosphere.candleDominance);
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
});

animate();
