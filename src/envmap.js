import * as THREE from 'three';

export function createChapelEnvMap(renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color('#090807');

  // 暗石壁与穹顶柔和底色球壳
  const shell = new THREE.Mesh(
    new THREE.SphereGeometry(12, 24, 16),
    new THREE.MeshBasicMaterial({ color: '#171411', side: THREE.BackSide })
  );
  envScene.add(shell);

  // 两侧冷调高窗亮带（为黄铜、金箔与石材提供冷色边缘反射）
  const winMat = new THREE.MeshBasicMaterial({ color: new THREE.Color('#5a7ba8').multiplyScalar(1.6) });
  for (const sx of [-6, 6]) {
    for (const sz of [-3.5, 2.5]) {
      const strip = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 3.2), winMat);
      strip.position.set(sx, 2.2, sz);
      strip.lookAt(0, 1.5, sz);
      envScene.add(strip);
    }
  }

  // 祭台前方双暖色烛光反射源（让金箔圣像和黄铜烛台在暗夜仍有温润金光）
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
