import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { BokehPass } from 'three/addons/postprocessing/BokehPass.js';
import { createCity } from './city.js';
import { createWeather } from './weather.js';

const DAY = {
  skyTop: new THREE.Color(0xa9d8dc),
  skyBottom: new THREE.Color(0xdff0ea),
  fog: new THREE.Color(0xcfe3df),
  table: new THREE.Color(0xdad6ca),
  sun: new THREE.Color(0xffefd0),
  hemiSky: new THREE.Color(0xcceeff),
  hemiGround: new THREE.Color(0x8fa58f),
  fill: new THREE.Color(0xa8d8e8),
  rim: new THREE.Color(0x86cfc4)
};

const DUSK = {
  skyTop: new THREE.Color(0x4f628f),
  skyBottom: new THREE.Color(0xc47b62),
  fog: new THREE.Color(0x8f6874),
  table: new THREE.Color(0xb59a91),
  sun: new THREE.Color(0xff9558),
  hemiSky: new THREE.Color(0xe3aa8c),
  hemiGround: new THREE.Color(0x55445c),
  fill: new THREE.Color(0x7d8ed6),
  rim: new THREE.Color(0xb47ad6)
};

const NIGHT = {
  skyTop: new THREE.Color(0x050b1d),
  skyBottom: new THREE.Color(0x15294b),
  fog: new THREE.Color(0x0c1931),
  table: new THREE.Color(0x17233a),
  sun: new THREE.Color(0x8ea8ff),
  hemiSky: new THREE.Color(0x5977b8),
  hemiGround: new THREE.Color(0x11182d),
  fill: new THREE.Color(0x688dff),
  rim: new THREE.Color(0x8b7dff)
};

const tintColors = {
  mint: new THREE.Color(0x9fe3c8),
  lilac: new THREE.Color(0xc5afe9),
  honey: new THREE.Color(0xf1cc7d)
};

function blendColor(target, a, b, c, time) {
  const t = time <= 0.5 ? time * 2 : (time - 0.5) * 2;
  const eased = t * t * (3 - 2 * t);
  if (time <= 0.5) target.copy(a).lerp(b, eased);
  else target.copy(b).lerp(c, eased);
  return target;
}

function createJellyGeometry(radius, widthSegments, heightSegments) {
  return new THREE.SphereGeometry(radius, widthSegments, heightSegments);
}

function jellySurfacePoint(direction, radius) {
  return direction.clone().multiplyScalar(radius);
}

function createSoftEnvironment(renderer) {
  const environmentScene = new THREE.Scene();
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(30, 32, 18),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      uniforms: {
        top: { value: new THREE.Color(0x6f8fbd) },
        horizon: { value: new THREE.Color(0xffd2ae) },
        bottom: { value: new THREE.Color(0xb9a8a5) }
      },
      vertexShader: `
        varying vec3 vPosition;
        void main() {
          vPosition = position;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 top;
        uniform vec3 horizon;
        uniform vec3 bottom;
        varying vec3 vPosition;
        void main() {
          float h = normalize(vPosition).y;
          vec3 color = h > 0.0 ? mix(horizon, top, smoothstep(0.0, 0.8, h)) : mix(horizon, bottom, smoothstep(0.0, 0.7, -h));
          gl_FragColor = vec4(color, 1.0);
        }
      `
    })
  );
  environmentScene.add(sky);

  const panel = (width, height, color, position) => {
    const material = new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height), material);
    mesh.position.set(...position);
    mesh.lookAt(0, 1, 0);
    environmentScene.add(mesh);
  };
  panel(7, 5, new THREE.Color().setRGB(4.2, 3.3, 2.5), [-7, 9, 7]);
  panel(5, 7, new THREE.Color().setRGB(1.4, 2.1, 3.2), [8, 4, -5]);
  panel(3, 6, new THREE.Color().setRGB(2.4, 1.5, 2.8), [-8, 3, -7]);
  panel(5, 2, new THREE.Color().setRGB(2.8, 2.4, 1.9), [1, 11, -2]);

  const pmrem = new THREE.PMREMGenerator(renderer);
  const target = pmrem.fromScene(environmentScene, 0.08);
  environmentScene.traverse((object) => {
    object.geometry?.dispose();
    object.material?.dispose();
  });
  pmrem.dispose();
  return target.texture;
}

function createContactShadow() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const context = canvas.getContext('2d');
  const gradient = context.createRadialGradient(128, 128, 8, 128, 128, 124);
  gradient.addColorStop(0, 'rgba(12,20,28,0.34)');
  gradient.addColorStop(0.42, 'rgba(12,20,28,0.18)');
  gradient.addColorStop(0.75, 'rgba(12,20,28,0.05)');
  gradient.addColorStop(1, 'rgba(12,20,28,0)');
  context.fillStyle = gradient;
  context.fillRect(0, 0, 256, 256);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export function createWorld(host, quality = {}) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x102039);
  scene.fog = new THREE.Fog(0x102039, 15, 34);

  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 80);
  camera.position.set(7.1, 6.7, 8.5);

  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance'
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, quality.mobile ? 1.35 : 1.8));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.9;
  renderer.shadowMap.enabled = !quality.mobile;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.domElement.setAttribute('aria-label', '可拖拽的糖晶都市 3D 果冻球');
  renderer.domElement.setAttribute('tabindex', '0');
  host.appendChild(renderer.domElement);

  scene.environment = createSoftEnvironment(renderer);

  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.12, 0.5, 0.95);
  composer.addPass(bloom);
  const bokeh = new BokehPass(scene, camera, {
    focus: 12.8,
    aperture: 0.00011,
    maxblur: quality.mobile ? 0 : 0.0055
  });
  bokeh.enabled = !quality.mobile;
  composer.addPass(bokeh);
  composer.addPass(new OutputPass());

  const hemi = new THREE.HemisphereLight(0xcceeff, 0x8fa58f, 1.15);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffefd0, 2.2);
  sun.position.set(-4.5, 9, 6.5);
  sun.castShadow = !quality.mobile;
  sun.shadow.mapSize.set(quality.mobile ? 512 : 1024, quality.mobile ? 512 : 1024);
  sun.shadow.camera.left = -6;
  sun.shadow.camera.right = 6;
  sun.shadow.camera.top = 7;
  sun.shadow.camera.bottom = -5;
  sun.shadow.camera.near = 0.5;
  sun.shadow.camera.far = 24;
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.025;
  scene.add(sun);
  const fill = new THREE.DirectionalLight(0xa8d8e8, 0.45);
  fill.position.set(5, 4, -5);
  scene.add(fill);
  const rimLight = new THREE.PointLight(0x9ed8cf, 1.2, 12, 2);
  rimLight.position.set(-3.8, 3.6, -2.8);
  scene.add(rimLight);

  const skyUniforms = {
    topColor: { value: DAY.skyTop.clone() },
    bottomColor: { value: DAY.skyBottom.clone() },
    glowColor: { value: new THREE.Color(0xffffff) },
    night: { value: 0 }
  };
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(46, 32, 18),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: skyUniforms,
      vertexShader: `
        varying vec3 vWorldPosition;
        void main() {
          vec4 worldPosition = modelMatrix * vec4(position, 1.0);
          vWorldPosition = worldPosition.xyz;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 topColor;
        uniform vec3 bottomColor;
        uniform vec3 glowColor;
        uniform float night;
        varying vec3 vWorldPosition;
        void main() {
          float h = normalize(vWorldPosition + vec3(0.0, 8.0, 0.0)).y;
          float gradient = smoothstep(-0.32, 0.22, h);
          vec3 color = mix(bottomColor, topColor, gradient);
          float halo = pow(max(0.0, 1.0 - abs(h - 0.02) * 2.2), 5.0);
          color += glowColor * halo * (0.035 + night * 0.025);
          gl_FragColor = vec4(color, 1.0);
        }
      `
    })
  );
  scene.add(sky);

  const tableMaterial = new THREE.MeshStandardMaterial({ color: 0xe9e7dc, roughness: 0.86, metalness: 0.02 });
  const table = new THREE.Mesh(new THREE.CircleGeometry(5.2, 96), tableMaterial);
  table.rotation.x = -Math.PI / 2;
  table.position.y = -0.025;
  table.receiveShadow = true;
  scene.add(table);

  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(7.6, 7.6),
    new THREE.MeshBasicMaterial({ map: createContactShadow(), transparent: true, depthWrite: false, opacity: 0.82 })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = -0.012;
  scene.add(shadow);

  const causticUniforms = {
    time: { value: 0 },
    tint: { value: tintColors.mint.clone() },
    night: { value: 0 }
  };
  const caustic = new THREE.Mesh(
    new THREE.PlaneGeometry(9.2, 9.2),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: causticUniforms,
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float time;
        uniform vec3 tint;
        uniform float night;
        varying vec2 vUv;
        void main() {
          vec2 p = (vUv - 0.5) * 2.0;
          float r = length(p);
          float angle = atan(p.y, p.x);
          float radialWave = sin(r * 46.0 - time * 0.72 + sin(angle * 6.0) * 1.25);
          float crossWave = sin(p.x * 25.0 + sin(p.y * 19.0 + time * 0.38)) * sin(p.y * 23.0 - time * 0.31);
          float fineA = pow(1.0 - abs(radialWave), 9.0);
          float fineB = pow(1.0 - abs(crossWave), 12.0);
          float innerPool = exp(-r * r * 5.5) * 0.32;
          float band = smoothstep(0.12, 0.34, r) * (1.0 - smoothstep(0.78, 0.98, r));
          float pattern = (fineA * 0.72 + fineB * 0.38 + innerPool) * band;
          vec3 warm = mix(tint, vec3(1.0, 0.78, 0.46), 0.38 + (1.0 - night) * 0.18);
          float alpha = pattern * (0.12 + night * 0.16);
          gl_FragColor = vec4(warm, alpha);
        }
      `
    })
  );
  caustic.rotation.x = -Math.PI / 2;
  caustic.position.y = -0.006;
  scene.add(caustic);

  const weather = createWeather(scene, quality);

  const jellyRoot = new THREE.Group();
  jellyRoot.name = '果冻球根节点';
  scene.add(jellyRoot);
  const innerKey = new THREE.PointLight(0xffe0b8, 18, 8, 2);
  innerKey.position.set(-0.8, 4.7, 1.4);
  jellyRoot.add(innerKey);
  const city = createCity(jellyRoot, quality);

  const shellGroup = new THREE.Group();
  shellGroup.position.y = 3.45;
  jellyRoot.add(shellGroup);

  const shellMaterial = new THREE.MeshPhysicalMaterial({
    color: 0xeafff8,
    roughness: 0.055,
    metalness: 0,
    transmission: 0.98,
    thickness: 0.34,
    ior: 1.33,
    clearcoat: 1,
    clearcoatRoughness: 0.028,
    iridescence: 0.12,
    iridescenceIOR: 1.3,
    iridescenceThicknessRange: [120, 320],
    dispersion: 0.08,
    transparent: true,
    opacity: 0.78,
    depthWrite: false,
    attenuationColor: tintColors.mint.clone(),
    attenuationDistance: 3.2,
    envMapIntensity: 1.1,
    emissive: 0x163c32,
    emissiveIntensity: 0.08
  });
  shellMaterial.onBeforeCompile = (shader) => {
    shader.uniforms.uJellyTint = { value: tintColors.mint.clone() };
    shader.uniforms.uJellyScatter = { value: 0.24 };
    shader.uniforms.uJellyLightDir = { value: new THREE.Vector3(-0.45, 0.82, 0.36).normalize() };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
        varying vec3 vJellyWorldNormal;
        varying vec3 vJellyWorldPosition;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vJellyWorldNormal = normalize(mat3(modelMatrix) * normal);
        vJellyWorldPosition = (modelMatrix * vec4(position, 1.0)).xyz;`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform vec3 uJellyTint;
        uniform float uJellyScatter;
        uniform vec3 uJellyLightDir;
        varying vec3 vJellyWorldNormal;
        varying vec3 vJellyWorldPosition;`)
      .replace('#include <opaque_fragment>', `
        vec3 jellyNormal = normalize(vJellyWorldNormal);
        float jellyBack = pow(max(dot(-jellyNormal, normalize(uJellyLightDir)), 0.0), 2.2);
        float jellyWrap = pow(max(dot(jellyNormal, normalize(uJellyLightDir)) * 0.5 + 0.5, 0.0), 3.0);
        float jellyDepth = clamp(1.0 - length(vJellyWorldPosition - cameraPosition) / 16.0, 0.35, 1.0);
        outgoingLight += uJellyTint * (jellyBack * 0.72 + jellyWrap * 0.22) * uJellyScatter * jellyDepth;
        #include <opaque_fragment>`);
    shellMaterial.userData.shader = shader;
  };
  shellMaterial.customProgramCacheKey = () => 'sugar-crystal-jelly-sss-v1';
  const shell = new THREE.Mesh(createJellyGeometry(3.45, quality.mobile ? 64 : 96, quality.mobile ? 40 : 64), shellMaterial);
  shell.renderOrder = 4;
  shellGroup.add(shell);

  const rimUniforms = {
    tint: { value: tintColors.mint.clone() },
    night: { value: 0 },
    time: { value: 0 }
  };
  const rimMaterial = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: rimUniforms,
      vertexShader: `
        varying vec3 vViewNormal;
        varying vec3 vViewPosition;
        void main() {
          vViewNormal = normalize(normalMatrix * normal);
          vec4 viewPosition = modelViewMatrix * vec4(position, 1.0);
          vViewPosition = viewPosition.xyz;
          gl_Position = projectionMatrix * viewPosition;
        }
      `,
      fragmentShader: `
        uniform vec3 tint;
        uniform float night;
        uniform float time;
        varying vec3 vViewNormal;
        varying vec3 vViewPosition;
        void main() {
          vec3 normalDirection = normalize(vViewNormal);
          vec3 viewDirection = normalize(-vViewPosition);
          float facing = max(dot(normalDirection, viewDirection), 0.0);
          float fresnel = pow(1.0 - facing, 2.35);
          float rimBand = smoothstep(0.0, 0.16, fresnel) * (1.0 - smoothstep(0.16, 0.62, fresnel));
          vec3 keyDirection = normalize(vec3(-0.46, 0.78, 0.52));
          vec3 glintDirection = normalize(vec3(-0.28, 0.88, 0.38));
          float broadHighlight = pow(max(dot(normalDirection, keyDirection), 0.0), 18.0);
          float sharpGlint = pow(max(dot(normalDirection, glintDirection), 0.0), 90.0);
          float lowerBounce = pow(max(dot(normalDirection, normalize(vec3(0.62, -0.18, 0.58))), 0.0), 22.0);
          float shimmer = 0.96 + 0.04 * sin(vViewPosition.y * 5.0 + time * 0.7);
          vec3 dayColor = mix(tint, vec3(0.68, 0.93, 1.0), 0.16);
          vec3 nightColor = mix(tint, vec3(0.42, 0.38, 1.0), 0.52);
          vec3 color = mix(dayColor, nightColor, night);
          color = mix(color, vec3(1.0), broadHighlight * 0.5 + sharpGlint * 0.82);
          float alpha = fresnel * mix(0.24, 0.62, night) * shimmer;
          alpha += rimBand * 0.045 + broadHighlight * 0.1 + sharpGlint * 0.24 + lowerBounce * 0.035;
          gl_FragColor = vec4(color, alpha);
        }
      `
  });
  const rim = new THREE.Mesh(createJellyGeometry(3.47, quality.mobile ? 56 : 80, quality.mobile ? 36 : 52), rimMaterial);
  rim.renderOrder = 5;
  shellGroup.add(rim);

  const bubbleMaterial = new THREE.MeshPhysicalMaterial({
    color: 0xe9fbff,
    roughness: 0.02,
    transmission: 0.82,
    thickness: 0.08,
    ior: 1.18,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
    clearcoat: 1
  });
  const bubbleCount = quality.mobile ? 7 : 11;
  for (let i = 0; i < bubbleCount; i++) {
    const angle = (i / bubbleCount) * Math.PI * 2 + 0.35;
    const elevation = -0.18 + ((i * 37) % 10) * 0.052;
    const radius = 2.94 + (i % 3) * 0.06;
    const bubble = new THREE.Mesh(new THREE.SphereGeometry(0.038 + (i % 4) * 0.013, 12, 8), bubbleMaterial);
    const direction = new THREE.Vector3(
      Math.cos(angle) * Math.cos(elevation),
      Math.sin(elevation),
      Math.sin(angle) * Math.cos(elevation)
    ).normalize();
    bubble.position.copy(jellySurfacePoint(direction, radius));
    bubble.renderOrder = 6;
    shellGroup.add(bubble);
  }

  const scratchColor = new THREE.Color();
  const focusPoint = new THREE.Vector3(0, 2.85, 0);
  let currentTint = tintColors.mint.clone();

  function applyTime(time, cloudiness = 0) {
    const night = time;
    blendColor(skyUniforms.topColor.value, DAY.skyTop, DUSK.skyTop, NIGHT.skyTop, time);
    blendColor(skyUniforms.bottomColor.value, DAY.skyBottom, DUSK.skyBottom, NIGHT.skyBottom, time);
    blendColor(scene.fog.color, DAY.fog, DUSK.fog, NIGHT.fog, time);
    blendColor(tableMaterial.color, DAY.table, DUSK.table, NIGHT.table, time);
    blendColor(sun.color, DAY.sun, DUSK.sun, NIGHT.sun, time);
    blendColor(hemi.color, DAY.hemiSky, DUSK.hemiSky, NIGHT.hemiSky, time);
    blendColor(hemi.groundColor, DAY.hemiGround, DUSK.hemiGround, NIGHT.hemiGround, time);
    blendColor(fill.color, DAY.fill, DUSK.fill, NIGHT.fill, time);
    blendColor(rimLight.color, DAY.rim, DUSK.rim, NIGHT.rim, time);

    scene.background.copy(scene.fog.color);
    const phase = time <= 0.5 ? time * 2 : (time - 0.5) * 2;
    const lightMix = phase * phase * (3 - 2 * phase);
    const pair = (dayValue, duskValue, nightValue) => time <= 0.5
      ? THREE.MathUtils.lerp(dayValue, duskValue, lightMix)
      : THREE.MathUtils.lerp(duskValue, nightValue, lightMix);

    hemi.intensity = pair(1.2, 0.58, 0.38);
    sun.intensity = pair(2.25, 1.9, 0.32);
    fill.intensity = pair(0.5, 0.38, 0.46);
    rimLight.intensity = pair(0.8, 1.6, 3.4);
    innerKey.intensity = pair(10, 18, 12);
    renderer.toneMappingExposure = pair(0.92, 0.9, 0.9);
    scene.environmentIntensity = pair(0.62, 0.58, 0.34);
    bloom.strength = pair(0.08, 0.22, 0.62);
    bloom.threshold = pair(1.12, 0.94, 0.82);
    bloom.radius = pair(0.38, 0.5, 0.64);
    if (cloudiness > 0.001) {
      scratchColor.set(time < 0.5 ? 0xd7e2e4 : time < 0.75 ? 0xa99a9f : 0x39435f);
      skyUniforms.topColor.value.lerp(scratchColor, cloudiness * 0.45);
      skyUniforms.bottomColor.value.lerp(scratchColor, cloudiness * 0.35);
      scene.fog.color.lerp(scratchColor, cloudiness * 0.25);
      tableMaterial.color.lerp(scratchColor, cloudiness * 0.12);
      sun.intensity *= 1 - cloudiness * 0.48;
      hemi.intensity += cloudiness * 0.12;
      fill.intensity += cloudiness * 0.08;
    }
    skyUniforms.night.value = night;
    skyUniforms.glowColor.value.copy(rimLight.color);
    causticUniforms.night.value = night;
    rimUniforms.night.value = night;
    shellMaterial.opacity = pair(0.72, 0.8, 0.68);
    shellMaterial.clearcoat = pair(0.86, 1, 1);
    shellMaterial.envMapIntensity = pair(0.9, 1.18, 1.02);
    shellMaterial.roughness = pair(0.07, 0.055, 0.045);
    shellMaterial.specularIntensity = 1;
    shellMaterial.attenuationDistance = pair(2.8, 2.2, 2.2);
    shellMaterial.emissiveIntensity = pair(0.1, 0.14, 0.06);
    bubbleMaterial.opacity = pair(0.26, 0.36, 0.44);
    shellMaterial.attenuationColor.copy(currentTint).lerp(scratchColor.set(0xbfc9ff), night * 0.16);
    rimUniforms.tint.value.copy(currentTint).lerp(scratchColor.set(0x9b8cff), night * 0.62);
    causticUniforms.tint.value.copy(currentTint).lerp(scratchColor.set(0x849cff), night * 0.4);
    shellMaterial.color.set(0xffffff).lerp(currentTint, 0.42 + night * 0.04);
    shellMaterial.emissive.copy(currentTint).multiplyScalar(0.4);
    if (shellMaterial.userData.shader) {
      shellMaterial.userData.shader.uniforms.uJellyTint.value.copy(currentTint);
      shellMaterial.userData.shader.uniforms.uJellyScatter.value = pair(0.2, 0.34, 0.16);
    }
  }

  function setJellyColor(name) {
    if (tintColors[name]) currentTint.copy(tintColors[name]);
    else if (typeof name === 'string' && /^#[0-9a-f]{6}$/i.test(name)) currentTint.set(name);
    else return;
    shellMaterial.attenuationColor.copy(currentTint);
    rimUniforms.tint.value.copy(currentTint);
    causticUniforms.tint.value.copy(currentTint);
    bubbleMaterial.color.set(0xe9fbff).lerp(currentTint, 0.18);
  }

  function resize() {
    const width = Math.max(1, host.clientWidth);
    const height = Math.max(1, host.clientHeight);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
    composer.setSize(width, height);
  }
  const observer = new ResizeObserver(resize);
  observer.observe(host);
  resize();

  function update(elapsed, delta, time) {
    const weatherState = weather.update(delta, elapsed, time);
    applyTime(time, weatherState.cloudy);
    city.update(elapsed, time);
    rimUniforms.time.value = elapsed;
    causticUniforms.time.value = elapsed;
    if (bokeh.enabled) bokeh.uniforms.focus.value = camera.position.distanceTo(focusPoint);
    shadow.material.opacity = 0.72 + (1 - jellyRoot.position.y) * 0.08;
    shadow.scale.setScalar(1 + jellyRoot.position.y * 0.18);
  }

  function render() {
    composer.render();
  }

  return {
    scene,
    camera,
    renderer,
    composer,
    bokeh,
    jellyRoot,
    shell,
    shellGroup,
    city,
    weather,
    update,
    render,
    setJellyColor,
    setWeather: (name) => weather.setWeather(name),
    getWeatherState: () => weather.getState(),
    resize
  };
}
