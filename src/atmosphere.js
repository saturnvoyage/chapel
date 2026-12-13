import * as THREE from 'three';
import { CHAPEL_DIMS } from './chapel.js';

const TIME_KEYFRAMES = [
  { h: 0.0,  phaseKey: 'midnight',  sky: '#0f1e38', ground: '#040507', hemi: 0.045, dirCol: '#7ca8eb', dirInt: 0.34, winCol: '#2e5896', winBr: 0.56, bg: '#040508', shaftCol: '#7aa9ed', shaftOp: 0.11, candleDom: 0.96 },
  { h: 4.5,  phaseKey: 'midnight',  sky: '#10203b', ground: '#040507', hemi: 0.048, dirCol: '#80acee', dirInt: 0.30, winCol: '#305b99', winBr: 0.52, bg: '#040508', shaftCol: '#7aa9ed', shaftOp: 0.10, candleDom: 0.96 },
  { h: 6.2,  phaseKey: 'dawn',      sky: '#627aa3', ground: '#261e16', hemi: 0.28,  dirCol: '#f2b788', dirInt: 0.88, winCol: '#c7a495', winBr: 0.82, bg: '#141316', shaftCol: '#f5be8c', shaftOp: 0.16, candleDom: 0.80 },
  { h: 8.2,  phaseKey: 'matins',    sky: '#92b4de', ground: '#3e3225', hemi: 0.50,  dirCol: '#ffe2b3', dirInt: 1.48, winCol: '#e8d8be', winBr: 1.22, bg: '#22211e', shaftCol: '#ffe3b0', shaftOp: 0.20, candleDom: 0.50 },
  { h: 12.8, phaseKey: 'noon',      sky: '#c8dcf2', ground: '#5c4e3c', hemi: 0.78,  dirCol: '#fff5e0', dirInt: 1.98, winCol: '#f2f6fc', winBr: 1.60, bg: '#2d2b27', shaftCol: '#fff2d4', shaftOp: 0.21, candleDom: 0.25 },
  { h: 16.5, phaseKey: 'afternoon', sky: '#cbb9a1', ground: '#4a3b2a', hemi: 0.56,  dirCol: '#ffd08f', dirInt: 1.56, winCol: '#f5d4a6', winBr: 1.30, bg: '#25201b', shaftCol: '#ffcb85', shaftOp: 0.20, candleDom: 0.44 },
  { h: 18.3, phaseKey: 'dusk',      sky: '#665b82', ground: '#221914', hemi: 0.26,  dirCol: '#e38954', dirInt: 0.84, winCol: '#b87c7c', winBr: 0.80, bg: '#131114', shaftCol: '#e8935d', shaftOp: 0.15, candleDom: 0.82 },
  { h: 20.2, phaseKey: 'vespers',   sky: '#182947', ground: '#08090c', hemi: 0.065, dirCol: '#6e9ae0', dirInt: 0.34, winCol: '#2e548f', winBr: 0.58, bg: '#06070b', shaftCol: '#7ca7eb', shaftOp: 0.11, candleDom: 0.94 },
  { h: 22.0, phaseKey: 'midnight',  sky: '#0f1e38', ground: '#040507', hemi: 0.045, dirCol: '#7ca8eb', dirInt: 0.34, winCol: '#2e5896', winBr: 0.56, bg: '#040508', shaftCol: '#7aa9ed', shaftOp: 0.11, candleDom: 0.96 },
  { h: 24.0, phaseKey: 'midnight',  sky: '#0f1e38', ground: '#040507', hemi: 0.045, dirCol: '#7ca8eb', dirInt: 0.34, winCol: '#2e5896', winBr: 0.56, bg: '#040508', shaftCol: '#7aa9ed', shaftOp: 0.11, candleDom: 0.96 }
];

export function formatClock(h) {
  const wrapped = ((h % 24) + 24) % 24;
  const hh = Math.floor(wrapped);
  const mm = Math.floor((wrapped - hh) * 60);
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

export class AtmosphereController {
  constructor(scene, sceneFog, chapelRefs, candleUniforms) {
    this.scene = scene;
    this.sceneFog = sceneFog;
    this.chapel = chapelRefs;
    this.candleUniforms = candleUniforms;

    this.hour = 22.8;
    this.weather = 'clear';
    this.shaftIntensity = 0.85;
    this.candleDominance = 0.96;
    this.phaseKey = 'midnight';
    this.activeSideSign = -1;

    this.skyHemi = new THREE.HemisphereLight('#10203a', '#050507', 0.045);
    scene.add(this.skyHemi);

    // Primary shadow-casting celestial sun/moon light fitted tightly to the 5.8x13.2m chapel
    this.celestialSun = new THREE.DirectionalLight('#7ca8eb', 0.30);
    this.celestialSun.position.set(-8.5, 4.8, -0.8);
    this.celestialSun.castShadow = true;
    this.celestialSun.shadow.mapSize.set(2048, 2048);
    this.celestialSun.shadow.camera.near = 1.0;
    this.celestialSun.shadow.camera.far = 22.0;
    this.celestialSun.shadow.camera.left = -8.0;
    this.celestialSun.shadow.camera.right = 8.0;
    this.celestialSun.shadow.camera.top = 6.0;
    this.celestialSun.shadow.camera.bottom = -6.0;
    this.celestialSun.shadow.bias = -0.0005;
    this.celestialSun.shadow.normalBias = 0.022;
    scene.add(this.celestialSun);
    scene.add(this.celestialSun.target);
    this.celestialSun.target.position.set(0, 1.0, -0.8);

    this.skyFillDir = new THREE.DirectionalLight('#6b93cf', 0.06);
    this.skyFillDir.position.set(7.5, 3.6, -0.8);
    scene.add(this.skyFillDir);

    // Subtle warm indirect GI bounce off the stone altar mensa onto the reredos & statue
    this.altarBounceLight = new THREE.PointLight('#ff9836', 0.34, 5.5, 2.0);
    this.altarBounceLight.position.set(0, CHAPEL_DIMS.ALTAR_TOP_Y + 0.58, CHAPEL_DIMS.ALTAR_Z + 0.48);
    scene.add(this.altarBounceLight);

    this.apply();
  }

  setQuality(mode) {
    if (mode === 'high') {
      this.celestialSun.castShadow = true;
      this.celestialSun.shadow.mapSize.set(2048, 2048);
      if (this.chapel.dustPoints) this.chapel.dustPoints.visible = true;
    } else if (mode === 'medium') {
      this.celestialSun.castShadow = true;
      this.celestialSun.shadow.mapSize.set(1024, 1024);
      if (this.chapel.dustPoints) this.chapel.dustPoints.visible = true;
    } else {
      this.celestialSun.castShadow = false;
      if (this.chapel.dustPoints) this.chapel.dustPoints.visible = false;
    }
    if (this.celestialSun.shadow.map) {
      this.celestialSun.shadow.map.dispose();
      this.celestialSun.shadow.map = null;
    }
  }

  apply() {
    const h = ((this.hour % 24) + 24) % 24;
    let k0 = TIME_KEYFRAMES[0];
    let k1 = TIME_KEYFRAMES[TIME_KEYFRAMES.length - 1];
    for (let i = 0; i < TIME_KEYFRAMES.length - 1; i++) {
      if (h >= TIME_KEYFRAMES[i].h && h <= TIME_KEYFRAMES[i + 1].h) {
        k0 = TIME_KEYFRAMES[i];
        k1 = TIME_KEYFRAMES[i + 1];
        break;
      }
    }
    const span = Math.max(0.0001, k1.h - k0.h);
    const t = (h - k0.h) / span;
    const s = t * t * (3 - 2 * t);

    const skyCol = new THREE.Color(k0.sky).lerp(new THREE.Color(k1.sky), s);
    const gndCol = new THREE.Color(k0.ground).lerp(new THREE.Color(k1.ground), s);
    const dirCol = new THREE.Color(k0.dirCol).lerp(new THREE.Color(k1.dirCol), s);
    const winCol = new THREE.Color(k0.winCol).lerp(new THREE.Color(k1.winCol), s);
    const bgCol = new THREE.Color(k0.bg).lerp(new THREE.Color(k1.bg), s);
    const shaftCol = new THREE.Color(k0.shaftCol).lerp(new THREE.Color(k1.shaftCol), s);

    let hemiInt = THREE.MathUtils.lerp(k0.hemi, k1.hemi, s);
    let dirInt = THREE.MathUtils.lerp(k0.dirInt, k1.dirInt, s);
    let winBr = THREE.MathUtils.lerp(k0.winBr, k1.winBr, s);
    let shaftOp = THREE.MathUtils.lerp(k0.shaftOp, k1.shaftOp, s) * this.shaftIntensity;
    this.candleDominance = THREE.MathUtils.lerp(k0.candleDom, k1.candleDom, s);

    const isNight = (h < 5.4 || h > 20.0);

    if (this.weather === 'dark') {
      shaftOp = 0.0;
      if (isNight) {
        hemiInt = 0.015;
        dirInt = 0.0;
        winBr = 0.04;
        skyCol.set('#030406');
        bgCol.set('#030304');
        this.candleDominance = 1.0;
      } else {
        hemiInt *= 0.62;
        dirInt *= 0.28;
        winBr *= 0.55;
        skyCol.lerp(new THREE.Color('#5a6470'), 0.45);
        this.candleDominance = Math.min(1.0, this.candleDominance + 0.22);
      }
      this.chapel.windowUniforms.uRain.value = 0.0;
    } else if (this.weather === 'rain') {
      shaftOp *= 0.08;
      if (isNight) {
        hemiInt = 0.024;
        dirInt = 0.04;
        winBr = 0.18;
        skyCol.set('#0c1524');
        bgCol.set('#040507');
        this.candleDominance = 0.99;
      } else {
        hemiInt *= 0.56;
        dirInt *= 0.22;
        winBr *= 0.58;
        skyCol.lerp(new THREE.Color('#4f5e70'), 0.55);
        this.candleDominance = Math.min(1.0, this.candleDominance + 0.26);
      }
      this.chapel.windowUniforms.uRain.value = 1.0;
    } else {
      if (isNight && this.shaftIntensity < 0.02) {
        hemiInt = 0.015;
        dirInt = 0.0;
        winBr = 0.04;
        bgCol.set('#030304');
      }
      this.chapel.windowUniforms.uRain.value = 0.0;
    }

    const isAfternoon = (h >= 12.8 && h <= 19.5);
    this.activeSideSign = isAfternoon ? 1 : -1;

    const dayElevation = (h >= 6.0 && h <= 18.5)
      ? 0.46 + 0.48 * Math.sin(((h - 6.0) / 12.5) * Math.PI)
      : 0.56;
    this.chapel.updateLightShaftsGeometry(dayElevation, this.activeSideSign);

    const sunDist = 9.8;
    const sunX = this.activeSideSign * Math.cos(dayElevation) * sunDist;
    const sunY = 1.9 + Math.sin(dayElevation) * sunDist;
    const primaryInt = dirInt * (0.35 + 0.65 * Math.min(1.0, this.shaftIntensity));

    this.celestialSun.position.set(sunX, sunY, -0.8);
    this.celestialSun.color.copy(dirCol);
    this.celestialSun.intensity = primaryInt;

    this.skyFillDir.position.set(-this.activeSideSign * 7.5, 3.8, -0.8);
    this.skyFillDir.color.copy(skyCol);
    this.skyFillDir.intensity = primaryInt * 0.22 + hemiInt * 0.20;

    this.skyHemi.color.copy(skyCol);
    this.skyHemi.groundColor.copy(gndCol);
    this.skyHemi.intensity = hemiInt;

    this.chapel.windowUniforms.uSkyColor.value.copy(winCol);
    this.chapel.windowUniforms.uBrightness.value = winBr;

    this.chapel.shaftUniforms.uColor.value.copy(shaftCol);
    this.chapel.shaftUniforms.uOpacity.value = shaftOp * 0.85;

    if (this.chapel.floorPatchUniforms) {
      this.chapel.floorPatchUniforms.uColor.value.copy(shaftCol);
      this.chapel.floorPatchUniforms.uOpacity.value = shaftOp * 0.70;
    }

    if (this.chapel.dustUniforms) {
      this.chapel.dustUniforms.uShaftColor.value.copy(shaftCol);
      this.chapel.dustUniforms.uShaftStrength.value = THREE.MathUtils.clamp(shaftOp * 4.5, 0.0, 1.0);
    }

    this.scene.background.copy(bgCol);
    this.sceneFog.color.copy(bgCol);
    // Keep daytime panorama IBL low at night (0.08-0.12) so candlelight & cool moonlight truly lead the mood
    this.scene.environmentIntensity = THREE.MathUtils.clamp(0.065 + hemiInt * 0.98, 0.06, 0.92);

    this.candleUniforms.uEnvColor.value.copy(skyCol);
    this.candleUniforms.uEnvStrength.value = hemiInt;
    this.candleUniforms.uCandleDominance.value = this.candleDominance;

    this.phaseKey = s < 0.5 ? k0.phaseKey : k1.phaseKey;
  }

  updateDynamic(elapsed, candleSys) {
    let totalLit = 0;
    for (const c of candleSys.candles) {
      totalLit += c.litLevel;
    }
    const litRatio = totalLit * 0.5;
    const warmPulse = 1.0 + Math.sin(elapsed * 4.7) * 0.045 + Math.cos(elapsed * 9.3) * 0.022;
    this.altarBounceLight.intensity = litRatio * THREE.MathUtils.lerp(0.16, 0.42, this.candleDominance) * warmPulse;

    if (this.chapel.dustUniforms) {
      this.chapel.dustUniforms.uTime.value = elapsed;
      this.chapel.dustUniforms.uCandleGlow.value = litRatio * THREE.MathUtils.lerp(0.45, 1.0, this.candleDominance);
    }
  }
}
