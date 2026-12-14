import * as THREE from 'three';
import { createSmokeTexture } from './textures.js';
import { CHAPEL_DIMS } from './chapel.js';

export const INITIAL_CANDLE_H = 0.54;
export const MIN_CANDLE_H = 0.14;
const MAX_CANDLE_H = 0.68;
const TRAY_TOP = 0.178;

function smoothstepJS(e0, e1, x) {
  const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
}

// Ornate turned antique brass altar candlestick (matching chapel_env.webp)
// Top inner dish sits cleanly at y = TRAY_TOP (0.178 m)
function createCandlestickGeometry() {
  const pts = [
    new THREE.Vector2(0.001, 0.000),
    new THREE.Vector2(0.088, 0.000), // Base bottom rim
    new THREE.Vector2(0.090, 0.007), // Rolled foot edge
    new THREE.Vector2(0.082, 0.013),
    new THREE.Vector2(0.076, 0.017), // Stepped fillet
    new THREE.Vector2(0.068, 0.025), // Domed bell foot
    new THREE.Vector2(0.052, 0.036),
    new THREE.Vector2(0.034, 0.044), // Foot collar
    new THREE.Vector2(0.024, 0.049),
    new THREE.Vector2(0.028, 0.055), // Lower astragal ring
    new THREE.Vector2(0.018, 0.062), // Lower waisted stem
    new THREE.Vector2(0.016, 0.076),
    new THREE.Vector2(0.024, 0.084), // Central liturgical knop (lower neck)
    new THREE.Vector2(0.036, 0.094), // Central knop widest equator
    new THREE.Vector2(0.034, 0.102),
    new THREE.Vector2(0.022, 0.110), // Knop upper neck
    new THREE.Vector2(0.026, 0.116), // Upper astragal ring
    new THREE.Vector2(0.015, 0.123), // Upper slender stem
    new THREE.Vector2(0.014, 0.142),
    new THREE.Vector2(0.026, 0.153), // Bobèche lower flare
    new THREE.Vector2(0.052, 0.163),
    new THREE.Vector2(0.078, 0.173), // Wide drip pan outer slope
    new THREE.Vector2(0.085, 0.181), // Rolled drip-pan lip
    new THREE.Vector2(0.080, 0.186),
    new THREE.Vector2(0.068, 0.183), // Inner dish slope
    new THREE.Vector2(0.044, 0.178), // Dish floor at TRAY_TOP
    new THREE.Vector2(0.029, 0.178), // Candle socket collar outer
    new THREE.Vector2(0.028, 0.188),
    new THREE.Vector2(0.024, 0.188), // Socket rim
    new THREE.Vector2(0.023, 0.176),
    new THREE.Vector2(0.001, 0.176)
  ];

  const geo = new THREE.LatheGeometry(pts, 48);
  geo.computeVertexNormals();
  return geo;
}

// Recessed beeswax cylinder with organic rim undulation and realistic solidified drips
function createRecessedCandleGeometry() {
  const rOut = 0.0235;
  const rIn = 0.0172;
  const poolDepth = 0.0135;

  const profile = [
    new THREE.Vector2(0.0001, -MAX_CANDLE_H),
    new THREE.Vector2(rOut * 1.035, -MAX_CANDLE_H),
    new THREE.Vector2(rOut * 1.015, -0.22),
    new THREE.Vector2(rOut * 0.985, -0.06),
    new THREE.Vector2(rOut * 0.96, -0.014),
    new THREE.Vector2(rOut * 0.90, -0.002),
    new THREE.Vector2((rOut + rIn) * 0.5, 0.0),
    new THREE.Vector2(rIn * 1.03, -0.003),
    new THREE.Vector2(rIn * 0.95, -poolDepth),
    new THREE.Vector2(0.002, -poolDepth - 0.0015)
  ];

  const dense = [];
  for (let i = 0; i < profile.length - 1; i++) {
    const a = profile[i];
    const b = profile[i + 1];
    const steps = i === 1 ? 22 : (i === 2 ? 14 : 5);
    for (let s = 0; s < steps; s++) {
      const t = s / steps;
      dense.push(new THREE.Vector2(THREE.MathUtils.lerp(a.x, b.x, t), THREE.MathUtils.lerp(a.y, b.y, t)));
    }
  }
  dense.push(profile[profile.length - 1]);

  const geo = new THREE.LatheGeometry(dense, 56);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);
    const angle = Math.atan2(z, x);
    const r = Math.hypot(x, z);

    // Subtle organic melt rim wave
    if (y > -0.028 && r > 0.012) {
      const rimMask = smoothstepJS(-0.028, 0.0, y);
      const rimWave = (Math.sin(angle * 2.0 + 0.5) * 0.0030 + Math.cos(angle * 3.0 - 0.8) * 0.0016 + Math.sin(angle * 5.0 + 1.1) * 0.0007) * rimMask;
      y += rimWave;
    }

    // Two asymmetric solidified wax drips running down the upper outer wall
    if (r > 0.020 && y > -0.18 && y < -0.002) {
      const dripA = Math.pow(Math.max(0, Math.sin(angle * 3.0 + 0.35)), 7.0)
        * smoothstepJS(-0.16, -0.025, y) * smoothstepJS(0.0, -0.010, y) * 0.0029;
      const dripB = Math.pow(Math.max(0, Math.cos(angle * 2.0 - 1.15)), 10.0)
        * smoothstepJS(-0.10, -0.015, y) * smoothstepJS(0.0, -0.008, y) * 0.0021;
      const beadA = Math.pow(Math.max(0, Math.sin(angle * 3.0 + 0.35)), 9.0)
        * Math.exp(-Math.pow((y + 0.135) / 0.014, 2.0)) * 0.0014;
      const totalDrip = dripA + dripB + beadA;
      x += Math.cos(angle) * totalDrip;
      z += Math.sin(angle) * totalDrip;
    }
    pos.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();
  return geo;
}

// Curved braided cotton wick
function createCurvedWickGeometry() {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.0, -0.013, 0.0),
    new THREE.Vector3(0.0004, -0.005, 0.0002),
    new THREE.Vector3(0.0017, 0.003, 0.0007),
    new THREE.Vector3(0.0035, 0.0086, 0.0014)
  ]);
  return new THREE.TubeGeometry(curve, 14, 0.00155, 8, false);
}

function createFlameShellGeometry(radiusScale = 1.0, heightScale = 1.0) {
  const pts = [];
  for (let i = 0; i <= 26; i++) {
    const t = i / 26;
    const r = Math.sin(Math.pow(t, 0.56) * Math.PI) * 0.0082 * radiusScale * (1.0 - t * 0.28);
    pts.push(new THREE.Vector2(Math.max(0.0001, r), t * 0.058 * heightScale));
  }
  return new THREE.LatheGeometry(pts, 24);
}

const GLSL_NOISE_3D = /* glsl */`
  float hash31(vec3 p) {
    p = fract(p * 0.1031);
    p += dot(p, p.yzx + 33.33);
    return fract((p.x + p.y) * p.z);
  }
  float noise3D(vec3 x) {
    vec3 i = floor(x);
    vec3 f = fract(x);
    f = f * f * (3.0 - 2.0 * f);
    float n000 = hash31(i + vec3(0,0,0));
    float n100 = hash31(i + vec3(1,0,0));
    float n010 = hash31(i + vec3(0,1,0));
    float n110 = hash31(i + vec3(1,1,0));
    float n001 = hash31(i + vec3(0,0,1));
    float n101 = hash31(i + vec3(1,0,1));
    float n011 = hash31(i + vec3(0,1,1));
    float n111 = hash31(i + vec3(1,1,1));
    float nx00 = mix(n000, n100, f.x);
    float nx10 = mix(n010, n110, f.x);
    float nx01 = mix(n001, n101, f.x);
    float nx11 = mix(n011, n111, f.x);
    float nxy0 = mix(nx00, nx10, f.y);
    float nxy1 = mix(nx01, nx11, f.y);
    return mix(nxy0, nxy1, f.z);
  }
  float fbm3D(vec3 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 4; i++) {
      v += a * noise3D(p);
      p = p * 2.03 + vec3(17.1, 31.7, 11.3);
      a *= 0.5;
    }
    return v;
  }
`;

export class CandleSystem {
  constructor(scene, altarGroup, brassMat) {
    this.scene = scene;
    this.isBurning = true;
    this.burnRateMultiplier = 10; // Dignified realistic default burn speed (was 60x)
    this.qualityMode = 'high';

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

    const sharedStickGeo = createCandlestickGeometry();
    const sharedCandleGeo = createRecessedCandleGeometry();
    const sharedWickGeo = createCurvedWickGeometry();
    const innerFlameGeo = createFlameShellGeometry(0.90, 0.96);
    const outerFlameGeo = createFlameShellGeometry(1.28, 1.08);
    const smokeTex = createSmokeTexture();
    const trayWaxMat = new THREE.MeshStandardMaterial({
      color: '#d5ae68',
      roughness: 0.38,
      metalness: 0.02
    });

    this.candles = [
      this._buildCandle(altarGroup, brassMat, sharedStickGeo, sharedCandleGeo, sharedWickGeo, innerFlameGeo, outerFlameGeo, smokeTex, trayWaxMat, -CHAPEL_DIMS.CANDLE_X, 0.0),
      this._buildCandle(altarGroup, brassMat, sharedStickGeo, sharedCandleGeo, sharedWickGeo, innerFlameGeo, outerFlameGeo, smokeTex, trayWaxMat, CHAPEL_DIMS.CANDLE_X, 1.38)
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
        uCandleHeight: { value: INITIAL_CANDLE_H },
        uBurnProgress: { value: 0.0 },
        uLitLevel: { value: 1.0 },
        uFlamePos: { value: new THREE.Vector3() },
        uBaseColor: { value: new THREE.Color('#d6a452') },
        uFrostColor: { value: new THREE.Color('#ece3cf') },
        uSigma: { value: new THREE.Vector3(0.95, 3.1, 8.6) }
      },
      vertexShader: /* glsl */`
        uniform float uCandleHeight;
        varying vec3 vWorldPos;
        varying vec3 vWorldNormal;
        varying vec3 vLocalPos;
        varying float vDrip;
        void main() {
          vec3 pos = position;
          pos.y = max(pos.y, -uCandleHeight);
          vLocalPos = pos;
          float ang = atan(pos.z, pos.x);
          vDrip = pow(max(0.0, sin(ang * 3.0 + 0.35)), 7.0) * smoothstep(-0.16, -0.025, pos.y);
          vec4 wp = modelMatrix * vec4(pos, 1.0);
          vWorldPos = wp.xyz;
          vWorldNormal = normalize(mat3(modelMatrix) * normal);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */`
        uniform float uSssGain;
        uniform float uFrostGain;
        uniform float uCandleHeight;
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
        varying vec3 vLocalPos;
        varying float vDrip;

        ${GLSL_NOISE_3D}

        void main() {
          vec3 pMacro = vLocalPos * vec3(48.0, 26.0, 48.0);
          vec3 pFine = vLocalPos * vec3(190.0, 240.0, 190.0);
          float nBloom = fbm3D(pMacro);
          float nMicro = noise3D(pFine);
          float strata = sin(vLocalPos.y * 160.0 + nBloom * 4.5) * 0.5 + 0.5;
          float hMicro = nMicro * 0.55 + strata * 0.45;

          vec3 dpdx = dFdx(vWorldPos);
          vec3 dpdy = dFdy(vWorldPos);
          float dhdx = dFdx(hMicro);
          float dhdy = dFdy(hMicro);
          vec3 N = normalize(vWorldNormal - (dpdx * dhdx + dpdy * dhdy) * 18.0);

          vec3 V = normalize(cameraPosition - vWorldPos);
          vec3 toFlame = uFlamePos - vWorldPos;
          float dist = length(toFlame);
          vec3 L = toFlame / max(dist, 0.0001);

          float distFromTop = max(0.0, -vLocalPos.y);
          float rCyl = length(vLocalPos.xz);
          float thinRimBoost = smoothstep(0.021, 0.017, rCyl) * smoothstep(0.035, 0.0, distFromTop);
          float topMask = 1.0 - smoothstep(0.004, 0.155, distFromTop);
          float dripBoost = 1.0 + vDrip * 0.48 + thinRimBoost * 0.55;
          float opticalDepth = clamp(dist * 10.2 / dripBoost, 0.035, 2.6);
          vec3 transmittance = exp(-uSigma * opticalDepth * 0.41);

          float wrapDiff = max(0.0, dot(N, L) * 0.58 + 0.42);
          float backScatter = pow(max(0.0, dot(V, -L)), 2.1) * 0.78 + 0.36;
          vec3 sss = transmittance * vec3(1.62, 0.96, 0.40) * topMask * backScatter * uSssGain
                   * (1.15 + 0.45 * uCandleDominance) * uLitLevel;

          float frostNoise = smoothstep(0.28, 0.78, nBloom * 0.75 + nMicro * 0.25);
          float frostMask = smoothstep(0.055, 0.22, distFromTop) * (0.14 + 0.42 * frostNoise) * uFrostGain;
          vec3 waxTint = uBaseColor * (0.94 + 0.12 * nBloom);
          vec3 albedo = mix(waxTint, uFrostColor, clamp(frostMask, 0.0, 0.78));

          float warmGloss = (1.0 - smoothstep(0.01, 0.09, distFromTop)) * uLitLevel;
          float specPow = mix(mix(28.0, 10.0, frostMask), 72.0, warmGloss);
          float specStr = mix(0.16 - 0.08 * frostMask, 0.32, warmGloss);
          vec3 H = normalize(L + V);
          float spec = pow(max(0.0, dot(N, H)), specPow) * specStr * uLitLevel;

          vec3 envFill = uEnvColor * (0.38 + 0.62 * max(0.0, N.y)) * (uEnvStrength * 1.45);
          float fresnel = pow(1.0 - max(0.0, dot(N, V)), 3.2);
          vec3 rimLight = vec3(0.66, 0.40, 0.14) * fresnel * (0.24 * topMask * uLitLevel + 0.05 * uEnvStrength);

          vec3 color = albedo * (envFill + vec3(0.46, 0.26, 0.10) * wrapDiff * (0.65 + 0.45 * uCandleDominance) * uLitLevel)
                     + sss
                     + vec3(1.0, 0.70, 0.30) * spec
                     + rimLight;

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
        uEnvColor: u.uEnvColor,
        uEnvStrength: u.uEnvStrength,
        uLitLevel: { value: 1.0 },
        uPoolHeat: { value: 1.0 },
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
        uniform vec3 uEnvColor;
        uniform float uEnvStrength;
        uniform float uLitLevel;
        uniform float uPoolHeat;
        uniform vec3 uFlamePos;
        uniform float uPhase;
        varying vec3 vWorldPos;
        varying vec2 vLocalXy;

        void main() {
          float t = uTime * 1.1 + uPhase;
          float r = length(vLocalXy);
          float radialFrac = clamp(r / 0.0168, 0.0, 1.0);

          vec2 dirR = r > 0.0001 ? (vLocalXy / r) : vec2(0.0);
          float meniscus = smoothstep(0.68, 1.0, radialFrac) * 0.16;
          float ripX = sin(vLocalXy.x * 290.0 + t * 1.9 + sin(vLocalXy.y * 210.0 - t * 1.4)) * 0.022 * (0.4 + uWind) * uLitLevel;
          float ripZ = cos(vLocalXy.y * 290.0 - t * 1.6 + cos(vLocalXy.x * 210.0 + t * 1.2)) * 0.022 * (0.4 + uWind) * uLitLevel;
          vec3 N = normalize(vec3(ripX - dirR.x * meniscus, 1.0, ripZ - dirR.y * meniscus));

          vec3 V = normalize(cameraPosition - vWorldPos);
          vec3 L = normalize(uFlamePos - vWorldPos);
          vec3 H = normalize(L + V);

          float wickShadow = 1.0 - smoothstep(0.0018, 0.0046, r);
          float rimGlow = smoothstep(0.45, 0.98, radialFrac);
          vec3 deepAmber = vec3(0.42, 0.19, 0.035);
          vec3 brightRim = vec3(1.28, 0.78, 0.25);
          vec3 litWax = mix(deepAmber, brightRim, rimGlow);
          vec3 unlitWax = vec3(0.46, 0.37, 0.23) * (0.25 + uEnvStrength * 1.25);

          float ndotv = max(0.0, dot(N, V));
          float fresnel = 0.04 + 0.96 * pow(1.0 - ndotv, 4.2);
          float flameSpec = pow(max(0.0, dot(N, H)), 140.0) * 3.4 + pow(max(0.0, dot(N, H)), 18.0) * 0.38;
          vec3 envRefl = mix(uEnvColor * (0.6 + uEnvStrength * 1.8), vec3(1.1, 0.65, 0.22), 0.45 * uLitLevel) * fresnel * 0.65;

          // Cooling liquid wax stays dark translucent honey-glossy for ~15-20s after snuffing before clouding over
          vec3 coolingLiquid = mix(unlitWax, vec3(0.40, 0.25, 0.09) * (0.35 + uEnvStrength * 1.4) + envRefl * 0.95, uPoolHeat);
          vec3 litCol = litWax * (0.62 + 0.38 * max(0.0, dot(N, L)))
                      + vec3(1.65, 1.10, 0.48) * flameSpec * uPoolGain
                      + envRefl;
          vec3 col = mix(coolingLiquid, litCol, uLitLevel);
          col = mix(col, vec3(0.035, 0.022, 0.015), wickShadow * 0.90);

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
        varying float vTurb;

        ${GLSL_NOISE_3D}

        void main() {
          vUv = uv;
          float h = clamp(uv.y, 0.0, 1.0);
          float t = uTime + uPhase;

          float nGust = noise3D(vec3(t * 0.55, 1.7, uPhase));
          float gust = 0.62 + 0.65 * pow(nGust, 1.6);
          float bend = pow(h, 1.55) * (0.14 + uWind * 0.98) * gust;

          float turbX = (noise3D(vec3(t * 3.8, h * 3.2 - t * 4.5, uPhase)) - 0.5) * 0.018
                      + (noise3D(vec3(t * 9.5, h * 6.0 - t * 8.2, uPhase + 3.1)) - 0.5) * 0.0065;
          float turbZ = (noise3D(vec3(t * 3.4, h * 3.0 - t * 4.1, uPhase + 7.4)) - 0.5) * 0.015
                      + (noise3D(vec3(t * 8.8, h * 5.5 - t * 7.6, uPhase + 11.2)) - 0.5) * 0.0055;
          float tipWhip = (noise3D(vec3(t * 14.0, h * 8.0 - t * 11.0, uPhase)) - 0.5) * 0.005 * pow(h, 2.1) * (0.4 + uOuter * 0.9);

          float stretch = 1.0 + (noise3D(vec3(t * 4.6, 2.3, uPhase)) - 0.45) * 0.18 * (0.35 + uWind * 0.8) * h;
          float pinch = 1.0 - (noise3D(vec3(t * 6.2, h * 4.0 - t * 5.0, uPhase)) - 0.5) * 0.14 * h;

          vec3 pos = position;
          pos.x = (pos.x * pinch + (turbX + tipWhip) * bend) * max(0.01, uLitLevel);
          pos.z = (pos.z * pinch + turbZ * bend) * max(0.01, uLitLevel);
          pos.y *= stretch * max(0.01, uLitLevel);

          vTurb = noise3D(vec3(t * 5.5, h * 5.0 - t * 6.5, uPhase));
          vPulse = 0.90 + 0.18 * vTurb;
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
        varying float vTurb;
        void main() {
          if (uLitLevel < 0.01) discard;
          float h = clamp(vUv.y, 0.0, 1.0);
          vec3 V = normalize(vViewPos);
          float ndotv = abs(dot(normalize(vNormalView), V));
          float edgeSoft = pow(ndotv, mix(0.60, 1.18, uOuter));

          float gap = smoothstep(0.018, 0.10, h);
          float darkVaporCore = 1.0 - (1.0 - uOuter) * smoothstep(0.05, 0.14, h) * (1.0 - smoothstep(0.16, 0.28, h)) * pow(ndotv, 2.0) * 0.52;
          vec3 blueBase = vec3(0.16, 0.44, 1.38) * (1.0 - smoothstep(0.05, 0.23, h)) * (0.65 + 0.35 * uOuter);
          vec3 hotCore = vec3(2.55, 2.08, 1.24) * smoothstep(0.14, 0.40, h) * (1.0 - smoothstep(0.66, 0.96, h));
          vec3 orangeTip = vec3(1.58, 0.68, 0.16) * smoothstep(0.42, 0.84, h) * (1.0 - smoothstep(0.84, 1.0, h));

          float vertFade = gap * (1.0 - smoothstep(0.76, 1.0, h));
          float contrastBoost = mix(0.84, 1.20, uCandleDominance);
          float layerWeight = mix(1.06, 0.48, uOuter) * contrastBoost * vPulse * uLitLevel;
          float alpha = vertFade * edgeSoft * mix(0.96, 0.54, uOuter) * uLitLevel;
          vec3 col = (blueBase * 0.92 + (hotCore + orangeTip) * darkVaporCore) * edgeSoft * layerWeight * (0.94 + 0.12 * vTurb);

          gl_FragColor = vec4(col, alpha);
        }
      `
    });
  }

  _buildCandle(altarGroup, brassMat, sharedStickGeo, sharedCandleGeo, sharedWickGeo, innerFlameGeo, outerFlameGeo, smokeTex, trayWaxMat, xPos, phase) {
    const root = new THREE.Group();
    root.position.set(xPos, CHAPEL_DIMS.ALTAR_TOP_Y, 0.22);
    altarGroup.add(root);

    // Ornate turned antique brass candlestick (castShadow=false avoids dark circular shadow dots on floor in front of altar columns)
    const candlestick = new THREE.Mesh(sharedStickGeo, brassMat);
    candlestick.castShadow = false;
    candlestick.receiveShadow = true;
    root.add(candlestick);

    const trayWax = new THREE.Mesh(new THREE.CylinderGeometry(0.050, 0.055, 0.004, 28), trayWaxMat);
    trayWax.position.y = TRAY_TOP + 0.001;
    trayWax.scale.set(0.58, 0.4, 0.58);
    root.add(trayWax);

    const waxMat = this._createBeeswaxMaterial();
    const body = new THREE.Mesh(sharedCandleGeo, waxMat);
    body.castShadow = false;
    body.receiveShadow = true;
    root.add(body);

    const poolMat = this._createMeltPoolMaterial(phase);
    const pool = new THREE.Mesh(new THREE.CircleGeometry(0.0168, 32), poolMat);
    pool.rotation.x = -Math.PI / 2;
    root.add(pool);

    const wickGroup = new THREE.Group();
    wickGroup.rotation.y = phase * 2.1;
    root.add(wickGroup);

    const wickMat = new THREE.MeshStandardMaterial({
      color: '#191310',
      emissive: '#942405',
      emissiveIntensity: 0.14,
      roughness: 0.94
    });
    const wick = new THREE.Mesh(sharedWickGeo, wickMat);
    wickGroup.add(wick);

    const emberMat = new THREE.MeshStandardMaterial({
      color: '#22120a',
      emissive: '#ff5210',
      emissiveIntensity: 2.2,
      roughness: 0.85
    });
    const emberTip = new THREE.Mesh(new THREE.SphereGeometry(0.0021, 10, 8), emberMat);
    emberTip.scale.set(1.0, 1.35, 1.0);
    emberTip.position.set(0.0036, 0.0089, 0.0014);
    wickGroup.add(emberTip);

    const innerFlameMat = this._createFlameLayerMaterial(phase, false);
    const innerFlame = new THREE.Mesh(innerFlameGeo, innerFlameMat);
    root.add(innerFlame);

    const outerFlameMat = this._createFlameLayerMaterial(phase, true);
    const outerFlame = new THREE.Mesh(outerFlameGeo, outerFlameMat);
    root.add(outerFlame);

    // Calibrated creamy warm beeswax gold (~2150K, avoids reddish-orange cast on pale limestone & Madonna)
    const light = new THREE.PointLight('#ffbd69', 1.65, 7.8, 1.95);
    light.castShadow = true;
    light.shadow.mapSize.set(1024, 1024);
    light.shadow.radius = 5.0;
    light.shadow.bias = -0.0007;
    light.shadow.normalBias = 0.018;
    root.add(light);

    const smokeSprites = [];
    for (let i = 0; i < 48; i++) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({
        map: smokeTex,
        color: '#cfdbe8',
        transparent: true,
        opacity: 0,
        depthWrite: false
      }));
      sp.scale.set(0.008, 0.008, 1);
      root.add(sp);
      smokeSprites.push({ sprite: sp, life: 0, maxLife: 3.2, vx: 0, vz: 0, curlPhase: i * 0.42, baseX: 0, baseZ: 0 });
    }

    return {
      root, trayWax, body, waxMat, pool, poolMat, wickGroup, wickMat, emberMat,
      innerFlame, innerFlameMat, outerFlame, outerFlameMat,
      light, trayTop: TRAY_TOP, phase,
      height: INITIAL_CANDLE_H,
      lit: true,
      burning: true,
      litLevel: 1.0,
      poolHeat: 1.0,
      emberLevel: 0.0,
      emberTimer: 0.0,
      smokeTimer: 0.0,
      smokeSpawnAccum: 0.0,
      smokeSprites
    };
  }

  setQuality(mode) {
    this.qualityMode = mode;
    this.candles.forEach((c, idx) => {
      if (mode === 'high') {
        c.light.castShadow = true;
        c.light.shadow.mapSize.set(1024, 1024);
      } else if (mode === 'medium') {
        c.light.castShadow = idx === 0;
        c.light.shadow.mapSize.set(512, 512);
      } else {
        c.light.castShadow = false;
      }
      if (c.light.shadow.map) {
        c.light.shadow.map.dispose();
        c.light.shadow.map = null;
      }
    });
  }

  syncSingle(c) {
    c.height = THREE.MathUtils.clamp(c.height, MIN_CANDLE_H, MAX_CANDLE_H);
    const bp = THREE.MathUtils.clamp((INITIAL_CANDLE_H - c.height) / (INITIAL_CANDLE_H - MIN_CANDLE_H), 0, 1);
    const topY = c.trayTop + c.height;

    c.waxMat.uniforms.uCandleHeight.value = c.height;
    c.waxMat.uniforms.uBurnProgress.value = bp;
    c.body.position.y = topY;
    c.pool.position.y = topY - 0.0115;
    c.wickGroup.position.y = topY - 0.001;
    c.innerFlame.position.set(0, topY + 0.006, 0);
    c.outerFlame.position.set(0, topY + 0.006, 0);
    c.light.position.set(0, topY + 0.045, 0.068);

    const spread = 0.58 + bp * 0.72;
    const thick = 0.4 + bp * 1.45;
    c.trayWax.scale.set(spread, thick, spread);

    const worldFlame = new THREE.Vector3();
    c.innerFlame.getWorldPosition(worldFlame);
    worldFlame.y += 0.024;
    c.waxMat.uniforms.uFlamePos.value.copy(worldFlame);
    c.poolMat.uniforms.uFlamePos.value.copy(worldFlame);
  }

  setCandleHeight(idx, h) {
    const c = this.candles[idx];
    if (!c) return;
    this.scene.updateMatrixWorld(true);
    c.height = h;
    this.syncSingle(c);
  }

  setAllHeight(h) {
    this.scene.updateMatrixWorld(true);
    for (const c of this.candles) {
      c.height = h;
      this.syncSingle(c);
    }
  }

  setCandleBurning(idx, state) {
    const c = this.candles[idx];
    if (c) c.burning = Boolean(state);
    this.isBurning = this.candles.some(item => item.burning);
  }

  setAllBurning(state) {
    this.isBurning = Boolean(state);
    for (const c of this.candles) c.burning = this.isBurning;
  }

  setLit(idx, state, onSnuff = null) {
    const c = this.candles[idx];
    if (!c || c.lit === state) return;
    c.lit = state;
    if (!state) {
      c.emberLevel = 1.0;
      c.emberTimer = 4.2;
      c.smokeTimer = 6.5;
      c.smokeSpawnAccum = 1.0;
      if (typeof onSnuff === 'function') onSnuff();
    } else {
      c.emberTimer = 0.0;
      c.smokeTimer = 0.0;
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
      // Authentic extinguish physics: flame snaps out crisply (~0.08s), melt pool cools slowly (~18s)
      const targetLit = c.lit ? 1.0 : 0.0;
      c.litLevel = THREE.MathUtils.lerp(c.litLevel, targetLit, Math.min(1, dt * (c.lit ? 5.2 : 28.0)));
      if (!c.lit && c.litLevel < 0.015) c.litLevel = 0.0;

      if (c.lit) {
        c.poolHeat = Math.min(1.0, c.poolHeat + dt * 0.45);
      } else {
        c.poolHeat = Math.max(0.0, c.poolHeat - dt * 0.055);
      }

      if (c.emberTimer > 0) {
        c.emberTimer = Math.max(0, c.emberTimer - dt);
        // Bright orange-red flare for first ~1.0s, then slow ash decay over ~3.2s
        const eFrac = c.emberTimer / 4.2;
        c.emberLevel = eFrac > 0.76 ? 1.0 : Math.pow(eFrac / 0.76, 1.55);
      } else {
        c.emberLevel = 0.0;
      }

      if (c.burning && c.lit && this.burnRateMultiplier > 0 && c.height > MIN_CANDLE_H) {
        c.height = Math.max(MIN_CANDLE_H, c.height - 0.000008 * this.burnRateMultiplier * dt);
        this.syncSingle(c);
        heightChanged = true;
      }

      c.waxMat.uniforms.uLitLevel.value = c.litLevel;
      c.poolMat.uniforms.uLitLevel.value = c.litLevel;
      c.poolMat.uniforms.uPoolHeat.value = c.poolHeat;
      c.innerFlameMat.uniforms.uLitLevel.value = c.litLevel;
      c.outerFlameMat.uniforms.uLitLevel.value = c.litLevel;

      const t = elapsed + c.phase;
      const swayX = Math.sin(t * 2.4) * 0.008 * (0.35 + w);
      const swayZ = Math.cos(t * 2.0) * 0.007 * (0.35 + w);
      c.light.position.set(swayX, c.trayTop + c.height + 0.045, 0.068 + swayZ);

      const flicker = 1.0 + Math.sin(t * 5.2) * 0.065 + Math.cos(t * 12.1) * 0.028 + Math.sin(t * 19.3) * 0.012;
      const burnScale = 0.88 + 0.12 * (c.height / INITIAL_CANDLE_H);
      const dayInteraction = THREE.MathUtils.lerp(0.85, 1.80, candleDominance);
      // Tiny lingering red-coal micro-glow on wick right after snuff
      const emberLight = c.emberLevel * 0.045;
      c.light.intensity = dayInteraction * flicker * burnScale * c.litLevel + emberLight;
      c.light.distance = THREE.MathUtils.lerp(4.8, 7.8, candleDominance);

      const emberPulse = 0.88 + 0.20 * Math.sin(t * 7.2);
      c.wickMat.emissiveIntensity = (0.12 + 0.08 * Math.sin(t * 6.4)) * c.litLevel + c.emberLevel * 0.55;
      c.emberMat.emissiveIntensity = (2.2 * emberPulse) * c.litLevel + (3.6 * c.emberLevel);

      // Silky laminar-to-curling bluish-white beeswax smoke ribbon
      if (c.smokeTimer > 0) {
        c.smokeTimer = Math.max(0, c.smokeTimer - dt);
        const density = THREE.MathUtils.smoothstep(c.smokeTimer, 0.0, 2.5);
        c.smokeSpawnAccum += dt * (24.0 * density + 4.0);
      }
      for (let i = 0; i < c.smokeSprites.length; i++) {
        const item = c.smokeSprites[i];
        if (item.life > 0) {
          item.life -= dt;
          const prog = 1 - Math.max(0, item.life / item.maxLife);
          // Laminar straight rise for first 28% (~10 cm), then break into graceful swirling curls
          const turbMask = THREE.MathUtils.smoothstep(prog, 0.22, 0.58);
          const curlX = Math.sin(elapsed * 2.2 - prog * 9.0 + item.curlPhase) * 0.032 * turbMask * (0.45 + w);
          const curlZ = Math.cos(elapsed * 1.9 - prog * 7.8 + item.curlPhase * 1.3) * 0.026 * turbMask * (0.45 + w);
          item.sprite.position.y += dt * (0.095 - 0.025 * prog);
          item.sprite.position.x += dt * (item.vx * turbMask + curlX);
          item.sprite.position.z += dt * (item.vz * turbMask + curlZ);
          const sc = THREE.MathUtils.lerp(0.0055, 0.013, Math.min(1, prog / 0.28)) + turbMask * prog * 0.062;
          item.sprite.scale.set(sc, sc * (1.55 - 0.35 * turbMask), 1);
          const fadeIn = THREE.MathUtils.smoothstep(prog, 0.0, 0.06);
          const fadeOut = 1.0 - THREE.MathUtils.smoothstep(prog, 0.38, 1.0);
          item.sprite.material.opacity = fadeIn * fadeOut * (0.42 - 0.16 * turbMask);
        } else if (c.smokeTimer > 0 && c.smokeSpawnAccum >= 1.0) {
          c.smokeSpawnAccum -= 1.0;
          item.maxLife = 2.6 + Math.random() * 1.1;
          item.life = item.maxLife;
          item.vx = (Math.random() - 0.5) * 0.014;
          item.vz = (Math.random() - 0.5) * 0.014;
          item.sprite.position.set(0.0036, c.trayTop + c.height + 0.010, 0.0014);
          item.sprite.material.opacity = 0;
        } else {
          item.sprite.material.opacity = 0;
        }
      }
    }

    return heightChanged;
  }
}
