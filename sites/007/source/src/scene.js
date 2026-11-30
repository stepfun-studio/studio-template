import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import {
  makeWoodTexture,
  makePlasterTexture,
  makeRugTexture,
  makeFabricTexture,
  makeCurtainTexture,
  makePaintingTexture,
  makeShadowTexture,
  makeBeamTexture,
  makeSunPatchTexture,
} from './textures.js';

const UNIT_BOX = new THREE.BoxGeometry(1, 1, 1);
const UNIT_CYLINDER = new THREE.CylinderGeometry(1, 1, 1, 24);
const UNIT_BRANCH_FACET = new THREE.CylinderGeometry(1, 1, 1, 5);
const UNIT_SPHERE = new THREE.SphereGeometry(1, 24, 16);
const UNIT_LEAF = new THREE.SphereGeometry(1, 10, 7);
const UNIT_FOLIAGE = new THREE.IcosahedronGeometry(1, 1);
const CLAY_FOLIAGE = new THREE.IcosahedronGeometry(1, 2);
const FACET_FOLIAGE = new THREE.OctahedronGeometry(1, 0);
const FACET_LEAF = new THREE.IcosahedronGeometry(1, 0);

function makeFivePetalFlowerGeometry() {
  const petals = [];
  for (let i = 0; i < 5; i += 1) {
    const angle = i * Math.PI * 2 / 5;
    const petal = new THREE.SphereGeometry(1, 9, 6);
    petal.scale(0.105, 0.17, 0.026);
    petal.rotateZ(angle - Math.PI / 2);
    petal.translate(Math.cos(angle) * 0.145, Math.sin(angle) * 0.145, 0);
    petals.push(petal);
  }
  const geometry = mergeGeometries(petals, false);
  petals.forEach((petal) => petal.dispose());
  return geometry;
}

function makeCatkinGeometry() {
  const beads = [];
  for (let i = 0; i < 8; i += 1) {
    const bead = new THREE.IcosahedronGeometry(1, 1);
    const size = 0.078 * (1 - i * 0.065);
    bead.scale(size, size * 1.28, size);
    bead.translate(Math.sin(i * 1.9) * 0.018, -i * 0.064, Math.cos(i * 1.3) * 0.012);
    beads.push(bead);
  }
  const geometry = mergeGeometries(beads, false);
  beads.forEach((bead) => bead.dispose());
  return geometry;
}

const FLOWER_GEOMETRY = makeFivePetalFlowerGeometry();
const CATKIN_GEOMETRY = makeCatkinGeometry();
const UP = new THREE.Vector3(0, 1, 0);

function addMesh(parent, geometry, material, position = [0, 0, 0], scale = [1, 1, 1], cast = true, receive = true) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(...position);
  mesh.scale.set(...scale);
  mesh.castShadow = cast;
  mesh.receiveShadow = receive;
  parent.add(mesh);
  return mesh;
}

function box(parent, material, size, position, rounded = 0, cast = true, receive = true) {
  const geometry = rounded > 0
    ? new RoundedBoxGeometry(size[0], size[1], size[2], 3, rounded)
    : UNIT_BOX;
  return addMesh(parent, geometry, material, position, rounded > 0 ? [1, 1, 1] : size, cast, receive);
}

function cylinder(parent, material, radius, height, position, cast = true, receive = true) {
  return addMesh(parent, UNIT_CYLINDER, material, position, [radius, height, radius], cast, receive);
}

function sphere(parent, material, scale, position, cast = true, receive = true) {
  return addMesh(parent, UNIT_SPHERE, material, position, scale, cast, receive);
}

function branchBetween(parent, material, start, end, radius, geometry = UNIT_CYLINDER) {
  const a = new THREE.Vector3(...start);
  const b = new THREE.Vector3(...end);
  const direction = b.clone().sub(a);
  const mesh = addMesh(parent, geometry, material, a.clone().add(b).multiplyScalar(0.5).toArray(), [radius, direction.length(), radius]);
  mesh.quaternion.setFromUnitVectors(UP, direction.normalize());
  return mesh;
}

function lathe(parent, material, profile, position, segments = 28) {
  const points = profile.map(([x, y]) => new THREE.Vector2(x, y));
  const geometry = new THREE.LatheGeometry(points, segments);
  return addMesh(parent, geometry, material, position);
}

function makeCurtainGeometry(width, height) {
  const columns = 30;
  const rows = 38;
  const positions = [];
  const uvs = [];
  const indices = [];
  for (let row = 0; row <= rows; row += 1) {
    const v = row / rows;
    for (let column = 0; column <= columns; column += 1) {
      const u = column / columns;
      const x = (u - 0.5) * width;
      const y = v * height;
      const fold = Math.sin(u * Math.PI * 10) * 0.075 + Math.sin(u * Math.PI * 20) * 0.018;
      const billow = Math.sin(v * Math.PI) * 0.1;
      positions.push(x, y, fold + billow);
      uvs.push(u, v);
    }
  }
  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      const a = row * (columns + 1) + column;
      const b = a + 1;
      const c = a + columns + 1;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

export function createInteriorScene(scene, options = {}) {
  const treeStyle = ['clay', 'facet'].includes(options.treeStyle) ? options.treeStyle : 'original';
  const blossomStyle = ['petal', 'catkin'].includes(options.blossomStyle) ? options.blossomStyle : 'default';
  const root = new THREE.Group();
  root.name = 'seasonal-room';
  scene.add(root);

  const floorTexture = makeWoodTexture('#b98256', '#805235', 4);
  const furnitureTexture = makeWoodTexture('#c69a6b', '#8c6040', 9);
  furnitureTexture.repeat.set(1, 1);
  const plasterTexture = makePlasterTexture();
  const rugTexture = makeRugTexture();
  const curtainTexture = makeCurtainTexture();
  const shadowTexture = makeShadowTexture();

  const materials = {
    plaster: new THREE.MeshStandardMaterial({ map: plasterTexture, color: 0xffffff, roughness: 0.96 }),
    ceiling: new THREE.MeshStandardMaterial({ color: 0xe8d6c5, roughness: 1 }),
    floor: new THREE.MeshStandardMaterial({ map: floorTexture, color: 0xffffff, roughness: 0.76 }),
    wood: new THREE.MeshStandardMaterial({ map: furnitureTexture, color: 0xffffff, roughness: 0.72 }),
    woodDark: new THREE.MeshStandardMaterial({ color: 0x805638, roughness: 0.8 }),
    trim: new THREE.MeshStandardMaterial({ color: 0xeadfc9, roughness: 0.72 }),
    ceramic: new THREE.MeshStandardMaterial({ color: 0xe9e1cf, roughness: 0.34 }),
    ceramicBlue: new THREE.MeshStandardMaterial({ color: 0x637f8b, roughness: 0.42 }),
    ceramicRose: new THREE.MeshStandardMaterial({ color: 0xb8796d, roughness: 0.48 }),
    brass: new THREE.MeshStandardMaterial({ color: 0x9b7545, metalness: 0.65, roughness: 0.38 }),
    blueFabric: new THREE.MeshStandardMaterial({ map: makeFabricTexture('#58738c', '#d9d2b9'), roughness: 0.94 }),
    yellowFabric: new THREE.MeshStandardMaterial({ map: makeFabricTexture('#c69b52', '#ead9aa'), roughness: 0.95 }),
    rug: new THREE.MeshStandardMaterial({ map: rugTexture, roughness: 1 }),
    basket: new THREE.MeshStandardMaterial({ color: 0xa87b4d, roughness: 0.92 }),
    paper: new THREE.MeshStandardMaterial({ color: 0xf4e6c9, roughness: 0.9 }),
    book: new THREE.MeshStandardMaterial({ color: 0x7b4d3d, roughness: 0.86 }),
    pages: new THREE.MeshStandardMaterial({ color: 0xeee3c9, roughness: 0.95 }),
    tea: new THREE.MeshStandardMaterial({ color: 0x6f4528, roughness: 0.25 }),
    leaf: new THREE.MeshStandardMaterial({ color: 0x52734b, roughness: 0.86 }),
    leafLight: new THREE.MeshStandardMaterial({ color: 0x7d985f, roughness: 0.88 }),
    stem: new THREE.MeshStandardMaterial({ color: 0x5e6f45, roughness: 0.9 }),
    terracotta: new THREE.MeshStandardMaterial({ color: 0xa96349, roughness: 0.9 }),
    glass: new THREE.MeshPhysicalMaterial({ color: 0xdcecf0, transparent: true, opacity: 0.1, roughness: 0.08, metalness: 0, depthWrite: false }),
  };

  const shadowMaterial = new THREE.MeshBasicMaterial({ map: shadowTexture, transparent: true, opacity: 0.42, depthWrite: false });
  const addContactShadow = (x, z, width, depth, opacity = 0.42) => {
    const material = shadowMaterial.clone();
    material.opacity = opacity;
    const shadow = addMesh(root, new THREE.PlaneGeometry(width, depth), material, [x, 0.012, z], [1, 1, 1], false, false);
    shadow.rotation.x = -Math.PI / 2;
    return shadow;
  };

  // Architecture: the back wall is built around a real opening so shadows can enter.
  box(root, materials.floor, [9, 0.16, 7.6], [0, -0.08, 0], 0, false, true);
  box(root, materials.plaster, [2.3, 5, 0.18], [-3.35, 2.5, -3.8]);
  box(root, materials.plaster, [3, 5, 0.18], [3, 2.5, -3.8]);
  box(root, materials.plaster, [3.7, 1.25, 0.18], [-0.35, 0.625, -3.8]);
  box(root, materials.plaster, [3.7, 1.05, 0.18], [-0.35, 4.475, -3.8]);
  box(root, materials.plaster, [0.18, 5, 7.6], [-4.5, 2.5, 0]);
  box(root, materials.plaster, [0.18, 5, 7.6], [4.5, 2.5, 0]);
  const ceiling = box(root, materials.ceiling, [9, 0.12, 7.6], [0, 5, 0], 0, true, true);
  ceiling.name = 'room-ceiling';
  box(root, materials.trim, [9, 0.14, 0.08], [0, 0.07, -3.66], 0, false, true);
  box(root, materials.trim, [0.08, 0.14, 7.4], [-4.38, 0.07, 0], 0, false, true);
  box(root, materials.trim, [0.08, 0.14, 7.4], [4.38, 0.07, 0], 0, false, true);

  // Window frame, mullions, glass and sill.
  const windowGroup = new THREE.Group();
  windowGroup.name = 'window';
  root.add(windowGroup);
  box(windowGroup, materials.trim, [4.02, 0.14, 0.24], [-0.35, 3.97, -3.7]);
  box(windowGroup, materials.trim, [4.02, 0.14, 0.3], [-0.35, 1.23, -3.66]);
  box(windowGroup, materials.trim, [0.14, 2.8, 0.22], [-2.25, 2.6, -3.7]);
  box(windowGroup, materials.trim, [0.14, 2.8, 0.22], [1.55, 2.6, -3.7]);
  box(windowGroup, materials.trim, [0.075, 2.64, 0.14], [-0.35, 2.6, -3.64]);
  box(windowGroup, materials.trim, [3.72, 0.075, 0.14], [-0.35, 2.6, -3.64]);
  box(windowGroup, materials.trim, [4.25, 0.12, 0.52], [-0.35, 1.16, -3.55], 0.025);
  const glass = addMesh(windowGroup, new THREE.PlaneGeometry(3.62, 2.62), materials.glass, [-0.35, 2.6, -3.72], [1, 1, 1], false, false);
  glass.renderOrder = 2;

  // Curtain rod and softly moving sheer curtains.
  const rod = cylinder(root, materials.brass, 0.035, 5.9, [-0.35, 4.36, -3.26]);
  rod.rotation.z = Math.PI / 2;
  sphere(root, materials.brass, [0.075, 0.075, 0.075], [-3.32, 4.36, -3.26]);
  sphere(root, materials.brass, [0.075, 0.075, 0.075], [2.62, 4.36, -3.26]);
  const curtainUniforms = { uTime: { value: 0 } };
  const curtainMaterial = new THREE.MeshPhysicalMaterial({
    map: curtainTexture,
    color: 0xfff8eb,
    transparent: true,
    opacity: 0.42,
    roughness: 0.95,
    side: THREE.DoubleSide,
    depthWrite: false,
    sheen: 0.35,
    sheenColor: new THREE.Color(0xffffff),
  });
  curtainMaterial.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = curtainUniforms.uTime;
    shader.vertexShader = `uniform float uTime;\n${shader.vertexShader}`;
    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `vec3 transformed = vec3(position);
       float freedom = smoothstep(0.0, 1.0, uv.y);
       transformed.z += sin(uTime * 1.15 + position.y * 2.4 + position.x * 5.0) * 0.045 * freedom;
       transformed.x += sin(uTime * 0.8 + position.y * 1.7) * 0.012 * freedom;`,
    );
  };
  const leftCurtain = addMesh(root, makeCurtainGeometry(1.0, 3.12), curtainMaterial, [-2.75, 1.18, -3.22], [1, 1, 1], false, false);
  const rightCurtain = addMesh(root, makeCurtainGeometry(1.0, 3.12), curtainMaterial, [2.05, 1.18, -3.22], [1, 1, 1], false, false);
  leftCurtain.renderOrder = 4;
  rightCurtain.renderOrder = 4;
  for (let i = 0; i < 7; i += 1) {
    const ring = addMesh(root, new THREE.TorusGeometry(0.055, 0.009, 6, 14), materials.brass, [-3.15 + i * 0.15, 4.28, -3.24], [1, 1, 1], false, false);
    ring.rotation.y = Math.PI / 2;
    const ringRight = ring.clone();
    ringRight.position.x = 1.65 + i * 0.15;
    root.add(ringRight);
  }

  // Window-side seating with independently customizable fabrics.
  const diyFabricTexture = makeFabricTexture('#ffffff', '#d9d2b9');
  const benchFabricMaterial = new THREE.MeshStandardMaterial({ map: diyFabricTexture, color: 0x58738c, roughness: 0.94 });
  const pillowAMaterial = new THREE.MeshStandardMaterial({ map: diyFabricTexture, color: 0xc69b52, roughness: 0.95 });
  const pillowBMaterial = new THREE.MeshStandardMaterial({ map: diyFabricTexture, color: 0x58738c, roughness: 0.94 });
  const bench = new THREE.Group();
  bench.name = 'window-bench';
  root.add(bench);
  box(bench, materials.wood, [1.08, 0.62, 2.85], [-3.77, 0.42, -1.2], 0.035);
  box(bench, materials.woodDark, [0.12, 0.18, 2.7], [-3.24, 0.18, -1.2]);
  const benchSeat = box(bench, benchFabricMaterial, [1.14, 0.24, 2.94], [-3.68, 0.82, -1.2], 0.09);
  box(bench, benchFabricMaterial, [0.22, 0.95, 2.94], [-4.18, 1.3, -1.2], 0.08);
  const pillowA = box(bench, pillowAMaterial, [0.24, 0.62, 0.67], [-3.87, 1.28, -1.98], 0.12);
  pillowA.rotation.z = 0.38;
  pillowA.rotation.x = 0.04;
  const pillowB = box(bench, pillowBMaterial, [0.24, 0.58, 0.64], [-3.86, 1.25, -0.47], 0.12);
  pillowB.rotation.z = 0.32;
  pillowB.rotation.x = -0.03;
  const benchShadow = addContactShadow(-3.65, -1.2, 1.8, 3.5, 0.42);

  // Floating shelf and trailing plant.
  box(root, materials.wood, [0.42, 0.1, 2.25], [-4.22, 2.83, -1.25], 0.02);
  box(root, materials.brass, [0.05, 0.32, 0.05], [-4.18, 2.65, -2.05]);
  box(root, materials.brass, [0.05, 0.32, 0.05], [-4.18, 2.65, -0.45]);

  const createPlant = (parent, position, scale = 1, potMaterial = materials.terracotta, leafMaterials = [materials.leaf, materials.leafLight]) => {
    const group = new THREE.Group();
    group.position.set(...position);
    group.scale.setScalar(scale);
    parent.add(group);
    lathe(group, potMaterial, [[0.16, 0], [0.2, 0.04], [0.23, 0.32], [0.22, 0.35], [0.19, 0.35], [0.18, 0.31]], [0, 0, 0]);
    cylinder(group, materials.stem, 0.012, 0.55, [0, 0.58, 0], false, true);
    for (let i = 0; i < 11; i += 1) {
      const angle = i * 2.399;
      const height = 0.34 + (i % 5) * 0.1;
      const radius = 0.1 + (i % 3) * 0.035;
      const leaf = addMesh(group, UNIT_LEAF, leafMaterials[i % leafMaterials.length], [Math.cos(angle) * radius, height, Math.sin(angle) * radius], [0.055, 0.19, 0.028], false, true);
      leaf.rotation.set(Math.sin(angle) * 0.7, angle, Math.cos(angle) * 0.75);
    }
    return group;
  };

  createPlant(root, [-4.16, 2.89, -1.72], 0.86, materials.ceramic);
  const trailingPlant = createPlant(root, [1.22, 1.24, -3.5], 0.72, materials.ceramicRose);
  for (let vine = 0; vine < 3; vine += 1) {
    const points = [];
    for (let i = 0; i < 8; i += 1) {
      points.push(new THREE.Vector3((vine - 1) * 0.07 + Math.sin(i * 0.8 + vine) * 0.05, -i * 0.12, 0.04 + Math.cos(i * 0.7) * 0.04));
    }
    const curve = new THREE.CatmullRomCurve3(points);
    addMesh(trailingPlant, new THREE.TubeGeometry(curve, 20, 0.007, 5, false), materials.stem, [0, 0, 0], [1, 1, 1], false, true);
    for (let i = 1; i < 7; i += 1) {
      const point = curve.getPoint(i / 7);
      const leaf = addMesh(trailingPlant, UNIT_LEAF, i % 2 ? materials.leaf : materials.leafLight, point.toArray(), [0.045, 0.1, 0.022], false, true);
      leaf.rotation.z = (i % 2 ? 1 : -1) * 0.8;
    }
  }

  // Framed botanical picture.
  box(root, materials.woodDark, [1.04, 1.3, 0.07], [-3.05, 2.55, -3.66], 0.015);
  const paintingMaterial = new THREE.MeshStandardMaterial({ map: makePaintingTexture(), roughness: 0.92 });
  addMesh(root, new THREE.PlaneGeometry(0.9, 1.16), paintingMaterial, [-3.05, 2.55, -3.615], [1, 1, 1], false, true);

  // Woven rug and tea table.
  const rugMaterial = new THREE.MeshStandardMaterial({ map: makeRugTexture('#ffffff'), color: 0xb98256, roughness: 1 });
  const rug = addMesh(root, new THREE.PlaneGeometry(3.65, 2.5), rugMaterial, [-0.05, 0.015, 0.7], [1, 1, 1], false, true);
  rug.rotation.x = -Math.PI / 2;
  const table = new THREE.Group();
  table.name = 'tea-table';
  root.add(table);
  box(table, materials.wood, [2.55, 0.14, 1.16], [-0.05, 0.51, 0.68], 0.045);
  for (const x of [-1.08, 0.98]) {
    for (const z of [0.28, 1.08]) box(table, materials.woodDark, [0.12, 0.46, 0.12], [x, 0.25, z], 0.018);
  }
  box(table, materials.woodDark, [2.15, 0.07, 0.07], [-0.05, 0.2, 0.3]);
  box(table, materials.woodDark, [2.15, 0.07, 0.07], [-0.05, 0.2, 1.06]);
  const tableShadow = addContactShadow(-0.05, 0.7, 3.2, 1.9, 0.32);

  // Tea set, open book and mochi plate.
  cylinder(table, materials.woodDark, 0.37, 0.025, [-0.72, 0.605, 0.63]);
  sphere(table, materials.ceramic, [0.23, 0.18, 0.23], [-0.72, 0.78, 0.63]);
  cylinder(table, materials.ceramic, 0.14, 0.035, [-0.72, 0.945, 0.63]);
  sphere(table, materials.ceramic, [0.045, 0.04, 0.045], [-0.72, 0.985, 0.63]);
  branchBetween(table, materials.ceramic, [-0.55, 0.8, 0.63], [-0.36, 0.91, 0.63], 0.045);
  const handleCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.89, 0.88, 0.63),
    new THREE.Vector3(-1.03, 0.91, 0.63),
    new THREE.Vector3(-1.13, 0.78, 0.63),
    new THREE.Vector3(-1.04, 0.65, 0.63),
    new THREE.Vector3(-0.89, 0.68, 0.63),
  ]);
  addMesh(table, new THREE.TubeGeometry(handleCurve, 40, 0.035, 10, false), materials.ceramic);
  sphere(table, materials.ceramic, [0.044, 0.044, 0.044], [-0.89, 0.88, 0.63]);
  sphere(table, materials.ceramic, [0.044, 0.044, 0.044], [-0.89, 0.68, 0.63]);
  for (const [x, z] of [[-0.12, 0.45], [0.18, 0.83]]) {
    lathe(table, materials.ceramic, [[0.055, 0], [0.07, 0.025], [0.078, 0.1], [0.07, 0.105], [0.062, 0.025]], [x, 0.59, z], 20);
    cylinder(table, materials.tea, 0.061, 0.006, [x, 0.676, z], false, true);
  }
  const bookLeft = box(table, materials.book, [0.43, 0.035, 0.52], [0.57, 0.605, 0.58], 0.008);
  bookLeft.rotation.y = -0.1;
  const bookRight = box(table, materials.book, [0.43, 0.035, 0.52], [0.99, 0.605, 0.58], 0.008);
  bookRight.rotation.y = 0.1;
  const pagesLeft = box(table, materials.pages, [0.39, 0.026, 0.48], [0.57, 0.632, 0.58], 0.004, false, true);
  pagesLeft.rotation.y = -0.1;
  const pagesRight = box(table, materials.pages, [0.39, 0.026, 0.48], [0.99, 0.632, 0.58], 0.004, false, true);
  pagesRight.rotation.y = 0.1;
  for (let line = 0; line < 6; line += 1) {
    box(table, materials.woodDark, [0.25, 0.002, 0.004], [0.57, 0.648, 0.42 + line * 0.045], 0, false, false).rotation.y = -0.1;
    box(table, materials.woodDark, [0.25, 0.002, 0.004], [0.99, 0.648, 0.42 + line * 0.045], 0, false, false).rotation.y = 0.1;
  }
  cylinder(table, materials.ceramicBlue, 0.18, 0.018, [0.42, 0.6, 1.0]);
  for (let i = 0; i < 3; i += 1) {
    const angle = i * Math.PI * 2 / 3;
    sphere(table, i === 1 ? materials.ceramicRose : materials.pages, [0.075, 0.055, 0.075], [0.42 + Math.cos(angle) * 0.08, 0.655, 1 + Math.sin(angle) * 0.08]);
  }

  // Basket.
  const basket = new THREE.Group();
  basket.position.set(-2.18, 0, 0.72);
  root.add(basket);
  lathe(basket, materials.basket, [[0.28, 0], [0.36, 0.08], [0.39, 0.48], [0.37, 0.52], [0.33, 0.5], [0.31, 0.1]], [0, 0.02, 0]);
  for (let i = 0; i < 7; i += 1) {
    const ring = addMesh(basket, new THREE.TorusGeometry(0.305 + i * 0.009, 0.009, 5, 28), materials.woodDark, [0, 0.1 + i * 0.055, 0], [1, 1, 1], false, true);
    ring.rotation.x = Math.PI / 2;
  }
  const basketHandle = addMesh(basket, new THREE.TorusGeometry(0.3, 0.025, 7, 24, Math.PI), materials.basket, [0, 0.5, 0], [1, 1, 1]);
  basketHandle.rotation.y = Math.PI / 2;
  const basketShadow = addContactShadow(-2.18, 0.72, 1.1, 1.0, 0.3);

  // Right-side cabinet with open shelving and pottery.
  const cabinet = new THREE.Group();
  cabinet.name = 'pottery-cabinet';
  cabinet.position.set(3.43, 0, -3.28);
  root.add(cabinet);
  box(cabinet, materials.wood, [1.72, 0.12, 0.72], [0, 2.72, 0], 0.02);
  box(cabinet, materials.wood, [1.72, 0.12, 0.72], [0, 0.12, 0], 0.02);
  box(cabinet, materials.wood, [0.12, 2.6, 0.72], [-0.8, 1.42, 0], 0.02);
  box(cabinet, materials.wood, [0.12, 2.6, 0.72], [0.8, 1.42, 0], 0.02);
  box(cabinet, materials.wood, [1.6, 0.09, 0.68], [0, 1.55, 0], 0.015);
  box(cabinet, materials.wood, [1.6, 0.08, 0.68], [0, 2.17, 0], 0.015);
  box(cabinet, materials.wood, [1.56, 1.32, 0.08], [0, 0.84, -0.31], 0.01);
  for (const x of [-0.39, 0.39]) {
    box(cabinet, materials.wood, [0.74, 1.25, 0.08], [x, 0.84, 0.34], 0.025);
    box(cabinet, materials.woodDark, [0.58, 0.96, 0.025], [x, 0.84, 0.39], 0.02, false, true);
    sphere(cabinet, materials.brass, [0.035, 0.035, 0.035], [x + (x < 0 ? 0.25 : -0.25), 0.9, 0.43]);
  }
  const cabinetShadow = addContactShadow(3.43, -3.25, 2.3, 1.3, 0.38);

  lathe(cabinet, materials.ceramic, [[0.13, 0], [0.2, 0.05], [0.23, 0.3], [0.16, 0.42], [0.1, 0.45], [0.1, 0.5]], [-0.47, 2.78, 0.02]);
  branchBetween(cabinet, materials.ceramic, [0.12, 2.78, 0.02], [0.28, 3.06, 0.02], 0.055);
  const jugHandle = addMesh(cabinet, new THREE.TorusGeometry(0.15, 0.028, 8, 20, Math.PI * 1.4), materials.ceramic, [-0.25, 3.04, 0.02], [1, 1, 1]);
  jugHandle.rotation.y = Math.PI / 2;
  for (let i = 0; i < 4; i += 1) {
    lathe(cabinet, i % 2 ? materials.ceramicRose : materials.ceramicBlue, [[0.06, 0], [0.075, 0.03], [0.08, 0.14], [0.07, 0.15]], [0.12 + i * 0.15, 1.6, 0.08], 18);
  }
  for (let i = 0; i < 3; i += 1) {
    cylinder(cabinet, i === 1 ? materials.ceramicBlue : materials.ceramicRose, 0.105, 0.25, [-0.48 + i * 0.22, 1.73, 0.02]);
    cylinder(cabinet, materials.woodDark, 0.11, 0.025, [-0.48 + i * 0.22, 1.87, 0.02]);
  }

  const flowerMaterials = [];
  const createCabinetFlowers = (position, scale = 1) => {
    const group = new THREE.Group();
    group.position.set(...position);
    group.scale.setScalar(scale);
    cabinet.add(group);
    lathe(group, materials.ceramicBlue, [[0.1, 0], [0.15, 0.04], [0.17, 0.26], [0.13, 0.3], [0.11, 0.27]], [0, 0, 0], 22);
    const flowerMaterial = new THREE.MeshStandardMaterial({ color: 0xf1e6cf, roughness: 0.8 });
    flowerMaterials.push(flowerMaterial);
    for (let i = 0; i < 7; i += 1) {
      const angle = i * 2.399;
      const height = 0.42 + (i % 4) * 0.12;
      const x = Math.cos(angle) * (0.08 + (i % 2) * 0.05);
      const z = Math.sin(angle) * (0.08 + (i % 2) * 0.05);
      branchBetween(group, materials.stem, [0, 0.24, 0], [x, height, z], 0.007);
      for (let petal = 0; petal < 5; petal += 1) {
        const petalAngle = petal * Math.PI * 2 / 5;
        sphere(group, flowerMaterial, [0.035, 0.018, 0.035], [x + Math.cos(petalAngle) * 0.035, height, z + Math.sin(petalAngle) * 0.035], false, true);
      }
      sphere(group, materials.yellowFabric, [0.018, 0.018, 0.018], [x, height + 0.01, z], false, true);
    }
    return group;
  };
  createCabinetFlowers([0.46, 2.78, 0.02], 1.08);
  createCabinetFlowers([-0.42, 1.6, 0.03], 0.72);

  // Paper lantern and its warm night light.
  const lanternTable = new THREE.Group();
  lanternTable.position.set(2.05, 0, -2.72);
  root.add(lanternTable);
  box(lanternTable, materials.wood, [0.72, 0.09, 0.58], [0, 0.55, 0], 0.025);
  for (const x of [-0.25, 0.25]) {
    for (const z of [-0.18, 0.18]) box(lanternTable, materials.woodDark, [0.07, 0.52, 0.07], [x, 0.28, z], 0.012);
  }
  const lanternMaterial = new THREE.MeshStandardMaterial({ color: 0xffe4ae, emissive: 0xffb95e, emissiveIntensity: 0.35, roughness: 0.86 });
  sphere(lanternTable, lanternMaterial, [0.29, 0.36, 0.29], [0, 1.0, 0], false, true);
  for (let i = -3; i <= 3; i += 1) {
    const y = 1 + i * 0.083;
    const radius = Math.sqrt(Math.max(0.02, 1 - (i * 0.083 / 0.36) ** 2)) * 0.294;
    const ring = addMesh(lanternTable, new THREE.TorusGeometry(radius, 0.004, 4, 28), materials.woodDark, [0, y, 0], [1, 1, 1], false, false);
    ring.rotation.x = Math.PI / 2;
  }
  cylinder(lanternTable, materials.woodDark, 0.12, 0.045, [0, 1.37, 0]);
  cylinder(lanternTable, materials.woodDark, 0.12, 0.045, [0, 0.63, 0]);
  const lampLight = new THREE.PointLight(0xffb86b, 0, 6, 2);
  lampLight.position.set(2.05, 1.05, -2.55);
  root.add(lampLight);
  const lanternShadow = addContactShadow(2.05, -2.72, 1.2, 1.0, 0.32);

  // Seasonal plants on the sill.
  const sillFlowerMaterial = new THREE.MeshStandardMaterial({ color: 0xd88f98, roughness: 0.82 });
  flowerMaterials.push(sillFlowerMaterial);
  const createSillPot = (x, scale, flowerColorMaterial) => {
    const group = new THREE.Group();
    group.position.set(x, 1.24, -3.5);
    group.scale.setScalar(scale);
    root.add(group);
    lathe(group, materials.terracotta, [[0.14, 0], [0.19, 0.04], [0.21, 0.28], [0.18, 0.31], [0.15, 0.28]], [0, 0, 0], 22);
    for (let i = 0; i < 6; i += 1) {
      const angle = i * 2.399;
      const height = 0.38 + (i % 3) * 0.11;
      const px = Math.cos(angle) * 0.11;
      const pz = Math.sin(angle) * 0.08;
      branchBetween(group, materials.stem, [0, 0.26, 0], [px, height, pz], 0.008);
      const leaf = addMesh(group, UNIT_LEAF, i % 2 ? materials.leaf : materials.leafLight, [px * 0.6, height - 0.12, pz * 0.6], [0.05, 0.13, 0.025], false, true);
      leaf.rotation.z = angle;
      for (let petal = 0; petal < 5; petal += 1) {
        const pa = petal * Math.PI * 2 / 5;
        sphere(group, flowerColorMaterial, [0.04, 0.025, 0.04], [px + Math.cos(pa) * 0.035, height, pz + Math.sin(pa) * 0.035], false, true);
      }
      sphere(group, materials.yellowFabric, [0.018, 0.018, 0.018], [px, height + 0.01, pz], false, true);
    }
    return group;
  };
  createSillPot(-1.63, 1.05, sillFlowerMaterial);
  createSillPot(-0.75, 0.72, sillFlowerMaterial);
  createPlant(root, [0.85, 1.24, -3.5], 0.82, materials.ceramic);

  // Exterior sky, ground, trees and seasonal details.
  const exterior = new THREE.Group();
  exterior.name = 'exterior';
  root.add(exterior);
  const skyUniforms = {
    uTop: { value: new THREE.Color(0x9fc6d9) },
    uBottom: { value: new THREE.Color(0xf6d9c7) },
    uSunUv: { value: new THREE.Vector2(0.5, 0.62) },
    uSunColor: { value: new THREE.Color(0xffe2b0) },
    uNight: { value: 0 },
  };
  const skyMaterial = new THREE.ShaderMaterial({
    uniforms: skyUniforms,
    depthWrite: false,
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      varying vec2 vUv;
      uniform vec3 uTop;
      uniform vec3 uBottom;
      uniform vec2 uSunUv;
      uniform vec3 uSunColor;
      uniform float uNight;
      void main(){
        vec3 color = mix(uBottom, uTop, smoothstep(0.0, 1.0, pow(vUv.y, 0.72)));
        float d = distance(vUv, uSunUv);
        float glow = exp(-d * 9.0) * (1.0 - uNight);
        float disk = smoothstep(0.026, 0.012, d) * (1.0 - uNight);
        color += uSunColor * glow * 0.42;
        color = mix(color, uSunColor * 1.25, disk * 0.9);
        gl_FragColor = vec4(color, 1.0);
      }`,
  });
  addMesh(exterior, new THREE.PlaneGeometry(30, 16), skyMaterial, [0, 5.2, -14], [1, 1, 1], false, false);

  const starPositions = [];
  let starSeed = 17;
  const starRandom = () => {
    starSeed = (starSeed * 16807) % 2147483647;
    return (starSeed - 1) / 2147483646;
  };
  for (let i = 0; i < 220; i += 1) starPositions.push((starRandom() - 0.5) * 28, 2 + starRandom() * 11, -13.7);
  const starGeometry = new THREE.BufferGeometry();
  starGeometry.setAttribute('position', new THREE.Float32BufferAttribute(starPositions, 3));
  const starMaterial = new THREE.PointsMaterial({ color: 0xfff4d6, size: 0.045, transparent: true, opacity: 0, depthWrite: false });
  exterior.add(new THREE.Points(starGeometry, starMaterial));

  const outsideGroundMaterial = new THREE.MeshStandardMaterial({ color: 0x8c7652, roughness: 1 });
  const outsideGround = addMesh(exterior, new THREE.PlaneGeometry(30, 16), outsideGroundMaterial, [0, -0.09, -8], [1, 1, 1], false, true);
  outsideGround.rotation.x = -Math.PI / 2;
  const hillMaterial = new THREE.MeshStandardMaterial({ color: 0x798466, roughness: 1 });
  for (let i = 0; i < 5; i += 1) {
    sphere(exterior, hillMaterial, [4.5, 1.4 + i * 0.12, 2.2], [-10 + i * 5, -0.2, -11.5 - (i % 2)], false, true);
  }

  const trunkMaterial = new THREE.MeshStandardMaterial({ color: 0x66503d, roughness: 0.95 });
  const foliageMaterials = [0x8a5a34, 0xa66b39, 0x756541, 0xb87a42, 0x91633b].map((color) => new THREE.MeshStandardMaterial({ color, roughness: 0.92 }));
  const blossomMaterial = new THREE.MeshStandardMaterial({
    color: blossomStyle === 'catkin' ? 0xb59ad0 : treeStyle === 'clay' ? 0xf3c4d0 : treeStyle === 'facet' ? 0xe9a8c5 : 0xe8b4c2,
    roughness: 0.86,
    transparent: true,
    opacity: 0,
  });
  const pollenMaterial = new THREE.MeshStandardMaterial({ color: 0xf3d27a, roughness: 0.78, transparent: true, opacity: 0 });
  const snowMaterial = new THREE.MeshStandardMaterial({ color: 0xf2f5f3, roughness: 0.95, transparent: true, opacity: 0 });
  const foliageClusters = [];
  const blossomClusters = [];
  const snowClusters = [];

  const treeStyleConfig = {
    original: {
      crown: UNIT_FOLIAGE,
      branch: UNIT_CYLINDER,
      blossomCrown: UNIT_FOLIAGE,
      blossomSpeck: UNIT_LEAF,
      snow: UNIT_LEAF,
      branchCount: 8,
      crownScale: [0.7, 0.6, 0.66],
      blossomCrownScale: [0.46, 0.35, 0.44],
      blossomSpeckSize: [0.045, 0.08],
      snowScale: [0.14, 0.024, 0.058],
      scales: { spring: 0.38, summer: 1.18, autumn: 0.58, winter: 0.035 },
    },
    clay: {
      crown: CLAY_FOLIAGE,
      branch: UNIT_CYLINDER,
      blossomCrown: UNIT_SPHERE,
      blossomSpeck: UNIT_SPHERE,
      snow: UNIT_SPHERE,
      branchCount: 7,
      crownScale: [0.88, 0.78, 0.84],
      blossomCrownScale: [0.2, 0.18, 0.2],
      blossomSpeckSize: [0.06, 0.105],
      snowScale: [0.17, 0.038, 0.075],
      scales: { spring: 0.5, summer: 1.28, autumn: 0.72, winter: 0.03 },
    },
    facet: {
      crown: FACET_FOLIAGE,
      branch: UNIT_BRANCH_FACET,
      blossomCrown: FACET_FOLIAGE,
      blossomSpeck: FACET_LEAF,
      snow: FACET_LEAF,
      branchCount: 8,
      crownScale: [0.62, 1.02, 0.62],
      blossomCrownScale: [0.24, 0.42, 0.24],
      blossomSpeckSize: [0.07, 0.12],
      snowScale: [0.14, 0.028, 0.14],
      scales: { spring: 0.4, summer: 1.04, autumn: 0.64, winter: 0.02 },
    },
  };
  const treeConfig = treeStyleConfig[treeStyle];

  const createTree = (x, z, scale, variant) => {
    const tree = new THREE.Group();
    tree.position.set(x, 0, z);
    tree.scale.setScalar(scale);
    exterior.add(tree);
    let seed = 101 + variant * 79;
    const random = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };
    branchBetween(tree, trunkMaterial, [0, 0, 0], [0.06, 3.2, 0], treeStyle === 'clay' ? 0.16 : 0.13, treeConfig.branch);
    const tips = [];
    const branches = [];
    for (let i = 0; i < treeConfig.branchCount; i += 1) {
      const angle = i * 2.399 + variant;
      const height = 1.65 + (i % 5) * 0.34;
      const radius = 0.46 + (i % 3) * 0.27;
      const start = [0.03, height - 0.86, 0];
      const tip = [Math.cos(angle) * radius, height, Math.sin(angle) * radius * 0.64];
      tips.push(tip);
      branches.push({ start, tip, angle });
      branchBetween(tree, trunkMaterial, start, tip, (treeStyle === 'clay' ? 0.05 : 0.036) + (i % 2) * 0.012, treeConfig.branch);
      if (i % 2 === 0) {
        const fork = [tip[0] + Math.cos(angle + 1.1) * 0.36, height + 0.34, tip[2] + Math.sin(angle + 1.1) * 0.25];
        branchBetween(tree, trunkMaterial, tip, fork, treeStyle === 'clay' ? 0.026 : 0.017, treeConfig.branch);
        tips.push(fork);
      }
      const cluster = addMesh(tree, treeConfig.crown, foliageMaterials[(i + variant) % foliageMaterials.length], tip, treeConfig.crownScale, false, true);
      cluster.rotation.set(i * 0.4, i * 0.8, i * 0.2);
      foliageClusters.push({ mesh: cluster, base: cluster.scale.clone(), phase: i + variant });
      if (treeStyle === 'clay') {
        const mid = addMesh(tree, treeConfig.crown, foliageMaterials[(i + variant + 2) % foliageMaterials.length], [tip[0] * 0.55, height - 0.32, tip[2] * 0.55], [0.64, 0.56, 0.62], false, true);
        mid.rotation.set(i * 0.7, i * 0.5, i * 0.3);
        foliageClusters.push({ mesh: mid, base: mid.scale.clone(), phase: i + variant + 3 });
      }
      if (treeStyle === 'facet') {
        const shard = addMesh(tree, treeConfig.crown, foliageMaterials[(i + variant + 1) % foliageMaterials.length], [tip[0] * 0.72, height + 0.18, tip[2] * 0.72], [0.34, 0.68, 0.34], false, true);
        shard.rotation.set(i * 0.9, i * 0.4, i * 0.6);
        foliageClusters.push({ mesh: shard, base: shard.scale.clone(), phase: i + variant + 5 });
      }
    }

    const dummy = new THREE.Object3D();
    if (blossomStyle === 'default') {
      const blossomCrownCount = treeStyle === 'clay' ? 10 : treeStyle === 'facet' ? 9 : 7;
      const blossomCrowns = new THREE.InstancedMesh(treeConfig.blossomCrown, blossomMaterial, blossomCrownCount);
      for (let i = 0; i < blossomCrownCount; i += 1) {
        const tip = tips[(i * 3 + variant) % tips.length];
        dummy.position.set(tip[0] + (random() - 0.5) * 0.24, tip[1] + 0.06, tip[2] + (random() - 0.5) * 0.2);
        const size = treeStyle === 'clay' ? 0.85 + random() * 0.35 : 0.85 + random() * 0.3;
        dummy.scale.set(treeConfig.blossomCrownScale[0] * size, treeConfig.blossomCrownScale[1] * size, treeConfig.blossomCrownScale[2] * size);
        dummy.rotation.set(random(), random(), random());
        dummy.updateMatrix();
        blossomCrowns.setMatrixAt(i, dummy.matrix);
      }
      blossomCrowns.instanceMatrix.needsUpdate = true;
      blossomCrowns.frustumCulled = false;
      tree.add(blossomCrowns);
      blossomClusters.push({ mesh: blossomCrowns, base: new THREE.Vector3(1, 1, 1) });

      const blossomSpecks = new THREE.InstancedMesh(treeConfig.blossomSpeck, blossomMaterial, 32);
      for (let i = 0; i < 32; i += 1) {
        const branch = branches[i % branches.length];
        const amount = 0.3 + random() * 0.65;
        dummy.position.set(
          THREE.MathUtils.lerp(branch.start[0], branch.tip[0], amount) + (random() - 0.5) * 0.18,
          THREE.MathUtils.lerp(branch.start[1], branch.tip[1], amount) + (random() - 0.5) * 0.16,
          THREE.MathUtils.lerp(branch.start[2], branch.tip[2], amount) + (random() - 0.5) * 0.16,
        );
        const size = THREE.MathUtils.lerp(treeConfig.blossomSpeckSize[0], treeConfig.blossomSpeckSize[1], random());
        dummy.scale.set(size, size * (treeStyle === 'facet' ? 1.5 : 0.85), size);
        dummy.rotation.set(random(), random(), random());
        dummy.updateMatrix();
        blossomSpecks.setMatrixAt(i, dummy.matrix);
      }
      blossomSpecks.instanceMatrix.needsUpdate = true;
      blossomSpecks.frustumCulled = false;
      tree.add(blossomSpecks);
      blossomClusters.push({ mesh: blossomSpecks, base: new THREE.Vector3(1, 1, 1) });
    } else if (blossomStyle === 'petal') {
      const flowerCount = 18;
      const flowers = new THREE.InstancedMesh(FLOWER_GEOMETRY, blossomMaterial, flowerCount);
      const centers = new THREE.InstancedMesh(UNIT_SPHERE, pollenMaterial, flowerCount);
      const centerDummy = new THREE.Object3D();
      for (let i = 0; i < flowerCount; i += 1) {
        const branch = branches[i % branches.length];
        const amount = 0.32 + random() * 0.64;
        dummy.position.set(
          THREE.MathUtils.lerp(branch.start[0], branch.tip[0], amount) + (random() - 0.5) * 0.2,
          THREE.MathUtils.lerp(branch.start[1], branch.tip[1], amount) + (random() - 0.5) * 0.18,
          THREE.MathUtils.lerp(branch.start[2], branch.tip[2], amount) + (random() - 0.5) * 0.18,
        );
        dummy.rotation.set((random() - 0.5) * 1.1, random() * Math.PI * 2, (random() - 0.5) * 1.1);
        const size = 0.72 + random() * 0.55;
        dummy.scale.setScalar(size);
        dummy.updateMatrix();
        flowers.setMatrixAt(i, dummy.matrix);
        centerDummy.position.copy(dummy.position);
        centerDummy.quaternion.copy(dummy.quaternion);
        centerDummy.scale.setScalar(0.038 * size);
        centerDummy.updateMatrix();
        centers.setMatrixAt(i, centerDummy.matrix);
      }
      flowers.instanceMatrix.needsUpdate = true;
      centers.instanceMatrix.needsUpdate = true;
      flowers.frustumCulled = false;
      centers.frustumCulled = false;
      tree.add(flowers, centers);
      blossomClusters.push({ mesh: flowers, base: new THREE.Vector3(1, 1, 1) });
      blossomClusters.push({ mesh: centers, base: new THREE.Vector3(1, 1, 1) });
    } else {
      const catkinCount = 16;
      const catkins = new THREE.InstancedMesh(CATKIN_GEOMETRY, blossomMaterial, catkinCount);
      for (let i = 0; i < catkinCount; i += 1) {
        const branch = branches[i % branches.length];
        const amount = 0.38 + random() * 0.58;
        dummy.position.set(
          THREE.MathUtils.lerp(branch.start[0], branch.tip[0], amount) + (random() - 0.5) * 0.16,
          THREE.MathUtils.lerp(branch.start[1], branch.tip[1], amount) + 0.02,
          THREE.MathUtils.lerp(branch.start[2], branch.tip[2], amount) + (random() - 0.5) * 0.16,
        );
        dummy.rotation.set((random() - 0.5) * 0.25, random() * Math.PI * 2, (random() - 0.5) * 0.38);
        dummy.scale.setScalar(0.78 + random() * 0.5);
        dummy.updateMatrix();
        catkins.setMatrixAt(i, dummy.matrix);
      }
      catkins.instanceMatrix.needsUpdate = true;
      catkins.frustumCulled = false;
      tree.add(catkins);
      blossomClusters.push({ mesh: catkins, base: new THREE.Vector3(1, 1, 1) });
    }

    const branchSnow = new THREE.InstancedMesh(treeConfig.snow, snowMaterial, 22);
    for (let i = 0; i < 22; i += 1) {
      const branch = branches[i % branches.length];
      const amount = 0.2 + (i % 4) * 0.21 + random() * 0.06;
      const skipped = (i + variant) % 5 === 0;
      dummy.position.set(
        THREE.MathUtils.lerp(branch.start[0], branch.tip[0], amount),
        THREE.MathUtils.lerp(branch.start[1], branch.tip[1], amount) + (treeStyle === 'clay' ? 0.06 : 0.052),
        THREE.MathUtils.lerp(branch.start[2], branch.tip[2], amount),
      );
      const size = skipped ? 0 : 0.85 + random() * 0.35;
      dummy.scale.set(treeConfig.snowScale[0] * size, treeConfig.snowScale[1] * size, treeConfig.snowScale[2] * size);
      dummy.rotation.set(0, branch.angle + (treeStyle === 'facet' ? Math.PI / 4 : 0), treeStyle === 'facet' ? 0.18 : 0);
      dummy.updateMatrix();
      branchSnow.setMatrixAt(i, dummy.matrix);
    }
    branchSnow.instanceMatrix.needsUpdate = true;
    branchSnow.frustumCulled = false;
    tree.add(branchSnow);
    snowClusters.push({ mesh: branchSnow, base: new THREE.Vector3(1, 1, 1) });
  };
  createTree(-5.8, -7.3, 1.18, 0);
  createTree(-3.9, -8.4, 1.02, 1);
  createTree(-1.9, -7.8, 1.22, 2);
  createTree(0.4, -8.8, 1.08, 3);
  createTree(2.5, -7.5, 1.25, 4);
  createTree(4.6, -8.5, 1.1, 5);
  createTree(6.2, -7.2, 1.28, 6);

  const bushMaterial = new THREE.MeshStandardMaterial({ color: 0x6f7f50, roughness: 1 });
  for (let i = 0; i < 12; i += 1) {
    const bushScale = treeStyle === 'clay' ? [0.78, 0.48, 0.62] : treeStyle === 'facet' ? [0.62, 0.58, 0.62] : [0.7, 0.42, 0.55];
    const bush = addMesh(exterior, treeConfig.crown, bushMaterial, [-7 + i * 1.25, 0.15 + (i % 3) * 0.08, -5.8 - (i % 2) * 0.5], bushScale, false, true);
    bush.rotation.y = i;
    foliageClusters.push({ mesh: bush, base: bush.scale.clone(), phase: i + 20 });
  }

  const snowPositions = [];
  for (let i = 0; i < 340; i += 1) snowPositions.push((starRandom() - 0.5) * 17, starRandom() * 8, -4.5 - starRandom() * 8);
  const snowGeometry = new THREE.BufferGeometry();
  snowGeometry.setAttribute('position', new THREE.Float32BufferAttribute(snowPositions, 3));
  const snowParticleMaterial = new THREE.PointsMaterial({ color: 0xffffff, size: 0.035, transparent: true, opacity: 0, depthWrite: false });
  const snowParticles = new THREE.Points(snowGeometry, snowParticleMaterial);
  exterior.add(snowParticles);

  // Soft volumetric shafts through the actual window opening.
  const beamMaterial = new THREE.MeshBasicMaterial({
    map: makeBeamTexture(),
    color: 0xffd49a,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const beamGeometry = new THREE.BufferGeometry();
  beamGeometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(24 * 3), 3));
  beamGeometry.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(24 * 2), 2));
  const beamMesh = new THREE.Mesh(beamGeometry, beamMaterial);
  beamMesh.frustumCulled = false;
  beamMesh.renderOrder = 3;
  root.add(beamMesh);

  const dustPositions = [];
  for (let i = 0; i < 130; i += 1) dustPositions.push(-2 + starRandom() * 3.4, 0.3 + starRandom() * 3.4, -3.2 + starRandom() * 6.2);
  const dustGeometry = new THREE.BufferGeometry();
  dustGeometry.setAttribute('position', new THREE.Float32BufferAttribute(dustPositions, 3));
  const dustMaterial = new THREE.PointsMaterial({ color: 0xffe4b5, size: 0.018, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
  const dust = new THREE.Points(dustGeometry, dustMaterial);
  root.add(dust);

  const windowCorners = [
    new THREE.Vector3(-2.12, 1.32, -3.6),
    new THREE.Vector3(1.42, 1.32, -3.6),
    new THREE.Vector3(1.42, 3.86, -3.6),
    new THREE.Vector3(-2.12, 3.86, -3.6),
  ];
  const beamPositions = beamGeometry.attributes.position;
  const beamUvs = beamGeometry.attributes.uv;
  let uvCursor = 0;
  for (let i = 0; i < 24; i += 1) {
    const u = i % 6 === 0 || i % 6 === 3 || i % 6 === 5 ? 0 : 1;
    const v = i % 6 === 0 || i % 6 === 1 || i % 6 === 3 ? 0 : 1;
    beamUvs.setXY(uvCursor, u, v);
    uvCursor += 1;
  }

  const sunPatchMaterial = new THREE.MeshBasicMaterial({
    map: makeSunPatchTexture(),
    color: 0xffd39a,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
  const sunPatchGeometry = new THREE.BufferGeometry();
  sunPatchGeometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(18 * 3), 3));
  sunPatchGeometry.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(18 * 2), 2));
  const sunPatch = new THREE.Mesh(sunPatchGeometry, sunPatchMaterial);
  sunPatch.frustumCulled = false;
  sunPatch.renderOrder = 1;
  root.add(sunPatch);

  const ceilingGlowMaterial = new THREE.MeshBasicMaterial({
    map: makeSunPatchTexture(),
    color: 0xffd8a0,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
  const ceilingGlow = addMesh(root, new THREE.PlaneGeometry(3.8, 2.7), ceilingGlowMaterial, [-0.35, 4.93, -1.25], [1, 1, 1], false, false);
  ceilingGlow.rotation.x = Math.PI / 2;
  ceilingGlow.renderOrder = 2;

  const clipPolygon = (polygon, axis, bound, keepGreater) => {
    const result = [];
    for (let i = 0; i < polygon.length; i += 1) {
      const current = polygon[i];
      const previous = polygon[(i + polygon.length - 1) % polygon.length];
      const currentInside = keepGreater ? current[axis] >= bound : current[axis] <= bound;
      const previousInside = keepGreater ? previous[axis] >= bound : previous[axis] <= bound;
      if (currentInside !== previousInside) {
        const amount = (bound - previous[axis]) / (current[axis] - previous[axis]);
        result.push({
          x: THREE.MathUtils.lerp(previous.x, current.x, amount),
          z: THREE.MathUtils.lerp(previous.z, current.z, amount),
          u: THREE.MathUtils.lerp(previous.u, current.u, amount),
          v: THREE.MathUtils.lerp(previous.v, current.v, amount),
        });
      }
      if (currentInside) result.push(current);
    }
    return result;
  };

  const updateSunPatch = (sunVector, daylight) => {
    const visible = sunVector.y > 0.025 && sunVector.z < -0.025;
    sunPatch.visible = visible;
    if (!visible) return;
    let polygon = windowCorners.map((corner, index) => {
      const distance = (corner.y - 0.028) / sunVector.y;
      return {
        x: corner.x - sunVector.x * distance,
        z: corner.z - sunVector.z * distance,
        u: index === 0 || index === 3 ? 0 : 1,
        v: index < 2 ? 0 : 1,
      };
    });
    polygon = clipPolygon(polygon, 'x', -4.36, true);
    polygon = clipPolygon(polygon, 'x', 4.36, false);
    polygon = clipPolygon(polygon, 'z', -3.58, true);
    polygon = clipPolygon(polygon, 'z', 3.72, false);
    if (polygon.length < 3) {
      sunPatch.visible = false;
      return;
    }
    const positions = sunPatchGeometry.attributes.position;
    const uvs = sunPatchGeometry.attributes.uv;
    let cursor = 0;
    for (let i = 1; i < polygon.length - 1; i += 1) {
      for (const point of [polygon[0], polygon[i], polygon[i + 1]]) {
        positions.setXYZ(cursor, point.x, 0.028, point.z);
        uvs.setXY(cursor, point.u, point.v);
        cursor += 1;
      }
    }
    positions.needsUpdate = true;
    uvs.needsUpdate = true;
    sunPatchGeometry.setDrawRange(0, cursor);
    sunPatchMaterial.opacity = daylight * Math.min(0.62, 0.3 + -sunVector.z * 0.52);
  };

  const updateBeam = (sunVector, daylight) => {
    const visible = sunVector.y > 0.015 && sunVector.z < -0.035;
    beamMesh.visible = visible;
    ceilingGlow.visible = ceiling.visible;
    ceilingGlow.position.x = -0.35 + sunVector.x * 0.55;
    ceilingGlow.position.z = -1.25 + sunVector.z * 0.35;
    ceilingGlowMaterial.opacity = daylight * THREE.MathUtils.smoothstep(sunVector.y, 0.05, 0.55) * 0.22;
    updateSunPatch(sunVector, daylight);
    if (!visible) return;
    const ends = windowCorners.map((corner) => {
      const floorTime = (corner.y - 0.03) / Math.max(sunVector.y, 0.06);
      const frontTime = (3.75 - corner.z) / Math.max(sunVector.z, 0.06);
      const distance = Math.min(floorTime, frontTime, 13);
      return corner.clone().addScaledVector(sunVector, -distance);
    });
    let cursor = 0;
    const push = (point, u, v) => {
      beamPositions.setXYZ(cursor, point.x, point.y, point.z);
      cursor += 1;
    };
    for (let side = 0; side < 4; side += 1) {
      const next = (side + 1) % 4;
      push(windowCorners[side], 0, 0);
      push(ends[side], 0, 1);
      push(windowCorners[next], 1, 0);
      push(windowCorners[next], 1, 0);
      push(ends[side], 0, 1);
      push(ends[next], 1, 1);
    }
    beamPositions.needsUpdate = true;
    beamMaterial.opacity = daylight * Math.min(0.17, Math.max(0, -sunVector.z) * 0.3);
  };

  const palette = {
    spring: { foliage: 0x7f9d62, ground: 0x91a17a, skyTop: 0x9fc6d9, skyBottom: 0xf6d9c7, blossom: 1, blossomScale: 0.9, snow: 0, foliageScale: 0.38, flowers: 0xe5a0b2 },
    summer: { foliage: 0x4f7d45, ground: 0x6f8d55, skyTop: 0x78b7dc, skyBottom: 0xe7f1dc, blossom: 0, blossomScale: 0.45, snow: 0, foliageScale: 1.18, flowers: 0xf0d47b },
    autumn: { foliage: 0xb86a36, ground: 0x8c7652, skyTop: 0x91b7c9, skyBottom: 0xf4c58e, blossom: 0, blossomScale: 0.45, snow: 0, foliageScale: 0.58, flowers: 0xd99a62 },
    winter: { foliage: 0x6f7d78, ground: 0xd9e2e4, skyTop: 0x8faec5, skyBottom: 0xdbe8ef, blossom: 0, blossomScale: 0.45, snow: 1, foliageScale: 0.035, flowers: 0xf1f0e7 },
  };
  const currentVisual = {
    foliage: new THREE.Color(palette.autumn.foliage),
    ground: new THREE.Color(palette.autumn.ground),
    skyTop: new THREE.Color(palette.autumn.skyTop),
    skyBottom: new THREE.Color(palette.autumn.skyBottom),
    flowers: new THREE.Color(palette.autumn.flowers),
    blossom: 0,
    blossomScale: palette.autumn.blossomScale,
    snow: 0,
    foliageScale: treeConfig.scales.autumn,
  };

  const furnitureMaterials = {
    bench: benchFabricMaterial,
    pillowA: pillowAMaterial,
    pillowB: pillowBMaterial,
    rug: rugMaterial,
  };
  const furnitureDefaults = { bench: 0x58738c, pillowA: 0xc69b52, pillowB: 0x58738c, rug: 0xb98256 };
  const furnitureColorOptions = {
    bench: [0x58738c, 0x7d8b6a, 0xb06f55, 0x6f627f],
    pillowA: [0xc69b52, 0xd99a8f, 0x8fa38b, 0x9b7d9e],
    pillowB: [0x58738c, 0x8b5e4f, 0x6f7f6a, 0xb88b5d],
    rug: [0xb98256, 0x8c7652, 0x6f7f6a, 0x7a7080],
  };
  const furnitureSeasonPalettes = {
    spring: { bench: 0x8fa38b, pillowA: 0xd99a8f, pillowB: 0xe0c7a1, rug: 0xb98256 },
    summer: { bench: 0x6f8d75, pillowA: 0xe0c36a, pillowB: 0x9bb7c4, rug: 0x8c7652 },
    autumn: { bench: 0x58738c, pillowA: 0xc69b52, pillowB: 0x8b5e4f, rug: 0xb98256 },
    winter: { bench: 0x6f627f, pillowA: 0xd8d2c4, pillowB: 0x8fa5b8, rug: 0x7a7080 },
  };
  let currentSeason = 'autumn';
  let seasonalFurniture = false;

  const getFurnitureColors = () => Object.fromEntries(
    Object.entries(furnitureMaterials).map(([key, material]) => [key, `#${material.color.getHexString()}`]),
  );
  const setFurnitureColor = (target, color) => {
    if (!furnitureMaterials[target]) return getFurnitureColors();
    furnitureMaterials[target].color.set(color);
    return getFurnitureColors();
  };
  const applySeasonalFurniture = () => {
    if (!seasonalFurniture) return;
    const colors = furnitureSeasonPalettes[currentSeason];
    Object.entries(furnitureMaterials).forEach(([key, material]) => material.color.set(colors[key]));
  };
  const randomizeFurniture = () => {
    Object.entries(furnitureColorOptions).forEach(([key, options]) => {
      furnitureMaterials[key].color.set(options[Math.floor(Math.random() * options.length)]);
    });
    return getFurnitureColors();
  };
  const resetFurniture = () => {
    Object.entries(furnitureMaterials).forEach(([key, material]) => material.color.set(furnitureDefaults[key]));
    return getFurnitureColors();
  };
  const setSeasonalFurniture = (enabled) => {
    seasonalFurniture = Boolean(enabled);
    applySeasonalFurniture();
    return { enabled: seasonalFurniture, colors: getFurnitureColors() };
  };

  const updateSeason = (season, delta) => {
    currentSeason = season;
    const target = palette[season];
    const blend = 1 - Math.exp(-delta * 3.2);
    currentVisual.foliage.lerp(new THREE.Color(target.foliage), blend);
    currentVisual.ground.lerp(new THREE.Color(target.ground), blend);
    currentVisual.skyTop.lerp(new THREE.Color(target.skyTop), blend);
    currentVisual.skyBottom.lerp(new THREE.Color(target.skyBottom), blend);
    currentVisual.flowers.lerp(new THREE.Color(target.flowers), blend);
    currentVisual.blossom = THREE.MathUtils.lerp(currentVisual.blossom, target.blossom, blend);
    currentVisual.blossomScale = THREE.MathUtils.lerp(currentVisual.blossomScale, target.blossomScale, blend);
    currentVisual.snow = THREE.MathUtils.lerp(currentVisual.snow, target.snow, blend);
    currentVisual.foliageScale = THREE.MathUtils.lerp(currentVisual.foliageScale, treeConfig.scales[season], blend);
    foliageMaterials.forEach((material, index) => {
      material.color.copy(currentVisual.foliage).offsetHSL((index - 2) * 0.008, (index - 2) * 0.015, (index - 2) * 0.025);
      if (treeStyle === 'clay') material.color.offsetHSL(0, -0.035, 0.035);
      if (treeStyle === 'facet') material.color.offsetHSL(0, 0.035, -0.012);
    });
    outsideGroundMaterial.color.copy(currentVisual.ground);
    hillMaterial.color.copy(currentVisual.ground).multiplyScalar(0.86);
    bushMaterial.color.copy(currentVisual.foliage).multiplyScalar(0.82);
    blossomMaterial.opacity = currentVisual.blossom;
    pollenMaterial.opacity = currentVisual.blossom;
    snowMaterial.opacity = currentVisual.snow;
    snowParticleMaterial.opacity = currentVisual.snow * 0.85;
    flowerMaterials.forEach((material) => material.color.copy(currentVisual.flowers));
    applySeasonalFurniture();
    foliageClusters.forEach(({ mesh, base, phase }) => {
      const sway = 1 + Math.sin(phase * 2.1) * 0.035;
      const autumnBase = treeStyle === 'clay' ? 0.84 : treeStyle === 'facet' ? 0.64 : 0.72;
      const autumnGap = season === 'autumn' ? autumnBase + (1 - autumnBase) * (0.5 + 0.5 * Math.sin(phase * 1.7)) : 1;
      const scale = currentVisual.foliageScale * sway * autumnGap;
      mesh.scale.set(base.x * scale, base.y * scale, base.z * scale);
      mesh.visible = currentVisual.foliageScale > 0.07;
    });
    blossomClusters.forEach(({ mesh, base }) => {
      mesh.scale.copy(base).multiplyScalar(currentVisual.blossomScale);
      mesh.visible = currentVisual.blossom > 0.01;
    });
    snowClusters.forEach(({ mesh, base }) => {
      mesh.scale.copy(base);
      mesh.visible = currentVisual.snow > 0.01;
    });
  };

  const updateSky = (sunVector, night) => {
    skyUniforms.uTop.value.copy(currentVisual.skyTop).lerp(new THREE.Color(0x101a30), night);
    skyUniforms.uBottom.value.copy(currentVisual.skyBottom).lerp(new THREE.Color(0x39445c), night);
    skyUniforms.uSunUv.value.set(0.5 + sunVector.x * 0.52, 0.48 + sunVector.y * 0.48);
    skyUniforms.uNight.value = night;
    starMaterial.opacity = Math.max(0, night - 0.25) * 0.9;
  };

  const updateLamp = (night) => {
    lampLight.intensity = night * 7;
    lanternMaterial.emissiveIntensity = 0.25 + night * 2.2;
  };

  const updateParticles = (delta, elapsed, daylight) => {
    curtainUniforms.uTime.value = elapsed;
    dustMaterial.opacity = daylight * 0.38;
    dust.rotation.y = Math.sin(elapsed * 0.08) * 0.025;
    const positions = dustGeometry.attributes.position;
    for (let i = 0; i < positions.count; i += 1) {
      let y = positions.getY(i) + delta * (0.018 + (i % 7) * 0.002);
      if (y > 3.9) y = 0.25;
      positions.setY(i, y);
    }
    positions.needsUpdate = true;
    if (snowParticleMaterial.opacity > 0.01) {
      const snow = snowGeometry.attributes.position;
      for (let i = 0; i < snow.count; i += 1) {
        let y = snow.getY(i) - delta * (0.22 + (i % 5) * 0.04);
        let x = snow.getX(i) + Math.sin(elapsed * 0.5 + i) * delta * 0.035;
        if (y < 0) y = 8;
        if (x > 8.5) x = -8.5;
        snow.setXY(i, x, y);
      }
      snow.needsUpdate = true;
    }
  };

  // Ground every floor-standing furniture group by its actual world-space bounds.
  // This avoids origin/center-vs-bottom mismatches that make benches or cabinets float.
  for (const furniture of [bench, table, basket, cabinet, lanternTable]) {
    furniture.updateWorldMatrix(true, true);
    const bounds = new THREE.Box3().setFromObject(furniture);
    furniture.position.y -= bounds.min.y;
    furniture.updateWorldMatrix(true, true);
  }

  // Seat pillows independently on the bench cushion instead of trusting their
  // original center positions. Rotated pillows use their true bounding-box bottom.
  bench.updateWorldMatrix(true, true);
  const seatTop = new THREE.Box3().setFromObject(benchSeat).max.y;
  for (const pillow of [pillowA, pillowB]) {
    pillow.updateWorldMatrix(true, false);
    const pillowBounds = new THREE.Box3().setFromObject(pillow);
    pillow.position.y += seatTop - pillowBounds.min.y;
    pillow.updateWorldMatrix(true, false);
  }

  // Movable furniture registry. Home transforms are captured after grounding so
  // reset always returns to the physically aligned pose.
  const furnitureRegistry = new Map([
    ['bench', { group: bench, name: '窗边长凳', shadow: benchShadow }],
    ['table', { group: table, name: '茶桌', shadow: tableShadow }],
    ['basket', { group: basket, name: '编织篮', shadow: basketShadow }],
    ['cabinet', { group: cabinet, name: '木柜', shadow: cabinetShadow }],
    ['lantern', { group: lanternTable, name: '纸灯桌', shadow: lanternShadow }],
  ]);
  furnitureRegistry.forEach((item, key) => {
    item.group.userData.furnitureKey = key;
    item.group.updateWorldMatrix(true, true);
    item.homePosition = item.group.position.clone();
    item.homeRotation = item.group.rotation.clone();
    item.shadowOffset = item.shadow.position.clone().sub(item.group.position);
    item.stored = false;
  });

  const dynamicMeshes = new Set([
    beamMesh,
    ...foliageClusters.map(({ mesh }) => mesh),
    ...blossomClusters.map(({ mesh }) => mesh),
    ...snowClusters.map(({ mesh }) => mesh),
  ]);

  // Batch inside each movable furniture group in local space. This keeps the
  // detailed geometry while preserving the group transform for drag/storage.
  const batchFurnitureGroup = (group) => {
    group.updateWorldMatrix(true, true);
    const inverse = group.matrixWorld.clone().invert();
    const batches = new Map();
    group.traverse((object) => {
      if (!object.isMesh || dynamicMeshes.has(object)) return;
      if (Array.isArray(object.material) || object.material.transparent || object.material.isShaderMaterial) return;
      const key = `${object.material.uuid}:${object.castShadow}:${object.receiveShadow}:${object.renderOrder}`;
      if (!batches.has(key)) batches.set(key, []);
      batches.get(key).push(object);
    });
    batches.forEach((meshes) => {
      if (meshes.length < 2) return;
      const geometries = meshes.map((mesh) => {
        const geometry = mesh.geometry.clone();
        geometry.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inverse, mesh.matrixWorld));
        return geometry.index ? geometry.toNonIndexed() : geometry;
      });
      const mergedGeometry = mergeGeometries(geometries, false);
      geometries.forEach((geometry) => geometry.dispose());
      if (!mergedGeometry) return;
      const mergedMesh = new THREE.Mesh(mergedGeometry, meshes[0].material);
      mergedMesh.castShadow = meshes[0].castShadow;
      mergedMesh.receiveShadow = meshes[0].receiveShadow;
      mergedMesh.renderOrder = meshes[0].renderOrder;
      mergedMesh.name = 'movable-furniture-batch';
      group.add(mergedMesh);
      meshes.forEach((mesh) => mesh.removeFromParent());
    });
  };
  furnitureRegistry.forEach(({ group }) => batchFurnitureGroup(group));

  root.updateMatrixWorld(true);
  const batches = new Map();
  const movableFurnitureGroups = new Set([...furnitureRegistry.values()].map(({ group }) => group));
  root.traverse((object) => {
    if (!object.isMesh || dynamicMeshes.has(object)) return;
    let ancestor = object.parent;
    while (ancestor) {
      if (movableFurnitureGroups.has(ancestor)) return;
      ancestor = ancestor.parent;
    }
    if (Array.isArray(object.material) || object.material.transparent || object.material.isShaderMaterial) return;
    const key = `${object.material.uuid}:${object.castShadow}:${object.receiveShadow}:${object.renderOrder}`;
    if (!batches.has(key)) batches.set(key, []);
    batches.get(key).push(object);
  });
  batches.forEach((meshes) => {
    if (meshes.length < 2) return;
    const geometries = meshes.map((mesh) => {
      const geometry = mesh.geometry.clone();
      geometry.applyMatrix4(mesh.matrixWorld);
      return geometry.index ? geometry.toNonIndexed() : geometry;
    });
    const mergedGeometry = mergeGeometries(geometries, false);
    geometries.forEach((geometry) => geometry.dispose());
    if (!mergedGeometry) return;
    const mergedMesh = new THREE.Mesh(mergedGeometry, meshes[0].material);
    mergedMesh.castShadow = meshes[0].castShadow;
    mergedMesh.receiveShadow = meshes[0].receiveShadow;
    mergedMesh.renderOrder = meshes[0].renderOrder;
    mergedMesh.name = 'static-furniture-batch';
    root.add(mergedMesh);
    meshes.forEach((mesh) => mesh.removeFromParent());
  });

  const getSunPatchState = () => {
    const count = Number.isFinite(sunPatchGeometry.drawRange.count) ? sunPatchGeometry.drawRange.count : 0;
    const positions = sunPatchGeometry.attributes.position;
    let x = 0;
    let z = 0;
    for (let i = 0; i < count; i += 1) {
      x += positions.getX(i);
      z += positions.getZ(i);
    }
    return {
      visible: sunPatch.visible,
      opacity: sunPatchMaterial.opacity,
      vertexCount: count,
      centroid: count ? [x / count, z / count] : null,
    };
  };

  const setCeilingVisible = (visible) => {
    ceiling.visible = Boolean(visible);
    ceilingGlow.visible = Boolean(visible);
  };
  let selectedFurnitureKey = null;
  let selectionHelper = null;
  const updateSelectionHelper = () => {
    if (!selectionHelper) return;
    const item = furnitureRegistry.get(selectedFurnitureKey);
    selectionHelper.visible = Boolean(item && !item.stored && item.group.visible);
    if (selectionHelper.visible) selectionHelper.update();
  };
  const selectFurniture = (key) => {
    if (key && !furnitureRegistry.has(key)) return getFurnitureItems();
    selectedFurnitureKey = key || null;
    if (selectionHelper) {
      selectionHelper.removeFromParent();
      selectionHelper.geometry.dispose();
      selectionHelper.material.dispose();
      selectionHelper = null;
    }
    if (selectedFurnitureKey) {
      const { group } = furnitureRegistry.get(selectedFurnitureKey);
      selectionHelper = new THREE.BoxHelper(group, 0xffd18a);
      selectionHelper.material.depthTest = false;
      selectionHelper.material.transparent = true;
      selectionHelper.material.opacity = 0.9;
      selectionHelper.renderOrder = 20;
      root.add(selectionHelper);
      updateSelectionHelper();
    }
    return getFurnitureItems();
  };
  const getFurnitureTransform = (key) => {
    const item = furnitureRegistry.get(key);
    if (!item) return null;
    return {
      position: item.group.position.toArray(),
      rotation: item.group.rotation.y,
      stored: item.stored,
      visible: item.group.visible,
    };
  };
  const getFurnitureItems = () => [...furnitureRegistry.entries()].map(([key, item]) => ({
    key,
    name: item.name,
    stored: item.stored,
    selected: key === selectedFurnitureKey,
    ...getFurnitureTransform(key),
  }));
  const syncFurnitureShadow = (item) => {
    item.shadow.position.x = item.group.position.x + item.shadowOffset.x;
    item.shadow.position.z = item.group.position.z + item.shadowOffset.z;
  };
  const getFurnitureBounds = (item, padding = 0) => {
    item.group.updateWorldMatrix(true, true);
    const bounds = new THREE.Box3().setFromObject(item.group);
    if (padding > 0) bounds.expandByScalar(padding);
    return bounds;
  };
  const staticObstacles = [
    new THREE.Box3(new THREE.Vector3(-3.32, 1.16, -3.32), new THREE.Vector3(-2.18, 4.32, -3.08)),
    new THREE.Box3(new THREE.Vector3(1.48, 1.16, -3.32), new THREE.Vector3(2.55, 4.32, -3.08)),
    new THREE.Box3(new THREE.Vector3(-2.5, 1.08, -3.84), new THREE.Vector3(1.8, 1.24, -3.26)),
    new THREE.Box3(new THREE.Vector3(-4.46, 2.76, -2.4), new THREE.Vector3(-3.98, 2.9, -0.1)),
  ];
  const collidesWithStaticObstacles = (bounds, padding = 0.02) => {
    const expanded = bounds.clone().expandByScalar(padding);
    return staticObstacles.some((obstacle) => expanded.intersectsBox(obstacle));
  };
  const collidesWithFurniture = (key, bounds, padding = 0.06) => {
    for (const [otherKey, other] of furnitureRegistry) {
      if (otherKey === key || other.stored || !other.group.visible) continue;
      const otherBounds = getFurnitureBounds(other, padding);
      if (
        bounds.min.x < otherBounds.max.x &&
        bounds.max.x > otherBounds.min.x &&
        bounds.min.z < otherBounds.max.z &&
        bounds.max.z > otherBounds.min.z
      ) return true;
    }
    return false;
  };
  const clampFurnitureToRoom = (item) => {
    const bounds = getFurnitureBounds(item);
    let dx = 0;
    let dz = 0;
    if (bounds.min.x < -4.15) dx += -4.15 - bounds.min.x;
    if (bounds.max.x > 4.15) dx -= bounds.max.x - 4.15;
    if (bounds.min.z < -3.25) dz += -3.25 - bounds.min.z;
    if (bounds.max.z > 3.1) dz -= bounds.max.z - 3.1;
    item.group.position.x += dx;
    item.group.position.z += dz;
    item.group.updateWorldMatrix(true, true);
  };
  const setFurnitureStored = (key, stored) => {
    const item = furnitureRegistry.get(key);
    if (!item) return getFurnitureItems();
    item.stored = Boolean(stored);
    item.group.visible = !item.stored;
    item.shadow.visible = !item.stored;
    updateSelectionHelper();
    return getFurnitureItems();
  };
  const moveFurniture = (key, x, z) => {
    const item = furnitureRegistry.get(key);
    if (!item || item.stored) return getFurnitureTransform(key);
    const bounds = getFurnitureBounds(item);
    let dx = x - item.group.position.x;
    let dz = z - item.group.position.z;
    if (bounds.min.x + dx < -4.15) dx += -4.15 - (bounds.min.x + dx);
    if (bounds.max.x + dx > 4.15) dx -= bounds.max.x + dx - 4.15;
    if (bounds.min.z + dz < -3.25) dz += -3.25 - (bounds.min.z + dz);
    if (bounds.max.z + dz > 3.1) dz -= bounds.max.z + dz - 3.1;
    const proposed = bounds.clone().translate(new THREE.Vector3(dx, 0, dz));
    if (!collidesWithFurniture(key, proposed) && !collidesWithStaticObstacles(proposed)) {
      item.group.position.x += dx;
      item.group.position.z += dz;
    } else {
      const proposedX = bounds.clone().translate(new THREE.Vector3(dx, 0, 0));
      const proposedZ = bounds.clone().translate(new THREE.Vector3(0, 0, dz));
      const xValid = !collidesWithFurniture(key, proposedX) && !collidesWithStaticObstacles(proposedX);
      const zValid = !collidesWithFurniture(key, proposedZ) && !collidesWithStaticObstacles(proposedZ);
      if (xValid && (!zValid || Math.abs(dx) >= Math.abs(dz))) {
        item.group.position.x += dx;
      } else if (zValid) {
        item.group.position.z += dz;
      }
    }
    item.group.updateWorldMatrix(true, true);
    syncFurnitureShadow(item);
    updateSelectionHelper();
    return getFurnitureTransform(key);
  };
  const rotateFurniture = (key, delta = Math.PI / 4) => {
    const item = furnitureRegistry.get(key);
    if (!item || item.stored) return getFurnitureTransform(key);
    const previousPosition = item.group.position.clone();
    const previousRotation = item.group.rotation.clone();
    const centerBefore = getFurnitureBounds(item).getCenter(new THREE.Vector3());
    item.group.rotation.y += delta;
    item.group.updateWorldMatrix(true, true);
    const centerAfter = getFurnitureBounds(item).getCenter(new THREE.Vector3());
    item.group.position.x += centerBefore.x - centerAfter.x;
    item.group.position.z += centerBefore.z - centerAfter.z;
    clampFurnitureToRoom(item);
    const rotatedBounds = getFurnitureBounds(item);
    if (collidesWithFurniture(key, rotatedBounds) || collidesWithStaticObstacles(rotatedBounds)) {
      item.group.position.copy(previousPosition);
      item.group.rotation.copy(previousRotation);
      item.group.updateWorldMatrix(true, true);
    }
    syncFurnitureShadow(item);
    updateSelectionHelper();
    return getFurnitureTransform(key);
  };
  const resetFurnitureTransform = (key) => {
    const item = furnitureRegistry.get(key);
    if (!item) return getFurnitureTransform(key);
    item.group.position.copy(item.homePosition);
    item.group.rotation.copy(item.homeRotation);
    item.stored = false;
    item.group.visible = true;
    item.shadow.visible = true;
    item.group.updateWorldMatrix(true, true);
    syncFurnitureShadow(item);
    updateSelectionHelper();
    return getFurnitureTransform(key);
  };
  const setAllFurnitureStored = (stored) => {
    furnitureRegistry.forEach((item) => {
      item.stored = Boolean(stored);
      item.group.visible = !item.stored;
      item.shadow.visible = !item.stored;
    });
    updateSelectionHelper();
    return getFurnitureItems();
  };
  const randomizeFurnitureLayout = () => {
    const rotatable = new Set(['bench', 'table', 'basket']);
    furnitureRegistry.forEach((item) => {
      item.group.position.copy(item.homePosition);
      item.group.rotation.copy(item.homeRotation);
      item.stored = false;
      item.group.visible = true;
      item.shadow.visible = true;
      item.group.updateWorldMatrix(true, true);
    });
    furnitureRegistry.forEach((item, key) => {
      const fallbackPosition = item.group.position.clone();
      const fallbackRotation = item.group.rotation.clone();
      for (let attempt = 0; attempt < 36; attempt += 1) {
        item.group.position.copy(item.homePosition);
        item.group.position.x += (Math.random() - 0.5) * 1.1;
        item.group.position.z += (Math.random() - 0.5) * 1.1;
        item.group.rotation.copy(item.homeRotation);
        if (rotatable.has(key)) item.group.rotation.y += Math.floor(Math.random() * 4) * Math.PI / 2;
        item.group.updateWorldMatrix(true, true);
        clampFurnitureToRoom(item);
        const candidateBounds = getFurnitureBounds(item);
        if (!collidesWithFurniture(key, candidateBounds) && !collidesWithStaticObstacles(candidateBounds)) break;
        item.group.position.copy(fallbackPosition);
        item.group.rotation.copy(fallbackRotation);
        item.group.updateWorldMatrix(true, true);
      }
      syncFurnitureShadow(item);
    });
    const hasCollision = [...furnitureRegistry.entries()].some(([key, item]) => {
      const bounds = getFurnitureBounds(item);
      return collidesWithFurniture(key, bounds) || collidesWithStaticObstacles(bounds);
    });
    if (hasCollision) {
      furnitureRegistry.forEach((item) => {
        item.group.position.copy(item.homePosition);
        item.group.rotation.copy(item.homeRotation);
        item.group.updateWorldMatrix(true, true);
        syncFurnitureShadow(item);
      });
    }
    updateSelectionHelper();
    return getFurnitureItems();
  };

  return {
    root,
    treeStyle,
    blossomStyle,
    setCeilingVisible,
    getCeilingVisible: () => ceiling.visible,
    setFurnitureColor,
    randomizeFurniture,
    resetFurniture,
    setSeasonalFurniture,
    getFurnitureColors,
    isSeasonalFurniture: () => seasonalFurniture,
    getFurnitureItems,
    selectFurniture,
    getFurnitureTransform,
    getFurnitureBounds: (key) => {
      const item = furnitureRegistry.get(key);
      if (!item) return null;
      const bounds = getFurnitureBounds(item);
      return { min: bounds.min.toArray(), max: bounds.max.toArray() };
    },
    setFurnitureStored,
    moveFurniture,
    rotateFurniture,
    resetFurnitureTransform,
    setAllFurnitureStored,
    randomizeFurnitureLayout,
    updateBeam,
    updateSeason,
    updateSky,
    updateLamp,
    updateParticles,
    getSunPatchState,
    getSkyColors: () => ({ top: skyUniforms.uTop.value.clone(), bottom: skyUniforms.uBottom.value.clone() }),
    objectCount: root.getObjectsByProperty('isMesh', true).length,
  };
}
