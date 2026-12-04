import * as THREE from 'three';

function randomGenerator(seed) {
  let value = seed;
  return () => {
    value |= 0;
    value = (value + 0x6D2B79F5) | 0;
    let t = Math.imul(value ^ (value >>> 15), 1 | value);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function createSnowTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const context = canvas.getContext('2d');
  const gradient = context.createRadialGradient(32, 32, 2, 32, 32, 30);
  gradient.addColorStop(0, 'rgba(255,255,255,1)');
  gradient.addColorStop(0.35, 'rgba(255,255,255,0.95)');
  gradient.addColorStop(0.72, 'rgba(230,244,255,0.55)');
  gradient.addColorStop(1, 'rgba(230,244,255,0)');
  context.fillStyle = gradient;
  context.fillRect(0, 0, 64, 64);
  context.strokeStyle = 'rgba(255,255,255,0.9)';
  context.lineWidth = 2;
  for (let i = 0; i < 6; i++) {
    const angle = (i / 6) * Math.PI * 2;
    context.beginPath();
    context.moveTo(32, 32);
    context.lineTo(32 + Math.cos(angle) * 22, 32 + Math.sin(angle) * 22);
    context.stroke();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function createClouds(scene, quality) {
  const group = new THREE.Group();
  group.name = '天气云层';
  const material = new THREE.MeshStandardMaterial({
    color: 0xf4f7f5,
    roughness: 1,
    metalness: 0,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    flatShading: true
  });
  const geometry = new THREE.IcosahedronGeometry(1, quality.mobile ? 1 : 2);
  const clusters = [
    { x: -4.15, y: 6.15, z: -2.2, scale: 0.72, phase: 0.4 },
    { x: 3.85, y: 6.6, z: -2.8, scale: 0.9, phase: 2.1 },
    { x: 0.2, y: 7.05, z: -3.7, scale: 0.62, phase: 4.3 }
  ];
  for (const cluster of clusters) {
    const cloud = new THREE.Group();
    cloud.position.set(cluster.x, cluster.y, cluster.z);
    cloud.userData.baseX = cluster.x;
    cloud.userData.baseY = cluster.y;
    cloud.userData.phase = cluster.phase;
    const puffs = [
      [-0.55, 0, 0, 0.55],
      [-0.18, 0.18, 0.02, 0.72],
      [0.28, 0.1, 0, 0.62],
      [0.62, -0.02, 0.03, 0.45],
      [0.05, -0.12, 0.18, 0.58]
    ];
    for (const [x, y, z, scale] of puffs) {
      const puff = new THREE.Mesh(geometry, material);
      puff.position.set(x, y, z);
      puff.scale.set(scale * cluster.scale, scale * cluster.scale * 0.72, scale * cluster.scale * 0.82);
      puff.renderOrder = 2;
      cloud.add(puff);
    }
    group.add(cloud);
  }
  group.visible = false;
  scene.add(group);
  return { group, material };
}

function createRain(scene, quality) {
  const random = randomGenerator(7719);
  const count = quality.mobile ? 220 : 420;
  const positions = new Float32Array(count * 6);
  const drops = [];
  for (let i = 0; i < count; i++) {
    const angle = random() * Math.PI * 2;
    const radius = Math.sqrt(random()) * 3.65;
    const drop = {
      x: Math.cos(angle) * radius,
      y: 0.2 + random() * 6.2,
      z: Math.sin(angle) * radius,
      speed: 3.8 + random() * 2.8,
      length: 0.14 + random() * 0.14
    };
    drops.push(drop);
    const offset = i * 6;
    positions[offset] = drop.x;
    positions[offset + 1] = drop.y;
    positions[offset + 2] = drop.z;
    positions[offset + 3] = drop.x - 0.025;
    positions[offset + 4] = drop.y + drop.length;
    positions[offset + 5] = drop.z + 0.012;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const material = new THREE.LineBasicMaterial({
    color: 0xbfe8ff,
    transparent: true,
    opacity: 0,
    depthWrite: false
  });
  const lines = new THREE.LineSegments(geometry, material);
  lines.frustumCulled = false;
  lines.renderOrder = 7;
  lines.visible = false;
  scene.add(lines);
  return { lines, material, drops, positions };
}

function createSnow(scene, quality) {
  const random = randomGenerator(2281);
  const count = quality.mobile ? 150 : 280;
  const positions = new Float32Array(count * 3);
  const flakes = [];
  for (let i = 0; i < count; i++) {
    const angle = random() * Math.PI * 2;
    const radius = Math.sqrt(random()) * 3.6;
    const flake = {
      x: Math.cos(angle) * radius,
      y: 0.2 + random() * 6.2,
      z: Math.sin(angle) * radius,
      speed: 0.32 + random() * 0.55,
      phase: random() * Math.PI * 2,
      sway: 0.04 + random() * 0.08
    };
    flakes.push(flake);
    positions[i * 3] = flake.x;
    positions[i * 3 + 1] = flake.y;
    positions[i * 3 + 2] = flake.z;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const material = new THREE.PointsMaterial({
    color: 0xffffff,
    size: 0.1,
    map: createSnowTexture(),
    transparent: true,
    opacity: 0,
    depthWrite: false,
    alphaTest: 0.01,
    sizeAttenuation: true
  });
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  points.renderOrder = 7;
  points.visible = false;
  scene.add(points);
  return { points, material, flakes, positions };
}

export function createWeather(scene, quality = {}) {
  const clouds = createClouds(scene, quality);
  const rain = createRain(scene, quality);
  const snow = createSnow(scene, quality);
  let target = 'clear';
  const weights = { cloudy: 0, rain: 0, snow: 0 };
  const dayCloud = new THREE.Color(0xf4f7f5);
  const duskCloud = new THREE.Color(0xf2d6c5);
  const nightCloud = new THREE.Color(0x66728f);
  const cloudColor = new THREE.Color();
  const rainDay = new THREE.Color(0x5f8fa8);
  const rainNight = new THREE.Color(0x9fc8ff);

  function setWeather(name) {
    target = ['clear', 'cloudy', 'rain', 'snow'].includes(name) ? name : 'clear';
  }

  function update(delta, elapsed, time) {
    const damp = 1 - Math.exp(-delta * 3.8);
    const cloudTarget = target === 'cloudy' ? 1 : target === 'rain' ? 0.48 : target === 'snow' ? 0.32 : 0;
    weights.cloudy = THREE.MathUtils.lerp(weights.cloudy, cloudTarget, damp);
    weights.rain = THREE.MathUtils.lerp(weights.rain, target === 'rain' ? 1 : 0, damp);
    weights.snow = THREE.MathUtils.lerp(weights.snow, target === 'snow' ? 1 : 0, damp);

    clouds.group.visible = weights.cloudy > 0.015;
    clouds.material.opacity = weights.cloudy * 0.82;
    if (time < 0.5) cloudColor.copy(dayCloud).lerp(duskCloud, time * 2);
    else cloudColor.copy(duskCloud).lerp(nightCloud, (time - 0.5) * 2);
    clouds.material.color.copy(cloudColor);
    clouds.group.children.forEach((cloud) => {
      cloud.position.x = cloud.userData.baseX + Math.sin(elapsed * 0.09 + cloud.userData.phase) * 0.28;
      cloud.position.y = cloud.userData.baseY + Math.sin(elapsed * 0.16 + cloud.userData.phase) * 0.06;
    });

    rain.lines.visible = weights.rain > 0.01;
    rain.material.opacity = weights.rain * 0.74;
    rain.material.color.copy(rainDay).lerp(rainNight, time);
    if (rain.lines.visible) {
      for (let i = 0; i < rain.drops.length; i++) {
        const drop = rain.drops[i];
        drop.y -= drop.speed * delta;
        drop.x -= delta * 0.12;
        if (drop.y < 0.12) {
          drop.y = 6.35;
          drop.x += 0.18;
        }
        const offset = i * 6;
        rain.positions[offset] = drop.x;
        rain.positions[offset + 1] = drop.y;
        rain.positions[offset + 2] = drop.z;
        rain.positions[offset + 3] = drop.x - 0.025;
        rain.positions[offset + 4] = drop.y + drop.length;
        rain.positions[offset + 5] = drop.z + 0.012;
      }
      rain.lines.geometry.attributes.position.needsUpdate = true;
    }

    snow.points.visible = weights.snow > 0.01;
    snow.material.opacity = weights.snow * 0.98;
    if (snow.points.visible) {
      for (let i = 0; i < snow.flakes.length; i++) {
        const flake = snow.flakes[i];
        flake.y -= flake.speed * delta;
        flake.x += Math.sin(elapsed * 0.8 + flake.phase) * flake.sway * delta;
        flake.z += Math.cos(elapsed * 0.65 + flake.phase) * flake.sway * delta * 0.6;
        if (flake.y < 0.12) flake.y = 6.35;
        snow.positions[i * 3] = flake.x;
        snow.positions[i * 3 + 1] = flake.y;
        snow.positions[i * 3 + 2] = flake.z;
      }
      snow.points.geometry.attributes.position.needsUpdate = true;
    }

    return { ...weights };
  }

  function getState() {
    return {
      target,
      ...weights,
      cloudOpacity: clouds.material.opacity,
      rainOpacity: rain.material.opacity,
      snowOpacity: snow.material.opacity
    };
  }

  return { setWeather, update, getState };
}
