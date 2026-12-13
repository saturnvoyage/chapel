import * as THREE from 'three';

export function createAshlarTextures(baseHex = '#8d806c', cols = 4, rows = 8, contrast = 1.0) {
  const size = 512;
  const cCanvas = document.createElement('canvas');
  cCanvas.width = cCanvas.height = size;
  const cCtx = cCanvas.getContext('2d');

  const bCanvas = document.createElement('canvas');
  bCanvas.width = bCanvas.height = size;
  const bCtx = bCanvas.getContext('2d');

  const base = new THREE.Color(baseHex);
  cCtx.fillStyle = '#4f463b';
  cCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#383838';
  bCtx.fillRect(0, 0, size, size);

  const cellH = size / rows;
  const cellW = size / cols;
  const mortar = 3;

  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (cellW * 0.5);
    for (let c = -1; c <= cols; c++) {
      const x = c * cellW + offset;
      const y = r * cellH;
      const tint = (Math.random() - 0.5) * 0.12 * contrast;
      const cr = Math.min(255, Math.max(0, Math.round((base.r + tint) * 255)));
      const cg = Math.min(255, Math.max(0, Math.round((base.g + tint * 0.92) * 255)));
      const cb = Math.min(255, Math.max(0, Math.round((base.b + tint * 0.8) * 255)));
      cCtx.fillStyle = `rgb(${cr},${cg},${cb})`;
      cCtx.fillRect(x + mortar * 0.5, y + mortar * 0.5, cellW - mortar, cellH - mortar);

      const bv = Math.round(145 + (Math.random() - 0.5) * 38);
      bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
      bCtx.fillRect(x + mortar * 0.5, y + mortar * 0.5, cellW - mortar, cellH - mortar);
    }
  }

  for (let i = 0; i < 3600; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const s = 0.8 + Math.random() * 2.0;
    const alpha = Math.random() * 0.08;
    cCtx.fillStyle = Math.random() > 0.5 ? `rgba(255,248,232,${alpha})` : `rgba(22,17,12,${alpha})`;
    cCtx.fillRect(x, y, s, s);
  }

  const map = new THREE.CanvasTexture(cCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;

  const bumpMap = new THREE.CanvasTexture(bCanvas);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;

  return { map, bumpMap };
}

// Stage 3: Hammered gold-leaf micro-bump & roughness map for icon halo & background
export function createHammeredGoldMaps() {
  const size = 512;
  const rCanvas = document.createElement('canvas');
  rCanvas.width = rCanvas.height = size;
  const rCtx = rCanvas.getContext('2d');

  const bCanvas = document.createElement('canvas');
  bCanvas.width = bCanvas.height = size;
  const bCtx = bCanvas.getContext('2d');

  // Base roughness ~ 0.24 (62/255) for gilded background
  rCtx.fillStyle = 'rgb(64,64,64)';
  rCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = 'rgb(128,128,128)';
  bCtx.fillRect(0, 0, size, size);

  // Hand-hammered gold dimples & punchwork
  for (let i = 0; i < 2400; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const rad = 2.0 + Math.random() * 7.5;
    const rv = Math.round(46 + Math.random() * 44); // 0.18 - 0.35 roughness
    rCtx.fillStyle = `rgba(${rv},${rv},${rv},0.35)`;
    rCtx.beginPath();
    rCtx.arc(x, y, rad, 0, Math.PI * 2);
    rCtx.fill();

    const bv = Math.round(92 + Math.random() * 72);
    bCtx.fillStyle = `rgba(${bv},${bv},${bv},0.38)`;
    bCtx.beginPath();
    bCtx.arc(x, y, rad, 0, Math.PI * 2);
    bCtx.fill();
  }

  // Painted pigment region (center figure) has higher matte roughness (~0.62)
  rCtx.fillStyle = 'rgb(168,168,168)';
  rCtx.beginPath();
  rCtx.ellipse(236, 330, 124, 185, 0, 0, Math.PI * 2);
  rCtx.fill();

  const roughnessMap = new THREE.CanvasTexture(rCanvas);
  const bumpMap = new THREE.CanvasTexture(bCanvas);
  return { roughnessMap, bumpMap };
}

export function createPanelTexture(kind) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 640;
  const ctx = canvas.getContext('2d');

  if (kind === 'icon') {
    const grad = ctx.createLinearGradient(0, 0, 512, 640);
    grad.addColorStop(0, '#e6be5c');
    grad.addColorStop(0.5, '#cc9b37');
    grad.addColorStop(1, '#9c701d');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 640);

    ctx.strokeStyle = '#6c4412';
    ctx.lineWidth = 14;
    ctx.strokeRect(22, 22, 468, 596);

    // Punched halo ring
    ctx.strokeStyle = 'rgba(255, 240, 184, 0.85)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(236, 224, 78, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#5a1b22';
    ctx.beginPath();
    ctx.ellipse(236, 405, 118, 165, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#c89b6d';
    ctx.beginPath();
    ctx.arc(236, 224, 48, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#b97e38';
    ctx.beginPath();
    ctx.ellipse(308, 412, 54, 82, -0.14, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Fra Angelico Annunciation composition
    ctx.fillStyle = '#dbc7a4';
    ctx.fillRect(0, 0, 512, 640);

    ctx.fillStyle = '#244a8b';
    ctx.fillRect(36, 38, 440, 238);

    ctx.strokeStyle = '#b79a70';
    ctx.lineWidth = 11;
    ctx.strokeRect(36, 38, 440, 564);
    ctx.beginPath();
    ctx.arc(150, 276, 98, Math.PI, 0);
    ctx.arc(362, 276, 98, Math.PI, 0);
    ctx.stroke();

    ctx.fillStyle = '#cab28d';
    ctx.fillRect(247, 272, 18, 326);

    ctx.fillStyle = '#cfa34e';
    ctx.beginPath();
    ctx.moveTo(118, 345);
    ctx.lineTo(66, 286);
    ctx.lineTo(106, 402);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#de8b7c';
    ctx.beginPath();
    ctx.moveTo(112, 535);
    ctx.lineTo(156, 336);
    ctx.lineTo(198, 535);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#e7b997';
    ctx.beginPath();
    ctx.arc(156, 310, 23, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#1e3f79';
    ctx.beginPath();
    ctx.ellipse(358, 456, 54, 84, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e7b997';
    ctx.beginPath();
    ctx.arc(354, 344, 23, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createOakDoorTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 768;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#382214';
  ctx.fillRect(0, 0, 512, 768);

  for (let i = 0; i < 6; i++) {
    const x = i * (512 / 6);
    ctx.fillStyle = i % 2 === 0 ? '#3f2718' : '#341f12';
    ctx.fillRect(x + 2, 0, 512 / 6 - 4, 768);
  }
  ctx.fillStyle = '#1b1a19';
  ctx.fillRect(16, 200, 340, 24);
  ctx.fillRect(16, 560, 340, 24);
  ctx.fillRect(365, 390, 86, 68);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createSmokeTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  g.addColorStop(0, 'rgba(210, 206, 200, 0.42)');
  g.addColorStop(0.5, 'rgba(180, 178, 174, 0.16)');
  g.addColorStop(1, 'rgba(150, 150, 150, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}
