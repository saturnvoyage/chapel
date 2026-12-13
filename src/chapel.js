import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as THREE from 'three';
import {
  createAshlarTextures,
  createHammeredGoldMaps,
  createPanelTexture,
  createOakDoorTexture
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

export function buildChapel(scene) {
  const { ROOM_HALF_W, ROOM_BACK_Z, ROOM_ENTRY_Z, SPRING_Y, APEX_Y, ALTAR_Z, ALTAR_TOP_Y } = CHAPEL_DIMS;

  const wallAshlar = createAshlarTextures('#8d806c', 4, 8, 1.0);
  wallAshlar.map.repeat.set(5.5, 2.0);
  wallAshlar.bumpMap.repeat.set(5.5, 2.0);

  const floorAshlar = createAshlarTextures('#62594d', 4, 4, 1.15);
  floorAshlar.map.repeat.set(5.2, 11.0);
  floorAshlar.bumpMap.repeat.set(5.2, 11.0);

  const vaultAshlar = createAshlarTextures('#827563', 5, 7, 0.9);
  vaultAshlar.map.repeat.set(4.5, 8.0);
  vaultAshlar.bumpMap.repeat.set(4.5, 8.0);

  const wallMat = new THREE.MeshStandardMaterial({
    map: wallAshlar.map,
    bumpMap: wallAshlar.bumpMap,
    bumpScale: 0.02,
    roughness: 0.88,
    metalness: 0.02
  });

  const vaultMat = new THREE.MeshStandardMaterial({
    map: vaultAshlar.map,
    bumpMap: vaultAshlar.bumpMap,
    bumpScale: 0.018,
    roughness: 0.90,
    metalness: 0.02,
    side: THREE.DoubleSide
  });

  const trimStoneMat = new THREE.MeshStandardMaterial({
    color: '#c9bca5',
    bumpMap: wallAshlar.bumpMap,
    bumpScale: 0.010,
    roughness: 0.78,
    metalness: 0.02
  });

  const floorMat = new THREE.MeshStandardMaterial({
    map: floorAshlar.map,
    bumpMap: floorAshlar.bumpMap,
    bumpScale: 0.024,
    roughness: 0.80,
    metalness: 0.04
  });

  const darkWoodMat = new THREE.MeshStandardMaterial({
    color: '#3c2517',
    roughness: 0.62,
    metalness: 0.05
  });

  const oakDoorMat = new THREE.MeshStandardMaterial({
    map: createOakDoorTexture(),
    roughness: 0.68,
    metalness: 0.14
  });

  const brassMat = new THREE.MeshStandardMaterial({
    color: '#c89a42',
    roughness: 0.28,
    metalness: 0.92
  });

  // Stage 3: Carved limestone statue with fine bump for chiaroscuro drapery
  const statueMat = new THREE.MeshStandardMaterial({
    color: '#d4c9b4',
    bumpMap: wallAshlar.bumpMap,
    bumpScale: 0.006,
    roughness: 0.74,
    metalness: 0.02
  });

  const chapelGroup = new THREE.Group();
  scene.add(chapelGroup);

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(8.4, 20.4), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  chapelGroup.add(floor);

  const altarEndWall = new THREE.Mesh(new THREE.BoxGeometry(8.6, APEX_Y + 0.4, 0.30), wallMat);
  altarEndWall.position.set(0, (APEX_Y + 0.4) * 0.5, ROOM_BACK_Z - 0.15);
  altarEndWall.receiveShadow = true;
  chapelGroup.add(altarEndWall);

  const entryEndWall = new THREE.Mesh(new THREE.BoxGeometry(8.6, APEX_Y + 0.4, 0.30), wallMat);
  entryEndWall.position.set(0, (APEX_Y + 0.4) * 0.5, ROOM_ENTRY_Z + 0.15);
  entryEndWall.receiveShadow = true;
  chapelGroup.add(entryEndWall);

  const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.30, SPRING_Y + 0.25, 20.6), wallMat);
  leftWall.position.set(-ROOM_HALF_W - 0.15, (SPRING_Y + 0.25) * 0.5, 0);
  leftWall.receiveShadow = true;
  chapelGroup.add(leftWall);

  const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.30, SPRING_Y + 0.25, 20.6), wallMat);
  rightWall.position.set(ROOM_HALF_W + 0.15, (SPRING_Y + 0.25) * 0.5, 0);
  rightWall.receiveShadow = true;
  chapelGroup.add(rightWall);

  // Gothic pointed ribbed vault (4 bays)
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
  const vaultMesh = new THREE.Mesh(vGeo, vaultMat);
  vaultMesh.receiveShadow = true;
  chapelGroup.add(vaultMesh);

  const bayZs = [-9.6, -4.8, 0.0, 4.8, 9.6];
  for (const zb of bayZs) {
    for (const sx of [-ROOM_HALF_W + 0.14, ROOM_HALF_W - 0.14]) {
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, SPRING_Y, 16), trimStoneMat);
      shaft.position.set(sx, SPRING_Y * 0.5, zb);
      shaft.castShadow = true;
      shaft.receiveShadow = true;
      chapelGroup.add(shaft);

      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.12, 0.18, 16), trimStoneMat);
      cap.position.set(sx, SPRING_Y - 0.08, zb);
      chapelGroup.add(cap);
    }

    const ribPts = [];
    for (let i = 0; i <= 28; i++) {
      const s = (i / 28) * 2 - 1;
      const x = s * (ROOM_HALF_W - 0.05);
      const y = SPRING_Y + (APEX_Y - SPRING_Y - 0.05) * Math.pow(1 - Math.pow(Math.abs(s), 1.45), 0.72);
      ribPts.push(new THREE.Vector3(x, y, zb));
    }
    chapelGroup.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ribPts), 32, 0.085, 8, false), trimStoneMat));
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
    chapelGroup.add(new THREE.Mesh(new THREE.TubeGeometry(diagA, 26, 0.062, 8, false), trimStoneMat));
    chapelGroup.add(new THREE.Mesh(new THREE.TubeGeometry(diagB, 26, 0.062, 8, false), trimStoneMat));

    const boss = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.13, 0.11, 14), trimStoneMat);
    boss.position.set(0, APEX_Y - 0.07, zMid);
    chapelGroup.add(boss);
  }

  // Leaded diamond-lattice windows + raindrop streaks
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
        vec2 p = vec2(vUv.x * 6.0, vUv.y * 14.0);
        float d1 = abs(fract(p.x + p.y) - 0.5);
        float d2 = abs(fract(p.x - p.y) - 0.5);
        float lead = 1.0 - smoothstep(0.43, 0.47, max(d1, d2));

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
        vec3 glassCol = uSkyColor * uBrightness * grad + vec3(0.45, 0.55, 0.70) * streak * (0.18 + uBrightness * 0.8);
        vec3 finalCol = mix(vec3(0.03, 0.03, 0.035), glassCol, lead);
        gl_FragColor = vec4(finalCol, 1.0);
      }
    `
  });

  const WINDOW_ZS = [-7.2, -2.4, 2.4, 7.2];
  for (const xSide of [-ROOM_HALF_W + 0.03, ROOM_HALF_W - 0.03]) {
    for (const zWin of WINDOW_ZS) {
      const frame = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.85, 0.72), trimStoneMat);
      frame.position.set(xSide, 2.02, zWin);
      chapelGroup.add(frame);

      const pane = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 1.66), windowGlassMat);
      pane.position.set(xSide + (xSide < 0 ? 0.075 : -0.075), 2.02, zWin);
      pane.rotation.y = xSide < 0 ? Math.PI / 2 : -Math.PI / 2;
      chapelGroup.add(pane);
    }
  }

  // Volumetric sun / moon shafts & floor patches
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

  // Symmetric volumetric shafts & floor light patches on BOTH left (-1) and right (+1) walls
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
      const winX = sign * (ROOM_HALF_W - 0.06);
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

  // Oak pointed-arch entrance door
  const doorGroup = new THREE.Group();
  doorGroup.position.set(0, 0, ROOM_ENTRY_Z - 0.02);
  chapelGroup.add(doorGroup);

  const doorShape = new THREE.Shape();
  const hw = 0.86;
  const rectH = 2.05;
  const topH = 2.95;
  doorShape.moveTo(-hw, 0);
  doorShape.lineTo(hw, 0);
  doorShape.lineTo(hw, rectH);
  doorShape.quadraticCurveTo(hw * 0.72, topH - 0.20, 0, topH);
  doorShape.quadraticCurveTo(-hw * 0.72, topH - 0.20, -hw, rectH);
  doorShape.closePath();

  const doorGeo = new THREE.ExtrudeGeometry(doorShape, { depth: 0.08, bevelEnabled: false });
  doorGeo.computeBoundingBox();
  const bb = doorGeo.boundingBox;
  const uvAttr = doorGeo.attributes.uv;
  for (let i = 0; i < uvAttr.count; i++) {
    const px = doorGeo.attributes.position.getX(i);
    const py = doorGeo.attributes.position.getY(i);
    uvAttr.setXY(i, (px - bb.min.x) / (bb.max.x - bb.min.x), (py - bb.min.y) / (bb.max.y - bb.min.y));
  }
  const doorMesh = new THREE.Mesh(doorGeo, oakDoorMat);
  doorMesh.position.z = -0.05;
  doorMesh.receiveShadow = true;
  doorGroup.add(doorMesh);

  const archCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-hw - 0.08, 0, -0.04),
    new THREE.Vector3(-hw - 0.08, rectH, -0.04),
    new THREE.Vector3(0, topH + 0.09, -0.04),
    new THREE.Vector3(hw + 0.08, rectH, -0.04),
    new THREE.Vector3(hw + 0.08, 0, -0.04)
  ]);
  doorGroup.add(new THREE.Mesh(new THREE.TubeGeometry(archCurve, 34, 0.11, 8, false), trimStoneMat));

  // Benches & prie-dieu kneeler
  function createOakBench(len = 1.65) {
    const g = new THREE.Group();
    const seat = new THREE.Mesh(new THREE.BoxGeometry(len, 0.048, 0.40), darkWoodMat);
    seat.position.y = 0.44;
    seat.castShadow = true;
    seat.receiveShadow = true;
    g.add(seat);
    const back = new THREE.Mesh(new THREE.BoxGeometry(len, 0.44, 0.048), darkWoodMat);
    back.position.set(0, 0.68, -0.18);
    back.castShadow = true;
    g.add(back);
    for (const lx of [-len * 0.44, len * 0.44]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.44, 0.36), darkWoodMat);
      leg.position.set(lx, 0.22, 0);
      leg.castShadow = true;
      g.add(leg);
    }
    return g;
  }

  for (const zRow of [-1.2, 1.4, 4.0]) {
    const bL = createOakBench(1.65);
    bL.position.set(-2.05, 0, zRow);
    chapelGroup.add(bL);
    const bR = createOakBench(1.65);
    bR.position.set(2.05, 0, zRow);
    chapelGroup.add(bR);
  }

  const prieDieu = new THREE.Group();
  const kneelPad = new THREE.Mesh(
    new THREE.BoxGeometry(0.48, 0.06, 0.22),
    new THREE.MeshStandardMaterial({ color: '#4d3523', roughness: 0.85 })
  );
  kneelPad.position.set(0, 0.12, 0.14);
  prieDieu.add(kneelPad);
  const restTop = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.036, 0.26), darkWoodMat);
  restTop.position.set(0, 0.74, -0.05);
  restTop.rotation.x = 0.14;
  restTop.castShadow = true;
  prieDieu.add(restTop);
  for (const sx of [-0.22, 0.22]) {
    const side = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.74, 0.38), darkWoodMat);
    side.position.set(sx, 0.37, 0.02);
    side.castShadow = true;
    prieDieu.add(side);
  }
  prieDieu.position.set(-1.32, 0, -5.15);
  prieDieu.rotation.y = 0.16;
  chapelGroup.add(prieDieu);

  // Stone altar & raised three-niche reredos
  const altarGroup = new THREE.Group();
  altarGroup.position.set(0, 0, ALTAR_Z);
  chapelGroup.add(altarGroup);

  const step = new THREE.Mesh(new THREE.BoxGeometry(3.20, 0.14, 1.75), trimStoneMat);
  step.position.y = 0.07;
  step.receiveShadow = true;
  altarGroup.add(step);

  for (const cx of [-0.95, 0.95]) {
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.12, 0.74, 20), trimStoneMat);
    pillar.position.set(cx, 0.14 + 0.37, 0.05);
    pillar.castShadow = true;
    pillar.receiveShadow = true;
    altarGroup.add(pillar);
  }
  const altarBackSupport = new THREE.Mesh(new THREE.BoxGeometry(2.10, 0.74, 0.22), trimStoneMat);
  altarBackSupport.position.set(0, 0.14 + 0.37, -0.32);
  altarBackSupport.castShadow = true;
  altarGroup.add(altarBackSupport);

  const altarSlab = new THREE.Mesh(new THREE.BoxGeometry(2.50, 0.09, 1.06), trimStoneMat);
  altarSlab.position.set(0, 0.14 + 0.74 + 0.045, 0);
  altarSlab.castShadow = true;
  altarSlab.receiveShadow = true;
  altarGroup.add(altarSlab);

  const reredosGroup = new THREE.Group();
  reredosGroup.position.set(0, ALTAR_TOP_Y, -0.40);
  altarGroup.add(reredosGroup);

  const plinth = new THREE.Mesh(new THREE.BoxGeometry(2.44, 0.16, 0.26), trimStoneMat);
  plinth.position.y = 0.08;
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  reredosGroup.add(plinth);

  const backBoard = new THREE.Mesh(new THREE.BoxGeometry(2.34, 2.75, 0.11), trimStoneMat);
  backBoard.position.set(0, 0.16 + 1.375, -0.05);
  backBoard.castShadow = true;
  backBoard.receiveShadow = true;
  reredosGroup.add(backBoard);

  for (const px of [-1.15, -0.385, 0.385, 1.15]) {
    const col = new THREE.Mesh(new THREE.BoxGeometry(0.09, 2.90, 0.16), trimStoneMat);
    col.position.set(px, 0.16 + 1.45, 0.01);
    col.castShadow = true;
    reredosGroup.add(col);
  }

  const crown = new THREE.Mesh(new THREE.BoxGeometry(2.42, 0.10, 0.20), trimStoneMat);
  crown.position.set(0, 2.98, 0.01);
  reredosGroup.add(crown);

  for (const [px, h] of [[-0.768, 0.48], [0, 0.72], [0.768, 0.48]]) {
    const spire = new THREE.Mesh(new THREE.ConeGeometry(0.16, h, 4), trimStoneMat);
    spire.position.set(px, 3.04 + h * 0.5, 0.02);
    spire.rotation.y = Math.PI / 4;
    reredosGroup.add(spire);
  }

  // Stage 3: Left niche hammered gold-leaf icon (responds to swaying candlelight)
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
  iconFrame.position.set(-0.768, 0.96, 0.03);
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
  iconArt.position.set(-0.768, 0.96, 0.052);
  reredosGroup.add(iconArt);

  // Stage 3: Center niche sculpted statue with fluted drapery folds
  const statuePedestal = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.14, 0.22), trimStoneMat);
  statuePedestal.position.set(0, 0.23, 0.04);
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

  // Right niche: Fra Angelico Annunciation
  const annunFrame = new THREE.Mesh(
    new THREE.BoxGeometry(0.56, 0.72, 0.04),
    new THREE.MeshStandardMaterial({ color: '#7a5226', roughness: 0.50, metalness: 0.20 })
  );
  annunFrame.position.set(0.768, 0.96, 0.03);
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
  annunArt.position.set(0.768, 0.96, 0.052);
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


  // 阶段四：公版高清画作（assets/icon.webp, assets/annunciation.webp）与高解析度雕像（assets/statue.glb）在线对齐加载
  const OPTICAL_CENTER_Y = 0.99; // 与中龛 1.38m 雕像（0.30 -> 1.68m）视觉中线对齐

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
    iconArt.material.map = tex;
    iconArt.material.roughnessMap = null;
    iconArt.material.metalness = 0.34;
    iconArt.material.roughness = 0.44;
    iconArt.material.bumpScale = 0.004;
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
