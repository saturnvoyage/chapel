import * as THREE from 'three';
import { I18N } from './i18n.js';
import { CHAPEL_DIMS } from './chapel.js';
import { INITIAL_CANDLE_H } from './candle.js';
import { formatClock } from './atmosphere.js';

export const PIVOT_EPS = 0.01;

export function setupUI({ camera, controls, chapel, candleSys, atmosphere, audioEngine, bloomPass, setQualityMode }) {
  let lang = 'zh';
  let currentEyeHeight = 1.68;
  let activePreset = 'humanStand';
  let targetFov = 48;
  let camAnim = null;

  function poseFromEyeAndLook(eyePos, lookAtPoint) {
    const dir = new THREE.Vector3().subVectors(lookAtPoint, eyePos).normalize();
    return {
      eye: eyePos.clone(),
      target: eyePos.clone().addScaledVector(dir, PIVOT_EPS)
    };
  }

  function getPresets(eyeH) {
    const leftH = candleSys.candles[0].height;
    const candleTopY = CHAPEL_DIMS.ALTAR_TOP_Y + 0.178 + leftH;
    const kneelH = Math.min(eyeH, 1.12);
    const t = I18N[lang];
    const altarLookZ = CHAPEL_DIMS.ALTAR_Z - 0.20;
    const candleWorldZ = CHAPEL_DIMS.ALTAR_Z + 0.22;
    return {
      humanStand: {
        ...poseFromEyeAndLook(new THREE.Vector3(0.0, eyeH, -0.4), new THREE.Vector3(0.0, 1.82, altarLookZ)),
        fov: 48,
        label: t.cam_stand
      },
      humanKneel: {
        ...poseFromEyeAndLook(new THREE.Vector3(-1.05, kneelH, -2.85), new THREE.Vector3(0.0, 1.86, altarLookZ)),
        fov: 48,
        label: t.cam_kneel
      },
      lookBackDoor: {
        ...poseFromEyeAndLook(new THREE.Vector3(0.0, eyeH, -3.5), new THREE.Vector3(0.0, 1.65, CHAPEL_DIMS.ROOM_ENTRY_Z - 0.2)),
        fov: 50,
        label: t.cam_door
      },
      panoramaCenter: {
        ...poseFromEyeAndLook(new THREE.Vector3(0.0, eyeH, 1.35), new THREE.Vector3(0.0, 1.88, altarLookZ)),
        fov: 54,
        label: t.cam_center
      },
      candleClose: {
        ...poseFromEyeAndLook(
          new THREE.Vector3(-0.36, candleTopY + 0.01, candleWorldZ + 0.60),
          new THREE.Vector3(-CHAPEL_DIMS.CANDLE_X, candleTopY - 0.02, candleWorldZ)
        ),
        fov: 42,
        label: t.cam_candle
      },
      candleTop: {
        ...poseFromEyeAndLook(
          new THREE.Vector3(-0.38, candleTopY + 0.28, candleWorldZ + 0.44),
          new THREE.Vector3(-CHAPEL_DIMS.CANDLE_X, candleTopY - 0.01, candleWorldZ)
        ),
        fov: 42,
        label: t.cam_pool
      }
    };
  }

  function refreshStatusBar() {
    const p = getPresets(currentEyeHeight)[activePreset];
    document.getElementById('statusBox').textContent = p.label;
  }

  function refreshAtmosphereLabels() {
    const t = I18N[lang];
    document.getElementById('hourVal').textContent = `${formatClock(atmosphere.hour)} · ${t.phases[atmosphere.phaseKey]}`;
    const wKey = atmosphere.weather === 'clear' ? 'w_desc_clear' : (atmosphere.weather === 'dark' ? 'w_desc_dark' : 'w_desc_rain');
    document.getElementById('weatherVal').textContent = t[wKey];
  }

  function updateIgniteUI() {
    const t = I18N[lang];
    const [cL, cR] = candleSys.candles;
    document.getElementById('btnLightAll').classList.toggle('active', cL.lit && cR.lit);
    document.getElementById('btnSnuffAll').classList.toggle('active', !cL.lit && !cR.lit);

    const bL = document.getElementById('btnToggleLeft');
    bL.classList.toggle('active', cL.lit);
    bL.textContent = cL.lit ? t.left_lit : t.left_out;

    const bR = document.getElementById('btnToggleRight');
    bR.classList.toggle('active', cR.lit);
    bR.textContent = cR.lit ? t.right_lit : t.right_out;

    document.getElementById('btnMenuIgnite').classList.toggle('has-on', candleSys.anyLit());
  }

  function updateAudioUI() {
    const t = I18N[lang];
    const bCandle = document.getElementById('btnCandleAudio');
    bCandle.classList.toggle('active', audioEngine.candleOn);
    bCandle.textContent = audioEngine.candleOn ? t.on : t.off;

    const bWind = document.getElementById('btnWindAudio');
    bWind.classList.toggle('active', audioEngine.windOn);
    bWind.textContent = audioEngine.windOn ? t.on : t.off;

    const bRain = document.getElementById('btnRainAudio');
    bRain.classList.toggle('active', audioEngine.rainOn);
    bRain.textContent = audioEngine.rainOn ? t.on : t.off;

    const bChant = document.getElementById('btnSacredAudio');
    bChant.classList.toggle('active', audioEngine.chantOn);
    bChant.textContent = audioEngine.chantOn ? t.on : t.off;

    document.getElementById('btnMenuAudio').classList.toggle('has-on', audioEngine.anyActive());
  }

  function applyPreset(key, instant = false) {
    activePreset = key;
    const p = getPresets(currentEyeHeight)[key];
    if (!p) return;

    document.querySelectorAll('#camBar button[data-preset]').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.preset === key);
    });
    refreshStatusBar();
    targetFov = p.fov;

    if (instant) {
      controls.target.copy(p.target);
      camera.position.copy(p.eye);
      camera.fov = p.fov;
      camera.updateProjectionMatrix();
      controls.update();
      camAnim = null;
    } else {
      camAnim = {
        startTarget: controls.target.clone(),
        endTarget: p.target.clone(),
        startOffset: camera.position.clone().sub(controls.target),
        endOffset: p.eye.clone().sub(p.target),
        t: 0
      };
    }
  }

  // Icon dock popovers
  const menuButtons = document.querySelectorAll('.icon-btn[data-menu]');
  const popovers = document.querySelectorAll('.popover');

  function closeAllPopovers() {
    popovers.forEach(p => p.classList.remove('open'));
    menuButtons.forEach(b => b.classList.remove('active'));
  }

  menuButtons.forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const targetPop = document.getElementById(btn.dataset.menu);
      const willOpen = !targetPop.classList.contains('open');
      closeAllPopovers();
      if (willOpen) {
        targetPop.classList.add('open');
        btn.classList.add('active');
      }
    });
  });

  popovers.forEach(p => p.addEventListener('click', e => e.stopPropagation()));
  window.addEventListener('click', () => closeAllPopovers());

  function applyLanguage(newLang) {
    lang = newLang;
    const t = I18N[lang];
    document.documentElement.lang = lang === 'zh' ? 'zh-CN' : 'en';
    document.getElementById('btnLang').textContent = lang === 'zh' ? 'EN' : '中文';

    document.querySelectorAll('[data-i18n]').forEach(el => {
      const key = el.dataset.i18n;
      if (t[key]) el.textContent = t[key];
    });

    document.getElementById('btnMenuCamera').title = t.tip_camera;
    document.getElementById('btnMenuIgnite').title = t.tip_ignite;
    document.getElementById('btnMenuTime').title = t.tip_time;
    document.getElementById('btnMenuPhysics').title = t.tip_physics;
    document.getElementById('btnMenuAudio').title = t.tip_audio;

    document.getElementById('toggleScaleRef').textContent = chapel.scaleRefGroup.visible ? t.scale_on : t.scale_off;
    document.getElementById('burnToggleBtn').textContent = candleSys.isBurning ? t.burn_on : t.burn_off;

    refreshAtmosphereLabels();
    updateIgniteUI();
    updateAudioUI();
    refreshStatusBar();
  }

  document.getElementById('btnLang').addEventListener('click', (e) => {
    e.stopPropagation();
    applyLanguage(lang === 'zh' ? 'en' : 'zh');
  });

  // Wheel FOV zoom
  window.addEventListener('wheel', (e) => {
    if (e.target.closest('.popover')) return;
    e.preventDefault();
    targetFov = THREE.MathUtils.clamp(targetFov + e.deltaY * 0.025, 22, 68);
  }, { passive: false });

  // Camera presets & keyboard 1-6
  document.getElementById('camBar').addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-preset]');
    if (btn) applyPreset(btn.dataset.preset, false);
  });

  const presetOrder = ['humanStand', 'humanKneel', 'lookBackDoor', 'panoramaCenter', 'candleClose', 'candleTop'];
  window.addEventListener('keydown', (e) => {
    const idx = Number(e.key) - 1;
    if (idx >= 0 && idx < presetOrder.length) applyPreset(presetOrder[idx], false);
  });

  document.getElementById('eyeSlider').addEventListener('input', (e) => {
    currentEyeHeight = parseFloat(e.target.value);
    document.getElementById('eyeVal').textContent = `${currentEyeHeight.toFixed(2)} m`;
    if (['humanStand', 'humanKneel', 'lookBackDoor', 'panoramaCenter'].includes(activePreset)) {
      applyPreset(activePreset, true);
    }
  });

  document.getElementById('toggleScaleRef').addEventListener('click', () => {
    chapel.scaleRefGroup.visible = !chapel.scaleRefGroup.visible;
    const btn = document.getElementById('toggleScaleRef');
    btn.textContent = chapel.scaleRefGroup.visible ? I18N[lang].scale_on : I18N[lang].scale_off;
    btn.classList.toggle('active', chapel.scaleRefGroup.visible);
  });

  // Ignition controls
  document.getElementById('btnLightAll').addEventListener('click', () => {
    candleSys.setLit(0, true);
    candleSys.setLit(1, true);
    updateIgniteUI();
  });
  document.getElementById('btnSnuffAll').addEventListener('click', () => {
    candleSys.setLit(0, false);
    candleSys.setLit(1, false);
    updateIgniteUI();
  });
  document.getElementById('btnToggleLeft').addEventListener('click', () => {
    candleSys.setLit(0, !candleSys.candles[0].lit);
    updateIgniteUI();
  });
  document.getElementById('btnToggleRight').addEventListener('click', () => {
    candleSys.setLit(1, !candleSys.candles[1].lit);
    updateIgniteUI();
  });

  const candleHSlider = document.getElementById('candleHSlider');
  const candleHVal = document.getElementById('candleHVal');

  document.getElementById('burnToggleBtn').addEventListener('click', () => {
    candleSys.isBurning = !candleSys.isBurning;
    const btn = document.getElementById('burnToggleBtn');
    btn.textContent = candleSys.isBurning ? I18N[lang].burn_on : I18N[lang].burn_off;
    btn.classList.toggle('active', candleSys.isBurning);
  });

  document.getElementById('relitBtn').addEventListener('click', () => {
    candleSys.setAllHeight(INITIAL_CANDLE_H);
    candleHSlider.value = INITIAL_CANDLE_H.toFixed(3);
    candleHVal.textContent = `${INITIAL_CANDLE_H.toFixed(3)} m`;
  });

  // Time & weather
  const hourSlider = document.getElementById('hourSlider');
  hourSlider.addEventListener('input', (e) => {
    atmosphere.hour = parseFloat(e.target.value);
    atmosphere.apply();
    refreshAtmosphereLabels();
    document.querySelectorAll('#timePresets button').forEach(b => b.classList.remove('active'));
  });

  document.getElementById('timePresets').addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-hour]');
    if (!btn) return;
    atmosphere.hour = parseFloat(btn.dataset.hour);
    hourSlider.value = atmosphere.hour;
    atmosphere.apply();
    refreshAtmosphereLabels();
    document.querySelectorAll('#timePresets button').forEach(b => b.classList.toggle('active', b === btn));
  });

  document.getElementById('weatherBar').addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-weather]');
    if (!btn) return;
    atmosphere.weather = btn.dataset.weather;
    document.querySelectorAll('#weatherBar button').forEach(b => b.classList.toggle('active', b === btn));
    atmosphere.apply();
    refreshAtmosphereLabels();
  });

  document.getElementById('shaftSlider').addEventListener('input', (e) => {
    atmosphere.shaftIntensity = parseFloat(e.target.value);
    document.getElementById('shaftVal').textContent = atmosphere.shaftIntensity.toFixed(2);
    atmosphere.apply();
  });

  // Physics & bloom sliders
  candleHSlider.addEventListener('input', (e) => {
    const h = parseFloat(e.target.value);
    candleSys.setAllHeight(h);
    candleHVal.textContent = `${h.toFixed(3)} m`;
  });

  document.getElementById('burnRateSlider').addEventListener('input', (e) => {
    candleSys.burnRateMultiplier = parseFloat(e.target.value);
    document.getElementById('burnRateVal').textContent = `${candleSys.burnRateMultiplier}×`;
  });

  document.getElementById('sssSlider').addEventListener('input', (e) => {
    const v = parseFloat(e.target.value);
    document.getElementById('sssVal').textContent = v.toFixed(2);
    candleSys.sharedUniforms.uSssGain.value = v;
  });

  document.getElementById('frostSlider').addEventListener('input', (e) => {
    const v = parseFloat(e.target.value);
    document.getElementById('frostVal').textContent = v.toFixed(2);
    candleSys.sharedUniforms.uFrostGain.value = v;
  });

  document.getElementById('poolSlider').addEventListener('input', (e) => {
    const v = parseFloat(e.target.value);
    document.getElementById('poolVal').textContent = v.toFixed(2);
    candleSys.sharedUniforms.uPoolGain.value = v;
  });

  document.getElementById('windSlider').addEventListener('input', (e) => {
    const w = parseFloat(e.target.value);
    document.getElementById('windVal').textContent = w.toFixed(2);
    candleSys.sharedUniforms.uWind.value = w;
  });

  document.getElementById('bloomSlider').addEventListener('input', (e) => {
    const b = parseFloat(e.target.value);
    document.getElementById('bloomVal').textContent = b.toFixed(2);
    bloomPass.strength = b;
  });

  document.getElementById('qualityBar').addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-quality]');
    if (!btn) return;
    document.querySelectorAll('#qualityBar button').forEach(b => b.classList.toggle('active', b === btn));
    setQualityMode(btn.dataset.quality);
  });

  // Audio controls (4 independent soundscape channels)
  document.getElementById('btnCandleAudio').addEventListener('click', () => {
    audioEngine.toggleCandle(() => candleSys.anyLit());
    updateAudioUI();
  });
  document.getElementById('candleVolSlider').addEventListener('input', (e) => {
    audioEngine.candleVol = parseFloat(e.target.value);
    document.getElementById('candleVolVal').textContent = `${Math.round(audioEngine.candleVol * 100)}%`;
  });

  document.getElementById('btnWindAudio').addEventListener('click', () => {
    audioEngine.toggleWind();
    updateAudioUI();
  });
  document.getElementById('windVolSlider').addEventListener('input', (e) => {
    audioEngine.windVol = parseFloat(e.target.value);
    document.getElementById('windVolVal').textContent = `${Math.round(audioEngine.windVol * 100)}%`;
  });

  document.getElementById('btnRainAudio').addEventListener('click', () => {
    audioEngine.toggleRain();
    updateAudioUI();
  });
  document.getElementById('rainVolSlider').addEventListener('input', (e) => {
    audioEngine.rainVol = parseFloat(e.target.value);
    document.getElementById('rainVolVal').textContent = `${Math.round(audioEngine.rainVol * 100)}%`;
  });

  document.getElementById('btnSacredAudio').addEventListener('click', () => {
    audioEngine.toggleChant();
    updateAudioUI();
  });
  document.getElementById('sacVolSlider').addEventListener('input', (e) => {
    audioEngine.chantVol = parseFloat(e.target.value);
    document.getElementById('sacVolVal').textContent = `${Math.round(audioEngine.chantVol * 100)}%`;
  });

  // Initial state
  applyPreset('humanStand', true);
  applyLanguage('zh');

  return {
    update(dt, heightChanged) {
      if (heightChanged) {
        const avgH = candleSys.getAverageHeight();
        candleHSlider.value = avgH.toFixed(3);
        candleHVal.textContent = `${avgH.toFixed(3)} m`;
      }

      if (Math.abs(camera.fov - targetFov) > 0.05) {
        camera.fov = THREE.MathUtils.lerp(camera.fov, targetFov, Math.min(1, dt * 8));
        camera.updateProjectionMatrix();
      }

      if (camAnim) {
        camAnim.t = Math.min(1, camAnim.t + dt * 2.5);
        const ease = 1 - Math.pow(1 - camAnim.t, 3);
        const curTarget = new THREE.Vector3().lerpVectors(camAnim.startTarget, camAnim.endTarget, ease);
        const curOffset = new THREE.Vector3().lerpVectors(camAnim.startOffset, camAnim.endOffset, ease);
        if (curOffset.lengthSq() > 1e-8) curOffset.setLength(PIVOT_EPS);
        controls.target.copy(curTarget);
        camera.position.copy(curTarget).add(curOffset);
        if (camAnim.t >= 1) camAnim = null;
      }
    }
  };
}
