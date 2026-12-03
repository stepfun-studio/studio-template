import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const UP = new THREE.Vector3(0, 1, 0);
const BASE_Y = 0.72;

function seededRandom(seed = 17) {
  let value = seed;
  return () => {
    value |= 0;
    value = (value + 0x6D2B79F5) | 0;
    let t = Math.imul(value ^ (value >>> 15), 1 | value);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function standard(color, roughness = 0.62, metalness = 0.02) {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness });
}

function box(parent, size, position, material, shadow = true) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), material);
  mesh.position.set(...position);
  mesh.castShadow = shadow;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function makeRibbon(curve, width, material, segments = 220) {
  const positions = [];
  const normals = [];
  const uvs = [];
  const indices = [];
  for (let i = 0; i <= segments; i++) {
    const u = i / segments;
    const point = curve.getPointAt(u);
    const tangent = curve.getTangentAt(u).normalize();
    const side = new THREE.Vector3().crossVectors(tangent, UP).normalize();
    const left = point.clone().addScaledVector(side, -width / 2);
    const right = point.clone().addScaledVector(side, width / 2);
    positions.push(left.x, left.y, left.z, right.x, right.y, right.z);
    normals.push(0, 1, 0, 0, 1, 0);
    uvs.push(0, u * 12, 1, u * 12);
    if (i < segments) {
      const a = i * 2;
      indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.receiveShadow = true;
  return mesh;
}

function makeBridgeSides(curve, width, thickness, material, segments = 220) {
  const group = new THREE.Group();
  for (const sign of [-1, 1]) {
    const positions = [];
    const indices = [];
    for (let i = 0; i <= segments; i++) {
      const u = i / segments;
      const point = curve.getPointAt(u);
      const tangent = curve.getTangentAt(u).normalize();
      const side = new THREE.Vector3().crossVectors(tangent, UP).normalize();
      point.addScaledVector(side, sign * width / 2);
      positions.push(point.x, point.y, point.z, point.x, point.y - thickness, point.z);
      if (i < segments) {
        const a = i * 2;
        indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  return group;
}

function makeDashes(curve, count, material, width = 0.025, length = 0.15, lift = 0.012) {
  const geometry = new THREE.BoxGeometry(width, 0.012, length);
  const mesh = new THREE.InstancedMesh(geometry, material, count);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < count; i++) {
    const u = i / count;
    const point = curve.getPointAt(u);
    const tangent = curve.getTangentAt(u).normalize();
    dummy.position.copy(point);
    dummy.position.y += lift;
    dummy.rotation.set(0, Math.atan2(tangent.x, tangent.z), 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
  }
  mesh.instanceMatrix.needsUpdate = true;
  mesh.receiveShadow = true;
  return mesh;
}

function makeGuardrail(curve, width, material) {
  const group = new THREE.Group();
  const segments = 150;
  for (const sign of [-1, 1]) {
    const points = [];
    for (let i = 0; i < segments; i++) {
      const u = i / segments;
      const point = curve.getPointAt(u);
      const tangent = curve.getTangentAt(u).normalize();
      const side = new THREE.Vector3().crossVectors(tangent, UP).normalize();
      point.addScaledVector(side, sign * (width / 2 - 0.025));
      point.y += 0.13;
      points.push(point);
    }
    const railCurve = new THREE.CatmullRomCurve3(points, true, 'catmullrom', 0.2);
    const rail = new THREE.Mesh(new THREE.TubeGeometry(railCurve, 180, 0.018, 5, true), material);
    rail.castShadow = true;
    group.add(rail);
  }
  return group;
}

function createAOTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const context = canvas.getContext('2d');
  const gradient = context.createRadialGradient(64, 64, 4, 64, 64, 62);
  gradient.addColorStop(0, 'rgba(20,28,30,0.72)');
  gradient.addColorStop(0.42, 'rgba(20,28,30,0.38)');
  gradient.addColorStop(1, 'rgba(20,28,30,0)');
  context.fillStyle = gradient;
  context.fillRect(0, 0, 128, 128);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function createTrailTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 128;
  const context = canvas.getContext('2d');
  const gradient = context.createLinearGradient(0, 0, 0, 128);
  gradient.addColorStop(0, 'rgba(255,92,62,0.9)');
  gradient.addColorStop(0.28, 'rgba(255,65,45,0.48)');
  gradient.addColorStop(1, 'rgba(255,45,35,0)');
  context.fillStyle = gradient;
  context.fillRect(0, 0, 64, 128);
  context.globalCompositeOperation = 'destination-in';
  const sides = context.createLinearGradient(0, 0, 64, 0);
  sides.addColorStop(0, 'rgba(255,255,255,0)');
  sides.addColorStop(0.32, 'rgba(255,255,255,1)');
  sides.addColorStop(0.68, 'rgba(255,255,255,1)');
  sides.addColorStop(1, 'rgba(255,255,255,0)');
  context.fillStyle = sides;
  context.fillRect(0, 0, 64, 128);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function createAsphaltTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const context = canvas.getContext('2d');
  const image = context.createImageData(128, 128);
  const random = seededRandom(9031);
  for (let i = 0; i < image.data.length; i += 4) {
    const grain = 196 + Math.floor((random() - 0.5) * 34);
    image.data[i] = grain;
    image.data[i + 1] = grain + 2;
    image.data[i + 2] = grain + 3;
    image.data[i + 3] = 255;
  }
  context.putImageData(image, 0, 0);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 4;
  return texture;
}

function makeRoadEdges(curve, width, material, lift = 0.018) {
  const group = new THREE.Group();
  const segments = 160;
  for (const sign of [-1, 1]) {
    const points = [];
    for (let i = 0; i < segments; i++) {
      const u = i / segments;
      const point = curve.getPointAt(u);
      const tangent = curve.getTangentAt(u).normalize();
      const side = new THREE.Vector3().crossVectors(tangent, UP).normalize();
      point.addScaledVector(side, sign * (width / 2 - 0.035));
      point.y += lift;
      points.push(point);
    }
    const edgeCurve = new THREE.CatmullRomCurve3(points, true, 'catmullrom', 0.2);
    const edge = new THREE.Mesh(new THREE.TubeGeometry(edgeCurve, 180, 0.009, 4, true), material);
    edge.receiveShadow = true;
    group.add(edge);
  }
  return group;
}

function addWindowRecord(records, position, rotation, width, height, random) {
  if (random() < 0.13) return;
  const dummy = new THREE.Object3D();
  dummy.position.copy(position);
  dummy.rotation.set(0, rotation, 0);
  dummy.scale.set(width, height, 1);
  dummy.updateMatrix();
  records.push({ matrix: dummy.matrix.clone(), threshold: random() });
}

function createBuilding(root, config, windowRecords, random, aoMaterial, accentMaterials) {
  const { x, z, w, d, h, color, style = 'plain' } = config;
  const material = standard(color, style === 'glass' ? 0.2 : 0.54, style === 'glass' ? 0.22 : 0.04);
  const body = box(root, [w, h, d], [x, BASE_Y + h / 2, z], material);
  body.userData.building = true;
  const contactAO = new THREE.Mesh(new THREE.PlaneGeometry(w * 1.65, d * 1.65), aoMaterial);
  contactAO.rotation.x = -Math.PI / 2;
  contactAO.position.set(x, BASE_Y - 0.012, z);
  contactAO.renderOrder = 1;
  root.add(contactAO);

  if (style === 'stepped') {
    const widths = [0.74, 0.58, 0.42, 0.25];
    const heights = [0.7, 0.65, 0.6, 0.5];
    const stripMaterial = new THREE.MeshBasicMaterial({
      color: 0xdff6ff,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false
    });
    accentMaterials.push(stripMaterial);
    let y = BASE_Y + h;
    widths.forEach((width, index) => {
      const height = heights[index];
      const depth = width * 0.82;
      box(root, [width, height, depth], [x, y + height / 2, z], material);
      box(root, [width + 0.014, 0.016, depth + 0.014], [x, y + height - 0.008, z], stripMaterial, false);
      for (const side of [-1, 1]) {
        box(root, [0.012, height * 0.92, 0.012], [x + side * (width / 2 + 0.007), y + height / 2, z + depth / 2 + 0.007], stripMaterial, false);
      }
      y += height;
    });
    box(root, [0.04, 0.42, 0.04], [x, y + 0.21, z], stripMaterial, false);
  } else {
    box(root, [w * 0.42, 0.08, d * 0.42], [x, BASE_Y + h + 0.04, z], standard(0xc8d1d1, 0.48, 0.12));
    if (random() > 0.52) {
      box(root, [w * 0.36, 0.045, d * 0.3], [x, BASE_Y + h + 0.095, z], standard(0x6f9f78, 0.92), false);
    }
    if (h > 1.65) {
      box(root, [0.025, 0.2, 0.025], [x + w * 0.18, BASE_Y + h + 0.16, z], standard(0x8d9ba1, 0.4, 0.5), false);
    }
  }

  const floorCount = Math.max(2, Math.floor((h - 0.16) / 0.22));
  const windowHeight = 0.115;
  for (let floor = 0; floor < floorCount; floor++) {
    const y = BASE_Y + 0.16 + floor * ((h - 0.26) / Math.max(1, floorCount - 1));
    const faces = [
      { count: Math.max(2, Math.floor((w - 0.1) / 0.17)), axis: 'x', span: w, rotation: 0, position: (offset) => new THREE.Vector3(x + offset, y, z + d / 2 + 0.006) },
      { count: Math.max(2, Math.floor((w - 0.1) / 0.17)), axis: 'x', span: w, rotation: Math.PI, position: (offset) => new THREE.Vector3(x - offset, y, z - d / 2 - 0.006) },
      { count: Math.max(2, Math.floor((d - 0.1) / 0.17)), axis: 'z', span: d, rotation: Math.PI / 2, position: (offset) => new THREE.Vector3(x + w / 2 + 0.006, y, z - offset) },
      { count: Math.max(2, Math.floor((d - 0.1) / 0.17)), axis: 'z', span: d, rotation: -Math.PI / 2, position: (offset) => new THREE.Vector3(x - w / 2 - 0.006, y, z + offset) }
    ];
    for (const face of faces) {
      for (let column = 0; column < face.count; column++) {
        const offset = (column - (face.count - 1) / 2) * (face.span / face.count);
        addWindowRecord(windowRecords, face.position(offset), face.rotation, 0.082, 0.115, random);
      }
    }
  }
  return body;
}

function createGlassTower(root, x, z, accentMaterials) {
  const group = new THREE.Group();
  group.position.set(x, BASE_Y, z);
  const glass = new THREE.MeshPhysicalMaterial({
    color: 0x4f9fb8,
    roughness: 0.075,
    metalness: 0.34,
    transparent: true,
    opacity: 0.86,
    clearcoat: 1,
    clearcoatRoughness: 0.04,
    envMapIntensity: 1.55,
    iridescence: 0.08,
    iridescenceIOR: 1.28
  });
  const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.44, 2.75, 32), glass);
  tower.position.y = 1.375;
  tower.castShadow = true;
  tower.receiveShadow = true;
  group.add(tower);

  const mullionMaterial = standard(0xd4e5e8, 0.3, 0.55);
  for (let i = 0; i < 14; i++) {
    const angle = (i / 14) * Math.PI * 2;
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.018, 2.68, 0.018), mullionMaterial);
    strip.position.set(Math.sin(angle) * 0.415, 1.36, Math.cos(angle) * 0.415);
    group.add(strip);
  }
  for (let i = 0; i < 8; i++) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.418, 0.009, 4, 32), mullionMaterial);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.18 + i * 0.34;
    group.add(ring);
  }
  const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.41, 0.41, 0.09, 32), standard(0xd8e4e5, 0.25, 0.5));
  crown.position.y = 2.79;
  group.add(crown);
  const crownLightMaterial = new THREE.MeshBasicMaterial({
    color: 0xbfe9ff,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false
  });
  accentMaterials.push(crownLightMaterial);
  const crownLight = new THREE.Mesh(new THREE.TorusGeometry(0.415, 0.014, 5, 32), crownLightMaterial);
  crownLight.rotation.x = Math.PI / 2;
  crownLight.position.y = 2.82;
  group.add(crownLight);
  root.add(group);
}

function createTree(root, x, z, scale, random, aoMaterial) {
  const group = new THREE.Group();
  group.position.set(x, BASE_Y, z);
  const contactAO = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.42), aoMaterial);
  contactAO.rotation.x = -Math.PI / 2;
  contactAO.position.set(x, BASE_Y - 0.01, z);
  contactAO.renderOrder = 1;
  root.add(contactAO);
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.034, 0.22, 6), standard(0x8b7258, 0.9));
  trunk.position.y = 0.11;
  trunk.castShadow = true;
  group.add(trunk);
  const foliageMaterial = standard(random() > 0.5 ? 0x7fae8e : 0x97bd94, 0.88);
  const foliage = new THREE.Mesh(new THREE.IcosahedronGeometry(0.15, 1), foliageMaterial);
  foliage.position.y = 0.29;
  foliage.scale.set(scale, scale * 1.12, scale);
  foliage.castShadow = true;
  group.add(foliage);
  root.add(group);
}

function createShrub(root, x, z, scale, random, aoMaterial) {
  const group = new THREE.Group();
  group.position.set(x, BASE_Y, z);
  const pot = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.07, 0.14), standard(0xb8ad98, 0.86));
  pot.position.y = 0.035;
  pot.castShadow = true;
  group.add(pot);
  const foliageMaterial = standard(random() > 0.5 ? 0x5f9f72 : 0x7fb786, 0.9);
  for (let i = 0; i < 3; i++) {
    const leaf = new THREE.Mesh(new THREE.IcosahedronGeometry(0.07, 1), foliageMaterial);
    leaf.position.set((i - 1) * 0.045, 0.11 + (i % 2) * 0.025, (i % 2) * 0.025);
    leaf.scale.setScalar(scale);
    leaf.castShadow = true;
    group.add(leaf);
  }
  const contactAO = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.28), aoMaterial);
  contactAO.rotation.x = -Math.PI / 2;
  contactAO.position.set(x, BASE_Y - 0.01, z);
  contactAO.renderOrder = 1;
  root.add(contactAO);
  root.add(group);
}

function createChristmasTree(root, x, z, scale, random, lightMaterials) {
  const group = new THREE.Group();
  group.position.set(x, BASE_Y, z);
  group.scale.setScalar(scale);
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.032, 0.16, 6), standard(0x7d5b42, 0.9));
  trunk.position.y = 0.08;
  trunk.castShadow = true;
  group.add(trunk);
  const greens = [standard(0x2f7d5b, 0.86), standard(0x3b9469, 0.84), standard(0x4aa878, 0.82)];
  const layers = [
    { radius: 0.19, height: 0.24, y: 0.24 },
    { radius: 0.15, height: 0.22, y: 0.38 },
    { radius: 0.105, height: 0.2, y: 0.51 }
  ];
  layers.forEach((layer, index) => {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(layer.radius, layer.height, 9), greens[index]);
    cone.position.y = layer.y;
    cone.castShadow = true;
    group.add(cone);
    for (let i = 0; i < 7; i++) {
      const angle = (i / 7) * Math.PI * 2 + index * 0.4;
      const radius = layer.radius * (0.62 + random() * 0.18);
      const light = new THREE.Mesh(new THREE.SphereGeometry(0.017, 7, 5), lightMaterials[(i + index) % lightMaterials.length]);
      light.position.set(Math.cos(angle) * radius, layer.y + (random() - 0.5) * layer.height * 0.55, Math.sin(angle) * radius);
      group.add(light);
    }
  });
  const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.055, 0), lightMaterials[0]);
  star.position.y = 0.65;
  star.scale.y = 1.35;
  group.add(star);
  const giftColors = [0xd9675b, 0xe3bd62, 0x6f9fb5];
  for (let i = 0; i < 2; i++) {
    const gift = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.06, 0.07), standard(giftColors[i], 0.66));
    gift.position.set((i === 0 ? -1 : 1) * 0.11, 0.03, 0.04 - i * 0.05);
    gift.rotation.y = random() * 0.6;
    gift.castShadow = true;
    group.add(gift);
  }
  root.add(group);
}

function createLamp(root, x, y, z, bulbMaterial, poolMaterial) {
  const group = new THREE.Group();
  group.position.set(x, y, z);
  const poleMaterial = standard(0x66767b, 0.42, 0.55);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.016, 0.42, 6), poleMaterial);
  pole.position.y = 0.21;
  group.add(pole);
  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.014, 0.014), poleMaterial);
  arm.position.set(0.06, 0.42, 0);
  group.add(arm);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 6), bulbMaterial);
  bulb.position.set(0.125, 0.405, 0);
  group.add(bulb);
  const pool = new THREE.Mesh(new THREE.CircleGeometry(0.27, 20), poolMaterial);
  pool.rotation.x = -Math.PI / 2;
  pool.position.set(0.1, 0.008, 0);
  group.add(pool);
  root.add(group);
}

function createVehicle(root, color, bus = false) {
  const group = new THREE.Group();
  const bodyMaterial = standard(color, 0.34, 0.18);
  const darkMaterial = standard(0x30434e, 0.28, 0.3);
  const wheelMaterial = standard(0x22282c, 0.8);
  const length = bus ? 0.68 : 0.36;
  const width = bus ? 0.2 : 0.18;
  const body = new THREE.Mesh(new RoundedBoxGeometry(width, bus ? 0.15 : 0.09, length, 2, 0.025), bodyMaterial);
  body.position.y = bus ? 0.12 : 0.075;
  body.castShadow = true;
  group.add(body);

  const cabin = new THREE.Mesh(new RoundedBoxGeometry(width * 0.86, bus ? 0.1 : 0.075, length * (bus ? 0.82 : 0.52), 2, 0.02), darkMaterial);
  cabin.position.set(0, bus ? 0.225 : 0.145, bus ? -0.015 : -0.025);
  cabin.castShadow = true;
  group.add(cabin);

  if (bus) {
    for (const side of [-1, 1]) {
      for (let i = 0; i < 4; i++) {
        const window = new THREE.Mesh(new THREE.PlaneGeometry(0.09, 0.055), new THREE.MeshBasicMaterial({ color: 0x9fc6d2 }));
        window.rotation.y = side * Math.PI / 2;
        window.position.set(side * 0.101, 0.225, -0.22 + i * 0.145);
        group.add(window);
      }
    }
  }

  const wheelGeometry = new THREE.CylinderGeometry(0.036, 0.036, 0.024, 8);
  for (const side of [-1, 1]) {
    for (const front of [-1, 1]) {
      const wheel = new THREE.Mesh(wheelGeometry, wheelMaterial);
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(side * (width / 2 + 0.004), 0.04, front * length * 0.3);
      group.add(wheel);
    }
  }
  root.add(group);
  return { group, length };
}

function createWindows(root, records, random) {
  const geometry = new THREE.PlaneGeometry(1, 1);
  const darkMaterial = new THREE.MeshBasicMaterial({ color: 0x3f6170, transparent: true, opacity: 0.4, depthWrite: false });
  const dark = new THREE.InstancedMesh(geometry, darkMaterial, records.length);
  records.forEach((record, index) => dark.setMatrixAt(index, record.matrix));
  dark.instanceMatrix.needsUpdate = true;
  root.add(dark);

  const groups = [[], [], []];
  records.forEach((record) => {
    const index = record.threshold < 0.3 ? 0 : record.threshold < 0.62 ? 1 : 2;
    groups[index].push(record);
  });
  const palette = [0xffd38a, 0xfff0c2, 0xbfe9ff, 0xffb978];
  const materials = groups.map((groupRecords, groupIndex) => {
    const material = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false
    });
    const mesh = new THREE.InstancedMesh(geometry, material, groupRecords.length);
    groupRecords.forEach((record, index) => {
      mesh.setMatrixAt(index, record.matrix);
      const color = new THREE.Color(palette[Math.floor(random() * palette.length)]);
      color.multiplyScalar(1.15 + random() * 0.55);
      mesh.setColorAt(index, color);
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    root.add(mesh);
    material.userData.threshold = [0.08, 0.32, 0.58][groupIndex];
    return material;
  });
  return materials;
}

export function createCity(scene, quality = {}) {
  const random = seededRandom(20261130);
  const root = new THREE.Group();
  root.name = '微缩城市';
  root.scale.set(0.9, 0.95, 0.9);
  root.position.y = 1.0;
  scene.add(root);

  const asphaltTexture = createAsphaltTexture();
  const asphalt = new THREE.MeshStandardMaterial({ color: 0x697279, map: asphaltTexture, roughness: 0.97, metalness: 0 });
  const bridgeAsphalt = new THREE.MeshStandardMaterial({ color: 0x59646c, map: asphaltTexture, roughness: 0.94, metalness: 0 });
  asphalt.side = THREE.DoubleSide;
  bridgeAsphalt.side = THREE.DoubleSide;
  const concrete = standard(0xc7ceca, 0.78);
  const bridgeConcrete = standard(0xb9c3c2, 0.72);
  bridgeConcrete.side = THREE.DoubleSide;
  const railMaterial = standard(0xd7dfdf, 0.35, 0.48);
  const lineMaterial = new THREE.MeshBasicMaterial({ color: 0xe9e5d6 });
  const yellowLineMaterial = new THREE.MeshBasicMaterial({ color: 0xe7c982 });
  const aoMaterial = new THREE.MeshBasicMaterial({ map: createAOTexture(), transparent: true, opacity: 0.68, depthWrite: false });
  const bridgeLightMaterial = new THREE.MeshBasicMaterial({
    color: 0xffd79a,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false
  });

  const island = new THREE.Mesh(new THREE.CylinderGeometry(2.88, 2.94, 0.2, 72), standard(0xdde2d5, 0.88));
  island.position.y = 0.59;
  island.receiveShadow = true;
  root.add(island);
  const islandRim = new THREE.Mesh(new THREE.TorusGeometry(2.9, 0.035, 6, 72), standard(0xf1f0e5, 0.6));
  islandRim.rotation.x = Math.PI / 2;
  islandRim.position.y = 0.69;
  root.add(islandRim);

  const groundCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-2.38, 0.715, 1.5),
    new THREE.Vector3(2.38, 0.715, 1.5),
    new THREE.Vector3(2.48, 0.715, 0.45),
    new THREE.Vector3(2.34, 0.715, -1.62),
    new THREE.Vector3(0.8, 0.715, -2.18),
    new THREE.Vector3(-1.25, 0.715, -2.12),
    new THREE.Vector3(-2.4, 0.715, -1.45),
    new THREE.Vector3(-2.5, 0.715, 0.25)
  ], true, 'catmullrom', 0.22);
  const groundRoad = makeRibbon(groundCurve, 0.56, asphalt, 200);
  groundRoad.name = '地面公路';
  root.add(groundRoad);
  root.add(makeRoadEdges(groundCurve, 0.56, lineMaterial, 0.018));
  root.add(makeDashes(groundCurve, 46, yellowLineMaterial, 0.022, 0.13, 0.012));

  const bridgeCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-2.25, 1.25, 1.15),
    new THREE.Vector3(-2.2, 1.65, 0.55),
    new THREE.Vector3(-1.95, 1.95, -0.1),
    new THREE.Vector3(-1.45, 2.2, -0.55),
    new THREE.Vector3(-0.75, 2.35, -0.75),
    new THREE.Vector3(0, 2.45, -0.85),
    new THREE.Vector3(0.75, 2.5, -0.8),
    new THREE.Vector3(1.45, 2.4, -0.6),
    new THREE.Vector3(1.95, 2.2, -0.25),
    new THREE.Vector3(2.15, 1.9, 0.4),
    new THREE.Vector3(1.9, 1.6, 1.05),
    new THREE.Vector3(1.1, 1.4, 1.4),
    new THREE.Vector3(0.1, 1.3, 1.55),
    new THREE.Vector3(-1.0, 1.25, 1.5),
    new THREE.Vector3(-1.9, 1.2, 1.35)
  ], true, 'catmullrom', 0.28);
  const bridgeRoad = makeRibbon(bridgeCurve, 0.55, bridgeAsphalt, 240);
  bridgeRoad.name = 'S形高架路面';
  root.add(bridgeRoad);
  root.add(makeRoadEdges(bridgeCurve, 0.55, lineMaterial, 0.02));
  root.add(makeBridgeSides(bridgeCurve, 0.55, 0.13, bridgeConcrete, 240));
  root.add(makeGuardrail(bridgeCurve, 0.55, railMaterial));
  root.add(makeGuardrail(bridgeCurve, 0.55, bridgeLightMaterial));
  root.add(makeDashes(bridgeCurve, 42, lineMaterial, 0.02, 0.12, 0.012));

  for (let i = 0; i < 11; i++) {
    const u = (i + 0.4) / 11;
    const point = bridgeCurve.getPointAt(u);
    const height = point.y - 0.7;
    const pier = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.075, height, 8), bridgeConcrete);
    pier.position.set(point.x, 0.7 + height / 2, point.z);
    pier.castShadow = true;
    pier.receiveShadow = true;
    root.add(pier);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.07, 0.16), bridgeConcrete);
    cap.position.set(point.x, point.y - 0.1, point.z);
    const tangent = bridgeCurve.getTangentAt(u);
    cap.rotation.y = Math.atan2(tangent.x, tangent.z);
    root.add(cap);
  }

  for (let i = 0; i < 8; i++) {
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.012, 0.48), lineMaterial);
    stripe.position.set(-0.72 + i * 0.105, 0.73, 1.5);
    stripe.receiveShadow = true;
    root.add(stripe);
  }

  const windowRecords = [];
  const buildings = [
    { x: -0.45, z: -1.5, w: 0.8, d: 0.55, h: 1.55, color: 0xc6d4dd, style: 'stepped' },
    { x: -1.35, z: -1.3, w: 0.6, d: 0.5, h: 2.25, color: 0x7f9fb3 },
    { x: 0.35, z: -1.5, w: 0.6, d: 0.45, h: 1.82, color: 0xb7c9d2 },
    { x: 1.45, z: -1.35, w: 0.5, d: 0.45, h: 1.55, color: 0x6f9fa8 },
    { x: -1.3, z: 0.35, w: 0.5, d: 0.55, h: 1.35, color: 0xcabfae },
    { x: -0.65, z: 0.45, w: 0.6, d: 0.45, h: 1.62, color: 0x9fb7c8 },
    { x: 0.05, z: 0.45, w: 0.55, d: 0.45, h: 1.42, color: 0xd0c3ae },
    { x: -1.35, z: 0.9, w: 0.55, d: 0.3, h: 0.82, color: 0xc7d8cf },
    { x: -0.2, z: 0.95, w: 0.55, d: 0.3, h: 0.66, color: 0xb7cdc8 },
    { x: 0.9, z: 0.8, w: 0.55, d: 0.3, h: 0.88, color: 0xd6c6a8 }
  ];
  const accentMaterials = [];
  buildings.forEach((building) => createBuilding(root, building, windowRecords, random, aoMaterial, accentMaterials));
  createGlassTower(root, 0.95, 0.05, accentMaterials);
  const windowMaterials = createWindows(root, windowRecords, random);

  const clearanceFootprints = [
    ...buildings.map((building) => ({ name: 'building', x: building.x, z: building.z, w: building.w, d: building.d })),
    { name: 'glass-tower', x: 0.95, z: 0.05, radius: 0.44, shape: 'circle' }
  ];
  function roadClearance(curve) {
    let minimum = Infinity;
    for (const footprint of clearanceFootprints) {
      for (let i = 0; i < 360; i++) {
        const point = curve.getPointAt(i / 360);
        let distance;
        if (footprint.shape === 'circle') {
          distance = Math.max(0, Math.hypot(point.x - footprint.x, point.z - footprint.z) - footprint.radius);
        } else {
          const dx = Math.max(Math.abs(point.x - footprint.x) - footprint.w / 2, 0);
          const dz = Math.max(Math.abs(point.z - footprint.z) - footprint.d / 2, 0);
          distance = Math.hypot(dx, dz);
        }
        minimum = Math.min(minimum, distance);
      }
    }
    return minimum;
  }
  const roadClearances = { ground: roadClearance(groundCurve), bridge: roadClearance(bridgeCurve) };

  const treePositions = [
    [-1.95, -1.25], [0.8, -1.7], [1.8, -0.9]
  ];
  treePositions.forEach(([x, z]) => createTree(root, x, z, 0.82 + random() * 0.34, random, aoMaterial));
  const christmasMaterials = [
    new THREE.MeshBasicMaterial({ color: 0xffe6a8, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }),
    new THREE.MeshBasicMaterial({ color: 0xff6b5f, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }),
    new THREE.MeshBasicMaterial({ color: 0xbfe9ff, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })
  ];
  accentMaterials.push(...christmasMaterials);
  const christmasTreePositions = [
    [-1.75, 0.45], [-0.85, 1.0], [0.45, 0.95], [1.6, 0.65], [1.9, -1.35]
  ];
  christmasTreePositions.forEach(([x, z]) => createChristmasTree(root, x, z, 0.86 + random() * 0.28, random, christmasMaterials));
  const shrubPositions = [
    [-1.0, -1.1], [-0.1, -1.2], [0.7, -1.2], [-0.9, 0.1],
    [0.4, 0.1], [1.4, 0.1], [-1.6, 0.7], [0.1, 0.7]
  ];
  shrubPositions.forEach(([x, z]) => createShrub(root, x, z, 0.82 + random() * 0.35, random, aoMaterial));

  const lampBulbMaterial = new THREE.MeshBasicMaterial({ color: 0xffe4a8, transparent: true, opacity: 0.45, toneMapped: false });
  const lampPoolMaterial = new THREE.MeshBasicMaterial({
    color: 0xffd28a,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false
  });
  [-2.05, -1.05, 0.05, 1.12, 2.08].forEach((x) => createLamp(root, x, 0.73, 1.86, lampBulbMaterial, lampPoolMaterial));
  [0.08, 0.2, 0.32, 0.44, 0.56, 0.68, 0.8, 0.92].forEach((u) => {
    const point = bridgeCurve.getPointAt(u);
    createLamp(root, point.x, point.y + 0.01, point.z, lampBulbMaterial, lampPoolMaterial);
  });

  const headlightMaterial = new THREE.MeshBasicMaterial({ color: 0xfff3cf, transparent: true, opacity: 0.72, toneMapped: false });
  const taillightMaterial = new THREE.MeshBasicMaterial({ color: 0xff5b4f, transparent: true, opacity: 0.76, toneMapped: false });
  const taillightTrailMaterial = new THREE.MeshBasicMaterial({
    map: createTrailTexture(),
    color: 0xff6a4f,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    toneMapped: false
  });
  const vehicles = [];
  const groundColors = [0xe7e8e2, 0xd96f5f, 0xe3bd62, 0x6f9fb5, 0xf1f0e8, 0x7e8e9b, 0xd9e1df];
  const groundCount = quality.mobile ? 6 : 7;
  for (let i = 0; i < groundCount; i++) {
    const bus = i === 3;
    const vehicle = createVehicle(root, bus ? 0x76a9b8 : groundColors[i % groundColors.length], bus);
    vehicle.group.traverse((child) => {
      if (child.isMesh && child.material === headlightMaterial) child.material = headlightMaterial;
    });
    const front = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.026, 0.012), headlightMaterial);
    front.position.set(-0.055, bus ? 0.13 : 0.08, (bus ? 0.68 : 0.36) / 2 + 0.006);
    vehicle.group.add(front);
    const front2 = front.clone();
    front2.position.x = 0.055;
    vehicle.group.add(front2);
    const rear = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.024, 0.012), taillightMaterial);
    rear.position.set(-0.055, bus ? 0.13 : 0.08, -(bus ? 0.68 : 0.36) / 2 - 0.006);
    vehicle.group.add(rear);
    const rear2 = rear.clone();
    rear2.position.x = 0.055;
    vehicle.group.add(rear2);
    const trail = new THREE.Mesh(new THREE.PlaneGeometry(0.14, bus ? 0.58 : 0.44), taillightTrailMaterial);
    trail.rotation.x = Math.PI / 2;
    trail.position.set(0, 0.018, -(bus ? 0.68 : 0.36) / 2 - (bus ? 0.58 : 0.44) / 2 + 0.035);
    trail.renderOrder = 3;
    vehicle.group.add(trail);
    vehicles.push({ ...vehicle, curve: groundCurve, offset: i / groundCount, lane: i % 2 === 0 ? -0.135 : 0.135, speed: 0.5, bridge: false });
  }

  const bridgeColors = [0xe9e5dc, 0xd96555, 0xe6bd64, 0x88aebc, 0xf1eee5, 0x9aa8b2];
  const bridgeCount = quality.mobile ? 5 : 6;
  for (let i = 0; i < bridgeCount; i++) {
    const vehicle = createVehicle(root, bridgeColors[i % bridgeColors.length], false);
    const front = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.026, 0.012), headlightMaterial);
    front.position.set(-0.055, 0.08, 0.186);
    vehicle.group.add(front);
    const front2 = front.clone();
    front2.position.x = 0.055;
    vehicle.group.add(front2);
    const rear = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.024, 0.012), taillightMaterial);
    rear.position.set(-0.055, 0.08, -0.186);
    vehicle.group.add(rear);
    const rear2 = rear.clone();
    rear2.position.x = 0.055;
    vehicle.group.add(rear2);
    const trail = new THREE.Mesh(new THREE.PlaneGeometry(0.14, 0.44), taillightTrailMaterial);
    trail.rotation.x = Math.PI / 2;
    trail.position.set(0, 0.018, -0.18 - 0.22 + 0.035);
    trail.renderOrder = 3;
    vehicle.group.add(trail);
    vehicles.push({ ...vehicle, curve: bridgeCurve, offset: i / bridgeCount, lane: i % 2 === 0 ? -0.125 : 0.125, speed: 0.62, bridge: true });
  }

  const nightLights = [
    new THREE.PointLight(0xffc77d, 0, 2.4, 2),
    new THREE.PointLight(0xffc77d, 0, 2.4, 2),
    new THREE.PointLight(0x9fc8ff, 0, 2.8, 2),
    new THREE.PointLight(0xbfe8ff, 0, 3.2, 2)
  ];
  nightLights[0].position.set(-1.35, 1.25, 1.55);
  nightLights[1].position.set(1.25, 1.25, 1.55);
  nightLights[2].position.set(0.1, 2.75, -0.2);
  nightLights[3].position.set(-0.45, 4.15, -1.5);
  nightLights.forEach((light) => root.add(light));

  const groundLength = groundCurve.getLength();
  const bridgeLength = bridgeCurve.getLength();
  const tempPoint = new THREE.Vector3();
  const tempTangent = new THREE.Vector3();
  const tempSide = new THREE.Vector3();

  function update(elapsed, night) {
    for (const vehicle of vehicles) {
      const length = vehicle.bridge ? bridgeLength : groundLength;
      const u = (vehicle.offset + elapsed * vehicle.speed / length) % 1;
      vehicle.curve.getPointAt(u, tempPoint);
      vehicle.curve.getTangentAt(u, tempTangent).normalize();
      tempSide.crossVectors(tempTangent, UP).normalize();
      vehicle.group.position.copy(tempPoint).addScaledVector(tempSide, vehicle.lane);
      vehicle.group.position.y += vehicle.bridge ? 0.055 : 0.035;
      vehicle.group.rotation.y = Math.atan2(tempTangent.x, tempTangent.z);
      const next = vehicle.curve.getTangentAt((u + 0.008) % 1).normalize();
      const turn = tempTangent.x * next.z - tempTangent.z * next.x;
      vehicle.group.rotation.z = THREE.MathUtils.lerp(vehicle.group.rotation.z, -turn * 0.7, 0.12);
    }
    windowMaterials.forEach((material) => {
      const threshold = material.userData.threshold;
      material.opacity = THREE.MathUtils.smoothstep(night, threshold, threshold + 0.18);
    });
    lampBulbMaterial.opacity = 0.38 + night * 0.62;
    lampPoolMaterial.opacity = night * 0.34;
    bridgeLightMaterial.opacity = 0.1 + night * 0.9;
    taillightTrailMaterial.opacity = night * 0.62;
    headlightMaterial.opacity = 0.42 + night * 0.58;
    taillightMaterial.opacity = 0.46 + night * 0.54;
    headlightMaterial.color.setRGB(0.58 + night * 0.42, 0.55 + night * 0.4, 0.43 + night * 0.36);
    taillightMaterial.color.setRGB(0.55 + night * 0.45, 0.08 + night * 0.06, 0.06 + night * 0.04);
    accentMaterials.forEach((material) => { material.opacity = 0.1 + night * 0.9; });
    christmasMaterials.forEach((material, index) => {
      material.opacity = (0.12 + night * 0.88) * (0.82 + 0.18 * Math.sin(elapsed * 2.2 + index * 1.7));
    });
    nightLights.forEach((light, index) => { light.intensity = night * (index === 3 ? 2.4 : index === 2 ? 1.5 : 1.1); });
  }

  return { root, update, windowMaterials, vehicles, bridgeLightMaterial, taillightTrailMaterial, aoMaterial, accentMaterials, christmasMaterials, christmasTreeCount: christmasTreePositions.length, roadClearances };
}
