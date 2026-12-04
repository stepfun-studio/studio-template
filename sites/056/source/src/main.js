import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => [...document.querySelectorAll(selector)];
const clamp = THREE.MathUtils.clamp;
const lerp = THREE.MathUtils.lerp;
const smoothstep = THREE.MathUtils.smoothstep;
const TAU = Math.PI * 2;
const WATER_Y = 0;
const WATER_BOTTOM = -1.9;
const WORLD_SIZE = 10;
const TERRAIN_SEGMENTS = lowPower ? 112 : 136;
const CRATER = new THREE.Vector2(-0.58, -0.56);
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const autoDemoEnabled = !new URLSearchParams(location.search).has('noDemo');
const lowPower = reducedMotion || matchMedia('(max-width: 960px)').matches || (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4);
const pixelRatioLimit = () => innerWidth <= 960 ? 1.5 : 2;

function mulberry32(seed) {
  return function random() {
    let t = seed += 0x6D2B79F5;
    t = Math.imul(t ^ t >>> 15, t | 1);
    t ^= t + Math.imul(t ^ t >>> 7, t | 61);
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

function hash2(x, y) {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

function valueNoise(x, y) {
  const ix = Math.floor(x), iy = Math.floor(y);
  const fx = x - ix, fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
  return lerp(lerp(hash2(ix, iy), hash2(ix + 1, iy), ux), lerp(hash2(ix, iy + 1), hash2(ix + 1, iy + 1), ux), uy);
}

function fbm(x, y) {
  let value = 0, amplitude = 0.5, frequency = 1;
  for (let i = 0; i < 4; i++) {
    value += amplitude * valueNoise(x * frequency, y * frequency);
    frequency *= 2.03;
    amplitude *= 0.5;
  }
  return value;
}

function coastRadius(theta) {
  return 3.43 * (1 + 0.075 * Math.sin(theta * 3 + 0.4) + 0.048 * Math.cos(theta * 5 - 0.7) + 0.026 * Math.sin(theta * 8 + 1.2));
}

function gaussian2(x, z, cx, cz, sx, sz) {
  return Math.exp(-((x - cx) ** 2 / sx + (z - cz) ** 2 / sz));
}

function terrainHeight(x, z) {
  const dx = x + 0.08;
  const dz = z + 0.03;
  const theta = Math.atan2(dz / 0.94, dx / 1.04);
  const radial = Math.sqrt((dx / 1.04) ** 2 + (dz / 0.94) ** 2);
  const coast = coastRadius(theta) - radial;
  const n = fbm(x * 1.45 + 12.3, z * 1.45 - 4.7);
  const detail = fbm(x * 5.2 - 8.1, z * 5.2 + 3.4);

  if (coast < 0) {
    const distance = -coast;
    const shelf = smoothstep(distance, 0, 2.15);
    const coastalNoise = ((n - 0.5) * 0.13 + (detail - 0.5) * 0.035) * smoothstep(distance, 0, 0.65);
    return Math.max(WATER_BOTTOM + 0.06, lerp(-0.04, -1.5, shelf) + coastalNoise);
  }

  const inland = smoothstep(coast, 0, 0.82);
  let height = 0.025 + inland * 0.55;
  const beach = gaussian2(x, z, -1.95, 2.18, 1.65, 0.92);
  height -= beach * inland * 0.43;

  const vx = (x - CRATER.x) / 3.02;
  const vz = (z - CRATER.y) / 2.72;
  const volcanoRadius = Math.sqrt(vx * vx + vz * vz);
  const cone = Math.pow(Math.max(0, 1 - volcanoRadius), 1.12) * 3.72;
  const asymmetry = 1 + 0.08 * Math.sin(theta * 2 - 0.8) - 0.05 * x;
  height += cone * asymmetry;

  const coneFactor = clamp(cone / 3.72, 0, 1);
  const terrace = Math.sin(cone * 9.2 + n * 1.7) * 0.078 * coneFactor;
  const radialRidge = Math.pow(0.5 + 0.5 * Math.cos(theta * 11 + n * 1.4), 5) * 0.19 * coneFactor;
  const radialGully = Math.pow(0.5 + 0.5 * Math.cos(theta * 7 + 1.3), 8) * 0.14 * coneFactor;
  height += terrace + radialRidge - radialGully;

  const craterDistance = Math.sqrt((x - CRATER.x) ** 2 + (z - CRATER.y) ** 2);
  const rimRadius = 0.7 + 0.055 * Math.sin(theta * 7 + 0.6) + (detail - 0.5) * 0.08;
  const bowl = 1 - smoothstep(craterDistance, 0.34, 0.94);
  const rim = Math.exp(-(((craterDistance - rimRadius) / 0.17) ** 2)) * (0.34 + detail * 0.26);
  height += rim - bowl * 1.34;

  const rugged = (n - 0.5) * (0.12 + cone * 0.095) + (detail - 0.5) * 0.085;
  const strata = Math.sin(height * 22 + n * 5) * 0.03 * inland;
  return height + rugged + strata;
}

function terrainNormal(x, z) {
  const e = 0.055;
  return new THREE.Vector3(terrainHeight(x - e, z) - terrainHeight(x + e, z), e * 2, terrainHeight(x, z - e) - terrainHeight(x, z + e)).normalize();
}

function showError(error) {
  console.error(error);
  $('#loading').classList.remove('done');
  $('.loading-inner').style.display = 'none';
  $('#errorBox').style.display = 'block';
  $('#errorMessage').textContent = `三维场景初始化失败：${error?.message || '未知错误'}。请使用支持 WebGL 2 的现代浏览器。`;
}

function createGrainTextures(size, seed, tint, vertical = false) {
  const random = mulberry32(seed);
  const albedoCanvas = document.createElement('canvas');
  const bumpCanvas = document.createElement('canvas');
  const roughnessCanvas = document.createElement('canvas');
  for (const canvas of [albedoCanvas, bumpCanvas, roughnessCanvas]) canvas.width = canvas.height = size;
  const albedoContext = albedoCanvas.getContext('2d');
  const bumpContext = bumpCanvas.getContext('2d');
  const roughnessContext = roughnessCanvas.getContext('2d');
  const albedoImage = albedoContext.createImageData(size, size);
  const bumpImage = bumpContext.createImageData(size, size);
  const roughnessImage = roughnessContext.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const index = (y * size + x) * 4;
      const broad = fbm(x * 0.035 + seed * 0.01, y * 0.035 - seed * 0.02);
      const fine = valueNoise(x * 0.42, y * 0.42);
      const grain = random();
      const streak = vertical ? Math.sin(x * 0.55 + broad * 5) * 0.5 + 0.5 : 0.5;
      const shade = 0.82 + broad * 0.18 + fine * 0.08 + grain * 0.05;
      albedoImage.data[index] = clamp(tint[0] * shade + (vertical ? streak * 8 : 0), 0, 255);
      albedoImage.data[index + 1] = clamp(tint[1] * shade + (vertical ? streak * 6 : 0), 0, 255);
      albedoImage.data[index + 2] = clamp(tint[2] * shade, 0, 255);
      albedoImage.data[index + 3] = 255;
      const height = clamp(70 + broad * 120 + fine * 45 + grain * 20 + (vertical ? streak * 25 : 0), 0, 255);
      bumpImage.data[index] = bumpImage.data[index + 1] = bumpImage.data[index + 2] = height;
      bumpImage.data[index + 3] = 255;
      const rough = clamp(205 + broad * 35 + fine * 15, 0, 255);
      roughnessImage.data[index] = roughnessImage.data[index + 1] = roughnessImage.data[index + 2] = rough;
      roughnessImage.data[index + 3] = 255;
    }
  }
  albedoContext.putImageData(albedoImage, 0, 0);
  bumpContext.putImageData(bumpImage, 0, 0);
  roughnessContext.putImageData(roughnessImage, 0, 0);
  const map = new THREE.CanvasTexture(albedoCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  const roughnessMap = new THREE.CanvasTexture(roughnessCanvas);
  for (const texture of [map, bumpMap, roughnessMap]) {
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.anisotropy = 4;
    texture.needsUpdate = true;
  }
  return { map, bumpMap, roughnessMap };
}

async function init() {
  const viewport = $('#viewport');
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, pixelRatioLimit()));
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.04;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.domElement.setAttribute('aria-label', '三维火山岛，拖动环绕，滚轮或双指缩放');
  viewport.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const perspectiveCamera = new THREE.PerspectiveCamera(36, 1, 0.1, 100);
  const orthographicCamera = new THREE.OrthographicCamera(-6, 6, 6, -6, 0.1, 100);
  let activeCamera = perspectiveCamera;
  let currentView = 'default';
  let viewTimer = 0;

  const hemisphere = new THREE.HemisphereLight(0xfff3df, 0x87958d, 2.05);
  scene.add(hemisphere);
  const keyLight = new THREE.DirectionalLight(0xffbd7d, 3.45);
  keyLight.position.set(-8.5, 5.4, 6.2);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(2048, 2048);
  keyLight.shadow.camera.left = -8;
  keyLight.shadow.camera.right = 8;
  keyLight.shadow.camera.top = 9;
  keyLight.shadow.camera.bottom = -7;
  keyLight.shadow.camera.near = 0.5;
  keyLight.shadow.camera.far = 30;
  keyLight.shadow.bias = -0.0003;
  keyLight.shadow.normalBias = 0.035;
  keyLight.shadow.radius = 4;
  scene.add(keyLight);
  const fillLight = new THREE.DirectionalLight(0xa9cde8, 1.25);
  fillLight.position.set(7, 4.2, -7.5);
  scene.add(fillLight);
  const warmBounce = new THREE.DirectionalLight(0xff8f52, 0.32);
  warmBounce.position.set(-9, 2.2, -4);
  scene.add(warmBounce);
  const underwaterLight = new THREE.PointLight(0x48c9c4, 2.2, 7, 2);
  underwaterLight.position.set(0, -0.65, 3.8);
  scene.add(underwaterLight);

  const terrainTextures = createGrainTextures(256, 73021, [238, 232, 220]);
  terrainTextures.map.repeat.set(5, 5);
  terrainTextures.bumpMap.repeat.set(5, 5);
  terrainTextures.roughnessMap.repeat.set(5, 5);
  const rockTextures = createGrainTextures(256, 73022, [232, 226, 214]);
  rockTextures.map.repeat.set(2, 2);
  rockTextures.bumpMap.repeat.set(2, 2);
  rockTextures.roughnessMap.repeat.set(2, 2);
  const sandTextures = createGrainTextures(256, 73023, [248, 241, 224]);
  sandTextures.map.repeat.set(3, 3);
  sandTextures.bumpMap.repeat.set(3, 3);
  sandTextures.roughnessMap.repeat.set(3, 3);

  const exhibit = new THREE.Group();
  exhibit.name = 'root';
  scene.add(exhibit);

  const shadowCanvas = document.createElement('canvas');
  shadowCanvas.width = shadowCanvas.height = 256;
  const shadowContext = shadowCanvas.getContext('2d');
  const shadowGradient = shadowContext.createRadialGradient(128, 128, 16, 128, 128, 126);
  shadowGradient.addColorStop(0, 'rgba(66,55,39,.25)');
  shadowGradient.addColorStop(0.42, 'rgba(66,55,39,.14)');
  shadowGradient.addColorStop(1, 'rgba(66,55,39,0)');
  shadowContext.fillStyle = shadowGradient;
  shadowContext.fillRect(0, 0, 256, 256);
  const shadowTexture = new THREE.CanvasTexture(shadowCanvas);
  const contactShadow = new THREE.Mesh(new THREE.PlaneGeometry(15.5, 15.5), new THREE.MeshBasicMaterial({ map: shadowTexture, transparent: true, depthWrite: false, toneMapped: false }));
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = -2.075;
  contactShadow.renderOrder = -2;
  scene.add(contactShadow);
  const shadowCatcher = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.ShadowMaterial({ opacity: 0.1, depthWrite: false }));
  shadowCatcher.rotation.x = -Math.PI / 2;
  shadowCatcher.position.y = -2.07;
  shadowCatcher.receiveShadow = true;
  scene.add(shadowCatcher);

  const heightMapSize = 160;
  const heightMapData = new Uint8Array(heightMapSize * heightMapSize * 4);
  for (let iz = 0; iz < heightMapSize; iz++) {
    for (let ix = 0; ix < heightMapSize; ix++) {
      const x = (ix / (heightMapSize - 1) - 0.5) * WORLD_SIZE;
      const z = (iz / (heightMapSize - 1) - 0.5) * WORLD_SIZE;
      const h = terrainHeight(x, z);
      const index = (iz * heightMapSize + ix) * 4;
      const encoded = Math.round(clamp((h + 2) / 6, 0, 1) * 255);
      heightMapData[index] = encoded;
      heightMapData[index + 1] = encoded;
      heightMapData[index + 2] = encoded;
      heightMapData[index + 3] = 255;
    }
  }
  const heightMap = new THREE.DataTexture(heightMapData, heightMapSize, heightMapSize, THREE.RGBAFormat);
  heightMap.minFilter = THREE.LinearFilter;
  heightMap.magFilter = THREE.LinearFilter;
  heightMap.needsUpdate = true;

  const terrainGeometry = new THREE.PlaneGeometry(WORLD_SIZE, WORLD_SIZE, TERRAIN_SEGMENTS, TERRAIN_SEGMENTS);
  terrainGeometry.rotateX(-Math.PI / 2);
  const terrainPositions = terrainGeometry.attributes.position;
  const terrainColors = new Float32Array(terrainPositions.count * 3);
  const charcoal = new THREE.Color('#706d63');
  const basalt = new THREE.Color('#5d6058');
  const oxidation = new THREE.Color('#9a7455');
  const sand = new THREE.Color('#d7c59c');
  const wetSand = new THREE.Color('#a9a584');
  const sage = new THREE.Color('#727a58');
  const deepSand = new THREE.Color('#929b83');
  const tempColor = new THREE.Color();

  for (let i = 0; i < terrainPositions.count; i++) {
    const x = terrainPositions.getX(i);
    const z = terrainPositions.getZ(i);
    const y = terrainHeight(x, z);
    terrainPositions.setY(i, y);
    const n = fbm(x * 2.6 + 3.2, z * 2.6 - 7.4);
    const fine = valueNoise(x * 15.3, z * 15.3);
    const normal = terrainNormal(x, z);
    const beach = gaussian2(x, z, -1.95, 2.18, 1.75, 1.0);
    const isBeach = beach > 0.34 && y < 0.82 && y > -0.12;

    if (y < -0.12) {
      tempColor.copy(wetSand).lerp(deepSand, clamp(-y / 1.8, 0, 1));
    } else if (isBeach) {
      tempColor.copy(sand).lerp(wetSand, clamp((y - 0.12) * 0.7, 0, 0.35));
    } else {
      tempColor.copy(charcoal).lerp(basalt, n);
      tempColor.lerp(oxidation, clamp((n - 0.48) * 1.45 + (2.4 - y) * 0.035, 0, 0.55));
      const vegetation = smoothstep(n, 0.57, 0.76) * (1 - clamp(normal.y * 0.55, 0, 1)) * (y < 2.45 ? 1 : 0);
      tempColor.lerp(sage, vegetation * 0.72);
    }
    const slopeShade = clamp((1 - normal.y) * 0.16, 0, 0.16);
    const craterShade = 1 - smoothstep(Math.sqrt((x - CRATER.x) ** 2 + (z - CRATER.y) ** 2), 0.35, 0.95);
    tempColor.multiplyScalar((0.93 + fine * 0.2 + n * 0.07) * (1 - slopeShade - craterShade * 0.12));
    terrainColors[i * 3] = tempColor.r;
    terrainColors[i * 3 + 1] = tempColor.g;
    terrainColors[i * 3 + 2] = tempColor.b;
  }
  terrainGeometry.setAttribute('color', new THREE.BufferAttribute(terrainColors, 3));
  terrainGeometry.computeVertexNormals();
  const terrainMaterial = new THREE.MeshStandardMaterial({
    vertexColors: true,
    map: terrainTextures.map,
    bumpMap: terrainTextures.bumpMap,
    bumpScale: 0.045,
    roughnessMap: terrainTextures.roughnessMap,
    roughness: 0.96,
    metalness: 0,
    flatShading: true
  });
  const terrain = new THREE.Mesh(terrainGeometry, terrainMaterial);
  terrain.name = 'island-terrain';
  terrain.castShadow = true;
  terrain.receiveShadow = true;
  exhibit.add(terrain);

  const beachPositions = [];
  const beachUvs = [];
  const beachIndices = [];
  const beachRings = 9;
  const beachSegments = 56;
  for (let ring = 0; ring <= beachRings; ring++) {
    const radius = ring / beachRings;
    for (let segment = 0; segment <= beachSegments; segment++) {
      const angle = segment / beachSegments * TAU;
      const irregular = 1 + Math.sin(angle * 5 + 0.4) * 0.06 + Math.sin(angle * 9) * 0.025;
      const x = -1.95 + Math.cos(angle) * 1.34 * radius * irregular;
      const z = 2.18 + Math.sin(angle) * 0.74 * radius * irregular;
      beachPositions.push(x, terrainHeight(x, z) + 0.022, z);
      beachUvs.push((x + 3.3) / 2.7, (z - 1.4) / 1.5);
      if (ring < beachRings && segment < beachSegments) {
        const a = ring * (beachSegments + 1) + segment;
        const b = a + beachSegments + 1;
        beachIndices.push(a, b, a + 1, b, b + 1, a + 1);
      }
    }
  }
  const beachGeometry = new THREE.BufferGeometry();
  beachGeometry.setAttribute('position', new THREE.Float32BufferAttribute(beachPositions, 3));
  beachGeometry.setAttribute('uv', new THREE.Float32BufferAttribute(beachUvs, 2));
  beachGeometry.setIndex(beachIndices);
  beachGeometry.computeVertexNormals();
  const beachMaterial = new THREE.MeshStandardMaterial({
    color: 0xd9c8a2,
    map: sandTextures.map,
    bumpMap: sandTextures.bumpMap,
    bumpScale: 0.028,
    roughnessMap: sandTextures.roughnessMap,
    roughness: 0.94,
    metalness: 0,
    side: THREE.DoubleSide
  });
  const beach = new THREE.Mesh(beachGeometry, beachMaterial);
  beach.name = 'beach';
  beach.receiveShadow = true;
  exhibit.add(beach);

  const bottomSlab = new THREE.Mesh(new THREE.BoxGeometry(10.1, 0.12, 10.1), new THREE.MeshStandardMaterial({ color: 0xc9bea3, roughness: 0.86 }));
  bottomSlab.name = 'seabed';
  bottomSlab.position.y = WATER_BOTTOM - 0.06;
  bottomSlab.castShadow = true;
  bottomSlab.receiveShadow = true;
  exhibit.add(bottomSlab);

  const waterUniforms = {
    uTime: { value: 0 },
    uWave: { value: 0.28 },
    uTransparency: { value: 0.62 },
    uHeat: { value: 0 },
    uShallow: { value: new THREE.Color('#a4e2cf') },
    uMid: { value: new THREE.Color('#4fbab2') },
    uDeep: { value: new THREE.Color('#2f9ca5') },
    uSunDirection: { value: new THREE.Vector3(-8.5, 5.4, 6.2).normalize() },
    uSunColor: { value: new THREE.Color('#ffc06a') },
    uReefCenter: { value: new THREE.Vector2(2.8, 3.2) },
    uHeightMap: { value: heightMap },
    uLavaPoint: { value: new THREE.Vector2(2.2, 2.2) }
  };

  const waterTopMaterial = new THREE.ShaderMaterial({
    uniforms: waterUniforms,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: `
      uniform float uTime;
      uniform float uWave;
      varying vec2 vUv;
      varying vec3 vWorld;
      varying float vWave;
      void main() {
        vUv = uv;
        vec3 p = position;
        float wave = sin(p.x * 2.25 + uTime * 0.72) * 0.42
                   + sin(p.z * 3.15 - uTime * 0.54) * 0.28
                   + sin((p.x + p.z) * 5.4 + uTime * 0.36) * 0.12;
        p.y += wave * uWave * 0.12;
        vWave = wave;
        vec4 world = modelMatrix * vec4(p, 1.0);
        vWorld = world.xyz;
        gl_Position = projectionMatrix * viewMatrix * world;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uWave;
      uniform float uTransparency;
      uniform float uHeat;
      uniform vec3 uShallow;
      uniform vec3 uMid;
      uniform vec3 uDeep;
      uniform vec3 uSunDirection;
      uniform vec3 uSunColor;
      uniform vec2 uLavaPoint;
      uniform sampler2D uHeightMap;
      varying vec2 vUv;
      varying vec3 vWorld;
      varying float vWave;
      void main() {
        float encodedHeight = texture2D(uHeightMap, vUv).r;
        float seabed = encodedHeight * 6.0 - 2.0;
        float depth = max(0.0, -seabed);
        float depthNorm = clamp(depth / 1.9, 0.0, 1.0);
        vec3 color = mix(uShallow, uMid, smoothstep(0.02, 0.72, depth));
        color = mix(color, uDeep, smoothstep(0.62, 1.65, depth));
        float rippleA = sin(vWorld.x * 12.0 + uTime * 0.8 + sin(vWorld.z * 3.0));
        float rippleB = sin(vWorld.z * 15.0 - uTime * 0.62 + sin(vWorld.x * 4.0));
        float glint = pow(max(0.0, rippleA * rippleB), 14.0);
        float caustic = pow(1.0 - abs(sin(vWorld.x * 3.2 + uTime * 0.42 + sin(vWorld.z * 2.5)) * sin(vWorld.z * 3.8 - uTime * 0.36)), 14.0);
        float dx = cos(vWorld.x * 2.25 + uTime * 0.72) * 0.94 + cos((vWorld.x + vWorld.z) * 5.4 + uTime * 0.36) * 0.65;
        float dz = cos(vWorld.z * 3.15 - uTime * 0.54) * 0.88 + cos((vWorld.x + vWorld.z) * 5.4 + uTime * 0.36) * 0.65;
        vec3 waveNormal = normalize(vec3(-dx * uWave * 0.12, 1.0, -dz * uWave * 0.12));
        vec3 viewDir = normalize(cameraPosition - vWorld);
        vec3 halfDir = normalize(viewDir + uSunDirection);
        float sunGlint = pow(max(dot(waveNormal, halfDir), 0.0), 150.0);
        float diagonal = pow(max(0.0, sin((vWorld.x * 0.72 + vWorld.z * 0.48) * 3.1 + uTime * 0.24)), 22.0);
        float fresnel = pow(1.0 - abs(dot(viewDir, vec3(0.0, 1.0, 0.0))), 3.0);
        color += vec3(0.16, 0.22, 0.17) * caustic * 0.34;
        color += vec3(0.24, 0.28, 0.23) * glint * 0.2;
        color += uSunColor * (sunGlint * 0.72 + diagonal * 0.035);
        color = mix(color, vec3(0.83, 0.94, 0.88), fresnel * 0.28);
        float lavaDistance = distance(vWorld.xz, uLavaPoint);
        float reflection = exp(-lavaDistance * 2.25) * (0.58 + 0.42 * sin(vWorld.z * 18.0 + vWorld.x * 7.0 + uTime * 2.2));
        color += vec3(1.0, 0.24, 0.025) * reflection * uHeat * 1.7;
        float alpha = mix(0.1, 0.42, depthNorm) * (1.0 - uTransparency * 0.28);
        alpha += fresnel * 0.05 + sunGlint * 0.08 + glint * 0.015;
        gl_FragColor = vec4(color, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  });
  const waterTopGeometry = new THREE.PlaneGeometry(WORLD_SIZE, WORLD_SIZE, 96, 96);
  waterTopGeometry.rotateX(-Math.PI / 2);
  const waterTop = new THREE.Mesh(waterTopGeometry, waterTopMaterial);
  waterTop.name = 'water-volume';
  waterTop.position.y = WATER_Y;
  waterTop.renderOrder = 3;
  exhibit.add(waterTop);

  const waterSideMaterial = new THREE.ShaderMaterial({
    uniforms: waterUniforms,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vWorld;
      void main() {
        vUv = uv;
        vec4 world = modelMatrix * vec4(position, 1.0);
        vWorld = world.xyz;
        gl_Position = projectionMatrix * viewMatrix * world;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uTransparency;
      uniform float uHeat;
      uniform vec3 uShallow;
      uniform vec3 uMid;
      uniform vec3 uDeep;
      uniform vec3 uSunDirection;
      uniform vec3 uSunColor;
      uniform vec2 uReefCenter;
      uniform vec2 uLavaPoint;
      varying vec2 vUv;
      varying vec3 vWorld;
      void main() {
        float depth = clamp(-vWorld.y / 1.9, 0.0, 1.0);
        vec3 color = mix(uShallow, uMid, smoothstep(0.0, 0.56, depth));
        color = mix(color, uDeep, smoothstep(0.42, 1.0, depth));
        float broad = sin(vWorld.x * 1.15 + vWorld.z * 0.85) * sin(vWorld.z * 1.35 - vWorld.x * 0.45);
        color *= 0.95 + broad * 0.06;
        float upperClear = 1.0 - smoothstep(0.0, 0.16, depth);
        color = mix(color, uShallow * 1.12, upperClear * 0.72);
        float reefShade = exp(-distance(vWorld.xz, uReefCenter) * 1.45) * 0.17;
        color *= 1.0 - reefShade;
        float softStreak = sin(vWorld.y * 3.2 + sin(vWorld.x * 0.8 + vWorld.z * 0.65) * 1.4 + uTime * 0.18) * 0.5 + 0.5;
        color += vec3(0.03, 0.09, 0.07) * softStreak * 0.18;
        vec2 outward = normalize(vWorld.xz + vec2(0.0001));
        vec2 sunHorizontal = normalize(uSunDirection.xz + vec2(0.0001));
        float warmEdge = pow(max(dot(outward, sunHorizontal), 0.0), 8.0) * (1.0 - depth) * 0.14;
        color += uSunColor * warmEdge;
        float lavaDistance = distance(vWorld.xz, uLavaPoint);
        float reflection = exp(-lavaDistance * 1.75) * (0.55 + 0.45 * sin(vWorld.y * 16.0 - uTime * 1.8));
        color += vec3(1.0, 0.22, 0.02) * reflection * uHeat * 1.35;
        float alpha = mix(0.1, 0.46, depth) * (1.0 - uTransparency * 0.3);
        gl_FragColor = vec4(color, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  });
  const waterSideGeometry = new THREE.PlaneGeometry(WORLD_SIZE, 1.9, 1, 12);
  const sideConfigs = [
    { x: 0, z: 5, ry: 0 },
    { x: 0, z: -5, ry: Math.PI },
    { x: 5, z: 0, ry: Math.PI / 2 },
    { x: -5, z: 0, ry: -Math.PI / 2 }
  ];
  for (const config of sideConfigs) {
    const side = new THREE.Mesh(waterSideGeometry, waterSideMaterial);
    side.name = `water-side-${config.x}-${config.z}`;
    side.position.set(config.x, -0.95, config.z);
    side.rotation.y = config.ry;
    side.renderOrder = 2;
    exhibit.add(side);
  }
  const waterEdges = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(10, 1.9, 10)), new THREE.LineBasicMaterial({ color: 0x9bd6ca, transparent: true, opacity: 0.34, depthWrite: false }));
  waterEdges.position.y = -0.95;
  waterEdges.renderOrder = 4;
  exhibit.add(waterEdges);
  const waterRimMaterial = new THREE.MeshBasicMaterial({ color: 0xd7fff4, transparent: true, opacity: 0.42, depthWrite: false, toneMapped: false });
  const waterRimGeometries = [
    { x: 0, z: 5, w: 10, d: 0.018 },
    { x: 0, z: -5, w: 10, d: 0.018 },
    { x: 5, z: 0, w: 0.018, d: 10 },
    { x: -5, z: 0, w: 0.018, d: 10 }
  ].map((config) => {
    const geometry = new THREE.BoxGeometry(config.w, 0.012, config.d);
    geometry.translate(config.x, 0.008, config.z);
    return geometry;
  });
  const waterRim = new THREE.Mesh(mergeGeometries(waterRimGeometries), waterRimMaterial);
  waterRim.name = 'water-rim';
  waterRim.renderOrder = 5;
  exhibit.add(waterRim);
  for (const geometry of waterRimGeometries) geometry.dispose();

  const causticMaterial = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 } },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: `
      varying vec3 vWorld;
      void main() {
        vec3 p = position + vec3(0.0, 0.018, 0.0);
        vec4 world = modelMatrix * vec4(p, 1.0);
        vWorld = world.xyz;
        gl_Position = projectionMatrix * viewMatrix * world;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      varying vec3 vWorld;
      void main() {
        if (vWorld.y > -0.06) discard;
        float a = sin(vWorld.x * 4.1 + uTime * 0.52 + sin(vWorld.z * 2.7));
        float b = sin(vWorld.z * 4.8 - uTime * 0.43 + sin(vWorld.x * 3.2));
        float c = sin((vWorld.x + vWorld.z) * 3.4 + uTime * 0.31);
        float caustic = pow(1.0 - abs(a * b), 18.0) + pow(1.0 - abs(c), 24.0) * 0.5;
        float fade = 1.0 - smoothstep(-0.3, -0.06, vWorld.y);
        gl_FragColor = vec4(vec3(0.78, 0.9, 0.64), caustic * 0.16 * fade);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  });
  const caustics = new THREE.Mesh(terrainGeometry, causticMaterial);
  caustics.name = 'seabed-caustics';
  caustics.renderOrder = 1;
  exhibit.add(caustics);

  const rockMaterial = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: rockTextures.map,
    bumpMap: rockTextures.bumpMap,
    bumpScale: 0.05,
    roughnessMap: rockTextures.roughnessMap,
    roughness: 0.93,
    metalness: 0.01,
    flatShading: true
  });
  const dummy = new THREE.Object3D();
  const rockRandom = mulberry32(73021);

  function setInstance(mesh, index, x, y, z, sx, sy, sz, rx, ry, rz, color) {
    dummy.position.set(x, y, z);
    dummy.rotation.set(rx, ry, rz);
    dummy.scale.set(sx, sy, sz);
    dummy.updateMatrix();
    mesh.setMatrixAt(index, dummy.matrix);
    if (color) mesh.setColorAt(index, color);
  }

  // 已按用户要求移除整簇玄武岩柱；保留原随机序列，避免其他地质细节重排。
  for (let i = 0; i < 22 * 10; i++) rockRandom();
  const columnColor = new THREE.Color();

  const rimCount = 38;
  const rimRocks = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), rockMaterial, rimCount);
  rimRocks.name = 'crater-rim';
  rimRocks.castShadow = true;
  rimRocks.receiveShadow = true;
  for (let i = 0; i < rimCount; i++) {
    const angle = i / rimCount * TAU + (rockRandom() - 0.5) * 0.08;
    const radius = 0.7 + (rockRandom() - 0.5) * 0.16;
    const x = CRATER.x + Math.cos(angle) * radius;
    const z = CRATER.y + Math.sin(angle) * radius;
    const y = terrainHeight(x, z);
    const scale = 0.15 + rockRandom() * 0.18;
    columnColor.set('#595b52').lerp(new THREE.Color('#916c4d'), rockRandom() * 0.42);
    setInstance(rimRocks, i, x, y + scale * 0.24, z, scale * (0.8 + rockRandom() * 0.6), scale * (0.55 + rockRandom() * 0.55), scale, rockRandom() * 2, rockRandom() * TAU, rockRandom() * 2, columnColor);
  }
  rimRocks.instanceMatrix.needsUpdate = true;
  rimRocks.instanceColor.needsUpdate = true;
  exhibit.add(rimRocks);

  const shelfCount = 26;
  const shelves = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), rockMaterial, shelfCount);
  shelves.name = 'rock-shelves';
  shelves.castShadow = true;
  shelves.receiveShadow = true;
  for (let i = 0; i < shelfCount; i++) {
    const band = Math.floor(i / 7);
    const angle = i / shelfCount * TAU + band * 0.38 + (rockRandom() - 0.5) * 0.12;
    const radius = 1.02 + band * 0.43 + (rockRandom() - 0.5) * 0.12;
    const x = CRATER.x + Math.cos(angle) * radius * 1.04;
    const z = CRATER.y + Math.sin(angle) * radius * 0.92;
    const y = terrainHeight(x, z);
    columnColor.set('#605d53').lerp(new THREE.Color('#9a7556'), rockRandom() * 0.55);
    setInstance(shelves, i, x, y + 0.015, z, 0.34 + rockRandom() * 0.34, 0.075 + rockRandom() * 0.075, 0.24 + rockRandom() * 0.24, (rockRandom() - 0.5) * 0.18, angle + Math.PI / 2 + (rockRandom() - 0.5) * 0.3, (rockRandom() - 0.5) * 0.16, columnColor);
  }
  shelves.instanceMatrix.needsUpdate = true;
  shelves.instanceColor.needsUpdate = true;
  exhibit.add(shelves);

  const ridgeMaterial = new THREE.MeshStandardMaterial({ color: 0x6a6255, map: rockTextures.map, bumpMap: rockTextures.bumpMap, bumpScale: 0.04, roughness: 0.95, flatShading: true, side: THREE.DoubleSide });
  function createRidgeGeometry(angle, startRadius, endRadius, width, ridgeHeight) {
    const positions = [];
    const uvs = [];
    const indices = [];
    const segments = 20;
    const radial = new THREE.Vector2(Math.cos(angle), Math.sin(angle));
    const side = new THREE.Vector2(-radial.y, radial.x);
    for (let i = 0; i <= segments; i++) {
      const t = i / segments;
      const radius = lerp(startRadius, endRadius, t);
      const wobble = Math.sin(t * 9 + angle * 3) * 0.035;
      const cx = CRATER.x + radial.x * (radius + wobble) * 1.04;
      const cz = CRATER.y + radial.y * (radius + wobble) * 0.92;
      for (let j = -1; j <= 1; j++) {
        const x = cx + side.x * width * j;
        const z = cz + side.y * width * j;
        const lift = j === 0 ? ridgeHeight * Math.sin(Math.PI * t) : 0.012;
        positions.push(x, terrainHeight(x, z) + lift, z);
        uvs.push((j + 1) * 0.5, t * 2);
      }
      if (i < segments) {
        const a = i * 3;
        const b = a + 3;
        indices.push(a, b, a + 1, b, b + 1, a + 1, a + 1, b + 1, a + 2, b + 1, b + 2, a + 2);
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    return geometry;
  }
  const ridgeGeometries = [];
  for (let i = 0; i < 10; i++) {
    const angle = i / 10 * TAU + 0.18 + (rockRandom() - 0.5) * 0.12;
    ridgeGeometries.push(createRidgeGeometry(angle, 0.76, 2.75 + rockRandom() * 0.3, 0.1 + rockRandom() * 0.07, 0.1 + rockRandom() * 0.09));
  }
  const ridges = new THREE.Mesh(mergeGeometries(ridgeGeometries), ridgeMaterial);
  ridges.name = 'radial-ridges';
  ridges.castShadow = true;
  ridges.receiveShadow = true;
  exhibit.add(ridges);
  for (const geometry of ridgeGeometries) geometry.dispose();

  function createStrataArc(radius, startAngle, arcLength, width, lift) {
    const positions = [];
    const uvs = [];
    const indices = [];
    const segments = 16;
    for (let i = 0; i <= segments; i++) {
      const t = i / segments;
      const angle = startAngle + arcLength * t;
      for (const side of [-1, 1]) {
        const r = radius + side * width;
        const x = CRATER.x + Math.cos(angle) * r * 1.04;
        const z = CRATER.y + Math.sin(angle) * r * 0.92;
        positions.push(x, terrainHeight(x, z) + lift + (side === 1 ? 0.028 : 0), z);
        uvs.push(t * 2, (side + 1) * 0.5);
      }
      if (i < segments) {
        const a = i * 2;
        indices.push(a, a + 2, a + 1, a + 2, a + 3, a + 1);
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    return geometry;
  }
  const strataGeometries = [];
  for (let level = 0; level < 7; level++) {
    const radius = 2.72 - level * 0.27;
    for (let arc = 0; arc < 3; arc++) {
      const start = arc * TAU / 3 + level * 0.31 + (rockRandom() - 0.5) * 0.18;
      strataGeometries.push(createStrataArc(radius, start, 0.72 + rockRandom() * 0.58, 0.035 + rockRandom() * 0.025, 0.012 + level * 0.002));
    }
  }
  const strataMaterial = new THREE.MeshStandardMaterial({ color: 0x585146, map: rockTextures.map, roughness: 1, flatShading: true, side: THREE.DoubleSide });
  const strataRibbons = new THREE.Mesh(mergeGeometries(strataGeometries), strataMaterial);
  strataRibbons.name = 'basalt-strata';
  strataRibbons.castShadow = true;
  strataRibbons.receiveShadow = true;
  exhibit.add(strataRibbons);
  for (const geometry of strataGeometries) geometry.dispose();

  function createGrooveGeometry(angle, startRadius, endRadius, width) {
    const positions = [];
    const indices = [];
    const segments = 22;
    const radial = new THREE.Vector2(Math.cos(angle), Math.sin(angle));
    const side = new THREE.Vector2(-radial.y, radial.x);
    for (let i = 0; i <= segments; i++) {
      const t = i / segments;
      const radius = lerp(startRadius, endRadius, t) + Math.sin(t * 8 + angle * 2) * 0.035;
      const cx = CRATER.x + radial.x * radius * 1.04;
      const cz = CRATER.y + radial.y * radius * 0.92;
      for (let j = -1; j <= 1; j++) {
        const x = cx + side.x * width * j;
        const z = cz + side.y * width * j;
        positions.push(x, terrainHeight(x, z) + (j === 0 ? 0.01 : 0.032), z);
      }
      if (i < segments) {
        const a = i * 3;
        const b = a + 3;
        indices.push(a, b, a + 1, b, b + 1, a + 1, a + 1, b + 1, a + 2, b + 1, b + 2, a + 2);
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    return geometry;
  }
  const grooveGeometries = [];
  for (const angle of [0.35, 1.25, 2.2, 3.35, 4.6, 5.4]) grooveGeometries.push(createGrooveGeometry(angle, 0.86, 2.75, 0.045 + rockRandom() * 0.025));
  const grooveMaterial = new THREE.MeshStandardMaterial({ color: 0x3b3a33, roughness: 1, flatShading: true, side: THREE.DoubleSide });
  const erosionGrooves = new THREE.Mesh(mergeGeometries(grooveGeometries), grooveMaterial);
  erosionGrooves.name = 'erosion-gullies';
  erosionGrooves.receiveShadow = true;
  exhibit.add(erosionGrooves);
  for (const geometry of grooveGeometries) geometry.dispose();

  const toeCount = lowPower ? 46 : 70;
  const toeDebris = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), rockMaterial, toeCount);
  toeDebris.name = 'slope-toe-debris';
  toeDebris.castShadow = true;
  toeDebris.receiveShadow = true;
  for (let i = 0; i < toeCount; i++) {
    const angle = rockRandom() * TAU;
    let radius = 2.45 + rockRandom() * 0.72;
    let x = CRATER.x + Math.cos(angle) * radius * 1.04;
    let z = CRATER.y + Math.sin(angle) * radius * 0.92;
    let y = terrainHeight(x, z);
    if (y < 0.04) { radius -= 0.28; x = CRATER.x + Math.cos(angle) * radius * 1.04; z = CRATER.y + Math.sin(angle) * radius * 0.92; y = terrainHeight(x, z); }
    const scale = 0.06 + rockRandom() * 0.14;
    columnColor.set('#4f5149').lerp(new THREE.Color('#947052'), rockRandom() * 0.58);
    setInstance(toeDebris, i, x, y + scale * 0.25, z, scale * (0.8 + rockRandom() * 0.8), scale * 0.62, scale * (0.8 + rockRandom() * 0.6), rockRandom() * 2, rockRandom() * TAU, rockRandom() * 2, columnColor);
  }
  toeDebris.instanceMatrix.needsUpdate = true;
  toeDebris.instanceColor.needsUpdate = true;
  exhibit.add(toeDebris);

  const shoreCount = 168;
  const shoreRocks = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), rockMaterial, shoreCount);
  shoreRocks.name = 'shore-scree';
  shoreRocks.castShadow = true;
  shoreRocks.receiveShadow = true;
  for (let i = 0; i < shoreCount; i++) {
    const angle = rockRandom() * TAU;
    const radius = coastRadius(angle) + (rockRandom() - 0.42) * 0.38;
    const x = Math.cos(angle) * radius * 1.04 - 0.08;
    const z = Math.sin(angle) * radius * 0.94 - 0.03;
    const y = terrainHeight(x, z);
    const scale = 0.09 + Math.pow(rockRandom(), 1.8) * 0.29;
    columnColor.set('#50534b').lerp(new THREE.Color('#8a6e54'), rockRandom() * 0.55);
    setInstance(shoreRocks, i, x, y + scale * 0.25, z, scale * (0.8 + rockRandom() * 0.7), scale * (0.55 + rockRandom() * 0.55), scale, rockRandom() * 2, rockRandom() * TAU, rockRandom() * 2, columnColor);
  }
  shoreRocks.instanceMatrix.needsUpdate = true;
  shoreRocks.instanceColor.needsUpdate = true;
  exhibit.add(shoreRocks);

  const reefCount = 9;
  const reefs = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, flatShading: true }), reefCount);
  reefs.name = 'underwater-reefs';
  reefs.castShadow = true;
  reefs.receiveShadow = true;
  const reefSpots = [[2.35, 3.15], [3.18, 2.55], [1.72, 3.72], [3.7, 1.72], [2.92, 3.82], [1.18, 3.55], [3.92, 2.9], [2.05, 4.18], [3.45, 3.45]];
  for (let i = 0; i < reefCount; i++) {
    const [x, z] = reefSpots[i];
    const y = terrainHeight(x, z);
    const scale = 0.34 + rockRandom() * 0.34;
    columnColor.set('#202b29').lerp(new THREE.Color('#3e4840'), rockRandom() * 0.6);
    setInstance(reefs, i, x, y + scale * 0.38, z, scale * 1.15, scale * 0.72, scale, rockRandom(), rockRandom() * TAU, rockRandom(), columnColor);
  }
  reefs.instanceMatrix.needsUpdate = true;
  reefs.instanceColor.needsUpdate = true;
  exhibit.add(reefs);

  const seabedPebbleCount = 130;
  const seabedPebbles = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.96, flatShading: true }), seabedPebbleCount);
  seabedPebbles.name = 'seabed-pebbles';
  seabedPebbles.receiveShadow = true;
  for (let i = 0; i < seabedPebbleCount; i++) {
    let x = 0, z = 0, y = 0;
    for (let attempt = 0; attempt < 20; attempt++) {
      x = (rockRandom() - 0.5) * 9.4;
      z = (rockRandom() - 0.5) * 9.4;
      y = terrainHeight(x, z);
      if (y < -0.28) break;
    }
    const scale = 0.025 + rockRandom() * 0.075;
    columnColor.set('#9b947b').lerp(new THREE.Color('#5c6154'), rockRandom() * 0.7);
    setInstance(seabedPebbles, i, x, y + scale * 0.35, z, scale * (0.8 + rockRandom() * 0.7), scale * 0.55, scale, rockRandom() * 2, rockRandom() * TAU, rockRandom() * 2, columnColor);
  }
  seabedPebbles.instanceMatrix.needsUpdate = true;
  seabedPebbles.instanceColor.needsUpdate = true;
  exhibit.add(seabedPebbles);

  const fishSchool = new THREE.Group();
  fishSchool.name = 'fish-school';
  exhibit.add(fishSchool);
  const fishBodyGeometry = new THREE.SphereGeometry(1, 14, 9);
  const fishTailGeometry = new THREE.BufferGeometry();
  fishTailGeometry.setAttribute('position', new THREE.Float32BufferAttribute([
    0, 0, 0,
    -0.17, 0.105, 0,
    -0.125, 0, 0,
    -0.17, -0.105, 0
  ], 3));
  fishTailGeometry.setIndex([0, 1, 2, 0, 2, 3]);
  fishTailGeometry.computeVertexNormals();
  const fishFinGeometry = new THREE.BufferGeometry();
  fishFinGeometry.setAttribute('position', new THREE.Float32BufferAttribute([
    0, 0, 0,
    -0.075, -0.035, 0.075,
    -0.105, 0, 0.015
  ], 3));
  fishFinGeometry.setIndex([0, 1, 2]);
  fishFinGeometry.computeVertexNormals();
  const fishEyeGeometry = new THREE.SphereGeometry(0.012, 6, 4);
  const fishEyeMaterial = new THREE.MeshBasicMaterial({ color: 0x08161d });
  const fishMaterials = [
    new THREE.MeshPhysicalMaterial({ color: 0x3f8fb3, roughness: 0.42, metalness: 0.08, clearcoat: 0.35, clearcoatRoughness: 0.25, emissive: 0x0b2f44, emissiveIntensity: 0.28, flatShading: true }),
    new THREE.MeshPhysicalMaterial({ color: 0x5aa7bd, roughness: 0.46, metalness: 0.05, clearcoat: 0.3, clearcoatRoughness: 0.28, emissive: 0x0b2f44, emissiveIntensity: 0.24, flatShading: true }),
    new THREE.MeshPhysicalMaterial({ color: 0x2f789c, roughness: 0.4, metalness: 0.1, clearcoat: 0.4, clearcoatRoughness: 0.22, emissive: 0x08283a, emissiveIntensity: 0.3, flatShading: true })
  ];
  const fishFinMaterial = new THREE.MeshStandardMaterial({ color: 0x3d86a6, roughness: 0.55, metalness: 0.02, side: THREE.DoubleSide, flatShading: true });
  const fishPaths = [
    { cx: 0.15, cz: 4.02, rx: 1.55, rz: 0.36, y: -0.52, speed: 0.15, phase: 0.2 },
    { cx: -2.35, cz: 3.72, rx: 1.12, rz: 0.4, y: -0.92, speed: -0.12, phase: 1.7 },
    { cx: 3.98, cz: 2.12, rx: 0.4, rz: 0.82, y: -0.7, speed: 0.17, phase: 3.1 },
    { cx: -3.96, cz: 1.78, rx: 0.36, rz: 0.7, y: -0.48, speed: -0.14, phase: 4.2 },
    { cx: 1.85, cz: 4.34, rx: 0.82, rz: 0.24, y: -0.32, speed: 0.11, phase: 5.3 }
  ];
  const fishBodyMaterial = fishMaterials[0].clone();
  fishBodyMaterial.color.set(0xffffff);
  const fishBodyInstances = new THREE.InstancedMesh(fishBodyGeometry, fishBodyMaterial, fishPaths.length);
  const fishTailInstances = new THREE.InstancedMesh(fishTailGeometry, fishFinMaterial, fishPaths.length);
  const fishFinInstances = new THREE.InstancedMesh(fishFinGeometry, fishFinMaterial, fishPaths.length * 2);
  const fishEyeInstances = new THREE.InstancedMesh(fishEyeGeometry, fishEyeMaterial, fishPaths.length * 2);
  fishBodyInstances.name = 'fish-bodies';
  fishTailInstances.name = 'fish-tails';
  fishFinInstances.name = 'fish-fins';
  fishEyeInstances.name = 'fish-eyes';
  for (const instances of [fishBodyInstances, fishTailInstances, fishFinInstances, fishEyeInstances]) {
    instances.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    instances.frustumCulled = false;
    fishSchool.add(instances);
  }
  const fishStates = [];
  for (let i = 0; i < fishPaths.length; i++) {
    const path = fishPaths[i];
    const group = new THREE.Group();
    group.name = `fish-${i}`;
    group.scale.setScalar(0.9 + i * 0.05);
    fishSchool.add(group);
    fishBodyInstances.setColorAt(i, fishMaterials[i % fishMaterials.length].color);
    fishStates.push({ group, path, angle: 0, tailAngle: 0, position: new THREE.Vector3() });
  }
  fishBodyInstances.instanceColor.needsUpdate = true;
  const fishPartMatrix = new THREE.Matrix4();
  const fishLocalMatrix = new THREE.Matrix4();
  const fishPartPosition = new THREE.Vector3();
  const fishPartScale = new THREE.Vector3();
  const fishPartQuaternion = new THREE.Quaternion();
  const fishPartEuler = new THREE.Euler();
  function setFishPart(instances, index, groupMatrix, position, rotation, scale) {
    fishPartPosition.set(position[0], position[1], position[2]);
    fishPartEuler.set(rotation[0], rotation[1], rotation[2]);
    fishPartQuaternion.setFromEuler(fishPartEuler);
    fishPartScale.set(scale[0], scale[1], scale[2]);
    fishLocalMatrix.compose(fishPartPosition, fishPartQuaternion, fishPartScale);
    fishPartMatrix.multiplyMatrices(groupMatrix, fishLocalMatrix);
    instances.setMatrixAt(index, fishPartMatrix);
  }

  function updateFish(dt) {
    const reefSpots = [[2.35, 3.15], [3.18, 2.55], [1.72, 3.72], [3.7, 1.72], [2.92, 3.82]];
    for (let i = 0; i < fishStates.length; i++) {
      const fish = fishStates[i];
      const path = fish.path;
      const t = simTime * path.speed + path.phase;
      let x = path.cx + Math.cos(t) * path.rx;
      let z = path.cz + Math.sin(t) * path.rz;
      for (let attempt = 0; attempt < 4 && terrainHeight(x, z) > -0.3; attempt++) {
        const length = Math.max(0.001, Math.hypot(x, z));
        x += x / length * 0.38;
        z += z / length * 0.38;
      }
      if (terrainHeight(x, z) > -0.3) {
        x = clamp(x, -3.6, 3.6);
        z = 4.15;
      }
      for (const [rx, rz] of reefSpots) {
        const dx = x - rx, dz = z - rz;
        const distance = Math.hypot(dx, dz);
        if (distance < 0.58 && distance > 0.001) {
          x += dx / distance * (0.58 - distance);
          z += dz / distance * (0.58 - distance);
        }
      }
      const ground = terrainHeight(x, z);
      const ceiling = -0.14;
      const floor = Math.min(ceiling - 0.14, ground + 0.16);
      const y = clamp(path.y + Math.sin(t * 1.8 + i) * 0.09, floor, ceiling);
      fish.position.set(x, y, z);
      fish.group.position.copy(fish.position);
      const dx = -Math.sin(t) * path.rx * path.speed;
      const dz = Math.cos(t) * path.rz * path.speed;
      const targetAngle = Math.atan2(-dz, dx);
      let deltaAngle = targetAngle - fish.angle;
      deltaAngle = Math.atan2(Math.sin(deltaAngle), Math.cos(deltaAngle));
      fish.angle += deltaAngle * Math.min(1, dt * 4.2);
      fish.group.rotation.y = fish.angle;
      fish.group.rotation.z = Math.sin(t * 2.1) * 0.045;
      fish.group.updateMatrix();
      fish.tailAngle = Math.sin(simTime * 8.2 + path.phase) * 0.48;
      const finAngle = Math.sin(simTime * 5.4 + path.phase) * 0.22;
      setFishPart(fishBodyInstances, i, fish.group.matrix, [0, 0, 0], [0, 0, 0], [0.17, 0.072, 0.052]);
      setFishPart(fishTailInstances, i, fish.group.matrix, [-0.145, 0, 0], [0, fish.tailAngle, 0], [1, 1, 1]);
      setFishPart(fishFinInstances, i * 2, fish.group.matrix, [0.025, -0.018, 0.043], [finAngle, 0, 0], [1, 1, 1]);
      setFishPart(fishFinInstances, i * 2 + 1, fish.group.matrix, [0.025, -0.018, -0.043], [-finAngle, 0, 0], [1, 1, -1]);
      setFishPart(fishEyeInstances, i * 2, fish.group.matrix, [0.125, 0.022, 0.043], [0, 0, 0], [1, 1, 1]);
      setFishPart(fishEyeInstances, i * 2 + 1, fish.group.matrix, [0.125, 0.022, -0.043], [0, 0, 0], [1, 1, 1]);
    }
    fishBodyInstances.instanceMatrix.needsUpdate = true;
    fishTailInstances.instanceMatrix.needsUpdate = true;
    fishFinInstances.instanceMatrix.needsUpdate = true;
    fishEyeInstances.instanceMatrix.needsUpdate = true;
  }

  const vegetationCount = 150;
  const vegetation = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, flatShading: true }), vegetationCount);
  vegetation.name = 'vegetation';
  vegetation.castShadow = true;
  let vegetationIndex = 0;
  for (let attempt = 0; attempt < 1200 && vegetationIndex < vegetationCount; attempt++) {
    const angle = rockRandom() * TAU;
    const radius = Math.sqrt(rockRandom()) * (coastRadius(angle) - 0.25);
    const x = Math.cos(angle) * radius * 1.04 - 0.08;
    const z = Math.sin(angle) * radius * 0.94 - 0.03;
    const y = terrainHeight(x, z);
    const beach = gaussian2(x, z, -1.95, 2.18, 1.75, 1.0);
    if (y < 0.28 || y > 2.35 || beach > 0.3) continue;
    const scale = 0.07 + rockRandom() * 0.11;
    columnColor.set('#667052').lerp(new THREE.Color('#92906a'), rockRandom() * 0.65);
    setInstance(vegetation, vegetationIndex++, x, y + scale * 0.32, z, scale * 1.35, scale * 0.48, scale, 0, rockRandom() * TAU, 0, columnColor);
  }
  vegetation.count = vegetationIndex;
  vegetation.instanceMatrix.needsUpdate = true;
  if (vegetation.instanceColor) vegetation.instanceColor.needsUpdate = true;
  exhibit.add(vegetation);

  const screeCount = 90;
  const scree = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), rockMaterial, screeCount);
  scree.name = 'volcanic-scree';
  scree.castShadow = true;
  for (let i = 0; i < screeCount; i++) {
    const angle = rockRandom() * TAU;
    const radius = 0.85 + rockRandom() * 1.9;
    const x = CRATER.x + Math.cos(angle) * radius;
    const z = CRATER.y + Math.sin(angle) * radius * 0.9;
    const y = terrainHeight(x, z);
    const scale = 0.035 + rockRandom() * 0.085;
    columnColor.set('#55584f').lerp(new THREE.Color('#947052'), rockRandom() * 0.55);
    setInstance(scree, i, x, y + scale * 0.25, z, scale, scale * 0.65, scale * 1.2, rockRandom() * 2, rockRandom() * TAU, rockRandom() * 2, columnColor);
  }
  scree.instanceMatrix.needsUpdate = true;
  scree.instanceColor.needsUpdate = true;
  exhibit.add(scree);

  const slopeStoneCount = lowPower ? 130 : 220;
  const slopeStones = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), rockMaterial, slopeStoneCount);
  slopeStones.name = 'slope-stones';
  slopeStones.castShadow = true;
  slopeStones.receiveShadow = true;
  let slopeStoneIndex = 0;
  for (let attempt = 0; attempt < 1600 && slopeStoneIndex < slopeStoneCount; attempt++) {
    const angle = rockRandom() * TAU;
    const radius = 0.85 + Math.sqrt(rockRandom()) * 2.25;
    const x = CRATER.x + Math.cos(angle) * radius * 1.04;
    const z = CRATER.y + Math.sin(angle) * radius * 0.92;
    const y = terrainHeight(x, z);
    if (y < 0.32 || gaussian2(x, z, -1.95, 2.18, 1.75, 1.0) > 0.3) continue;
    const scale = 0.025 + Math.pow(rockRandom(), 1.7) * 0.11;
    columnColor.set('#56584f').lerp(new THREE.Color('#9a7556'), rockRandom() * 0.62);
    setInstance(slopeStones, slopeStoneIndex++, x, y + scale * 0.28, z, scale * (0.8 + rockRandom() * 0.8), scale * (0.5 + rockRandom() * 0.55), scale, rockRandom() * 2, rockRandom() * TAU, rockRandom() * 2, columnColor);
  }
  slopeStones.count = slopeStoneIndex;
  slopeStones.instanceMatrix.needsUpdate = true;
  if (slopeStones.instanceColor) slopeStones.instanceColor.needsUpdate = true;
  exhibit.add(slopeStones);

  const lavaCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(CRATER.x, 0, CRATER.y),
    new THREE.Vector3(-0.38, 0, -0.13),
    new THREE.Vector3(-0.02, 0, 0.3),
    new THREE.Vector3(0.4, 0, 0.72),
    new THREE.Vector3(0.86, 0, 1.12),
    new THREE.Vector3(1.34, 0, 1.52),
    new THREE.Vector3(1.82, 0, 1.88),
    new THREE.Vector3(2.28, 0, 2.2)
  ], false, 'catmullrom', 0.35);
  const lavaSegments = 112;
  const lavaAcross = 6;
  const lavaPositions = [];
  const lavaOffsets = [];
  const lavaSlopes = [];
  const lavaSides = [];
  const lavaTs = [];
  const lavaIndices = [];
  for (let i = 0; i <= lavaSegments; i++) {
    const t = i / lavaSegments;
    const center = lavaCurve.getPoint(t);
    const tangent = lavaCurve.getTangent(t).normalize();
    const side = new THREE.Vector2(-tangent.z, tangent.x).normalize();
    const width = 0.15 + Math.sin(Math.PI * t) * 0.16 + t * 0.04;
    for (let j = 0; j <= lavaAcross; j++) {
      const across = j / lavaAcross * 2 - 1;
      const offset = side.clone().multiplyScalar(across * width);
      const x = center.x + offset.x;
      const z = center.z + offset.y;
      lavaPositions.push(center.x, terrainHeight(center.x, center.z) + 0.055, center.z);
      lavaOffsets.push(offset.x, offset.y);
      lavaSlopes.push(terrainHeight(x, z) - terrainHeight(center.x, center.z));
      lavaSides.push(across);
      lavaTs.push(t);
      if (i < lavaSegments && j < lavaAcross) {
        const a = i * (lavaAcross + 1) + j;
        const b = a + lavaAcross + 1;
        lavaIndices.push(a, b, a + 1, b, b + 1, a + 1);
      }
    }
  }
  const lavaGeometry = new THREE.BufferGeometry();
  lavaGeometry.setAttribute('position', new THREE.Float32BufferAttribute(lavaPositions, 3));
  lavaGeometry.setAttribute('aOffset', new THREE.Float32BufferAttribute(lavaOffsets, 2));
  lavaGeometry.setAttribute('aSlope', new THREE.Float32BufferAttribute(lavaSlopes, 1));
  lavaGeometry.setAttribute('aSide', new THREE.Float32BufferAttribute(lavaSides, 1));
  lavaGeometry.setAttribute('aT', new THREE.Float32BufferAttribute(lavaTs, 1));
  lavaGeometry.setIndex(lavaIndices);
  lavaGeometry.computeVertexNormals();
  const gullyPositions = [];
  const gullyIndices = [];
  for (let i = 0; i <= lavaSegments; i++) {
    const t = i / lavaSegments;
    const center = lavaCurve.getPoint(t);
    const tangent = lavaCurve.getTangent(t).normalize();
    const side = new THREE.Vector2(-tangent.z, tangent.x).normalize();
    const width = 0.23 + Math.sin(Math.PI * t) * 0.12;
    for (let j = -1; j <= 1; j++) {
      const x = center.x + side.x * width * j;
      const z = center.z + side.y * width * j;
      gullyPositions.push(x, terrainHeight(x, z) + (j === 0 ? 0.016 : 0.038), z);
    }
    if (i < lavaSegments) {
      const a = i * 3;
      const b = a + 3;
      gullyIndices.push(a, b, a + 1, b, b + 1, a + 1, a + 1, b + 1, a + 2, b + 1, b + 2, a + 2);
    }
  }
  const lavaGullyGeometry = new THREE.BufferGeometry();
  lavaGullyGeometry.setAttribute('position', new THREE.Float32BufferAttribute(gullyPositions, 3));
  lavaGullyGeometry.setIndex(gullyIndices);
  lavaGullyGeometry.computeVertexNormals();
  const lavaGully = new THREE.Mesh(lavaGullyGeometry, new THREE.MeshStandardMaterial({ color: 0x403b33, roughness: 1, flatShading: true, side: THREE.DoubleSide }));
  lavaGully.name = 'lava-gully';
  lavaGully.receiveShadow = true;
  exhibit.add(lavaGully);
  const lavaUniforms = {
    uTime: { value: 0 },
    uProgress: { value: 0 },
    uHeat: { value: 0 },
    uWidth: { value: 1 },
    uViscosity: { value: 0.48 }
  };
  const lavaMaterial = new THREE.ShaderMaterial({
    uniforms: lavaUniforms,
    side: THREE.DoubleSide,
    vertexShader: `
      uniform float uWidth;
      attribute vec2 aOffset;
      attribute float aSlope;
      attribute float aSide;
      attribute float aT;
      varying float vSide;
      varying float vT;
      void main() {
        vSide = aSide;
        vT = aT;
        vec3 p = position;
        p.xz += aOffset * uWidth;
        p.y += aSlope * uWidth + 0.008;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uProgress;
      uniform float uHeat;
      uniform float uViscosity;
      varying float vSide;
      varying float vT;
      void main() {
        if (vT > uProgress || uProgress < 0.001) discard;
        float edge = abs(vSide);
        float core = 1.0 - smoothstep(0.08, 0.62, edge);
        float flow = sin(vT * 105.0 - uTime * (2.2 + (1.0 - uViscosity) * 4.0) + sin(vSide * 8.0 + vT * 24.0) * 1.7);
        float cells = sin(vT * 48.0 + vSide * 13.0 - uTime * 1.3) * 0.5 + 0.5;
        float heat = uHeat * (0.72 + flow * 0.16 + cells * 0.12);
        vec3 crust = vec3(0.075, 0.026, 0.018);
        vec3 red = vec3(0.58, 0.045, 0.006);
        vec3 orange = vec3(1.0, 0.22, 0.008);
        vec3 yellow = vec3(1.0, 0.72, 0.16);
        vec3 color = mix(crust, red, smoothstep(0.02, 0.32, heat));
        color = mix(color, orange, smoothstep(0.25, 0.72, heat));
        color = mix(color, yellow, core * smoothstep(0.58, 1.0, heat));
        float crustEdge = smoothstep(0.58, 0.98, edge) * (0.45 + cells * 0.55);
        color = mix(color, crust, crustEdge * (1.0 - heat * 0.55));
        float crackA = abs(sin(vT * 92.0 + sin(vSide * 9.0) * 2.2 - uTime * 0.35));
        float crackB = abs(sin(vSide * 17.0 + vT * 37.0 + uTime * 0.18));
        float crackMask = smoothstep(0.035, 0.14, min(crackA, crackB));
        color = mix(color * 0.52, color, crackMask);
        float leading = 1.0 - smoothstep(uProgress - 0.035, uProgress, vT);
        color += vec3(1.0, 0.18, 0.01) * leading * uHeat * 0.4;
        gl_FragColor = vec4(color * (0.72 + heat * 1.45), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  });
  const lavaRibbon = new THREE.Mesh(lavaGeometry, lavaMaterial);
  lavaRibbon.name = 'lava-channel';
  lavaRibbon.frustumCulled = false;
  exhibit.add(lavaRibbon);

  const craterCenterHeight = terrainHeight(CRATER.x, CRATER.y);
  const craterLavaRadius = 0.66;
  const craterLavaRings = lowPower ? 18 : 26;
  const craterLavaSegments = lowPower ? 64 : 96;
  const craterLavaPositions = [];
  const craterLavaUvs = [];
  const craterLavaIndices = [];
  for (let ring = 0; ring <= craterLavaRings; ring++) {
    const radial = ring / craterLavaRings;
    for (let segment = 0; segment <= craterLavaSegments; segment++) {
      const angle = segment / craterLavaSegments * TAU;
      const brokenEdge = 1 + Math.sin(angle * 5 + 0.4) * 0.035 + Math.sin(angle * 9 - 1.2) * 0.018;
      const radius = craterLavaRadius * radial * brokenEdge;
      const x = CRATER.x + Math.cos(angle) * radius;
      const z = CRATER.y + Math.sin(angle) * radius;
      const bowlFloor = terrainHeight(x, z);
      const fluidLevel = craterCenterHeight + 0.22 - radial * radial * 0.06;
      const y = Math.max(bowlFloor + 0.055, fluidLevel) - craterCenterHeight;
      craterLavaPositions.push(x - CRATER.x, y, z - CRATER.y);
      craterLavaUvs.push(Math.cos(angle) * radial * 0.5 + 0.5, Math.sin(angle) * radial * 0.5 + 0.5);
      if (ring < craterLavaRings && segment < craterLavaSegments) {
        const a = ring * (craterLavaSegments + 1) + segment;
        const b = a + craterLavaSegments + 1;
        craterLavaIndices.push(a, b, a + 1, b, b + 1, a + 1);
      }
    }
  }
  const craterLavaGeometry = new THREE.BufferGeometry();
  craterLavaGeometry.setAttribute('position', new THREE.Float32BufferAttribute(craterLavaPositions, 3));
  craterLavaGeometry.setAttribute('uv', new THREE.Float32BufferAttribute(craterLavaUvs, 2));
  craterLavaGeometry.setIndex(craterLavaIndices);
  craterLavaGeometry.computeVertexNormals();
  const craterUniforms = { uTime: { value: 0 }, uHeat: { value: 0.08 } };
  const craterLavaMaterial = new THREE.ShaderMaterial({
    uniforms: craterUniforms,
    side: THREE.DoubleSide,
    vertexShader: `
      uniform float uTime;
      uniform float uHeat;
      varying vec2 vUv;
      varying float vRipple;
      void main() {
        vUv = uv;
        vec3 p = position;
        vec2 centered = (uv - 0.5) * 2.0;
        float radius = length(centered);
        float angle = atan(centered.y, centered.x);
        float edge = 1.0 + sin(angle * 5.0 + uTime * 0.22) * 0.018 + sin(angle * 9.0 - uTime * 0.16) * 0.01;
        p.xz *= edge;
        float broad = sin(p.x * 8.5 + uTime * 1.35 + sin(p.z * 6.0 - uTime * 0.7));
        float crossWave = sin(p.z * 11.0 - uTime * 1.1 + sin(p.x * 4.5 + uTime * 0.5));
        float ripple = (broad * 0.6 + crossWave * 0.4) * (0.008 + uHeat * 0.026);
        float dome = (1.0 - radius * radius) * (0.018 + uHeat * 0.085);
        p.y += ripple + dome;
        vRipple = ripple;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uHeat;
      varying vec2 vUv;
      varying float vRipple;
      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }
      float noise21(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x),
                   mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x), f.y);
      }
      float fbm21(vec2 p) {
        float value = 0.0;
        float amplitude = 0.55;
        for (int i = 0; i < 4; i++) {
          value += noise21(p) * amplitude;
          p = p * 2.03 + vec2(17.1, 9.2);
          amplitude *= 0.48;
        }
        return value;
      }
      void main() {
        vec2 p = (vUv - 0.5) * 2.0;
        float radius = length(p);
        if (radius > 0.985) discard;
        float time = uTime;
        vec2 drift = vec2(time * 0.11, -time * 0.07);
        vec2 warp = vec2(
          fbm21(p * 2.7 + drift),
          fbm21(p * 2.7 - drift + vec2(8.3, 2.8))
        );
        vec2 flow = p + (warp - 0.5) * 0.62;
        float body = fbm21(flow * 3.4 + vec2(-time * 0.16, time * 0.12));
        float fine = fbm21(flow * 7.2 + vec2(time * 0.08, -time * 0.14));
        float fissureWave = abs(sin((flow.x * 0.82 + flow.y * 0.56) * 10.0 + body * 9.0 - time * 0.85));
        float fissure = 1.0 - smoothstep(0.025, 0.15, fissureWave);
        float crust = smoothstep(0.5, 0.7, body + fine * 0.16 + sin(flow.x * 5.0 - flow.y * 4.0 + time * 0.24) * 0.06);
        float heat = clamp(uHeat * (0.86 + body * 0.2 + vRipple * 2.0), 0.0, 1.0);
        float molten = smoothstep(0.1, 0.86, heat);
        vec3 coldCrust = vec3(0.075, 0.022, 0.012);
        vec3 redLava = vec3(0.62, 0.055, 0.008);
        vec3 orangeLava = vec3(1.0, 0.24, 0.012);
        vec3 yellowLava = vec3(1.0, 0.72, 0.16);
        vec3 color = mix(coldCrust, redLava, molten);
        color = mix(color, orangeLava, molten * (1.0 - crust * 0.72));
        color = mix(color, yellowLava, fissure * molten * (0.58 + fine * 0.32));
        color = mix(color, coldCrust, crust * molten * 0.72);
        float rimCrust = smoothstep(0.74, 0.98, radius);
        color = mix(color, coldCrust, rimCrust * (0.42 + (1.0 - heat) * 0.4));
        color += orangeLava * fissure * molten * 0.28;
        gl_FragColor = vec4(color * (0.82 + heat * 1.45), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  });
  const craterLava = new THREE.Mesh(craterLavaGeometry, craterLavaMaterial);
  craterLava.name = 'crater-bowl';
  craterLava.position.set(CRATER.x, craterCenterHeight + 0.12, CRATER.y);
  exhibit.add(craterLava);

  const crackMaterial = new THREE.MeshBasicMaterial({ color: 0xff6a16, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, side: THREE.DoubleSide });
  const crackGeometries = [];
  for (let i = 0; i < 7; i++) {
    const positions = [];
    const indices = [];
    const baseAngle = i / 7 * TAU + 0.15;
    for (let j = 0; j < 6; j++) {
      const t = j / 5;
      const angle = baseAngle + Math.sin(t * 7 + i) * 0.055;
      const radius = lerp(0.43, 0.66, t);
      const cx = CRATER.x + Math.cos(angle) * radius;
      const cz = CRATER.y + Math.sin(angle) * radius;
      const width = 0.009 + Math.sin(t * Math.PI) * 0.009;
      for (const side of [-1, 1]) {
        const x = cx - Math.sin(angle) * width * side;
        const z = cz + Math.cos(angle) * width * side;
        positions.push(x, terrainHeight(x, z) + 0.035, z);
      }
      if (j < 5) {
        const a = j * 2;
        indices.push(a, a + 2, a + 1, a + 2, a + 3, a + 1);
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    crackGeometries.push(geometry);
  }
  const craterCracks = new THREE.Mesh(mergeGeometries(crackGeometries), crackMaterial);
  craterCracks.name = 'crater-glow-cracks';
  craterCracks.renderOrder = 5;
  exhibit.add(craterCracks);
  for (const geometry of crackGeometries) geometry.dispose();

  const fountainUniforms = { uTime: { value: 0 }, uStrength: { value: 0 } };
  const fountainMaterial = new THREE.ShaderMaterial({
    uniforms: fountainUniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      uniform float uTime;
      uniform float uStrength;
      varying vec2 vUv;
      void main() {
        float edge = sin(vUv.x * 3.14159265);
        float flicker = 0.72 + 0.28 * sin(vUv.y * 24.0 - uTime * 18.0);
        float alpha = edge * (1.0 - smoothstep(0.55, 1.0, vUv.y)) * uStrength * flicker;
        vec3 color = mix(vec3(1.0, 0.16, 0.01), vec3(1.0, 0.72, 0.12), 1.0 - vUv.y);
        gl_FragColor = vec4(color * 1.8, alpha * 0.72);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  });
  const fountain = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.07, 1.45, 18, 1, true), fountainMaterial);
  fountain.name = 'eruption-fountain';
  fountain.position.set(CRATER.x, craterLava.position.y + 0.72, CRATER.y);
  fountain.visible = false;
  fountain.renderOrder = 6;
  exhibit.add(fountain);

  const craterLight = new THREE.PointLight(0xff5a16, 0, 8, 2);
  craterLight.position.set(CRATER.x, craterLava.position.y + 0.65, CRATER.y);
  scene.add(craterLight);
  const lavaLight = new THREE.PointLight(0xff3d0a, 0, 5, 2);
  scene.add(lavaLight);

  class ParticlePool {
    constructor(count, geometry, material) {
      this.count = count;
      this.cursor = 0;
      this.positions = new Float32Array(count * 3);
      this.velocity = new Float32Array(count * 3);
      this.life = new Float32Array(count);
      this.maxLife = new Float32Array(count);
      this.active = new Uint8Array(count);
      this.alpha = new Float32Array(count);
      this.size = new Float32Array(count);
      this.shade = new Float32Array(count);
      this.color = new Float32Array(count * 3);
      for (let i = 0; i < count; i++) this.positions[i * 3 + 1] = -100;
      geometry.setAttribute('position', new THREE.BufferAttribute(this.positions, 3).setUsage(THREE.DynamicDrawUsage));
      geometry.setAttribute('aAlpha', new THREE.BufferAttribute(this.alpha, 1).setUsage(THREE.DynamicDrawUsage));
      geometry.setAttribute('aSize', new THREE.BufferAttribute(this.size, 1).setUsage(THREE.DynamicDrawUsage));
      geometry.setAttribute('aShade', new THREE.BufferAttribute(this.shade, 1).setUsage(THREE.DynamicDrawUsage));
      geometry.setAttribute('aColor', new THREE.BufferAttribute(this.color, 3).setUsage(THREE.DynamicDrawUsage));
      this.geometry = geometry;
      this.material = material;
      this.points = new THREE.Points(geometry, material);
      this.points.name = `${material === sparkMaterial ? 'spark-emitter' : 'smoke-emitter'}`;
      this.points.frustumCulled = false;
      this.points.renderOrder = 6;
      scene.add(this.points);
    }
    spawn() {
      for (let n = 0; n < this.count; n++) {
        const index = (this.cursor + n) % this.count;
        if (!this.active[index]) {
          this.cursor = (index + 1) % this.count;
          this.active[index] = 1;
          return index;
        }
      }
      return -1;
    }
    kill(index) {
      this.active[index] = 0;
      this.alpha[index] = 0;
      this.size[index] = 0;
      this.positions[index * 3 + 1] = -100;
    }
    clear() {
      this.active.fill(0);
      this.alpha.fill(0);
      this.size.fill(0);
      for (let i = 0; i < this.count; i++) this.positions[i * 3 + 1] = -100;
      this.cursor = 0;
      this.upload();
    }
    upload() {
      for (const name of ['position', 'aAlpha', 'aSize', 'aShade', 'aColor']) this.geometry.attributes[name].needsUpdate = true;
    }
  }

  const sparkGeometry = new THREE.BufferGeometry();
  const sparkMaterial = new THREE.ShaderMaterial({
    uniforms: { uScale: { value: 500 } },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: `
      uniform float uScale;
      attribute float aAlpha;
      attribute float aSize;
      attribute vec3 aColor;
      varying float vAlpha;
      varying vec3 vColor;
      void main() {
        vAlpha = aAlpha;
        vColor = aColor;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = clamp(aSize * uScale / max(1.0, -mv.z), 1.0, 22.0);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      varying float vAlpha;
      varying vec3 vColor;
      void main() {
        vec2 p = gl_PointCoord - 0.5;
        float d = length(p);
        if (d > 0.5) discard;
        float core = 1.0 - smoothstep(0.02, 0.5, d);
        float cross = pow(max(0.0, 1.0 - abs(p.x) * 12.0), 3.0) + pow(max(0.0, 1.0 - abs(p.y) * 12.0), 3.0);
        gl_FragColor = vec4(vColor * (1.0 + core * 1.8), vAlpha * (core + cross * 0.18));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  });
  const sparks = new ParticlePool(lowPower ? 320 : 620, sparkGeometry, sparkMaterial);

  const smokeGeometry = new THREE.BufferGeometry();
  const smokeMaterial = new THREE.ShaderMaterial({
    uniforms: { uScale: { value: 500 }, uTime: { value: 0 } },
    transparent: true,
    depthWrite: false,
    vertexShader: `
      uniform float uScale;
      attribute float aAlpha;
      attribute float aSize;
      attribute float aShade;
      varying float vAlpha;
      varying float vShade;
      void main() {
        vAlpha = aAlpha;
        vShade = aShade;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = clamp(aSize * uScale / max(1.0, -mv.z), 2.0, 120.0);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      varying float vAlpha;
      varying float vShade;
      void main() {
        vec2 p = gl_PointCoord - 0.5;
        float d = length(p);
        if (d > 0.5) discard;
        float grain = sin(p.x * 19.0 + uTime * 0.16) * sin(p.y * 17.0 - uTime * 0.12) * 0.5 + 0.5;
        float soft = (1.0 - smoothstep(0.08, 0.5, d)) * (0.78 + grain * 0.22);
        vec3 color = mix(vec3(0.07, 0.074, 0.078), vec3(0.29, 0.30, 0.31), vShade);
        gl_FragColor = vec4(color, soft * vAlpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  });
  const smoke = new ParticlePool(lowPower ? 130 : 210, smokeGeometry, smokeMaterial);

  const bombCount = lowPower ? 42 : 54;
  const bombs = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ color: 0xff6a12, emissive: 0xff2a00, emissiveIntensity: 2.6, roughness: 0.72, flatShading: true }), bombCount);
  bombs.name = 'lava-bomb-emitter';
  bombs.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  bombs.frustumCulled = false;
  bombs.castShadow = true;
  scene.add(bombs);
  const bombState = Array.from({ length: bombCount }, () => ({ active: false, position: new THREE.Vector3(), velocity: new THREE.Vector3(), life: 0, size: 0.05 }));
  let bombCursor = 0;
  const hiddenMatrix = new THREE.Matrix4().makeScale(0, 0, 0);
  for (let i = 0; i < bombCount; i++) bombs.setMatrixAt(i, hiddenMatrix);
  bombs.instanceMatrix.needsUpdate = true;

  const craterSocket = new THREE.Object3D();
  craterSocket.name = 'crater-socket';
  craterSocket.position.set(CRATER.x, craterLava.position.y, CRATER.y);
  exhibit.add(craterSocket);
  const lavaSocket = new THREE.Object3D();
  lavaSocket.name = 'lava-outlet-socket';
  lavaSocket.position.set(2.28, terrainHeight(2.28, 2.2), 2.2);
  exhibit.add(lavaSocket);
  exhibit.userData.sculptRuntime = {
    nodes: {
      root: exhibit,
      'island-terrain': terrain,
      seabed: bottomSlab,
      'water-volume': waterTop,
      'crater-bowl': craterLava,
      'lava-channel': lavaRibbon,
      beach,
      'underwater-reefs': reefs,
      'shore-scree': shoreRocks,
      vegetation,
      'fish-school': fishSchool,
      'smoke-emitter': smoke.points,
      'spark-emitter': sparks.points,
      'lava-bomb-emitter': bombs
    },
    meshes: {
      'island-terrain': terrain,
      seabed: bottomSlab,
      'water-volume': waterTop,
      'crater-bowl': craterLava,
      'lava-channel': lavaRibbon,
      beach,
      'underwater-reefs': reefs,
      'shore-scree': shoreRocks,
      vegetation
    },
    sockets: { 'crater-rim': craterSocket, 'lava-outlet': lavaSocket },
    colliders: {
      root: { type: 'box', center: [0, -0.1, 0], size: [10, 5.6, 10] },
      'island-terrain': { type: 'heightfield', size: [10, 10], sampler: 'terrainHeight' },
      'water-volume': { type: 'box', center: [0, -0.95, 0], size: [10, 1.9, 10] }
    },
    destructionGroups: {
      geology: [terrain, bottomSlab, beach, shelves, ridges, shoreRocks, reefs],
      water: [waterTop, waterRim],
      eruption: [craterLava, lavaRibbon, fountain, sparks.points, smoke.points, bombs]
    }
  };

  const defaults = { intensity: 0.62, ash: 0.58, windDirection: 35, windSpeed: 0.35, supply: 0.62, viscosity: 0.48, heat: 0.7, wave: 0.28, transparency: 0.62, waterHue: 0.52 };
  const params = { ...defaults };
  const presets = {
    light: { label: '轻喷', duration: 3.2, lavaTarget: 0.46, spark: 0.72, smoke: 0.58, bomb: 0.55, spread: 0.72, values: { intensity: 0.38, ash: 0.32, supply: 0.38, viscosity: 0.68, heat: 0.58 } },
    sustained: { label: '持续喷', duration: 7.0, lavaTarget: 0.74, spark: 1, smoke: 1, bomb: 0.85, spread: 1, values: { intensity: 0.62, ash: 0.58, supply: 0.62, viscosity: 0.48, heat: 0.7 } },
    strong: { label: '强喷', duration: 5.2, lavaTarget: 1.0, spark: 1.5, smoke: 1.65, bomb: 1.5, spread: 1.38, values: { intensity: 0.92, ash: 0.86, supply: 0.85, viscosity: 0.36, heat: 0.88 } }
  };

  let selectedPreset = 'sustained';
  let phase = 'dormant';
  let paused = false;
  let charging = false;
  let pressure = 0;
  let eruptionTime = 0;
  let eruptionStartPressure = 0;
  let coolingTime = 0;
  let lavaProgress = 0;
  let lavaHeat = 0;
  let lavaTarget = 0;
  let simTime = 0;
  let sparkAccumulator = 0;
  let smokeAccumulator = 0;
  let bombAccumulator = 0;
  let fxRandom = mulberry32(48017);
  let lastUiUpdate = -1;
  let toastTimer = 0;
  const lavaFront = new THREE.Vector3();
  const demo = {
    active: autoDemoEnabled,
    stage: autoDemoEnabled ? 'waiting' : 'disabled',
    timer: 0,
    savedPreset: selectedPreset,
    savedParams: { ...params }
  };

  function windVector() {
    const angle = THREE.MathUtils.degToRad(params.windDirection);
    return new THREE.Vector2(Math.sin(angle), Math.cos(angle));
  }

  function spawnSpark(position, velocity, life, size, heat = 1) {
    const index = sparks.spawn();
    if (index < 0) return;
    const i3 = index * 3;
    sparks.positions[i3] = position.x;
    sparks.positions[i3 + 1] = position.y;
    sparks.positions[i3 + 2] = position.z;
    sparks.velocity[i3] = velocity.x;
    sparks.velocity[i3 + 1] = velocity.y;
    sparks.velocity[i3 + 2] = velocity.z;
    sparks.life[index] = sparks.maxLife[index] = life;
    sparks.size[index] = size;
    sparks.alpha[index] = 1;
    sparks.shade[index] = heat;
    sparks.color[i3] = 1;
    sparks.color[i3 + 1] = 0.28 + heat * 0.5;
    sparks.color[i3 + 2] = 0.02 + heat * 0.12;
  }

  function emitSpark(origin, profile, envelope = 1) {
    const angle = fxRandom() * TAU;
    const speed = (1.0 + params.intensity * 3.6 + pressure / 100 * 1.7) * profile.spread * (0.45 + fxRandom() * 0.75);
    const position = origin.clone().add(new THREE.Vector3((fxRandom() - 0.5) * 0.24, fxRandom() * 0.12, (fxRandom() - 0.5) * 0.24));
    const velocity = new THREE.Vector3(Math.cos(angle) * speed, (2.5 + params.intensity * 4.9 + fxRandom() * 2.2) * envelope, Math.sin(angle) * speed);
    spawnSpark(position, velocity, 0.55 + fxRandom() * 1.05, 0.045 + fxRandom() * 0.085, 0.55 + params.heat * 0.45);
  }

  function emitSmoke(origin, residual = false) {
    const index = smoke.spawn();
    if (index < 0) return;
    const i3 = index * 3;
    const wind = windVector();
    smoke.positions[i3] = origin.x + (fxRandom() - 0.5) * 0.34;
    smoke.positions[i3 + 1] = origin.y + fxRandom() * 0.16;
    smoke.positions[i3 + 2] = origin.z + (fxRandom() - 0.5) * 0.34;
    smoke.velocity[i3] = wind.x * params.windSpeed * 0.2 + (fxRandom() - 0.5) * 0.12;
    smoke.velocity[i3 + 1] = residual ? 0.45 + fxRandom() * 0.3 : 0.88 + fxRandom() * 0.56 + params.intensity * 0.32;
    smoke.velocity[i3 + 2] = wind.y * params.windSpeed * 0.2 + (fxRandom() - 0.5) * 0.12;
    smoke.life[index] = smoke.maxLife[index] = residual ? 3.4 + fxRandom() * 2.2 : 5.0 + fxRandom() * 3.0;
    smoke.size[index] = 0.42 + fxRandom() * 0.38;
    smoke.alpha[index] = 0;
    smoke.shade[index] = 0.22 + fxRandom() * 0.7;
  }

  function emitBomb(origin, profile, envelope = 1) {
    const index = bombCursor;
    bombCursor = (bombCursor + 1) % bombCount;
    const bomb = bombState[index];
    const angle = fxRandom() * TAU;
    const speed = (0.7 + params.intensity * 2.1) * profile.spread * (0.55 + fxRandom() * 0.7);
    bomb.active = true;
    bomb.position.copy(origin).add(new THREE.Vector3((fxRandom() - 0.5) * 0.22, 0.08, (fxRandom() - 0.5) * 0.22));
    bomb.velocity.set(Math.cos(angle) * speed, (2.7 + params.intensity * 4.1 + fxRandom() * 1.4) * envelope, Math.sin(angle) * speed);
    bomb.life = 4;
    bomb.size = 0.035 + fxRandom() * 0.065;
  }

  function updateSparks(dt) {
    for (let i = 0; i < sparks.count; i++) {
      if (!sparks.active[i]) continue;
      const i3 = i * 3;
      sparks.life[i] -= dt;
      if (sparks.life[i] <= 0) { sparks.kill(i); continue; }
      sparks.velocity[i3 + 1] -= 5.9 * dt;
      sparks.velocity[i3] *= 1 - dt * 0.35;
      sparks.velocity[i3 + 2] *= 1 - dt * 0.35;
      sparks.positions[i3] += sparks.velocity[i3] * dt;
      sparks.positions[i3 + 1] += sparks.velocity[i3 + 1] * dt;
      sparks.positions[i3 + 2] += sparks.velocity[i3 + 2] * dt;
      const ground = terrainHeight(sparks.positions[i3], sparks.positions[i3 + 2]);
      if (sparks.positions[i3 + 1] < ground + 0.025) { sparks.kill(i); continue; }
      const lifeRatio = sparks.life[i] / sparks.maxLife[i];
      sparks.alpha[i] = Math.pow(lifeRatio, 1.35);
      sparks.size[i] = 0.04 + lifeRatio * 0.07;
      sparks.color[i3 + 1] = 0.16 + lifeRatio * 0.62;
      sparks.color[i3 + 2] = 0.01 + lifeRatio * 0.1;
    }
    sparks.upload();
  }

  function updateSmoke(dt) {
    const wind = windVector();
    const targetX = wind.x * params.windSpeed * 0.72;
    const targetZ = wind.y * params.windSpeed * 0.72;
    for (let i = 0; i < smoke.count; i++) {
      if (!smoke.active[i]) continue;
      const i3 = i * 3;
      smoke.life[i] -= dt;
      if (smoke.life[i] <= 0) { smoke.kill(i); continue; }
      const age = 1 - smoke.life[i] / smoke.maxLife[i];
      smoke.velocity[i3] += (targetX - smoke.velocity[i3]) * dt * 0.42;
      smoke.velocity[i3 + 2] += (targetZ - smoke.velocity[i3 + 2]) * dt * 0.42;
      smoke.velocity[i3 + 1] *= 1 - dt * 0.08;
      smoke.positions[i3] += smoke.velocity[i3] * dt;
      smoke.positions[i3 + 1] += smoke.velocity[i3 + 1] * dt;
      smoke.positions[i3 + 2] += smoke.velocity[i3 + 2] * dt;
      smoke.size[i] += dt * (0.22 + age * 0.17);
      smoke.alpha[i] = smoothstep(age, 0, 0.13) * (1 - smoothstep(age, 0.55, 1)) * (0.27 + params.ash * 0.22);
      smoke.shade[i] = clamp(smoke.shade[i] + dt * 0.025, 0, 1);
    }
    smoke.upload();
  }

  function updateBombs(dt) {
    for (let i = 0; i < bombCount; i++) {
      const bomb = bombState[i];
      if (!bomb.active) continue;
      bomb.life -= dt;
      bomb.velocity.y -= 5.25 * dt;
      bomb.position.addScaledVector(bomb.velocity, dt);
      const ground = terrainHeight(bomb.position.x, bomb.position.z);
      if (bomb.position.y < ground + bomb.size || bomb.life <= 0) {
        for (let s = 0; s < 3; s++) emitSpark(bomb.position, new THREE.Vector3((fxRandom() - 0.5) * 1.4, 0.5 + fxRandom(), (fxRandom() - 0.5) * 1.4), 0.25 + fxRandom() * 0.35, 0.035 + fxRandom() * 0.035, 0.5);
        bomb.active = false;
        bombs.setMatrixAt(i, hiddenMatrix);
        continue;
      }
      dummy.position.copy(bomb.position);
      dummy.rotation.set(simTime * 3 + i, simTime * 4.2, i);
      dummy.scale.setScalar(bomb.size);
      dummy.updateMatrix();
      bombs.setMatrixAt(i, dummy.matrix);
    }
    bombs.instanceMatrix.needsUpdate = true;
  }

  function computeLavaTarget(profile) {
    const pressureBoost = pressure / 100 * 0.17;
    const intensityBoost = (params.intensity - 0.5) * 0.14;
    const supplyBoost = (params.supply - 0.5) * 0.1;
    return clamp(profile.lavaTarget + pressureBoost + intensityBoost + supplyBoost, 0.18, 1);
  }

  function takeManualControl() {
    if (!demo.active) return;
    demo.active = false;
    demo.stage = 'cancelled';
    if (phase === 'erupting' || phase === 'cooling' || phase === 'charging') {
      phase = 'dormant';
      pressure = 0;
      lavaProgress = 0;
      lavaHeat = 0;
      coolingTime = 0;
      sparks.clear();
      smoke.clear();
      for (let i = 0; i < bombCount; i++) { bombState[i].active = false; bombs.setMatrixAt(i, hiddenMatrix); }
      bombs.instanceMatrix.needsUpdate = true;
    }
    updateUi(true);
  }

  function startEruption(fromDemo = false) {
    if (!fromDemo) takeManualControl();
    if (phase === 'erupting' || paused) return;
    charging = false;
    phase = 'erupting';
    eruptionTime = 0;
    eruptionStartPressure = pressure;
    lavaTarget = computeLavaTarget(presets[selectedPreset]);
    lavaProgress = 0.025;
    lavaHeat = 1;
    coolingTime = 0;
    sparkAccumulator = 0;
    smokeAccumulator = 0;
    bombAccumulator = 0;
    const origin = new THREE.Vector3(CRATER.x, craterLava.position.y + 0.12, CRATER.y);
    const profile = presets[selectedPreset];
    for (let i = 0; i < 34 * profile.spark; i++) emitSpark(origin, profile, 1);
    for (let i = 0; i < 16 * profile.smoke; i++) emitSmoke(origin);
    for (let i = 0; i < 7 * profile.bomb; i++) emitBomb(origin, profile, 1);
    showToast(fromDemo ? '轻喷演示 · 观察火口与熔岩流向' : `${profile.label}已触发 · 熔岩正在寻找出口`, fromDemo ? 1800 : 2400);
    updateUi(true);
  }

  function startCharging() {
    takeManualControl();
    if (phase === 'erupting' || paused || charging) return;
    charging = true;
    if (phase === 'dormant') phase = 'charging';
    updateUi(true);
  }

  function stopCharging() {
    if (!charging) return;
    charging = false;
    if (phase === 'charging') phase = 'dormant';
    updateUi(true);
  }

  function togglePause() {
    takeManualControl();
    paused = !paused;
    if (paused) stopCharging();
    updateUi(true);
  }

  function resetAll() {
    takeManualControl();
    phase = 'dormant';
    paused = false;
    charging = false;
    pressure = 0;
    eruptionTime = 0;
    eruptionStartPressure = 0;
    coolingTime = 0;
    lavaProgress = 0;
    lavaHeat = 0;
    simTime = 0;
    sparkAccumulator = 0;
    smokeAccumulator = 0;
    bombAccumulator = 0;
    fxRandom = mulberry32(48017);
    sparks.clear();
    smoke.clear();
    for (let i = 0; i < bombCount; i++) { bombState[i].active = false; bombs.setMatrixAt(i, hiddenMatrix); }
    bombs.instanceMatrix.needsUpdate = true;
    Object.assign(params, defaults);
    selectedPreset = 'sustained';
    syncSliders();
    setView('default');
    updateUi(true);
    showToast('展品已重置 · 地形与岩柱保持固定种子');
  }

  function updateSimulation(dt) {
    simTime += dt;
    const profile = presets[selectedPreset];
    const origin = new THREE.Vector3(CRATER.x, craterLava.position.y + 0.12, CRATER.y);

    if (demo.active) {
      demo.timer += dt;
      if (demo.stage === 'waiting' && demo.timer >= 1.1) {
        selectedPreset = 'light';
        Object.assign(params, presets.light.values);
        pressure = 28;
        phase = 'charging';
        demo.stage = 'preheat';
        demo.timer = 0;
        syncSliders();
        updateUi(true);
      } else if (demo.stage === 'preheat' && demo.timer >= 0.65) {
        startEruption(true);
        demo.stage = 'erupting';
        demo.timer = 0;
      } else if (demo.stage === 'erupting' && phase === 'cooling') {
        demo.active = false;
        demo.stage = 'done';
        selectedPreset = demo.savedPreset;
        Object.assign(params, demo.savedParams);
        syncSliders();
        showToast('按住蓄压，再点喷发', 4200);
        updateUi(true);
      }
    }

    if (charging) pressure = Math.min(100, pressure + dt * 26);

    if (phase === 'erupting') {
      eruptionTime += dt;
      const duration = profile.duration;
      const envelope = smoothstep(eruptionTime, 0, 0.32) * (1 - smoothstep(eruptionTime, duration - 0.85, duration));
      pressure = eruptionStartPressure * (1 - clamp(eruptionTime / duration, 0, 1));
      lavaHeat = 1;
      lavaProgress = Math.min(lavaTarget, lavaProgress + dt * (0.095 + (1 - params.viscosity) * 0.17) * (0.72 + params.supply * 0.62));
      sparkAccumulator += dt * (55 + params.intensity * 165 + pressure / 100 * 75) * profile.spark * envelope;
      while (sparkAccumulator >= 1) { emitSpark(origin, profile, envelope); sparkAccumulator--; }
      smokeAccumulator += dt * (10 + params.ash * 34) * profile.smoke * envelope;
      while (smokeAccumulator >= 1) { emitSmoke(origin); smokeAccumulator--; }
      bombAccumulator += dt * (2.5 + params.intensity * 6.5) * profile.bomb * envelope;
      while (bombAccumulator >= 1) { emitBomb(origin, profile, envelope); bombAccumulator--; }
      if (eruptionTime >= duration) {
        phase = 'cooling';
        coolingTime = 0;
        pressure = 0;
      }
    } else if (phase === 'cooling') {
      coolingTime += dt;
      lavaHeat = Math.max(0, 1 - coolingTime / (4.5 + params.heat * 10.5));
      if (coolingTime < 5.5) {
        smokeAccumulator += dt * (2.8 * (1 - coolingTime / 5.5));
        while (smokeAccumulator >= 1) { emitSmoke(origin, true); smokeAccumulator--; }
      }
      if (lavaHeat <= 0.005 && coolingTime > 6) {
        lavaHeat = 0;
        phase = 'dormant';
      }
    }

    updateSparks(dt);
    updateSmoke(dt);
    updateBombs(dt);
    updateFish(dt);

    const frontT = clamp(lavaProgress, 0, 1);
    lavaCurve.getPoint(frontT, lavaFront);
    lavaFront.y = terrainHeight(lavaFront.x, lavaFront.z) + 0.12;
    const craterHeat = phase === 'erupting' ? 1 : Math.max(pressure / 100 * 0.82, lavaHeat * 0.32, lavaProgress > 0 ? 0.035 : 0.06);
    craterUniforms.uHeat.value = craterHeat;
    craterUniforms.uTime.value = simTime;
    crackMaterial.opacity = clamp(pressure / 100 * 0.95 + lavaHeat * 0.42, 0, 1);
    const fountainStrength = phase === 'erupting' ? smoothstep(eruptionTime, 0, 0.12) * (1 - smoothstep(eruptionTime, 0.65, 1.25)) : 0;
    fountain.visible = fountainStrength > 0.01;
    fountainUniforms.uTime.value = simTime;
    fountainUniforms.uStrength.value = fountainStrength;
    fountain.scale.set(0.8 + params.intensity * 0.45, 0.55 + params.intensity * 0.7, 0.8 + params.intensity * 0.45);
    craterLight.intensity = craterHeat * (12 + params.heat * 26);
    lavaUniforms.uTime.value = simTime;
    lavaUniforms.uProgress.value = lavaProgress;
    lavaUniforms.uHeat.value = lavaHeat * (0.55 + params.heat * 0.65);
    lavaUniforms.uWidth.value = 0.58 + params.supply * 0.9;
    lavaUniforms.uViscosity.value = params.viscosity;
    lavaLight.position.copy(lavaFront);
    lavaLight.intensity = lavaProgress > 0.02 ? lavaHeat * (7 + params.heat * 15) : 0;

    waterUniforms.uTime.value = simTime;
    waterUniforms.uWave.value = params.wave;
    waterUniforms.uTransparency.value = params.transparency;
    waterUniforms.uHeat.value = lavaHeat * smoothstep(lavaProgress, 0.58, 0.94);
    waterUniforms.uLavaPoint.value.set(lavaFront.x, lavaFront.z);
    const shallow = new THREE.Color('#a9e5d1').lerp(new THREE.Color('#73cfd0'), params.waterHue);
    const mid = new THREE.Color('#48b8af').lerp(new THREE.Color('#279aa5'), params.waterHue);
    const deep = new THREE.Color('#2b9b9f').lerp(new THREE.Color('#19758d'), params.waterHue);
    waterUniforms.uShallow.value.copy(shallow);
    waterUniforms.uMid.value.copy(mid);
    waterUniforms.uDeep.value.copy(deep);
    causticMaterial.uniforms.uTime.value = simTime;
    smokeMaterial.uniforms.uTime.value = simTime;
    bombs.material.emissiveIntensity = 1.5 + params.heat * 2.2;
  }

  function updateUi(force = false) {
    if (!force && simTime - lastUiUpdate < 0.08) return;
    lastUiUpdate = simTime;
    const roundedPressure = Math.round(pressure);
    $('#pressureValue').textContent = String(roundedPressure).padStart(2, '0');
    $('#pressureFill').style.width = `${pressure}%`;
    $('.pressure-track').setAttribute('aria-valuenow', roundedPressure);
    const status = paused ? '已暂停' : phase === 'charging' ? '蓄压' : phase === 'erupting' ? '喷发' : phase === 'cooling' ? '冷却' : '休眠';
    $('#statusPill').textContent = status;
    $('#statusPill').className = `status-pill ${paused ? 'paused' : phase}`;
    $$('.phase-step').forEach((step) => step.classList.toggle('active', step.dataset.phase === phase));
    $('#eruptButton').disabled = phase === 'erupting' || paused;
    $('#eruptButton .action-label').textContent = paused ? '已暂停' : phase === 'erupting' ? `喷发中 · ${Math.round(pressure)}` : '触发喷发';
    $('#chargeButton').disabled = phase === 'erupting' || paused;
    $('#chargeButton').classList.toggle('charging', charging);
    $('#chargeButton').setAttribute('aria-pressed', String(charging));
    $('#chargeLabel').textContent = charging ? `蓄压中 · ${roundedPressure}` : '按住蓄压';
    $('#pauseButton').setAttribute('aria-pressed', String(paused));
    $('#pauseLabel').textContent = paused ? '继续' : '暂停';
    $('#pauseIcon').setAttribute('href', paused ? '#i-play' : '#i-pause');
  }

  function showToast(message, duration = 2400) {
    clearTimeout(toastTimer);
    $('#toast').textContent = message;
    $('#toast').classList.add('show');
    toastTimer = setTimeout(() => $('#toast').classList.remove('show'), duration);
  }

  const sliderFormatters = {
    intensity: (v) => `${Math.round(v * 100)}%`,
    ash: (v) => `${Math.round(v * 100)}%`,
    windDirection: (v) => `${Math.round(v)}°`,
    windSpeed: (v) => v.toFixed(2),
    supply: (v) => `${Math.round(v * 100)}%`,
    viscosity: (v) => `${Math.round(v * 100)}%`,
    heat: (v) => `${Math.round(v * 100)}%`,
    wave: (v) => `${Math.round(v * 100)}%`,
    transparency: (v) => `${Math.round(v * 100)}%`,
    waterHue: (v) => v < 0.34 ? '浅青' : v < 0.7 ? '青绿' : '深碧'
  };

  function syncSliders() {
    $$('input[data-param]').forEach((input) => {
      const name = input.dataset.param;
      const value = params[name];
      input.value = name === 'windDirection' ? value : Math.round(value * 100);
      const fill = name === 'windDirection' ? value / 360 * 100 : value * 100;
      input.style.setProperty('--fill', `${fill}%`);
      $(`#${name}Out`).textContent = sliderFormatters[name](value);
    });
    $$('.preset').forEach((button) => button.setAttribute('aria-pressed', String(button.dataset.preset === selectedPreset)));
  }

  function selectPreset(name) {
    if (!presets[name]) return;
    takeManualControl();
    selectedPreset = name;
    Object.assign(params, presets[name].values);
    syncSliders();
    showToast(`${presets[name].label}参数已载入 · 等待你确认喷发`);
    updateUi(true);
  }

  $$('input[data-param]').forEach((input) => {
    input.addEventListener('input', () => {
      takeManualControl();
      const name = input.dataset.param;
      params[name] = name === 'windDirection' ? Number(input.value) : Number(input.value) / 100;
      syncSliders();
    });
  });
  $$('.preset').forEach((button) => button.addEventListener('click', () => selectPreset(button.dataset.preset)));
  $('#eruptButton').addEventListener('click', () => startEruption());
  $('#pauseButton').addEventListener('click', togglePause);
  $('#resetButton').addEventListener('click', resetAll);

  const chargeButton = $('#chargeButton');
  chargeButton.addEventListener('pointerdown', (event) => {
    if (chargeButton.disabled) return;
    event.preventDefault();
    chargeButton.setPointerCapture?.(event.pointerId);
    startCharging();
  });
  chargeButton.addEventListener('pointerup', stopCharging);
  chargeButton.addEventListener('pointercancel', stopCharging);
  chargeButton.addEventListener('lostpointercapture', stopCharging);
  chargeButton.addEventListener('contextmenu', (event) => event.preventDefault());
  window.addEventListener('pointerup', stopCharging);
  window.addEventListener('blur', stopCharging);
  document.addEventListener('visibilitychange', () => { if (document.hidden) stopCharging(); });

  const perspectiveControls = new OrbitControls(perspectiveCamera, renderer.domElement);
  perspectiveControls.enableDamping = true;
  perspectiveControls.dampingFactor = 0.065;
  perspectiveControls.enablePan = false;
  perspectiveControls.minDistance = 12;
  perspectiveControls.maxDistance = 38;
  perspectiveControls.minPolarAngle = 0.12;
  perspectiveControls.maxPolarAngle = Math.PI / 2 - 0.035;
  perspectiveControls.rotateSpeed = 0.65;
  perspectiveControls.zoomSpeed = 0.75;
  perspectiveControls.target.set(0, 0.85, 0);

  const orthoControls = new OrbitControls(orthographicCamera, renderer.domElement);
  orthoControls.enableDamping = true;
  orthoControls.dampingFactor = 0.065;
  orthoControls.enablePan = false;
  orthoControls.minZoom = 0.7;
  orthoControls.maxZoom = 2.2;
  orthoControls.minPolarAngle = 0.015;
  orthoControls.maxPolarAngle = Math.PI / 2 - 0.025;
  orthoControls.rotateSpeed = 0.6;
  orthoControls.zoomSpeed = 0.75;
  orthoControls.enabled = false;
  let activeControls = perspectiveControls;

  function markFreeView() {
    currentView = 'free';
    $$('.view-button').forEach((button) => button.setAttribute('aria-pressed', 'false'));
  }
  perspectiveControls.addEventListener('start', markFreeView);
  orthoControls.addEventListener('start', markFreeView);

  function fitDefaultCamera() {
    const aspect = viewport.clientWidth / Math.max(1, viewport.clientHeight);
    perspectiveCamera.aspect = aspect;
    perspectiveCamera.fov = aspect < 0.82 ? 41 : 36;
    perspectiveCamera.updateProjectionMatrix();
    const distance = Math.max(20.5, 15.7 / (2 * Math.tan(THREE.MathUtils.degToRad(perspectiveCamera.fov / 2)) * aspect));
    const direction = new THREE.Vector3(0.55, 0.44, 0.71).normalize();
    perspectiveControls.target.set(0, 0.85, 0);
    perspectiveCamera.position.copy(perspectiveControls.target).addScaledVector(direction, distance);
    perspectiveCamera.lookAt(perspectiveControls.target);
    perspectiveControls.update();
  }

  function resize() {
    const width = viewport.clientWidth;
    const height = viewport.clientHeight;
    const nextPixelRatio = Math.min(devicePixelRatio, pixelRatioLimit());
    if (renderer.getPixelRatio() !== nextPixelRatio) renderer.setPixelRatio(nextPixelRatio);
    renderer.setSize(width, height, false);
    const aspect = width / Math.max(1, height);
    perspectiveCamera.aspect = aspect;
    perspectiveCamera.updateProjectionMatrix();
    const frustum = Math.max(11.7, 11.5 / aspect);
    orthographicCamera.left = -frustum * aspect / 2;
    orthographicCamera.right = frustum * aspect / 2;
    orthographicCamera.top = frustum / 2;
    orthographicCamera.bottom = -frustum / 2;
    orthographicCamera.updateProjectionMatrix();
    const scale = height * renderer.getPixelRatio() * 0.5;
    sparkMaterial.uniforms.uScale.value = scale;
    smokeMaterial.uniforms.uScale.value = scale;
    const compactLayout = innerWidth <= 960;
    if (compactLayout !== lastCompactLayout) {
      lastCompactLayout = compactLayout;
      setParamsOpen(!compactLayout && innerWidth > 1100);
    }
    if (currentView === 'default') fitDefaultCamera();
  }

  function setView(name) {
    clearTimeout(viewTimer);
    viewport.classList.add('switching');
    viewTimer = setTimeout(() => viewport.classList.remove('switching'), 180);
    currentView = name;
    perspectiveControls.enabled = name === 'default';
    orthoControls.enabled = name !== 'default';
    activeControls = name === 'default' ? perspectiveControls : orthoControls;
    activeCamera = name === 'default' ? perspectiveCamera : orthographicCamera;
    if (name === 'default') {
      fitDefaultCamera();
    } else {
      orthographicCamera.zoom = 1;
      orthographicCamera.updateProjectionMatrix();
      if (name === 'front') {
        orthographicCamera.position.set(0, 5.8, 17);
        orthoControls.target.set(0, 0.65, 0);
      } else if (name === 'right') {
        orthographicCamera.position.set(17, 5.8, 0);
        orthoControls.target.set(0, 0.65, 0);
      } else if (name === 'top') {
        orthographicCamera.position.set(0, 18, 0.001);
        orthoControls.target.set(0, 0, 0);
      }
      orthographicCamera.lookAt(orthoControls.target);
      orthoControls.update();
    }
    $$('.view-button').forEach((button) => button.setAttribute('aria-pressed', String(button.dataset.view === name)));
  }
  $$('.view-button').forEach((button) => button.addEventListener('click', () => setView(button.dataset.view)));

  const paramsPanel = $('#paramsPanel');
  const paramsReopen = $('#paramsReopen');
  const mobileParamsToggle = $('#mobileParamsToggle');
  let lastCompactLayout = innerWidth <= 960;

  function setParamsOpen(open) {
    const compact = innerWidth <= 960;
    paramsPanel.classList.toggle('collapsed', !open);
    paramsPanel.classList.toggle('open', compact && open);
    paramsReopen.classList.toggle('visible', !open && !compact);
    paramsReopen.setAttribute('aria-expanded', String(open));
    paramsPanel.setAttribute('aria-hidden', String(!open));
    mobileParamsToggle.setAttribute('aria-expanded', String(compact && open));
    mobileParamsToggle.querySelector('span').textContent = open ? '收起' : '参数';
    if (!open && paramsPanel.contains(document.activeElement)) (compact ? mobileParamsToggle : paramsReopen).focus();
  }

  $('#paramsClose').addEventListener('click', () => setParamsOpen(false));
  paramsReopen.addEventListener('click', () => setParamsOpen(true));
  mobileParamsToggle.addEventListener('click', () => setParamsOpen(!paramsPanel.classList.contains('open')));
  paramsPanel.addEventListener('pointerdown', (event) => event.stopPropagation());
  paramsPanel.addEventListener('wheel', (event) => event.stopPropagation(), { passive: true });
  setParamsOpen(!lastCompactLayout && innerWidth > 1100);

  window.addEventListener('keydown', (event) => {
    if (event.target.closest('input, textarea, select, [contenteditable="true"]') || event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.target.closest('button') && (event.code === 'Space' || event.code === 'Enter')) return;
    if (event.code === 'Space') { event.preventDefault(); if (!event.repeat) startEruption(); }
    else if (event.code === 'KeyE') { event.preventDefault(); startCharging(); }
    else if (event.code === 'KeyP' && !event.repeat) togglePause();
    else if (event.code === 'KeyR' && !event.repeat) resetAll();
    else if (event.code === 'Digit1') selectPreset('light');
    else if (event.code === 'Digit2') selectPreset('sustained');
    else if (event.code === 'Digit3') selectPreset('strong');
  });
  window.addEventListener('keyup', (event) => { if (event.code === 'KeyE') stopCharging(); });

  const timer = new THREE.Timer();
  timer.connect(document);
  let firstFrame = true;
  function animate() {
    timer.update();
    const realDt = Math.min(timer.getDelta(), 1 / 30);
    if (!paused) updateSimulation(realDt);
    activeControls.update(realDt);
    updateUi();
    renderer.render(scene, activeCamera);
    if (firstFrame) {
      firstFrame = false;
      requestAnimationFrame(() => $('#loading').classList.add('done'));
      window.__volcanoReady = true;
    }
  }

  syncSliders();
  resize();
  fitDefaultCamera();
  updateUi(true);
  renderer.setAnimationLoop(animate);
  window.addEventListener('resize', resize);

  window.__volcano = {
    trigger: startEruption,
    reset: resetAll,
    setPressure(value) { pressure = clamp(Number(value), 0, 100); updateUi(true); },
    charge: startCharging,
    release: stopCharging,
    pause: togglePause,
    setView,
    orbitTo(azimuthDegrees, polarDegrees = 64) {
      if (currentView !== 'default') setView('default');
      const spherical = new THREE.Spherical().setFromVector3(perspectiveCamera.position.clone().sub(perspectiveControls.target));
      spherical.theta = THREE.MathUtils.degToRad(azimuthDegrees);
      spherical.phi = THREE.MathUtils.degToRad(clamp(polarDegrees, 12, 82));
      perspectiveCamera.position.copy(perspectiveControls.target).add(new THREE.Vector3().setFromSpherical(spherical));
      perspectiveCamera.lookAt(perspectiveControls.target);
      perspectiveControls.update();
      markFreeView();
    },
    setParam(name, value) { if (name in params) { params[name] = Number(value); syncSliders(); } },
    getState() {
      let smokeX = 0, smokeZ = 0, smokeY = -100, smokeCount = 0, sparkY = -100;
      for (let i = 0; i < smoke.count; i++) {
        if (!smoke.active[i]) continue;
        smokeX += smoke.positions[i * 3];
        smokeY = Math.max(smokeY, smoke.positions[i * 3 + 1]);
        smokeZ += smoke.positions[i * 3 + 2];
        smokeCount++;
      }
      for (let i = 0; i < sparks.count; i++) if (sparks.active[i]) sparkY = Math.max(sparkY, sparks.positions[i * 3 + 1]);
      const craterNdc = craterLava.getWorldPosition(new THREE.Vector3()).project(activeCamera);
      const canvasRect = renderer.domElement.getBoundingClientRect();
      return {
        phase, paused, charging, pressure, preset: selectedPreset, view: currentView, cameraType: activeCamera.type,
        lavaProgress, lavaHeat, simTime, params: { ...params }, demo: { active: demo.active, stage: demo.stage },
        particles: {
          sparks: sparks.active.reduce((a, b) => a + b, 0),
          smoke: smokeCount,
          bombs: bombState.filter((b) => b.active).length,
          smokeCentroid: smokeCount ? { x: smokeX / smokeCount, z: smokeZ / smokeCount } : { x: 0, z: 0 },
          smokeTop: smokeY,
          sparkTop: sparkY
        },
        craterScreen: { x: canvasRect.left + (craterNdc.x + 1) * 0.5 * canvasRect.width, y: canvasRect.top + (1 - craterNdc.y) * 0.5 * canvasRect.height },
        fish: fishStates.map((fish) => ({ x: fish.position.x, y: fish.position.y, z: fish.position.z, tail: fish.tailAngle })),
        renderer: { calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, pixelRatio: renderer.getPixelRatio() }
      };
    },
    setParamsOpen,
    getParts() {
      const parts = [{ name: 'root', kind: 'container', module: 'root', triangles: 0 }];
      let unnamedMeshes = 0;
      const addPart = (object) => {
        if (!object.name) { unnamedMeshes++; return; }
        const baseTriangles = object.geometry?.index ? object.geometry.index.count / 3 : (object.geometry?.attributes.position?.count || 0) / 3;
        const triangles = Math.round(baseTriangles * (object.isInstancedMesh ? object.count : 1));
        parts.push({ name: object.name, kind: object.isPoints ? 'emitter' : 'part', module: object.parent?.name || 'root', triangles });
      };
      exhibit.traverse((object) => {
        if (!object.isMesh && !object.isPoints) return;
        addPart(object);
      });
      addPart(sparks.points);
      addPart(smoke.points);
      addPart(bombs);
      return { model: 'volcanic-island-diorama', parts, unnamedMeshes, integralMeshes: parts.filter((part) => part.name.includes('cap') || part.name.includes('pebble') || part.name.includes('scree') || part.name.includes('caustic')).length };
    },
    setMapStripped(enabled) {
      scene.traverse((object) => {
        if (!object.isMesh) return;
        const materials = Array.isArray(object.material) ? object.material : [object.material];
        for (const material of materials) {
          if (!material?.isMeshStandardMaterial && !material?.isMeshPhysicalMaterial) continue;
          if (!material.userData.__originalMaps) material.userData.__originalMaps = { map: material.map, bumpMap: material.bumpMap, roughnessMap: material.roughnessMap };
          const original = material.userData.__originalMaps;
          material.map = enabled ? null : original.map;
          material.bumpMap = enabled ? null : original.bumpMap;
          material.roughnessMap = enabled ? null : original.roughnessMap;
          material.needsUpdate = true;
        }
      });
    },
    step(seconds) { const steps = Math.ceil(seconds * 60); for (let i = 0; i < steps; i++) updateSimulation(1 / 60); updateUi(true); renderer.render(scene, activeCamera); },
    terrainHeight
  };
}

init().catch(showError);
