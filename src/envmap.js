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

  const winMat = new THREE.MeshBasicMaterial({ color: new THREE.Color('#5a7ba8').multiplyScalar(1.6) });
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

export function loadChapelPhotoEnvMap(renderer, url, onLoad) {
  const loader = new THREE.TextureLoader();
  loader.load(
    url,
    (tex) => {
      tex.mapping = THREE.EquirectangularReflectionMapping;
      tex.colorSpace = THREE.SRGBColorSpace;
      const pmrem = new THREE.PMREMGenerator(renderer);
      pmrem.compileEquirectangularShader();
      const rt = pmrem.fromEquirectangular(tex);
      tex.dispose();
      pmrem.dispose();
      if (onLoad) onLoad(rt.texture);
    },
    undefined,
    () => {
      // Silently keep procedural fallback if photo panorama is unavailable
    }
  );
}
