import * as THREE from 'three';

export function radialTexture(inner = 'rgba(255,255,255,1)', outer = 'rgba(255,255,255,0)') {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const x = c.getContext('2d');
  const g = x.createRadialGradient(128,128,0,128,128,128);
  g.addColorStop(0, inner);
  g.addColorStop(.28, inner);
  g.addColorStop(1, outer);
  x.fillStyle = g;
  x.fillRect(0,0,256,256);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export async function loadTextureSet() {
  const loader = new THREE.TextureLoader();
  const [atlas, spark, trail] = await Promise.all([
    loader.loadAsync('textures/key-glow-atlas.png'),
    loader.loadAsync('textures/spark.png'),
    loader.loadAsync('textures/trail.png')
  ]);
  [atlas, spark, trail].forEach(t => { t.colorSpace = THREE.SRGBColorSpace; });
  return { atlas, spark, trail };
}
