import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as THREE from 'three';
import {
  loadPBRMaterialSet,
  createStoneWallPBR,
  createFlagstoneFloorPBR,
  createCarvedLimestonePBR,
  createAgedOakPBR,
  createAntiqueBrassPBR,
  createGoldLeafMaskFromImage,
  createHammeredGoldMaps,
  createPanelTexture
} from './textures.js';

export const CHAPEL_DIMS = {
  ROOM_HALF_W: 4.00,
  ROOM_BACK_Z: -10.00,
  ROOM_ENTRY_Z: 10.00,
  SPRING_Y: 3.10,
  APEX_Y: 5.40,
  ALTAR_Z: -8.35,
  ALTAR_TOP_Y: 0.97,
  CANDLE_X: 0.72
};

// Bake subtle architectural ambient occlusion into vertex colors (zero runtime GPU cost)
function applyVertexAO(geo, aoFn) {
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const ao = THREE.MathUtils.clamp(aoFn(pos.getX(i), pos.getY(i), pos.getZ(i)), 0.32, 1.0);
    colors[i * 3] = ao;
    colors[i * 3 + 1] = ao;
    colors[i * 3 + 2] = ao;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geo;
}

// Compute planar world-scale UVs for ExtrudeGeometry so stone/wood never stretches
function applyPlanarUVs(geo, scaleU = 0.35, scaleV = 0.35) {
  const pos = geo.attributes.position;
  const norm = geo.attributes.normal;
  const uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const nx = Math.abs(norm.getX(i));
    const ny = Math.abs(norm.getY(i));
    const nz = Math.abs(norm.getZ(i));
    if (nz >= nx && nz >= ny) {
      uv.setXY(i, x * scaleU, y * scaleV);
    } else if (nx >= ny) {
      uv.setXY(i, z * scaleU, y * scaleV);
    } else {
      uv.setXY(i, x * scaleU, z * scaleV);
    }
  }
  uv.needsUpdate = true;
  return geo;
}

// Helper: pointed Gothic arch Path / Shape points
function makePointedArchPoints(halfW, rectH, apexY, segs = 14) {
  const pts = [];
  pts.push(new THREE.Vector2(-halfW, 0));
  pts.push(new THREE.Vector2(-halfW, rectH));
  for (let i = 1; i <= segs; i++) {
    const t = i / segs;
    const x = THREE.MathUtils.lerp(-halfW, 0, Math.pow(t, 0.88));
    const y = THREE.MathUtils.lerp(rectH, apexY, Math.sin(t * Math.PI * 0.5));
    pts.push(new THREE.Vector2(x, y));
  }
  for (let i = 1; i <= segs; i++) {
    const t = i / segs;
    const x = THREE.MathUtils.lerp(0, halfW, Math.pow(t, 1.12));
    const y = THREE.MathUtils.lerp(apexY, rectH, 1.0 - Math.cos(t * Math.PI * 0.5));
    pts.push(new THREE.Vector2(x, y));
  }
  pts.push(new THREE.Vector2(halfW, 0));
  return pts;
}

export function buildChapel(scene) {
  const { ROOM_HALF_W, ROOM_BACK_Z, ROOM_ENTRY_Z, SPRING_Y, APEX_Y, ALTAR_Z, ALTAR_TOP_Y } = CHAPEL_DIMS;

  // --- Materials (Hybrid PBR with Stage 1 Procedural Fallbacks + Vertex AO) ---
  const wallMat = new THREE.MeshStandardMaterial({
    roughness: 1.0,
    metalness: 0.02,
    normalScale: new THREE.Vector2(1.05, 1.05),
    aoMapIntensity: 0.78,
    vertexColors: true
  });
  loadPBRMaterialSet('stone_wall', wallMat, (rep) => createStoneWallPBR(rep), [1.0, 1.0]);

  const vaultMat = new THREE.MeshStandardMaterial({
    roughness: 1.0,
    metalness: 0.02,
    normalScale: new THREE.Vector2(0.88, 0.88),
    aoMapIntensity: 0.72,
    side: THREE.DoubleSide,
    vertexColors: true
  });
  loadPBRMaterialSet('stone_wall', vaultMat, (rep) => createStoneWallPBR(rep), [4.0, 6.5]);

  const trimStoneMat = new THREE.MeshStandardMaterial({
    color: '#ded3bf',
    roughness: 1.0,
    metalness: 0.02,
    normalScale: new THREE.Vector2(0.68, 0.68)
  });
  loadPBRMaterialSet('carved_limestone', trimStoneMat, (rep) => createCarvedLimestonePBR(rep), [1.6, 1.6]);

  const carvedDarkStoneMat = new THREE.MeshStandardMaterial({
    color: '#bfb39c',
    roughness: 1.0,
    metalness: 0.02,
    normalScale: new THREE.Vector2(0.78, 0.78)
  });
  loadPBRMaterialSet('carved_limestone', carvedDarkStoneMat, (rep) => createCarvedLimestonePBR(rep), [1.8, 1.8]);

  const floorMat = new THREE.MeshStandardMaterial({
    roughness: 1.0,
    metalness: 0.04,
    normalScale: new THREE.Vector2(0.95, 0.95),
    aoMapIntensity: 0.80,
    vertexColors: true
  });
  loadPBRMaterialSet('flagstone_floor', floorMat, (rep) => createFlagstoneFloorPBR(rep), [3.2, 7.6]);

  const darkWoodMat = new THREE.MeshStandardMaterial({
    roughness: 1.0,
    metalness: 0.04,
    normalScale: new THREE.Vector2(0.75, 0.75),
    aoMapIntensity: 0.68
  });
  loadPBRMaterialSet('aged_oak', darkWoodMat, (rep) => createAgedOakPBR(rep), [1.4, 1.4]);

  const oakDoorMat = new THREE.MeshStandardMaterial({
    roughness: 1.0,
    metalness: 0.06,
    normalScale: new THREE.Vector2(0.95, 0.95),
    aoMapIntensity: 0.75
  });
  loadPBRMaterialSet('aged_oak', oakDoorMat, (rep) => createAgedOakPBR(rep), [1.0, 1.4]);

  const wroughtIronMat = new THREE.MeshStandardMaterial({
    color: '#1b1a18',
    roughness: 0.56,
    metalness: 0.86
  });

  const brassMat = new THREE.MeshStandardMaterial({
    roughness: 1.0,
    metalness: 0.92,
    normalScale: new THREE.Vector2(0.55, 0.55)
  });
  loadPBRMaterialSet('antique_brass', brassMat, (rep) => createAntiqueBrassPBR(rep), [1.0, 1.0]);

  const statueMat = new THREE.MeshStandardMaterial({
    color: '#dfd5c0',
    roughness: 1.0,
    metalness: 0.02,
    normalScale: new THREE.Vector2(0.45, 0.45)
  });
  loadPBRMaterialSet('carved_limestone', statueMat, (rep) => createCarvedLimestonePBR(rep), [1.5, 1.5], { useAlbedo: false });

  const cushionMat = new THREE.MeshStandardMaterial({
    color: '#5a3d28',
    roughness: 0.88,
    metalness: 0.02
  });

  const chapelGroup = new THREE.Group();
  scene.add(chapelGroup);

  // --- 1. Flagstone Floor with Corner & Wall-Base Architectural AO ---
  const floorGeo = new THREE.PlaneGeometry(8.4, 20.4, 24, 48);
  floorGeo.rotateX(-Math.PI / 2);
  applyVertexAO(floorGeo, (x, _y, z) => {
    const distWallX = Math.max(0, ROOM_HALF_W - Math.abs(x));
    const distWallZ = Math.max(0, 10.0 - Math.abs(z));
    const wallAO = THREE.MathUtils.smoothstep(distWallX, 0.0, 1.05) * 0.28 + 0.72;
    const endAO = THREE.MathUtils.smoothstep(distWallZ, 0.0, 1.15) * 0.24 + 0.76;
    return wallAO * endAO;
  });
  const floor = new THREE.Mesh(floorGeo, floorMat);
  floor.receiveShadow = true;
  chapelGroup.add(floor);

  // --- 2. End Walls (Altar & Entry) with Vertex Baseboard/Vault AO ---
  function createEndWallMesh(zPos) {
    const wGeo = new THREE.BoxGeometry(8.6, APEX_Y + 0.45, 0.34, 18, 14, 1);
    applyPlanarUVs(wGeo, 0.34, 0.34);
    applyVertexAO(wGeo, (x, y, _z) => {
      const worldY = y + (APEX_Y + 0.45) * 0.5;
      const floorAO = THREE.MathUtils.smoothstep(worldY, 0.0, 0.75) * 0.24 + 0.76;
      const sideAO = THREE.MathUtils.smoothstep(ROOM_HALF_W - Math.abs(x), 0.0, 0.85) * 0.22 + 0.78;
      const topAO = THREE.MathUtils.smoothstep(APEX_Y - worldY, 0.0, 0.9) * 0.16 + 0.84;
      return floorAO * sideAO * topAO;
    });
    const m = new THREE.Mesh(wGeo, wallMat);
    m.position.set(0, (APEX_Y + 0.45) * 0.5, zPos);
    m.receiveShadow = true;
    return m;
  }

  chapelGroup.add(createEndWallMesh(ROOM_BACK_Z - 0.17));
  chapelGroup.add(createEndWallMesh(ROOM_ENTRY_Z + 0.17));

  // Stone baseboard plinth along end walls
  for (const zPlinth of [ROOM_BACK_Z + 0.04, ROOM_ENTRY_Z - 0.04]) {
    const basePlinth = new THREE.Mesh(new THREE.BoxGeometry(8.1, 0.16, 0.08), trimStoneMat);
    basePlinth.position.set(0, 0.08, zPlinth);
    basePlinth.receiveShadow = true;
    chapelGroup.add(basePlinth);
  }

  // --- 3. Deeply Recessed Side Walls with True Pointed-Arch Lancet Cutouts ---
  const WINDOW_ZS = [-7.2, -2.4, 2.4, 7.2];
  const WALL_THICK = 0.56;
  const WALL_H = SPRING_Y + 0.35;
  const WIN_OUTER_HALF_W = 0.54;
  const WIN_SILL_Y = 1.24;
  const WIN_RECT_H = 1.18; // arch spring relative to sill -> 2.42m
  const WIN_ARCH_H = 1.88; // arch apex relative to sill -> 3.12m

  function buildSideWallWithWindows(sideSign) {
    // Shape in 2D: X = world Z (-10.3 to +10.3), Y = world Y (0 to WALL_H)
    const wallShape = new THREE.Shape();
    wallShape.moveTo(-10.3, 0);
    wallShape.lineTo(10.3, 0);
    wallShape.lineTo(10.3, WALL_H);
    wallShape.lineTo(-10.3, WALL_H);
    wallShape.closePath();

    for (const zWin of WINDOW_ZS) {
      const hole = new THREE.Path();
      const pts = makePointedArchPoints(WIN_OUTER_HALF_W, WIN_RECT_H, WIN_ARCH_H, 12);
      hole.moveTo(zWin + pts[0].x, WIN_SILL_Y + pts[0].y);
      for (let i = 1; i < pts.length; i++) {
        hole.lineTo(zWin + pts[i].x, WIN_SILL_Y + pts[i].y);
      }
      hole.closePath();
      wallShape.holes.push(hole);
    }

    const wallGeo = new THREE.ExtrudeGeometry(wallShape, {
      depth: WALL_THICK,
      bevelEnabled: false,
      curveSegments: 12
    });
    // Map shape X->Z, Y->Y, extrude Z->outward X
    if (sideSign < 0) {
      // Left wall: inner face at x = -ROOM_HALF_W, extends to -ROOM_HALF_W - WALL_THICK
      wallGeo.rotateY(-Math.PI / 2);
      wallGeo.translate(-ROOM_HALF_W, 0, 0);
    } else {
      // Right wall: inner face at x = +ROOM_HALF_W, extends to +ROOM_HALF_W + WALL_THICK
      wallGeo.rotateY(Math.PI / 2);
      wallGeo.translate(ROOM_HALF_W, 0, 0);
    }
    wallGeo.computeVertexNormals();
    applyPlanarUVs(wallGeo, 0.34, 0.34);
    applyVertexAO(wallGeo, (x, y, z) => {
      const floorAO = THREE.MathUtils.smoothstep(y, 0.0, 0.65) * 0.24 + 0.76;
      const topAO = THREE.MathUtils.smoothstep(WALL_H - y, 0.0, 0.65) * 0.18 + 0.82;
      const endAO = THREE.MathUtils.smoothstep(10.0 - Math.abs(z), 0.0, 0.9) * 0.20 + 0.80;
      const depthIntoWall = Math.max(0, Math.abs(x) - ROOM_HALF_W);
      const revealAO = 1.0 - THREE.MathUtils.smoothstep(depthIntoWall, 0.0, WALL_THICK) * 0.14;
      return floorAO * topAO * endAO * revealAO;
    });

    const wallMesh = new THREE.Mesh(wallGeo, wallMat);
    wallMesh.castShadow = true;
    wallMesh.receiveShadow = true;
    chapelGroup.add(wallMesh);

    // Molded stone baseboard along side wall
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.16, 20.1), trimStoneMat);
    plinth.position.set(sideSign * (ROOM_HALF_W - 0.04), 0.08, 0);
    plinth.receiveShadow = true;
    chapelGroup.add(plinth);
  }

  buildSideWallWithWindows(-1);
  buildSideWallWithWindows(1);

  // --- 4. Quadripartite Gothic Ribbed Vault with Compound Molded Ribs & Shafts ---
  const segU = 40;
  const segV = 56;
  const vGeo = new THREE.BufferGeometry();
  const positions = [];
  const uvs = [];
  const indices = [];

  for (let iv = 0; iv <= segV; iv++) {
    const v = iv / segV;
    const z = THREE.MathUtils.lerp(ROOM_BACK_Z, ROOM_ENTRY_Z, v);
    for (let iu = 0; iu <= segU; iu++) {
      const u = iu / segU;
      const s = u * 2 - 1;
      const x = s * ROOM_HALF_W;
      const y = SPRING_Y + (APEX_Y - SPRING_Y) * Math.pow(1 - Math.pow(Math.abs(s), 1.45), 0.72);
      positions.push(x, y, z);
      uvs.push(u * 3.0, v * 6.0);
    }
  }
  for (let iv = 0; iv < segV; iv++) {
    for (let iu = 0; iu < segU; iu++) {
      const a = iv * (segU + 1) + iu;
      const b = a + 1;
      const c = a + (segU + 1);
      const d = c + 1;
      indices.push(a, b, d, a, d, c);
    }
  }
  vGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  vGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  vGeo.setIndex(indices);
  vGeo.computeVertexNormals();
  applyVertexAO(vGeo, (x, _y, z) => {
    const springAO = THREE.MathUtils.smoothstep(ROOM_HALF_W - Math.abs(x), 0.0, 1.1) * 0.30 + 0.70;
    const endAO = THREE.MathUtils.smoothstep(10.0 - Math.abs(z), 0.0, 1.0) * 0.20 + 0.80;
    return springAO * endAO;
  });
  const vaultMesh = new THREE.Mesh(vGeo, vaultMat);
  vaultMesh.receiveShadow = true;
  chapelGroup.add(vaultMesh);

  // Helper: compound 3-roll Gothic stone rib along a curve
  function addCompoundRib(curve, radius = 0.075, segs = 32) {
    const mainRib = new THREE.Mesh(new THREE.TubeGeometry(curve, segs, radius, 10, false), trimStoneMat);
    mainRib.castShadow = true;
    mainRib.receiveShadow = true;
    chapelGroup.add(mainRib);

    // Subtle flanking chamfer/roll moldings
    for (const offsetZ of [-radius * 0.72, radius * 0.72]) {
      const pts = curve.getPoints(segs).map((pt) => new THREE.Vector3(pt.x, pt.y + radius * 0.32, pt.z + offsetZ));
      const subCurve = new THREE.CatmullRomCurve3(pts);
      const roll = new THREE.Mesh(new THREE.TubeGeometry(subCurve, Math.floor(segs * 0.75), radius * 0.48, 7, false), carvedDarkStoneMat);
      chapelGroup.add(roll);
    }
  }

  // Longitudinal ridge rib along the vault apex
  const ridgeCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, APEX_Y - 0.04, ROOM_BACK_Z + 0.2),
    new THREE.Vector3(0, APEX_Y - 0.04, 0),
    new THREE.Vector3(0, APEX_Y - 0.04, ROOM_ENTRY_Z - 0.2)
  ]);
  chapelGroup.add(new THREE.Mesh(new THREE.TubeGeometry(ridgeCurve, 28, 0.055, 8, false), trimStoneMat));

  const bayZs = [-9.6, -4.8, 0.0, 4.8, 9.6];
  for (const zb of bayZs) {
    for (const sx of [-ROOM_HALF_W + 0.14, ROOM_HALF_W - 0.14]) {
      const colGroup = new THREE.Group();
      colGroup.position.set(sx, 0, zb);

      // Stepped octagonal stone plinth base
      const base1 = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.22, 0.14, 8), trimStoneMat);
      base1.position.y = 0.07;
      base1.receiveShadow = true;
      colGroup.add(base1);

      const base2 = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.19, 0.12, 8), carvedDarkStoneMat);
      base2.position.y = 0.20;
      colGroup.add(base2);

      // Main engaged column shaft + 2 flanking colonnette shafts
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.118, SPRING_Y - 0.36, 16), trimStoneMat);
      shaft.position.y = 0.26 + (SPRING_Y - 0.36) * 0.5;
      shaft.castShadow = true;
      shaft.receiveShadow = true;
      colGroup.add(shaft);

      const inwardSign = sx < 0 ? 1 : -1;
      for (const dz of [-0.085, 0.085]) {
        const subShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.048, SPRING_Y - 0.36, 10), carvedDarkStoneMat);
        subShaft.position.set(-inwardSign * 0.02, 0.26 + (SPRING_Y - 0.36) * 0.5, dz);
        colGroup.add(subShaft);
      }

      // Molded Gothic capital: necking ring, bell, and overhanging octagonal abacus
      const neck = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.022, 8, 16), carvedDarkStoneMat);
      neck.rotation.x = Math.PI / 2;
      neck.position.y = SPRING_Y - 0.22;
      colGroup.add(neck);

      const bell = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.115, 0.18, 12), trimStoneMat);
      bell.position.y = SPRING_Y - 0.12;
      colGroup.add(bell);

      const abacus = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.21, 0.07, 8), trimStoneMat);
      abacus.position.y = SPRING_Y - 0.01;
      colGroup.add(abacus);

      chapelGroup.add(colGroup);
    }

    // Transverse compound pointed rib
    const ribPts = [];
    for (let i = 0; i <= 28; i++) {
      const s = (i / 28) * 2 - 1;
      const x = s * (ROOM_HALF_W - 0.05);
      const y = SPRING_Y + (APEX_Y - SPRING_Y - 0.05) * Math.pow(1 - Math.pow(Math.abs(s), 1.45), 0.72);
      ribPts.push(new THREE.Vector3(x, y, zb));
    }
    addCompoundRib(new THREE.CatmullRomCurve3(ribPts), 0.078, 32);
  }

  for (let i = 0; i < bayZs.length - 1; i++) {
    const z0 = bayZs[i];
    const z1 = bayZs[i + 1];
    const zMid = (z0 + z1) * 0.5;
    const diagA = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-ROOM_HALF_W + 0.12, SPRING_Y, z0),
      new THREE.Vector3(0, APEX_Y - 0.05, zMid),
      new THREE.Vector3(ROOM_HALF_W - 0.12, SPRING_Y, z1)
    ]);
    const diagB = new THREE.CatmullRomCurve3([
      new THREE.Vector3(ROOM_HALF_W - 0.12, SPRING_Y, z0),
      new THREE.Vector3(0, APEX_Y - 0.05, zMid),
      new THREE.Vector3(-ROOM_HALF_W + 0.12, SPRING_Y, z1)
    ]);
    chapelGroup.add(new THREE.Mesh(new THREE.TubeGeometry(diagA, 28, 0.058, 9, false), trimStoneMat));
    chapelGroup.add(new THREE.Mesh(new THREE.TubeGeometry(diagB, 28, 0.058, 9, false), trimStoneMat));

    // Carved foliate vault boss at apex
    const bossGroup = new THREE.Group();
    bossGroup.position.set(0, APEX_Y - 0.06, zMid);
    const bossCore = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.12, 0.10, 12), trimStoneMat);
    bossGroup.add(bossCore);
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2;
      const lobe = new THREE.Mesh(new THREE.SphereGeometry(0.052, 8, 8), carvedDarkStoneMat);
      lobe.scale.set(1.1, 0.55, 1.1);
      lobe.position.set(Math.cos(a) * 0.11, -0.04, Math.sin(a) * 0.11);
      bossGroup.add(lobe);
    }
    chapelGroup.add(bossGroup);
  }

  // --- 5. Splayed Lancet Window Embrasures, Sloped Sills, Gothic Tracery & Glass ---
  const windowUniforms = {
    uTime: { value: 0 },
    uSkyColor: { value: new THREE.Color('#0c1524') },
    uBrightness: { value: 0.25 },
    uRain: { value: 0.0 }
  };

  const windowGlassMat = new THREE.ShaderMaterial({
    uniforms: windowUniforms,
    vertexShader: /* glsl */`
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */`
      uniform float uTime;
      uniform vec3 uSkyColor;
      uniform float uBrightness;
      uniform float uRain;
      varying vec2 vUv;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      }

      void main() {
        // Diamond-leaded quarries
        vec2 p = vec2(vUv.x * 6.5, vUv.y * 15.0);
        float d1 = abs(fract(p.x + p.y) - 0.5);
        float d2 = abs(fract(p.x - p.y) - 0.5);
        float lead = 1.0 - smoothstep(0.425, 0.468, max(d1, d2));

        // Subtle stained-glass amber/blue accent in upper trefoil tracery zone
        float topRose = smoothstep(0.74, 0.86, vUv.y);
        float centerDist = length(vec2((vUv.x - 0.5) * 1.4, (vUv.y - 0.86) * 2.2));
        vec3 stainedTint = mix(vec3(1.18, 0.88, 0.52), vec3(0.68, 0.82, 1.08), smoothstep(0.14, 0.34, centerDist));
        vec3 glassTint = mix(vec3(0.95, 0.97, 1.0), stainedTint, topRose * 0.72);

        // Subtle per-quarry glass irregularity
        vec2 qCell = floor(vec2(p.x + p.y, p.x - p.y));
        float qVar = 0.90 + 0.20 * hash(qCell);

        float streak = 0.0;
        if (uRain > 0.01) {
          float colId = floor(vUv.x * 26.0);
          float colX = fract(vUv.x * 26.0) - 0.5;
          float speed = 0.75 + hash(vec2(colId, 1.3)) * 0.85;
          float phase = hash(vec2(colId, 7.1)) * 10.0;
          float yFlow = fract(vUv.y * 3.5 + uTime * speed + phase);
          float drop = smoothstep(0.18, 0.0, abs(colX)) * smoothstep(0.0, 0.22, yFlow) * smoothstep(0.55, 0.20, yFlow);
          streak = drop * uRain * 0.45;
        }

        float grad = 0.72 + 0.28 * vUv.y;
        vec3 glassCol = uSkyColor * glassTint * qVar * uBrightness * grad
                      + vec3(0.48, 0.58, 0.72) * streak * (0.18 + uBrightness * 0.8);
        vec3 finalCol = mix(vec3(0.03, 0.03, 0.035), glassCol, lead);
        gl_FragColor = vec4(finalCol, 1.0);
      }
    `
  });

  // Pre-build pointed arch glass shape
  const glassShape = new THREE.Shape();
  const gPts = makePointedArchPoints(0.48, 1.10, 1.78, 12);
  glassShape.moveTo(gPts[0].x, gPts[0].y);
  for (let i = 1; i < gPts.length; i++) glassShape.lineTo(gPts[i].x, gPts[i].y);
  glassShape.closePath();
  const glassGeo = new THREE.ShapeGeometry(glassShape);
  glassGeo.computeBoundingBox();
  const gBB = glassGeo.boundingBox;
  const gUv = glassGeo.attributes.uv;
  for (let i = 0; i < gUv.count; i++) {
    const px = glassGeo.attributes.position.getX(i);
    const py = glassGeo.attributes.position.getY(i);
    gUv.setXY(i, (px - gBB.min.x) / (gBB.max.x - gBB.min.x), (py - gBB.min.y) / (gBB.max.y - gBB.min.y));
  }

  for (const sideSign of [-1, 1]) {
    const innerX = sideSign * ROOM_HALF_W;
    const glassX = sideSign * (ROOM_HALF_W + WALL_THICK - 0.08);

    for (const zWin of WINDOW_ZS) {
      const winGroup = new THREE.Group();
      winGroup.position.set(innerX, WIN_SILL_Y, zWin);
      if (sideSign > 0) winGroup.rotation.y = Math.PI;
      // Local space of winGroup: +X points INTO the room (toward center), -X points OUT into wall recess, Z is along wall
      // Wait: for sideSign = -1, innerX = -4.0, +X is into room, -X is into wall.
      // For sideSign = +1, rotated PI around Y: +X points into room (-world X), -X points into wall (+world X). Perfect!

      // Sloped splayed stone sill catching sky light
      const sillGeo = new THREE.BoxGeometry(WALL_THICK + 0.08, 0.10, WIN_OUTER_HALF_W * 2.08);
      const sill = new THREE.Mesh(sillGeo, trimStoneMat);
      sill.position.set(-WALL_THICK * 0.46, 0.04, 0);
      sill.rotation.z = -0.26; // slopes downward into the chapel
      sill.receiveShadow = true;
      sill.castShadow = true;
      winGroup.add(sill);

      // Splayed inner stone jambs (angled inward toward glass)
      for (const sSide of [-1, 1]) {
        const jamb = new THREE.Mesh(new THREE.BoxGeometry(WALL_THICK, WIN_RECT_H + 0.05, 0.12), trimStoneMat);
        jamb.position.set(-WALL_THICK * 0.48, WIN_RECT_H * 0.5 + 0.04, sSide * (WIN_OUTER_HALF_W - 0.04));
        jamb.rotation.y = sSide * 0.18;
        jamb.receiveShadow = true;
        winGroup.add(jamb);
      }

      // Molded pointed-arch hood molding around inner room opening
      const hoodPts = makePointedArchPoints(WIN_OUTER_HALF_W + 0.03, WIN_RECT_H, WIN_ARCH_H + 0.04, 14)
        .map((p) => new THREE.Vector3(0.02, p.y, p.x));
      const hoodCurve = new THREE.CatmullRomCurve3(hoodPts);
      const hoodMesh = new THREE.Mesh(new THREE.TubeGeometry(hoodCurve, 32, 0.048, 8, false), trimStoneMat);
      hoodMesh.castShadow = true;
      winGroup.add(hoodMesh);

      // Recessed twin-light Gothic stone tracery (at x = -WALL_THICK + 0.12)
      const traceryX = -WALL_THICK + 0.14;
      const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.38, 0.055), trimStoneMat);
      mullion.position.set(traceryX, 0.72, 0);
      mullion.castShadow = true;
      winGroup.add(mullion);

      // Two sub-lancet arches + pierced quatrefoil oculus ring at the top
      for (const subZ of [-0.20, 0.20]) {
        const subArchPts = makePointedArchPoints(0.20, 0.0, 0.28, 8)
          .map((p) => new THREE.Vector3(traceryX, 1.18 + p.y, subZ + p.x));
        const subMesh = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(subArchPts), 16, 0.026, 6, false), trimStoneMat);
        winGroup.add(subMesh);
      }

      const oculus = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.025, 8, 18), trimStoneMat);
      oculus.rotation.y = Math.PI / 2;
      oculus.position.set(traceryX, 1.54, 0);
      winGroup.add(oculus);

      // Recessed leaded diamond-lattice glass pane
      const pane = new THREE.Mesh(glassGeo, windowGlassMat);
      pane.position.set(-WALL_THICK + 0.08, 0.04, 0);
      pane.rotation.y = Math.PI / 2;
      winGroup.add(pane);

      // Small recessed stone wall niche (piscina/credence detail below window, matching chapel_env.webp)
      const nicheFrame = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.34, 0.28), carvedDarkStoneMat);
      nicheFrame.position.set(-0.01, -0.58, 0);
      winGroup.add(nicheFrame);
      const nicheDark = new THREE.Mesh(
        new THREE.BoxGeometry(0.07, 0.26, 0.20),
        new THREE.MeshStandardMaterial({ color: '#1b1815', roughness: 0.95 })
      );
      nicheDark.position.set(-0.005, -0.58, 0);
      winGroup.add(nicheDark);

      chapelGroup.add(winGroup);
    }
  }

  // --- 6. Volumetric Sun / Moon Shafts & Floor Patches ---
  const shaftUniforms = {
    uColor: { value: new THREE.Color('#8eb6eb') },
    uOpacity: { value: 0.16 },
    uTime: { value: 0 }
  };

  const shaftMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: shaftUniforms,
    vertexShader: /* glsl */`
      varying vec2 vUv;
      varying vec3 vNormalV;
      varying vec3 vViewPos;
      void main() {
        vUv = uv;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vViewPos = -mv.xyz;
        vNormalV = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */`
      uniform vec3 uColor;
      uniform float uOpacity;
      uniform float uTime;
      varying vec2 vUv;
      varying vec3 vNormalV;
      varying vec3 vViewPos;
      void main() {
        if (uOpacity < 0.002) discard;
        vec3 V = normalize(vViewPos);
        float softEdge = pow(abs(dot(normalize(vNormalV), V)), 1.45);
        float along = smoothstep(0.0, 0.25, vUv.y) * smoothstep(1.0, 0.80, vUv.y);
        float dust = 0.88 + 0.12 * sin(vUv.y * 18.0 - uTime * 0.45 + vUv.x * 9.0);
        float a = softEdge * along * dust * uOpacity;
        gl_FragColor = vec4(uColor * a, a);
      }
    `
  });

  const lightShaftGroup = new THREE.Group();
  chapelGroup.add(lightShaftGroup);

  const floorPatchMat = new THREE.MeshBasicMaterial({
    color: '#9ec0eb',
    transparent: true,
    opacity: 0.12,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });

  const shaftItems = [];
  const shaftGeo = new THREE.CylinderGeometry(0.28, 0.72, 5.2, 16, 1, true);
  const patchGeo = new THREE.PlaneGeometry(1.15, 0.72);

  for (const sideSign of [-1, 1]) {
    for (const zWin of WINDOW_ZS) {
      const beam = new THREE.Mesh(shaftGeo, shaftMat);
      lightShaftGroup.add(beam);

      const patch = new THREE.Mesh(patchGeo, floorPatchMat);
      patch.rotation.x = -Math.PI / 2;
      patch.position.y = 0.012;
      lightShaftGroup.add(patch);

      shaftItems.push({ sideSign, zWin, beam, patch });
    }
  }

  function updateLightShaftsGeometry(slantAngleRad) {
    const winY = 2.08;
    const up = new THREE.Vector3(0, 1, 0);

    for (const item of shaftItems) {
      const sign = item.sideSign;
      const winX = sign * (ROOM_HALF_W - 0.04);
      const dx = -sign * Math.cos(slantAngleRad);
      const dy = -Math.sin(slantAngleRad);
      const dir = new THREE.Vector3(dx, dy, 0.0).normalize();

      const start = new THREE.Vector3(winX, winY, item.zWin);
      const mid = start.clone().addScaledVector(dir, 5.2 * 0.45);
      item.beam.position.copy(mid);
      item.beam.quaternion.setFromUnitVectors(up, dir.clone().negate());

      const tFloor = (0.015 - start.y) / dir.y;
      const hitX = THREE.MathUtils.clamp(start.x + dir.x * tFloor, -ROOM_HALF_W + 0.5, ROOM_HALF_W - 0.5);
      const hitZ = start.z;
      item.patch.position.set(hitX, 0.014, hitZ);
    }
  }

  // --- 7. Pointed-Arch Oak Doors with 3D Wrought-Iron Strap Hinges ---
  function buildGothicOakDoor(width, rectH, topH, posX, posZ, rotY = 0) {
    const g = new THREE.Group();
    g.position.set(posX, 0, posZ);
    g.rotation.y = rotY;

    const hw = width * 0.5;
    const doorShape = new THREE.Shape();
    const dPts = makePointedArchPoints(hw, rectH, topH, 14);
    doorShape.moveTo(dPts[0].x, dPts[0].y);
    for (let i = 1; i < dPts.length; i++) doorShape.lineTo(dPts[i].x, dPts[i].y);
    doorShape.closePath();

    const doorGeo = new THREE.ExtrudeGeometry(doorShape, { depth: 0.09, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 2 });
    doorGeo.computeBoundingBox();
    const bb = doorGeo.boundingBox;
    const uvAttr = doorGeo.attributes.uv;
    for (let i = 0; i < uvAttr.count; i++) {
      uvAttr.setXY(
        i,
        (doorGeo.attributes.position.getX(i) - bb.min.x) / (bb.max.x - bb.min.x),
        (doorGeo.attributes.position.getY(i) - bb.min.y) / (bb.max.y - bb.min.y)
      );
    }
    const doorMesh = new THREE.Mesh(doorGeo, oakDoorMat);
    doorMesh.position.z = -0.06;
    doorMesh.receiveShadow = true;
    doorMesh.castShadow = true;
    g.add(doorMesh);

    // Molded stone pointed-arch door surround (2 stepped archivolts)
    for (const [pad, rad, zOff] of [[0.07, 0.085, 0.01], [0.16, 0.065, 0.04]]) {
      const archPts = makePointedArchPoints(hw + pad, rectH, topH + pad * 1.15, 14)
        .map((p) => new THREE.Vector3(p.x, p.y, zOff));
      const archMesh = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(archPts), 32, rad, 8, false), trimStoneMat);
      archMesh.castShadow = true;
      archMesh.receiveShadow = true;
      g.add(archMesh);
    }

    // 3D wrought-iron strap hinges & ring handle
    const hingeYs = [rectH * 0.28, rectH * 0.78];
    for (const hy of hingeYs) {
      const strap = new THREE.Mesh(new THREE.BoxGeometry(width * 0.74, 0.048, 0.018), wroughtIronMat);
      strap.position.set(-hw * 0.22, hy, 0.045);
      strap.castShadow = true;
      g.add(strap);

      const spear = new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.11, 4), wroughtIronMat);
      spear.rotation.z = -Math.PI / 2;
      spear.position.set(-hw * 0.22 + width * 0.37 + 0.04, hy, 0.045);
      g.add(spear);
    }

    // Ring handle + escutcheon plate
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.20, 0.016), wroughtIronMat);
    plate.position.set(hw * 0.64, rectH * 0.52, 0.045);
    g.add(plate);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.011, 8, 16), wroughtIronMat);
    ring.position.set(hw * 0.64, rectH * 0.48, 0.068);
    g.add(ring);

    chapelGroup.add(g);
  }

  // Main entrance door at back wall (facing into chapel: rotY = Math.PI)
  buildGothicOakDoor(1.72, 2.02, 2.92, 0, ROOM_ENTRY_Z - 0.04, Math.PI);
  // Small pointed-arch sacristy door to the right of the altar (matching chapel_env.webp)
  buildGothicOakDoor(0.96, 1.56, 2.26, 2.28, ROOM_BACK_Z + 0.04, 0);

  // --- 8. Period-Accurate Medieval Oak Furniture (Benches & Gothic Prie-Dieu) ---
  function createMedievalBench(len = 1.65) {
    const g = new THREE.Group();

    // Thick beveled oak plank seat
    const seatShape = new THREE.Shape();
    seatShape.moveTo(-len * 0.5, -0.19);
    seatShape.lineTo(len * 0.5, -0.19);
    seatShape.lineTo(len * 0.5, 0.19);
    seatShape.lineTo(-len * 0.5, 0.19);
    seatShape.closePath();
    const seatGeo = new THREE.ExtrudeGeometry(seatShape, { depth: 0.045, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 2 });
    seatGeo.rotateX(Math.PI / 2);
    applyPlanarUVs(seatGeo, 0.6, 0.6);
    const seat = new THREE.Mesh(seatGeo, darkWoodMat);
    seat.position.y = 0.47;
    seat.castShadow = true;
    seat.receiveShadow = true;
    g.add(seat);

    // Shaped/scalloped trestle end legs (matching chapel_env.webp right side)
    const legShape = new THREE.Shape();
    legShape.moveTo(-0.18, 0);
    legShape.lineTo(-0.07, 0);
    legShape.quadraticCurveTo(0, 0.11, 0.07, 0);
    legShape.lineTo(0.18, 0);
    legShape.lineTo(0.15, 0.43);
    legShape.lineTo(-0.15, 0.43);
    legShape.closePath();
    const legGeo = new THREE.ExtrudeGeometry(legShape, { depth: 0.048, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.006, bevelSegments: 2 });
    legGeo.rotateY(Math.PI / 2);
    applyPlanarUVs(legGeo, 1.0, 1.0);

    for (const lx of [-len * 0.40, len * 0.40]) {
      const leg = new THREE.Mesh(legGeo, darkWoodMat);
      leg.position.set(lx - 0.024, 0, 0);
      leg.castShadow = true;
      leg.receiveShadow = true;
      g.add(leg);
    }

    // Lower oak stretcher bar + under-seat apron rail
    const stretcher = new THREE.Mesh(new THREE.BoxGeometry(len * 0.84, 0.055, 0.036), darkWoodMat);
    stretcher.position.set(0, 0.17, 0);
    stretcher.castShadow = true;
    g.add(stretcher);

    const apron = new THREE.Mesh(new THREE.BoxGeometry(len * 0.78, 0.06, 0.032), darkWoodMat);
    apron.position.set(0, 0.40, 0);
    g.add(apron);

    return g;
  }

  for (const zRow of [-1.2, 1.4, 4.0]) {
    const bL = createMedievalBench(1.65);
    bL.position.set(-2.15, 0, zRow);
    chapelGroup.add(bL);
    const bR = createMedievalBench(1.65);
    bR.position.set(2.15, 0, zRow);
    chapelGroup.add(bR);
  }

  // Gothic oak prie-dieu kneeler (matching chapel_env.webp left of altar)
  const prieDieu = new THREE.Group();
  // Molded oak base plinth
  const pdBase = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.055, 0.46), darkWoodMat);
  pdBase.position.set(0, 0.028, 0.04);
  pdBase.castShadow = true;
  pdBase.receiveShadow = true;
  prieDieu.add(pdBase);

  // Rounded upholstered kneel cushion
  const padGeo = new THREE.CylinderGeometry(0.105, 0.115, 0.46, 14);
  padGeo.rotateZ(Math.PI / 2);
  padGeo.scale(1.0, 0.42, 1.0);
  const kneelPad = new THREE.Mesh(padGeo, cushionMat);
  kneelPad.position.set(0, 0.088, 0.15);
  kneelPad.castShadow = true;
  kneelPad.receiveShadow = true;
  prieDieu.add(kneelPad);

  // Side uprights with Gothic lancet arch cutouts
  const sideShape = new THREE.Shape();
  sideShape.moveTo(-0.14, 0);
  sideShape.lineTo(0.14, 0);
  sideShape.lineTo(0.14, 0.73);
  sideShape.lineTo(-0.14, 0.73);
  sideShape.closePath();
  const sideCutout = new THREE.Path();
  const scPts = makePointedArchPoints(0.075, 0.34, 0.50, 8);
  sideCutout.moveTo(scPts[0].x, 0.12 + scPts[0].y);
  for (let i = 1; i < scPts.length; i++) sideCutout.lineTo(scPts[i].x, 0.12 + scPts[i].y);
  sideCutout.closePath();
  sideShape.holes.push(sideCutout);

  const pdSideGeo = new THREE.ExtrudeGeometry(sideShape, { depth: 0.036, bevelEnabled: true, bevelThickness: 0.005, bevelSize: 0.005, bevelSegments: 2 });
  pdSideGeo.rotateY(Math.PI / 2);
  applyPlanarUVs(pdSideGeo, 1.2, 1.2);
  for (const sx of [-0.23, 0.194]) {
    const side = new THREE.Mesh(pdSideGeo, darkWoodMat);
    side.position.set(sx, 0.05, -0.05);
    side.castShadow = true;
    side.receiveShadow = true;
    prieDieu.add(side);
  }

  // Front twin-arch Gothic modesty panel
  const frontPanel = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.56, 0.028), darkWoodMat);
  frontPanel.position.set(0, 0.36, -0.17);
  frontPanel.castShadow = true;
  prieDieu.add(frontPanel);

  // Beveled sloped reading desk + book lip rail
  const restTop = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.036, 0.30), darkWoodMat);
  restTop.position.set(0, 0.78, -0.05);
  restTop.rotation.x = 0.18;
  restTop.castShadow = true;
  restTop.receiveShadow = true;
  prieDieu.add(restTop);

  const bookLip = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.022, 0.018), darkWoodMat);
  bookLip.position.set(0, 0.77, 0.09);
  prieDieu.add(bookLip);

  prieDieu.position.set(-1.32, 0, -5.15);
  prieDieu.rotation.y = 0.16;
  chapelGroup.add(prieDieu);

  // --- 9. Molded 4-Pillar Stone Altar & Ornate Carved Gothic Triptych Reredos ---
  const altarGroup = new THREE.Group();
  altarGroup.position.set(0, 0, ALTAR_Z);
  chapelGroup.add(altarGroup);

  // Jointed stone predella step with beveled nosing
  const stepMain = new THREE.Mesh(new THREE.BoxGeometry(3.32, 0.13, 1.84), trimStoneMat);
  stepMain.position.y = 0.065;
  stepMain.receiveShadow = true;
  stepMain.castShadow = true;
  altarGroup.add(stepMain);

  const stepLip = new THREE.Mesh(new THREE.BoxGeometry(3.38, 0.032, 1.90), carvedDarkStoneMat);
  stepLip.position.y = 0.132;
  stepLip.receiveShadow = true;
  altarGroup.add(stepLip);

  // 4 squat molded Gothic altar columns (open shadowed space underneath, matching chapel_env.webp)
  function createAltarColumn(cx, cz) {
    const cg = new THREE.Group();
    cg.position.set(cx, 0.145, cz);

    const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.10, 0.28), carvedDarkStoneMat);
    plinth.position.y = 0.05;
    plinth.receiveShadow = true;
    cg.add(plinth);

    const torusBase = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.135, 0.06, 12), trimStoneMat);
    torusBase.position.y = 0.13;
    cg.add(torusBase);

    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.098, 0.106, 0.44, 18), trimStoneMat);
    shaft.position.y = 0.38;
    shaft.castShadow = true;
    shaft.receiveShadow = true;
    cg.add(shaft);

    const capBell = new THREE.Mesh(new THREE.CylinderGeometry(0.155, 0.102, 0.10, 12), trimStoneMat);
    capBell.position.y = 0.64;
    cg.add(capBell);

    const capAbacus = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.055, 0.30), carvedDarkStoneMat);
    capAbacus.position.y = 0.705;
    cg.add(capAbacus);

    altarGroup.add(cg);
  }

  for (const cx of [-0.98, 0.98]) {
    for (const cz of [-0.26, 0.26]) {
      createAltarColumn(cx, cz);
    }
  }

  // Deeply recessed back stipes panel (creates authentic dark shadow under altar table)
  const altarSubBack = new THREE.Mesh(new THREE.BoxGeometry(1.90, 0.72, 0.14), carvedDarkStoneMat);
  altarSubBack.position.set(0, 0.145 + 0.36, -0.34);
  altarSubBack.receiveShadow = true;
  altarSubBack.castShadow = true;
  altarGroup.add(altarSubBack);

  // Molded overhanging limestone mensa (top sits at exact ALTAR_TOP_Y = 0.97)
  const mensaUnder = new THREE.Mesh(new THREE.BoxGeometry(2.42, 0.045, 0.98), carvedDarkStoneMat);
  mensaUnder.position.set(0, ALTAR_TOP_Y - 0.088, 0);
  mensaUnder.castShadow = true;
  mensaUnder.receiveShadow = true;
  altarGroup.add(mensaUnder);

  const mensaTop = new THREE.Mesh(new THREE.BoxGeometry(2.58, 0.068, 1.12), trimStoneMat);
  mensaTop.position.set(0, ALTAR_TOP_Y - 0.034, 0);
  mensaTop.castShadow = true;
  mensaTop.receiveShadow = true;
  altarGroup.add(mensaTop);

  // --- Ornate Carved Gothic Reredos ---
  const reredosGroup = new THREE.Group();
  reredosGroup.position.set(0, ALTAR_TOP_Y, -0.40);
  altarGroup.add(reredosGroup);

  // Base gradine plinth with carved blind-tracery quatrefoil frieze (matching chapel_env.webp)
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(2.46, 0.22, 0.28), trimStoneMat);
  plinth.position.y = 0.11;
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  reredosGroup.add(plinth);

  const plinthCornice = new THREE.Mesh(new THREE.BoxGeometry(2.52, 0.045, 0.32), carvedDarkStoneMat);
  plinthCornice.position.y = 0.23;
  reredosGroup.add(plinthCornice);

  // Carved blind-tracery rings along the left & right plinth frieze
  for (const fx of [-1.02, -0.85, -0.68, -0.51, 0.51, 0.68, 0.85, 1.02]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.014, 6, 8), carvedDarkStoneMat);
    ring.position.set(fx, 0.11, 0.145);
    reredosGroup.add(ring);
  }

  // Recessed stone backscreen behind niches
  const backBoard = new THREE.Mesh(new THREE.BoxGeometry(2.38, 2.38, 0.12), carvedDarkStoneMat);
  backBoard.position.set(0, 0.24 + 1.19, -0.06);
  backBoard.castShadow = true;
  backBoard.receiveShadow = true;
  reredosGroup.add(backBoard);

  // 4 Buttressed Gothic piers + tall slender pinnacles with finials
  const pierXs = [-1.16, -0.385, 0.385, 1.16];
  for (let i = 0; i < pierXs.length; i++) {
    const px = pierXs[i];
    const isCenterPair = (i === 1 || i === 2);
    const pierH = isCenterPair ? 2.66 : 2.34;

    const pier = new THREE.Mesh(new THREE.BoxGeometry(0.11, pierH, 0.20), trimStoneMat);
    pier.position.set(px, 0.24 + pierH * 0.5, 0.02);
    pier.castShadow = true;
    pier.receiveShadow = true;
    reredosGroup.add(pier);

    // Engaged colonnette on front of pier
    const colShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.035, pierH * 0.86, 10), trimStoneMat);
    colShaft.position.set(px, 0.24 + pierH * 0.43, 0.12);
    reredosGroup.add(colShaft);

    // Tall tapered octagonal pinnacle spire + finial
    const spireH = isCenterPair ? 0.68 : 0.52;
    const spire = new THREE.Mesh(new THREE.ConeGeometry(0.072, spireH, 6), trimStoneMat);
    spire.position.set(px, 0.24 + pierH + spireH * 0.5, 0.03);
    spire.castShadow = true;
    reredosGroup.add(spire);

    const finial = new THREE.Mesh(new THREE.OctahedronGeometry(0.038, 0), trimStoneMat);
    finial.position.set(px, 0.24 + pierH + spireH + 0.03, 0.03);
    reredosGroup.add(finial);
  }

  // Helper: Cusped Gothic arch canopy + steep crocketed gable pediment over each niche
  function buildGothicCanopy(centerX, width, springY, archTopY, gableApexY) {
    const hw = width * 0.5;

    // Molded pointed canopy arch
    const archPts = makePointedArchPoints(hw, 0.0, archTopY - springY, 12)
      .map((p) => new THREE.Vector3(centerX + p.x, springY + p.y, 0.09));
    const archMesh = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(archPts), 24, 0.036, 8, false), trimStoneMat);
    archMesh.castShadow = true;
    reredosGroup.add(archMesh);

    // Steep crocketed triangular gable slopes
    for (const s of [-1, 1]) {
      const startPt = new THREE.Vector3(centerX + s * (hw + 0.02), springY + 0.08, 0.11);
      const endPt = new THREE.Vector3(centerX, gableApexY, 0.11);
      const slopeCurve = new THREE.LineCurve3(startPt, endPt);
      const slopeMold = new THREE.Mesh(new THREE.TubeGeometry(slopeCurve, 8, 0.032, 6, false), trimStoneMat);
      slopeMold.castShadow = true;
      reredosGroup.add(slopeMold);

      // Carved stone crockets stepping up each gable edge
      for (let k = 1; k <= 4; k++) {
        const t = k / 5;
        const cp = new THREE.Vector3().lerpVectors(startPt, endPt, t);
        const crocket = new THREE.Mesh(new THREE.DodecahedronGeometry(0.028, 0), trimStoneMat);
        crocket.position.set(cp.x + s * 0.025, cp.y + 0.032, cp.z);
        reredosGroup.add(crocket);
      }
    }

    // Pierced trefoil ornament inside gable tympanum
    const tympY = (archTopY + gableApexY) * 0.5 - 0.04;
    const trefoil = new THREE.Mesh(new THREE.TorusGeometry(0.072, 0.018, 6, 12), carvedDarkStoneMat);
    trefoil.position.set(centerX, tympY, 0.07);
    reredosGroup.add(trefoil);

    // Gable apex foliate finial
    const finialStem = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.026, 0.18, 6), trimStoneMat);
    finialStem.position.set(centerX, gableApexY + 0.09, 0.11);
    reredosGroup.add(finialStem);
    const finialTop = new THREE.Mesh(new THREE.OctahedronGeometry(0.048, 0), trimStoneMat);
    finialTop.position.set(centerX, gableApexY + 0.20, 0.11);
    reredosGroup.add(finialTop);
  }

  // Left, Center (taller), and Right Gothic canopies
  buildGothicCanopy(-0.772, 0.66, 1.62, 2.02, 2.58);
  buildGothicCanopy(0.0, 0.66, 1.88, 2.34, 3.02);
  buildGothicCanopy(0.772, 0.66, 1.62, 2.02, 2.58);

  // Left niche hammered gold-leaf icon
  const goldMaps = createHammeredGoldMaps();
  const iconFrame = new THREE.Mesh(
    new THREE.BoxGeometry(0.56, 0.72, 0.04),
    new THREE.MeshStandardMaterial({
      color: '#d4a640',
      metalness: 0.94,
      roughness: 0.24,
      bumpMap: goldMaps.bumpMap,
      bumpScale: 0.008
    })
  );
  iconFrame.position.set(-0.768, 0.99, 0.02);
  iconFrame.castShadow = true;
  reredosGroup.add(iconFrame);

  const iconArt = new THREE.Mesh(
    new THREE.PlaneGeometry(0.48, 0.64),
    new THREE.MeshPhysicalMaterial({
      map: createPanelTexture('icon'),
      metalness: 0.76,
      roughness: 1.0,
      roughnessMap: goldMaps.roughnessMap,
      bumpMap: goldMaps.bumpMap,
      bumpScale: 0.006,
      clearcoat: 0.22,
      clearcoatRoughness: 0.28
    })
  );
  iconArt.position.set(-0.768, 0.99, 0.042);
  reredosGroup.add(iconArt);

  // Center niche molded pedestal + fallback sculpted statue
  const statuePedestal = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.09, 0.24), trimStoneMat);
  statuePedestal.position.set(0, 0.255, 0.04);
  statuePedestal.receiveShadow = true;
  reredosGroup.add(statuePedestal);

  const robeGeo = new THREE.CylinderGeometry(0.11, 0.18, 1.18, 42, 24);
  const rPos = robeGeo.attributes.position;
  for (let i = 0; i < rPos.count; i++) {
    let x = rPos.getX(i);
    let y = rPos.getY(i);
    let z = rPos.getZ(i);
    const ang = Math.atan2(z, x);
    const fold = Math.sin(ang * 7.0 + y * 2.2) * 0.011 + Math.cos(ang * 11.0 - y * 1.4) * 0.006;
    const taper = 1.0 - Math.max(0, (y - 0.2) * 0.25);
    x += Math.cos(ang) * fold * taper;
    z += Math.sin(ang) * fold * taper;
    rPos.setXYZ(i, x, y, z);
  }
  robeGeo.computeVertexNormals();
  const statueRobe = new THREE.Mesh(robeGeo, statueMat);
  statueRobe.position.set(0, 0.89, 0.04);
  statueRobe.castShadow = true;
  statueRobe.receiveShadow = true;
  reredosGroup.add(statueRobe);

  const statueHead = new THREE.Mesh(new THREE.SphereGeometry(0.095, 24, 20), statueMat);
  statueHead.position.set(0, 1.58, 0.04);
  statueHead.castShadow = true;
  reredosGroup.add(statueHead);

  // Right niche: Annunciation panel
  const annunFrame = new THREE.Mesh(
    new THREE.BoxGeometry(0.56, 0.72, 0.04),
    new THREE.MeshStandardMaterial({ color: '#7a5226', roughness: 0.50, metalness: 0.20 })
  );
  annunFrame.position.set(0.768, 0.99, 0.02);
  annunFrame.castShadow = true;
  reredosGroup.add(annunFrame);

  const annunArt = new THREE.Mesh(
    new THREE.PlaneGeometry(0.48, 0.64),
    new THREE.MeshPhysicalMaterial({
      map: createPanelTexture('annunciation'),
      roughness: 0.42,
      metalness: 0.08,
      clearcoat: 0.18,
      clearcoatRoughness: 0.35
    })
  );
  annunArt.position.set(0.768, 0.99, 0.042);
  reredosGroup.add(annunArt);

  // Optional 1.80m human scale reference
  const scaleRefGroup = new THREE.Group();
  scaleRefGroup.visible = false;
  scene.add(scaleRefGroup);

  const bodyWire = new THREE.Mesh(
    new THREE.CylinderGeometry(0.13, 0.15, 1.54, 14),
    new THREE.MeshBasicMaterial({ color: '#7cc6fe', wireframe: true, transparent: true, opacity: 0.45 })
  );
  bodyWire.position.set(-1.15, 0.77, -4.2);
  scaleRefGroup.add(bodyWire);

  const headWire = new THREE.Mesh(
    new THREE.SphereGeometry(0.105, 14, 10),
    new THREE.MeshBasicMaterial({ color: '#7cc6fe', wireframe: true, transparent: true, opacity: 0.55 })
  );
  headWire.position.set(-1.15, 1.69, -4.2);
  scaleRefGroup.add(headWire);

  // --- Load High-Res Artwork & Sculpted Statue ---
  const OPTICAL_CENTER_Y = 0.99;

  function fitNicheArtwork(frameMesh, artMesh, tex, maxW, maxH, border = 0.068) {
    const aspect = (tex.image && tex.image.height) ? (tex.image.width / tex.image.height) : 0.75;
    let w = maxW;
    let h = w / aspect;
    if (h > maxH) {
      h = maxH;
      w = h * aspect;
    }
    artMesh.geometry.dispose();
    artMesh.geometry = new THREE.PlaneGeometry(w, h);
    artMesh.position.y = OPTICAL_CENTER_Y;

    frameMesh.geometry.dispose();
    frameMesh.geometry = new THREE.BoxGeometry(w + border, h + border, 0.04);
    frameMesh.position.y = OPTICAL_CENTER_Y;
  }

  const texLoader = new THREE.TextureLoader();
  texLoader.load('./assets/icon.webp', (tex) => {
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    fitNicheArtwork(iconFrame, iconArt, tex, 0.50, 0.96, 0.068);
    const goldMask = createGoldLeafMaskFromImage(tex.image);
    iconArt.material.map = tex;
    iconArt.material.roughnessMap = goldMask.roughnessMap;
    iconArt.material.metalnessMap = goldMask.metalnessMap;
    iconArt.material.bumpMap = goldMask.bumpMap;
    iconArt.material.metalness = 1.0;
    iconArt.material.roughness = 1.0;
    iconArt.material.bumpScale = 0.006;
    iconArt.material.needsUpdate = true;
  }, undefined, () => {});

  texLoader.load('./assets/annunciation.webp', (tex) => {
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    fitNicheArtwork(annunFrame, annunArt, tex, 0.50, 1.06, 0.068);
    annunArt.material.map = tex;
    annunArt.material.roughness = 0.46;
    annunArt.material.metalness = 0.06;
    annunArt.material.needsUpdate = true;
  }, undefined, () => {});

  const gltfLoader = new GLTFLoader();
  gltfLoader.load('./assets/statue.glb', (gltf) => {
    const model = gltf.scene;
    const box = new THREE.Box3().setFromObject(model);
    const size = box.getSize(new THREE.Vector3());
    const scale = 1.38 / Math.max(0.001, size.y);
    model.scale.setScalar(scale);
    const scaledBox = new THREE.Box3().setFromObject(model);
    const center = scaledBox.getCenter(new THREE.Vector3());
    model.position.set(-center.x, 0.30 - scaledBox.min.y, 0.04 - center.z);
    model.traverse((n) => {
      if (n.isMesh) {
        n.castShadow = true;
        n.receiveShadow = true;
        if (n.geometry && n.geometry.attributes && n.geometry.attributes.color && n.material) {
          n.material.vertexColors = true;
          n.material.needsUpdate = true;
        }
      }
    });
    reredosGroup.remove(statueRobe);
    reredosGroup.remove(statueHead);
    reredosGroup.add(model);
  }, undefined, () => {});

  return {
    altarGroup,
    brassMat,
    windowUniforms,
    shaftUniforms,
    floorPatchMat,
    scaleRefGroup,
    updateLightShaftsGeometry
  };
}
