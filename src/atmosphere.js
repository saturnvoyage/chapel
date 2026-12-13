import * as THREE from 'three';

const TIME_KEYFRAMES = [
  { h: 0.0,  phaseKey: 'midnight', sky: '#0a1426', ground: '#040405', hemi: 0.035, dirCol: '#7ca8e6', dirInt: 0.22, winCol: '#1b3052', winBr: 0.26, bg: '#040507', shaftCol: '#7aa7e8', shaftOp: 0.11, candleDom: 0.96 },
  { h: 4.5,  phaseKey: 'midnight', sky: '#0b1528', ground: '#040405', hemi: 0.038, dirCol: '#80ace8', dirInt: 0.20, winCol: '#1d3254', winBr: 0.24, bg: '#040507', shaftCol: '#7aa7e8', shaftOp: 0.10, candleDom: 0.96 },
  { h: 6.2,  phaseKey: 'dawn',     sky: '#5c7399', ground: '#261e16', hemi: 0.28,  dirCol: '#f2b788', dirInt: 0.62, winCol: '#c7a495', winBr: 0.72, bg: '#141316', shaftCol: '#f5be8c', shaftOp: 0.17, candleDom: 0.80 },
  { h: 8.2,  phaseKey: 'matins',   sky: '#8eb0d9', ground: '#3e3225', hemi: 0.54,  dirCol: '#ffe2b3', dirInt: 1.08, winCol: '#e8d8be', winBr: 1.15, bg: '#22211e', shaftCol: '#ffe3b0', shaftOp: 0.21, candleDom: 0.50 },
  { h: 12.8, phaseKey: 'noon',     sky: '#c6daf0', ground: '#5c4e3c', hemi: 0.86,  dirCol: '#fff5e0', dirInt: 1.52, winCol: '#f2f6fc', winBr: 1.55, bg: '#2d2b27', shaftCol: '#fff2d4', shaftOp: 0.22, candleDom: 0.25 },
  { h: 16.5, phaseKey: 'afternoon',sky: '#c9b79f', ground: '#4a3b2a', hemi: 0.62,  dirCol: '#ffd08f', dirInt: 1.22, winCol: '#f5d4a6', winBr: 1.25, bg: '#25201b', shaftCol: '#ffcb85', shaftOp: 0.22, candleDom: 0.44 },
  { h: 18.3, phaseKey: 'dusk',     sky: '#665b80', ground: '#241a13', hemi: 0.28,  dirCol: '#e38954', dirInt: 0.64, winCol: '#b87c7c', winBr: 0.72, bg: '#141113', shaftCol: '#e8935d', shaftOp: 0.16, candleDom: 0.82 },
  { h: 20.2, phaseKey: 'vespers',  sky: '#152238', ground: '#0a0807', hemi: 0.06,  dirCol: '#6992cc', dirInt: 0.22, winCol: '#1e3254', winBr: 0.28, bg: '#06070a', shaftCol: '#7ca7e6', shaftOp: 0.11, candleDom: 0.94 },
  { h: 22.0, phaseKey: 'midnight', sky: '#0a1426', ground: '#040405', hemi: 0.035, dirCol: '#7ca8e6', dirInt: 0.22, winCol: '#1b3052', winBr: 0.26, bg: '#040507', shaftCol: '#7aa7e8', shaftOp: 0.11, candleDom: 0.96 },
  { h: 24.0, phaseKey: 'midnight', sky: '#0a1426', ground: '#040405', hemi: 0.035, dirCol: '#7ca8e6', dirInt: 0.22, winCol: '#1b3052', winBr: 0.26, bg: '#040507', shaftCol: '#7aa7e8', shaftOp: 0.11, candleDom: 0.96 }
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

    this.skyHemi = new THREE.HemisphereLight('#0b1322', '#050404', 0.04);
    scene.add(this.skyHemi);

    // Symmetric bilateral window directional lights so left & right walls/windows share balanced illumination
    this.celestialDirLeft = new THREE.DirectionalLight('#6b93cf', 0.08);
    this.celestialDirLeft.position.set(-6.0, 4.0, -1.2);
    scene.add(this.celestialDirLeft);

    this.celestialDirRight = new THREE.DirectionalLight('#6b93cf', 0.08);
    this.celestialDirRight.position.set(6.0, 4.0, -1.2);
    scene.add(this.celestialDirRight);

    this.apply();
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
        hemiInt = 0.014;
        dirInt = 0.0;
        winBr = 0.0;
        skyCol.set('#030406');
        bgCol.set('#030304');
        this.candleDominance = 1.0;
      } else {
        hemiInt *= 0.62;
        dirInt *= 0.30;
        winBr *= 0.55;
        skyCol.lerp(new THREE.Color('#5a6470'), 0.45);
        this.candleDominance = Math.min(1.0, this.candleDominance + 0.22);
      }
      this.chapel.windowUniforms.uRain.value = 0.0;
    } else if (this.weather === 'rain') {
      shaftOp *= 0.08;
      if (isNight) {
        hemiInt = 0.022;
        dirInt = 0.02;
        winBr = 0.08;
        skyCol.set('#0a1019');
        bgCol.set('#040507');
        this.candleDominance = 0.99;
      } else {
        hemiInt *= 0.56;
        dirInt *= 0.24;
        winBr *= 0.58;
        skyCol.lerp(new THREE.Color('#4f5e70'), 0.55);
        this.candleDominance = Math.min(1.0, this.candleDominance + 0.26);
      }
      this.chapel.windowUniforms.uRain.value = 1.0;
    } else {
      if (isNight && this.shaftIntensity < 0.02) {
        hemiInt = 0.015;
        dirInt = 0.0;
        winBr = 0.0;
        bgCol.set('#030304');
      }
      this.chapel.windowUniforms.uRain.value = 0.0;
    }

    const dayElevation = (h >= 6.0 && h <= 18.5)
      ? 0.42 + 0.52 * Math.sin(((h - 6.0) / 12.5) * Math.PI)
      : 0.58;
    this.chapel.updateLightShaftsGeometry(dayElevation);

    const dirY = 2.5 + dayElevation * 5.0;
    const halfDirInt = 0.52 * dirInt * (0.35 + 0.65 * Math.min(1.0, this.shaftIntensity));
    this.celestialDirLeft.position.set(-6.0, dirY, -1.2);
    this.celestialDirLeft.color.copy(dirCol);
    this.celestialDirLeft.intensity = halfDirInt;

    this.celestialDirRight.position.set(6.0, dirY, -1.2);
    this.celestialDirRight.color.copy(dirCol);
    this.celestialDirRight.intensity = halfDirInt;

    this.skyHemi.color.copy(skyCol);
    this.skyHemi.groundColor.copy(gndCol);
    this.skyHemi.intensity = hemiInt;

    this.chapel.windowUniforms.uSkyColor.value.copy(winCol);
    this.chapel.windowUniforms.uBrightness.value = winBr;

    this.chapel.shaftUniforms.uColor.value.copy(shaftCol);
    this.chapel.shaftUniforms.uOpacity.value = shaftOp * 0.82;

    this.chapel.floorPatchMat.color.copy(shaftCol);
    this.chapel.floorPatchMat.opacity = shaftOp * 0.58;

    this.scene.background.copy(bgCol);
    this.sceneFog.color.copy(bgCol);
    this.scene.environmentIntensity = THREE.MathUtils.clamp(0.32 + hemiInt * 0.95, 0.22, 1.15);

    this.candleUniforms.uEnvColor.value.copy(skyCol);
    this.candleUniforms.uEnvStrength.value = hemiInt;
    this.candleUniforms.uCandleDominance.value = this.candleDominance;

    this.phaseKey = s < 0.5 ? k0.phaseKey : k1.phaseKey;
  }
}
