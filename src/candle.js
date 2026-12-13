import * as THREE from 'three';
import { createSmokeTexture } from './textures.js';
import { CHAPEL_DIMS } from './chapel.js';

export const INITIAL_CANDLE_H = 0.54;
export const MIN_CANDLE_H = 0.14;

function smoothstepJS(e0, e1, x) {
  const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
}

function createCandleBodyGeometry() {
  const geo = new THREE.CylinderGeometry(0.022, 0.0245, 1.0, 48, 36, false);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);
    const angle = Math.atan2(z, x);
    const r = Math.hypot(x, z);
    if (y > 0.46 && r > 0.004) {
      const rimWave = Math.sin(angle * 2.0 + 0.5) * 0.008 + Math.cos(angle * 3.0 - 0.7) * 0.005;
      y += rimWave * (r / 0.0245);
    }
    if (r > 0.015) {
      const drip = Math.pow(Math.max(0, Math.sin(angle * 3.0 + 0.3)), 6.0) * smoothstepJS(0.32, 0.49, y) * 0.0026;
      x += Math.cos(angle) * drip;
      z += Math.sin(angle) * drip;
    }
    pos.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();
  return geo;
}

function createFlameShellGeometry(radiusScale = 1.0, heightScale = 1.0) {
  const pts = [];
  for (let i = 0; i <= 22; i++) {
    const t = i / 22;
    const r = Math.sin(Math.pow(t, 0.56) * Math.PI) * 0.0084 * radiusScale * (1.0 - t * 0.26);
    pts.push(new THREE.Vector2(Math.max(0.0001, r), t * 0.058 * heightScale));
  }
  return new THREE.LatheGeometry(pts, 22);
}

export class CandleSystem {
  constructor(scene, altarGroup, brassMat) {
    this.scene = scene;
    this.isBurning = true;
    this.burnRateMultiplier = 60;

    this.sharedUniforms = {
      uTime: { value: 0 },
      uSssGain: { value: 1.18 },
      uFrostGain: { value: 0.62 },
      uPoolGain: { value: 0.90 },
      uWind: { value: 0.46 },
      uEnvColor: { value: new THREE.Color('#09101d') },
      uEnvStrength: { value: 0.04 },
      uCandleDominance: { value: 0.96 }
    };

    const sharedCandleGeo = createCandleBodyGeometry();
    const innerFlameGeo = createFlameShellGeometry(0.92, 0.96);
    const outerFlameGeo = createFlameShellGeometry(1.26, 1.08);
    const smokeTex = createSmokeTexture();
    const trayWaxMat = new THREE.MeshStandardMaterial({ color: '#d9b574', roughness: 0.42, metalness: 0.02 });

    this.candles = [
      this._buildCandle(altarGroup, brassMat, sharedCandleGeo, innerFlameGeo, outerFlameGeo, smokeTex, trayWaxMat, -CHAPEL_DIMS.CANDLE_X, 0.0),
      this._buildCandle(altarGroup, brassMat, sharedCandleGeo, innerFlameGeo, outerFlameGeo, smokeTex, trayWaxMat, CHAPEL_DIMS.CANDLE_X, 1.38)
    ];

    this.setAllHeight(INITIAL_CANDLE_H);
  }

  _createBeeswaxMaterial() {
    const u = this.sharedUniforms;
    return new THREE.ShaderMaterial({
      uniforms: {
        uTime: u.uTime,
        uSssGain: u.uSssGain,
        uFrostGain: u.uFrostGain,
        uEnvColor: u.uEnvColor,
        uEnvStrength: u.uEnvStrength,
        uCandleDominance: u.uCandleDominance,
        uBurnProgress: { value: 0.0 },
        uLitLevel: { value: 1.0 },
        uFlamePos: { value: new THREE.Vector3() },
        uBaseColor: { value: new THREE.Color('#d8aa5c') },
        uFrostColor: { value: new THREE.Color('#ebe2ce') },
        uSigma: { value: new THREE.Vector3(1.0, 3.2, 8.5) }
      },
      vertexShader: /* glsl */`
        varying vec3 vWorldPos;
        varying vec3 vWorldNormal;
        varying vec2 vUv;
        varying float vDrip;
        void main() {
          vUv = uv;
          float angle = atan(position.z, position.x);
          vDrip = pow(max(0.0, sin(angle * 3.0 + 0.3)), 6.0) * smoothstep(0.32, 0.50, position.y);
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          vWorldNormal = normalize(mat3(modelMatrix) * normal);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */`
        uniform float uSssGain;
        uniform float uFrostGain;
        uniform float uBurnProgress;
        uniform float uLitLevel;
        uniform vec3 uEnvColor;
        uniform float uEnvStrength;
        uniform float uCandleDominance;
        uniform vec3 uFlamePos;
        uniform vec3 uBaseColor;
        uniform vec3 uFrostColor;
        uniform vec3 uSigma;
        varying vec3 vWorldPos;
        varying vec3 vWorldNormal;
        varying vec2 vUv;
        varying float vDrip;

        void main() {
          vec3 N = normalize(vWorldNormal);
          vec3 V = normalize(cameraPosition - vWorldPos);
          vec3 toFlame = uFlamePos - vWorldPos;
          float dist = length(toFlame);
          vec3 L = toFlame / max(dist, 0.0001);

          float topStart = mix(0.48, 0.24, uBurnProgress);
          float topMask = smoothstep(topStart, 0.995, vUv.y);
          float dripBoost = 1.0 + vDrip * (0.45 + 0.35 * uBurnProgress);
          float opticalDepth = clamp(dist * 10.2 / dripBoost, 0.05, 2.5);
          vec3 transmittance = exp(-uSigma * opticalDepth * 0.42);
          float wrapDiff = max(0.0, dot(N, L) * 0.58 + 0.42);
          float backScatter = pow(max(0.0, dot(V, -L)), 2.2) * 0.72 + 0.35;
          vec3 sss = transmittance * vec3(1.56, 0.95, 0.42) * topMask * backScatter * uSssGain * (1.15 + 0.45 * uCandleDominance) * uLitLevel;

          float frostNoise = 0.5 + 0.5 * sin(vUv.x * 37.0 + sin(vUv.y * 19.0) * 1.6);
          float frostTop = mix(0.82, 0.52, uBurnProgress);
          float frostMask = (1.0 - smoothstep(0.28, frostTop, vUv.y)) * (0.12 + 0.16 * frostNoise) * uFrostGain;
          vec3 albedo = mix(uBaseColor, uFrostColor, clamp(frostMask, 0.0, 0.75));

          vec3 H = normalize(L + V);
          float spec = pow(max(0.0, dot(N, H)), mix(28.0, 12.0, frostMask)) * (0.14 - 0.06 * frostMask) * uLitLevel;

          vec3 envFill = uEnvColor * (0.35 + 0.65 * max(0.0, N.y)) * (uEnvStrength * 1.35);
          float fresnel = pow(1.0 - max(0.0, dot(N, V)), 3.0) * 0.20 * uLitLevel;
          vec3 color = albedo * (envFill + vec3(0.45, 0.26, 0.10) * wrapDiff * (0.65 + 0.45 * uCandleDominance) * uLitLevel)
                     + sss
                     + vec3(1.0, 0.68, 0.28) * spec
                     + vec3(0.58, 0.36, 0.13) * fresnel * topMask;

          gl_FragColor = vec4(color, 1.0);
        }
      `
    });
  }

  _createMeltPoolMaterial(phase) {
    const u = this.sharedUniforms;
    return new THREE.ShaderMaterial({
      uniforms: {
        uTime: u.uTime,
        uPoolGain: u.uPoolGain,
        uWind: u.uWind,
        uEnvStrength: u.uEnvStrength,
        uLitLevel: { value: 1.0 },
        uFlamePos: { value: new THREE.Vector3() },
        uPhase: { value: phase }
      },
      vertexShader: /* glsl */`
        varying vec3 vWorldPos;
        varying vec2 vLocalXy;
        void main() {
          vLocalXy = position.xy;
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */`
        uniform float uTime;
        uniform float uPoolGain;
        uniform float uWind;
        uniform float uEnvStrength;
        uniform float uLitLevel;
        uniform vec3 uFlamePos;
        uniform float uPhase;
        varying vec3 vWorldPos;
        varying vec2 vLocalXy;

        void main() {
          float t = uTime * 1.15 + uPhase;
          float r = length(vLocalXy);
          float nx = sin(vLocalXy.x * 265.0 + t * 1.8 + sin(vLocalXy.y * 195.0 - t * 1.3)) * 0.026 * (0.45 + uWind) * uLitLevel;
          float nz = cos(vLocalXy.y * 265.0 - t * 1.5 + cos(vLocalXy.x * 195.0 + t * 1.1)) * 0.026 * (0.45 + uWind) * uLitLevel;
          vec3 N = normalize(vec3(nx, 1.0, nz));
          vec3 V = normalize(cameraPosition - vWorldPos);
          vec3 L = normalize(uFlamePos - vWorldPos);
          vec3 H = normalize(L + V);

          float wickHole = 1.0 - smoothstep(0.0022, 0.0042, r);
          float rimGlow = smoothstep(0.011, 0.0185, r);
          vec3 litWax = mix(vec3(0.56, 0.30, 0.07), vec3(1.18, 0.72, 0.24), rimGlow);
          vec3 unlitWax = vec3(0.45, 0.36, 0.22) * (uEnvStrength * 1.25);

          float flameRefl = pow(max(0.0, dot(N, H)), 88.0) * 2.6 + pow(max(0.0, dot(N, H)), 14.0) * 0.35;
          vec3 col = mix(unlitWax, litWax * (0.65 + 0.35 * max(0.0, dot(N, L))) + vec3(1.55, 1.05, 0.45) * flameRefl * uPoolGain, uLitLevel);
          col = mix(col, vec3(0.04, 0.03, 0.025), wickHole * 0.88);

          gl_FragColor = vec4(col, 1.0);
        }
      `
    });
  }

  _createFlameLayerMaterial(phase, isOuter) {
    const u = this.sharedUniforms;
    return new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      uniforms: {
        uTime: u.uTime,
        uWind: u.uWind,
        uCandleDominance: u.uCandleDominance,
        uLitLevel: { value: 1.0 },
        uPhase: { value: phase },
        uOuter: { value: isOuter ? 1.0 : 0.0 }
      },
      vertexShader: /* glsl */`
        uniform float uTime;
        uniform float uWind;
        uniform float uPhase;
        uniform float uOuter;
        uniform float uLitLevel;
        varying vec2 vUv;
        varying vec3 vNormalView;
        varying vec3 vViewPos;
        varying float vPulse;
        void main() {
          vUv = uv;
          float h = clamp(uv.y, 0.0, 1.0);
          float t = uTime + uPhase;

          float gust = 0.68 + 0.52 * pow(0.5 + 0.5 * sin(t * 0.82 + sin(t * 0.37) * 1.4), 2.2);
          float bend = pow(h, 1.55) * (0.14 + uWind * 0.95) * gust;

          float waveX = sin(t * 2.4 - h * 3.1) * 0.0058
                      + sin(t * 6.9 - h * 5.6) * 0.0028
                      + cos(t * 12.7 - h * 8.2) * 0.0012;
          float waveZ = cos(t * 2.0 - h * 2.8) * 0.0048
                      + sin(t * 5.7 - h * 4.9) * 0.0022
                      + sin(t * 11.3 - h * 7.4) * 0.0010;
          float tipWhip = sin(t * 15.2 - h * 9.5) * 0.0018 * pow(h, 2.2) * (0.4 + uOuter * 0.9);

          float stretch = 1.0 + (sin(t * 5.4) * 0.075 + cos(t * 9.8) * 0.032) * (0.35 + uWind * 0.75) * h;
          float pinch = 1.0 - sin(t * 6.8 + h * 4.0) * 0.08 * h;

          vec3 pos = position;
          pos.x = (pos.x * pinch + (waveX + tipWhip) * bend) * max(0.01, uLitLevel);
          pos.z = (pos.z * pinch + waveZ * bend) * max(0.01, uLitLevel);
          pos.y *= stretch * max(0.01, uLitLevel);

          vPulse = 0.92 + 0.14 * sin(t * 7.6 - h * 3.0);
          vec4 mv = modelViewMatrix * vec4(pos, 1.0);
          vViewPos = -mv.xyz;
          vNormalView = normalize(normalMatrix * normal);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */`
        uniform float uOuter;
        uniform float uCandleDominance;
        uniform float uLitLevel;
        varying vec2 vUv;
        varying vec3 vNormalView;
        varying vec3 vViewPos;
        varying float vPulse;
        void main() {
          if (uLitLevel < 0.01) discard;
          float h = clamp(vUv.y, 0.0, 1.0);
          vec3 V = normalize(vViewPos);
          float ndotv = abs(dot(normalize(vNormalView), V));
          float edgeSoft = pow(ndotv, mix(0.62, 1.12, uOuter));

          float gap = smoothstep(0.02, 0.11, h);
          vec3 blueBase = vec3(0.14, 0.40, 1.22) * (1.0 - smoothstep(0.06, 0.25, h));
          // High-dynamic-range core drives UnrealBloomPass gently
          vec3 hotCore = vec3(2.25, 1.72, 0.88) * smoothstep(0.15, 0.42, h) * (1.0 - smoothstep(0.68, 0.98, h));
          vec3 orangeTip = vec3(1.55, 0.62, 0.12) * smoothstep(0.44, 0.85, h) * (1.0 - smoothstep(0.84, 1.0, h));

          float vertFade = gap * (1.0 - smoothstep(0.77, 1.0, h));
          float contrastBoost = mix(0.82, 1.18, uCandleDominance);
          float layerWeight = mix(1.05, 0.50, uOuter) * contrastBoost * vPulse * uLitLevel;
          float alpha = vertFade * edgeSoft * mix(0.96, 0.56, uOuter) * uLitLevel;
          vec3 col = (blueBase * 0.92 + hotCore + orangeTip) * edgeSoft * layerWeight;

          gl_FragColor = vec4(col, alpha);
        }
      `
    });
  }

  _buildCandle(altarGroup, brassMat, sharedCandleGeo, innerFlameGeo, outerFlameGeo, smokeTex, trayWaxMat, xPos, phase) {
    const root = new THREE.Group();
    root.position.set(xPos, CHAPEL_DIMS.ALTAR_TOP_Y, 0.22);
    altarGroup.add(root);

    const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.084, 0.032, 24), brassMat);
    foot.position.y = 0.016;
    foot.castShadow = true;
    root.add(foot);

    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.022, 0.13, 16), brassMat);
    stem.position.y = 0.095;
    stem.castShadow = true;
    root.add(stem);

    const bobeche = new THREE.Mesh(new THREE.CylinderGeometry(0.092, 0.042, 0.025, 28), brassMat);
    bobeche.position.y = 0.165;
    bobeche.castShadow = true;
    bobeche.receiveShadow = true;
    root.add(bobeche);

    const TRAY_TOP = 0.178;

    const trayWax = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.058, 0.004, 28), trayWaxMat);
    trayWax.position.y = TRAY_TOP + 0.001;
    trayWax.scale.set(0.58, 0.4, 0.58);
    root.add(trayWax);

    const waxMat = this._createBeeswaxMaterial();
    const body = new THREE.Mesh(sharedCandleGeo, waxMat);
    body.castShadow = true;
    body.receiveShadow = true;
    root.add(body);

    const poolMat = this._createMeltPoolMaterial(phase);
    const pool = new THREE.Mesh(new THREE.CircleGeometry(0.0195, 28), poolMat);
    pool.rotation.x = -Math.PI / 2;
    root.add(pool);

    const wickMat = new THREE.MeshStandardMaterial({
      color: '#1b1512',
      emissive: '#a82c08',
      emissiveIntensity: 0.16,
      roughness: 0.92
    });
    const wick = new THREE.Mesh(new THREE.CylinderGeometry(0.0017, 0.0022, 0.013, 10), wickMat);
    root.add(wick);

    const innerFlameMat = this._createFlameLayerMaterial(phase, false);
    const innerFlame = new THREE.Mesh(innerFlameGeo, innerFlameMat);
    root.add(innerFlame);

    const outerFlameMat = this._createFlameLayerMaterial(phase, true);
    const outerFlame = new THREE.Mesh(outerFlameGeo, outerFlameMat);
    root.add(outerFlame);

    const light = new THREE.PointLight('#ffa942', 3.2, 12.2, 1.7);
    light.castShadow = true;
    light.shadow.mapSize.set(1024, 1024);
    light.shadow.bias = -0.0005;
    root.add(light);

    const smokeSprites = [];
    for (let i = 0; i < 12; i++) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({
        map: smokeTex,
        transparent: true,
        opacity: 0,
        depthWrite: false
      }));
      sp.scale.set(0.02, 0.02, 1);
      root.add(sp);
      smokeSprites.push({ sprite: sp, life: 0, maxLife: 2.2, vx: 0, vz: 0 });
    }

    return {
      root, trayWax, body, waxMat, pool, poolMat, wick, wickMat,
      innerFlame, innerFlameMat, outerFlame, outerFlameMat,
      light, trayTop: TRAY_TOP, phase,
      height: INITIAL_CANDLE_H,
      lit: true,
      litLevel: 1.0,
      emberLevel: 0.0,
      smokeTimer: 0,
      smokeSprites
    };
  }

  syncSingle(c) {
    c.height = THREE.MathUtils.clamp(c.height, MIN_CANDLE_H, 0.68);
    const bp = THREE.MathUtils.clamp((INITIAL_CANDLE_H - c.height) / (INITIAL_CANDLE_H - MIN_CANDLE_H), 0, 1);
    c.waxMat.uniforms.uBurnProgress.value = bp;
    c.body.scale.set(1, c.height, 1);
    c.body.position.y = c.trayTop + c.height * 0.5;
    c.pool.position.y = c.trayTop + c.height - 0.0015;
    c.wick.position.y = c.trayTop + c.height + 0.0035;
    c.innerFlame.position.set(0, c.trayTop + c.height + 0.007, 0);
    c.outerFlame.position.set(0, c.trayTop + c.height + 0.007, 0);
    c.light.position.set(0, c.trayTop + c.height + 0.042, 0.015);

    const spread = 0.58 + bp * 0.72;
    const thick = 0.4 + bp * 1.45;
    c.trayWax.scale.set(spread, thick, spread);

    const worldFlame = new THREE.Vector3();
    c.innerFlame.getWorldPosition(worldFlame);
    worldFlame.y += 0.026;
    c.waxMat.uniforms.uFlamePos.value.copy(worldFlame);
    c.poolMat.uniforms.uFlamePos.value.copy(worldFlame);
  }

  setAllHeight(h) {
    this.scene.updateMatrixWorld(true);
    for (const c of this.candles) {
      c.height = h;
      this.syncSingle(c);
    }
  }

  setLit(idx, state) {
    const c = this.candles[idx];
    if (!c || c.lit === state) return;
    c.lit = state;
    if (!state) {
      c.emberLevel = 1.0;
      c.smokeTimer = 3.2;
    }
  }

  anyLit() {
    return this.candles.some(c => c.lit);
  }

  getAverageHeight() {
    return (this.candles[0].height + this.candles[1].height) * 0.5;
  }

  update(dt, elapsed, candleDominance) {
    this.sharedUniforms.uTime.value = elapsed;
    const w = this.sharedUniforms.uWind.value;
    let heightChanged = false;

    for (const c of this.candles) {
      const targetLit = c.lit ? 1.0 : 0.0;
      c.litLevel = THREE.MathUtils.lerp(c.litLevel, targetLit, Math.min(1, dt * (c.lit ? 4.5 : 8.0)));
      if (c.emberLevel > 0) c.emberLevel = Math.max(0, c.emberLevel - dt * 0.35);

      if (this.isBurning && c.lit && this.burnRateMultiplier > 0 && c.height > MIN_CANDLE_H) {
        c.height = Math.max(MIN_CANDLE_H, c.height - 0.000008 * this.burnRateMultiplier * dt);
        this.syncSingle(c);
        heightChanged = true;
      }

      c.waxMat.uniforms.uLitLevel.value = c.litLevel;
      c.poolMat.uniforms.uLitLevel.value = c.litLevel;
      c.innerFlameMat.uniforms.uLitLevel.value = c.litLevel;
      c.outerFlameMat.uniforms.uLitLevel.value = c.litLevel;

      const t = elapsed + c.phase;
      const swayX = Math.sin(t * 2.4) * 0.008 * (0.35 + w);
      const swayZ = Math.cos(t * 2.0) * 0.007 * (0.35 + w);
      c.light.position.set(swayX, c.trayTop + c.height + 0.042, 0.015 + swayZ);

      const flicker = 1.0 + Math.sin(t * 5.2) * 0.065 + Math.cos(t * 12.1) * 0.028 + Math.sin(t * 19.3) * 0.012;
      const burnScale = 0.88 + 0.12 * (c.height / INITIAL_CANDLE_H);
      const dayInteraction = THREE.MathUtils.lerp(1.55, 3.35, candleDominance);
      c.light.intensity = dayInteraction * flicker * burnScale * c.litLevel;
      c.light.distance = THREE.MathUtils.lerp(6.0, 12.6, candleDominance);
      c.wickMat.emissiveIntensity = (0.14 + 0.10 * Math.sin(t * 6.4)) * c.litLevel + c.emberLevel * 0.55;

      if (c.smokeTimer > 0) c.smokeTimer = Math.max(0, c.smokeTimer - dt);
      for (let i = 0; i < c.smokeSprites.length; i++) {
        const item = c.smokeSprites[i];
        if (item.life > 0) {
          item.life -= dt;
          const prog = 1 - Math.max(0, item.life / item.maxLife);
          item.sprite.position.y += dt * (0.065 + 0.03 * prog);
          item.sprite.position.x += dt * (item.vx + Math.sin(elapsed * 2.2 + i) * 0.012 * (0.4 + w));
          item.sprite.position.z += dt * item.vz;
          const sc = 0.014 + prog * 0.055;
          item.sprite.scale.set(sc, sc, 1);
          item.sprite.material.opacity = Math.sin(prog * Math.PI) * 0.28 * (1 - prog * 0.5);
        } else if (c.smokeTimer > 0 && Math.random() < dt * 5.5) {
          item.maxLife = 1.8 + Math.random() * 1.1;
          item.life = item.maxLife;
          item.vx = (Math.random() - 0.5) * 0.012;
          item.vz = (Math.random() - 0.5) * 0.012;
          item.sprite.position.set(0, c.trayTop + c.height + 0.012, 0);
        } else {
          item.sprite.material.opacity = 0;
        }
      }
    }

    return heightChanged;
  }
}
