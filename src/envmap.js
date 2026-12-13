import * as THREE from 'three';

export function createChapelEnvMap(renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color('#090807');

  const shell = new THREE.Mesh(
    new THREE.SphereGeometry(12, 24, 16),
    new THREE.MeshBasicMaterial({ color: '#171411', side: THREE.BackSide })
  );
  envScene.add(shell);

  const winMat = new THREE.MeshBasicMaterial({ color: new THREE.Color('#5a7ba8').multiplyScalar(2.4) });
  for (const sx of [-6, 6]) {
    for (const sz of [-3.5, 2.5]) {
      const strip = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 3.2), winMat);
      strip.position.set(sx, 2.2, sz);
      strip.lookAt(0, 1.5, sz);
      envScene.add(strip);
    }
  }

  const warmMat = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffaa44').multiplyScalar(5.5) });
  for (const cx of [-1.4, 1.4]) {
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.42, 12, 10), warmMat);
    orb.position.set(cx, 0.8, 3.2);
    envScene.add(orb);
  }

  const rt = pmrem.fromScene(envScene, 0.04);
  pmrem.dispose();
  return rt.texture;
}

/**
 * Expands an 8-bit sRGB equirectangular panorama into linear HDR before PMREM
 * baking so bright lancet windows and candle highlights drive crisp speculars
 * on brass, gold leaf, and melted beeswax.
 */
function expandPanoramaToHDR(renderer, tex) {
  const w = Math.min(2048, tex.image?.width || 1024);
  const h = Math.min(1024, tex.image?.height || 512);

  const hdrTarget = new THREE.WebGLRenderTarget(w, h, {
    type: THREE.HalfFloatType,
    format: THREE.RGBAFormat,
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    depthBuffer: false,
    stencilBuffer: false
  });
  hdrTarget.texture.mapping = THREE.EquirectangularReflectionMapping;
  hdrTarget.texture.colorSpace = THREE.LinearSRGBColorSpace;

  const quadScene = new THREE.Scene();
  const quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const mat = new THREE.ShaderMaterial({
    uniforms: { tMap: { value: tex } },
    vertexShader: /* glsl */`
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = vec4(position.xy, 0.0, 1.0);
      }
    `,
    fragmentShader: /* glsl */`
      uniform sampler2D tMap;
      varying vec2 vUv;
      void main() {
        vec4 srgb = texture2D(tMap, vUv);
        // Convert sRGB to linear
        vec3 lin = pow(max(srgb.rgb, vec3(0.0)), vec3(2.2));
        float lum = dot(lin, vec3(0.2126, 0.7152, 0.0722));
        // Expand bright window & flame highlights into HDR (>1.0)
        float highlight = smoothstep(0.32, 0.92, lum);
        float boost = 1.0 + pow(highlight, 1.8) * 3.8;
        gl_FragColor = vec4(lin * boost, 1.0);
      }
    `,
    depthTest: false,
    depthWrite: false
  });

  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
  quadScene.add(quad);

  const prevTarget = renderer.getRenderTarget();
  const prevToneMapping = renderer.toneMapping;
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.setRenderTarget(hdrTarget);
  renderer.render(quadScene, quadCam);
  renderer.setRenderTarget(prevTarget);
  renderer.toneMapping = prevToneMapping;

  quad.geometry.dispose();
  mat.dispose();
  return hdrTarget;
}

export function loadChapelPhotoEnvMap(renderer, url, onLoad) {
  const loader = new THREE.TextureLoader();
  loader.load(
    url,
    (tex) => {
      tex.colorSpace = THREE.LinearSRGBColorSpace; // Raw bytes; shader performs sRGB -> linear + HDR boost
      const hdrTarget = expandPanoramaToHDR(renderer, tex);
      const pmrem = new THREE.PMREMGenerator(renderer);
      pmrem.compileEquirectangularShader();
      const rt = pmrem.fromEquirectangular(hdrTarget.texture);
      tex.dispose();
      hdrTarget.dispose();
      pmrem.dispose();
      if (onLoad) onLoad(rt.texture);
    },
    undefined,
    () => {
      // Silently keep procedural fallback if photo panorama is unavailable
    }
  );
}
