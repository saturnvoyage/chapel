import * as THREE from 'three';
import { I18N } from './i18n.js';
import { CHAPEL_DIMS } from './chapel.js';
import { INITIAL_CANDLE_H } from './candle.js';
import { formatClock, getLiturgicalHourKey } from './atmosphere.js';

export const PIVOT_EPS = 0.01;

// Traditional Liturgy of the Hours -> recommended Psalm (1-indexed Hebrew numbering)
const LITURGY_PSALM_MAP = {
  matins_office: 95,
  lauds: 63,
  terce: 119,
  sext: 121,
  none: 130,
  vespers_office: 141,
  compline: 91
};

const FALLBACK_PSALMS = {
  23: {
    l: ['Psalmus David. Dominus regit me, et nihil mihi deerit: in loco pascuae ibi me collocavit.'],
    z: ['耶和华是我的牧者，我必不致缺乏。祂使我躺卧在青草地上，领我在可安歇的水边。'],
    e: ['The LORD is my shepherd; I shall not want. He maketh me to lie down in green pastures.']
  }
};

export function setupUI({ camera, controls, chapel, candleSys, atmosphere, audioEngine, bloomPass, setQualityMode }) {
  let lang = 'zh';
  let currentEyeHeight = 1.68;
  let activePreset = 'humanStand';
  let targetFov = 48;
  let camAnim = null;

  // Independent candle target: 'both' | 'left' | 'right'
  let candleTarget = 'both';

  // Live local time sync state
  let syncClock = false;
  let syncIntervalId = null;

  // Prayer / Contemplation timer state
  let timerRemainingSec = 0;
  let timerIntervalId = null;
  let timerDoneTimeoutId = null;

  // Full 150-Psalm Psalter state
  let psalmsData = null;
  let currentPsalmNum = 23; // 1..150

  fetch('./assets/psalms.json')
    .then(r => (r.ok ? r.json() : null))
    .then(data => {
      if (Array.isArray(data) && data.length === 150) {
        psalmsData = data;
        if (psalmModal.classList.contains('open')) renderPsalm();
      }
    })
    .catch(() => {});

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
    const litKey = getLiturgicalHourKey(atmosphere.hour);
    document.getElementById('hourVal').textContent = `${formatClock(atmosphere.hour)} · ${t.liturgy[litKey]}`;
    const wKey = atmosphere.weather === 'clear' ? 'w_desc_clear' : (atmosphere.weather === 'dark' ? 'w_desc_dark' : 'w_desc_rain');
    document.getElementById('weatherVal').textContent = t[wKey];
  }

  const candleHSlider = document.getElementById('candleHSlider');
  const candleHVal = document.getElementById('candleHVal');

  function getTargetCandleHeight() {
    if (candleTarget === 'left') return candleSys.candles[0].height;
    if (candleTarget === 'right') return candleSys.candles[1].height;
    return candleSys.getAverageHeight();
  }

  function isTargetBurning() {
    if (candleTarget === 'left') return candleSys.candles[0].burning;
    if (candleTarget === 'right') return candleSys.candles[1].burning;
    return candleSys.candles[0].burning || candleSys.candles[1].burning;
  }

  function syncCandleTargetUI() {
    document.querySelectorAll('#candleTargetBar button[data-target], #physicsTargetBar button[data-target]').forEach(b => {
      b.classList.toggle('active', b.dataset.target === candleTarget);
    });
    const h = getTargetCandleHeight();
    candleHSlider.value = h.toFixed(3);
    candleHVal.textContent = `${h.toFixed(3)} m`;

    const burnBtn = document.getElementById('burnToggleBtn');
    const bOn = isTargetBurning();
    burnBtn.textContent = bOn ? I18N[lang].burn_on : I18N[lang].burn_off;
    burnBtn.classList.toggle('active', bOn);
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
    syncCandleTargetUI();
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

  function updateSyncClockUI() {
    const t = I18N[lang];
    const btn = document.getElementById('btnSyncClock');
    btn.classList.toggle('active', syncClock);
    btn.textContent = syncClock ? t.sync_clock_on : t.sync_clock_off;
  }

  function formatMMSS(sec) {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  const timerPill = document.getElementById('timerPill');
  const timerStateVal = document.getElementById('timerStateVal');

  function stopPrayerTimer(silent = true) {
    if (timerIntervalId) {
      clearInterval(timerIntervalId);
      timerIntervalId = null;
    }
    if (timerDoneTimeoutId) {
      clearTimeout(timerDoneTimeoutId);
      timerDoneTimeoutId = null;
    }
    timerRemainingSec = 0;
    document.querySelectorAll('#timerBar button[data-mins]').forEach(b => b.classList.remove('active'));
    timerStateVal.textContent = '--';
    if (silent) {
      timerPill.classList.remove('visible');
    }
  }

  function startPrayerTimer(mins, btnEl) {
    stopPrayerTimer(true);
    timerRemainingSec = Math.round(mins * 60);
    if (btnEl) btnEl.classList.add('active');
    audioEngine.ringBell();

    const renderTick = () => {
      const mmss = formatMMSS(timerRemainingSec);
      timerStateVal.textContent = mmss;
      timerPill.textContent = `🕯 ${mmss}`;
      timerPill.classList.add('visible');
    };
    renderTick();

    timerIntervalId = setInterval(() => {
      timerRemainingSec -= 1;
      if (timerRemainingSec <= 0) {
        clearInterval(timerIntervalId);
        timerIntervalId = null;
        timerRemainingSec = 0;
        document.querySelectorAll('#timerBar button[data-mins]').forEach(b => b.classList.remove('active'));
        timerStateVal.textContent = I18N[lang].timer_done;
        timerPill.textContent = `🕯 ${I18N[lang].timer_done}`;
        timerPill.classList.add('visible');
        audioEngine.ringBell();
        timerDoneTimeoutId = setTimeout(() => {
          timerPill.classList.remove('visible');
          timerStateVal.textContent = '--';
        }, 5500);
      } else {
        renderTick();
      }
    }, 1000);
  }

  // Bottom-left Illuminated Medieval Breviary (150 Psalms)
  const psalmModal = document.getElementById('psalmModal');
  const psalmCard = document.getElementById('psalmCard');
  const psalmSelect = document.getElementById('psalmSelect');
  const psalmBody = document.getElementById('psalmBody');
  const psalmRef = document.getElementById('psalmRef');

  function populatePsalmSelect() {
    psalmSelect.innerHTML = '';
    for (let n = 1; n <= 150; n++) {
      const opt = document.createElement('option');
      opt.value = String(n);
      opt.textContent = lang === 'zh' ? `诗篇 第 ${n} 篇` : `Psalm ${n}`;
      psalmSelect.appendChild(opt);
    }
    psalmSelect.value = String(currentPsalmNum);
  }

  function renderPsalm() {
    psalmSelect.value = String(currentPsalmNum);
    const entry = psalmsData ? psalmsData[currentPsalmNum - 1] : (FALLBACK_PSALMS[currentPsalmNum] || FALLBACK_PSALMS[23]);
    const latList = entry.l || [];
    const transList = lang === 'zh' ? (entry.z || []) : (entry.e || []);
    const count = Math.max(latList.length, transList.length);

    psalmBody.innerHTML = '';
    for (let i = 0; i < count; i++) {
      const row = document.createElement('div');
      row.className = i === 0 ? 'psalm-verse psalm-verse-first' : 'psalm-verse';

      const latLine = document.createElement('div');
      latLine.className = 'psalm-latin-line';
      const latText = (latList[i] || '').trim();

      if (i === 0 && latText.length > 1) {
        const dropCap = document.createElement('span');
        dropCap.className = 'psalm-dropcap';
        dropCap.textContent = latText.charAt(0).toUpperCase();
        latLine.appendChild(dropCap);
        latLine.appendChild(document.createTextNode(latText.slice(1)));
      } else {
        const vNum = document.createElement('span');
        vNum.className = 'psalm-vnum';
        vNum.textContent = String(i + 1);
        latLine.appendChild(vNum);
        latLine.appendChild(document.createTextNode(latText));
      }
      row.appendChild(latLine);

      if (transList[i]) {
        const tLine = document.createElement('div');
        tLine.className = 'psalm-trans-line';
        tLine.textContent = transList[i];
        row.appendChild(tLine);
      }
      psalmBody.appendChild(row);
    }
    psalmBody.scrollTop = 0;
    psalmRef.textContent = lang === 'zh'
      ? `诗篇 第 ${currentPsalmNum} 篇 · Vulgata & 和合本`
      : `Psalm ${currentPsalmNum} · Vulgata & KJV`;
  }

  function openPsalmModal(jumpToHour = false) {
    if (jumpToHour) {
      const litKey = getLiturgicalHourKey(atmosphere.hour);
      currentPsalmNum = LITURGY_PSALM_MAP[litKey] || 23;
    }
    renderPsalm();
    psalmModal.classList.add('open');
    psalmModal.setAttribute('aria-hidden', 'false');
  }

  function closePsalmModal() {
    psalmModal.classList.remove('open');
    psalmModal.setAttribute('aria-hidden', 'true');
  }

  psalmCard.addEventListener('click', (e) => e.stopPropagation());

  psalmSelect.addEventListener('change', (e) => {
    currentPsalmNum = parseInt(e.target.value, 10) || 1;
    renderPsalm();
  });
  document.getElementById('btnPsalmPrev').addEventListener('click', () => {
    currentPsalmNum = currentPsalmNum > 1 ? currentPsalmNum - 1 : 150;
    renderPsalm();
  });
  document.getElementById('btnPsalmNext').addEventListener('click', () => {
    currentPsalmNum = currentPsalmNum < 150 ? currentPsalmNum + 1 : 1;
    renderPsalm();
  });
  document.getElementById('btnPsalmHour').addEventListener('click', () => {
    const litKey = getLiturgicalHourKey(atmosphere.hour);
    currentPsalmNum = LITURGY_PSALM_MAP[litKey] || 23;
    renderPsalm();
  });
  document.getElementById('btnPsalmClose').addEventListener('click', () => closePsalmModal());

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

    populatePsalmSelect();
    updateSyncClockUI();
    refreshAtmosphereLabels();
    updateIgniteUI();
    updateAudioUI();
    refreshStatusBar();
    if (psalmModal.classList.contains('open')) renderPsalm();
  }

  document.getElementById('btnLang').addEventListener('click', (e) => {
    e.stopPropagation();
    applyLanguage(lang === 'zh' ? 'en' : 'zh');
  });

  // Wheel FOV zoom (allow scrolling inside popovers and the bottom-left breviary card)
  window.addEventListener('wheel', (e) => {
    if (e.target.closest('.popover') || e.target.closest('.psalm-card')) return;
    e.preventDefault();
    targetFov = THREE.MathUtils.clamp(targetFov + e.deltaY * 0.025, 22, 68);
  }, { passive: false });

  // Camera presets & keyboard shortcuts (1-6, H immersion mode, Esc)
  document.getElementById('camBar').addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-preset]');
    if (btn) applyPreset(btn.dataset.preset, false);
  });

  const presetOrder = ['humanStand', 'humanKneel', 'lookBackDoor', 'panoramaCenter', 'candleClose', 'candleTop'];
  window.addEventListener('keydown', (e) => {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'SELECT')) return;
    if (e.key === 'Escape') {
      if (psalmModal.classList.contains('open')) {
        closePsalmModal();
      } else if (document.body.classList.contains('ui-hidden')) {
        document.body.classList.remove('ui-hidden');
      } else {
        closeAllPopovers();
      }
      return;
    }
    if (e.key === 'h' || e.key === 'H') {
      closeAllPopovers();
      document.body.classList.toggle('ui-hidden');
      return;
    }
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

  // Independent candle target selection (synced across Ignite & Physics popovers)
  function handleTargetBarClick(e) {
    const btn = e.target.closest('button[data-target]');
    if (!btn) return;
    candleTarget = btn.dataset.target;
    syncCandleTargetUI();
  }
  document.getElementById('candleTargetBar').addEventListener('click', handleTargetBarClick);
  document.getElementById('physicsTargetBar').addEventListener('click', handleTargetBarClick);

  // Ignition controls (play soft snuff breath sound when extinguishing lit candles)
  const playSnuff = () => audioEngine.playSnuffSound();

  document.getElementById('btnLightAll').addEventListener('click', () => {
    candleSys.setLit(0, true);
    candleSys.setLit(1, true);
    updateIgniteUI();
  });
  document.getElementById('btnSnuffAll').addEventListener('click', () => {
    const leftWasLit = candleSys.candles[0].lit;
    const rightWasLit = candleSys.candles[1].lit;
    candleSys.setLit(0, false, leftWasLit ? playSnuff : null);
    candleSys.setLit(1, false, !leftWasLit && rightWasLit ? playSnuff : null);
    updateIgniteUI();
  });
  document.getElementById('btnToggleLeft').addEventListener('click', () => {
    const next = !candleSys.candles[0].lit;
    candleSys.setLit(0, next, next ? null : playSnuff);
    updateIgniteUI();
  });
  document.getElementById('btnToggleRight').addEventListener('click', () => {
    const next = !candleSys.candles[1].lit;
    candleSys.setLit(1, next, next ? null : playSnuff);
    updateIgniteUI();
  });

  document.getElementById('burnToggleBtn').addEventListener('click', () => {
    const nextState = !isTargetBurning();
    if (candleTarget === 'left') candleSys.setCandleBurning(0, nextState);
    else if (candleTarget === 'right') candleSys.setCandleBurning(1, nextState);
    else candleSys.setAllBurning(nextState);
    syncCandleTargetUI();
  });

  document.getElementById('relitBtn').addEventListener('click', () => {
    if (candleTarget === 'left') candleSys.setCandleHeight(0, INITIAL_CANDLE_H);
    else if (candleTarget === 'right') candleSys.setCandleHeight(1, INITIAL_CANDLE_H);
    else candleSys.setAllHeight(INITIAL_CANDLE_H);
    syncCandleTargetUI();
  });

  // Time, real-time sync & weather
  const hourSlider = document.getElementById('hourSlider');

  function disableClockSync() {
    if (!syncClock) return;
    syncClock = false;
    if (syncIntervalId) {
      clearInterval(syncIntervalId);
      syncIntervalId = null;
    }
    updateSyncClockUI();
  }

  function applyLocalClock() {
    const now = new Date();
    const h = now.getHours() + now.getMinutes() / 60;
    atmosphere.hour = h;
    hourSlider.value = h.toFixed(2);
    atmosphere.apply();
    refreshAtmosphereLabels();
    document.querySelectorAll('#timePresets button').forEach(b => b.classList.remove('active'));
  }

  document.getElementById('btnSyncClock').addEventListener('click', () => {
    if (syncClock) {
      disableClockSync();
    } else {
      syncClock = true;
      applyLocalClock();
      syncIntervalId = setInterval(applyLocalClock, 30000);
      updateSyncClockUI();
    }
  });

  hourSlider.addEventListener('input', (e) => {
    disableClockSync();
    atmosphere.hour = parseFloat(e.target.value);
    atmosphere.apply();
    refreshAtmosphereLabels();
    document.querySelectorAll('#timePresets button').forEach(b => b.classList.remove('active'));
  });

  document.getElementById('timePresets').addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-hour]');
    if (!btn) return;
    disableClockSync();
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

  // Contemplation timer controls
  document.getElementById('timerBar').addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-mins]');
    if (btn) {
      startPrayerTimer(parseFloat(btn.dataset.mins), btn);
    }
  });
  document.getElementById('btnTimerStop').addEventListener('click', () => {
    stopPrayerTimer(true);
  });

  // Physics & bloom sliders
  candleHSlider.addEventListener('input', (e) => {
    const h = parseFloat(e.target.value);
    if (candleTarget === 'left') candleSys.setCandleHeight(0, h);
    else if (candleTarget === 'right') candleSys.setCandleHeight(1, h);
    else candleSys.setAllHeight(h);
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

  // Direct 3D Scene Click Raycasting (Candles & Open Prayer Book)
  const canvasWrap = document.getElementById('canvas-wrap');
  const raycaster = new THREE.Raycaster();
  const pointerNDC = new THREE.Vector2();
  let downX = 0;
  let downY = 0;
  let lastHoverCheck = 0;

  function isDescendantOf(obj, root) {
    let cur = obj;
    while (cur) {
      if (cur === root) return true;
      cur = cur.parent;
    }
    return false;
  }

  function raycastInteractive(clientX, clientY) {
    const rect = canvasWrap.getBoundingClientRect();
    pointerNDC.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    pointerNDC.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointerNDC, camera);
    const targets = [candleSys.candles[0].root, candleSys.candles[1].root];
    if (chapel.prayerBook) targets.push(chapel.prayerBook);
    const hits = raycaster.intersectObjects(targets, true);
    return hits.length > 0 ? hits[0].object : null;
  }

  canvasWrap.addEventListener('pointerdown', (e) => {
    downX = e.clientX;
    downY = e.clientY;
  });

  canvasWrap.addEventListener('pointerup', (e) => {
    if (e.button !== 0) return;
    if (Math.hypot(e.clientX - downX, e.clientY - downY) >= 6) return;
    const hitObj = raycastInteractive(e.clientX, e.clientY);
    if (!hitObj) return;

    if (isDescendantOf(hitObj, candleSys.candles[0].root)) {
      const next = !candleSys.candles[0].lit;
      candleSys.setLit(0, next, next ? null : playSnuff);
      updateIgniteUI();
    } else if (isDescendantOf(hitObj, candleSys.candles[1].root)) {
      const next = !candleSys.candles[1].lit;
      candleSys.setLit(1, next, next ? null : playSnuff);
      updateIgniteUI();
    } else if (chapel.prayerBook && isDescendantOf(hitObj, chapel.prayerBook)) {
      if (psalmModal.classList.contains('open')) {
        closePsalmModal();
      } else {
        openPsalmModal(true);
      }
    }
  });

  canvasWrap.addEventListener('pointermove', (e) => {
    const now = performance.now();
    if (now - lastHoverCheck < 70) return;
    lastHoverCheck = now;
    const hitObj = raycastInteractive(e.clientX, e.clientY);
    canvasWrap.classList.toggle('pointer-hover', Boolean(hitObj));
  });

  // Initial state
  applyPreset('humanStand', true);
  applyLanguage('zh');

  return {
    update(dt, heightChanged) {
      if (heightChanged) {
        const h = getTargetCandleHeight();
        candleHSlider.value = h.toFixed(3);
        candleHVal.textContent = `${h.toFixed(3)} m`;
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
