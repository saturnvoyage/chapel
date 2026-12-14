import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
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

// Intimate Personal Chapel / Oratory proportions (5.8 m × 13.2 m × 4.75 m, 3 Gothic bays)
export const CHAPEL_DIMS = {
  ROOM_HALF_W: 2.90,
  ROOM_BACK_Z: -6.60,
  ROOM_ENTRY_Z: 6.60,
  SPRING_Y: 2.75,
  APEX_Y: 4.75,
  ALTAR_Z: -5.50,
  ALTAR_TOP_Y: 0.97,
  CANDLE_X: 0.72
};

function applyVertexAO(geo, aoFn) {
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const ao = THREE.MathUtils.clamp(aoFn(pos.getX(i), pos.getY(i), pos.getZ(i)), 0.38, 1.0);
    colors[i * 3] = ao;
    colors[i * 3 + 1] = ao;
    colors[i * 3 + 2] = ao;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geo;
}

function applyPlanarUVs(geo, scaleU = 0.25, scaleV = 0.25) {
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
  const ROOM_LEN = ROOM_ENTRY_Z - ROOM_BACK_Z; // 13.2 m

  // --- Materials (Unified aged English Ashlar limestone palette aligned with chapel_env.webp) ---
  const wallMat = new THREE.MeshStandardMaterial({
    color: '#dcd7cd',
    roughness: 1.0,
    metalness: 0.02,
    normalScale: new THREE.Vector2(0.56, 0.56),
    aoMapIntensity: 0.38,
    vertexColors: true
  });
  loadPBRMaterialSet('stone_wall', wallMat, (rep) => createStoneWallPBR(rep), [1.0, 1.0]);

  const vaultMat = new THREE.MeshStandardMaterial({
    color: '#eae5dc',
    roughness: 1.0,
    metalness: 0.02,
    normalScale: new THREE.Vector2(0.46, 0.46),
    aoMapIntensity: 0.24,
    side: THREE.DoubleSide,
    vertexColors: true
  });
  loadPBRMaterialSet('stone_wall', vaultMat, (rep) => createStoneWallPBR(rep), [1.0, 1.0]);

  // Dressed English limestone for columns, vault ribs, altar & tracery (harmonious pale grey-beige)
  const trimStoneMat = new THREE.MeshStandardMaterial({
    color: '#e0dad0',
    roughness: 1.0,
    metalness: 0.02,
    normalScale: new THREE.Vector2(0.72, 0.72)
  });
  loadPBRMaterialSet('carved_limestone', trimStoneMat, (rep) => createCarvedLimestonePBR(rep), [1.6, 1.6]);

  const carvedDarkStoneMat = new THREE.MeshStandardMaterial({
    color: '#c4bdb0',
    roughness: 1.0,
    metalness: 0.02,
    normalScale: new THREE.Vector2(0.78, 0.78)
  });
  loadPBRMaterialSet('carved_limestone', carvedDarkStoneMat, (rep) => createCarvedLimestonePBR(rep), [1.8, 1.8]);

  // Light-catching pale stone for splayed lancet window sills & reveals (emulates soft sky bounce)
  const windowSplayMat = new THREE.MeshStandardMaterial({
    color: '#ebe6dc',
    roughness: 1.0,
    metalness: 0.01,
    normalScale: new THREE.Vector2(0.60, 0.60)
  });
  loadPBRMaterialSet('carved_limestone', windowSplayMat, (rep) => createCarvedLimestonePBR(rep), [1.4, 1.4]);

  const nicheBackStoneMat = new THREE.MeshStandardMaterial({
    color: '#888175',
    roughness: 1.0,
    metalness: 0.02,
    normalScale: new THREE.Vector2(0.78, 0.78)
  });
  loadPBRMaterialSet('carved_limestone', nicheBackStoneMat, (rep) => createCarvedLimestonePBR(rep), [1.6, 1.6]);

  const floorMat = new THREE.MeshStandardMaterial({
    color: '#d0cbc2',
    roughness: 1.0,
    metalness: 0.03,
    normalScale: new THREE.Vector2(0.54, 0.54),
    aoMapIntensity: 0.40,
    vertexColors: true
  });
  loadPBRMaterialSet('flagstone_floor', floorMat, (rep) => createFlagstoneFloorPBR(rep), [2.2, 4.8]);

  // Rich readable aged walnut-oak (warm brown with visible grain in both day & candlelight)
  const darkWoodMat = new THREE.MeshStandardMaterial({
    color: '#a37852',
    roughness: 0.82,
    metalness: 0.05,
    normalScale: new THREE.Vector2(0.78, 0.78),
    aoMapIntensity: 0.40
  });
  loadPBRMaterialSet('aged_oak', darkWoodMat, (rep) => createAgedOakPBR(rep), [1.3, 1.3]);

  const oakDoorMat = new THREE.MeshStandardMaterial({
    color: '#9c714b',
    roughness: 0.84,
    metalness: 0.06,
    normalScale: new THREE.Vector2(0.90, 0.90),
    aoMapIntensity: 0.44
  });
  loadPBRMaterialSet('aged_oak', oakDoorMat, (rep) => createAgedOakPBR(rep), [1.0, 1.4]);

  // Dedicated rich carved walnut materials for the Gothic triptych reredos (warm satin polish catches day & candle edge highlights)
  const reredosWoodMat = new THREE.MeshStandardMaterial({
    color: '#a87c52',
    roughness: 0.66,
    metalness: 0.06,
    normalScale: new THREE.Vector2(0.82, 0.82),
    aoMapIntensity: 0.34
  });
  loadPBRMaterialSet('aged_oak', reredosWoodMat, (rep) => createAgedOakPBR(rep), [1.6, 1.6]);

  const reredosTrimWoodMat = new THREE.MeshStandardMaterial({
    color: '#88603c',
    roughness: 0.64,
    metalness: 0.07,
    normalScale: new THREE.Vector2(0.86, 0.86),
    aoMapIntensity: 0.36
  });
  loadPBRMaterialSet('aged_oak', reredosTrimWoodMat, (rep) => createAgedOakPBR(rep), [1.8, 1.8]);

  const reredosBackWoodMat = new THREE.MeshStandardMaterial({
    color: '#5c3e26',
    roughness: 0.82,
    metalness: 0.04,
    normalScale: new THREE.Vector2(0.76, 0.76)
  });
  loadPBRMaterialSet('aged_oak', reredosBackWoodMat, (rep) => createAgedOakPBR(rep), [1.6, 1.6]);

  const wroughtIronMat = new THREE.MeshStandardMaterial({
    color: '#1b1a18',
    roughness: 0.52,
    metalness: 0.88
  });

  const brassMat = new THREE.MeshStandardMaterial({
    roughness: 1.0,
    metalness: 0.92,
    normalScale: new THREE.Vector2(0.55, 0.55)
  });
  loadPBRMaterialSet('antique_brass', brassMat, (rep) => createAntiqueBrassPBR(rep), [1.0, 1.0]);

  const statueMat = new THREE.MeshStandardMaterial({
    color: '#d8ceba',
    roughness: 1.0,
    metalness: 0.02,
    normalScale: new THREE.Vector2(0.45, 0.45)
  });
  loadPBRMaterialSet('carved_limestone', statueMat, (rep) => createCarvedLimestonePBR(rep), [1.5, 1.5], { useAlbedo: false });

  const cushionMat = new THREE.MeshStandardMaterial({
    color: '#5e1f26',
    roughness: 0.88,
    metalness: 0.02
  });

  const recessDarkMat = new THREE.MeshStandardMaterial({
    color: '#181512',
    roughness: 0.95
  });

  const chapelGroup = new THREE.Group();
  scene.add(chapelGroup);

  // --- 1. Flagstone Floor with Subtle Corner & Baseboard AO ---
  const floorGeo = new THREE.PlaneGeometry(ROOM_HALF_W * 2 + 0.4, ROOM_LEN + 0.4, 22, 40);
  floorGeo.rotateX(-Math.PI / 2);
  applyVertexAO(floorGeo, (x, _y, z) => {
    const distWallX = Math.max(0, ROOM_HALF_W - Math.abs(x));
    const distWallZ = Math.max(0, ROOM_ENTRY_Z - Math.abs(z));
    const wallAO = THREE.MathUtils.smoothstep(distWallX, 0.0, 1.15) * 0.34 + 0.66;
    const endAO = THREE.MathUtils.smoothstep(distWallZ, 0.0, 1.20) * 0.28 + 0.72;
    return wallAO * endAO;
  });
  const floor = new THREE.Mesh(floorGeo, floorMat);
  floor.receiveShadow = true;
  chapelGroup.add(floor);

  // --- 2. End Walls (Altar & Entry) ---
  function createEndWallMesh(zPos) {
    const wGeo = new THREE.BoxGeometry(ROOM_HALF_W * 2 + 0.6, APEX_Y + 0.45, 0.34, 16, 14, 1);
    applyPlanarUVs(wGeo, 0.24, 0.24);
    applyVertexAO(wGeo, (x, y, _z) => {
      const worldY = y + (APEX_Y + 0.45) * 0.5;
      const floorAO = THREE.MathUtils.smoothstep(worldY, 0.0, 0.65) * 0.20 + 0.80;
      const sideAO = THREE.MathUtils.smoothstep(ROOM_HALF_W - Math.abs(x), 0.0, 0.75) * 0.20 + 0.80;
      const topAO = THREE.MathUtils.smoothstep(APEX_Y - worldY, 0.0, 0.85) * 0.14 + 0.86;
      return floorAO * sideAO * topAO;
    });
    const m = new THREE.Mesh(wGeo, wallMat);
    m.position.set(0, (APEX_Y + 0.45) * 0.5, zPos);
    m.receiveShadow = true;
    return m;
  }

  chapelGroup.add(createEndWallMesh(ROOM_BACK_Z - 0.17));
  chapelGroup.add(createEndWallMesh(ROOM_ENTRY_Z + 0.17));

  // End-wall stone baseboards cleanly split around the sacristy door (back) and main entrance door (entry)
  function addPlinthSpan(x0, x1, zPos) {
    const len = x1 - x0;
    if (len < 0.05) return;
    const m = new THREE.Mesh(new RoundedBoxGeometry(len, 0.15, 0.08, 2, 0.008), carvedDarkStoneMat);
    m.position.set((x0 + x1) * 0.5, 0.075, zPos);
    m.receiveShadow = true;
    chapelGroup.add(m);
  }
  // Back wall (sacristy door at x=1.96, width=0.88 + surround 0.16 each side -> gap [1.34, 2.58])
  addPlinthSpan(-ROOM_HALF_W - 0.05, 1.35, ROOM_BACK_Z + 0.04);
  addPlinthSpan(2.57, ROOM_HALF_W + 0.05, ROOM_BACK_Z + 0.04);
  // Entry wall (main entrance door at x=0, width=1.56 + surround 0.16 each side -> gap [-0.95, 0.95])
  addPlinthSpan(-ROOM_HALF_W - 0.05, -0.94, ROOM_ENTRY_Z - 0.04);
  addPlinthSpan(0.94, ROOM_HALF_W + 0.05, ROOM_ENTRY_Z - 0.04);

  // --- 3. Deeply Recessed Side Walls with True Pointed-Arch Lancet Cutouts (3 Bays) ---
  const WINDOW_ZS = [-4.2, 0.0, 4.2];
  const WALL_THICK = 0.42;
  const WALL_H = SPRING_Y + 0.35;
  const WIN_OUTER_HALF_W = 0.48;
  const WIN_SILL_Y = 1.18;
  const WIN_RECT_H = 1.02;
  const WIN_ARCH_H = 1.66;

  function buildSideWallWithWindows(sideSign) {
    const halfLen = ROOM_ENTRY_Z + 0.3;
    const wallShape = new THREE.Shape();
    wallShape.moveTo(-halfLen, 0);
    wallShape.lineTo(halfLen, 0);
    wallShape.lineTo(halfLen, WALL_H);
    wallShape.lineTo(-halfLen, WALL_H);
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
    if (sideSign < 0) {
      wallGeo.rotateY(-Math.PI / 2);
      wallGeo.translate(-ROOM_HALF_W, 0, 0);
    } else {
      wallGeo.rotateY(Math.PI / 2);
      wallGeo.translate(ROOM_HALF_W, 0, 0);
    }
    wallGeo.computeVertexNormals();
    applyPlanarUVs(wallGeo, 0.24, 0.24);
    applyVertexAO(wallGeo, (x, y, z) => {
      const floorAO = THREE.MathUtils.smoothstep(y, 0.0, 0.60) * 0.20 + 0.80;
      const topAO = THREE.MathUtils.smoothstep(WALL_H - y, 0.0, 0.55) * 0.16 + 0.84;
      const endAO = THREE.MathUtils.smoothstep(ROOM_ENTRY_Z - Math.abs(z), 0.0, 0.85) * 0.18 + 0.82;
      const depthIntoWall = Math.max(0, Math.abs(x) - ROOM_HALF_W);
      const revealAO = 1.0 - THREE.MathUtils.smoothstep(depthIntoWall, 0.0, WALL_THICK) * 0.12;
      return floorAO * topAO * endAO * revealAO;
    });

    const wallMesh = new THREE.Mesh(wallGeo, wallMat);
    wallMesh.castShadow = true;
    wallMesh.receiveShadow = true;
    chapelGroup.add(wallMesh);

    const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.15, ROOM_LEN + 0.1), carvedDarkStoneMat);
    plinth.position.set(sideSign * (ROOM_HALF_W - 0.04), 0.075, 0);
    plinth.receiveShadow = true;
    chapelGroup.add(plinth);
  }

  buildSideWallWithWindows(-1);
  buildSideWallWithWindows(1);

  // --- 4. Quadripartite Gothic Ribbed Vault (Fixed Natural Stone UV Scale) ---
  const segU = 36;
  const segV = 48;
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
      // Matches wall masonry block scale (~0.24 tiles/m over ~7.5m arch arc × 13.2m length)
      uvs.push(u * 2.1, v * 3.3);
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
    const springAO = THREE.MathUtils.smoothstep(ROOM_HALF_W - Math.abs(x), 0.0, 0.85) * 0.18 + 0.82;
    const endAO = THREE.MathUtils.smoothstep(ROOM_ENTRY_Z - Math.abs(z), 0.0, 0.85) * 0.14 + 0.86;
    return springAO * endAO;
  });
  const vaultMesh = new THREE.Mesh(vGeo, vaultMat);
  vaultMesh.receiveShadow = true;
  chapelGroup.add(vaultMesh);



  function addCompoundRib(curve, radius = 0.068, segs = 30) {
    const mainRib = new THREE.Mesh(new THREE.TubeGeometry(curve, segs, radius, 10, false), trimStoneMat);
    mainRib.castShadow = true;
    mainRib.receiveShadow = true;
    chapelGroup.add(mainRib);

    for (const offsetZ of [-radius * 0.72, radius * 0.72]) {
      const pts = curve.getPoints(segs).map((pt) => new THREE.Vector3(pt.x, pt.y + radius * 0.30, pt.z + offsetZ));
      const subCurve = new THREE.CatmullRomCurve3(pts);
      const roll = new THREE.Mesh(new THREE.TubeGeometry(subCurve, Math.floor(segs * 0.75), radius * 0.48, 7, false), carvedDarkStoneMat);
      chapelGroup.add(roll);
    }
  }

  const ridgeCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, APEX_Y - 0.04, ROOM_BACK_Z + 0.18),
    new THREE.Vector3(0, APEX_Y - 0.04, 0),
    new THREE.Vector3(0, APEX_Y - 0.04, ROOM_ENTRY_Z - 0.18)
  ]);
  chapelGroup.add(new THREE.Mesh(new THREE.TubeGeometry(ridgeCurve, 24, 0.048, 8, false), trimStoneMat));

  // 3 intimate bays
  const bayZs = [-6.3, -2.1, 2.1, 6.3];
  for (const zb of bayZs) {
    for (const sx of [-ROOM_HALF_W + 0.13, ROOM_HALF_W - 0.13]) {
      const colGroup = new THREE.Group();
      colGroup.position.set(sx, 0, zb);

      const base1 = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.20, 0.13, 8), trimStoneMat);
      base1.position.y = 0.065;
      base1.receiveShadow = true;
      colGroup.add(base1);

      const base2 = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.17, 0.11, 8), carvedDarkStoneMat);
      base2.position.y = 0.185;
      colGroup.add(base2);

      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.106, SPRING_Y - 0.34, 16), trimStoneMat);
      shaft.position.y = 0.24 + (SPRING_Y - 0.34) * 0.5;
      shaft.castShadow = true;
      shaft.receiveShadow = true;
      colGroup.add(shaft);

      const inwardSign = sx < 0 ? 1 : -1;
      for (const dz of [-0.075, 0.075]) {
        const subShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.040, 0.043, SPRING_Y - 0.34, 10), carvedDarkStoneMat);
        subShaft.position.set(-inwardSign * 0.02, 0.24 + (SPRING_Y - 0.34) * 0.5, dz);
        colGroup.add(subShaft);
      }

      const neck = new THREE.Mesh(new THREE.TorusGeometry(0.105, 0.020, 8, 16), carvedDarkStoneMat);
      neck.rotation.x = Math.PI / 2;
      neck.position.y = SPRING_Y - 0.21;
      colGroup.add(neck);

      const bell = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.105, 0.16, 12), trimStoneMat);
      bell.position.y = SPRING_Y - 0.11;
      colGroup.add(bell);

      const abacus = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.19, 0.065, 8), trimStoneMat);
      abacus.position.y = SPRING_Y - 0.01;
      colGroup.add(abacus);

      chapelGroup.add(colGroup);
    }

    const ribPts = [];
    for (let i = 0; i <= 26; i++) {
      const s = (i / 26) * 2 - 1;
      const x = s * (ROOM_HALF_W - 0.05);
      const y = SPRING_Y + (APEX_Y - SPRING_Y - 0.05) * Math.pow(1 - Math.pow(Math.abs(s), 1.45), 0.72);
      ribPts.push(new THREE.Vector3(x, y, zb));
    }
    addCompoundRib(new THREE.CatmullRomCurve3(ribPts), 0.068, 28);
  }

  for (let i = 0; i < bayZs.length - 1; i++) {
    const z0 = bayZs[i];
    const z1 = bayZs[i + 1];
    const zMid = (z0 + z1) * 0.5;
    const diagA = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-ROOM_HALF_W + 0.11, SPRING_Y, z0),
      new THREE.Vector3(0, APEX_Y - 0.05, zMid),
      new THREE.Vector3(ROOM_HALF_W - 0.11, SPRING_Y, z1)
    ]);
    const diagB = new THREE.CatmullRomCurve3([
      new THREE.Vector3(ROOM_HALF_W - 0.11, SPRING_Y, z0),
      new THREE.Vector3(0, APEX_Y - 0.05, zMid),
      new THREE.Vector3(-ROOM_HALF_W + 0.11, SPRING_Y, z1)
    ]);
    chapelGroup.add(new THREE.Mesh(new THREE.TubeGeometry(diagA, 26, 0.052, 9, false), trimStoneMat));
    chapelGroup.add(new THREE.Mesh(new THREE.TubeGeometry(diagB, 26, 0.052, 9, false), trimStoneMat));

    const bossGroup = new THREE.Group();
    bossGroup.position.set(0, APEX_Y - 0.055, zMid);
    const bossCore = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.11, 0.09, 12), trimStoneMat);
    bossGroup.add(bossCore);
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2;
      const lobe = new THREE.Mesh(new THREE.SphereGeometry(0.046, 8, 8), carvedDarkStoneMat);
      lobe.scale.set(1.1, 0.55, 1.1);
      lobe.position.set(Math.cos(a) * 0.095, -0.036, Math.sin(a) * 0.095);
      bossGroup.add(lobe);
    }
    chapelGroup.add(bossGroup);
  }

  // --- 5. Fixed Splayed Gothic Lancet Windows (DoubleSide Leaded Glass Clearly Visible) ---
  const windowUniforms = {
    uTime: { value: 0 },
    uSkyColor: { value: new THREE.Color('#2d548f') },
    uBrightness: { value: 0.55 },
    uRain: { value: 0.0 }
  };

  const windowGlassMat = new THREE.ShaderMaterial({
    uniforms: windowUniforms,
    side: THREE.DoubleSide,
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
        // Hand-blown antique crown glass slight ripple distortion
        vec2 ripple = vec2(
          sin(vUv.y * 28.0 + vUv.x * 11.0) * 0.0035,
          cos(vUv.x * 24.0 - vUv.y * 13.0) * 0.0035
        );
        vec2 uvR = vUv + ripple;

        // Diamond leaded quarries (slightly thicker medieval lead cames + grime edge shadow)
        vec2 p = vec2(vUv.x * 5.8, vUv.y * 12.8);
        float d1 = abs(fract(p.x + p.y) - 0.5);
        float d2 = abs(fract(p.x - p.y) - 0.5);
        float edgeDist = max(d1, d2);
        float lead = 1.0 - smoothstep(0.415, 0.462, edgeDist);
        float cameGrime = 1.0 - smoothstep(0.30, 0.425, edgeDist) * 0.34;

        // Per-quarry antique glass hue & luminance variation (pale sage, slate, warm clear)
        vec2 qCell = floor(vec2(p.x + p.y, p.x - p.y));
        float h1 = hash(qCell);
        float h2 = hash(qCell + vec2(17.3, 9.1));
        vec3 quarryTint = mix(vec3(0.84, 0.94, 0.92), vec3(1.04, 0.96, 0.86), h1);
        float qVar = 0.76 + 0.36 * h2;
        // Subtle crown-glass concentric bullseye sheen inside each diamond
        float cellR = length(vec2(d1, d2));
        float bullseye = 0.92 + 0.14 * sin(cellR * 22.0 + h1 * 6.28);

        // Subtle stained-glass amber/sapphire accent in upper oculus
        float topRose = smoothstep(0.70, 0.84, vUv.y);
        float centerDist = length(vec2((vUv.x - 0.5) * 1.4, (vUv.y - 0.84) * 2.2));
        vec3 stainedTint = mix(vec3(1.18, 0.84, 0.46), vec3(0.58, 0.78, 1.12), smoothstep(0.14, 0.34, centerDist));
        vec3 glassTint = mix(quarryTint, stainedTint, topRose * 0.65);

        // Soft exterior depth: vertical sky gradient + faint blurred distant foliage/cloud silhouette
        float skyGrad = mix(0.42, 1.08, smoothstep(0.0, 0.92, uvR.y));
        float treeLine = 0.24 + 0.08 * sin(uvR.x * 9.5 + 1.2) + 0.04 * cos(uvR.x * 23.0);
        float foliageShadow = mix(0.58, 1.0, smoothstep(treeLine - 0.08, treeLine + 0.16, uvR.y));
        float cloudWisp = 0.92 + 0.12 * sin(uvR.x * 6.0 + uvR.y * 8.0 + uTime * 0.04);

        // Stone-frame perimeter vignette (eliminates flat glowing screen look)
        float frameVigX = smoothstep(0.0, 0.16, vUv.x) * smoothstep(1.0, 0.84, vUv.x);
        float frameVigY = smoothstep(0.0, 0.10, vUv.y) * smoothstep(1.0, 0.88, vUv.y);
        float perimeterAO = 0.56 + 0.44 * (frameVigX * frameVigY);

        float streak = 0.0;
        if (uRain > 0.01) {
          float colId = floor(vUv.x * 26.0);
          float colX = fract(vUv.x * 26.0) - 0.5;
          float speed = 0.75 + hash(vec2(colId, 1.3)) * 0.85;
          float phase = hash(vec2(colId, 7.1)) * 10.0;
          float yFlow = fract(vUv.y * 3.5 + uTime * speed + phase);
          float drop = smoothstep(0.18, 0.0, abs(colX)) * smoothstep(0.0, 0.22, yFlow) * smoothstep(0.55, 0.20, yFlow);
          streak = drop * uRain * 0.48;
        }

        // Subtle interior warm candlelight sheen on the inner cold glass surface
        float warmRefl = (0.018 + 0.016 * (1.0 - vUv.y)) * (1.0 - smoothstep(0.8, 1.5, uBrightness));
        vec3 glassCol = uSkyColor * glassTint * qVar * bullseye * uBrightness * skyGrad * foliageShadow * cloudWisp * cameGrime * perimeterAO
                      + vec3(0.52, 0.65, 0.82) * streak * (0.22 + uBrightness * 0.8)
                      + vec3(1.0, 0.72, 0.36) * warmRefl * cameGrime;
        vec3 finalCol = mix(vec3(0.022, 0.021, 0.024), glassCol, lead);
        gl_FragColor = vec4(finalCol, 1.0);
      }
    `
  });

  const glassShape = new THREE.Shape();
  const gPts = makePointedArchPoints(WIN_OUTER_HALF_W - 0.02, WIN_RECT_H - 0.02, WIN_ARCH_H - 0.03, 12);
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
    for (const zWin of WINDOW_ZS) {
      const winGroup = new THREE.Group();
      winGroup.position.set(innerX, WIN_SILL_Y, zWin);
      if (sideSign > 0) winGroup.rotation.y = Math.PI;

      // Sloped splayed stone sill catching sky light
      const sill = new THREE.Mesh(
        new THREE.BoxGeometry(WALL_THICK + 0.04, 0.08, WIN_OUTER_HALF_W * 2.04),
        windowSplayMat
      );
      sill.position.set(-WALL_THICK * 0.44, 0.02, 0);
      sill.rotation.z = -0.22;
      sill.receiveShadow = true;
      winGroup.add(sill);

      // Slim angled stone jambs framing (never blocking) the glass opening
      for (const sSide of [-1, 1]) {
        const jamb = new THREE.Mesh(new THREE.BoxGeometry(WALL_THICK * 0.82, WIN_RECT_H + 0.02, 0.055), windowSplayMat);
        jamb.position.set(-WALL_THICK * 0.42, WIN_RECT_H * 0.5 + 0.02, sSide * (WIN_OUTER_HALF_W - 0.01));
        jamb.rotation.y = sSide * 0.08;
        jamb.receiveShadow = true;
        winGroup.add(jamb);
      }

      // Molded pointed-arch hood molding around inner room opening + sculpted Gothic keystone closing the apex cleanly
      const hoodPts = makePointedArchPoints(WIN_OUTER_HALF_W + 0.025, WIN_RECT_H, WIN_ARCH_H + 0.03, 16)
        .map((p) => new THREE.Vector3(0.015, p.y, p.x));
      const hoodMesh = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(hoodPts), 36, 0.044, 10, false), trimStoneMat);
      hoodMesh.castShadow = true;
      winGroup.add(hoodMesh);

      const keystone = new THREE.Mesh(new RoundedBoxGeometry(0.11, 0.12, 0.10, 2, 0.012), trimStoneMat);
      keystone.position.set(0.015, WIN_ARCH_H + 0.025, 0);
      keystone.castShadow = true;
      winGroup.add(keystone);

      // Thick joined Gothic stone tracery (mullion, twin sub-arches embedded into outer jambs, sculpted oculus, iron saddle bars)
      const traceryX = -WALL_THICK * 0.68;
      const mullion = new THREE.Mesh(new RoundedBoxGeometry(0.072, 1.24, 0.058, 2, 0.008), trimStoneMat);
      mullion.position.set(traceryX, 0.64, 0);
      mullion.castShadow = true;
      winGroup.add(mullion);

      // Outer sub-arch feet extend cleanly into the stone jambs (subZ=±0.235, halfW=0.235 -> reaches ±0.47 outer jamb & 0.0 mullion)
      for (const subZ of [-0.235, 0.235]) {
        const subArchPts = makePointedArchPoints(0.235, 0.06, 0.30, 10)
          .map((p) => new THREE.Vector3(traceryX, 0.94 + p.y, subZ + p.x));
        const subArch = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(subArchPts), 18, 0.029, 8, false), trimStoneMat);
        subArch.castShadow = true;
        winGroup.add(subArch);
      }

      const oculus = new THREE.Mesh(new THREE.TorusGeometry(0.112, 0.028, 10, 22), trimStoneMat);
      oculus.rotation.y = Math.PI / 2;
      oculus.position.set(traceryX, 1.37, 0);
      winGroup.add(oculus);

      // Horizontal wrought-iron saddle bars bracing the medieval leaded glass
      for (const barY of [0.36, 0.69, 1.00]) {
        const sBar = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, WIN_OUTER_HALF_W * 1.98, 6), wroughtIronMat);
        sBar.rotation.x = Math.PI / 2;
        sBar.position.set(traceryX - 0.032, barY, 0);
        winGroup.add(sBar);
      }

      // Recessed DoubleSide diamond-leaded glass pane directly behind tracery
      const pane = new THREE.Mesh(glassGeo, windowGlassMat);
      pane.position.set(traceryX - 0.045, 0.02, 0);
      pane.rotation.y = Math.PI / 2;
      winGroup.add(pane);

      chapelGroup.add(winGroup);
    }
  }



  // --- 6. Volumetric Sun / Moon Shafts & Mullion-Projected Floor Pools ---
  const shaftUniforms = {
    uColor: { value: new THREE.Color('#7ca8e6') },
    uOpacity: { value: 0.14 },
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
        float softEdge = pow(abs(dot(normalize(vNormalV), V)), 1.90);
        float along = smoothstep(0.0, 0.38, vUv.y) * smoothstep(1.0, 0.72, vUv.y);
        float dust = 0.88 + 0.12 * sin(vUv.y * 18.0 - uTime * 0.45 + vUv.x * 9.0);
        float a = softEdge * along * dust * uOpacity;
        gl_FragColor = vec4(uColor * a, a);
      }
    `
  });

  const lightShaftGroup = new THREE.Group();
  chapelGroup.add(lightShaftGroup);

  const floorPatchUniforms = {
    uColor: { value: new THREE.Color('#8cb5ea') },
    uOpacity: { value: 0.13 }
  };

  const floorPatchMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: floorPatchUniforms,
    vertexShader: /* glsl */`
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */`
      uniform vec3 uColor;
      uniform float uOpacity;
      varying vec2 vUv;
      void main() {
        if (uOpacity < 0.002) discard;
        vec2 p = vUv * 2.0 - 1.0;
        float archLimit = 0.92 - 0.58 * pow(abs(p.y), 1.45);
        float maskX = smoothstep(-0.98, -0.52, p.x) * (1.0 - smoothstep(archLimit - 0.35, archLimit, p.x));
        float maskY = 1.0 - smoothstep(0.62, 0.96, abs(p.y));
        float mullionShadow = smoothstep(0.03, 0.11, abs(p.y));
        float d1 = abs(fract((vUv.x * 5.0 + vUv.y * 5.0)) - 0.5);
        float d2 = abs(fract((vUv.x * 5.0 - vUv.y * 5.0)) - 0.5);
        float leadGrid = mix(0.76, 1.0, 1.0 - smoothstep(0.41, 0.47, max(d1, d2)));
        float a = maskX * maskY * (0.28 + 0.72 * mullionShadow) * leadGrid * uOpacity;
        gl_FragColor = vec4(uColor * a, a);
      }
    `
  });

  const shaftItems = [];
  const shaftGeo = new THREE.CylinderGeometry(0.24, 0.62, 4.4, 18, 1, true);
  const patchGeo = new THREE.PlaneGeometry(1.45, 0.84);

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

  function updateLightShaftsGeometry(slantAngleRad, activeSideSign = -1) {
    const winY = 1.92;
    const up = new THREE.Vector3(0, 1, 0);

    for (const item of shaftItems) {
      const sign = item.sideSign;
      const isActiveSide = (sign === activeSideSign);
      item.beam.visible = isActiveSide;
      item.patch.visible = isActiveSide;

      const winX = sign * (ROOM_HALF_W - 0.04);
      const dx = -sign * Math.cos(slantAngleRad);
      const dy = -Math.sin(slantAngleRad);
      const dir = new THREE.Vector3(dx, dy, 0.0).normalize();

      const start = new THREE.Vector3(winX, winY, item.zWin);
      const mid = start.clone().addScaledVector(dir, 4.4 * 0.45);
      item.beam.position.copy(mid);
      item.beam.quaternion.setFromUnitVectors(up, dir.clone().negate());

      const tFloor = (0.015 - start.y) / dir.y;
      const hitX = THREE.MathUtils.clamp(start.x + dir.x * tFloor, -ROOM_HALF_W + 0.65, ROOM_HALF_W - 0.65);
      // Keep innermost window's floor light pool cleanly in front of the altar step (never intersecting the step)
      const hitZ = (item.zWin < -3.8) ? Math.max(start.z, ALTAR_Z + 1.82) : start.z;
      item.patch.position.set(hitX, 0.014, hitZ);
      item.patch.rotation.z = sign < 0 ? 0 : Math.PI;
      if (item.zWin < -3.8) {
        item.beam.position.z = item.zWin + 0.32;
      }
    }
  }

  // --- 6b. Drifting 3D Atmospheric Dust Motes ---
  const dustCount = 360;
  const dustPositions = new Float32Array(dustCount * 3);
  const dustSeeds = new Float32Array(dustCount * 3);
  for (let i = 0; i < dustCount; i++) {
    const isAltarZone = i < 150;
    dustPositions[i * 3] = isAltarZone
      ? (Math.random() - 0.5) * 3.4
      : (Math.random() - 0.5) * (ROOM_HALF_W * 1.75);
    dustPositions[i * 3 + 1] = isAltarZone
      ? 0.9 + Math.random() * 2.2
      : 0.4 + Math.random() * 3.7;
    dustPositions[i * 3 + 2] = isAltarZone
      ? ALTAR_Z + (Math.random() - 0.35) * 3.0
      : (ROOM_BACK_Z + 0.6) + Math.random() * (ROOM_LEN - 1.2);
    dustSeeds[i * 3] = Math.random() * 6.2831;
    dustSeeds[i * 3 + 1] = 0.55 + Math.random() * 1.15;
    dustSeeds[i * 3 + 2] = 0.6 + Math.random() * 0.9;
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3));
  dustGeo.setAttribute('aSeed', new THREE.BufferAttribute(dustSeeds, 3));

  const dustUniforms = {
    uTime: { value: 0 },
    uShaftColor: { value: new THREE.Color('#7ca8e6') },
    uShaftStrength: { value: 0.5 },
    uCandleGlow: { value: 0.95 },
    uAltarPos: { value: new THREE.Vector3(0, ALTAR_TOP_Y + 0.72, ALTAR_Z + 0.22) }
  };

  const dustMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: dustUniforms,
    vertexShader: /* glsl */`
      attribute vec3 aSeed;
      uniform float uTime;
      uniform vec3 uAltarPos;
      uniform float uShaftStrength;
      uniform float uCandleGlow;
      varying float vAlpha;
      varying float vWarmMix;
      void main() {
        vec3 p = position;
        float t = uTime * 0.22 * aSeed.y + aSeed.x;
        p.x += sin(t * 1.1 + aSeed.x) * 0.20;
        p.y += mod(uTime * 0.032 * aSeed.y + aSeed.x, 1.3) - 0.65;
        p.z += cos(t * 0.9 + aSeed.x * 1.7) * 0.20;

        float dCandle = length(p - uAltarPos);
        float candleVis = exp(-dCandle * 0.85) * uCandleGlow;
        float shaftVis = smoothstep(0.3, 1.3, p.y) * (1.0 - smoothstep(2.9, 4.0, p.y)) * uShaftStrength * 0.40;
        float twinkle = 0.68 + 0.32 * sin(uTime * 1.8 * aSeed.z + aSeed.x * 3.0);

        vWarmMix = clamp(candleVis / max(0.001, candleVis + shaftVis), 0.0, 1.0);
        vAlpha = clamp((candleVis * 0.46 + shaftVis * 0.40) * twinkle, 0.0, 0.50);

        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_PointSize = clamp((14.0 * aSeed.z) / max(0.8, -mv.z), 1.5, 5.8);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */`
      uniform vec3 uShaftColor;
      varying float vAlpha;
      varying float vWarmMix;
      void main() {
        if (vAlpha < 0.01) discard;
        vec2 c = gl_PointCoord - 0.5;
        float r2 = dot(c, c);
        if (r2 > 0.25) discard;
        float soft = pow(1.0 - r2 * 4.0, 2.0);
        vec3 col = mix(uShaftColor, vec3(1.0, 0.78, 0.42), vWarmMix);
        gl_FragColor = vec4(col * soft * vAlpha, soft * vAlpha);
      }
    `
  });

  const dustPoints = new THREE.Points(dustGeo, dustMat);
  chapelGroup.add(dustPoints);

  // --- 7. Deeply Recessed Pointed-Arch Oak Doors with 3D Wrought-Iron Hardware ---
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

    // Recessed door reveal shadow rim (0.14 m deep stone surround protruding into room)
    const surroundShape = new THREE.Shape();
    const sPts = makePointedArchPoints(hw + 0.16, rectH, topH + 0.18, 14);
    surroundShape.moveTo(sPts[0].x, sPts[0].y);
    for (let i = 1; i < sPts.length; i++) surroundShape.lineTo(sPts[i].x, sPts[i].y);
    surroundShape.closePath();
    const surroundHole = new THREE.Path();
    surroundHole.moveTo(dPts[0].x, dPts[0].y);
    for (let i = 1; i < dPts.length; i++) surroundHole.lineTo(dPts[i].x, dPts[i].y);
    surroundHole.closePath();
    surroundShape.holes.push(surroundHole);

    const surroundGeo = new THREE.ExtrudeGeometry(surroundShape, { depth: 0.16, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015, bevelSegments: 2 });
    applyPlanarUVs(surroundGeo, 0.5, 0.5);
    const surroundMesh = new THREE.Mesh(surroundGeo, trimStoneMat);
    surroundMesh.position.z = -0.02;
    surroundMesh.castShadow = true;
    surroundMesh.receiveShadow = true;
    g.add(surroundMesh);

    // Oak plank door recessed inside the deep stone surround
    const doorGeo = new THREE.ExtrudeGeometry(doorShape, { depth: 0.07, bevelEnabled: true, bevelThickness: 0.010, bevelSize: 0.010, bevelSegments: 2 });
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
    doorMesh.position.z = -0.02;
    doorMesh.receiveShadow = true;
    doorMesh.castShadow = true;
    g.add(doorMesh);

    // Outer stepped stone hood archivolt
    const archPts = makePointedArchPoints(hw + 0.18, rectH, topH + 0.20, 14)
      .map((p) => new THREE.Vector3(p.x, p.y, 0.14));
    const archMesh = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(archPts), 30, 0.055, 8, false), carvedDarkStoneMat);
    archMesh.castShadow = true;
    g.add(archMesh);

    // Heavy beveled carved limestone threshold slab grounding the doorway
    const threshold = new THREE.Mesh(new RoundedBoxGeometry(width + 0.38, 0.048, 0.26, 2, 0.008), carvedDarkStoneMat);
    threshold.position.set(0, 0.024, 0.06);
    threshold.receiveShadow = true;
    g.add(threshold);

    // Bounded vertical oak plank grooves (cleanly above the 0.048m stone threshold, never clipping baseboard)
    const plankCount = width > 1.2 ? 6 : 4;
    const grooveMat = new THREE.MeshStandardMaterial({ color: '#1b1008', roughness: 0.94, metalness: 0.02 });
    const minGrooveY = 0.052;
    for (let pi = 1; pi < plankCount; pi++) {
      const px = -hw + (width * pi) / plankCount;
      const tArch = Math.min(1, Math.abs(px) / hw);
      const maxY = rectH + (topH - rectH) * Math.pow(Math.max(0, 1 - tArch), 0.78) - 0.04;
      const gH = Math.max(0.1, maxY - minGrooveY);
      const groove = new THREE.Mesh(new THREE.BoxGeometry(0.012, gH, 0.009), grooveMat);
      groove.position.set(px, minGrooveY + gH * 0.5, 0.057);
      g.add(groove);
    }

    // Raised beveled center astragal meeting stile on double entrance door
    if (width > 1.2) {
      const astragalH = topH - 0.08;
      const astragal = new THREE.Mesh(new RoundedBoxGeometry(0.044, astragalH, 0.022, 2, 0.005), darkWoodMat);
      astragal.position.set(0, 0.048 + astragalH * 0.5, 0.064);
      astragal.castShadow = true;
      g.add(astragal);
    }

    // Forged wrought-iron strap hinges with vertical hinge-pin barrels, hammered rivets & gothic split-scroll tips
    const forgedIronMat = new THREE.MeshStandardMaterial({ color: '#272522', roughness: 0.42, metalness: 0.86 });
    const hingeYs = [rectH * 0.26, rectH * 0.76];
    const studGeo = new THREE.SphereGeometry(0.011, 7, 6);
    for (const hy of hingeYs) {
      // Hinge pin barrel at left jamb
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.095, 10), forgedIronMat);
      barrel.position.set(-hw + 0.018, hy, 0.068);
      g.add(barrel);

      const strapLen = width * 0.64;
      const strapX = -hw + 0.02 + strapLen * 0.5;
      const strap = new THREE.Mesh(new RoundedBoxGeometry(strapLen, 0.048, 0.016, 2, 0.004), forgedIronMat);
      strap.position.set(strapX, hy, 0.063);
      strap.castShadow = true;
      g.add(strap);

      for (let si = 0; si < 5; si++) {
        const sx = -hw + 0.08 + (strapLen * 0.82 * si) / 4;
        const stud = new THREE.Mesh(studGeo, forgedIronMat);
        stud.scale.set(1.0, 1.0, 0.55);
        stud.position.set(sx, hy, 0.072);
        g.add(stud);
      }

      // Split Gothic C-scroll iron flourish at strap tip
      const tipX = -hw + 0.02 + strapLen;
      for (const sDir of [-1, 1]) {
        const scroll = new THREE.Mesh(new THREE.TorusGeometry(0.032, 0.0085, 7, 14, Math.PI * 1.15), forgedIronMat);
        scroll.position.set(tipX + 0.012, hy + sDir * 0.030, 0.064);
        scroll.rotation.z = sDir > 0 ? -0.35 : Math.PI - 0.35;
        g.add(scroll);
      }
      const finialTip = new THREE.Mesh(new THREE.OctahedronGeometry(0.020, 0), forgedIronMat);
      finialTip.scale.set(1.5, 0.85, 0.45);
      finialTip.position.set(tipX + 0.045, hy, 0.064);
      g.add(finialTip);
    }

    // Forged Gothic escutcheon plate & heavy iron drop-ring handle
    const plate = new THREE.Mesh(new RoundedBoxGeometry(0.092, 0.22, 0.016, 2, 0.006), forgedIronMat);
    plate.position.set(hw * 0.58, rectH * 0.50, 0.063);
    g.add(plate);
    const bossRing = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.026, 0.018, 12), forgedIronMat);
    bossRing.rotation.x = Math.PI / 2;
    bossRing.position.set(hw * 0.58, rectH * 0.51, 0.074);
    g.add(bossRing);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.062, 0.012, 10, 20), forgedIronMat);
    ring.position.set(hw * 0.58, rectH * 0.46, 0.088);
    g.add(ring);

    chapelGroup.add(g);
  }

  // Main entrance door (back wall, facing into chapel) & sacristy door (right of altar)
  buildGothicOakDoor(1.56, 1.92, 2.74, 0, ROOM_ENTRY_Z - 0.02, Math.PI);
  buildGothicOakDoor(0.88, 1.48, 2.12, 1.96, ROOM_BACK_Z + 0.02, 0);

  // --- 8. Period-Accurate Aged Oak Furniture (2 Rows per Side + Subtle Organic Placement) ---
  // Worn satin-polished oak seat material (decades of liturgical use catch soft highlights)
  const pewSeatMat = darkWoodMat.clone();
  pewSeatMat.roughness = 0.64;
  pewSeatMat.color = new THREE.Color('#ad825a');

  function createMedievalBench(len = 1.42) {
    const g = new THREE.Group();

    // Double-plank beveled oak seat with authentic 5mm center plank seam
    for (const sz of [-0.095, 0.095]) {
      const plank = new THREE.Mesh(new RoundedBoxGeometry(len, 0.046, 0.182, 3, 0.009), pewSeatMat);
      plank.position.set(0, 0.445, sz);
      plank.castShadow = true;
      plank.receiveShadow = true;
      g.add(plank);
    }

    // Gothic chamfered oak end-standards rising slightly to form authentic abbey bench ends
    const legShape = new THREE.Shape();
    legShape.moveTo(-0.20, 0);
    legShape.lineTo(-0.075, 0);
    legShape.quadraticCurveTo(0, 0.12, 0.075, 0);
    legShape.lineTo(0.20, 0);
    legShape.lineTo(0.185, 0.44);
    legShape.lineTo(0.185, 0.72);
    legShape.quadraticCurveTo(0.15, 0.79, 0.09, 0.78);
    legShape.lineTo(0.06, 0.44);
    legShape.lineTo(-0.185, 0.44);
    legShape.closePath();
    const legGeo = new THREE.ExtrudeGeometry(legShape, { depth: 0.054, bevelEnabled: true, bevelThickness: 0.007, bevelSize: 0.007, bevelSegments: 2 });
    legGeo.rotateY(Math.PI / 2);
    applyPlanarUVs(legGeo, 1.1, 1.1);

    for (const lx of [-len * 0.42, len * 0.42]) {
      const leg = new THREE.Mesh(legGeo, darkWoodMat);
      leg.position.set(lx - 0.027, 0, 0);
      leg.castShadow = true;
      leg.receiveShadow = true;
      g.add(leg);

      // Angled timber knee braces supporting the seat
      const brace = new THREE.Mesh(new RoundedBoxGeometry(0.036, 0.17, 0.036, 2, 0.004), darkWoodMat);
      brace.position.set(lx - Math.sign(lx) * 0.085, 0.355, 0);
      brace.rotation.z = Math.sign(lx) * 0.68;
      g.add(brace);

      // Protruding pegged mortise-and-tenon wooden wedge outside each standard
      const wedge = new THREE.Mesh(new RoundedBoxGeometry(0.022, 0.088, 0.022, 2, 0.003), reredosTrimWoodMat);
      wedge.position.set(lx + Math.sign(lx) * 0.048, 0.17, 0);
      wedge.rotation.z = Math.sign(lx) * 0.12;
      g.add(wedge);
    }

    // Through-tenon lower oak stretcher extending past the standards
    const stretcher = new THREE.Mesh(new RoundedBoxGeometry(len * 0.96, 0.058, 0.038, 2, 0.006), darkWoodMat);
    stretcher.position.set(0, 0.17, 0);
    stretcher.castShadow = true;
    stretcher.receiveShadow = true;
    g.add(stretcher);

    // Molded under-seat apron rail
    const apron = new THREE.Mesh(new RoundedBoxGeometry(len * 0.84, 0.068, 0.032, 2, 0.005), darkWoodMat);
    apron.position.set(0, 0.388, 0);
    g.add(apron);

    // Dignified low chamfered oak backrest rail (faces toward altar at -Z)
    const backRail = new THREE.Mesh(new RoundedBoxGeometry(len * 0.88, 0.145, 0.036, 3, 0.007), pewSeatMat);
    backRail.position.set(0, 0.665, 0.142);
    backRail.rotation.x = -0.10;
    backRail.castShadow = true;
    backRail.receiveShadow = true;
    g.add(backRail);

    return g;
  }

  // Slight organic micro-offsets so benches feel lived-in rather than copy-pasted
  const benchPlacements = [
    { x: -1.68, z: -0.55, rotY: 0.012 },
    { x:  1.67, z: -0.58, rotY: -0.009 },
    { x: -1.66, z:  2.25, rotY: -0.014 },
    { x:  1.69, z:  2.22, rotY: 0.011 }
  ];
  for (const bp of benchPlacements) {
    const bench = createMedievalBench(1.38);
    bench.position.set(bp.x, 0, bp.z);
    bench.rotation.y = bp.rotY;
    chapelGroup.add(bench);
  }

  // Gothic oak prie-dieu kneeler positioned intimately to the left of the altar
  const prieDieu = new THREE.Group();
  const pdBase = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.055, 0.44), darkWoodMat);
  pdBase.position.set(0, 0.028, 0.04);
  pdBase.castShadow = true;
  pdBase.receiveShadow = true;
  prieDieu.add(pdBase);

  const padGeo = new THREE.CylinderGeometry(0.10, 0.11, 0.44, 14);
  padGeo.rotateZ(Math.PI / 2);
  padGeo.scale(1.0, 0.42, 1.0);
  const kneelPad = new THREE.Mesh(padGeo, cushionMat);
  kneelPad.position.set(0, 0.088, 0.14);
  kneelPad.castShadow = true;
  kneelPad.receiveShadow = true;
  prieDieu.add(kneelPad);

  const sideShape = new THREE.Shape();
  sideShape.moveTo(-0.135, 0);
  sideShape.lineTo(0.135, 0);
  sideShape.lineTo(0.135, 0.72);
  sideShape.lineTo(-0.135, 0.72);
  sideShape.closePath();
  const sideCutout = new THREE.Path();
  const scPts = makePointedArchPoints(0.072, 0.34, 0.49, 8);
  sideCutout.moveTo(scPts[0].x, 0.12 + scPts[0].y);
  for (let i = 1; i < scPts.length; i++) sideCutout.lineTo(scPts[i].x, 0.12 + scPts[i].y);
  sideCutout.closePath();
  sideShape.holes.push(sideCutout);

  const pdSideGeo = new THREE.ExtrudeGeometry(sideShape, { depth: 0.036, bevelEnabled: true, bevelThickness: 0.005, bevelSize: 0.005, bevelSegments: 2 });
  pdSideGeo.rotateY(Math.PI / 2);
  applyPlanarUVs(pdSideGeo, 1.2, 1.2);
  for (const sx of [-0.22, 0.184]) {
    const side = new THREE.Mesh(pdSideGeo, darkWoodMat);
    side.position.set(sx, 0.05, -0.05);
    side.castShadow = true;
    side.receiveShadow = true;
    prieDieu.add(side);
  }

  const frontPanel = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.55, 0.028), darkWoodMat);
  frontPanel.position.set(0, 0.355, -0.165);
  frontPanel.castShadow = true;
  prieDieu.add(frontPanel);

  const restTop = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.036, 0.29), darkWoodMat);
  restTop.position.set(0, 0.77, -0.05);
  restTop.rotation.x = 0.18;
  restTop.castShadow = true;
  restTop.receiveShadow = true;
  prieDieu.add(restTop);

  const bookLip = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.022, 0.018), darkWoodMat);
  bookLip.position.set(0, 0.76, 0.088);
  prieDieu.add(bookLip);

  // Open leather-bound Prayer Book / Breviary with cream pages & crimson silk ribbon bookmark
  const prayerBook = new THREE.Group();
  {
    const bookGroup = prayerBook;
    bookGroup.position.set(0.01, 0.794, -0.045);
    bookGroup.rotation.x = 0.18;
    bookGroup.rotation.y = -0.05;

    const leatherMat = new THREE.MeshStandardMaterial({ color: '#3b1c12', roughness: 0.72, metalness: 0.06 });
    const pageCanvas = document.createElement('canvas');
    pageCanvas.width = 256;
    pageCanvas.height = 256;
    const pCtx = pageCanvas.getContext('2d');
    pCtx.fillStyle = '#efe6d0';
    pCtx.fillRect(0, 0, 256, 256);
    // Subtle Latin rubrication & text lines
    pCtx.fillStyle = '#8b2420';
    pCtx.fillRect(24, 24, 96, 6);
    pCtx.fillRect(142, 24, 88, 6);
    pCtx.fillStyle = 'rgba(42, 32, 24, 0.58)';
    for (let li = 0; li < 18; li++) {
      const ly = 42 + li * 10;
      pCtx.fillRect(24, ly, 92 + ((li * 13) % 10), 2.5);
      pCtx.fillRect(142, ly, 86 + ((li * 7) % 12), 2.5);
    }
    const pageTex = new THREE.CanvasTexture(pageCanvas);
    pageTex.colorSpace = THREE.SRGBColorSpace;
    const pageMat = new THREE.MeshStandardMaterial({ map: pageTex, roughness: 0.90, metalness: 0.0 });
    const ribbonMat = new THREE.MeshStandardMaterial({ color: '#8f161e', roughness: 0.65, metalness: 0.04 });

    for (const side of [-1, 1]) {
      const cover = new THREE.Mesh(new THREE.BoxGeometry(0.145, 0.006, 0.195), leatherMat);
      cover.position.set(side * 0.074, 0.002, 0);
      cover.rotation.z = -side * 0.06;
      cover.castShadow = true;
      bookGroup.add(cover);

      const pageBlock = new THREE.Mesh(new THREE.BoxGeometry(0.134, 0.015, 0.184), pageMat);
      pageBlock.position.set(side * 0.070, 0.012, 0);
      pageBlock.rotation.z = -side * 0.08;
      pageBlock.receiveShadow = true;
      bookGroup.add(pageBlock);
    }
    const spine = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.010, 0.196), leatherMat);
    spine.position.set(0, 0.003, 0);
    bookGroup.add(spine);

    const ribbonTop = new THREE.Mesh(new THREE.BoxGeometry(0.010, 0.003, 0.125), ribbonMat);
    ribbonTop.position.set(0.032, 0.022, 0.042);
    ribbonTop.rotation.y = 0.22;
    bookGroup.add(ribbonTop);

    const ribbonDrop = new THREE.Mesh(new THREE.BoxGeometry(0.010, 0.075, 0.003), ribbonMat);
    ribbonDrop.position.set(0.045, -0.015, 0.105);
    ribbonDrop.rotation.x = -0.18;
    bookGroup.add(ribbonDrop);

    prieDieu.add(bookGroup);
  }

  prieDieu.position.set(-1.05, 0, -2.95);
  prieDieu.rotation.y = 0.22;
  chapelGroup.add(prieDieu);



  // --- 9. Molded 4-Pillar Stone Altar & Deeply Shadowed Gothic Triptych Reredos ---
  const altarGroup = new THREE.Group();
  altarGroup.position.set(0, 0, ALTAR_Z);
  chapelGroup.add(altarGroup);

  const stepMain = new THREE.Mesh(new RoundedBoxGeometry(3.12, 0.13, 1.72, 3, 0.012), trimStoneMat);
  stepMain.position.y = 0.065;
  stepMain.receiveShadow = true;
  stepMain.castShadow = true;
  altarGroup.add(stepMain);

  const stepLip = new THREE.Mesh(new RoundedBoxGeometry(3.18, 0.032, 1.78, 3, 0.008), carvedDarkStoneMat);
  stepLip.position.y = 0.132;
  stepLip.receiveShadow = true;
  altarGroup.add(stepLip);

  function createAltarColumn(cx, cz) {
    const cg = new THREE.Group();
    cg.position.set(cx, 0.145, cz);

    const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.27, 0.10, 0.27), carvedDarkStoneMat);
    plinth.position.y = 0.05;
    plinth.receiveShadow = true;
    cg.add(plinth);

    const torusBase = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.13, 0.06, 12), carvedDarkStoneMat);
    torusBase.position.y = 0.13;
    cg.add(torusBase);

    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.102, 0.44, 18), carvedDarkStoneMat);
    shaft.position.y = 0.38;
    shaft.castShadow = true;
    shaft.receiveShadow = true;
    cg.add(shaft);

    const capBell = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.10, 0.10, 12), carvedDarkStoneMat);
    capBell.position.y = 0.64;
    cg.add(capBell);

    const capAbacus = new THREE.Mesh(new THREE.BoxGeometry(0.29, 0.055, 0.29), carvedDarkStoneMat);
    capAbacus.position.y = 0.705;
    cg.add(capAbacus);

    altarGroup.add(cg);
  }

  for (const cx of [-0.96, 0.96]) {
    for (const cz of [-0.25, 0.25]) {
      createAltarColumn(cx, cz);
    }
  }

  const altarSubBack = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.72, 0.14), nicheBackStoneMat);
  altarSubBack.position.set(0, 0.145 + 0.36, -0.34);
  altarSubBack.receiveShadow = true;
  altarSubBack.castShadow = true;
  altarGroup.add(altarSubBack);

  const mensaUnder = new THREE.Mesh(new RoundedBoxGeometry(2.38, 0.045, 0.96, 3, 0.009), carvedDarkStoneMat);
  mensaUnder.position.set(0, ALTAR_TOP_Y - 0.088, 0);
  mensaUnder.castShadow = false;
  mensaUnder.receiveShadow = true;
  altarGroup.add(mensaUnder);

  const mensaTop = new THREE.Mesh(new RoundedBoxGeometry(2.54, 0.068, 1.10, 3, 0.011), trimStoneMat);
  mensaTop.position.set(0, ALTAR_TOP_Y - 0.034, 0);
  mensaTop.castShadow = false;
  mensaTop.receiveShadow = true;
  altarGroup.add(mensaTop);

  // Subtle lived-in beeswax drip stains on the stone mensa around both candlesticks
  {
    const waxCanvas = document.createElement('canvas');
    waxCanvas.width = 256;
    waxCanvas.height = 256;
    const wCtx = waxCanvas.getContext('2d');
    const rg = wCtx.createRadialGradient(128, 128, 22, 128, 128, 118);
    rg.addColorStop(0.0, 'rgba(218, 192, 134, 0.34)');
    rg.addColorStop(0.45, 'rgba(208, 180, 122, 0.18)');
    rg.addColorStop(0.78, 'rgba(196, 168, 112, 0.06)');
    rg.addColorStop(1.0, 'rgba(196, 168, 112, 0.0)');
    wCtx.fillStyle = rg;
    wCtx.fillRect(0, 0, 256, 256);
    // Scattered tiny solidified beeswax droplets
    const drops = [
      [88, 152, 9], [166, 146, 7], [148, 86, 11], [104, 88, 6],
      [174, 114, 5], [78, 118, 8], [134, 174, 6], [116, 164, 5]
    ];
    for (const [dx, dy, dr] of drops) {
      const dg = wCtx.createRadialGradient(dx, dy, 1, dx, dy, dr);
      dg.addColorStop(0, 'rgba(232, 210, 158, 0.42)');
      dg.addColorStop(0.7, 'rgba(218, 192, 136, 0.20)');
      dg.addColorStop(1, 'rgba(218, 192, 136, 0.0)');
      wCtx.fillStyle = dg;
      wCtx.beginPath();
      wCtx.arc(dx, dy, dr, 0, Math.PI * 2);
      wCtx.fill();
    }
    const waxStainTex = new THREE.CanvasTexture(waxCanvas);
    waxStainTex.colorSpace = THREE.SRGBColorSpace;
    const waxStainMat = new THREE.MeshStandardMaterial({
      map: waxStainTex,
      transparent: true,
      opacity: 0.72,
      roughness: 0.36,
      metalness: 0.02,
      depthWrite: false
    });
    for (const sx of [-CHAPEL_DIMS.CANDLE_X, CHAPEL_DIMS.CANDLE_X]) {
      const stain = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.32), waxStainMat);
      stain.rotation.x = -Math.PI / 2;
      stain.rotation.z = sx < 0 ? 0.3 : -0.9;
      stain.position.set(sx, ALTAR_TOP_Y + 0.0014, 0.22);
      stain.receiveShadow = true;
      altarGroup.add(stain);
    }
  }

  // --- White Rose Bouquet in Antique Brass Altar Vase (centered before the Madonna) ---
  const roseBouquetGroup = new THREE.Group();
  roseBouquetGroup.position.set(0, ALTAR_TOP_Y, 0.25);
  altarGroup.add(roseBouquetGroup);

  {
    const procBouquet = new THREE.Group();
    roseBouquetGroup.add(procBouquet);

    // Turned liturgical antique brass altar vase (height 0.145 m)
    const vasePts = [
      new THREE.Vector2(0.001, 0.000),
      new THREE.Vector2(0.044, 0.000),
      new THREE.Vector2(0.046, 0.006),
      new THREE.Vector2(0.036, 0.015),
      new THREE.Vector2(0.022, 0.026),
      new THREE.Vector2(0.025, 0.034),
      new THREE.Vector2(0.039, 0.056),
      new THREE.Vector2(0.047, 0.082),
      new THREE.Vector2(0.044, 0.104),
      new THREE.Vector2(0.030, 0.124),
      new THREE.Vector2(0.038, 0.139),
      new THREE.Vector2(0.044, 0.145),
      new THREE.Vector2(0.040, 0.145),
      new THREE.Vector2(0.026, 0.126),
      new THREE.Vector2(0.026, 0.085)
    ];
    const vaseGeo = new THREE.LatheGeometry(vasePts, 36);
    vaseGeo.computeVertexNormals();
    const vase = new THREE.Mesh(vaseGeo, brassMat);
    vase.castShadow = false;
    vase.receiveShadow = true;
    procBouquet.add(vase);

    // Creamy ivory-white rose petal materials (outer slightly creamier, inner warmer heart)
    const outerPetalMat = new THREE.MeshStandardMaterial({
      color: '#f2eadc',
      roughness: 0.54,
      metalness: 0.02,
      emissive: new THREE.Color('#1d150a'),
      emissiveIntensity: 0.05,
      side: THREE.DoubleSide
    });
    const innerPetalMat = new THREE.MeshStandardMaterial({
      color: '#faf4e6',
      roughness: 0.48,
      metalness: 0.02,
      emissive: new THREE.Color('#24190a'),
      emissiveIntensity: 0.07,
      side: THREE.DoubleSide
    });
    const stemMat = new THREE.MeshStandardMaterial({ color: '#2b3b24', roughness: 0.80, metalness: 0.02 });
    const leafMat = new THREE.MeshStandardMaterial({
      color: '#2d3f25',
      roughness: 0.66,
      metalness: 0.02,
      side: THREE.DoubleSide
    });

    // Reusable cupped & ruffled organic rose petal geometry
    function createRosePetalGeo(w, h, cupDepth, curlOut) {
      const geo = new THREE.PlaneGeometry(w, h, 6, 6);
      const pos = geo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        let x = pos.getX(i);
        let y = pos.getY(i) + h * 0.5; // pivot at bottom base
        const u = x / (w * 0.5); // -1..1
        const v = THREE.MathUtils.clamp(y / h, 0.0, 1.0); // clamped to prevent Float32 negative -> Math.pow NaN
        // Taper into organic heart/teardrop rose petal silhouette
        const widthProfile = Math.sin(Math.pow(v, 0.72) * Math.PI) * (0.82 + 0.24 * v);
        x *= Math.max(0.14, widthProfile);
        // Cup inward along X, curl gently outward near top lip
        const cupZ = -(1.0 - u * u) * cupDepth * Math.sin(v * Math.PI);
        const lipCurl = Math.pow(Math.max(0, v - 0.52) / 0.48, 2.0) * curlOut;
        const ruffle = Math.sin(u * 4.2 + v * 2.5) * 0.0012 * v;
        pos.setXYZ(i, x, y, cupZ + lipCurl + ruffle);
      }
      geo.computeVertexNormals();
      return geo;
    }

    const innerPetalGeo = createRosePetalGeo(0.022, 0.024, 0.008, 0.003);
    const midPetalGeo = createRosePetalGeo(0.030, 0.031, 0.010, 0.007);
    const outerPetalGeo = createRosePetalGeo(0.036, 0.034, 0.009, 0.012);

    // Reusable curved rose leaf geometry
    const leafShape = new THREE.Shape();
    leafShape.moveTo(0, 0);
    leafShape.quadraticCurveTo(0.015, 0.016, 0.011, 0.034);
    leafShape.quadraticCurveTo(0.004, 0.044, 0, 0.048);
    leafShape.quadraticCurveTo(-0.004, 0.044, -0.011, 0.034);
    leafShape.quadraticCurveTo(-0.015, 0.016, 0, 0);
    const leafGeo = new THREE.ShapeGeometry(leafShape, 6);
    const lPos = leafGeo.attributes.position;
    for (let i = 0; i < lPos.count; i++) {
      const lx = lPos.getX(i);
      const ly = lPos.getY(i);
      const arch = -Math.pow(ly / 0.048, 2.0) * 0.010 + Math.abs(lx) * 0.18;
      lPos.setZ(i, arch);
    }
    leafGeo.computeVertexNormals();

    function buildRoseHead(scale = 1.0, seed = 0) {
      const rg = new THREE.Group();
      const goldenAngle = 2.39996;
      // Calyx / green receptacle base
      const calyx = new THREE.Mesh(new THREE.ConeGeometry(0.0085, 0.014, 7), stemMat);
      calyx.rotation.x = Math.PI;
      calyx.position.y = -0.004;
      rg.add(calyx);

      // 3 tiers: 5 inner bud petals, 6 mid-cup petals, 6 outer flared petals (17 petals per rose)
      for (let i = 0; i < 5; i++) {
        const p = new THREE.Mesh(innerPetalGeo, innerPetalMat);
        const ang = i * goldenAngle + seed;
        const piv = new THREE.Group();
        piv.rotation.y = ang;
        p.position.z = 0.0035;
        p.rotation.x = -0.18 - i * 0.03;
        piv.add(p);
        rg.add(piv);
      }
      for (let i = 0; i < 6; i++) {
        const p = new THREE.Mesh(midPetalGeo, innerPetalMat);
        const ang = (i + 5) * goldenAngle + seed;
        const piv = new THREE.Group();
        piv.rotation.y = ang;
        p.position.z = 0.0075;
        p.rotation.x = 0.24 + (i % 3) * 0.06;
        piv.add(p);
        rg.add(piv);
      }
      for (let i = 0; i < 6; i++) {
        const p = new THREE.Mesh(outerPetalGeo, outerPetalMat);
        const ang = (i + 11) * goldenAngle + seed;
        const piv = new THREE.Group();
        piv.rotation.y = ang;
        p.position.z = 0.011;
        p.rotation.x = 0.56 + (i % 2) * 0.12;
        piv.add(p);
        rg.add(piv);
      }
      rg.scale.setScalar(scale);
      return rg;
    }

    // 7 organically arranged creamy white roses arching naturally out of the brass vase
    const roseSpecs = [
      { tip: [0.000, 0.258, 0.006], tilt: [0.20, 0.0, 0.00], sc: 1.05, seed: 0.2 },
      { tip: [-0.048, 0.232, 0.032], tilt: [0.42, 0.3, 0.28], sc: 0.96, seed: 1.4 },
      { tip: [0.050, 0.235, 0.028], tilt: [0.38, -0.3, -0.26], sc: 0.98, seed: 2.7 },
      { tip: [-0.036, 0.214, -0.028], tilt: [-0.28, 0.4, 0.22], sc: 0.90, seed: 3.9 },
      { tip: [0.038, 0.218, -0.026], tilt: [-0.24, -0.4, -0.24], sc: 0.92, seed: 5.1 },
      { tip: [-0.072, 0.194, 0.014], tilt: [0.34, 0.5, 0.52], sc: 0.88, seed: 0.9 },
      { tip: [0.070, 0.196, 0.018], tilt: [0.36, -0.5, -0.50], sc: 0.88, seed: 4.3 }
    ];

    for (const sp of roseSpecs) {
      const basePt = new THREE.Vector3(sp.tip[0] * 0.12, 0.095, sp.tip[2] * 0.12);
      const midPt = new THREE.Vector3(sp.tip[0] * 0.55, (0.145 + sp.tip[1]) * 0.5, sp.tip[2] * 0.55);
      const tipPt = new THREE.Vector3(sp.tip[0], sp.tip[1], sp.tip[2]);
      const stemCurve = new THREE.CatmullRomCurve3([basePt, midPt, tipPt]);
      const stemMesh = new THREE.Mesh(new THREE.TubeGeometry(stemCurve, 10, 0.0022, 6, false), stemMat);
      procBouquet.add(stemMesh);

      const rose = buildRoseHead(sp.sc, sp.seed);
      rose.position.copy(tipPt);
      rose.rotation.set(sp.tilt[0], sp.tilt[1], sp.tilt[2]);
      procBouquet.add(rose);
    }

    // Lush dark-sage rose leaves spilling gently around the vase rim
    for (let li = 0; li < 11; li++) {
      const ang = (li / 11) * Math.PI * 2 + 0.25;
      const leaf = new THREE.Mesh(leafGeo, leafMat);
      const rRim = 0.034 + (li % 2) * 0.010;
      const yRim = 0.148 + (li % 3) * 0.016;
      leaf.position.set(Math.cos(ang) * rRim, yRim, Math.sin(ang) * rRim);
      leaf.rotation.order = 'YXZ';
      leaf.rotation.y = Math.atan2(Math.cos(ang), Math.sin(ang));
      leaf.rotation.x = 0.88 + (li % 3) * 0.14;
      leaf.scale.setScalar(0.88 + (li % 2) * 0.22);
      procBouquet.add(leaf);
    }

    // Optional automatic upgrade slot: if assets/roses.glb is ever added, swap seamlessly
    const roseLoader = new GLTFLoader();
    roseLoader.load('./assets/roses.glb', (gltf) => {
      const m = gltf.scene;
      const box = new THREE.Box3().setFromObject(m);
      const sz = box.getSize(new THREE.Vector3());
      const sc = 0.27 / Math.max(0.001, sz.y);
      m.scale.setScalar(sc);
      const sb = new THREE.Box3().setFromObject(m);
      const ctr = sb.getCenter(new THREE.Vector3());
      m.position.set(-ctr.x, -sb.min.y, -ctr.z);
      procBouquet.visible = false;
      roseBouquetGroup.add(m);
    }, undefined, () => {});
  }

  // Minimalist antique brass candle snuffer resting quietly at the right corner of the stone altar mensa
  {
    const snuffer = new THREE.Group();
    snuffer.position.set(1.04, ALTAR_TOP_Y + 0.009, 0.30);
    snuffer.rotation.y = -0.58;
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.0035, 0.0045, 0.21, 8), brassMat);
    handle.rotation.z = Math.PI / 2;
    handle.castShadow = true;
    snuffer.add(handle);
    const bell = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.036, 12, 1, true), brassMat);
    bell.position.set(-0.115, 0.004, 0);
    bell.rotation.z = Math.PI * 0.38;
    bell.castShadow = true;
    snuffer.add(bell);
    const pommel = new THREE.Mesh(new THREE.SphereGeometry(0.007, 8, 8), brassMat);
    pommel.position.set(0.108, 0, 0);
    snuffer.add(pommel);
    altarGroup.add(snuffer);
  }



  // Ornate Carved Gothic Reredos with deeper, shadowed niche recesses
  const reredosGroup = new THREE.Group();
  reredosGroup.position.set(0, ALTAR_TOP_Y, -0.40);
  altarGroup.add(reredosGroup);

  const plinth = new THREE.Mesh(new RoundedBoxGeometry(2.44, 0.22, 0.28, 3, 0.008), reredosWoodMat);
  plinth.position.y = 0.11;
  plinth.castShadow = false;
  plinth.receiveShadow = true;
  reredosGroup.add(plinth);

  const plinthCornice = new THREE.Mesh(new RoundedBoxGeometry(2.50, 0.045, 0.32, 3, 0.007), reredosTrimWoodMat);
  plinthCornice.position.y = 0.23;
  reredosGroup.add(plinthCornice);

  // Smooth carved Gothic walnut medallions with recessed backing & subtle cross tracery
  const medRingGeo = new THREE.TorusGeometry(0.050, 0.011, 10, 22);
  const medDiscGeo = new THREE.CylinderGeometry(0.044, 0.044, 0.008, 18);
  medDiscGeo.rotateX(Math.PI / 2);
  const medBarH = new THREE.BoxGeometry(0.058, 0.010, 0.012);
  const medBarV = new THREE.BoxGeometry(0.010, 0.058, 0.012);
  for (const fx of [-1.02, -0.85, -0.68, -0.51, 0.51, 0.68, 0.85, 1.02]) {
    const disc = new THREE.Mesh(medDiscGeo, reredosBackWoodMat);
    disc.position.set(fx, 0.11, 0.141);
    reredosGroup.add(disc);
    const ring = new THREE.Mesh(medRingGeo, reredosTrimWoodMat);
    ring.position.set(fx, 0.11, 0.146);
    reredosGroup.add(ring);
    const barH = new THREE.Mesh(medBarH, reredosWoodMat);
    barH.position.set(fx, 0.11, 0.145);
    reredosGroup.add(barH);
    const barV = new THREE.Mesh(medBarV, reredosWoodMat);
    barV.position.set(fx, 0.11, 0.145);
    reredosGroup.add(barV);
  }

  // Deeply recessed dark walnut niche backscreen (castShadow: false prevents artificial rectangular shadow box on rear wall)
  const backBoard = new THREE.Mesh(new THREE.BoxGeometry(2.36, 2.34, 0.12), reredosBackWoodMat);
  backBoard.position.set(0, 0.24 + 1.17, -0.10);
  backBoard.castShadow = false;
  backBoard.receiveShadow = true;
  reredosGroup.add(backBoard);

  // Buttressed dark carved walnut Gothic piers
  const pierXs = [-1.15, -0.385, 0.385, 1.15];
  for (let i = 0; i < pierXs.length; i++) {
    const px = pierXs[i];
    const isCenterPair = (i === 1 || i === 2);
    const pierH = isCenterPair ? 2.54 : 2.24;

    const pier = new THREE.Mesh(new RoundedBoxGeometry(0.11, pierH, 0.26, 2, 0.007), reredosWoodMat);
    pier.position.set(px, 0.24 + pierH * 0.5, 0.01);
    pier.castShadow = isCenterPair;
    pier.receiveShadow = true;
    reredosGroup.add(pier);

    const colShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.035, pierH * 0.86, 10), reredosTrimWoodMat);
    colShaft.position.set(px, 0.24 + pierH * 0.43, 0.14);
    reredosGroup.add(colShaft);

    const spireH = isCenterPair ? 0.62 : 0.48;
    const spire = new THREE.Mesh(new THREE.ConeGeometry(0.068, spireH, 6), reredosWoodMat);
    spire.position.set(px, 0.24 + pierH + spireH * 0.5, 0.03);
    spire.castShadow = true;
    reredosGroup.add(spire);

    const finial = new THREE.Mesh(new THREE.OctahedronGeometry(0.034, 0), reredosWoodMat);
    finial.position.set(px, 0.24 + pierH + spireH + 0.03, 0.03);
    reredosGroup.add(finial);
  }

  function buildGothicCanopy(centerX, width, springY, archTopY, gableApexY) {
    const hw = width * 0.5;

    // Overhanging walnut canopy soffit roof casting real shadow into the niche
    const roof = new THREE.Mesh(new THREE.BoxGeometry(width, 0.06, 0.24), reredosTrimWoodMat);
    roof.position.set(centerX, archTopY + 0.02, 0.02);
    roof.castShadow = true;
    reredosGroup.add(roof);

    const archPts = makePointedArchPoints(hw, 0.0, archTopY - springY, 12)
      .map((p) => new THREE.Vector3(centerX + p.x, springY + p.y, 0.12));
    const archMesh = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(archPts), 24, 0.034, 8, false), reredosWoodMat);
    archMesh.castShadow = true;
    reredosGroup.add(archMesh);

    for (const s of [-1, 1]) {
      const startPt = new THREE.Vector3(centerX + s * (hw + 0.02), springY + 0.08, 0.135);
      const endPt = new THREE.Vector3(centerX, gableApexY, 0.135);
      const slopeMold = new THREE.Mesh(new THREE.TubeGeometry(new THREE.LineCurve3(startPt, endPt), 8, 0.030, 6, false), reredosWoodMat);
      slopeMold.castShadow = true;
      reredosGroup.add(slopeMold);

      for (let k = 1; k <= 4; k++) {
        const t = k / 5;
        const cp = new THREE.Vector3().lerpVectors(startPt, endPt, t);
        const crocket = new THREE.Mesh(new THREE.DodecahedronGeometry(0.025, 0), reredosWoodMat);
        crocket.position.set(cp.x + s * 0.024, cp.y + 0.030, cp.z);
        reredosGroup.add(crocket);
      }
    }

    const tympY = (archTopY + gableApexY) * 0.5 - 0.04;
    const trefoil = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.015, 8, 18), reredosTrimWoodMat);
    trefoil.position.set(centerX, tympY, 0.09);
    reredosGroup.add(trefoil);

    const finialStem = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.024, 0.16, 6), reredosWoodMat);
    finialStem.position.set(centerX, gableApexY + 0.08, 0.135);
    reredosGroup.add(finialStem);
    const finialTop = new THREE.Mesh(new THREE.OctahedronGeometry(0.044, 0), reredosWoodMat);
    finialTop.position.set(centerX, gableApexY + 0.18, 0.135);
    reredosGroup.add(finialTop);
  }

  buildGothicCanopy(-0.768, 0.66, 1.56, 1.94, 2.48);
  buildGothicCanopy(0.0, 0.66, 1.80, 2.24, 2.88);
  buildGothicCanopy(0.768, 0.66, 1.56, 1.94, 2.48);

  // Left niche aged gold-leaf icon (matte/satin gold without mirror-like glare hotspots)
  const goldMaps = createHammeredGoldMaps();
  const iconFrame = new THREE.Mesh(
    new THREE.BoxGeometry(0.56, 0.72, 0.04),
    new THREE.MeshStandardMaterial({
      color: '#7d5d28',
      metalness: 0.65,
      roughness: 0.58,
      bumpMap: goldMaps.bumpMap,
      bumpScale: 0.008
    })
  );
  iconFrame.position.set(-0.768, 0.99, -0.01);
  iconFrame.castShadow = true;
  reredosGroup.add(iconFrame);

  const iconArt = new THREE.Mesh(
    new THREE.PlaneGeometry(0.48, 0.64),
    new THREE.MeshPhysicalMaterial({
      map: createPanelTexture('icon'),
      metalness: 0.56,
      roughness: 1.0,
      roughnessMap: goldMaps.roughnessMap,
      bumpMap: goldMaps.bumpMap,
      bumpScale: 0.006,
      clearcoat: 0.0
    })
  );
  iconArt.position.set(-0.768, 0.99, 0.012);
  reredosGroup.add(iconArt);

  // Center niche dark walnut pedestal sized cleanly for the sculpted Gothic Madonna plinth
  const statuePedestal = new THREE.Mesh(new RoundedBoxGeometry(0.58, 0.085, 0.38, 3, 0.008), reredosTrimWoodMat);
  statuePedestal.position.set(0, 0.252, 0.14);
  statuePedestal.receiveShadow = true;
  reredosGroup.add(statuePedestal);

  const statuePedCap = new THREE.Mesh(new RoundedBoxGeometry(0.61, 0.022, 0.41, 3, 0.005), reredosWoodMat);
  statuePedCap.position.set(0, 0.296, 0.14);
  statuePedCap.receiveShadow = true;
  reredosGroup.add(statuePedCap);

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
  statueRobe.position.set(0, 0.89, 0.03);
  statueRobe.castShadow = true;
  statueRobe.receiveShadow = true;
  reredosGroup.add(statueRobe);

  const statueHead = new THREE.Mesh(new THREE.SphereGeometry(0.095, 24, 20), statueMat);
  statueHead.position.set(0, 1.58, 0.03);
  statueHead.castShadow = true;
  reredosGroup.add(statueHead);

  // Right niche: Annunciation panel
  const annunFrame = new THREE.Mesh(
    new THREE.BoxGeometry(0.56, 0.72, 0.04),
    new THREE.MeshStandardMaterial({ color: '#7a5226', roughness: 0.50, metalness: 0.20 })
  );
  annunFrame.position.set(0.768, 0.99, -0.01);
  annunFrame.castShadow = true;
  reredosGroup.add(annunFrame);

  const annunArt = new THREE.Mesh(
    new THREE.PlaneGeometry(0.48, 0.64),
    new THREE.MeshPhysicalMaterial({
      map: createPanelTexture('annunciation'),
      roughness: 0.62,
      metalness: 0.04,
      clearcoat: 0.0
    })
  );
  annunArt.position.set(0.768, 0.99, 0.012);
  reredosGroup.add(annunArt);

  // Optional 1.80m human scale reference
  const scaleRefGroup = new THREE.Group();
  scaleRefGroup.visible = false;
  scene.add(scaleRefGroup);

  const bodyWire = new THREE.Mesh(
    new THREE.CylinderGeometry(0.13, 0.15, 1.54, 14),
    new THREE.MeshBasicMaterial({ color: '#7cc6fe', wireframe: true, transparent: true, opacity: 0.45 })
  );
  bodyWire.position.set(-0.95, 0.77, -2.1);
  scaleRefGroup.add(bodyWire);

  const headWire = new THREE.Mesh(
    new THREE.SphereGeometry(0.105, 14, 10),
    new THREE.MeshBasicMaterial({ color: '#7cc6fe', wireframe: true, transparent: true, opacity: 0.55 })
  );
  headWire.position.set(-0.95, 1.69, -2.1);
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
    artMesh.position.z = 0.014;

    frameMesh.geometry.dispose();
    frameMesh.geometry = new THREE.BoxGeometry(w + border, h + border, 0.046);
    frameMesh.position.y = OPTICAL_CENTER_Y;
    frameMesh.position.z = -0.012;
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
    annunArt.material.roughness = 0.64;
    annunArt.material.metalness = 0.04;
    annunArt.material.needsUpdate = true;
  }, undefined, () => {});

  const gltfLoader = new GLTFLoader();
  gltfLoader.load('./assets/statue.glb', (gltf) => {
    const model = gltf.scene;
    const box = new THREE.Box3().setFromObject(model);
    const size = box.getSize(new THREE.Vector3());
    const scale = 1.30 / Math.max(0.001, size.y);
    model.scale.setScalar(scale);
    const scaledBox = new THREE.Box3().setFromObject(model);
    const center = scaledBox.getCenter(new THREE.Vector3());
    // Seat flush atop pedestal (y=0.30) and clear of the reredos backBoard front face (z=-0.04)
    const targetZ = Math.max(0.06 - center.z, -0.028 - scaledBox.min.z);
    model.position.set(-center.x, 0.30 - scaledBox.min.y, targetZ);
    model.traverse((n) => {
      if (n.isMesh) {
        // Repair mixed inside-out winding PER CONNECTED COMPONENT so robe, head, arms, neck & halo are ALL outward-facing
        const geo = n.geometry;
        if (geo && geo.attributes && geo.attributes.position && geo.index) {
          const pos = geo.attributes.position;
          const idx = geo.index;
          const nVerts = pos.count;
          const adj = Array.from({ length: nVerts }, () => []);
          for (let i = 0; i < idx.count; i += 3) {
            const a = idx.getX(i), b = idx.getX(i + 1), c = idx.getX(i + 2);
            adj[a].push(b, c);
            adj[b].push(a, c);
            adj[c].push(a, b);
          }
          const compOf = new Int32Array(nVerts).fill(-1);
          let compCount = 0;
          const queue = new Int32Array(nVerts);
          for (let v = 0; v < nVerts; v++) {
            if (compOf[v] !== -1) continue;
            const cid = compCount++;
            let qh = 0, qt = 0;
            queue[qt++] = v;
            compOf[v] = cid;
            while (qh < qt) {
              const u = queue[qh++];
              const nbrs = adj[u];
              for (let k = 0; k < nbrs.length; k++) {
                const w = nbrs[k];
                if (compOf[w] === -1) {
                  compOf[w] = cid;
                  queue[qt++] = w;
                }
              }
            }
          }
          const compVol = new Float64Array(compCount);
          const v0 = new THREE.Vector3();
          const v1 = new THREE.Vector3();
          const v2 = new THREE.Vector3();
          const cross = new THREE.Vector3();
          for (let i = 0; i < idx.count; i += 3) {
            const a = idx.getX(i), b = idx.getX(i + 1), c = idx.getX(i + 2);
            v0.fromBufferAttribute(pos, a);
            v1.fromBufferAttribute(pos, b);
            v2.fromBufferAttribute(pos, c);
            cross.crossVectors(v1, v2);
            compVol[compOf[a]] += v0.dot(cross) / 6.0;
          }
          let flippedAny = false;
          for (let i = 0; i < idx.count; i += 3) {
            const a = idx.getX(i);
            if (compVol[compOf[a]] < 0) {
              const b = idx.getX(i + 1);
              const c = idx.getX(i + 2);
              idx.setX(i + 1, c);
              idx.setX(i + 2, b);
              flippedAny = true;
            }
          }
          if (flippedAny) {
            idx.needsUpdate = true;
          }
          geo.computeVertexNormals();
        }
        n.castShadow = true;
        n.receiveShadow = true;
        if (n.material) {
          n.material.color = new THREE.Color('#c2b8a8');
          n.material.side = THREE.FrontSide;
          n.material.roughness = 0.92;
          n.material.metalness = 0.02;
          n.material.normalScale = new THREE.Vector2(0.42, 0.42);
          if (n.geometry && n.geometry.attributes && n.geometry.attributes.color) {
            n.material.vertexColors = true;
          }
          if (n.geometry && n.geometry.attributes && n.geometry.attributes.uv) {
            loadPBRMaterialSet('carved_limestone', n.material, (rep) => createCarvedLimestonePBR(rep), [2.2, 3.2], { useAlbedo: false });
          }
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
    floorPatchUniforms,
    dustUniforms,
    dustPoints,
    prayerBook,
    scaleRefGroup,
    updateLightShaftsGeometry
  };
}
