import * as THREE from 'three';

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash2i(ix, iy, period, seed) {
  const x = ((ix % period) + period) % period;
  const y = ((iy % period) + period) % period;
  let n = (x * 374761393 + y * 668265263 + seed * 1442695041) | 0;
  n = (n ^ (n >>> 13)) * 1274126177;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

function tileableValueNoise(u, v, period, seed) {
  const x = u * period;
  const y = v * period;
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const n00 = hash2i(ix, iy, period, seed);
  const n10 = hash2i(ix + 1, iy, period, seed);
  const n01 = hash2i(ix, iy + 1, period, seed);
  const n11 = hash2i(ix + 1, iy + 1, period, seed);
  const nx0 = n00 + (n10 - n00) * sx;
  const nx1 = n01 + (n11 - n01) * sx;
  return nx0 + (nx1 - nx0) * sy;
}

function tileableFbm(u, v, basePeriod = 8, octaves = 4, seed = 17) {
  let sum = 0;
  let amp = 0.5;
  let norm = 0;
  let p = basePeriod;
  for (let o = 0; o < octaves; o++) {
    sum += tileableValueNoise(u, v, p, seed + o * 31) * amp;
    norm += amp;
    amp *= 0.5;
    p *= 2;
  }
  return sum / norm;
}

function finalizeTexture(canvas, { isColor = false, repeat = [1, 1], isAO = false } = {}) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat[0], repeat[1]);
  tex.anisotropy = 8;
  if (isAO) tex.channel = 0;
  return tex;
}

function heightToNormalCanvas(heightData, size, strength = 2.6) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(size, size);
  const data = img.data;

  for (let y = 0; y < size; y++) {
    const ym = (y - 1 + size) % size;
    const yp = (y + 1) % size;
    for (let x = 0; x < size; x++) {
      const xm = (x - 1 + size) % size;
      const xp = (x + 1) % size;

      const tl = heightData[ym * size + xm];
      const t  = heightData[ym * size + x];
      const tr = heightData[ym * size + xp];
      const l  = heightData[y * size + xm];
      const r  = heightData[y * size + xp];
      const bl = heightData[yp * size + xm];
      const b  = heightData[yp * size + x];
      const br = heightData[yp * size + xp];

      const dx = (tr + 2 * r + br) - (tl + 2 * l + bl);
      const dy = (bl + 2 * b + br) - (tl + 2 * t + tr);

      let nx = -dx * strength;
      let ny = -dy * strength;
      let nz = 1.0;
      const len = Math.hypot(nx, ny, nz);
      nx /= len;
      ny /= len;
      nz /= len;

      const idx = (y * size + x) * 4;
      data[idx] = Math.round((nx * 0.5 + 0.5) * 255);
      data[idx + 1] = Math.round((-ny * 0.5 + 0.5) * 255);
      data[idx + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}

/**
 * Irregular coursed Cotswold / English Gothic limestone masonry (1024x1024)
 */
export function createStoneWallPBR(repeat = [1, 1], size = 1024) {
  const rand = mulberry32(4109);
  const cCanvas = document.createElement('canvas');
  cCanvas.width = cCanvas.height = size;
  const cCtx = cCanvas.getContext('2d');

  const rCanvas = document.createElement('canvas');
  rCanvas.width = rCanvas.height = size;
  const rCtx = rCanvas.getContext('2d');

  const aoCanvas = document.createElement('canvas');
  aoCanvas.width = aoCanvas.height = size;
  const aoCtx = aoCanvas.getContext('2d');

  const heightData = new Float32Array(size * size);

  // Build irregular course rows
  const rows = 10;
  const rowH = size / rows;
  const blocks = [];
  for (let r = 0; r < rows; r++) {
    const y0 = Math.round(r * rowH);
    const y1 = Math.round((r + 1) * rowH);
    const rowCols = 3 + (r % 2);
    // Generate irregular widths summing to `size`
    const weights = [];
    let sumW = 0;
    for (let c = 0; c < rowCols; c++) {
      const w = 0.65 + rand() * 0.75;
      weights.push(w);
      sumW += w;
    }
    const offset = (r % 2) * (size * 0.18 + rand() * 40);
    let curX = -offset;
    const rowBlocks = [];
    for (let c = 0; c < rowCols * 2; c++) {
      const bw = (weights[c % rowCols] / sumW) * size;
      const paletteShift = rand();
      // Warm buff, pale limestone, ochre-grey, weathered taupe (matches chapel_env.webp)
      const baseR = 148 + (paletteShift - 0.5) * 34 + (rand() - 0.5) * 14;
      const baseG = 134 + (paletteShift - 0.5) * 30 + (rand() - 0.5) * 12;
      const baseB = 112 + (paletteShift - 0.5) * 26 + (rand() - 0.5) * 12;
      const blockHOffset = (rand() - 0.5) * 0.14;
      const roughBase = 202 + Math.round((rand() - 0.5) * 30); // ~0.79 - 0.90
      rowBlocks.push({ x0: curX, x1: curX + bw, y0, y1, baseR, baseG, baseB, blockHOffset, roughBase });
      curX += bw;
      if (curX > size + 64) break;
    }
    blocks.push(rowBlocks);
  }

  // Rasterize stone blocks + noise + mortar
  const cImg = cCtx.createImageData(size, size);
  const rImg = rCtx.createImageData(size, size);
  const aoImg = aoCtx.createImageData(size, size);
  const mortarPx = 5.5;

  for (let y = 0; y < size; y++) {
    const v = y / size;
    const rIdx = Math.min(rows - 1, Math.floor((y / size) * rows));
    const row = blocks[rIdx];
    for (let x = 0; x < size; x++) {
      const u = x / size;
      let blk = row[0];
      for (let k = 0; k < row.length; k++) {
        if (x >= row[k].x0 && x < row[k].x1) {
          blk = row[k];
          break;
        }
      }

      const dLeft = x - blk.x0;
      const dRight = blk.x1 - x;
      const dTop = y - blk.y0;
      const dBot = blk.y1 - y;
      const edgeDist = Math.min(dLeft, dRight, dTop, dBot);

      const nMacro = tileableFbm(u, v, 8, 4, 23);
      const nFine = tileableFbm(u, v, 32, 3, 91);
      const edgeJitter = (nFine - 0.5) * 3.5;
      const bevel = Math.max(0, Math.min(1, (edgeDist - mortarPx + edgeJitter) / 8.0));

      const pit = nFine < 0.28 ? (0.28 - nFine) * 1.4 : 0.0;
      const hVal = bevel * (0.62 + blk.blockHOffset + (nMacro - 0.5) * 0.24 - pit * 0.22);
      heightData[y * size + x] = Math.max(0, Math.min(1, hVal));

      // Color
      const mortarFactor = bevel;
      const grain = (nMacro - 0.5) * 26 + (nFine - 0.5) * 16 - pit * 34;
      const sr = Math.max(0, Math.min(255, blk.baseR + grain));
      const sg = Math.max(0, Math.min(255, blk.baseG + grain * 0.94));
      const sb = Math.max(0, Math.min(255, blk.baseB + grain * 0.84));

      const mr = 64 + (nFine - 0.5) * 14;
      const mg = 57 + (nFine - 0.5) * 12;
      const mb = 48 + (nFine - 0.5) * 10;

      const idx = (y * size + x) * 4;
      cImg.data[idx] = Math.round(mr + (sr - mr) * mortarFactor);
      cImg.data[idx + 1] = Math.round(mg + (sg - mg) * mortarFactor);
      cImg.data[idx + 2] = Math.round(mb + (sb - mb) * mortarFactor);
      cImg.data[idx + 3] = 255;

      const rv = Math.max(170, Math.min(250, Math.round(
        (244 * (1 - mortarFactor)) + ((blk.roughBase + (nMacro - 0.5) * 24 + pit * 30) * mortarFactor)
      )));
      rImg.data[idx] = rImg.data[idx + 1] = rImg.data[idx + 2] = rv;
      rImg.data[idx + 3] = 255;

      const aoVal = Math.max(70, Math.min(255, Math.round(115 + mortarFactor * 135 - pit * 45)));
      aoImg.data[idx] = aoImg.data[idx + 1] = aoImg.data[idx + 2] = aoVal;
      aoImg.data[idx + 3] = 255;
    }
  }

  cCtx.putImageData(cImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);
  aoCtx.putImageData(aoImg, 0, 0);
  const nCanvas = heightToNormalCanvas(heightData, size, 2.8);

  return {
    map: finalizeTexture(cCanvas, { isColor: true, repeat }),
    normalMap: finalizeTexture(nCanvas, { repeat }),
    roughnessMap: finalizeTexture(rCanvas, { repeat }),
    aoMap: finalizeTexture(aoCanvas, { repeat, isAO: true })
  };
}

/**
 * Weathered limestone flagstone floor (1024x1024)
 */
export function createFlagstoneFloorPBR(repeat = [1, 1], size = 1024) {
  const rand = mulberry32(8291);
  const cCanvas = document.createElement('canvas');
  cCanvas.width = cCanvas.height = size;
  const cCtx = cCanvas.getContext('2d');

  const rCanvas = document.createElement('canvas');
  rCanvas.width = rCanvas.height = size;
  const rCtx = rCanvas.getContext('2d');

  const aoCanvas = document.createElement('canvas');
  aoCanvas.width = aoCanvas.height = size;
  const aoCtx = aoCanvas.getContext('2d');

  const heightData = new Float32Array(size * size);
  const rows = 5;
  const rowH = size / rows;
  const slabs = [];
  for (let r = 0; r < rows; r++) {
    const y0 = Math.round(r * rowH);
    const y1 = Math.round((r + 1) * rowH);
    const cols = 4;
    const weights = [];
    let sumW = 0;
    for (let c = 0; c < cols; c++) {
      const w = 0.72 + rand() * 0.62;
      weights.push(w);
      sumW += w;
    }
    const offset = (r % 2) * (size * 0.15);
    let curX = -offset;
    const rowSlabs = [];
    for (let c = 0; c < cols * 2; c++) {
      const bw = (weights[c % cols] / sumW) * size;
      const shift = rand();
      const baseR = 112 + (shift - 0.5) * 28;
      const baseG = 102 + (shift - 0.5) * 25;
      const baseB = 87 + (shift - 0.5) * 22;
      // Worn flagstones have lower roughness (0.56 - 0.78) to catch candlelight sheen
      const roughBase = 148 + Math.round((rand() - 0.5) * 34);
      rowSlabs.push({ x0: curX, x1: curX + bw, y0, y1, baseR, baseG, baseB, roughBase, hOff: (rand() - 0.5) * 0.1 });
      curX += bw;
      if (curX > size + 64) break;
    }
    slabs.push(rowSlabs);
  }

  const cImg = cCtx.createImageData(size, size);
  const rImg = rCtx.createImageData(size, size);
  const aoImg = aoCtx.createImageData(size, size);
  const jointPx = 6.0;

  for (let y = 0; y < size; y++) {
    const v = y / size;
    const rIdx = Math.min(rows - 1, Math.floor((y / size) * rows));
    const row = slabs[rIdx];
    for (let x = 0; x < size; x++) {
      const u = x / size;
      let slb = row[0];
      for (let k = 0; k < row.length; k++) {
        if (x >= row[k].x0 && x < row[k].x1) {
          slb = row[k];
          break;
        }
      }
      const edgeDist = Math.min(x - slb.x0, slb.x1 - x, y - slb.y0, slb.y1 - y);
      const nMacro = tileableFbm(u, v, 6, 4, 53);
      const nFine = tileableFbm(u, v, 24, 3, 117);
      const edgeJitter = (nFine - 0.5) * 4.5;
      const bevel = Math.max(0, Math.min(1, (edgeDist - jointPx + edgeJitter) / 9.0));

      const hVal = bevel * (0.65 + slb.hOff + (nMacro - 0.5) * 0.18);
      heightData[y * size + x] = Math.max(0, Math.min(1, hVal));

      const grain = (nMacro - 0.5) * 24 + (nFine - 0.5) * 12;
      const sr = Math.max(0, Math.min(255, slb.baseR + grain));
      const sg = Math.max(0, Math.min(255, slb.baseG + grain * 0.94));
      const sb = Math.max(0, Math.min(255, slb.baseB + grain * 0.86));

      const idx = (y * size + x) * 4;
      cImg.data[idx] = Math.round(44 + (sr - 44) * bevel);
      cImg.data[idx + 1] = Math.round(39 + (sg - 39) * bevel);
      cImg.data[idx + 2] = Math.round(33 + (sb - 33) * bevel);
      cImg.data[idx + 3] = 255;

      const rv = Math.max(125, Math.min(242, Math.round(
        236 * (1 - bevel) + (slb.roughBase + (nMacro - 0.5) * 28) * bevel
      )));
      rImg.data[idx] = rImg.data[idx + 1] = rImg.data[idx + 2] = rv;
      rImg.data[idx + 3] = 255;

      const aoVal = Math.max(65, Math.min(255, Math.round(105 + bevel * 145)));
      aoImg.data[idx] = aoImg.data[idx + 1] = aoImg.data[idx + 2] = aoVal;
      aoImg.data[idx + 3] = 255;
    }
  }

  cCtx.putImageData(cImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);
  aoCtx.putImageData(aoImg, 0, 0);
  const nCanvas = heightToNormalCanvas(heightData, size, 2.5);

  return {
    map: finalizeTexture(cCanvas, { isColor: true, repeat }),
    normalMap: finalizeTexture(nCanvas, { repeat }),
    roughnessMap: finalizeTexture(rCanvas, { repeat }),
    aoMap: finalizeTexture(aoCanvas, { repeat, isAO: true })
  };
}

/**
 * Fine-grained dressed limestone for ribs, altar, reredos, and tracery (512x512)
 */
export function createCarvedLimestonePBR(repeat = [1, 1], size = 512) {
  const cCanvas = document.createElement('canvas');
  cCanvas.width = cCanvas.height = size;
  const cCtx = cCanvas.getContext('2d');

  const rCanvas = document.createElement('canvas');
  rCanvas.width = rCanvas.height = size;
  const rCtx = rCanvas.getContext('2d');

  const heightData = new Float32Array(size * size);
  const cImg = cCtx.createImageData(size, size);
  const rImg = rCtx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const n1 = tileableFbm(u, v, 8, 4, 71);
      const n2 = tileableFbm(u * 1.5, v * 0.5, 16, 3, 139); // subtle chisel tooling direction
      heightData[y * size + x] = 0.5 + (n1 - 0.5) * 0.28 + (n2 - 0.5) * 0.16;

      const tone = (n1 - 0.5) * 22 + (n2 - 0.5) * 12;
      const idx = (y * size + x) * 4;
      cImg.data[idx] = Math.max(0, Math.min(255, Math.round(196 + tone)));
      cImg.data[idx + 1] = Math.max(0, Math.min(255, Math.round(182 + tone * 0.94)));
      cImg.data[idx + 2] = Math.max(0, Math.min(255, Math.round(158 + tone * 0.85)));
      cImg.data[idx + 3] = 255;

      const rv = Math.max(155, Math.min(225, Math.round(192 + (n1 - 0.5) * 32)));
      rImg.data[idx] = rImg.data[idx + 1] = rImg.data[idx + 2] = rv;
      rImg.data[idx + 3] = 255;
    }
  }

  cCtx.putImageData(cImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);
  const nCanvas = heightToNormalCanvas(heightData, size, 1.8);

  return {
    map: finalizeTexture(cCanvas, { isColor: true, repeat }),
    normalMap: finalizeTexture(nCanvas, { repeat }),
    roughnessMap: finalizeTexture(rCanvas, { repeat })
  };
}

/**
 * Aged dark oak planks with anisotropic grain & plank seams (512x512)
 */
export function createAgedOakPBR(repeat = [1, 1], size = 512) {
  const cCanvas = document.createElement('canvas');
  cCanvas.width = cCanvas.height = size;
  const cCtx = cCanvas.getContext('2d');

  const rCanvas = document.createElement('canvas');
  rCanvas.width = rCanvas.height = size;
  const rCtx = rCanvas.getContext('2d');

  const aoCanvas = document.createElement('canvas');
  aoCanvas.width = aoCanvas.height = size;
  const aoCtx = aoCanvas.getContext('2d');

  const heightData = new Float32Array(size * size);
  const cImg = cCtx.createImageData(size, size);
  const rImg = rCtx.createImageData(size, size);
  const aoImg = aoCtx.createImageData(size, size);
  const planks = 5;

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const plankIdx = Math.floor(u * planks);
      const plankU = (u * planks) - plankIdx;
      const seamDist = Math.min(plankU, 1 - plankU) * (size / planks);
      const seam = Math.max(0, Math.min(1, (seamDist - 1.5) / 3.0));

      const warp = tileableFbm(u, v, 4, 3, 211 + plankIdx * 7) * 0.18;
      const grain = Math.sin((u * 42 + warp * 14 + plankIdx * 3.1) * Math.PI) * 0.5 + 0.5;
      const pores = tileableFbm(u * 2.0, v * 0.25, 16, 3, 307);

      heightData[y * size + x] = seam * (0.45 + grain * 0.22 + (pores - 0.5) * 0.18);

      const plankTone = ((plankIdx * 37) % 13) - 6;
      const shade = (grain - 0.5) * 18 + (pores - 0.5) * 14 + plankTone;
      const idx = (y * size + x) * 4;
      cImg.data[idx] = Math.max(0, Math.min(255, Math.round((64 + shade) * (0.35 + 0.65 * seam))));
      cImg.data[idx + 1] = Math.max(0, Math.min(255, Math.round((41 + shade * 0.72) * (0.35 + 0.65 * seam))));
      cImg.data[idx + 2] = Math.max(0, Math.min(255, Math.round((25 + shade * 0.52) * (0.35 + 0.65 * seam))));
      cImg.data[idx + 3] = 255;

      const rv = Math.max(115, Math.min(220, Math.round(158 + (1 - grain) * 26 + (1 - seam) * 45)));
      rImg.data[idx] = rImg.data[idx + 1] = rImg.data[idx + 2] = rv;
      rImg.data[idx + 3] = 255;

      const aoVal = Math.max(85, Math.min(255, Math.round(125 + seam * 125)));
      aoImg.data[idx] = aoImg.data[idx + 1] = aoImg.data[idx + 2] = aoVal;
      aoImg.data[idx + 3] = 255;
    }
  }

  cCtx.putImageData(cImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);
  aoCtx.putImageData(aoImg, 0, 0);
  const nCanvas = heightToNormalCanvas(heightData, size, 1.9);

  return {
    map: finalizeTexture(cCanvas, { isColor: true, repeat }),
    normalMap: finalizeTexture(nCanvas, { repeat }),
    roughnessMap: finalizeTexture(rCanvas, { repeat }),
    aoMap: finalizeTexture(aoCanvas, { repeat, isAO: true })
  };
}

/**
 * Brushed & lightly tarnished antique brass (512x512)
 */
export function createAntiqueBrassPBR(repeat = [1, 1], size = 512) {
  const cCanvas = document.createElement('canvas');
  cCanvas.width = cCanvas.height = size;
  const cCtx = cCanvas.getContext('2d');

  const rCanvas = document.createElement('canvas');
  rCanvas.width = rCanvas.height = size;
  const rCtx = rCanvas.getContext('2d');

  const heightData = new Float32Array(size * size);
  const cImg = cCtx.createImageData(size, size);
  const rImg = rCtx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    const latheRing = tileableValueNoise(0.25, v, 64, 419);
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const patina = tileableFbm(u, v, 6, 4, 503);
      heightData[y * size + x] = 0.5 + (latheRing - 0.5) * 0.14 + (patina - 0.5) * 0.12;

      const tarnish = Math.max(0, patina - 0.48) * 1.4;
      const idx = (y * size + x) * 4;
      cImg.data[idx] = Math.max(0, Math.min(255, Math.round(205 - tarnish * 68 + (latheRing - 0.5) * 12)));
      cImg.data[idx + 1] = Math.max(0, Math.min(255, Math.round(162 - tarnish * 62 + (latheRing - 0.5) * 10)));
      cImg.data[idx + 2] = Math.max(0, Math.min(255, Math.round(74 - tarnish * 34 + (latheRing - 0.5) * 6)));
      cImg.data[idx + 3] = 255;

      const rv = Math.max(44, Math.min(145, Math.round(64 + tarnish * 65 + (1 - latheRing) * 18)));
      rImg.data[idx] = rImg.data[idx + 1] = rImg.data[idx + 2] = rv;
      rImg.data[idx + 3] = 255;
    }
  }

  cCtx.putImageData(cImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);
  const nCanvas = heightToNormalCanvas(heightData, size, 1.3);

  return {
    map: finalizeTexture(cCanvas, { isColor: true, repeat }),
    normalMap: finalizeTexture(nCanvas, { repeat }),
    roughnessMap: finalizeTexture(rCanvas, { repeat })
  };
}

/**
 * Hybrid PBR loader: applies procedural PBR fallback immediately, then checks
 * `./assets/textures/<setName>/{albedo,normal,roughness,ao}.webp` and swaps
 * in any scanned CC0 maps found without pop-in or errors.
 */
export function loadPBRMaterialSet(setName, material, fallbackFn, repeat = [1, 1], { useAlbedo = true } = {}) {
  const fallback = fallbackFn(repeat);
  if (useAlbedo && fallback.map) material.map = fallback.map;
  if (fallback.normalMap) material.normalMap = fallback.normalMap;
  if (fallback.roughnessMap) {
    material.roughnessMap = fallback.roughnessMap;
    material.roughness = 1.0;
  }
  if (fallback.aoMap) {
    material.aoMap = fallback.aoMap;
    if (material.aoMapIntensity === undefined || material.aoMapIntensity === 1) {
      material.aoMapIntensity = 0.72;
    }
  }
  material.needsUpdate = true;

  const loader = new THREE.TextureLoader();
  const slots = [
    ...(useAlbedo ? [{ file: 'albedo.webp', prop: 'map', isColor: true }] : []),
    { file: 'normal.webp', prop: 'normalMap', isColor: false },
    { file: 'roughness.webp', prop: 'roughnessMap', isColor: false },
    { file: 'ao.webp', prop: 'aoMap', isColor: false, isAO: true }
  ];

  for (const slot of slots) {
    loader.load(
      `./assets/textures/${setName}/${slot.file}`,
      (tex) => {
        tex.colorSpace = slot.isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
        tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
        tex.repeat.set(repeat[0], repeat[1]);
        tex.anisotropy = 8;
        if (slot.isAO) tex.channel = 0;

        const old = material[slot.prop];
        material[slot.prop] = tex;
        if (slot.prop === 'roughnessMap') material.roughness = 1.0;
        material.needsUpdate = true;
        if (old && old !== tex) old.dispose();
      },
      undefined,
      () => {
        // Keep procedural PBR fallback if external scanned map is not present
      }
    );
  }
}

/**
 * Generates pixel-accurate roughness, metalness & hammered bump maps from
 * a loaded Byzantine icon image so gold leaf reflects candlelight while
 * painted pigments remain matte.
 */
export function createGoldLeafMaskFromImage(image) {
  const w = Math.min(512, image.width || 512);
  const h = Math.min(512, image.height || 512);

  const srcCanvas = document.createElement('canvas');
  srcCanvas.width = w;
  srcCanvas.height = h;
  const sCtx = srcCanvas.getContext('2d');
  sCtx.drawImage(image, 0, 0, w, h);
  const pixels = sCtx.getImageData(0, 0, w, h).data;

  const rCanvas = document.createElement('canvas');
  rCanvas.width = w;
  rCanvas.height = h;
  const rCtx = rCanvas.getContext('2d');
  const rImg = rCtx.createImageData(w, h);

  const mCanvas = document.createElement('canvas');
  mCanvas.width = w;
  mCanvas.height = h;
  const mCtx = mCanvas.getContext('2d');
  const mImg = mCtx.createImageData(w, h);

  const bCanvas = document.createElement('canvas');
  bCanvas.width = w;
  bCanvas.height = h;
  const bCtx = bCanvas.getContext('2d');
  const bImg = bCtx.createImageData(w, h);

  for (let y = 0; y < h; y++) {
    const v = y / h;
    for (let x = 0; x < w; x++) {
      const u = x / w;
      const idx = (y * w + x) * 4;
      const r = pixels[idx] / 255;
      const g = pixels[idx + 1] / 255;
      const b = pixels[idx + 2] / 255;

      // Detect warm gold-leaf hues (high R & G relative to B, moderate-to-high luminance)
      const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      const warmBias = Math.max(0, Math.min(r, g * 1.08) - b * 1.15);
      const isGold = Math.max(0, Math.min(1, (warmBias - 0.08) * 3.8)) * Math.max(0, Math.min(1, (lum - 0.25) * 2.5));

      const dimple = tileableValueNoise(u, v, 48, 701);
      const rough = isGold * (0.20 + dimple * 0.14) + (1 - isGold) * (0.64 + dimple * 0.12);
      const metal = isGold * 0.86 + (1 - isGold) * 0.04;
      const bump = 128 + (dimple - 0.5) * (isGold * 85 + 22);

      const rv = Math.round(rough * 255);
      const mv = Math.round(metal * 255);
      const bv = Math.max(0, Math.min(255, Math.round(bump)));

      rImg.data[idx] = rImg.data[idx + 1] = rImg.data[idx + 2] = rv;
      rImg.data[idx + 3] = 255;

      mImg.data[idx] = mImg.data[idx + 1] = mImg.data[idx + 2] = mv;
      mImg.data[idx + 3] = 255;

      bImg.data[idx] = bImg.data[idx + 1] = bImg.data[idx + 2] = bv;
      bImg.data[idx + 3] = 255;
    }
  }

  rCtx.putImageData(rImg, 0, 0);
  mCtx.putImageData(mImg, 0, 0);
  bCtx.putImageData(bImg, 0, 0);

  return {
    roughnessMap: new THREE.CanvasTexture(rCanvas),
    metalnessMap: new THREE.CanvasTexture(mCanvas),
    bumpMap: new THREE.CanvasTexture(bCanvas)
  };
}

// Legacy / helper exports kept for compatibility
export function createHammeredGoldMaps() {
  const size = 512;
  const rCanvas = document.createElement('canvas');
  rCanvas.width = rCanvas.height = size;
  const rCtx = rCanvas.getContext('2d');

  const bCanvas = document.createElement('canvas');
  bCanvas.width = bCanvas.height = size;
  const bCtx = bCanvas.getContext('2d');

  rCtx.fillStyle = 'rgb(64,64,64)';
  rCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = 'rgb(128,128,128)';
  bCtx.fillRect(0, 0, size, size);

  const rand = mulberry32(991);
  for (let i = 0; i < 2400; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const rad = 2.0 + rand() * 7.5;
    const rv = Math.round(46 + rand() * 44);
    rCtx.fillStyle = `rgba(${rv},${rv},${rv},0.35)`;
    rCtx.beginPath();
    rCtx.arc(x, y, rad, 0, Math.PI * 2);
    rCtx.fill();

    const bv = Math.round(92 + rand() * 72);
    bCtx.fillStyle = `rgba(${bv},${bv},${bv},0.38)`;
    bCtx.beginPath();
    bCtx.arc(x, y, rad, 0, Math.PI * 2);
    bCtx.fill();
  }

  rCtx.fillStyle = 'rgb(168,168,168)';
  rCtx.beginPath();
  rCtx.ellipse(236, 330, 124, 185, 0, 0, Math.PI * 2);
  rCtx.fill();

  return {
    roughnessMap: new THREE.CanvasTexture(rCanvas),
    bumpMap: new THREE.CanvasTexture(bCanvas)
  };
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
