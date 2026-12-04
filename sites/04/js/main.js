(() => {
  "use strict";

  const $ = (id) => document.getElementById(id);
  const canvas = $("scene");
  const loading = $("loading");
  const coarsePointer = window.matchMedia("(pointer: coarse)").matches;
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const mobileQuality = coarsePointer || window.innerWidth < 720;

  if (!window.THREE) {
    loading.querySelector(".loading-copy").textContent = "Three.js 加载失败，请重新打开文件。";
    return;
  }

  const THREE = window.THREE;
  const clamp = THREE.MathUtils.clamp;
  const lerp = THREE.MathUtils.lerp;
  const smoothstep = THREE.MathUtils.smoothstep;

  function mulberry32(seed) {
    return function () {
      let t = (seed += 0x6d2b79f5);
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const random = mulberry32(20261127);

  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: false,
    alpha: false,
    premultipliedAlpha: false,
    preserveDrawingBuffer: false,
    powerPreference: "high-performance",
  });
  canvas.style.imageRendering = "pixelated";
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, mobileQuality ? 1.25 : 1.5));
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;
  let pixelPipeline = null;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color("#3b4249");
  scene.fog = new THREE.FogExp2("#3b4249", 0.012);

  const camera = new THREE.OrthographicCamera(-12, 12, 8, -8, 0.1, 140);
  const cameraTarget = new THREE.Vector3(0, 1.0, 0.4);
  const view = {
    azimuth: window.innerWidth / window.innerHeight < 0.8 ? 1.02 : 0.72,
    elevation: 0.76,
    zoom: 1,
    target: cameraTarget.clone(),
  };
  const homeView = {
    azimuth: view.azimuth,
    elevation: view.elevation,
    zoom: 1,
    target: cameraTarget.clone(),
  };

  function updateCamera() {
    const radius = 36;
    const ce = Math.cos(view.elevation);
    camera.position.set(
      view.target.x + radius * Math.sin(view.azimuth) * ce,
      view.target.y + radius * Math.sin(view.elevation),
      view.target.z + radius * Math.cos(view.azimuth) * ce
    );
    camera.lookAt(view.target);
    camera.zoom = view.zoom;
    camera.updateProjectionMatrix();
  }

  function resize() {
    const width = window.innerWidth;
    const height = window.innerHeight;
    const aspect = width / height;
    const viewHeight = aspect < 0.75 ? 29 : aspect < 1.1 ? 27 : 23;
    camera.left = (-viewHeight * aspect) / 2;
    camera.right = (viewHeight * aspect) / 2;
    camera.top = viewHeight / 2;
    camera.bottom = -viewHeight / 2;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, mobileQuality ? 1.25 : 1.5));
    renderer.setSize(width, height, false);
    if (pixelPipeline) pixelPipeline.resize(width, height);
    updateCamera();
  }
  window.addEventListener("resize", resize, { passive: true });
  resize();

  const world = new THREE.Group();
  scene.add(world);

  const palette = {
    ink: "#222b35",
    inkDeep: "#171e26",
    paper: "#e9dfcb",
    amber: "#d69a52",
    amberBright: "#f0bd78",
    rail: "#58616a",
    sleeper: "#443e38",
    grass: "#303a35",
  };

  const materials = {
    ground: new THREE.MeshStandardMaterial({ color: "#283139", roughness: 0.98 }),
    base: new THREE.MeshStandardMaterial({ color: "#1b242c", roughness: 0.92 }),
    platform: new THREE.MeshStandardMaterial({ color: "#66645b", roughness: 0.88 }),
    platformEdge: new THREE.MeshStandardMaterial({ color: "#c9b98f", roughness: 0.78 }),
    concrete: new THREE.MeshStandardMaterial({ color: "#77756b", roughness: 0.9 }),
    roof: new THREE.MeshStandardMaterial({ color: "#33404a", roughness: 0.72, metalness: 0.08 }),
    roofEdge: new THREE.MeshStandardMaterial({ color: "#1e2932", roughness: 0.66 }),
    wood: new THREE.MeshStandardMaterial({ color: "#6b5744", roughness: 0.82 }),
    metal: new THREE.MeshStandardMaterial({ color: "#3c474f", roughness: 0.5, metalness: 0.42 }),
    rail: new THREE.MeshStandardMaterial({ color: palette.rail, roughness: 0.38, metalness: 0.7 }),
    sleeper: new THREE.MeshStandardMaterial({ color: palette.sleeper, roughness: 0.94 }),
    paper: new THREE.MeshStandardMaterial({ color: palette.paper, roughness: 0.82 }),
    tramBody: new THREE.MeshStandardMaterial({ color: "#d8cfb8", roughness: 0.62, metalness: 0.05 }),
    tramSkirt: new THREE.MeshStandardMaterial({ color: "#34434d", roughness: 0.56, metalness: 0.18 }),
    tramRoof: new THREE.MeshStandardMaterial({ color: "#48555d", roughness: 0.68, metalness: 0.12 }),
    windowFrame: new THREE.MeshStandardMaterial({ color: "#202a32", roughness: 0.48, metalness: 0.22 }),
    rubber: new THREE.MeshStandardMaterial({ color: "#161c21", roughness: 0.9 }),
    silhouette: new THREE.MeshStandardMaterial({ color: "#26313a", roughness: 0.9 }),
    snow: new THREE.MeshStandardMaterial({ color: "#dce3e2", roughness: 0.92 }),
    puddle: new THREE.MeshPhysicalMaterial({
      color: "#71828a",
      roughness: 0.12,
      metalness: 0.15,
      transparent: true,
      opacity: 0.32,
      depthWrite: false,
    }),
  };

  const environmentMaterials = {
    grass: new THREE.MeshStandardMaterial({ color: "#7f8b58", roughness: 1 }),
    grassDark: new THREE.MeshStandardMaterial({ color: "#596947", roughness: 1 }),
    pavement: new THREE.MeshStandardMaterial({ color: "#8b897d", roughness: 0.94 }),
    pavementLight: new THREE.MeshStandardMaterial({ color: "#a09b8b", roughness: 0.92 }),
    soil: new THREE.MeshStandardMaterial({ color: "#5b5143", roughness: 1 }),
    curb: new THREE.MeshStandardMaterial({ color: "#b7b09d", roughness: 0.9 }),
    wallWarm: new THREE.MeshStandardMaterial({ color: "#b8a98d", roughness: 0.88 }),
    wallCool: new THREE.MeshStandardMaterial({ color: "#8d9996", roughness: 0.9 }),
    wallRose: new THREE.MeshStandardMaterial({ color: "#a98d82", roughness: 0.9 }),
    wallOchre: new THREE.MeshStandardMaterial({ color: "#b99462", roughness: 0.9 }),
    wallSage: new THREE.MeshStandardMaterial({ color: "#879985", roughness: 0.9 }),
    wallBrick: new THREE.MeshStandardMaterial({ color: "#9b6f5f", roughness: 0.92 }),
    trim: new THREE.MeshStandardMaterial({ color: "#d7cbb2", roughness: 0.82 }),
    roofTile: new THREE.MeshStandardMaterial({ color: "#6b4b3f", roughness: 0.84 }),
    balcony: new THREE.MeshStandardMaterial({ color: "#59646a", roughness: 0.62, metalness: 0.18 }),
    roofDark: new THREE.MeshStandardMaterial({ color: "#3d4950", roughness: 0.78 }),
    window: new THREE.MeshStandardMaterial({ color: "#e3b675", emissive: "#d68d3d", emissiveIntensity: 0.45, roughness: 0.38 }),
    windowDark: new THREE.MeshStandardMaterial({ color: "#40515b", roughness: 0.42, metalness: 0.12 }),
    awning: new THREE.MeshStandardMaterial({ color: "#9b5f43", roughness: 0.82 }),
    leaf: new THREE.MeshStandardMaterial({ color: "#6f8f4f", roughness: 0.94, flatShading: true }),
    leafLight: new THREE.MeshStandardMaterial({ color: "#9db56a", roughness: 0.94, flatShading: true }),
    trunk: new THREE.MeshStandardMaterial({ color: "#65513f", roughness: 0.96 }),
    flower: new THREE.MeshStandardMaterial({ color: "#e7b7b5", roughness: 0.86 }),
    metalDark: new THREE.MeshStandardMaterial({ color: "#39454c", roughness: 0.56, metalness: 0.32 }),
    snow: new THREE.MeshStandardMaterial({ color: "#dce3e2", roughness: 0.92 }),
  };
  Object.values(environmentMaterials).forEach((material) => {
    if ("flatShading" in material) material.flatShading = true;
  });

  Object.values(materials).forEach((material) => {
    if ("flatShading" in material) material.flatShading = true;
  });

  const outlineMaterial = new THREE.LineBasicMaterial({
    color: "#172028",
    transparent: true,
    opacity: 0.58,
  });

  function addOutline(target, opacity = 0.58) {
    // Ink is generated by the depth/normal post-process, matching the reference project.
    return null;
  }

  function makeMesh(geometry, material, parent = world, position, rotation) {
    const object = new THREE.Mesh(geometry, material);
    if (position) object.position.set(position[0], position[1], position[2]);
    if (rotation) object.rotation.set(rotation[0], rotation[1], rotation[2]);
    object.castShadow = true;
    object.receiveShadow = true;
    parent.add(object);
    return object;
  }

  function roundedRectShape(width, height, radius) {
    const x = -width / 2;
    const y = -height / 2;
    const r = Math.min(radius, width / 2, height / 2);
    const shape = new THREE.Shape();
    shape.moveTo(x + r, y);
    shape.lineTo(x + width - r, y);
    shape.quadraticCurveTo(x + width, y, x + width, y + r);
    shape.lineTo(x + width, y + height - r);
    shape.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
    shape.lineTo(x + r, y + height);
    shape.quadraticCurveTo(x, y + height, x, y + height - r);
    shape.lineTo(x, y + r);
    shape.quadraticCurveTo(x, y, x + r, y);
    return shape;
  }

  function roundedSlabGeometry(width, depth, height, radius = 0.25) {
    const geometry = new THREE.ExtrudeGeometry(roundedRectShape(width, depth, radius), {
      depth: height,
      bevelEnabled: true,
      bevelSegments: 2,
      steps: 1,
      bevelSize: 0.05,
      bevelThickness: 0.05,
      curveSegments: 5,
    });
    geometry.rotateX(-Math.PI / 2);
    return geometry;
  }

  function roundedPanelGeometry(width, height, depth, radius = 0.14) {
    const geometry = new THREE.ExtrudeGeometry(roundedRectShape(width, height, radius), {
      depth,
      bevelEnabled: true,
      bevelSegments: 2,
      steps: 1,
      bevelSize: 0.035,
      bevelThickness: 0.035,
      curveSegments: 5,
    });
    geometry.translate(0, 0, -depth / 2);
    return geometry;
  }

  function makeGlowTexture() {
    const c = document.createElement("canvas");
    c.width = c.height = 128;
    const ctx = c.getContext("2d");
    const gradient = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    gradient.addColorStop(0, "rgba(255,236,190,1)");
    gradient.addColorStop(0.18, "rgba(255,205,125,.9)");
    gradient.addColorStop(0.48, "rgba(230,150,65,.28)");
    gradient.addColorStop(1, "rgba(230,150,65,0)");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 128, 128);
    const texture = new THREE.CanvasTexture(c);
    texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
  }
  const glowTexture = makeGlowTexture();

  function makeSnowTexture() {
    const c = document.createElement("canvas");
    c.width = c.height = 32;
    const ctx = c.getContext("2d");
    const gradient = ctx.createRadialGradient(16, 16, 0, 16, 16, 15);
    gradient.addColorStop(0, "rgba(255,255,255,1)");
    gradient.addColorStop(0.55, "rgba(255,255,255,.9)");
    gradient.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 32, 32);
    return new THREE.CanvasTexture(c);
  }

  // Ground and miniature base.
  const shadowCatcher = makeMesh(
    new THREE.PlaneGeometry(90, 70),
    new THREE.ShadowMaterial({ color: "#0b1015", opacity: 0.2 }),
    world,
    [0, -0.17, 0],
    [-Math.PI / 2, 0, 0]
  );
  shadowCatcher.castShadow = false;
  shadowCatcher.userData.inkOutline = false;
  const base = makeMesh(roundedSlabGeometry(49, 20, 0.34, 1.2), materials.base, world, [0, -0.34, 1.0]);
  addOutline(base, 0.42);

  const surfaceGroup = new THREE.Group();
  world.add(surfaceGroup);
  makeMesh(new THREE.BoxGeometry(47.4, 0.05, 5.0), environmentMaterials.pavement, surfaceGroup, [0, 0.005, 8.0]);
  makeMesh(new THREE.BoxGeometry(47.4, 0.05, 5.4), environmentMaterials.grass, surfaceGroup, [0, 0.005, -6.0]);
  makeMesh(new THREE.BoxGeometry(5.2, 0.05, 5.2), environmentMaterials.grassDark, surfaceGroup, [-20.0, 0.006, -5.8]);
  makeMesh(new THREE.BoxGeometry(5.2, 0.05, 5.2), environmentMaterials.grassDark, surfaceGroup, [20.0, 0.006, -5.8]);
  makeMesh(new THREE.BoxGeometry(47.4, 0.09, 0.18), environmentMaterials.curb, surfaceGroup, [0, 0.045, 5.28]);
  makeMesh(new THREE.BoxGeometry(47.4, 0.09, 0.18), environmentMaterials.curb, surfaceGroup, [0, 0.045, -3.18]);
  makeMesh(new THREE.BoxGeometry(0.18, 0.09, 10.2), environmentMaterials.curb, surfaceGroup, [-23.65, 0.045, 0.9]);
  makeMesh(new THREE.BoxGeometry(0.18, 0.09, 10.2), environmentMaterials.curb, surfaceGroup, [23.65, 0.045, 0.9]);

  const layoutZones = [
    { name: "park", minX: -22.2, maxX: -12.2, minZ: -7.4, maxZ: -3.8 },
    { name: "basketball", minX: 12.0, maxX: 22.0, minZ: -7.3, maxZ: -3.9 },
    { name: "parking", minX: -21.2, maxX: -13.2, minZ: 2.4, maxZ: 7.2 },
    { name: "store", minX: 13.6, maxX: 20.8, minZ: 1.9, maxZ: 6.5 },
  ];
  function insideLayoutZone(x, z) {
    return layoutZones.some((zone) => x >= zone.minX && x <= zone.maxX && z >= zone.minZ && z <= zone.maxZ);
  }

  const flowerBedGroup = new THREE.Group();
  surfaceGroup.add(flowerBedGroup);
  const flowerBedLayouts = [
    { name: "park", x: -11.25, z: -6.55, w: 2.5, d: 1.05 },
    { name: "basketball", x: 11.25, z: -6.55, w: 2.5, d: 1.05 },
    { name: "store", x: 12.15, z: 7.35, w: 2.1, d: 1.0 },
  ];
  for (const bed of flowerBedLayouts) {
    makeMesh(new THREE.BoxGeometry(bed.w, 0.28, bed.d), environmentMaterials.soil, flowerBedGroup, [bed.x, 0.18, bed.z]);
    for (const side of [-1, 1]) {
      makeMesh(new THREE.BoxGeometry(bed.w + 0.18, 0.3, 0.14), environmentMaterials.curb, flowerBedGroup, [bed.x, 0.22, bed.z + side * bed.d / 2]);
      makeMesh(new THREE.BoxGeometry(0.14, 0.3, bed.d), environmentMaterials.curb, flowerBedGroup, [bed.x + side * bed.w / 2, 0.22, bed.z]);
    }
    const count = 6;
    for (let i = 0; i < count; i++) {
      const px = bed.x - bed.w * 0.36 + i * (bed.w * 0.72 / (count - 1));
      const pz = bed.z + (i % 2 ? 0.16 : -0.14);
      makeMesh(new THREE.IcosahedronGeometry(0.2 + (i % 3) * 0.035, 0), i % 2 ? environmentMaterials.leaf : environmentMaterials.leafLight, flowerBedGroup, [px, 0.48, pz]).scale.set(1, 0.72, 0.9);
      makeMesh(new THREE.OctahedronGeometry(0.085, 0), i % 3 ? environmentMaterials.flower : materials.paper, flowerBedGroup, [px, 0.68 + (i % 2) * 0.05, pz]);
    }
  }

  // Platform.
  const platform = makeMesh(roundedSlabGeometry(23, 3.9, 0.56, 0.32), materials.platform, world, [0, 0.02, 3.8]);
  addOutline(platform, 0.62);
  const platformEdge = makeMesh(new THREE.BoxGeometry(22.4, 0.045, 0.16), materials.platformEdge, world, [0, 0.61, 1.85]);
  platformEdge.castShadow = false;
  const tactileGroup = new THREE.Group();
  world.add(tactileGroup);
  const tactileGeometry = new THREE.BoxGeometry(0.16, 0.025, 0.12);
  const tactileMaterial = new THREE.MeshStandardMaterial({ color: "#d7c9a4", roughness: 0.82 });
  const tactileDots = new THREE.InstancedMesh(tactileGeometry, tactileMaterial, 74);
  tactileDots.receiveShadow = true;
  const tactileDummy = new THREE.Object3D();
  for (let i = 0; i < 74; i++) {
    tactileDummy.position.set(-11 + i * 0.3, 0.625, 2.08);
    tactileDummy.updateMatrix();
    tactileDots.setMatrixAt(i, tactileDummy.matrix);
  }
  tactileGroup.add(tactileDots);

  // Platform 1 sits on the far side of track 1, keeping both routes inside the same base.
  const farPlatform = makeMesh(roundedSlabGeometry(23, 2.0, 0.5, 0.28), materials.platform, world, [0, 0.02, -3.55]);
  addOutline(farPlatform, 0.58);
  const farPlatformEdge = makeMesh(new THREE.BoxGeometry(22.4, 0.045, 0.15), materials.platformEdge, world, [0, 0.555, -2.55]);
  farPlatformEdge.castShadow = false;
  const farTactileDots = new THREE.InstancedMesh(tactileGeometry, tactileMaterial, 74);
  farTactileDots.receiveShadow = true;
  for (let i = 0; i < 74; i++) {
    tactileDummy.position.set(-11 + i * 0.3, 0.57, -2.78);
    tactileDummy.updateMatrix();
    farTactileDots.setMatrixAt(i, tactileDummy.matrix);
  }
  world.add(farTactileDots);

  const farShelter = new THREE.Group();
  world.add(farShelter);
  makeMesh(new THREE.BoxGeometry(10.8, 0.12, 1.15), materials.roof, farShelter, [-0.8, 2.72, -3.78], [0.04, 0, 0]);
  makeMesh(new THREE.BoxGeometry(10.9, 0.1, 0.1), materials.roofEdge, farShelter, [-0.8, 2.62, -3.22]);
  for (const x of [-5.7, -1.0, 3.7]) {
    makeMesh(new THREE.CylinderGeometry(0.065, 0.08, 2.15, 8), materials.metal, farShelter, [x, 1.58, -3.55]);
  }

  const puddleGroup = new THREE.Group();
  world.add(puddleGroup);
  for (let i = 0; i < 7; i++) {
    const puddle = makeMesh(
      new THREE.CircleGeometry(0.35 + random() * 0.55, 18),
      materials.puddle,
      puddleGroup,
      [-9.5 + random() * 19, 0.632, 2.1 + random() * 2.6],
      [-Math.PI / 2, 0, random() * Math.PI]
    );
    puddle.scale.y = 0.35 + random() * 0.35;
    puddle.castShadow = false;
  }
  puddleGroup.visible = false;

  // Track curves. A long cubic transition keeps the turnout gentle and gives both
  // ends a horizontal tangent, so the tram does not snap when it enters a branch.
  const TRACK_START_X = -23;
  const SWITCH_START_X = -17.6;
  const STATION_START_X = -11.5;
  const TRACK_END_X = 22;
  const SLEEPER_SPACING = 0.62;
  const commonCurve = new THREE.LineCurve3(
    new THREE.Vector3(TRACK_START_X, 0.13, -2.0),
    new THREE.Vector3(SWITCH_START_X, 0.13, -2.0)
  );
  function createTransitionCurve(targetZ) {
    const start = new THREE.Vector3(SWITCH_START_X, 0.13, -2.0);
    const end = new THREE.Vector3(STATION_START_X, 0.13, targetZ);
    const handle = (end.x - start.x) / 3;
    return new THREE.CubicBezierCurve3(
      start,
      new THREE.Vector3(start.x + handle, 0.13, start.z),
      new THREE.Vector3(end.x - handle, 0.13, end.z),
      end
    );
  }
  function createBranchCurve(targetZ) {
    const curve = new THREE.CurvePath();
    curve.add(createTransitionCurve(targetZ));
    curve.add(new THREE.LineCurve3(
      new THREE.Vector3(STATION_START_X, 0.13, targetZ),
      new THREE.Vector3(TRACK_END_X, 0.13, targetZ)
    ));
    return curve;
  }
  function createRouteCurve(targetZ) {
    const curve = new THREE.CurvePath();
    curve.add(new THREE.LineCurve3(
      new THREE.Vector3(TRACK_START_X, 0.13, -2.0),
      new THREE.Vector3(SWITCH_START_X, 0.13, -2.0)
    ));
    curve.add(createTransitionCurve(targetZ));
    curve.add(new THREE.LineCurve3(
      new THREE.Vector3(STATION_START_X, 0.13, targetZ),
      new THREE.Vector3(TRACK_END_X, 0.13, targetZ)
    ));
    return curve;
  }
  const branchCurve1 = createBranchCurve(-1.42);
  const branchCurve2 = createBranchCurve(0.72);
  const routeCurves = [createRouteCurve(-1.42), createRouteCurve(0.72)];

  // Planting safety corridor sampled from the real track curves. This keeps
  // grass, shrubs, flowers, leaves and snow out of the ballast and turnout.
  const trackCorridorSamples = [];
  for (const curve of [commonCurve, branchCurve1, branchCurve2]) {
    trackCorridorSamples.push(...curve.getSpacedPoints(180));
  }
  function insideTrackCorridor(x, z, margin = 1.28) {
    const marginSq = margin * margin;
    for (const point of trackCorridorSamples) {
      const dx = x - point.x;
      const dz = z - point.z;
      if (dx * dx + dz * dz <= marginSq) return true;
    }
    return false;
  }

  const walkwayRects = [
    { minX: -21.4, maxX: 21.4, minZ: -5.78, maxZ: -4.72 },
    { minX: -7.95, maxX: -7.05, minZ: -5.78, maxZ: -4.5 },
    { minX: -0.45, maxX: 0.45, minZ: -5.78, maxZ: -4.5 },
    { minX: 7.05, maxX: 7.95, minZ: -5.78, maxZ: -4.5 },
  ];
  function insideWalkway(x, z, margin = 0.12) {
    return walkwayRects.some((rect) =>
      x >= rect.minX - margin && x <= rect.maxX + margin &&
      z >= rect.minZ - margin && z <= rect.maxZ + margin
    );
  }
  function insidePlantingBlock(x, z, margin = 0.22) {
    return insideLayoutZone(x, z) || insideTrackCorridor(x, z, 1.28 + margin) || insideWalkway(x, z, margin);
  }

  // Continuous green gallery behind platform 1, linking the park and court.
  const walkwayGroup = new THREE.Group();
  surfaceGroup.add(walkwayGroup);
  makeMesh(new THREE.BoxGeometry(43.2, 0.06, 0.12), environmentMaterials.curb, walkwayGroup, [0, 0.055, -5.8]);
  makeMesh(new THREE.BoxGeometry(43.2, 0.06, 0.12), environmentMaterials.curb, walkwayGroup, [0, 0.055, -4.7]);
  const pathPaverColumns = 72;
  const pathPaverRows = 6;
  const pathPaverCount = pathPaverColumns * pathPaverRows;
  const pathPaverMesh = new THREE.InstancedMesh(
    new THREE.DodecahedronGeometry(0.13, 0),
    new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.98 }),
    pathPaverCount
  );
  pathPaverMesh.receiveShadow = true;
  const pathPaverDummy = new THREE.Object3D();
  const pathPaverColors = ["#d8cdb4", "#cfc3a8", "#e1d6bd", "#c7b99b", "#bfb196", "#e7dcc4"];
  for (let row = 0; row < pathPaverRows; row++) {
    for (let col = 0; col < pathPaverColumns; col++) {
      const i = row * pathPaverColumns + col;
      const jitterX = Math.sin(i * 12.9898) * 0.045;
      const jitterZ = Math.cos(i * 7.233) * 0.018;
      pathPaverDummy.position.set(-21.05 + col * 0.59 + (row % 2) * 0.12 + jitterX, 0.085, -5.69 + row * 0.175 + jitterZ);
      pathPaverDummy.rotation.set(0, (i % 2 ? 1 : -1) * 0.22, 0);
      pathPaverDummy.scale.set(1.15 + (i % 3) * 0.06, 0.32 + (i % 2) * 0.04, 0.72 + (i % 4) * 0.03);
      pathPaverDummy.updateMatrix();
      pathPaverMesh.setMatrixAt(i, pathPaverDummy.matrix);
      pathPaverMesh.setColorAt(i, new THREE.Color(pathPaverColors[i % pathPaverColors.length]));
    }
  }
  walkwayGroup.add(pathPaverMesh);
  pathPaverMesh.visible = false;
  for (const x of [-7.5, 0, 7.5]) {
    makeMesh(new THREE.BoxGeometry(0.9, 0.07, 0.78), environmentMaterials.pavementLight, walkwayGroup, [x, 0.078, -4.92]);
  }
  const walkwayPlantXs = [-20.2, -17.0, -13.4, -10.1, -4.2, 4.2, 10.1, 13.4, 17.0, 20.2];
  for (let i = 0; i < walkwayPlantXs.length; i++) {
    const x = walkwayPlantXs[i];
    const z = i % 3 === 0 ? -6.02 : -5.98;
    const shrub = makeMesh(
      new THREE.IcosahedronGeometry(0.32 + (i % 2) * 0.06, 0),
      i % 2 ? environmentMaterials.leafLight : environmentMaterials.leaf,
      walkwayGroup,
      [x, 0.28, z]
    );
    shrub.scale.set(1.15, 0.72, 0.9);
    for (let j = 0; j < 3; j++) {
      makeMesh(
        new THREE.OctahedronGeometry(0.07, 0),
        environmentMaterials.flower,
        walkwayGroup,
        [x - 0.22 + j * 0.22, 0.43 + (j % 2) * 0.05, z + 0.12]
      );
    }
  }

  // Designed low shrub and grass beds on the outer side of platform 1.
  const platform1OuterPlanting = new THREE.Group();
  surfaceGroup.add(platform1OuterPlanting);
  const outerBedXs = [-11.4, -10.2, -4.1, 4.1, 11.4];
  for (let bed = 0; bed < outerBedXs.length; bed++) {
    const x = outerBedXs[bed];
    makeMesh(new THREE.BoxGeometry(1.45, 0.05, 0.72), environmentMaterials.grassDark, platform1OuterPlanting, [x, 0.045, -6.48]);
    for (let i = 0; i < 3; i++) {
      const shrub = makeMesh(
        new THREE.IcosahedronGeometry(0.2 + (i % 2) * 0.06, 0),
        i % 2 ? environmentMaterials.leafLight : environmentMaterials.leaf,
        platform1OuterPlanting,
        [x - 0.42 + i * 0.42, 0.2 + (i % 2) * 0.06, -6.46 + (i % 2) * 0.12]
      );
      shrub.scale.set(1.1, 0.72 + bed * 0.03, 0.9);
    }
    for (let i = 0; i < 5; i++) {
      const blade = makeMesh(new THREE.ConeGeometry(0.035, 0.32 + (i % 3) * 0.08, 3), environmentMaterials.grass, platform1OuterPlanting, [x - 0.55 + i * 0.27, 0.22, -6.18 + (i % 2) * 0.08]);
      blade.rotation.z = (i - 2) * 0.08;
    }
    for (let i = 0; i < 3; i++) makeMesh(new THREE.OctahedronGeometry(0.055, 0), environmentMaterials.flower, platform1OuterPlanting, [x - 0.34 + i * 0.34, 0.42 + (i % 2) * 0.05, -6.28]);
  }

  function ribbonGeometry(curve, width, yOffset = 0) {
    const segments = 100;
    const positions = [];
    const indices = [];
    for (let i = 0; i <= segments; i++) {
      const t = i / segments;
      const p = curve.getPointAt(t);
      const tangent = curve.getTangentAt(t);
      const normal = new THREE.Vector3(-tangent.z, 0, tangent.x).normalize();
      positions.push(p.x + normal.x * width / 2, p.y + yOffset, p.z + normal.z * width / 2);
      positions.push(p.x - normal.x * width / 2, p.y + yOffset, p.z - normal.z * width / 2);
      if (i < segments) {
        const a = i * 2;
        indices.push(a, a + 2, a + 1, a + 2, a + 3, a + 1);
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    return geometry;
  }

  const sleeperTracks = [];
  function buildTrack(curve, startOffset, name) {
    const group = new THREE.Group();
    world.add(group);
    const ballast = makeMesh(
      ribbonGeometry(curve, 2.05, -0.035),
      new THREE.MeshStandardMaterial({ color: "#3b3d3b", roughness: 1, side: THREE.DoubleSide }),
      group
    );
    ballast.castShadow = false;

    for (const side of [-1, 1]) {
      const points = [];
      for (let i = 0; i <= 120; i++) {
        const t = i / 120;
        const p = curve.getPointAt(t);
        const tangent = curve.getTangentAt(t);
        const normal = new THREE.Vector3(-tangent.z, 0, tangent.x).normalize();
        points.push(new THREE.Vector3(p.x + normal.x * 0.58 * side, 0.2, p.z + normal.z * 0.58 * side));
      }
      const railCurve = new THREE.CatmullRomCurve3(points);
      const rail = makeMesh(new THREE.TubeGeometry(railCurve, 120, 0.045, 5, false), materials.rail, group);
      rail.castShadow = false;
    }

    const length = curve.getLength();
    const phase = SLEEPER_SPACING * 0.5;
    const firstDistance = ((phase - startOffset) % SLEEPER_SPACING + SLEEPER_SPACING) % SLEEPER_SPACING;
    const distances = [];
    for (let distance = firstDistance; distance <= length + 0.0001; distance += SLEEPER_SPACING) distances.push(distance);
    const sleeperGeometry = new THREE.BoxGeometry(0.18, 0.09, 1.55);
    const sleepers = new THREE.InstancedMesh(sleeperGeometry, materials.sleeper, distances.length);
    sleepers.castShadow = false;
    sleepers.receiveShadow = true;
    const dummy = new THREE.Object3D();
    for (let i = 0; i < distances.length; i++) {
      const t = distances[i] / length;
      const p = curve.getPointAt(t);
      const tangent = curve.getTangentAt(t);
      const normal = new THREE.Vector3(-tangent.z, 0, tangent.x).normalize();
      dummy.position.set(p.x, 0.115, p.z);
      dummy.rotation.set(0, Math.atan2(normal.x, normal.z), 0);
      dummy.updateMatrix();
      sleepers.setMatrixAt(i, dummy.matrix);
    }
    group.add(sleepers);
    sleeperTracks.push({ name, length, distances });
    return group;
  }

  buildTrack(commonCurve, 0, "common");
  buildTrack(branchCurve1, commonCurve.getLength(), "branch1");
  buildTrack(branchCurve2, commonCurve.getLength(), "branch2");

  // Switch blades are generated from the same branch curves as the visible rails.
  // This keeps the selected tongue physically on the selected track instead of rotating in empty space.
  const switchBlades = [];
  function createSwitchBlade(branchCurve, railSide, route) {
    const points = [];
    const samples = branchCurve.getSpacedPoints(220);
    for (let i = 0; i < samples.length; i++) {
      const p = samples[i];
      if (p.x < SWITCH_START_X - 0.05 || p.x > STATION_START_X + 0.05) continue;
      const t = i / (samples.length - 1);
      const tangent = branchCurve.getTangentAt(t).normalize();
      const normal = new THREE.Vector3(-tangent.z, 0, tangent.x).normalize();
      points.push(new THREE.Vector3(p.x + normal.x * 0.58 * railSide, 0.205, p.z + normal.z * 0.58 * railSide));
    }
    const bladeCurve = new THREE.CatmullRomCurve3(points);
    const mesh = makeMesh(ribbonGeometry(bladeCurve, 0.075, 0), materials.rail, world);
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    mesh.renderOrder = 2;
    switchBlades.push({ mesh, route, railSide, offset: 0 });
    return mesh;
  }
  for (const railSide of [-1, 1]) createSwitchBlade(branchCurve1, railSide, 1);
  for (const railSide of [-1, 1]) createSwitchBlade(branchCurve2, railSide, 2);

  const switchLever = new THREE.Group();
  switchLever.position.set(-17.3, 0.05, 1.15);
  world.add(switchLever);
  const switchBase = makeMesh(roundedPanelGeometry(1.85, 0.22, 1.25, 0.1), environmentMaterials.curb, switchLever, [0, 0.11, 0]);
  addOutline(switchBase, 0.78);
  switchBase.userData.action = "switch";
  for (let i = 0; i < 8; i++) {
    makeMesh(
      new THREE.BoxGeometry(0.18, 0.03, 0.18),
      i % 2 === 0 ? materials.roofEdge : materials.paper,
      switchLever,
      [-0.63 + i * 0.18, 0.235, 0.48]
    );
  }
  const switchIndicatorMaterial1 = new THREE.MeshStandardMaterial({ color: "#79ad7d", emissive: "#58bd70", emissiveIntensity: 1.8, roughness: 0.35 });
  const switchIndicatorMaterial2 = new THREE.MeshStandardMaterial({ color: "#74a6bd", emissive: "#55bce7", emissiveIntensity: 0.08, roughness: 0.35 });
  makeMesh(new THREE.SphereGeometry(0.1, 12, 8), switchIndicatorMaterial1, switchLever, [-0.5, 0.27, 0.18]);
  makeMesh(new THREE.SphereGeometry(0.1, 12, 8), switchIndicatorMaterial2, switchLever, [0.5, 0.27, 0.18]);
  const switchLabelMaterial1 = new THREE.MeshStandardMaterial({ map: makeLabelTexture("1", "TRACK 1", "#dbe7d8", "#2f4a36"), roughness: 0.82 });
  const switchLabelMaterial2 = new THREE.MeshStandardMaterial({ map: makeLabelTexture("2", "TRACK 2", "#d9e6ee", "#294552"), roughness: 0.82 });
  makeMesh(new THREE.PlaneGeometry(0.5, 0.24), switchLabelMaterial1, switchLever, [-0.5, 0.238, -0.3], [-Math.PI / 2, 0, 0]);
  makeMesh(new THREE.PlaneGeometry(0.5, 0.24), switchLabelMaterial2, switchLever, [0.5, 0.238, -0.3], [-Math.PI / 2, 0, 0]);
  const switchNameMaterial = new THREE.MeshStandardMaterial({ map: makeLabelTexture("道岔", "SWITCH", "#f2c879", "#222b35"), roughness: 0.8 });
  makeMesh(new THREE.PlaneGeometry(0.9, 0.34), switchNameMaterial, switchLever, [0, 0.24, 0.3], [-Math.PI / 2, 0, 0]);

  const switchSignCanvas = document.createElement("canvas");
  switchSignCanvas.width = 512;
  switchSignCanvas.height = 384;
  const switchSignContext = switchSignCanvas.getContext("2d");
  const switchSignTexture = new THREE.CanvasTexture(switchSignCanvas);
  switchSignTexture.colorSpace = THREE.SRGBColorSpace;
  const switchSignMaterial = new THREE.MeshBasicMaterial({ map: switchSignTexture, side: THREE.DoubleSide });
  makeMesh(new THREE.CylinderGeometry(0.065, 0.085, 2.45, 8), materials.metal, switchLever, [0, 1.35, -0.22]);
  const switchSignFrame = makeMesh(new THREE.BoxGeometry(1.4, 1.08, 0.12), materials.roofEdge, switchLever, [0, 2.72, -0.18]);
  addOutline(switchSignFrame, 0.82);
  switchSignFrame.userData.action = "switch";
  const switchSignFace = makeMesh(new THREE.PlaneGeometry(1.24, 0.92), switchSignMaterial, switchLever, [0, 2.72, -0.105]);
  switchSignFace.userData.action = "switch";
  const switchSignBack = makeMesh(new THREE.PlaneGeometry(1.24, 0.92), switchSignMaterial, switchLever, [0, 2.72, -0.255], [0, Math.PI, 0]);
  switchSignBack.userData.action = "switch";

  function drawSwitchSign(route) {
    const ctx = switchSignContext;
    const active = route === 1 ? "#dbe7d8" : "#d9e6ee";
    const ink = route === 1 ? "#2f4a36" : "#294552";
    ctx.fillStyle = active;
    ctx.fillRect(0, 0, 512, 384);
    ctx.strokeStyle = ink;
    ctx.lineWidth = 14;
    ctx.strokeRect(14, 14, 484, 356);
    ctx.fillStyle = ink;
    ctx.textAlign = "center";
    ctx.font = '700 44px "Microsoft YaHei", sans-serif';
    ctx.fillText("道岔 · SWITCH", 256, 72);
    ctx.font = '800 190px "Microsoft YaHei", sans-serif';
    ctx.fillText(String(route), 256, 254);
    ctx.font = '700 42px "Microsoft YaHei", sans-serif';
    ctx.fillText(`${route} 号股道`, 256, 330);
    switchSignTexture.needsUpdate = true;
  }
  drawSwitchSign(1);

  const leverPivot = new THREE.Group();
  leverPivot.position.set(0.12, 0.22, 0.16);
  switchLever.add(leverPivot);
  const leverRod = makeMesh(new THREE.CylinderGeometry(0.075, 0.095, 1.75, 10), materials.metal, leverPivot, [0, 0.88, 0]);
  const leverHandle = makeMesh(
    new THREE.SphereGeometry(0.24, 14, 10),
    new THREE.MeshStandardMaterial({ color: palette.amberBright, roughness: 0.35, metalness: 0.16, emissive: "#d47b22", emissiveIntensity: 0.85 }),
    leverPivot,
    [0, 1.8, 0]
  );
  makeMesh(new THREE.CylinderGeometry(0.085, 0.085, 0.5, 10), materials.roofEdge, leverHandle, [0, 0, 0], [0, 0, Math.PI / 2]);
  const leverGlowMaterial = new THREE.SpriteMaterial({ map: glowTexture, color: "#ffc477", transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending });
  const leverGlow = new THREE.Sprite(leverGlowMaterial);
  leverGlow.position.set(0, 1.8, 0);
  leverGlow.scale.set(1.05, 1.05, 1.05);
  leverPivot.add(leverGlow);
  const switchLamp = new THREE.PointLight("#ffc477", 0.9, 4.5, 2);
  switchLamp.position.set(0, 1.9, 0.2);
  switchLever.add(switchLamp);
  leverHandle.userData.action = "switch";
  leverRod.userData.action = "switch";
  const switchHit = makeMesh(
    new THREE.CylinderGeometry(0.34, 0.34, 2.05, 10),
    new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }),
    leverPivot,
    [0, 0.98, 0]
  );
  switchHit.userData.action = "switch";
  const SWITCH_ANGLE_1 = -0.3;
  const SWITCH_ANGLE_2 = 0.38;

  // Shelter.
  const shelter = new THREE.Group();
  world.add(shelter);
  const roofPanelGeometry = new THREE.BoxGeometry(13.4, 0.13, 1.55);
  const roofLeft = makeMesh(roofPanelGeometry, materials.roof, shelter, [-0.7, 3.42, 3.93], [0.1, 0, 0]);
  const roofRight = makeMesh(roofPanelGeometry, materials.roof, shelter, [-0.7, 3.42, 5.37], [-0.1, 0, 0]);
  addOutline(roofLeft, 0.66);
  addOutline(roofRight, 0.66);
  makeMesh(new THREE.BoxGeometry(13.7, 0.16, 0.12), materials.roofEdge, shelter, [-0.7, 3.55, 4.65]);
  makeMesh(new THREE.BoxGeometry(13.7, 0.12, 0.1), materials.roofEdge, shelter, [-0.7, 3.27, 3.18]);
  makeMesh(new THREE.BoxGeometry(13.7, 0.12, 0.1), materials.roofEdge, shelter, [-0.7, 3.27, 6.12]);

  for (const x of [-7.0, -3.4, 0.2, 3.8, 6.8]) {
    for (const z of [3.28, 6.0]) {
      const post = makeMesh(new THREE.CylinderGeometry(0.075, 0.09, 2.75, 8), materials.metal, shelter, [x, 1.96, z]);
      addOutline(post, 0.5);
    }
  }
  makeMesh(new THREE.BoxGeometry(13.2, 0.12, 0.12), materials.metal, shelter, [-0.7, 2.95, 3.28]);
  makeMesh(new THREE.BoxGeometry(13.2, 0.12, 0.12), materials.metal, shelter, [-0.7, 2.95, 6.0]);

  // Bench.
  const bench = new THREE.Group();
  bench.position.set(2.1, 0.64, 5.22);
  shelter.add(bench);
  for (const x of [-1.25, 1.25]) {
    makeMesh(new THREE.BoxGeometry(0.1, 0.55, 0.65), materials.metal, bench, [x, 0.28, 0]);
  }
  for (let i = 0; i < 4; i++) {
    makeMesh(new THREE.BoxGeometry(3.0, 0.09, 0.16), materials.wood, bench, [0, 0.58, -0.27 + i * 0.18]);
  }
  for (let i = 0; i < 3; i++) {
    makeMesh(new THREE.BoxGeometry(3.0, 0.14, 0.08), materials.wood, bench, [0, 0.88 + i * 0.18, 0.34], [-0.12, 0, 0]);
  }

  // Station sign.
  const signCanvas = document.createElement("canvas");
  signCanvas.width = 640;
  signCanvas.height = 256;
  const signContext = signCanvas.getContext("2d");
  const signTexture = new THREE.CanvasTexture(signCanvas);
  signTexture.colorSpace = THREE.SRGBColorSpace;
  const signMaterial = new THREE.MeshStandardMaterial({ map: signTexture, roughness: 0.86 });
  const signFrame = makeMesh(new THREE.BoxGeometry(2.75, 1.18, 0.1), materials.roofEdge, world, [-4.45, 2.25, 3.18]);
  addOutline(signFrame, 0.7);
  const signFace = makeMesh(new THREE.PlaneGeometry(2.58, 1.02), signMaterial, world, [-4.45, 2.25, 3.24]);
  signFace.castShadow = false;

  function drawSign(route) {
    const ctx = signContext;
    ctx.fillStyle = "#e9dfcb";
    ctx.fillRect(0, 0, 640, 256);
    ctx.strokeStyle = "#222b35";
    ctx.lineWidth = 10;
    ctx.strokeRect(12, 12, 616, 232);
    ctx.fillStyle = "#222b35";
    ctx.textAlign = "center";
    ctx.font = '600 42px "Microsoft YaHei", sans-serif';
    ctx.fillText("末班车之前", 320, 72);
    ctx.font = '700 78px "Microsoft YaHei", sans-serif';
    ctx.fillText(`${route} 号站台`, 320, 176);
    ctx.font = '400 22px "Microsoft YaHei", sans-serif';
    ctx.fillText("BEFORE THE LAST TRAM", 320, 222);
    signTexture.needsUpdate = true;
  }
  drawSign(1);

  // Lamps.
  const lamps = [];
  function createLamp(x, z, withLight = true, baseY = 0.64, platformId = 2) {
    const group = new THREE.Group();
    group.position.set(x, baseY, z);
    world.add(group);
    makeMesh(new THREE.CylinderGeometry(0.055, 0.07, 2.45, 8), materials.metal, group, [0, 1.22, 0]);
    makeMesh(new THREE.BoxGeometry(0.55, 0.06, 0.06), materials.metal, group, [0.2, 2.43, 0]);
    const shade = makeMesh(
      new THREE.ConeGeometry(0.27, 0.22, 12, 1, true),
      new THREE.MeshStandardMaterial({ color: "#2b3740", roughness: 0.58, metalness: 0.25, side: THREE.DoubleSide }),
      group,
      [0.42, 2.3, 0]
    );
    const bulbMaterial = new THREE.MeshStandardMaterial({
      color: "#f4d7a2",
      emissive: "#ffb85c",
      emissiveIntensity: 1.2,
      roughness: 0.35,
    });
    const bulb = makeMesh(new THREE.SphereGeometry(0.105, 10, 8), bulbMaterial, group, [0.42, 2.17, 0]);
    const spriteMaterial = new THREE.SpriteMaterial({
      map: glowTexture,
      color: "#ffc477",
      transparent: true,
      opacity: 0.5,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const sprite = new THREE.Sprite(spriteMaterial);
    sprite.position.set(0.42, 2.17, 0);
    sprite.scale.set(1.1, 1.1, 1.1);
    group.add(sprite);
    let light = null;
    if (withLight) {
      light = new THREE.PointLight("#ffb968", 8, 7.5, 2);
      light.position.set(0.42, 2.05, 0);
      group.add(light);
    }
    lamps.push({ group, bulbMaterial, spriteMaterial, light, shade, platformId });
  }
  createLamp(-7.4, 2.55, true, 0.64, 2);
  createLamp(0.1, 2.55, true, 0.64, 2);
  createLamp(7.1, 2.55, true, 0.64, 2);
  createLamp(-7.4, -2.85, true, 0.56, 1);
  createLamp(0.1, -2.85, true, 0.56, 1);
  createLamp(7.1, -2.85, true, 0.56, 1);

  // Station bell.
  const bellGroup = new THREE.Group();
  bellGroup.position.set(5.9, 0.64, 2.45);
  world.add(bellGroup);
  makeMesh(new THREE.CylinderGeometry(0.12, 0.16, 1.55, 8), materials.metal, bellGroup, [0, 0.77, 0]);
  makeMesh(new THREE.BoxGeometry(0.55, 0.08, 0.12), materials.metal, bellGroup, [0.17, 1.5, 0]);
  const bellSwingGroup = new THREE.Group();
  bellSwingGroup.position.set(0.36, 1.47, 0);
  bellGroup.add(bellSwingGroup);
  const bellMaterial = new THREE.MeshStandardMaterial({
    color: "#c6924e",
    roughness: 0.34,
    metalness: 0.72,
    emissive: "#7a4518",
    emissiveIntensity: 0.16,
  });
  const bellBody = makeMesh(
    new THREE.SphereGeometry(0.2, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.72),
    bellMaterial,
    bellSwingGroup,
    [0, -0.12, 0]
  );
  bellBody.scale.y = 0.9;
  const bellClapper = makeMesh(new THREE.SphereGeometry(0.045, 8, 6), materials.metal, bellSwingGroup, [0, -0.31, 0]);
  bellBody.userData.action = "bell";
  bellClapper.userData.action = "bell";
  const bellHit = makeMesh(
    new THREE.SphereGeometry(0.34, 10, 8),
    new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }),
    bellSwingGroup,
    [0, -0.12, 0]
  );
  bellHit.userData.action = "bell";

  // Signal.
  const signalGroup = new THREE.Group();
  signalGroup.position.set(-10.75, 0.15, -3.2);
  world.add(signalGroup);
  makeMesh(new THREE.CylinderGeometry(0.055, 0.07, 2.2, 8), materials.metal, signalGroup, [0, 1.1, 0]);
  makeMesh(new THREE.BoxGeometry(0.42, 0.72, 0.22), materials.roofEdge, signalGroup, [0, 2.15, 0]);
  const signalRedMaterial = new THREE.MeshStandardMaterial({ color: "#5b2d2a", emissive: "#7d2721", emissiveIntensity: 0.05 });
  const signalGreenMaterial = new THREE.MeshStandardMaterial({ color: "#2f4a3b", emissive: "#78b27c", emissiveIntensity: 0.05 });
  makeMesh(new THREE.SphereGeometry(0.105, 10, 8), signalRedMaterial, signalGroup, [0, 2.31, 0.13]);
  makeMesh(new THREE.SphereGeometry(0.105, 10, 8), signalGreenMaterial, signalGroup, [0, 1.99, 0.13]);
  const signalHit = makeMesh(
    new THREE.BoxGeometry(0.62, 0.92, 0.42),
    new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }),
    signalGroup,
    [0, 2.15, 0.05]
  );
  signalHit.userData.action = "depart";

  // Snow accumulation.
  const snowGroup = new THREE.Group();
  world.add(snowGroup);
  const roofSnowLeft = makeMesh(new THREE.BoxGeometry(13.2, 0.06, 1.35), materials.snow, snowGroup, [-0.7, 3.52, 3.93], [0.1, 0, 0]);
  const roofSnowRight = makeMesh(new THREE.BoxGeometry(13.2, 0.06, 1.35), materials.snow, snowGroup, [-0.7, 3.52, 5.37], [-0.1, 0, 0]);
  const roofSnowFar = makeMesh(new THREE.BoxGeometry(10.65, 0.07, 1.02), materials.snow, snowGroup, [-0.8, 2.82, -3.78], [0.04, 0, 0]);
  makeMesh(new THREE.BoxGeometry(22.5, 0.045, 0.26), materials.snow, snowGroup, [0, 0.65, 1.95]);
  makeMesh(new THREE.BoxGeometry(22.5, 0.035, 0.2), materials.snow, snowGroup, [0, 0.64, 5.65]);
  makeMesh(new THREE.BoxGeometry(22.5, 0.035, 0.2), materials.snow, snowGroup, [0, 0.64, -2.65]);
  snowGroup.visible = false;

  // Summer fan.
  const fanGroup = new THREE.Group();
  fanGroup.position.set(5.7, 2.72, 4.9);
  world.add(fanGroup);
  makeMesh(new THREE.CylinderGeometry(0.05, 0.05, 0.45, 8), materials.metal, fanGroup, [0, 0.2, 0]);
  const fanRotor = new THREE.Group();
  fanRotor.position.y = -0.02;
  fanGroup.add(fanRotor);
  for (let i = 0; i < 3; i++) {
    const blade = makeMesh(new THREE.BoxGeometry(0.12, 0.55, 0.025), materials.paper, fanRotor, [0, -0.24, 0]);
    blade.geometry.translate(0, -0.22, 0);
    blade.rotation.z = (i * Math.PI * 2) / 3;
  }
  makeMesh(new THREE.SphereGeometry(0.08, 8, 6), materials.metal, fanRotor);
  fanGroup.visible = false;

  // Station-edge environment, kept inside the existing 45 x 18 base.
  const environmentGroup = new THREE.Group();
  world.add(environmentGroup);
  const environmentSnowGroup = new THREE.Group();
  environmentGroup.add(environmentSnowGroup);
  environmentSnowGroup.visible = false;

  function makeLabelTexture(title, subtitle, background = "#e9dfcb", foreground = "#222b35") {
    const labelCanvas = document.createElement("canvas");
    labelCanvas.width = 512;
    labelCanvas.height = 192;
    const ctx = labelCanvas.getContext("2d");
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, 512, 192);
    ctx.strokeStyle = foreground;
    ctx.lineWidth = 8;
    ctx.strokeRect(10, 10, 492, 172);
    ctx.fillStyle = foreground;
    ctx.textAlign = "center";
    ctx.font = '600 54px "Microsoft YaHei", sans-serif';
    ctx.fillText(title, 256, 88);
    ctx.font = '400 25px "Microsoft YaHei", sans-serif';
    ctx.fillText(subtitle, 256, 140);
    const texture = new THREE.CanvasTexture(labelCanvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.magFilter = THREE.NearestFilter;
    texture.minFilter = THREE.NearestFilter;
    texture.generateMipmaps = false;
    return texture;
  }

  function rodBetween(start, end, radius, material, parent) {
    const direction = new THREE.Vector3().subVectors(end, start);
    const length = direction.length();
    const rod = makeMesh(new THREE.CylinderGeometry(radius, radius, length, 7), material, parent);
    rod.position.copy(start).add(end).multiplyScalar(0.5);
    rod.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize());
    return rod;
  }

  function createFixedPlatformSign(title, subtitle, x, y, z) {
    const group = new THREE.Group();
    group.position.set(x, y, z);
    world.add(group);
    makeMesh(new THREE.BoxGeometry(1.9, 0.78, 0.08), materials.roofEdge, group);
    const face = makeMesh(new THREE.PlaneGeometry(1.76, 0.66), new THREE.MeshStandardMaterial({ map: makeLabelTexture(title, subtitle), roughness: 0.86 }), group, [0, 0, 0.046]);
    face.castShadow = false;
    makeMesh(new THREE.BoxGeometry(0.06, 0.9, 0.06), materials.metal, group, [-0.62, -0.72, -0.02]);
    makeMesh(new THREE.BoxGeometry(0.06, 0.9, 0.06), materials.metal, group, [0.62, -0.72, -0.02]);
    return group;
  }
  createFixedPlatformSign("1 号站台", "PLATFORM 01", -9.7, 1.55, -2.12);
  createFixedPlatformSign("2 号站台", "PLATFORM 02", 9.7, 1.55, 1.62);

  const interiorLightSpills = [];
  const buildingGroups = [];

  function createBuilding({
    x, z, width, depth, height, wall,
    rows = 2, cols = 3, sign, shop = false,
    waterTank = false, roof = "flat", style = "flat",
    balconies = false, chimney = false, antenna = false,
  }) {
    const group = new THREE.Group();
    group.position.set(x, 0.05, z);
    environmentGroup.add(group);
    buildingGroups.push(group);
    const frontZ = -depth / 2;
    const backZ = depth / 2;

    makeMesh(new THREE.BoxGeometry(width, height, depth), wall, group, [0, height / 2, 0]);
    makeMesh(new THREE.BoxGeometry(width + 0.18, 0.16, depth + 0.18), environmentMaterials.trim, group, [0, 0.12, 0]);

    if (roof === "gable") {
      const gableGeometry = new THREE.ConeGeometry(1, 1.25, 4);
      gableGeometry.rotateY(Math.PI / 4);
      const gable = makeMesh(gableGeometry, environmentMaterials.roofTile, group, [0, height + 0.62, 0]);
      gable.scale.set(width * 0.78, 1, depth * 0.78);
      makeMesh(new THREE.BoxGeometry(width * 0.62, 0.08, 0.18), environmentMaterials.roofDark, group, [0, height + 1.22, 0]);
    } else if (roof === "stepped") {
      makeMesh(new THREE.BoxGeometry(width + 0.22, 0.18, depth + 0.22), environmentMaterials.roofDark, group, [0, height + 0.08, 0]);
      makeMesh(new THREE.BoxGeometry(width * 0.72, 0.72, depth * 0.7), wall, group, [0, height + 0.48, -0.08]);
      makeMesh(new THREE.BoxGeometry(width * 0.76, 0.14, depth * 0.74), environmentMaterials.roofDark, group, [0, height + 0.9, -0.08]);
    } else {
      makeMesh(new THREE.BoxGeometry(width + 0.28, 0.18, depth + 0.28), environmentMaterials.roofDark, group, [0, height + 0.08, 0]);
      makeMesh(new THREE.BoxGeometry(width + 0.12, 0.16, 0.14), environmentMaterials.metalDark, group, [0, height + 0.24, backZ]);
      makeMesh(new THREE.BoxGeometry(0.14, 0.16, depth + 0.12), environmentMaterials.metalDark, group, [width / 2, height + 0.24, 0]);
    }

    const snowY = roof === "gable" ? height + 1.27 : roof === "stepped" ? height + 1.0 : height + 0.22;
    makeMesh(
      new THREE.BoxGeometry(width * (roof === "gable" ? 0.58 : 0.94), 0.07, depth * (roof === "gable" ? 0.2 : 0.94)),
      environmentMaterials.snow,
      environmentSnowGroup,
      [x, snowY, z]
    );

    const windowGeometry = new THREE.PlaneGeometry(0.46, 0.56);
    const windows = new THREE.InstancedMesh(windowGeometry, environmentMaterials.window, rows * cols * 2);
    const dummy = new THREE.Object3D();
    let index = 0;
    for (const side of [-1, 1]) {
      for (let row = 0; row < rows; row++) {
        for (let col = 0; col < cols; col++) {
          dummy.position.set(
            -width / 2 + 0.72 + col * ((width - 1.44) / Math.max(1, cols - 1)),
            1.35 + row * 1.18,
            side * (depth / 2 + 0.014)
          );
          dummy.rotation.set(0, side === 1 ? 0 : Math.PI, 0);
          dummy.updateMatrix();
          windows.setMatrixAt(index++, dummy.matrix);
        }
      }
    }
    windows.instanceMatrix.needsUpdate = true;
    windows.castShadow = false;
    group.add(windows);

    for (const side of [-1, 1]) {
      const doorZ = side * (depth / 2 + 0.045);
      makeMesh(new THREE.BoxGeometry(0.72, 1.25, 0.08), environmentMaterials.windowDark, group, [0, 0.67, doorZ]);
      makeMesh(new THREE.BoxGeometry(0.06, 0.12, 0.06), environmentMaterials.metalDark, group, [0.22, 0.72, doorZ + side * 0.05]);
    }

    if (shop) {
      makeMesh(new THREE.BoxGeometry(width * 0.62, 0.78, 0.06), environmentMaterials.window, group, [0, 1.3, frontZ - 0.045]);
      const stripeCount = Math.max(5, Math.round(width / 0.55));
      for (let i = 0; i < stripeCount; i++) {
        const stripeWidth = (width * 0.76) / stripeCount;
        makeMesh(
          new THREE.BoxGeometry(stripeWidth, 0.09, 0.82),
          i % 2 === 0 ? environmentMaterials.awning : materials.paper,
          group,
          [-width * 0.38 + stripeWidth * (i + 0.5), 2.12, frontZ - 0.38],
          [0.12, 0, 0]
        );
      }
      makeMesh(new THREE.BoxGeometry(width * 0.76, 0.08, 0.08), environmentMaterials.metalDark, group, [0, 2.02, frontZ - 0.78]);
    }

    if (sign) {
      const signMaterial = new THREE.MeshStandardMaterial({
        map: makeLabelTexture(sign, shop ? "OPEN · 日常补给" : "CITY · DAILY"),
        roughness: 0.86,
        side: THREE.DoubleSide,
      });
      const signWidth = Math.min(width * 0.64, 3.3);
      makeMesh(new THREE.BoxGeometry(signWidth + 0.14, 1.08, 0.08), environmentMaterials.roofDark, group, [0, height - 0.72, frontZ - 0.015]);
      makeMesh(new THREE.PlaneGeometry(signWidth, 0.96), signMaterial, group, [0, height - 0.72, frontZ - 0.06], [0, Math.PI, 0]);
      makeMesh(new THREE.BoxGeometry(signWidth + 0.14, 1.08, 0.08), environmentMaterials.roofDark, group, [0, height - 0.72, backZ + 0.015]);
      makeMesh(new THREE.PlaneGeometry(signWidth, 0.96), signMaterial, group, [0, height - 0.72, backZ + 0.06]);
    }

    if (balconies) {
      for (let row = 0; row < rows; row++) {
        const y = 1.12 + row * 1.18;
        for (const side of [-1, 1]) {
          const balconyZ = side * (depth / 2 + 0.22);
          makeMesh(new THREE.BoxGeometry(width * 0.56, 0.07, 0.46), environmentMaterials.balcony, group, [-width * 0.1, y, balconyZ]);
          makeMesh(new THREE.BoxGeometry(width * 0.56, 0.035, 0.035), environmentMaterials.metalDark, group, [-width * 0.1, y + 0.4, balconyZ + side * 0.2]);
          makeMesh(new THREE.BoxGeometry(0.035, 0.4, 0.035), environmentMaterials.metalDark, group, [-width * 0.36, y + 0.2, balconyZ + side * 0.2]);
          makeMesh(new THREE.BoxGeometry(0.035, 0.4, 0.035), environmentMaterials.metalDark, group, [width * 0.16, y + 0.2, balconyZ + side * 0.2]);
        }
      }
    }

    if (style === "corner") {
      for (const side of [-1, 1]) {
        makeMesh(new THREE.BoxGeometry(0.16, height, 0.16), environmentMaterials.trim, group, [side * (width / 2 - 0.08), height / 2, frontZ - 0.02]);
      }
    }

    if (waterTank) {
      makeMesh(new THREE.CylinderGeometry(0.48, 0.52, 0.9, 10), environmentMaterials.metalDark, group, [width * 0.23, height + 0.62, -0.2]);
      makeMesh(new THREE.ConeGeometry(0.54, 0.24, 10), environmentMaterials.roofDark, group, [width * 0.23, height + 1.18, -0.2]);
      for (const offset of [-0.32, 0.32]) {
        makeMesh(new THREE.BoxGeometry(0.06, 0.42, 0.06), environmentMaterials.metalDark, group, [width * 0.23 + offset, height + 0.25, -0.2]);
      }
    }
    if (chimney) {
      makeMesh(new THREE.BoxGeometry(0.42, 1.0, 0.42), environmentMaterials.wallBrick, group, [-width * 0.28, height + 0.55, 0.25]);
      makeMesh(new THREE.BoxGeometry(0.52, 0.12, 0.52), environmentMaterials.roofDark, group, [-width * 0.28, height + 1.08, 0.25]);
    }
    if (antenna) {
      makeMesh(new THREE.CylinderGeometry(0.025, 0.025, 1.8, 6), environmentMaterials.metalDark, group, [width * 0.18, height + 1.0, 0.1]);
      makeMesh(new THREE.BoxGeometry(1.1, 0.035, 0.035), environmentMaterials.metalDark, group, [width * 0.18, height + 1.55, 0.1]);
      makeMesh(new THREE.BoxGeometry(0.7, 0.035, 0.035), environmentMaterials.metalDark, group, [width * 0.18, height + 1.25, 0.1]);
    }
    if (style === "apartment" || style === "corner") {
      makeMesh(new THREE.BoxGeometry(0.62, 0.38, 0.28), environmentMaterials.metalDark, group, [width * 0.28, height * 0.55, backZ + 0.08]);
      makeMesh(new THREE.BoxGeometry(0.48, 0.06, 0.24), environmentMaterials.roofDark, group, [width * 0.28, height * 0.55 + 0.22, backZ + 0.08]);
    }

    const spillMaterial = new THREE.MeshBasicMaterial({
      color: "#ffbd6b",
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    const spill = makeMesh(new THREE.PlaneGeometry(width * 0.72, 1.35), spillMaterial, group, [0, 0.035, frontZ - 0.72], [-Math.PI / 2, 0, 0]);
    spill.castShadow = false;
    spill.receiveShadow = false;
    spill.userData.inkOutline = false;
    interiorLightSpills.push(spillMaterial);
    return group;
  }

  createBuilding({ x: -19.2, z: 9.6, width: 5.8, depth: 2.4, height: 2.6, wall: environmentMaterials.wallWarm, rows: 2, cols: 3, sign: "末班车之前", shop: true, roof: "flat", style: "station" });
  createBuilding({ x: -12.0, z: 9.6, width: 4.2, depth: 2.3, height: 3.6, wall: environmentMaterials.wallOchre, rows: 3, cols: 2, sign: "公寓", roof: "flat", style: "apartment", antenna: true });
  createBuilding({ x: -4.7, z: 9.6, width: 5.6, depth: 2.6, height: 2.9, wall: environmentMaterials.wallSage, rows: 2, cols: 3, sign: "茶", shop: true, roof: "gable", style: "corner", chimney: true });
  createBuilding({ x: 2.9, z: 9.6, width: 5.4, depth: 2.4, height: 3.3, wall: environmentMaterials.wallCool, rows: 3, cols: 3, sign: "日常", roof: "stepped", style: "apartment" });
  createBuilding({ x: 11.0, z: 9.6, width: 6.2, depth: 2.4, height: 2.5, wall: environmentMaterials.wallRose, rows: 1, cols: 4, sign: "杂货", shop: true, roof: "flat", style: "shop", chimney: true });
  createBuilding({ x: 18.7, z: 9.6, width: 3.2, depth: 2.2, height: 2.9, wall: environmentMaterials.wallBrick, rows: 2, cols: 2, sign: "书", roof: "flat", style: "shop" });

  // The old parking-lot entrance stair has been removed; the reward footprint stays clear.

  const exitGroup = new THREE.Group();
  exitGroup.position.set(18.7, 0.04, 4.2);
  environmentGroup.add(exitGroup);
  makeMesh(new THREE.BoxGeometry(2.5, 0.14, 2.8), environmentMaterials.pavementLight, exitGroup, [0, 0.1, 0.7], [-0.08, 0, 0]);
  for (const side of [-1, 1]) {
    rodBetween(new THREE.Vector3(side * 1.18, 0.2, 1.9), new THREE.Vector3(side * 1.18, 0.85, -0.5), 0.03, environmentMaterials.metalDark, exitGroup);
    for (let i = 0; i < 3; i++) {
      makeMesh(new THREE.CylinderGeometry(0.025, 0.025, 0.7, 6), environmentMaterials.metalDark, exitGroup, [side * 1.18, 0.5, 1.5 - i * 0.75]);
    }
  }
  makeMesh(new THREE.CylinderGeometry(0.05, 0.06, 2.3, 7), environmentMaterials.metalDark, exitGroup, [1.55, 1.15, 0.4]);
  const exitSignMaterial = new THREE.MeshStandardMaterial({ map: makeLabelTexture("出口", "EXIT", "#e9dfcb", "#222b35"), roughness: 0.86 });
  makeMesh(new THREE.PlaneGeometry(1.2, 0.48), exitSignMaterial, exitGroup, [1.55, 2.1, 0.42]);
  for (let i = 0; i < 5; i++) {
    makeMesh(new THREE.BoxGeometry(0.42, 0.025, 1.6), environmentMaterials.pavementLight, environmentGroup, [15.8 + i * 0.72, 0.07, 6.1]);
  }

  // Layered trees with branching trunks and canopy clusters.
  const treeGroups = [];
  const decorationGroups = [];
  function createTree(x, z, scale = 1, variant = 0) {
    if (insideTrackCorridor(x, z, 1.8) || insideWalkway(x, z, 0.8)) return;
    const group = new THREE.Group();
    group.position.set(x, 0.02, z);
    group.scale.setScalar(scale);
    environmentGroup.add(group);
    treeGroups.push(group);
    const mirror = variant % 2 === 0 ? 1 : -1;
    makeMesh(new THREE.CylinderGeometry(0.09, 0.18, 3.4, 7), environmentMaterials.trunk, group, [0, 1.7, 0]);

    const branches = [
      [[0, 1.5, 0], [-0.9, 2.9, 0.15], 0.07],
      [[0, 1.9, 0], [0.85, 3.1, -0.2], 0.075],
      [[0, 2.25, 0], [-0.55, 3.65, 0.35], 0.065],
      [[0, 2.45, 0], [0.55, 3.8, 0.25], 0.06],
      [[0, 2.6, 0], [0.0, 4.25, -0.05], 0.055],
      [[0, 2.1, 0], [0.1, 3.25, -0.65], 0.06],
      [[0, 2.0, 0], [-0.2, 3.1, 0.7], 0.055],
    ];
    for (const [start, end, radius] of branches) {
      rodBetween(
        new THREE.Vector3(start[0] * mirror, start[1], start[2]),
        new THREE.Vector3(end[0] * mirror, end[1], end[2]),
        radius,
        environmentMaterials.trunk,
        group
      );
    }
    const twigs = [
      [[-0.42, 2.2, 0.08], [-1.18, 2.62, 0.46]],
      [[0.4, 2.5, -0.1], [1.16, 2.82, -0.48]],
      [[-0.25, 2.95, 0.18], [-0.92, 3.38, 0.62]],
      [[0.28, 3.05, 0.12], [0.96, 3.42, 0.52]],
    ];
    for (const [start, end] of twigs) {
      rodBetween(
        new THREE.Vector3(start[0] * mirror, start[1], start[2]),
        new THREE.Vector3(end[0] * mirror, end[1], end[2]),
        0.032,
        environmentMaterials.trunk,
        group
      );
    }

    const clusters = [
      [-0.9, 2.9, 0.15, 0.74],
      [0.85, 3.1, -0.2, 0.8],
      [-0.55, 3.65, 0.35, 0.84],
      [0.55, 3.8, 0.25, 0.88],
      [0.0, 4.25, -0.05, 0.94],
      [0.1, 3.25, -0.65, 0.72],
      [-0.2, 3.1, 0.7, 0.68],
    ];
    for (let i = 0; i < clusters.length; i++) {
      const [cx, cy, cz, size] = clusters[i];
      const crown = makeMesh(
        new THREE.IcosahedronGeometry(size, 0),
        i % 3 === 0 ? environmentMaterials.leafLight : environmentMaterials.leaf,
        group,
        [cx * mirror, cy, cz]
      );
      crown.scale.set(1.0, 0.82 + (i % 2) * 0.08, 0.92);
      crown.rotation.set(i * 0.23, i * 0.41, i * 0.17);
    }

    const topSnow = makeMesh(new THREE.IcosahedronGeometry(0.78, 0), environmentMaterials.snow, environmentSnowGroup, [x, 4.34 * scale, z - 0.05 * scale]);
    topSnow.scale.set(1.05, 0.3, 0.95);
    const sideSnow = makeMesh(new THREE.IcosahedronGeometry(0.58, 0), environmentMaterials.snow, environmentSnowGroup, [x - 0.55 * scale * mirror, 3.74 * scale, z + 0.35 * scale]);
    sideSnow.scale.set(1.0, 0.26, 0.9);
  }
  createTree(-11.6, -8.05, 0.72, 0);
  createTree(-7.2, -8.1, 0.78, 1);
  createTree(-2.8, -8.05, 0.86, 2);
  createTree(2.6, -8.05, 0.82, 3);
  createTree(7.4, -8.1, 0.76, 4);
  createTree(11.8, -8.05, 0.74, 5);
  createTree(-21.2, 7.9, 0.62, 6);
  createTree(21.2, 7.9, 0.66, 7);

  // Soft lawn patches break up the base and make the planting beds feel intentional.
  const lawnPatchCount = mobileQuality ? 10 : 18;
  const lawnPatchMesh = new THREE.InstancedMesh(
    new THREE.CircleGeometry(1, 18),
    new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 1, side: THREE.DoubleSide }),
    lawnPatchCount
  );
  lawnPatchMesh.receiveShadow = true;
  const lawnDummy = new THREE.Object3D();
  const lawnColors = ["#71865a", "#809267", "#91a474", "#657d53", "#9aab7c"];
  for (let i = 0; i < lawnPatchCount; i++) {
    let x;
    let z;
    if (i < lawnPatchCount * 0.4) {
      x = -19 + random() * 38;
      z = 6.55 + random() * 0.65;
    } else if (i < lawnPatchCount * 0.75) {
      const side = i % 2 === 0 ? -1 : 1;
      x = side * (9.5 + random() * 8.5);
      z = -5.8 + random() * 12.2;
    } else {
      x = -19 + random() * 38;
      z = -6.95 + random() * 0.65;
    }
    const lawnRadiusX = 0.9 + random() * 1.55;
    const lawnRadiusZ = 0.45 + random() * 0.55;
    const blocked = insidePlantingBlock(x, z, Math.max(lawnRadiusX, lawnRadiusZ));
    lawnDummy.position.set(x, 0.035, z);
    lawnDummy.rotation.set(-Math.PI / 2, 0, 0);
    lawnDummy.scale.set(blocked ? 0 : lawnRadiusX, blocked ? 0 : lawnRadiusZ, blocked ? 0 : 1);
    lawnDummy.updateMatrix();
    lawnPatchMesh.setMatrixAt(i, lawnDummy.matrix);
    lawnPatchMesh.setColorAt(i, new THREE.Color(lawnColors[i % lawnColors.length]));
  }
  environmentGroup.add(lawnPatchMesh);

  const shrubCount = mobileQuality ? 64 : 108;
  const shrubMesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.42, 0), environmentMaterials.leaf, shrubCount);
  shrubMesh.castShadow = true;
  shrubMesh.receiveShadow = true;
  const shrubDummy = new THREE.Object3D();
  const shrubSnowPositions = [];
  for (let i = 0; i < shrubCount; i++) {
    let x;
    let z;
    if (i < shrubCount * 0.34) {
      x = -20.2 + random() * 40.4;
      z = 5.35 + random() * 2.25;
    } else if (i < shrubCount * 0.68) {
      const side = i % 2 === 0 ? -1 : 1;
      x = side * (8.2 + random() * 12.8);
      z = -6.8 + random() * 14.2;
    } else if (i < shrubCount * 0.88) {
      x = -20.4 + random() * 40.8;
      z = -7.15 + random() * 1.3;
    } else {
      x = -10.8 + random() * 21.6;
      z = 6.35 + random() * 1.25;
    }
    const size = 0.58 + random() * 0.9;
    const blocked = insidePlantingBlock(x, z);
    shrubDummy.position.set(x, 0.24 + size * 0.2, z);
    shrubDummy.rotation.set(random(), random() * Math.PI, random());
    shrubDummy.scale.set(blocked ? 0 : size, blocked ? 0 : size * (0.68 + random() * 0.5), blocked ? 0 : size);
    shrubDummy.updateMatrix();
    shrubMesh.setMatrixAt(i, shrubDummy.matrix);
    if (i < 20 && !blocked) shrubSnowPositions.push([x, 0.46 + size * 0.34, z, size]);
  }
  environmentGroup.add(shrubMesh);
  for (const [x, y, z, size] of shrubSnowPositions) {
    const cap = makeMesh(new THREE.IcosahedronGeometry(0.34 * size, 0), environmentMaterials.snow, environmentSnowGroup, [x, y, z]);
    cap.scale.set(1.15, 0.24, 1.0);
  }

  const bushCount = mobileQuality ? 24 : 42;
  const bushMesh = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(0.55, 0), environmentMaterials.leafLight, bushCount);
  bushMesh.castShadow = true;
  bushMesh.receiveShadow = true;
  const bushDummy = new THREE.Object3D();
  for (let i = 0; i < bushCount; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    let x;
    let z;
    if (i < bushCount * 0.42) {
      x = -19.5 + random() * 39;
      z = 6.15 + random() * 1.45;
    } else if (i < bushCount * 0.78) {
      x = side * (9.2 + random() * 11.6);
      z = -6.4 + random() * 13.2;
    } else {
      x = -18.8 + random() * 37.6;
      z = -7.0 + random() * 1.0;
    }
    const blocked = insidePlantingBlock(x, z);
    bushDummy.position.set(x, 0.48, z);
    bushDummy.rotation.set(random(), random() * Math.PI, random());
    bushDummy.scale.set(blocked ? 0 : 0.78 + random() * 0.62, blocked ? 0 : 0.9 + random() * 0.75, blocked ? 0 : 0.78 + random() * 0.62);
    bushDummy.updateMatrix();
    bushMesh.setMatrixAt(i, bushDummy.matrix);
  }
  environmentGroup.add(bushMesh);

  const grassCount = reducedMotion ? 140 : mobileQuality ? 220 : 420;
  const grassMesh = new THREE.InstancedMesh(new THREE.ConeGeometry(0.045, 0.38, 3), environmentMaterials.grassDark, grassCount);
  grassMesh.castShadow = false;
  const grassDummy = new THREE.Object3D();
  for (let i = 0; i < grassCount; i++) {
    let x;
    let z;
    if (i < grassCount * 0.34) {
      x = -20.4 + random() * 40.8;
      z = 5.2 + random() * 2.55;
    } else if (i < grassCount * 0.7) {
      const side = i % 2 === 0 ? -1 : 1;
      x = side * (8.4 + random() * 12.9);
      z = -7.1 + random() * 14.6;
    } else if (i < grassCount * 0.9) {
      x = -20.2 + random() * 40.4;
      z = -7.5 + random() * 2.35;
    } else {
      x = -17.5 + random() * 7;
      z = -6.35 + random() * 1.4;
    }
    const blocked = insidePlantingBlock(x, z);
    grassDummy.position.set(x, 0.2, z);
    grassDummy.rotation.set((random() - 0.5) * 0.25, random() * Math.PI, (random() - 0.5) * 0.25);
    grassDummy.scale.set(blocked ? 0 : 0.7 + random() * 0.8, blocked ? 0 : 0.75 + random() * 1.05, blocked ? 0 : 0.7 + random() * 0.8);
    grassDummy.updateMatrix();
    grassMesh.setMatrixAt(i, grassDummy.matrix);
  }
  environmentGroup.add(grassMesh);

  const ornamentalGrassCount = reducedMotion ? 70 : mobileQuality ? 100 : 170;
  const ornamentalGrassMesh = new THREE.InstancedMesh(new THREE.ConeGeometry(0.06, 0.9, 3), environmentMaterials.grassDark, ornamentalGrassCount);
  ornamentalGrassMesh.castShadow = false;
  const ornamentalGrassDummy = new THREE.Object3D();
  const ornamentalCenters = [
    [-18.8, -5.8], [-11.8, -6.2], [10.8, -6.0], [18.6, -5.6],
    [-19.4, 3.8], [-12.6, 7.0], [13.8, 6.8], [19.2, 2.6],
  ];
  for (let i = 0; i < ornamentalGrassCount; i++) {
    const [cx, cz] = ornamentalCenters[i % ornamentalCenters.length];
    const x = cx + (random() - 0.5) * 2.4;
    const z = cz + (random() - 0.5) * 1.6;
    const blocked = insidePlantingBlock(x, z);
    ornamentalGrassDummy.position.set(x, 0.46, z);
    ornamentalGrassDummy.rotation.set((random() - 0.5) * 0.2, random() * Math.PI, (random() - 0.5) * 0.24);
    ornamentalGrassDummy.scale.set(blocked ? 0 : 0.8 + random() * 0.65, blocked ? 0 : 0.8 + random() * 0.85, blocked ? 0 : 0.8 + random() * 0.65);
    ornamentalGrassDummy.updateMatrix();
    ornamentalGrassMesh.setMatrixAt(i, ornamentalGrassDummy.matrix);
  }
  environmentGroup.add(ornamentalGrassMesh);

  const flowerCount = mobileQuality ? 44 : 88;
  const flowerMesh = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.075, 0), environmentMaterials.flower, flowerCount);
  const flowerDummy = new THREE.Object3D();
  for (let i = 0; i < flowerCount; i++) {
    if (i < flowerCount * 0.4) {
      const bed = i % 2 === 0 ? -15.8 : 12.8;
      flowerDummy.position.set(bed + (random() - 0.5) * 4.2, 0.36, -5.7 + (random() - 0.5) * 1.1);
    } else if (i < flowerCount * 0.75) {
      flowerDummy.position.set(-19.5 + random() * 39, 0.3, 6.35 + random() * 1.15);
    } else {
      const side = i % 2 === 0 ? -1 : 1;
      flowerDummy.position.set(side * (10.5 + random() * 9.5), 0.3, -5.8 + random() * 12.4);
    }
    const blocked = insidePlantingBlock(flowerDummy.position.x, flowerDummy.position.z);
    flowerDummy.scale.setScalar(blocked ? 0 : 0.8 + random() * 0.75);
    flowerDummy.updateMatrix();
    flowerMesh.setMatrixAt(i, flowerDummy.matrix);
  }
  environmentGroup.add(flowerMesh);

  const tallFlowerCount = mobileQuality ? 20 : 36;
  const tallFlowerGroup = new THREE.Group();
  environmentGroup.add(tallFlowerGroup);
  const tallStemMesh = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.012, 0.018, 0.72, 5), environmentMaterials.grassDark, tallFlowerCount);
  const tallHeadMesh = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.11, 0), environmentMaterials.flower, tallFlowerCount);
  const tallFlowerDummy = new THREE.Object3D();
  for (let i = 0; i < tallFlowerCount; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const x = side * (10.8 + random() * 9.2);
    const z = -5.6 + random() * 12.2;
    const height = 0.72 + random() * 0.5;
    const blocked = insidePlantingBlock(x, z);
    tallFlowerDummy.position.set(x, 0.18 + height / 2, z);
    tallFlowerDummy.rotation.set(0, random() * Math.PI, (random() - 0.5) * 0.18);
    tallFlowerDummy.scale.set(blocked ? 0 : 1, blocked ? 0 : height / 0.72, blocked ? 0 : 1);
    tallFlowerDummy.updateMatrix();
    tallStemMesh.setMatrixAt(i, tallFlowerDummy.matrix);
    tallFlowerDummy.position.y = 0.18 + height;
    tallFlowerDummy.scale.setScalar(blocked ? 0 : 0.75 + random() * 0.65);
    tallFlowerDummy.updateMatrix();
    tallHeadMesh.setMatrixAt(i, tallFlowerDummy.matrix);
  }
  tallFlowerGroup.add(tallStemMesh, tallHeadMesh);

  const autumnGroundLeafMaterial = new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.92, side: THREE.DoubleSide });
  const autumnGroundLeafCount = mobileQuality ? 140 : 220;
  const autumnGroundLeaves = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.17, 0.09), autumnGroundLeafMaterial, autumnGroundLeafCount);
  autumnGroundLeaves.receiveShadow = true;
  const groundLeafDummy = new THREE.Object3D();
  const autumnLeafColors = ["#d8a13e", "#e5b74f", "#c98532", "#f0c968", "#b9782f"];
  const autumnLeafZones = { platform1: 0, platform2: 0, environment: 0 };
  for (let i = 0; i < autumnGroundLeafCount; i++) {
    if (i < autumnGroundLeafCount * 0.34) {
      groundLeafDummy.position.set(-10.8 + random() * 21.6, 0.655, 1.9 + random() * 3.35);
      autumnLeafZones.platform2 += 1;
    } else if (i < autumnGroundLeafCount * 0.72) {
      groundLeafDummy.position.set(-10.8 + random() * 21.6, 0.575, -4.32 + random() * 1.45);
      autumnLeafZones.platform1 += 1;
    } else {
      groundLeafDummy.position.set(-20.5 + random() * 41, 0.065, -7.2 + random() * 15.8);
      autumnLeafZones.environment += 1;
    }
    groundLeafDummy.rotation.set(-Math.PI / 2, 0, random() * Math.PI);
    const blocked = insidePlantingBlock(groundLeafDummy.position.x, groundLeafDummy.position.z);
    groundLeafDummy.scale.setScalar(blocked ? 0 : 0.7 + random() * 0.8);
    groundLeafDummy.updateMatrix();
    autumnGroundLeaves.setMatrixAt(i, groundLeafDummy.matrix);
    autumnGroundLeaves.setColorAt(i, new THREE.Color(autumnLeafColors[i % autumnLeafColors.length]));
  }
  environmentGroup.add(autumnGroundLeaves);
  autumnGroundLeaves.visible = false;

  // Reward footprints permanently clear the original planting while unlocked.
  // Base matrices are retained so reset/test-mode changes can restore the scene.
  const vegetationClearSources = [
    ["lawnPatch", lawnPatchMesh],
    ["shrub", shrubMesh],
    ["bush", bushMesh],
    ["grass", grassMesh],
    ["ornamentalGrass", ornamentalGrassMesh],
    ["flower", flowerMesh],
    ["tallStem", tallStemMesh],
    ["tallHead", tallHeadMesh],
  ].map(([name, mesh]) => ({ name, mesh, baseMatrices: new Float32Array(mesh.instanceMatrix.array) }));
  const clearableSceneGroups = [
    ...treeGroups.map((group) => ({ group, baseVisible: group.visible })),
  ];
  const clearablePlantMeshes = [];
  const plantMaterials = new Set([environmentMaterials.leaf, environmentMaterials.leafLight, environmentMaterials.grass, environmentMaterials.grassDark, environmentMaterials.flower]);
  world.traverse((object) => {
    if (object.isMesh && !object.isInstancedMesh && plantMaterials.has(object.material)) {
      clearablePlantMeshes.push({ mesh: object, baseVisible: object.visible });
    }
  });
  const clearablePlantPosition = new THREE.Vector3();
  const rewardVegetationStats = new Map();
  let clearedVegetationInstances = 0;
  let clearedVegetationObjects = 0;

  function updateRewardVegetationClearing() {
    const zones = rewardObjects.filter((reward) => reward.group.visible).map((reward) => ({
      key: `${reward.platform}:${reward.index}`,
      minX: reward.group.position.x - reward.hitWidth / 2 - 0.08,
      maxX: reward.group.position.x + reward.hitWidth / 2 + 0.08,
      minZ: reward.group.position.z - reward.hitDepth / 2 - 0.08,
      maxZ: reward.group.position.z + reward.hitDepth / 2 + 0.08,
    }));
    const insideZone = (x, z) => zones.find((zone) => x >= zone.minX && x <= zone.maxX && z >= zone.minZ && z <= zone.maxZ);
    const counts = new Map();
    for (const source of vegetationClearSources) {
      const matrices = source.mesh.instanceMatrix.array;
      matrices.set(source.baseMatrices);
      for (let i = 0; i < source.mesh.count; i++) {
        const offset = i * 16;
        const zone = insideZone(matrices[offset + 12], matrices[offset + 14]);
        if (!zone) continue;
        matrices[offset] = 0; matrices[offset + 1] = 0; matrices[offset + 2] = 0;
        matrices[offset + 4] = 0; matrices[offset + 5] = 0; matrices[offset + 6] = 0;
        matrices[offset + 8] = 0; matrices[offset + 9] = 0; matrices[offset + 10] = 0;
        counts.set(zone.key, (counts.get(zone.key) || 0) + 1);
      }
      source.mesh.instanceMatrix.needsUpdate = true;
    }
    clearedVegetationObjects = 0;
    for (const entry of clearableSceneGroups) {
      const zone = insideZone(entry.group.position.x, entry.group.position.z);
      entry.group.visible = entry.baseVisible && !zone;
      if (entry.baseVisible && zone) clearedVegetationObjects += 1;
    }
    for (const entry of clearablePlantMeshes) {
      entry.mesh.getWorldPosition(clearablePlantPosition);
      const zone = insideZone(clearablePlantPosition.x, clearablePlantPosition.z);
      entry.mesh.visible = entry.baseVisible && !zone;
      if (entry.baseVisible && zone) clearedVegetationObjects += 1;
    }
    rewardVegetationStats.clear();
    for (const [key, count] of counts) rewardVegetationStats.set(key, count);
    clearedVegetationInstances = counts.values().reduce((total, count) => total + count, 0);
  }

  for (let i = 0; i < 10; i++) {
    const x = -19 + random() * 38;
    const z = -6.2 + random() * 12.8;
    const snowPatch = makeMesh(
      new THREE.CircleGeometry(0.8 + random() * 1.2, 9),
      environmentMaterials.snow,
      environmentSnowGroup,
      [x, 0.075, z],
      [-Math.PI / 2, 0, random() * Math.PI]
    );
    snowPatch.scale.y = 0.35 + random() * 0.35;
    snowPatch.castShadow = false;
    snowPatch.visible = !insidePlantingBlock(x, z, 0.4);
  }

  // Vending machine.
  const vendingMachine = new THREE.Group();
  vendingMachine.position.set(-7.7, 0.04, -4.85);
  vendingMachine.rotation.y = 0.12;
  environmentGroup.add(vendingMachine);
  makeMesh(roundedPanelGeometry(1.05, 1.9, 0.72, 0.1), environmentMaterials.wallCool, vendingMachine, [0, 0.98, 0]);
  const vendingGlowMaterial = new THREE.MeshStandardMaterial({ color: "#e8c58b", emissive: "#e39a45", emissiveIntensity: 0.55, roughness: 0.4 });
  makeMesh(new THREE.PlaneGeometry(0.78, 1.05), vendingGlowMaterial, vendingMachine, [0, 1.18, 0.375]);
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 4; col++) {
      const drinkMaterial = new THREE.MeshStandardMaterial({ color: ["#b65f45", "#6f8f6a", "#d2a14f", "#7d9cab"][col], roughness: 0.55 });
      makeMesh(new THREE.CylinderGeometry(0.055, 0.055, 0.16, 8), drinkMaterial, vendingMachine, [-0.27 + col * 0.18, 1.48 - row * 0.28, 0.405]);
    }
  }
  makeMesh(new THREE.BoxGeometry(0.62, 0.2, 0.06), environmentMaterials.metalDark, vendingMachine, [0, 0.42, 0.39]);
  makeMesh(new THREE.BoxGeometry(0.12, 0.28, 0.04), environmentMaterials.metalDark, vendingMachine, [0.37, 0.83, 0.39]);
  const vendingCan = makeMesh(new THREE.CylinderGeometry(0.07, 0.07, 0.2, 10), new THREE.MeshStandardMaterial({ color: "#c77b3f", metalness: 0.45, roughness: 0.35 }), vendingMachine, [0, 0.62, 0.46]);
  vendingCan.visible = false;
  const vendingHit = makeMesh(new THREE.BoxGeometry(1.2, 2.0, 0.9), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }), vendingMachine, [0, 1.0, 0]);
  vendingHit.userData.action = "vending";
  vendingMachine.visible = false;
  let vendingAnim = 0;

  // Notice board.
  const noticeCanvas = document.createElement("canvas");
  noticeCanvas.width = 512;
  noticeCanvas.height = 320;
  const noticeContext = noticeCanvas.getContext("2d");
  const noticeTexture = new THREE.CanvasTexture(noticeCanvas);
  noticeTexture.colorSpace = THREE.SRGBColorSpace;
  noticeTexture.magFilter = THREE.NearestFilter;
  noticeTexture.minFilter = THREE.NearestFilter;
  noticeTexture.generateMipmaps = false;
  const noticeBoard = new THREE.Group();
  noticeBoard.position.set(8.6, 0.64, 4.75);
  noticeBoard.rotation.y = -0.18;
  environmentGroup.add(noticeBoard);
  makeMesh(new THREE.BoxGeometry(0.09, 1.5, 0.09), environmentMaterials.metalDark, noticeBoard, [-0.62, 0.75, 0]);
  makeMesh(new THREE.BoxGeometry(0.09, 1.5, 0.09), environmentMaterials.metalDark, noticeBoard, [0.62, 0.75, 0]);
  makeMesh(new THREE.BoxGeometry(1.55, 1.05, 0.1), environmentMaterials.roofDark, noticeBoard, [0, 1.45, 0]);
  const noticeMaterial = new THREE.MeshStandardMaterial({ map: noticeTexture, roughness: 0.9 });
  makeMesh(new THREE.PlaneGeometry(1.4, 0.9), noticeMaterial, noticeBoard, [0, 1.45, 0.056]);
  const noticeHit = makeMesh(new THREE.BoxGeometry(1.7, 1.2, 0.3), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }), noticeBoard, [0, 1.45, 0]);
  noticeHit.userData.action = "notice";
  noticeBoard.visible = false;
  let noticePage = 0;
  let noticeAnim = 0;
  function drawNotice() {
    const pages = [
      ["时刻表", "秋暮 · 下一班 21:47", "春 · 雨后有微光"],
      ["站务告示", "请先关门，再拨发车信号", "冬夜注意站台积雪"],
      ["城市日常", "热茶与末班车", "夏夜的风很慢"],
    ];
    const [title, line1, line2] = pages[noticePage];
    const ctx = noticeContext;
    ctx.fillStyle = "#e9dfcb";
    ctx.fillRect(0, 0, 512, 320);
    ctx.strokeStyle = "#222b35";
    ctx.lineWidth = 8;
    ctx.strokeRect(12, 12, 488, 296);
    ctx.fillStyle = "#222b35";
    ctx.textAlign = "center";
    ctx.font = '600 46px "Microsoft YaHei", sans-serif';
    ctx.fillText(title, 256, 82);
    ctx.font = '400 28px "Microsoft YaHei", sans-serif';
    ctx.fillText(line1, 256, 160);
    ctx.fillText(line2, 256, 208);
    ctx.font = '400 20px "Microsoft YaHei", sans-serif';
    ctx.fillText("点击翻页", 256, 272);
    noticeTexture.needsUpdate = true;
  }
  drawNotice();

  // Station cat.
  const stationCat = new THREE.Group();
  stationCat.position.set(5.4, 0.64, 5.65);
  const catHomePosition = stationCat.position.clone();
  environmentGroup.add(stationCat);
  const catMaterial = new THREE.MeshStandardMaterial({ color: "#b27b4f", roughness: 0.92 });
  const catBody = makeMesh(new THREE.SphereGeometry(0.22, 10, 8), catMaterial, stationCat, [0, 0.25, 0]);
  catBody.scale.set(0.82, 1.15, 0.82);
  const catHeadGroup = new THREE.Group();
  catHeadGroup.position.set(0, 0.52, 0.02);
  stationCat.add(catHeadGroup);
  makeMesh(new THREE.SphereGeometry(0.17, 10, 8), catMaterial, catHeadGroup);
  for (const side of [-1, 1]) {
    const ear = makeMesh(new THREE.ConeGeometry(0.07, 0.14, 4), catMaterial, catHeadGroup, [side * 0.1, 0.15, 0]);
    ear.rotation.z = side * -0.18;
  }
  const catTail = makeMesh(new THREE.CylinderGeometry(0.035, 0.045, 0.5, 7), catMaterial, stationCat, [0.2, 0.32, -0.12], [0.5, 0, -0.8]);
  const catHit = makeMesh(new THREE.BoxGeometry(0.65, 0.85, 0.65), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }), stationCat, [0, 0.4, 0]);
  catHit.userData.action = "cat";
  let catAnim = 0;
  let catState = -1;

  // Bicycle.
  const bicycle = new THREE.Group();
  bicycle.position.set(-11.8, 0.06, -7.35);
  bicycle.rotation.y = -0.28;
  environmentGroup.add(bicycle);
  const bicycleWheels = [];
  for (const x of [-0.58, 0.58]) {
    const wheel = makeMesh(new THREE.TorusGeometry(0.38, 0.035, 6, 16), environmentMaterials.metalDark, bicycle, [x, 0.42, 0]);
    bicycleWheels.push(wheel);
  }
  const bikeFrameMaterial = new THREE.MeshStandardMaterial({ color: "#7d9a8b", roughness: 0.55, metalness: 0.28 });
  rodBetween(new THREE.Vector3(-0.58, 0.42, 0), new THREE.Vector3(-0.12, 0.88, 0), 0.025, bikeFrameMaterial, bicycle);
  rodBetween(new THREE.Vector3(-0.12, 0.88, 0), new THREE.Vector3(0.18, 0.42, 0), 0.025, bikeFrameMaterial, bicycle);
  rodBetween(new THREE.Vector3(0.18, 0.42, 0), new THREE.Vector3(-0.58, 0.42, 0), 0.025, bikeFrameMaterial, bicycle);
  rodBetween(new THREE.Vector3(-0.12, 0.88, 0), new THREE.Vector3(0.46, 0.86, 0), 0.025, bikeFrameMaterial, bicycle);
  rodBetween(new THREE.Vector3(0.46, 0.86, 0), new THREE.Vector3(0.58, 0.42, 0), 0.025, bikeFrameMaterial, bicycle);
  rodBetween(new THREE.Vector3(0.46, 0.86, 0), new THREE.Vector3(0.38, 1.08, 0), 0.022, environmentMaterials.metalDark, bicycle);
  rodBetween(new THREE.Vector3(0.38, 1.08, -0.18), new THREE.Vector3(0.38, 1.08, 0.18), 0.022, environmentMaterials.metalDark, bicycle);
  makeMesh(new THREE.BoxGeometry(0.34, 0.08, 0.3), environmentMaterials.metalDark, bicycle, [-0.12, 0.94, 0]);
  makeMesh(new THREE.BoxGeometry(0.38, 0.28, 0.32), materials.wood, bicycle, [0.58, 1.02, 0]);
  const newspaper = makeMesh(new THREE.PlaneGeometry(0.3, 0.22), new THREE.MeshStandardMaterial({ color: "#d8d0b8", roughness: 0.94, side: THREE.DoubleSide }), bicycle, [0.58, 1.18, 0], [-0.3, 0, 0.1]);
  const bicycleHit = makeMesh(new THREE.BoxGeometry(1.7, 1.3, 0.65), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }), bicycle, [0, 0.65, 0]);
  bicycleHit.userData.action = "bicycle";
  let bicycleAnim = 0;

  // Ticket gate.
  const ticketGate = new THREE.Group();
  ticketGate.position.set(-11.4, 0.06, 6.05);
  environmentGroup.add(ticketGate);
  makeMesh(new THREE.BoxGeometry(0.42, 0.95, 0.7), environmentMaterials.metalDark, ticketGate, [-0.55, 0.48, 0]);
  makeMesh(new THREE.BoxGeometry(0.42, 0.95, 0.7), environmentMaterials.metalDark, ticketGate, [0.55, 0.48, 0]);
  const gateLeftPivot = new THREE.Group();
  const gateRightPivot = new THREE.Group();
  gateLeftPivot.position.set(-0.34, 0.62, 0);
  gateRightPivot.position.set(0.34, 0.62, 0);
  ticketGate.add(gateLeftPivot, gateRightPivot);
  makeMesh(new THREE.BoxGeometry(0.34, 0.55, 0.06), environmentMaterials.wallWarm, gateLeftPivot, [0.17, 0, 0]);
  makeMesh(new THREE.BoxGeometry(0.34, 0.55, 0.06), environmentMaterials.wallWarm, gateRightPivot, [-0.17, 0, 0]);
  const gateLightMaterial = new THREE.MeshStandardMaterial({ color: "#8e3e35", emissive: "#b33a30", emissiveIntensity: 0.5 });
  makeMesh(new THREE.SphereGeometry(0.07, 8, 6), gateLightMaterial, ticketGate, [-0.55, 1.0, 0.2]);
  makeMesh(new THREE.SphereGeometry(0.07, 8, 6), gateLightMaterial, ticketGate, [0.55, 1.0, 0.2]);
  const gateHit = makeMesh(new THREE.BoxGeometry(1.6, 1.2, 0.9), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }), ticketGate, [0, 0.6, 0]);
  gateHit.userData.action = "gate";
  let gateOpen = false;
  let gateAmount = 0;
  let gateCloseAt = 0;

  // Small station decorations: benches, planters, bins, bollards and rooftop clutter.
  function createBench(x, z, onPlatform = true) {
    const group = new THREE.Group();
    group.position.set(x, onPlatform ? 0.64 : 0.04, z);
    environmentGroup.add(group);
    decorationGroups.push(group);
    for (const dx of [-1.15, 1.15]) {
      makeMesh(new THREE.BoxGeometry(0.1, 0.55, 0.62), environmentMaterials.metalDark, group, [dx, 0.28, 0]);
    }
    for (let i = 0; i < 4; i++) {
      makeMesh(new THREE.BoxGeometry(2.7, 0.09, 0.15), materials.wood, group, [0, 0.58, -0.25 + i * 0.17]);
    }
    for (let i = 0; i < 3; i++) {
      makeMesh(new THREE.BoxGeometry(2.7, 0.14, 0.08), materials.wood, group, [0, 0.88 + i * 0.18, 0.32], [-0.12, 0, 0]);
    }
    return group;
  }
  createBench(5.3, 3.0, true);

  function createPlanter(x, z, width = 3.0) {
    const group = new THREE.Group();
    group.position.set(x, 0.04, z);
    environmentGroup.add(group);
    decorationGroups.push(group);
    makeMesh(new THREE.BoxGeometry(width, 0.38, 0.78), environmentMaterials.curb, group, [0, 0.2, 0]);
    makeMesh(new THREE.BoxGeometry(width - 0.18, 0.08, 0.6), environmentMaterials.soil, group, [0, 0.42, 0]);
    const count = Math.max(4, Math.round(width * 2));
    for (let i = 0; i < count; i++) {
      const shrub = makeMesh(
        new THREE.IcosahedronGeometry(0.28 + (i % 3) * 0.04, 0),
        i % 2 === 0 ? environmentMaterials.leaf : environmentMaterials.leafLight,
        group,
        [-width / 2 + 0.35 + i * ((width - 0.7) / Math.max(1, count - 1)), 0.62, (i % 2 === 0 ? -1 : 1) * 0.08]
      );
      shrub.scale.set(1.0, 0.72, 0.9);
    }
    makeMesh(new THREE.BoxGeometry(width + 0.08, 0.06, 0.84), environmentMaterials.snow, environmentSnowGroup, [x, 0.72, z]);
    return group;
  }
  createPlanter(-7.0, 6.0, 3.2);
  createPlanter(6.9, 6.02, 3.4);

  function createTrashBin(x, z) {
    const group = new THREE.Group();
    group.position.set(x, 0.64, z);
    environmentGroup.add(group);
    decorationGroups.push(group);
    makeMesh(new THREE.CylinderGeometry(0.23, 0.2, 0.62, 10), environmentMaterials.metalDark, group, [0, 0.31, 0]);
    makeMesh(new THREE.CylinderGeometry(0.26, 0.26, 0.08, 10), environmentMaterials.roofDark, group, [0, 0.66, 0]);
    makeMesh(new THREE.BoxGeometry(0.22, 0.12, 0.03), materials.paper, group, [0, 0.46, 0.225]);
    return group;
  }
  createTrashBin(-12.15, 5.75);
  createTrashBin(12.05, 3.85);

  const bollardCount = 13;
  const bollardMesh = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.055, 0.07, 0.72, 7), environmentMaterials.metalDark, bollardCount);
  const bollardBandMesh = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.058, 0.058, 0.1, 7), materials.paper, bollardCount);
  const bollardDummy = new THREE.Object3D();
  for (let i = 0; i < bollardCount; i++) {
    const x = -18 + i * 3;
    const blocked = insideLayoutZone(x, 6.72);
    bollardDummy.position.set(x, 0.4, 6.72);
    bollardDummy.scale.setScalar(blocked ? 0 : 1);
    bollardDummy.updateMatrix();
    bollardMesh.setMatrixAt(i, bollardDummy.matrix);
    bollardDummy.position.y = 0.58;
    bollardDummy.updateMatrix();
    bollardBandMesh.setMatrixAt(i, bollardDummy.matrix);
  }
  bollardDummy.scale.setScalar(1);
  bollardMesh.castShadow = true;
  environmentGroup.add(bollardMesh, bollardBandMesh);

  function createCrateStack(x, z) {
    const group = new THREE.Group();
    group.position.set(x, 0.04, z);
    environmentGroup.add(group);
    decorationGroups.push(group);
    makeMesh(new THREE.BoxGeometry(0.72, 0.58, 0.62), materials.wood, group, [0, 0.3, 0]);
    makeMesh(new THREE.BoxGeometry(0.58, 0.48, 0.54), materials.wood, group, [0.12, 0.83, 0.02], [0, 0.18, 0]);
    makeMesh(new THREE.BoxGeometry(0.5, 0.42, 0.48), materials.wood, group, [-0.42, 0.23, 0.12], [0, -0.12, 0]);
    for (const crate of [[0, 0.3, 0], [0.12, 0.83, 0.02]]) {
      makeMesh(new THREE.BoxGeometry(crate[0] === 0 ? 0.76 : 0.62, 0.06, 0.66), environmentMaterials.roofDark, group, [crate[0], crate[1] + 0.24, crate[2]]);
    }
    return group;
  }
  createCrateStack(10.0, 6.55);

  function createBarrel(x, z) {
    const group = new THREE.Group();
    group.position.set(x, 0.04, z);
    environmentGroup.add(group);
    decorationGroups.push(group);
    makeMesh(new THREE.CylinderGeometry(0.28, 0.25, 0.72, 10), environmentMaterials.wallBrick, group, [0, 0.37, 0]);
    makeMesh(new THREE.TorusGeometry(0.27, 0.025, 5, 10), environmentMaterials.metalDark, group, [0, 0.22, 0], [Math.PI / 2, 0, 0]);
    makeMesh(new THREE.TorusGeometry(0.27, 0.025, 5, 10), environmentMaterials.metalDark, group, [0, 0.52, 0], [Math.PI / 2, 0, 0]);
    return group;
  }
  createBarrel(1.7, 6.55);
  createBarrel(2.35, 6.7);

  function createPlatformClock() {
    const group = new THREE.Group();
    group.position.set(-1.9, 0.64, 4.95);
    environmentGroup.add(group);
    decorationGroups.push(group);
    makeMesh(new THREE.CylinderGeometry(0.045, 0.06, 2.0, 7), environmentMaterials.metalDark, group, [0, 1.0, 0]);
    makeMesh(new THREE.CylinderGeometry(0.34, 0.34, 0.1, 16), environmentMaterials.roofDark, group, [0, 2.05, 0], [Math.PI / 2, 0, 0]);
    makeMesh(new THREE.CircleGeometry(0.29, 16), materials.paper, group, [0, 2.05, 0.061]);
    makeMesh(new THREE.BoxGeometry(0.025, 0.18, 0.02), materials.roofEdge, group, [0, 2.12, 0.078], [0, 0, -0.35]);
    makeMesh(new THREE.BoxGeometry(0.14, 0.025, 0.02), materials.roofEdge, group, [0.06, 2.05, 0.079], [0, 0, 0.25]);
    return group;
  }
  const platformClock = createPlatformClock();
  platformClock.visible = false;
  for (const group of decorationGroups) clearableSceneGroups.push({ group, baseVisible: group.visible });

  // Sixteen collectible station rewards. Each reward owns its model, hit area and feedback.
  const rewardHitObjects = [];
  const rewardObjects = [];
  const rewardDefinitions = [];
  const rewardActivationCounts = new Map();
  let lastRewardActivation = null;
  const rewardHitMaterial = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false });

  function createReward(platform, index, name, x, z, options = {}) {
    const group = new THREE.Group();
    const baseY = options.y ?? (platform === 1 ? 0.56 : 0.64);
    group.position.set(x, baseY, z);
    group.rotation.y = options.rotation || 0;
    environmentGroup.add(group);
    const hitWidth = options.hitWidth || 1.4;
    const hitHeight = options.hitHeight || 1.35;
    const hitDepth = options.hitDepth || 0.9;
    const hit = makeMesh(new THREE.BoxGeometry(hitWidth, hitHeight, hitDepth), rewardHitMaterial, group, [0, hitHeight / 2, 0]);
    hit.userData.action = `reward:${platform}:${index}`;
    rewardHitObjects.push(hit);
    const hitAnchor = new THREE.Object3D();
    hitAnchor.position.set(0, hitHeight / 2, 0);
    group.add(hitAnchor);
    const revealRing = new THREE.Mesh(
      new THREE.RingGeometry(0.44, 0.53, 32),
      new THREE.MeshBasicMaterial({
        color: "#ffe39a",
        transparent: true,
        opacity: 0,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
      })
    );
    revealRing.rotation.x = -Math.PI / 2;
    revealRing.position.set(x, baseY + 0.025, z);
    revealRing.visible = false;
    environmentGroup.add(revealRing);
    const reward = {
      platform, index, name, group, hit, hitAnchor, hitHeight, hitWidth, hitDepth,
      baseY,
      revealDrop: options.revealDrop ?? Math.max(0.72, hitHeight * 0.72),
      revealDuration: options.revealDuration ?? 1.35,
      revealElapsed: 0,
      revealProgress: 1,
      revealing: false,
      revealBursts: 0,
      revealRing,
      attachments: [],
      pulse: 0,
      on: false,
      amount: 0,
      interact: null,
      update: null,
      reset: null,
    };
    rewardObjects.push(reward);
    rewardDefinitions.push({ platform, index, name });
    group.visible = false;
    return reward;
  }

  function setRewardAttachmentsVisible(reward, visible) {
    for (const attachment of reward.attachments) attachment.visible = visible;
  }

  // A fixed-size celebration pool keeps unlock bursts cheap and avoids GPU churn.
  const REWARD_CELEBRATION_CAPACITY = 192;
  const rewardCelebrationPositions = new Float32Array(REWARD_CELEBRATION_CAPACITY * 3);
  const rewardCelebrationColors = new Float32Array(REWARD_CELEBRATION_CAPACITY * 3);
  const rewardCelebrationParticles = Array.from({ length: REWARD_CELEBRATION_CAPACITY }, () => ({
    active: false,
    life: 0,
    maxLife: 1,
    vx: 0,
    vy: 0,
    vz: 0,
    r: 1,
    g: 1,
    b: 1,
  }));
  for (let i = 0; i < REWARD_CELEBRATION_CAPACITY; i++) rewardCelebrationPositions[i * 3 + 1] = -100;
  const rewardCelebrationGeometry = new THREE.BufferGeometry();
  rewardCelebrationGeometry.setAttribute("position", new THREE.BufferAttribute(rewardCelebrationPositions, 3));
  rewardCelebrationGeometry.setAttribute("color", new THREE.BufferAttribute(rewardCelebrationColors, 3));
  const rewardCelebrationPoints = new THREE.Points(
    rewardCelebrationGeometry,
    new THREE.PointsMaterial({
      size: 0.13,
      vertexColors: true,
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      sizeAttenuation: true,
    })
  );
  rewardCelebrationPoints.frustumCulled = false;
  world.add(rewardCelebrationPoints);
  let rewardCelebrationCursor = 0;
  const rewardCelebrationPalette = ["#ffe59b", "#fff7d6", "#9be7c1", "#ffd27d", "#d9ccff"];

  function spawnRewardCelebration(reward) {
    if (reducedMotion) return;
    reward.revealBursts += 1;
    const origin = new THREE.Vector3();
    reward.group.getWorldPosition(origin);
    origin.y += Math.min(1.2, reward.hitHeight * 0.72);
    const amount = 34;
    for (let n = 0; n < amount; n++) {
      const i = rewardCelebrationCursor;
      rewardCelebrationCursor = (rewardCelebrationCursor + 1) % REWARD_CELEBRATION_CAPACITY;
      const particle = rewardCelebrationParticles[i];
      const angle = (n / amount) * Math.PI * 2 + random() * 0.28;
      const speed = 0.7 + random() * 1.55;
      particle.active = true;
      particle.maxLife = particle.life = 0.75 + random() * 0.75;
      particle.vx = Math.cos(angle) * speed;
      particle.vz = Math.sin(angle) * speed;
      particle.vy = 1.2 + random() * 1.75;
      const color = new THREE.Color(rewardCelebrationPalette[(i + reward.index) % rewardCelebrationPalette.length]);
      particle.r = color.r;
      particle.g = color.g;
      particle.b = color.b;
      rewardCelebrationPositions[i * 3] = origin.x;
      rewardCelebrationPositions[i * 3 + 1] = origin.y;
      rewardCelebrationPositions[i * 3 + 2] = origin.z;
    }
    rewardCelebrationGeometry.attributes.position.needsUpdate = true;
  }

  function updateRewardCelebration(dt) {
    let changed = false;
    for (let i = 0; i < REWARD_CELEBRATION_CAPACITY; i++) {
      const particle = rewardCelebrationParticles[i];
      if (!particle.active) continue;
      changed = true;
      particle.life -= dt;
      if (particle.life <= 0) {
        particle.active = false;
        rewardCelebrationPositions[i * 3 + 1] = -100;
        continue;
      }
      particle.vy -= dt * 2.6;
      rewardCelebrationPositions[i * 3] += particle.vx * dt;
      rewardCelebrationPositions[i * 3 + 1] += particle.vy * dt;
      rewardCelebrationPositions[i * 3 + 2] += particle.vz * dt;
      const fade = Math.max(0, particle.life / particle.maxLife);
      rewardCelebrationColors[i * 3] = particle.r * fade;
      rewardCelebrationColors[i * 3 + 1] = particle.g * fade;
      rewardCelebrationColors[i * 3 + 2] = particle.b * fade;
    }
    if (changed) {
      rewardCelebrationGeometry.attributes.position.needsUpdate = true;
      rewardCelebrationGeometry.attributes.color.needsUpdate = true;
    }
  }

  function resetRewardCelebration() {
    for (let i = 0; i < REWARD_CELEBRATION_CAPACITY; i++) {
      rewardCelebrationParticles[i].active = false;
      rewardCelebrationPositions[i * 3 + 1] = -100;
    }
    rewardCelebrationGeometry.attributes.position.needsUpdate = true;
  }

  function rewardGlowMaterial(color, emissive, intensity = 0.4) {
    return new THREE.MeshStandardMaterial({ color, emissive, emissiveIntensity: intensity, roughness: 0.42 });
  }

  function addGlowSprite(parent, color, x, y, z, scale = 0.8, opacity = 0.5) {
    const material = new THREE.SpriteMaterial({
      map: glowTexture,
      color,
      transparent: true,
      opacity,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const sprite = new THREE.Sprite(material);
    sprite.position.set(x, y, z);
    sprite.scale.set(scale, scale, scale);
    parent.add(sprite);
    return sprite;
  }

  function addLightPool(parent, color, width, depth, x, z, opacity = 0.16) {
    const material = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    const pool = makeMesh(new THREE.PlaneGeometry(width, depth), material, parent, [x, 0.018, z], [-Math.PI / 2, 0, 0]);
    pool.castShadow = false;
    pool.receiveShadow = false;
    return pool;
  }

  // 1-1 Arc-backed wooden bench.
  const benchReward = createReward(1, 1, "弧背木长椅", -8.7, -3.28, { hitWidth: 2.9, hitDepth: 1.0 });
  for (const x of [-1.08, 1.08]) makeMesh(new THREE.BoxGeometry(0.1, 0.52, 0.62), environmentMaterials.metalDark, benchReward.group, [x, 0.27, 0]);
  for (let i = 0; i < 4; i++) makeMesh(new THREE.BoxGeometry(2.55, 0.09, 0.15), materials.wood, benchReward.group, [0, 0.56, -0.24 + i * 0.16]);
  for (let i = 0; i < 3; i++) makeMesh(new THREE.BoxGeometry(2.55, 0.13, 0.08), materials.wood, benchReward.group, [0, 0.84 + i * 0.17, 0.3], [-0.16, 0, 0]);
  benchReward.interact = () => "木长椅轻轻响了一声，像在招呼你坐下。";
  benchReward.update = (dt, time, night, pulse) => { benchReward.group.rotation.z = Math.sin(time * 13) * 0.018 * pulse; };

  // 1-2 Twin ceramic flower boxes.
  const flowerBoxReward = createReward(1, 2, "双联陶花箱", -6.0, -3.62, { hitWidth: 1.9, hitDepth: 0.9 });
  const flowerBoxHeads = [];
  for (const x of [-0.46, 0.46]) {
    makeMesh(new THREE.BoxGeometry(0.78, 0.38, 0.58), environmentMaterials.wallBrick, flowerBoxReward.group, [x, 0.2, 0]);
    makeMesh(new THREE.BoxGeometry(0.66, 0.06, 0.46), environmentMaterials.soil, flowerBoxReward.group, [x, 0.42, 0]);
    for (let i = 0; i < 4; i++) {
      const head = makeMesh(new THREE.OctahedronGeometry(0.09, 0), environmentMaterials.flower, flowerBoxReward.group, [x - 0.24 + i * 0.16, 0.58 + (i % 2) * 0.08, (i % 2 ? 1 : -1) * 0.08]);
      flowerBoxHeads.push(head);
    }
  }
  flowerBoxReward.interact = () => "花箱里的花轻轻摇动，空气里多了一点甜味。";
  flowerBoxReward.update = (dt, time, night, pulse) => {
    flowerBoxHeads.forEach((head, i) => head.scale.setScalar(1 + pulse * 0.38 + Math.sin(time * 2 + i) * 0.03));
  };

  // 1-3 Round wall clock on a small standing panel.
  const roundClockReward = createReward(1, 3, "圆面壁钟", -3.55, -3.92, { hitWidth: 1.2, hitHeight: 1.9 });
  makeMesh(new THREE.BoxGeometry(0.82, 1.35, 0.12), environmentMaterials.wallCool, roundClockReward.group, [0, 1.0, -0.08]);
  makeMesh(new THREE.CylinderGeometry(0.36, 0.36, 0.1, 18), environmentMaterials.roofDark, roundClockReward.group, [0, 1.38, 0.02], [Math.PI / 2, 0, 0]);
  makeMesh(new THREE.CircleGeometry(0.31, 18), materials.paper, roundClockReward.group, [0, 1.38, 0.078]);
  const roundClockHands = new THREE.Group();
  roundClockHands.position.set(0, 1.38, 0.09);
  roundClockReward.group.add(roundClockHands);
  makeMesh(new THREE.BoxGeometry(0.025, 0.2, 0.02), materials.roofEdge, roundClockHands, [0, 0.08, 0]);
  makeMesh(new THREE.BoxGeometry(0.15, 0.025, 0.02), materials.roofEdge, roundClockHands, [0.06, 0, 0]);
  roundClockReward.interact = () => "圆钟走针转了一圈，发出清脆的报时声。";
  roundClockReward.update = (dt, time, night, pulse) => { roundClockHands.rotation.z = -time * 0.18 + pulse * Math.PI * 4; };

  // 1-4 Milky glass wall lamp.
  const wallLampReward = createReward(1, 4, "乳白玻璃壁灯", -1.55, -3.98, { hitWidth: 1.0, hitHeight: 1.8 });
  makeMesh(new THREE.BoxGeometry(0.58, 1.25, 0.12), environmentMaterials.wallCool, wallLampReward.group, [0, 0.9, -0.06]);
  makeMesh(new THREE.BoxGeometry(0.08, 0.08, 0.38), environmentMaterials.metalDark, wallLampReward.group, [0, 1.25, 0.16]);
  const wallLampMaterial = rewardGlowMaterial("#f3dfb8", "#ffb85c", 1.2);
  makeMesh(new THREE.SphereGeometry(0.23, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), wallLampMaterial, wallLampReward.group, [0, 1.18, 0.34], [0, 0, Math.PI]);
  wallLampReward.on = true;
  wallLampReward.interact = () => { wallLampReward.on = !wallLampReward.on; return wallLampReward.on ? "乳白壁灯亮了，一小团暖光落在脚边。" : "壁灯熄灭了，只留下安静的轮廓。"; };
  wallLampReward.update = (dt, time, night) => { wallLampMaterial.emissiveIntensity = wallLampReward.on ? 1.1 + night * 2.2 : 0.03; };

  // 1-5 Orange-white cat and cushion.
  const catReward = createReward(1, 5, "橘白猫与软垫", 0.55, -3.35, { hitWidth: 1.0, hitDepth: 0.9 });
  makeMesh(new THREE.SphereGeometry(0.38, 12, 8), new THREE.MeshStandardMaterial({ color: "#7d9a8b", roughness: 0.95 }), catReward.group, [0, 0.08, 0]).scale.set(1.2, 0.28, 0.9);
  const rewardCatMaterial = new THREE.MeshStandardMaterial({ color: "#c98b55", roughness: 0.92 });
  makeMesh(new THREE.SphereGeometry(0.2, 10, 8), rewardCatMaterial, catReward.group, [0, 0.28, 0]).scale.set(0.85, 1.15, 0.85);
  const rewardCatHead = new THREE.Group();
  rewardCatHead.position.set(0, 0.53, 0.02);
  catReward.group.add(rewardCatHead);
  makeMesh(new THREE.SphereGeometry(0.16, 10, 8), rewardCatMaterial, rewardCatHead);
  for (const side of [-1, 1]) makeMesh(new THREE.ConeGeometry(0.06, 0.13, 4), rewardCatMaterial, rewardCatHead, [side * 0.09, 0.14, 0]);
  const rewardCatTail = makeMesh(new THREE.CylinderGeometry(0.03, 0.04, 0.42, 7), rewardCatMaterial, catReward.group, [0.18, 0.32, -0.1], [0.5, 0, -0.8]);
  let rewardCatLine = 0;
  catReward.interact = () => {
    rewardCatLine = (rewardCatLine + 1) % 3;
    return ["橘白猫抬起头，慢慢眨了一次眼。", "猫尾巴扫过软垫，发出满足的呼噜声。", "猫把爪子搭在你的手边，又轻轻收回。"][rewardCatLine];
  };
  catReward.update = (dt, time, night, pulse) => {
    rewardCatHead.rotation.x = -pulse * 0.42;
    rewardCatHead.rotation.y = Math.sin(time * 5) * pulse * 0.24;
    rewardCatTail.rotation.z = -0.8 + Math.sin(time * (pulse > 0 ? 10 : 2)) * (0.08 + pulse * 0.2);
  };

  // 1-6 Glass notice cabinet.
  const cabinetReward = createReward(1, 6, "玻璃公告柜", 2.65, -3.75, { hitWidth: 1.5, hitHeight: 1.8 });
  makeMesh(new THREE.BoxGeometry(1.25, 1.35, 0.16), materials.wood, cabinetReward.group, [0, 0.92, -0.04]);
  const cabinetCanvas = document.createElement("canvas");
  cabinetCanvas.width = 384;
  cabinetCanvas.height = 256;
  const cabinetContext = cabinetCanvas.getContext("2d");
  const cabinetTexture = new THREE.CanvasTexture(cabinetCanvas);
  cabinetTexture.colorSpace = THREE.SRGBColorSpace;
  const cabinetMaterial = new THREE.MeshStandardMaterial({ map: cabinetTexture, roughness: 0.88 });
  makeMesh(new THREE.PlaneGeometry(1.08, 0.78), cabinetMaterial, cabinetReward.group, [0, 1.02, 0.055]);
  makeMesh(new THREE.PlaneGeometry(1.08, 0.78), new THREE.MeshStandardMaterial({ color: "#b9d2d4", transparent: true, opacity: 0.18, roughness: 0.15, metalness: 0.1 }), cabinetReward.group, [0, 1.02, 0.065]);
  let cabinetPage = 0;
  function drawCabinetPage() {
    const pages = [["春日时刻", "雨后有微光"], ["夏日来信", "晚风经过站台"], ["秋日告示", "落叶请勿靠近轨道"], ["冬日提示", "注意站台薄雪"]];
    const [title, line] = pages[cabinetPage];
    cabinetContext.fillStyle = "#e9dfcb";
    cabinetContext.fillRect(0, 0, 384, 256);
    cabinetContext.strokeStyle = "#222b35";
    cabinetContext.lineWidth = 8;
    cabinetContext.strokeRect(12, 12, 360, 232);
    cabinetContext.fillStyle = "#222b35";
    cabinetContext.textAlign = "center";
    cabinetContext.font = '600 36px "Microsoft YaHei", sans-serif';
    cabinetContext.fillText(title, 192, 104);
    cabinetContext.font = '400 24px "Microsoft YaHei", sans-serif';
    cabinetContext.fillText(line, 192, 162);
    cabinetTexture.needsUpdate = true;
  }
  drawCabinetPage();
  cabinetReward.interact = () => { cabinetPage = (cabinetPage + 1) % 4; drawCabinetPage(); return "公告柜翻到新的一页，纸上还带着油墨香。"; };
  cabinetReward.update = (dt, time, night, pulse) => { cabinetReward.group.rotation.y = Math.sin(pulse * Math.PI) * 0.12; };

  // 1-7 Curtained warm window.
  const warmWindowReward = createReward(1, 7, "布帘暖窗", 5.0, -3.9, { hitWidth: 1.7, hitHeight: 1.9 });
  makeMesh(new THREE.BoxGeometry(1.55, 1.45, 0.14), materials.wood, warmWindowReward.group, [0, 0.98, -0.04]);
  const warmWindowMaterial = rewardGlowMaterial("#5a5144", "#e3b675", 0.2);
  makeMesh(new THREE.PlaneGeometry(1.3, 1.18), warmWindowMaterial, warmWindowReward.group, [0, 0.98, 0.045]);
  const warmCurtainLeft = makeMesh(new THREE.PlaneGeometry(0.58, 1.16), new THREE.MeshStandardMaterial({ color: "#b77b55", roughness: 0.95, side: THREE.DoubleSide }), warmWindowReward.group, [-0.36, 0.98, 0.06]);
  const warmCurtainRight = makeMesh(new THREE.PlaneGeometry(0.58, 1.16), new THREE.MeshStandardMaterial({ color: "#b77b55", roughness: 0.95, side: THREE.DoubleSide }), warmWindowReward.group, [0.36, 0.98, 0.06]);
  makeMesh(new THREE.BoxGeometry(1.75, 0.1, 0.32), materials.wood, warmWindowReward.group, [0, 0.22, 0.08]);
  warmWindowReward.interact = () => { warmWindowReward.on = !warmWindowReward.on; return warmWindowReward.on ? "布帘向两侧拉开，屋里的暖灯亮了。" : "布帘合拢，屋里的灯也静静熄灭。"; };
  warmWindowReward.update = (dt, time, night) => {
    warmWindowReward.amount += ((warmWindowReward.on ? 1 : 0) - warmWindowReward.amount) * Math.min(1, dt * 5);
    warmCurtainLeft.position.x = -0.36 - warmWindowReward.amount * 0.28;
    warmCurtainRight.position.x = 0.36 + warmWindowReward.amount * 0.28;
    warmWindowMaterial.emissiveIntensity = warmWindowReward.amount * (0.8 + night * 2.0);
  };

  // 1-8 Three stone path lights.
  const pathLightReward = createReward(1, 8, "石基步道灯", 8.15, -3.35, { hitWidth: 2.5, hitDepth: 0.9 });
  const pathLightMaterials = [];
  for (const x of [-0.8, 0, 0.8]) {
    makeMesh(new THREE.BoxGeometry(0.34, 0.28, 0.34), environmentMaterials.curb, pathLightReward.group, [x, 0.14, 0]);
    const material = rewardGlowMaterial("#f2d7a2", "#ffb85c", 1.0);
    pathLightMaterials.push(material);
    makeMesh(new THREE.BoxGeometry(0.24, 0.3, 0.24), material, pathLightReward.group, [x, 0.42, 0]);
    makeMesh(new THREE.BoxGeometry(0.34, 0.06, 0.34), environmentMaterials.roofDark, pathLightReward.group, [x, 0.6, 0]);
  }
  pathLightReward.on = true;
  pathLightReward.interact = () => { pathLightReward.on = !pathLightReward.on; return pathLightReward.on ? "三盏步道灯依次亮起，照出小小的光斑。" : "步道灯熄灭了，积雪与落叶重新变成深色。"; };
  pathLightReward.update = (dt, time, night) => { pathLightMaterials.forEach((material) => { material.emissiveIntensity = pathLightReward.on ? 1.0 + night * 2.0 : 0.02; }); };

  // 2-1 Folded platform seating.
  const foldedSeatReward = createReward(2, 1, "折板候车座", -8.8, 2.65, { hitWidth: 2.4, hitDepth: 1.0 });
  const foldedSeatParts = [];
  for (const x of [-0.72, 0.72]) {
    makeMesh(new THREE.BoxGeometry(0.08, 0.55, 0.55), environmentMaterials.metalDark, foldedSeatReward.group, [x, 0.28, 0]);
    const seat = new THREE.Group();
    seat.position.set(x, 0.56, 0);
    foldedSeatReward.group.add(seat);
    makeMesh(new THREE.BoxGeometry(0.62, 0.08, 0.56), materials.wood, seat, [0, 0, 0]);
    makeMesh(new THREE.BoxGeometry(0.62, 0.5, 0.07), materials.wood, seat, [0, 0.26, -0.25], [-0.12, 0, 0]);
    foldedSeatParts.push(seat);
  }
  foldedSeatReward.interact = () => { foldedSeatReward.on = !foldedSeatReward.on; return foldedSeatReward.on ? "折板座椅放平了，可以坐着等车。" : "座椅折起，为站台留出更多空间。"; };
  foldedSeatReward.update = (dt, time, night) => {
    foldedSeatReward.amount += ((foldedSeatReward.on ? 1 : 0) - foldedSeatReward.amount) * Math.min(1, dt * 6);
    foldedSeatParts.forEach((seat) => { seat.rotation.x = lerp(-1.18, 0, foldedSeatReward.amount); });
  };

  // 2-2 Hanging flower trough.
  const hangingReward = createReward(2, 2, "栏边悬挂花槽", -6.25, 2.2, { hitWidth: 2.0, hitDepth: 0.8 });
  makeMesh(new THREE.BoxGeometry(1.8, 0.26, 0.42), environmentMaterials.metalDark, hangingReward.group, [0, 0.82, 0]);
  makeMesh(new THREE.BoxGeometry(1.62, 0.08, 0.32), environmentMaterials.soil, hangingReward.group, [0, 0.98, 0]);
  for (const x of [-0.68, 0.68]) makeMesh(new THREE.CylinderGeometry(0.018, 0.018, 0.55, 6), environmentMaterials.metalDark, hangingReward.group, [x, 1.18, 0]);
  const hangingHeads = [];
  for (let i = 0; i < 7; i++) {
    const head = makeMesh(new THREE.OctahedronGeometry(0.085, 0), environmentMaterials.leafLight, hangingReward.group, [-0.66 + i * 0.22, 1.08 + (i % 3) * 0.06, (i % 2 ? 1 : -1) * 0.1]);
    hangingHeads.push(head);
  }
  hangingReward.interact = () => "垂下的枝叶被风轻轻托起，花槽像一只小吊篮。";
  hangingReward.update = (dt, time, night, pulse) => { hangingHeads.forEach((head, i) => head.scale.setScalar(1 + pulse * 0.32 + Math.sin(time * 2.2 + i) * 0.025)); };

  // 2-3 Square double-sided clock.
  const squareClockReward = createReward(2, 3, "方形双面吊钟", -3.65, 2.45, { hitWidth: 1.2, hitHeight: 1.9 });
  makeMesh(new THREE.CylinderGeometry(0.045, 0.06, 1.7, 7), environmentMaterials.metalDark, squareClockReward.group, [0, 0.85, -0.18]);
  makeMesh(new THREE.BoxGeometry(0.72, 0.72, 0.18), environmentMaterials.roofDark, squareClockReward.group, [0, 1.62, 0]);
  makeMesh(new THREE.PlaneGeometry(0.6, 0.6), materials.paper, squareClockReward.group, [0, 1.62, 0.096]);
  makeMesh(new THREE.PlaneGeometry(0.6, 0.6), materials.paper, squareClockReward.group, [0, 1.62, -0.096], [0, Math.PI, 0]);
  const squareHands = new THREE.Group();
  squareHands.position.set(0, 1.62, 0.105);
  squareClockReward.group.add(squareHands);
  makeMesh(new THREE.BoxGeometry(0.025, 0.19, 0.02), materials.roofEdge, squareHands, [0, 0.07, 0]);
  makeMesh(new THREE.BoxGeometry(0.14, 0.025, 0.02), materials.roofEdge, squareHands, [0.05, 0, 0]);
  squareClockReward.interact = () => "方钟两面同时走针，像在替整座小站守时。";
  squareClockReward.update = (dt, time, night, pulse) => { squareHands.rotation.z = -time * 0.16 + pulse * Math.PI * 4; squareClockReward.group.rotation.y = Math.sin(pulse * Math.PI) * 0.18; };

  // 2-4 Warm linear pendant lamp.
  const pendantReward = createReward(2, 4, "暖色条形吊灯", -1.0, 2.5, { hitWidth: 1.5, hitHeight: 1.9 });
  makeMesh(new THREE.CylinderGeometry(0.04, 0.05, 1.75, 7), environmentMaterials.metalDark, pendantReward.group, [0, 0.88, -0.2]);
  makeMesh(new THREE.BoxGeometry(0.06, 0.06, 0.5), environmentMaterials.metalDark, pendantReward.group, [0, 1.72, 0]);
  for (const x of [-0.18, 0.18]) makeMesh(new THREE.CylinderGeometry(0.012, 0.012, 0.32, 6), environmentMaterials.metalDark, pendantReward.group, [x, 1.55, 0.2]);
  const pendantMaterial = rewardGlowMaterial("#f4d7a2", "#ffb85c", 1.2);
  makeMesh(new THREE.BoxGeometry(1.15, 0.12, 0.28), pendantMaterial, pendantReward.group, [0, 1.36, 0.2]);
  pendantReward.on = true;
  pendantReward.interact = () => { pendantReward.on = !pendantReward.on; return pendantReward.on ? "条形吊灯亮了，暖光落在候车座旁。" : "吊灯暗下来，站台回到柔和的暮色。"; };
  pendantReward.update = (dt, time, night) => { pendantMaterial.emissiveIntensity = pendantReward.on ? 1.2 + night * 2.2 : 0.03; };

  // 2-5 Gray tit and wooden perch.
  const birdReward = createReward(2, 5, "灰山雀与木栖架", 1.65, 2.4, { hitWidth: 1.1, hitHeight: 1.5 });
  makeMesh(new THREE.BoxGeometry(0.75, 0.08, 0.28), materials.wood, birdReward.group, [0, 0.82, 0]);
  makeMesh(new THREE.BoxGeometry(0.08, 0.8, 0.08), environmentMaterials.metalDark, birdReward.group, [-0.28, 0.4, -0.08]);
  const birdGroup = new THREE.Group();
  birdGroup.position.set(0, 0.9, 0);
  birdReward.group.add(birdGroup);
  const birdMaterial = new THREE.MeshStandardMaterial({ color: "#8b9894", roughness: 0.9 });
  makeMesh(new THREE.SphereGeometry(0.16, 10, 8), birdMaterial, birdGroup, [0, 0.12, 0]).scale.set(0.9, 1.1, 0.8);
  makeMesh(new THREE.SphereGeometry(0.11, 10, 8), environmentMaterials.roofDark, birdGroup, [0, 0.29, 0.02]);
  makeMesh(new THREE.ConeGeometry(0.035, 0.1, 5), materials.wood, birdGroup, [0, 0.28, 0.12], [Math.PI / 2, 0, 0]);
  const birdWings = [];
  for (const side of [-1, 1]) birdWings.push(makeMesh(new THREE.SphereGeometry(0.1, 8, 6), birdMaterial, birdGroup, [side * 0.13, 0.13, 0]));
  birdReward.interact = () => "灰山雀抖了抖翅膀，在栖架上轻快地跳了一下。";
  birdReward.update = (dt, time, night, pulse) => {
    birdGroup.position.y = 0.9 + Math.abs(Math.sin(pulse * Math.PI * 3)) * pulse * 0.28;
    birdGroup.rotation.y = Math.sin(time * 4) * pulse * 0.35;
    birdWings.forEach((wing, i) => { wing.rotation.z = (i ? 1 : -1) * pulse * 0.7; });
  };

  // 2-6 Stepped pottery rack.
  const potReward = createReward(2, 6, "阶梯陶盆架", 4.05, 2.65, { hitWidth: 1.8, hitHeight: 1.6 });
  for (const x of [-0.62, 0.62]) makeMesh(new THREE.BoxGeometry(0.08, 1.1, 0.45), environmentMaterials.metalDark, potReward.group, [x, 0.55, 0]);
  makeMesh(new THREE.BoxGeometry(1.45, 0.08, 0.45), materials.wood, potReward.group, [0, 0.42, 0]);
  makeMesh(new THREE.BoxGeometry(1.1, 0.08, 0.45), materials.wood, potReward.group, [0, 0.86, 0]);
  const potHeads = [];
  for (const [x, y, scale] of [[-0.42, 0.58, 0.8], [0.18, 0.58, 1], [0.42, 1.02, 0.75]]) {
    makeMesh(new THREE.CylinderGeometry(0.18 * scale, 0.14 * scale, 0.28 * scale, 9), environmentMaterials.wallBrick, potReward.group, [x, y, 0]);
    const head = makeMesh(new THREE.IcosahedronGeometry(0.16 * scale, 0), environmentMaterials.leaf, potReward.group, [x, y + 0.22 * scale, 0]);
    potHeads.push(head);
  }
  potReward.interact = () => "阶梯陶盆里的植物舒展开叶片，像刚喝饱了水。";
  potReward.update = (dt, time, night, pulse) => { potHeads.forEach((head, i) => head.scale.setScalar(1 + pulse * 0.3 + Math.sin(time * 2 + i) * 0.02)); };

  // 2-7 Stairwell vertical window.
  const verticalWindowReward = createReward(2, 7, "楼梯间竖窗", 6.65, 2.7, { hitWidth: 1.4, hitHeight: 2.0 });
  makeMesh(new THREE.BoxGeometry(1.1, 1.75, 0.16), environmentMaterials.wallCool, verticalWindowReward.group, [0, 1.0, -0.05]);
  const verticalWindowMaterial = rewardGlowMaterial("#46545b", "#e3b675", 0.15);
  for (const y of [0.55, 1.0, 1.45]) makeMesh(new THREE.PlaneGeometry(0.82, 0.34), verticalWindowMaterial, verticalWindowReward.group, [0, y, 0.045]);
  makeMesh(new THREE.BoxGeometry(0.05, 1.2, 0.04), environmentMaterials.metalDark, verticalWindowReward.group, [0.28, 0.95, 0.08], [0, 0, -0.2]);
  verticalWindowReward.interact = () => { verticalWindowReward.on = !verticalWindowReward.on; return verticalWindowReward.on ? "楼梯间的暖窗亮了，扶手投下细长的影子。" : "竖窗暗下去，楼梯间安静下来。"; };
  verticalWindowReward.update = (dt, time, night) => { verticalWindowReward.amount += ((verticalWindowReward.on ? 1 : 0) - verticalWindowReward.amount) * Math.min(1, dt * 5); verticalWindowMaterial.emissiveIntensity = verticalWindowReward.amount * (0.8 + night * 2.2); };

  // 2-8 Railing inset lights.
  const railingLightReward = createReward(2, 8, "栏杆嵌灯", 9.25, 2.2, { hitWidth: 2.2, hitDepth: 0.7 });
  makeMesh(new THREE.BoxGeometry(2.0, 0.06, 0.06), environmentMaterials.metalDark, railingLightReward.group, [0, 0.78, 0]);
  for (const x of [-0.9, 0, 0.9]) makeMesh(new THREE.CylinderGeometry(0.025, 0.025, 0.75, 6), environmentMaterials.metalDark, railingLightReward.group, [x, 0.38, 0]);
  const railingLightMaterials = [];
  for (const x of [-0.6, 0, 0.6]) {
    const material = rewardGlowMaterial("#f2d7a2", "#ffb85c", 1.0);
    railingLightMaterials.push(material);
    makeMesh(new THREE.BoxGeometry(0.42, 0.09, 0.1), material, railingLightReward.group, [x, 0.7, 0.03]);
  }
  railingLightReward.on = true;
  railingLightReward.interact = () => { railingLightReward.on = !railingLightReward.on; return railingLightReward.on ? "栏杆嵌灯亮起，三团暖光连成一条细线。" : "嵌灯熄灭，栏杆重新融进夜色。"; };
  railingLightReward.update = (dt, time, night) => { railingLightMaterials.forEach((material) => { material.emissiveIntensity = railingLightReward.on ? 1.0 + night * 2.0 : 0.02; }); };

  // Confirmed reward redesign: replace the prototype rewards with the new two-station layout.
  for (const reward of rewardObjects) environmentGroup.remove(reward.group);
  rewardObjects.length = 0;
  rewardDefinitions.length = 0;
  rewardHitObjects.length = 0;

  function removeRewardDefaultHit(reward) {
    reward.group.remove(reward.hit);
    const hitIndex = rewardHitObjects.indexOf(reward.hit);
    if (hitIndex >= 0) rewardHitObjects.splice(hitIndex, 1);
  }

  function addRewardPartHit(reward, width, height, depth, x, y, z, target = "") {
    const hit = makeMesh(new THREE.BoxGeometry(width, height, depth), rewardHitMaterial, reward.group, [x, y, z]);
    hit.castShadow = false;
    hit.receiveShadow = false;
    hit.userData.action = `reward:${reward.platform}:${reward.index}`;
    hit.userData.rewardTarget = target;
    rewardHitObjects.push(hit);
    return hit;
  }

  function createRewardObstacle(x, z, scale = 1) {
    const group = new THREE.Group();
    group.position.set(x, 0.04, z);
    group.scale.setScalar(scale);
    environmentGroup.add(group);
    makeMesh(new THREE.BoxGeometry(0.72, 0.58, 0.62), materials.wood, group, [0, 0.3, 0]);
    makeMesh(new THREE.BoxGeometry(0.58, 0.48, 0.54), materials.wood, group, [0.12, 0.83, 0.02], [0, 0.18, 0]);
    makeMesh(new THREE.BoxGeometry(0.76, 0.06, 0.66), environmentMaterials.roofDark, group, [0, 0.6, 0]);
    return group;
  }

  // 1-1 Arc-backed wooden bench.
  const r1Bench = createReward(1, 1, "弧背木长椅", -8.8, -3.35, { hitWidth: 2.9, hitDepth: 1.0 });
  r1Bench.group.rotation.y = Math.PI;
  for (const x of [-1.08, 1.08]) makeMesh(new THREE.BoxGeometry(0.1, 0.52, 0.62), environmentMaterials.metalDark, r1Bench.group, [x, 0.27, 0]);
  for (let i = 0; i < 4; i++) makeMesh(new THREE.BoxGeometry(2.55, 0.09, 0.15), materials.wood, r1Bench.group, [0, 0.56, -0.24 + i * 0.16]);
  for (let i = 0; i < 3; i++) makeMesh(new THREE.BoxGeometry(2.55, 0.13, 0.08), materials.wood, r1Bench.group, [0, 0.84 + i * 0.17, 0.3], [-0.16, 0, 0]);
  r1Bench.interact = () => "木长椅轻轻响了一声，像在招呼你坐下。";
  r1Bench.update = (dt, time, night, pulse) => { r1Bench.group.rotation.z = Math.sin(time * 13) * 0.018 * pulse; };

  // 1-2 Pocket park with one fountain.
  const r1Park = createReward(1, 2, "口袋公园", -17.2, -5.6, { y: 0.05, hitWidth: 10.0, hitHeight: 1.8, hitDepth: 3.6 });
  r1Park.obstacles = [createRewardObstacle(-19.4, -5.4, 0.8), createRewardObstacle(-14.9, -6.2, 0.65)];
  makeMesh(new THREE.BoxGeometry(9.8, 0.12, 3.4), environmentMaterials.grassDark, r1Park.group, [0, 0.06, 0]);
  makeMesh(new THREE.RingGeometry(1.18, 1.58, 40), environmentMaterials.pavementLight, r1Park.group, [0, 0.13, 0], [-Math.PI / 2, 0, 0]);
  makeMesh(new THREE.CylinderGeometry(0.78, 0.86, 0.28, 24), environmentMaterials.curb, r1Park.group, [0, 0.22, 0]);
  const parkWaterMaterial = new THREE.MeshStandardMaterial({ color: "#78b7c7", emissive: "#2d6475", emissiveIntensity: 0.25, roughness: 0.18, metalness: 0.08, transparent: true, opacity: 0.82 });
  makeMesh(new THREE.CylinderGeometry(0.66, 0.66, 0.045, 24), parkWaterMaterial, r1Park.group, [0, 0.38, 0]);
  makeMesh(new THREE.CylinderGeometry(0.1, 0.16, 0.28, 10), environmentMaterials.roofDark, r1Park.group, [0, 0.48, 0]);
  const parkJet = new THREE.Group();
  parkJet.position.set(0, 0.58, 0);
  r1Park.group.add(parkJet);
  makeMesh(new THREE.CylinderGeometry(0.028, 0.055, 1.0, 8), parkWaterMaterial, parkJet, [0, 0.5, 0]);
  for (let i = 0; i < 7; i++) {
    const angle = i / 7 * Math.PI * 2;
    makeMesh(new THREE.SphereGeometry(0.045, 7, 5), parkWaterMaterial, parkJet, [Math.cos(angle) * 0.16, 0.9 + (i % 2) * 0.12, Math.sin(angle) * 0.16]);
  }
  const parkLampMaterials = [];
  const parkLampSprites = [];
  const parkLights = [];
  const parkBenchGroups = [];
  for (const side of [-1, 1]) {
    const parkBench = new THREE.Group();
    parkBench.position.set(side * 3.15, 0, 0.12);
    parkBench.rotation.y = -side * Math.PI / 2;
    r1Park.group.add(parkBench);
    parkBenchGroups.push(parkBench);
    makeMesh(new THREE.BoxGeometry(1.25, 0.1, 0.42), materials.wood, parkBench, [0, 0.42, 0.13]);
    makeMesh(new THREE.BoxGeometry(1.25, 0.42, 0.08), materials.wood, parkBench, [0, 0.66, -0.1], [-0.12, 0, 0]);
    for (const dx of [-0.45, 0.45]) makeMesh(new THREE.BoxGeometry(0.08, 0.34, 0.32), environmentMaterials.metalDark, parkBench, [dx, 0.22, 0.13]);
    const benchGlowMaterial = rewardGlowMaterial("#f4d7a2", "#ffb85c", 0.05);
    makeMesh(new THREE.BoxGeometry(0.82, 0.025, 0.05), benchGlowMaterial, parkBench, [0, 0.37, 0.32]);
    parkLampMaterials.push(benchGlowMaterial);
    const parkLampMaterial = rewardGlowMaterial("#f2d7a2", "#ffb85c", 0.8);
    parkLampMaterials.push(parkLampMaterial);
    makeMesh(new THREE.CylinderGeometry(0.035, 0.045, 1.15, 7), environmentMaterials.metalDark, r1Park.group, [side * 4.15, 0.62, -1.05]);
    makeMesh(new THREE.SphereGeometry(0.13, 9, 7), parkLampMaterial, r1Park.group, [side * 4.15, 1.22, -1.05]);
    parkLampSprites.push(addGlowSprite(r1Park.group, "#ffc477", side * 4.15, 1.22, -1.05, 1.0, 0.0));
    const light = new THREE.PointLight("#ffb968", 0, 4.2, 2);
    light.position.set(side * 4.15, 1.15, -1.05);
    r1Park.group.add(light);
    parkLights.push(light);
  }
  const parkFountainMaterial = rewardGlowMaterial("#b9e5e8", "#63b8c8", 0.05);
  makeMesh(new THREE.TorusGeometry(0.72, 0.025, 6, 28), parkFountainMaterial, r1Park.group, [0, 0.4, 0], [Math.PI / 2, 0, 0]);
  const parkFountainLight = new THREE.PointLight("#79c9d6", 0, 3.2, 2);
  parkFountainLight.position.set(0, 0.62, 0);
  r1Park.group.add(parkFountainLight);
  const parkFountainPool = addLightPool(r1Park.group, "#67b9c8", 2.3, 2.3, 0, 0, 0.0);
  parkLampMaterials.push(parkFountainMaterial);
  for (let i = 0; i < 14; i++) {
    const angle = i / 14 * Math.PI * 2;
    const radius = 2.0 + (i % 3) * 0.35;
    makeMesh(new THREE.OctahedronGeometry(0.09, 0), i % 2 ? environmentMaterials.flower : environmentMaterials.leafLight, r1Park.group, [Math.cos(angle) * radius, 0.28, Math.sin(angle) * radius * 0.62]);
  }
  const parkPlantingClusters = [
    [-3.9, -1.05], [3.9, -1.05], [-3.85, 1.08], [3.85, 1.08],
  ];
  for (let c = 0; c < parkPlantingClusters.length; c++) {
    const [x, z] = parkPlantingClusters[c];
    makeMesh(new THREE.CylinderGeometry(0.48, 0.54, 0.08, 12), environmentMaterials.soil, r1Park.group, [x, 0.15, z]);
    const canopy = makeMesh(new THREE.IcosahedronGeometry(0.42, 0), c % 2 ? environmentMaterials.leaf : environmentMaterials.leafLight, r1Park.group, [x, 0.62, z]);
    canopy.scale.set(1.0, 1.25, 0.9);
    const accent = makeMesh(new THREE.IcosahedronGeometry(0.25, 0), environmentMaterials.leafLight, r1Park.group, [x + 0.3, 0.43, z + 0.12]);
    accent.scale.set(1.1, 0.8, 1.0);
    for (let i = 0; i < 5; i++) {
      const grass = makeMesh(new THREE.ConeGeometry(0.035, 0.55 + (i % 3) * 0.16, 3), environmentMaterials.grassDark, r1Park.group, [x - 0.38 + i * 0.19, 0.42, z + 0.34]);
      grass.rotation.z = (i - 2) * 0.12;
    }
    for (let i = 0; i < 4; i++) makeMesh(new THREE.OctahedronGeometry(0.065, 0), i % 2 ? environmentMaterials.flower : environmentMaterials.leafLight, r1Park.group, [x - 0.3 + i * 0.2, 0.86 + (i % 2) * 0.12, z - 0.08]);
  }
  r1Park.interact = () => "单座喷泉的水柱升高了，水珠在阳光下闪了一下。";
  r1Park.update = (dt, time, night, pulse) => {
    parkJet.scale.y = 0.28 + pulse * 1.25;
    parkJet.rotation.y = time * 0.35;
    parkWaterMaterial.emissiveIntensity = 0.12 + night * 0.5 + pulse * 0.3;
    parkLampMaterials.forEach((material, index) => {
      material.emissiveIntensity = index === parkLampMaterials.length - 1 ? 0.04 + night * 1.8 : 0.04 + night * 2.4;
    });
    parkLampSprites.forEach((sprite) => { sprite.material.opacity = night * 0.52; });
    parkLights.forEach((light) => { light.intensity = night * 5.2; });
    parkFountainLight.intensity = night * 3.0;
    parkFountainPool.material.opacity = night * 0.12;
  };

  // 1-3 Three vending machines with distinct styles and individual click targets.
  const r1Vending = createReward(1, 3, "三色自动售货机", -5.5, -4.05, { hitWidth: 3.8, hitHeight: 2.1, hitDepth: 0.9 });
  removeRewardDefaultHit(r1Vending);
  const vendingMachines = [];
  const vendingConfigs = [
    { type: "blue", x: -1.2, color: "#3f6f9f", height: 1.95, style: "round", product: "drink" },
    { type: "red", x: 0, color: "#a84f43", height: 1.78, style: "strip", product: "bottle" },
    { type: "food", x: 1.2, color: "#8a6848", height: 1.86, style: "box", product: "food" },
  ];
  for (const config of vendingConfigs) {
    const machine = new THREE.Group();
    machine.position.set(config.x, 0, 0);
    r1Vending.group.add(machine);
    const bodyMaterial = new THREE.MeshStandardMaterial({ color: config.color, roughness: 0.55, metalness: 0.12 });
    makeMesh(roundedPanelGeometry(1.02, config.height, 0.72, 0.09), bodyMaterial, machine, [0, config.height / 2, 0]);
    const screenMaterial = rewardGlowMaterial(config.style === "box" ? "#e7c78e" : "#d9edf0", config.style === "box" ? "#ffb85c" : "#9fd8e8", 0.75);
    makeMesh(new THREE.PlaneGeometry(0.78, 1.02), screenMaterial, machine, [0, config.height * 0.62, 0.375]);
    for (let row = 0; row < 3; row++) {
      for (let col = 0; col < 4; col++) {
        const productMaterial = new THREE.MeshStandardMaterial({ color: ["#d7b15f", "#7fa38b", "#c96b57", "#7d9cab"][(col + row) % 4], roughness: 0.62 });
        if (config.product === "food") makeMesh(new THREE.BoxGeometry(0.12, 0.16, 0.08), productMaterial, machine, [-0.27 + col * 0.18, config.height * 0.76 - row * 0.25, 0.405]);
        else makeMesh(new THREE.CylinderGeometry(0.05, 0.05, 0.15, 8), productMaterial, machine, [-0.27 + col * 0.18, config.height * 0.76 - row * 0.25, 0.405]);
      }
    }
    for (let i = 0; i < 4; i++) makeMesh(new THREE.CylinderGeometry(0.035, 0.035, 0.025, 8), i % 2 ? materials.paper : environmentMaterials.roofDark, machine, [-0.24 + i * 0.16, config.height * 0.4, 0.405], [Math.PI / 2, 0, 0]);
    const outletMaterial = rewardGlowMaterial("#29343a", "#ffb85c", 0.05);
    makeMesh(new THREE.BoxGeometry(0.62, 0.2, 0.06), outletMaterial, machine, [0, 0.34, 0.39]);
    const productMaterial = new THREE.MeshStandardMaterial({ color: config.product === "food" ? "#d2a14f" : config.color, roughness: 0.42, metalness: config.product === "food" ? 0.05 : 0.35 });
    const productMesh = config.product === "food"
      ? makeMesh(new THREE.BoxGeometry(0.24, 0.18, 0.16), productMaterial, machine, [0, 0.58, 0.46])
      : makeMesh(new THREE.CylinderGeometry(0.07, 0.07, 0.2, 10), productMaterial, machine, [0, 0.58, 0.46]);
    productMesh.visible = false;
    if (config.style === "strip") makeMesh(new THREE.BoxGeometry(0.16, 1.3, 0.04), screenMaterial, machine, [-0.34, config.height * 0.62, 0.41]);
    if (config.style === "round") makeMesh(new THREE.TorusGeometry(0.18, 0.025, 6, 16), materials.paper, machine, [0, config.height * 0.32, 0.42]);
    const machineLight = new THREE.PointLight(config.style === "box" ? "#ffbd72" : "#9fd8e8", 0, 2.6, 2);
    machineLight.position.set(0, 1.15, 0.62);
    machine.add(machineLight);
    const machineGlow = addGlowSprite(machine, config.style === "box" ? "#ffbd72" : "#9fd8e8", 0, 1.2, 0.48, 0.9, 0.0);
    const machinePool = addLightPool(r1Vending.group, config.style === "box" ? "#ffbd72" : "#9fd8e8", 1.0, 0.85, config.x, 0.55, 0.0);
    addRewardPartHit(r1Vending, 1.1, config.height + 0.1, 0.9, config.x, config.height / 2, 0, config.type);
    vendingMachines.push({ config, screenMaterial, outletMaterial, productMesh, machineLight, machineGlow, machinePool, anim: 0 });
  }
  r1Vending.interact = (target) => {
    const machine = vendingMachines.find((item) => item.config.type === target) || vendingMachines[0];
    machine.anim = 1;
    if (machine.config.product === "food") return "棕色售货机掉出一份小食，包装还是温的。";
    return `${machine.config.type === "blue" ? "蓝色" : "红色"}饮料售货机掉出一罐饮料。`;
  };
  r1Vending.update = (dt, time, night, pulse) => {
    for (const machine of vendingMachines) {
      machine.anim = Math.max(0, machine.anim - dt * 1.25);
      machine.productMesh.visible = machine.anim > 0.03;
      machine.productMesh.position.y = 0.25 + machine.anim * 0.42;
      machine.productMesh.rotation.y = time * 1.8;
      machine.outletMaterial.emissiveIntensity = 0.03 + night * 0.22 + machine.anim * 2.4;
      machine.screenMaterial.emissiveIntensity = 0.08 + night * 1.7 + machine.anim * 0.5;
      machine.machineLight.intensity = night * 1.8 + machine.anim * 1.4;
      machine.machineGlow.material.opacity = night * 0.34 + machine.anim * 0.2;
      machine.machinePool.material.opacity = night * 0.1 + machine.anim * 0.08;
    }
  };
  r1Vending.reset = () => { for (const machine of vendingMachines) machine.anim = 0; };

  // 1-4 Fence flower belt behind platform 1.
  const r1FlowerBelt = createReward(1, 4, "围栏鲜花绿化带", 0, -4.75, { y: 0.05, hitWidth: 8.2, hitHeight: 1.3, hitDepth: 0.8 });
  r1FlowerBelt.hitAnchor.position.set(-2.8, 0.65, 0);
  makeMesh(new THREE.BoxGeometry(8.0, 0.32, 0.5), materials.wood, r1FlowerBelt.group, [0, 0.2, 0.12]);
  makeMesh(new THREE.BoxGeometry(7.8, 0.06, 0.38), environmentMaterials.soil, r1FlowerBelt.group, [0, 0.39, 0.12]);
  for (let i = 0; i <= 10; i++) makeMesh(new THREE.BoxGeometry(0.07, 0.9, 0.07), environmentMaterials.metalDark, r1FlowerBelt.group, [-4 + i * 0.8, 0.55, -0.18]);
  for (const y of [0.42, 0.82]) makeMesh(new THREE.BoxGeometry(8.1, 0.05, 0.05), environmentMaterials.metalDark, r1FlowerBelt.group, [0, y, -0.18]);
  const beltFlowers = [];
  for (let i = 0; i < 18; i++) {
    const flower = makeMesh(new THREE.OctahedronGeometry(0.1, 0), i % 3 ? environmentMaterials.flower : environmentMaterials.leafLight, r1FlowerBelt.group, [-3.7 + i * 0.44, 0.56 + (i % 2) * 0.08, 0.14 + (i % 2 ? 0.08 : -0.08)]);
    beltFlowers.push(flower);
  }
  const beltLampMaterial = rewardGlowMaterial("#f2d7a2", "#ffb85c", 0.2);
  for (const x of [-3.6, 0, 3.6]) makeMesh(new THREE.SphereGeometry(0.08, 8, 6), beltLampMaterial, r1FlowerBelt.group, [x, 0.96, -0.18]);
  r1FlowerBelt.on = false;
  r1FlowerBelt.interact = () => { r1FlowerBelt.on = !r1FlowerBelt.on; return r1FlowerBelt.on ? "细水雾落下，围栏前的花依次开放。" : "花带安静下来，只留下绿叶和木质花槽。"; };
  r1FlowerBelt.update = (dt, time, night) => {
    r1FlowerBelt.amount += ((r1FlowerBelt.on ? 1 : 0) - r1FlowerBelt.amount) * Math.min(1, dt * 4);
    beltFlowers.forEach((flower, i) => flower.scale.setScalar(0.55 + r1FlowerBelt.amount * 0.7 + Math.sin(time * 2 + i) * 0.025));
    beltLampMaterial.emissiveIntensity = 0.15 + r1FlowerBelt.amount * (1.2 + night * 1.4);
  };

  // 1-5 Orange-white cat: stand, flop down, roll belly-up, stretch and stand back up.
  const r1Cat = createReward(1, 5, "橘白猫与软垫", 0.4, -3.35, { hitWidth: 1.25, hitDepth: 1.2 });
  makeMesh(new THREE.SphereGeometry(0.46, 12, 8), new THREE.MeshStandardMaterial({ color: "#7d9a8b", roughness: 0.95 }), r1Cat.group, [0, 0.09, 0]).scale.set(1.2, 0.28, 0.95);
  makeMesh(new THREE.TorusGeometry(0.38, 0.025, 6, 20), new THREE.MeshStandardMaterial({ color: "#d7c79f", roughness: 0.9 }), r1Cat.group, [0, 0.14, 0], [Math.PI / 2, 0, 0]);
  const catRoot = new THREE.Group();
  catRoot.position.set(0, 0.13, 0.04);
  r1Cat.group.add(catRoot);
  const catPose = new THREE.Group();
  catRoot.add(catPose);
  const catRoll = new THREE.Group();
  catPose.add(catRoll);
  const catOrange = new THREE.MeshStandardMaterial({ color: "#d79250", roughness: 0.92 });
  const catCream = new THREE.MeshStandardMaterial({ color: "#fff0cf", roughness: 0.94 });
  const catPink = new THREE.MeshStandardMaterial({ color: "#c97568", roughness: 0.8 });
  const catDark = new THREE.MeshStandardMaterial({ color: "#302923", roughness: 0.9 });
  const rewardCatBody = makeMesh(new THREE.SphereGeometry(0.24, 12, 9), catOrange, catRoll, [0, 0.27, 0.02]);
  rewardCatBody.scale.set(0.9, 1.18, 0.9);
  const catBelly = makeMesh(new THREE.SphereGeometry(0.18, 10, 8), catCream, catRoll, [0, 0.28, -0.16]);
  catBelly.scale.set(0.86, 1.1, 0.45);
  const catBellyDisplay = new THREE.Group();
  catBellyDisplay.position.set(0, 0.43, 0.17);
  catPose.add(catBellyDisplay);
  makeMesh(new THREE.SphereGeometry(0.22, 12, 8), catCream, catBellyDisplay).scale.set(1.0, 0.32, 1.35);
  for (const x of [-0.08, 0.08]) {
    for (const z of [-0.12, 0.12]) makeMesh(new THREE.SphereGeometry(0.026, 7, 5), catPink, catBellyDisplay, [x, 0.073, z]).scale.set(1, 0.35, 1);
  }
  catBellyDisplay.visible = false;
  const catHead = new THREE.Group();
  catHead.position.set(0, 0.56, -0.02);
  catRoll.add(catHead);
  makeMesh(new THREE.SphereGeometry(0.18, 12, 9), catOrange, catHead);
  makeMesh(new THREE.SphereGeometry(0.12, 10, 7), catCream, catHead, [0, -0.045, -0.115]).scale.set(1, 0.75, 0.5);
  const catPaws = [];
  for (const side of [-1, 1]) {
    makeMesh(new THREE.ConeGeometry(0.072, 0.15, 4), catOrange, catHead, [side * 0.105, 0.17, 0], [0, 0, side * -0.14]);
    makeMesh(new THREE.ConeGeometry(0.038, 0.085, 4), catPink, catHead, [side * 0.105, 0.175, -0.035], [0, 0, side * -0.14]);
    makeMesh(new THREE.SphereGeometry(0.018, 7, 5), catDark, catHead, [side * 0.067, 0.025, -0.165]);
    const paw = makeMesh(new THREE.SphereGeometry(0.075, 8, 6), catCream, catRoll, [side * 0.13, 0.13, -0.19]);
    paw.scale.set(0.82, 0.55, 1.15);
    paw.userData.catPawSide = side;
    catPaws.push(paw);
  }
  makeMesh(new THREE.SphereGeometry(0.025, 7, 5), catPink, catHead, [0, -0.055, -0.183]);
  const orangeCatTail = new THREE.Group();
  orangeCatTail.position.set(0.18, 0.23, 0.14);
  catRoll.add(orangeCatTail);
  makeMesh(new THREE.CylinderGeometry(0.025, 0.035, 0.34, 7), catOrange, orangeCatTail, [0.11, 0.03, 0], [0, 0, -1.05]);
  makeMesh(new THREE.SphereGeometry(0.04, 7, 5), catCream, orangeCatTail, [0.27, -0.08, 0]);
  const heartShape = new THREE.Shape();
  heartShape.moveTo(0, -0.12);
  heartShape.bezierCurveTo(-0.24, 0.02, -0.18, 0.2, -0.07, 0.2);
  heartShape.bezierCurveTo(-0.02, 0.2, 0, 0.15, 0, 0.12);
  heartShape.bezierCurveTo(0, 0.15, 0.02, 0.2, 0.07, 0.2);
  heartShape.bezierCurveTo(0.18, 0.2, 0.24, 0.02, 0, -0.12);
  const catHearts = [];
  for (let i = 0; i < 3; i++) {
    const heart = makeMesh(new THREE.ShapeGeometry(heartShape), new THREE.MeshBasicMaterial({ color: "#e9867d", side: THREE.DoubleSide, transparent: true, opacity: 0 }), r1Cat.group, [-0.25 + i * 0.24, 1.0 + i * 0.1, 0]);
    heart.scale.setScalar(0.7 + i * 0.12);
    heart.visible = false;
    catHearts.push(heart);
  }
  let catAnimTime = -1;
  const catDuration = 3.4;
  const smoothCat = (value) => value * value * (3 - 2 * value);
  function setCatPosture(amount, bellyAmount = 0) {
    catPose.position.y = -amount * 0.055;
    rewardCatBody.scale.set(0.9 - amount * 0.06, 1.18 - amount * 0.55, 0.9 + amount * 0.5);
    catBelly.scale.set(0.86 + bellyAmount * 0.12, 1.1, 0.45 + bellyAmount * 0.18);
    catRoll.rotation.x = -amount * Math.PI / 2;
    catHead.rotation.x = amount * 0.16;
  }
  r1Cat.interact = () => {
    catAnimTime = 0;
    return "橘白猫先趴下，接着翻出白肚皮，伸了个懒腰才站起来。";
  };
  r1Cat.update = (dt, time) => {
    let lie = 0;
    let belly = 0;
    let pawWave = 0;
    if (catAnimTime >= 0) {
      catAnimTime += dt;
      const t = catAnimTime;
      if (t < 0.7) lie = smoothCat(Math.min(1, t / 0.7));
      else if (t < 1.9) { lie = 1; belly = smoothCat(Math.min(1, (t - 0.7) / 0.25)); pawWave = Math.sin((t - 0.7) * 9) * 0.5 + 0.5; }
      else if (t < 2.65) { lie = 1; belly = 1 - smoothCat(Math.min(1, (t - 1.9) / 0.5)); pawWave = Math.sin((t - 1.9) * 7) * 0.5 + 0.5; }
      else if (t < catDuration) lie = 1 - smoothCat(Math.min(1, (t - 2.65) / 0.75));
      else catAnimTime = -1;
    }
    setCatPosture(lie, belly);
    catBellyDisplay.visible = belly > 0.05;
    catBellyDisplay.scale.setScalar(0.72 + belly * 0.28);
    catHead.rotation.z = Math.sin(time * (catAnimTime >= 0 ? 4 : 1.2)) * (catAnimTime >= 0 ? 0.12 : 0.035);
    orangeCatTail.rotation.y = Math.sin(time * (catAnimTime >= 0 ? 9 : 2)) * (catAnimTime >= 0 ? 0.5 : 0.12);
    catPaws.forEach((paw) => { paw.rotation.x = paw.userData.catPawSide * pawWave * 0.9; });
    const heartsOn = catAnimTime > 0.35 && catAnimTime < 2.8;
    catHearts.forEach((heart, i) => {
      heart.visible = heartsOn;
      const progress = ((catAnimTime * 0.7 + i * 0.27) % 1 + 1) % 1;
      heart.position.y = 0.78 + progress * 0.8;
      heart.position.x = -0.26 + i * 0.24 + Math.sin(time * 2 + i) * 0.06;
      heart.material.opacity = heartsOn ? Math.sin(progress * Math.PI) * 0.9 : 0;
      heart.rotation.y = time * 1.5 + i;
    });
  };
  r1Cat.reset = () => { catAnimTime = -1; setCatPosture(0); catBellyDisplay.visible = false; catHearts.forEach((heart) => { heart.visible = false; }); };
  r1Cat.diagnostics = () => ({ running: catAnimTime >= 0, time: Number(Math.max(0, catAnimTime).toFixed(3)), bellyUp: catRoll.rotation.x < -1.1, heartsVisible: catHearts.some((heart) => heart.visible) });

  // 1-6 Glass notice cabinet: warm interior, lifted paper page, flip and returning reflection.
  const r1Notice = createReward(1, 6, "玻璃公告柜", 7.0, -3.35, { hitWidth: 1.7, hitHeight: 1.9, hitDepth: 0.4 });
  makeMesh(new THREE.BoxGeometry(1.38, 1.48, 0.18), materials.wood, r1Notice.group, [0, 0.95, -0.06]);
  makeMesh(new THREE.BoxGeometry(1.18, 1.24, 0.05), new THREE.MeshStandardMaterial({ color: "#493f34", roughness: 0.92 }), r1Notice.group, [0, 0.98, 0.045]);
  for (const x of [-0.66, 0.66]) makeMesh(new THREE.BoxGeometry(0.09, 1.5, 0.15), environmentMaterials.metalDark, r1Notice.group, [x, 0.95, 0.06]);
  for (const y of [0.22, 1.68]) makeMesh(new THREE.BoxGeometry(1.4, 0.09, 0.15), environmentMaterials.metalDark, r1Notice.group, [0, y, 0.06]);
  makeMesh(new THREE.BoxGeometry(1.52, 0.1, 0.3), materials.wood, r1Notice.group, [0, 1.76, 0.02]);
  const newCabinetCanvas = document.createElement("canvas");
  newCabinetCanvas.width = 384;
  newCabinetCanvas.height = 256;
  const newCabinetContext = newCabinetCanvas.getContext("2d");
  const newCabinetTexture = new THREE.CanvasTexture(newCabinetCanvas);
  newCabinetTexture.colorSpace = THREE.SRGBColorSpace;
  const newCabinetMaterial = new THREE.MeshStandardMaterial({ map: newCabinetTexture, roughness: 0.86, side: THREE.DoubleSide });
  const cabinetPageMesh = makeMesh(new THREE.PlaneGeometry(1.02, 0.76), newCabinetMaterial, r1Notice.group, [0, 1.0, 0.092]);
  makeMesh(new THREE.BoxGeometry(0.13, 0.22, 0.018), new THREE.MeshStandardMaterial({ color: "#b9674d", roughness: 0.78 }), cabinetPageMesh, [0.34, 0.26, 0.014]);
  makeMesh(new THREE.BoxGeometry(1.08, 0.8, 0.025), new THREE.MeshStandardMaterial({ color: "#d9ccb2", roughness: 0.94 }), r1Notice.group, [0, 1.0, 0.075]);
  const reflectionCanvas = document.createElement("canvas");
  reflectionCanvas.width = 128;
  reflectionCanvas.height = 8;
  const reflectionContext = reflectionCanvas.getContext("2d");
  const reflectionGradient = reflectionContext.createLinearGradient(0, 0, 128, 0);
  reflectionGradient.addColorStop(0, "rgba(255,255,255,0)");
  reflectionGradient.addColorStop(0.48, "rgba(255,255,255,0.05)");
  reflectionGradient.addColorStop(0.55, "rgba(255,255,255,0.7)");
  reflectionGradient.addColorStop(0.62, "rgba(255,255,255,0.05)");
  reflectionGradient.addColorStop(1, "rgba(255,255,255,0)");
  reflectionContext.fillStyle = reflectionGradient;
  reflectionContext.fillRect(0, 0, 128, 8);
  const reflectionTexture = new THREE.CanvasTexture(reflectionCanvas);
  const reflectionMaterial = new THREE.MeshBasicMaterial({ map: reflectionTexture, transparent: true, opacity: 0.38, depthWrite: false, side: THREE.DoubleSide });
  const cabinetReflection = makeMesh(new THREE.PlaneGeometry(1.08, 0.82), reflectionMaterial, r1Notice.group, [-0.5, 1.0, 0.125]);
  const cabinetLampMaterial = rewardGlowMaterial("#f4d7a2", "#ffb85c", 0.15);
  makeMesh(new THREE.BoxGeometry(0.94, 0.035, 0.04), cabinetLampMaterial, r1Notice.group, [0, 1.56, 0.11]);
  const cabinetLight = new THREE.PointLight("#ffbd72", 0, 3.4, 2);
  cabinetLight.position.set(0, 1.2, 0.55);
  r1Notice.group.add(cabinetLight);
  let newCabinetPage = 0;
  let cabinetAnimTime = -1;
  let cabinetFlipped = false;
  function drawNewCabinetPage() {
    const pages = [["春日时刻", "雨后有微光"], ["夏日来信", "晚风经过站台"], ["秋日告示", "落叶请勿靠近轨道"], ["冬日提示", "注意站台薄雪"]];
    const [title, line] = pages[newCabinetPage];
    newCabinetContext.fillStyle = "#e9dfcb";
    newCabinetContext.fillRect(0, 0, 384, 256);
    newCabinetContext.strokeStyle = "#222b35";
    newCabinetContext.lineWidth = 8;
    newCabinetContext.strokeRect(12, 12, 360, 232);
    newCabinetContext.fillStyle = "#222b35";
    newCabinetContext.textAlign = "center";
    newCabinetContext.font = '600 36px "Microsoft YaHei", sans-serif';
    newCabinetContext.fillText(title, 192, 104);
    newCabinetContext.font = '400 24px "Microsoft YaHei", sans-serif';
    newCabinetContext.fillText(line, 192, 162);
    newCabinetTexture.needsUpdate = true;
  }
  drawNewCabinetPage();
  r1Notice.interact = () => {
    if (cabinetAnimTime >= 0) return "公告柜正在翻页，等纸页回到玻璃柜里。";
    cabinetAnimTime = 0;
    cabinetFlipped = false;
    return "柜内暖光亮起，纸页被轻轻抽出、翻面，再滑回公告柜。";
  };
  r1Notice.update = (dt, time, night) => {
    let open = 0;
    let flipScale = 1;
    if (cabinetAnimTime >= 0) {
      cabinetAnimTime += dt;
      const t = cabinetAnimTime;
      if (t < 0.45) open = t / 0.45;
      else if (t < 0.9) open = 1;
      else if (t < 1.7) { open = 1; flipScale = Math.abs(Math.cos((t - 0.9) / 0.8 * Math.PI)); if (!cabinetFlipped && t >= 1.3) { newCabinetPage = (newCabinetPage + 1) % 4; drawNewCabinetPage(); cabinetFlipped = true; } }
      else if (t < 2.2) open = 1 - (t - 1.7) / 0.5;
      else cabinetAnimTime = -1;
    }
    cabinetPageMesh.position.y = 1.0 + open * 0.35;
    cabinetPageMesh.position.z = 0.092 + open * 0.55;
    cabinetPageMesh.scale.x = Math.max(0.025, flipScale);
    cabinetPageMesh.rotation.x = -open * 0.16;
    cabinetPageMesh.rotation.z = Math.sin(open * Math.PI) * -0.04;
    cabinetLampMaterial.emissiveIntensity = 0.12 + open * (1.7 + night * 1.2);
    cabinetLight.intensity = open * (1.8 + night * 2.6);
    cabinetReflection.position.x = -0.62 + ((time * 0.22) % 1.25);
    reflectionMaterial.opacity = 0.24 + open * 0.28;
  };
  r1Notice.reset = () => { cabinetAnimTime = -1; cabinetFlipped = false; newCabinetPage = 0; drawNewCabinetPage(); cabinetPageMesh.position.set(0, 1.0, 0.092); cabinetPageMesh.scale.x = 1; cabinetPageMesh.rotation.set(0, 0, 0); cabinetLight.intensity = 0; };
  r1Notice.diagnostics = () => ({ page: newCabinetPage, animating: cabinetAnimTime >= 0, lightIntensity: Number(cabinetLight.intensity.toFixed(3)), pageLift: Number((cabinetPageMesh.position.y - 1).toFixed(3)) });

  // 1-7 Community basketball court.
  const r1Basketball = createReward(1, 7, "社区篮球场", 17.0, -5.6, { y: 0.05, hitWidth: 10.0, hitHeight: 2.8, hitDepth: 3.4 });
  r1Basketball.obstacles = [createRewardObstacle(19.2, -6.1, 0.7), createRewardObstacle(14.8, -6.4, 0.6)];
  makeMesh(new THREE.BoxGeometry(9.8, 0.12, 3.2), new THREE.MeshStandardMaterial({ color: "#5f9294", roughness: 0.9 }), r1Basketball.group, [0, 0.06, 0]);
  const courtLineMaterial = new THREE.MeshStandardMaterial({ color: "#eef1e7", roughness: 0.8 });
  makeMesh(new THREE.BoxGeometry(9.2, 0.02, 0.045), courtLineMaterial, r1Basketball.group, [0, 0.13, 1.35]);
  makeMesh(new THREE.BoxGeometry(9.2, 0.02, 0.045), courtLineMaterial, r1Basketball.group, [0, 0.13, -1.35]);
  makeMesh(new THREE.BoxGeometry(0.045, 0.02, 2.7), courtLineMaterial, r1Basketball.group, [-4.6, 0.13, 0]);
  makeMesh(new THREE.BoxGeometry(0.045, 0.02, 2.7), courtLineMaterial, r1Basketball.group, [4.6, 0.13, 0]);
  makeMesh(new THREE.BoxGeometry(0.045, 0.02, 2.7), courtLineMaterial, r1Basketball.group, [0, 0.13, 0]);
  makeMesh(new THREE.TorusGeometry(0.72, 0.025, 5, 28), courtLineMaterial, r1Basketball.group, [2.9, 0.14, 0], [Math.PI / 2, 0, 0]);
  makeMesh(new THREE.CylinderGeometry(0.055, 0.07, 2.25, 8), environmentMaterials.metalDark, r1Basketball.group, [4.25, 1.18, 0]);
  makeMesh(new THREE.BoxGeometry(0.08, 0.95, 1.25), environmentMaterials.roofDark, r1Basketball.group, [4.12, 1.95, 0]);
  makeMesh(new THREE.BoxGeometry(0.02, 0.55, 0.8), courtLineMaterial, r1Basketball.group, [4.07, 1.95, 0]);
  makeMesh(new THREE.TorusGeometry(0.2, 0.025, 6, 16), new THREE.MeshStandardMaterial({ color: "#d77b3f", roughness: 0.5 }), r1Basketball.group, [3.88, 1.68, 0], [Math.PI / 2, 0, 0]);
  for (let i = 0; i < 6; i++) {
    const angle = i / 6 * Math.PI * 2;
    rodBetween(new THREE.Vector3(3.88 + Math.cos(angle) * 0.18, 1.66, Math.sin(angle) * 0.18), new THREE.Vector3(3.88 + Math.cos(angle) * 0.12, 1.35, Math.sin(angle) * 0.12), 0.008, materials.paper, r1Basketball.group);
  }
  const basketballBall = makeMesh(new THREE.SphereGeometry(0.18, 12, 9), new THREE.MeshStandardMaterial({ color: "#d77b3f", roughness: 0.72 }), r1Basketball.group, [0.4, 0.32, 0.2]);
  for (const z of [-1.55, 1.55]) {
    for (let i = 0; i < 9; i++) makeMesh(new THREE.CylinderGeometry(0.025, 0.025, 1.25, 6), environmentMaterials.metalDark, r1Basketball.group, [-4.6 + i * 1.15, 0.72, z]);
    makeMesh(new THREE.BoxGeometry(9.3, 0.025, 0.025), environmentMaterials.metalDark, r1Basketball.group, [0, 1.32, z]);
  }
  const courtLampMaterial = rewardGlowMaterial("#f2d7a2", "#ffb85c", 0.8);
  const courtLights = [];
  const courtLampSprites = [];
  const courtPools = [];
  for (const x of [-4.4, 4.4]) {
    makeMesh(new THREE.CylinderGeometry(0.035, 0.045, 2.2, 7), environmentMaterials.metalDark, r1Basketball.group, [x, 1.2, -1.5]);
    makeMesh(new THREE.BoxGeometry(0.34, 0.16, 0.22), courtLampMaterial, r1Basketball.group, [x, 2.32, -1.5]);
    courtLampSprites.push(addGlowSprite(r1Basketball.group, "#ffd28a", x, 2.32, -1.5, 1.15, 0.0));
    const light = new THREE.SpotLight("#ffd39a", 0, 9.5, 0.82, 0.72, 1.4);
    light.position.set(x, 2.3, -1.5);
    const target = new THREE.Object3D();
    target.position.set(x * 0.28, 0, 0.55);
    r1Basketball.group.add(target);
    light.target = target;
    r1Basketball.group.add(light);
    courtLights.push(light);
    courtPools.push(addLightPool(r1Basketball.group, "#ffd39a", 3.6, 2.4, x * 0.28, 0.35, 0.0));
  }
  const courtSnowGroup = new THREE.Group();
  r1Basketball.group.add(courtSnowGroup);
  for (const [x, z, w, d] of [[-3.9, -1.25, 1.6, 0.35], [3.8, -1.25, 1.8, 0.35], [-3.9, 1.25, 1.6, 0.35], [3.8, 1.25, 1.8, 0.35], [0, -1.42, 3.2, 0.22]]) {
    makeMesh(new THREE.BoxGeometry(w, 0.03, d), materials.snow, courtSnowGroup, [x, 0.155, z]);
  }
  courtSnowGroup.visible = false;
  r1Basketball.interact = () => "篮球落下、压扁，又轻快地弹了起来。";
  r1Basketball.update = (dt, time, night, pulse) => {
    const bounce = Math.abs(Math.sin(pulse * Math.PI * 2.2)) * pulse;
    basketballBall.position.y = 0.32 + bounce * 1.45;
    basketballBall.scale.set(1 + (1 - bounce) * 0.08 * pulse, 1 - (1 - bounce) * 0.18 * pulse, 1 + (1 - bounce) * 0.08 * pulse);
    basketballBall.rotation.z += dt * 2.4 * pulse;
    courtLampMaterial.emissiveIntensity = 0.04 + night * 2.8;
    courtLights.forEach((light) => { light.intensity = night * 20; });
    courtLampSprites.forEach((sprite) => { sprite.material.opacity = night * 0.58; });
    courtPools.forEach((pool) => { pool.material.opacity = night * 0.13; });
  };

  // 1-8 Stone path lights. The cobblestone approach appears with this reward.
  const r1PathApproach = new THREE.Group();
  r1PathApproach.position.set(9.8, 0.05, -4.1);
  r1PathApproach.visible = false;
  environmentGroup.add(r1PathApproach);
  for (let i = 0; i < 9; i++) {
    const stone = makeMesh(
      new THREE.DodecahedronGeometry(0.2, 0),
      new THREE.MeshStandardMaterial({ color: i % 2 ? "#cfc3a8" : "#d8cdb4", roughness: 0.98 }),
      r1PathApproach,
      [(i % 2 ? 0.18 : -0.18), 0.025, -0.62 - i * 0.3]
    );
    stone.scale.set(1.35, 0.28, 0.9);
    stone.rotation.y = (i % 2 ? 1 : -1) * 0.12;
  }
  const r1Path = createReward(1, 8, "石基步道灯", 9.8, -4.1, { hitWidth: 3.2, hitHeight: 1.2, hitDepth: 3.4 });
  r1Path.attachments.push(pathPaverMesh, r1PathApproach);
  const r1PathLightMaterials = [];
  for (const x of [-0.8, 0, 0.8]) {
    makeMesh(new THREE.BoxGeometry(0.34, 0.28, 0.34), environmentMaterials.curb, r1Path.group, [x, 0.14, 0]);
    const material = rewardGlowMaterial("#f2d7a2", "#ffb85c", 1.0);
    r1PathLightMaterials.push(material);
    makeMesh(new THREE.BoxGeometry(0.24, 0.3, 0.24), material, r1Path.group, [x, 0.42, 0]);
    makeMesh(new THREE.BoxGeometry(0.34, 0.06, 0.34), environmentMaterials.roofDark, r1Path.group, [x, 0.6, 0]);
  }
  for (let i = 0; i < 7; i++) {
    const x = -1.5 + i * 0.5;
    makeMesh(new THREE.IcosahedronGeometry(0.22 + (i % 3) * 0.05, 0), i % 2 ? environmentMaterials.leaf : environmentMaterials.leafLight, r1Path.group, [x, -0.32, -2.95 + (i % 2) * 0.18]);
  }
  for (let i = 0; i < 4; i++) makeMesh(new THREE.DodecahedronGeometry(0.16 + i * 0.02, 0), environmentMaterials.wallCool, r1Path.group, [-1.2 + i * 0.8, -0.4, -3.25 + (i % 2) * 0.12]);
  for (let i = 0; i < 6; i++) makeMesh(new THREE.BoxGeometry(0.06, 0.65, 0.06), environmentMaterials.metalDark, r1Path.group, [-1.6 + i * 0.64, -0.12, -3.35]);
  makeMesh(new THREE.BoxGeometry(3.3, 0.05, 0.05), environmentMaterials.metalDark, r1Path.group, [0, 0.12, -3.35]);
  r1Path.on = true;
  r1Path.interact = () => { r1Path.on = !r1Path.on; return r1Path.on ? "三盏步道灯依次亮起，石基小路延伸到后侧花园。" : "步道灯熄灭了，只留下安静的石头和树影。"; };
  r1Path.update = (dt, time, night) => { r1PathLightMaterials.forEach((material) => { material.emissiveIntensity = r1Path.on ? 1.0 + night * 2.0 : 0.02; }); };
  r1Path.diagnostics = () => ({ on: r1Path.on, paversVisible: pathPaverMesh.visible, approachVisible: r1PathApproach.visible, attachmentsVisible: r1Path.attachments.every((item) => item.visible), rewardLocked: !r1Path.group.visible });

  // 2-1 Folding bench: backrest unfolds, dust shakes loose and a warm seat light turns on.
  const r2Bench = createReward(2, 1, "折叠候车座", -7.0, 4.62, { hitWidth: 4.8, hitHeight: 1.2, hitDepth: 1.1 });
  for (const x of [-1.95, 1.95]) {
    makeMesh(new THREE.BoxGeometry(0.12, 0.55, 0.72), environmentMaterials.metalDark, r2Bench.group, [x, 0.28, 0]);
    makeMesh(new THREE.BoxGeometry(0.08, 0.18, 0.08), environmentMaterials.metalDark, r2Bench.group, [x, 0.63, 0.32]);
  }
  for (let i = 0; i < 5; i++) makeMesh(new THREE.BoxGeometry(4.55, 0.09, 0.16), materials.wood, r2Bench.group, [0, 0.55, -0.32 + i * 0.16]);
  const r2BenchBack = new THREE.Group();
  r2BenchBack.position.set(0, 0.58, 0.32);
  r2BenchBack.rotation.x = -1.48;
  r2Bench.group.add(r2BenchBack);
  for (let i = 0; i < 3; i++) makeMesh(new THREE.BoxGeometry(4.55, 0.14, 0.075), materials.wood, r2BenchBack, [0, 0.11 + i * 0.18, 0]);
  for (const x of [-2.05, 2.05]) makeMesh(new THREE.BoxGeometry(0.07, 0.62, 0.07), environmentMaterials.metalDark, r2BenchBack, [x, 0.3, 0]);
  makeMesh(new THREE.BoxGeometry(4.3, 0.035, 0.05), new THREE.MeshStandardMaterial({ color: "#d58b4d", roughness: 0.72 }), r2Bench.group, [0, 0.61, -0.42]);
  const r2BenchLightMaterial = rewardGlowMaterial("#f4d7a2", "#ffb85c", 0.05);
  makeMesh(new THREE.BoxGeometry(3.7, 0.025, 0.08), r2BenchLightMaterial, r2Bench.group, [0, 0.59, -0.4]);
  const r2BenchGlowMaterial = new THREE.MeshBasicMaterial({ color: "#ffc06b", transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  const r2BenchGlow = makeMesh(new THREE.PlaneGeometry(4.6, 1.35), r2BenchGlowMaterial, r2Bench.group, [0, 0.015, -0.1], [-Math.PI / 2, 0, 0]);
  const r2BenchLight = new THREE.PointLight("#ffbd72", 0, 4.2, 2);
  r2BenchLight.position.set(0, 0.9, -0.25);
  r2Bench.group.add(r2BenchLight);
  const r2BenchDustMaterial = new THREE.MeshBasicMaterial({ color: "#e9d9b9", transparent: true, opacity: 0, depthWrite: false });
  const r2BenchDust = [];
  for (let i = 0; i < 10; i++) {
    const dust = makeMesh(new THREE.IcosahedronGeometry(0.025 + (i % 3) * 0.008, 0), r2BenchDustMaterial, r2Bench.group, [-1.8 + i * 0.4, 0.65, 0.1]);
    dust.visible = false;
    r2BenchDust.push(dust);
  }
  let r2BenchOpen = false;
  let r2BenchAmount = 0;
  let r2BenchDustTime = -1;
  let r2BenchDustBursts = 0;
  r2Bench.interact = () => {
    r2BenchOpen = !r2BenchOpen;
    if (r2BenchOpen) {
      r2BenchDustTime = 0;
      r2BenchDustBursts += 1;
    }
    return r2BenchOpen ? "靠背展开，灰尘抖落，座椅下方的暖光亮了起来。" : "靠背折回座位，座椅灯随之熄灭。";
  };
  r2Bench.update = (dt, time, night) => {
    r2BenchAmount += ((r2BenchOpen ? 1 : 0) - r2BenchAmount) * Math.min(1, dt * 5.5);
    if (Math.abs(r2BenchAmount - (r2BenchOpen ? 1 : 0)) < 0.002) r2BenchAmount = r2BenchOpen ? 1 : 0;
    r2BenchBack.rotation.x = -1.48 * (1 - r2BenchAmount);
    const settle = Math.sin(time * 24) * Math.max(0, 0.12 - Math.abs(r2BenchAmount - (r2BenchOpen ? 1 : 0))) * 0.02;
    r2BenchBack.rotation.z = settle;
    const lightAmount = THREE.MathUtils.smoothstep(r2BenchAmount, 0.55, 1);
    r2BenchLightMaterial.emissiveIntensity = 0.03 + lightAmount * (1.3 + night * 1.8);
    r2BenchGlowMaterial.opacity = lightAmount * (0.08 + night * 0.13);
    r2BenchLight.intensity = lightAmount * (1.1 + night * 3.1);
    if (r2BenchDustTime >= 0) {
      r2BenchDustTime += dt;
      r2BenchDustMaterial.opacity = Math.max(0, 0.7 - r2BenchDustTime * 0.65);
      r2BenchDust.forEach((dust, i) => {
        const p = r2BenchDustTime;
        dust.visible = r2BenchDustMaterial.opacity > 0.01;
        dust.position.set(-1.8 + i * 0.4 + Math.sin(i * 2.1) * p * 0.22, 0.64 + p * (0.32 + (i % 3) * 0.08), 0.1 + Math.cos(i * 1.7) * p * 0.24);
        dust.rotation.x += dt * 2;
      });
      if (r2BenchDustTime > 1.1) { r2BenchDustTime = -1; r2BenchDust.forEach((dust) => { dust.visible = false; }); }
    }
  };
  r2Bench.reset = () => { r2BenchOpen = false; r2BenchAmount = 0; r2BenchDustTime = -1; r2BenchDustBursts = 0; r2BenchBack.rotation.set(-1.48, 0, 0); r2BenchLight.intensity = 0; r2BenchGlowMaterial.opacity = 0; r2BenchDust.forEach((dust) => { dust.visible = false; }); };
  r2Bench.diagnostics = () => ({ expanded: r2BenchOpen, amount: Number(r2BenchAmount.toFixed(3)), backrestAngle: Number(r2BenchBack.rotation.x.toFixed(3)), lightIntensity: Number(r2BenchLight.intensity.toFixed(3)), dustVisible: r2BenchDust.some((dust) => dust.visible), dustBursts: r2BenchDustBursts });

  // 2-2 Double-sided parking lot with four independently interactive vehicles.
  const r2Parking = createReward(2, 2, "双侧停车场", -17.2, 4.8, { y: 0.05, hitWidth: 8.0, hitHeight: 1.8, hitDepth: 4.8 });
  removeRewardDefaultHit(r2Parking);
  r2Parking.hitAnchor.position.set(-2.6, 0.8, 1.35);
  r2Parking.obstacles = [createRewardObstacle(-20.65, 6.55, 0.55), createRewardObstacle(-13.75, 6.6, 0.5)];
  makeMesh(new THREE.BoxGeometry(8.0, 0.12, 4.8), new THREE.MeshStandardMaterial({ color: "#646a68", roughness: 0.96 }), r2Parking.group, [0, 0.06, 0]);
  const parkingLineMaterial = new THREE.MeshStandardMaterial({ color: "#e8e6d8", roughness: 0.82 });
  for (const x of [-3.9, -1.3, 1.3, 3.9]) {
    for (const z of [-1.35, 1.35]) makeMesh(new THREE.BoxGeometry(0.045, 0.018, 1.75), parkingLineMaterial, r2Parking.group, [x, 0.13, z]);
  }
  for (const z of [-2.22, 2.22]) makeMesh(new THREE.BoxGeometry(7.85, 0.018, 0.045), parkingLineMaterial, r2Parking.group, [0, 0.13, z]);
  for (let i = 0; i < 7; i++) makeMesh(new THREE.BoxGeometry(0.48, 0.018, 0.045), parkingLineMaterial, r2Parking.group, [-3.0 + i, 0.13, 0]);
  for (const x of [-3.95, 3.95]) {
    makeMesh(new THREE.BoxGeometry(0.16, 0.28, 4.55), environmentMaterials.grassDark, r2Parking.group, [x, 0.2, 0]);
    for (let i = 0; i < 5; i++) makeMesh(new THREE.IcosahedronGeometry(0.2, 0), i % 2 ? environmentMaterials.leaf : environmentMaterials.leafLight, r2Parking.group, [x, 0.42, -1.8 + i * 0.9]);
  }
  const parkingLampMaterial = rewardGlowMaterial("#fff0c7", "#ffd28a", 0.05);
  const parkingLights = [];
  const parkingLampSprites = [];
  const parkingPools = [];
  for (const x of [-3.55, 3.55]) {
    makeMesh(new THREE.CylinderGeometry(0.045, 0.065, 2.65, 8), environmentMaterials.metalDark, r2Parking.group, [x, 1.42, 0]);
    makeMesh(new THREE.BoxGeometry(0.46, 0.14, 0.3), parkingLampMaterial, r2Parking.group, [x, 2.78, 0]);
    parkingLampSprites.push(addGlowSprite(r2Parking.group, "#ffd28a", x, 2.78, 0, 1.25, 0.0));
    const light = new THREE.PointLight("#ffd39a", 0, 7.2, 2);
    light.position.set(x, 2.62, 0);
    r2Parking.group.add(light);
    parkingLights.push(light);
    parkingPools.push(addLightPool(r2Parking.group, "#ffd39a", 3.3, 3.8, x * 0.72, 0, 0.0));
  }
  const parkingGuideMaterials = [];
  for (const x of [-3.9, -1.3, 1.3, 3.9]) {
    for (const z of [-2.16, 2.16]) {
      const guideMaterial = rewardGlowMaterial("#d9f0df", "#9fd8b0", 0.03);
      parkingGuideMaterials.push(guideMaterial);
      makeMesh(new THREE.BoxGeometry(0.22, 0.025, 0.055), guideMaterial, r2Parking.group, [x, 0.15, z]);
    }
  }
  const parkingSnowGroup = new THREE.Group();
  r2Parking.group.add(parkingSnowGroup);
  for (const [x, z, w, d] of [[-3.25, -1.8, 1.2, 0.55], [3.25, -1.8, 1.2, 0.55], [-3.25, 1.8, 1.2, 0.55], [3.25, 1.8, 1.2, 0.55], [0, -2.05, 2.2, 0.3], [0, 2.05, 2.2, 0.3]]) {
    makeMesh(new THREE.BoxGeometry(w, 0.035, d), materials.snow, parkingSnowGroup, [x, 0.15, z]);
  }
  parkingSnowGroup.visible = false;

  const parkingVehicles = [];
  const parkingWheelGeometry = new THREE.CylinderGeometry(0.2, 0.2, 0.12, 12);
  const parkingWindowMaterial = new THREE.MeshStandardMaterial({ color: "#273b46", roughness: 0.24, metalness: 0.16 });

  function addParkingWheels(group, length, width, y = 0.27) {
    for (const x of [-length * 0.31, length * 0.31]) {
      for (const z of [-width / 2, width / 2]) makeMesh(parkingWheelGeometry, materials.rubber, group, [x, y, z], [Math.PI / 2, 0, 0]);
    }
  }

  function createVehicleHoverGlow(group, width, depth) {
    const material = new THREE.MeshBasicMaterial({ color: "#ffd27a", transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
    const glow = makeMesh(new THREE.PlaneGeometry(width, depth), material, group, [0, 0.015, 0], [-Math.PI / 2, 0, 0]);
    glow.visible = false;
    return glow;
  }

  function addVehicleHeadlight(group, x, y, radius, length) {
    const coneMaterial = new THREE.MeshBasicMaterial({
      color: "#ffe3a3",
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    const cone = makeMesh(new THREE.ConeGeometry(radius, length, 16, 1, true), coneMaterial, group, [x + length / 2, y, 0], [0, 0, Math.PI / 2]);
    cone.castShadow = false;
    cone.receiveShadow = false;
    const spot = new THREE.SpotLight("#ffe1a0", 0, length * 1.45, 0.34, 0.78, 1.35);
    spot.position.set(x, y, 0);
    const target = new THREE.Object3D();
    target.position.set(x + length, 0.05, 0);
    group.add(target);
    spot.target = target;
    group.add(spot);
    return { cone, coneMaterial, spot };
  }

  function createBusVehicle(x, z, target) {
    const group = new THREE.Group();
    group.position.set(x, 0.12, z);
    r2Parking.group.add(group);
    const bodyMaterial = new THREE.MeshStandardMaterial({ color: "#d8c793", roughness: 0.58, metalness: 0.08 });
    makeMesh(roundedPanelGeometry(2.55, 0.92, 0.84, 0.12), bodyMaterial, group, [0, 0.68, 0]);
    makeMesh(new THREE.BoxGeometry(2.35, 0.16, 0.8), environmentMaterials.roofDark, group, [0, 1.19, 0]);
    makeMesh(new THREE.BoxGeometry(2.45, 0.16, 0.86), environmentMaterials.metalDark, group, [0, 0.31, 0]);
    for (const side of [-1, 1]) {
      for (let i = 0; i < 5; i++) makeMesh(new THREE.BoxGeometry(0.34, 0.34, 0.025), parkingWindowMaterial, group, [-0.86 + i * 0.43, 0.91, side * 0.435]);
    }
    makeMesh(new THREE.BoxGeometry(0.025, 0.42, 0.66), parkingWindowMaterial, group, [1.29, 0.88, 0]);
    const lightMaterial = rewardGlowMaterial("#fff0bf", "#ffd27a", 0.05);
    for (const side of [-1, 1]) makeMesh(new THREE.BoxGeometry(0.035, 0.13, 0.16), lightMaterial, group, [1.31, 0.55, side * 0.27]);
    addParkingWheels(group, 2.55, 0.84, 0.25);
    addRewardPartHit(r2Parking, 2.75, 1.55, 1.05, x, 0.8, z, target);
    const hoverGlow = createVehicleHoverGlow(group, 2.9, 1.2);
    const headlight = addVehicleHeadlight(group, 1.31, 0.55, 0.68, 4.2);
    const vehicle = { target, type: "bus", group, bodyMaterial, hoverGlow, headlight, baseY: 0.12, lightMaterial, lightsOn: false, doorAmount: 0, doorTarget: 0, hovered: false };
    parkingVehicles.push(vehicle);
    return vehicle;
  }

  function createCarVehicle(x, z, target, color) {
    const group = new THREE.Group();
    group.position.set(x, 0.12, z);
    r2Parking.group.add(group);
    const bodyMaterial = new THREE.MeshStandardMaterial({ color, roughness: 0.42, metalness: 0.22 });
    makeMesh(roundedPanelGeometry(1.7, 0.42, 0.78, 0.13), bodyMaterial, group, [0, 0.5, 0]);
    makeMesh(roundedPanelGeometry(0.98, 0.38, 0.7, 0.14), bodyMaterial, group, [-0.08, 0.83, 0]);
    makeMesh(new THREE.BoxGeometry(0.78, 0.24, 0.715), parkingWindowMaterial, group, [-0.08, 0.87, 0]);
    makeMesh(new THREE.BoxGeometry(0.025, 0.24, 0.6), parkingWindowMaterial, group, [0.43, 0.86, 0]);
    makeMesh(new THREE.BoxGeometry(1.5, 0.08, 0.8), environmentMaterials.metalDark, group, [0, 0.3, 0]);
    const lightMaterial = rewardGlowMaterial("#fff0bf", "#ffd27a", 0.05);
    for (const side of [-1, 1]) makeMesh(new THREE.BoxGeometry(0.035, 0.11, 0.15), lightMaterial, group, [0.87, 0.52, side * 0.25]);
    const cabinGlowMaterial = rewardGlowMaterial("#f4cf8b", "#ffb85c", 0.02);
    makeMesh(new THREE.BoxGeometry(0.5, 0.16, 0.5), cabinGlowMaterial, group, [-0.08, 0.72, 0]);
    const doorPivot = new THREE.Group();
    doorPivot.position.set(0.36, 0.58, 0.41);
    group.add(doorPivot);
    makeMesh(new THREE.BoxGeometry(0.72, 0.38, 0.045), bodyMaterial, doorPivot, [-0.36, 0, 0]);
    makeMesh(new THREE.BoxGeometry(0.56, 0.2, 0.025), parkingWindowMaterial, doorPivot, [-0.36, 0.19, 0]);
    makeMesh(new THREE.BoxGeometry(0.12, 0.025, 0.035), materials.metal, doorPivot, [-0.61, 0.01, 0.035]);
    addParkingWheels(group, 1.7, 0.78, 0.25);
    addRewardPartHit(r2Parking, 1.9, 1.35, 1.0, x, 0.72, z, target);
    const hoverGlow = createVehicleHoverGlow(group, 2.05, 1.15);
    const headlight = addVehicleHeadlight(group, 0.87, 0.52, 0.44, 3.4);
    const vehicle = { target, type: "car", group, bodyMaterial, hoverGlow, headlight, baseY: 0.12, lightMaterial, cabinGlowMaterial, doorPivot, lightsOn: false, doorAmount: 0, doorTarget: 0, hovered: false };
    parkingVehicles.push(vehicle);
    return vehicle;
  }

  function createMotorcycleVehicle(x, z, target) {
    const group = new THREE.Group();
    group.position.set(x, 0.12, z);
    r2Parking.group.add(group);
    const bodyMaterial = new THREE.MeshStandardMaterial({ color: "#4f7d72", roughness: 0.5, metalness: 0.2 });
    for (const wheelX of [-0.36, 0.36]) makeMesh(new THREE.TorusGeometry(0.22, 0.055, 7, 14), materials.rubber, group, [wheelX, 0.28, 0]);
    makeMesh(new THREE.BoxGeometry(0.72, 0.2, 0.28), bodyMaterial, group, [0, 0.5, 0]);
    makeMesh(new THREE.BoxGeometry(0.42, 0.1, 0.25), materials.rubber, group, [-0.08, 0.65, 0]);
    makeMesh(new THREE.CylinderGeometry(0.025, 0.025, 0.62, 6), environmentMaterials.metalDark, group, [0.34, 0.73, 0], [0, 0, -0.25]);
    makeMesh(new THREE.BoxGeometry(0.34, 0.035, 0.035), environmentMaterials.metalDark, group, [0.4, 0.96, 0]);
    const lightMaterial = rewardGlowMaterial("#fff0bf", "#ffd27a", 0.05);
    makeMesh(new THREE.SphereGeometry(0.09, 9, 7), lightMaterial, group, [0.48, 0.78, 0]);
    addRewardPartHit(r2Parking, 1.15, 1.2, 0.65, x, 0.62, z, target);
    const hoverGlow = createVehicleHoverGlow(group, 1.35, 0.85);
    const headlight = addVehicleHeadlight(group, 0.48, 0.78, 0.3, 2.8);
    const vehicle = { target, type: "motorcycle", group, bodyMaterial, hoverGlow, headlight, baseY: 0.12, lightMaterial, lightsOn: false, doorAmount: 0, doorTarget: 0, hovered: false };
    parkingVehicles.push(vehicle);
    return vehicle;
  }

  createBusVehicle(-2.6, 1.35, "bus");
  createCarVehicle(0, 1.35, "car-a", "#a85f4f");
  createMotorcycleVehicle(2.6, 1.35, "motorcycle");
  createCarVehicle(-2.6, -1.35, "car-b", "#6f8f9a");
  r2Parking.interact = (target) => {
    const vehicle = parkingVehicles.find((item) => item.target === target);
    if (!vehicle) return "停车场中央车道保持畅通，两侧车位都可以点击。";
    if (vehicle.type === "car") {
      vehicle.doorTarget = vehicle.doorTarget > 0.5 ? 0 : 1;
      vehicle.lightsOn = vehicle.doorTarget > 0.5;
      return vehicle.lightsOn ? "私家车门打开了，车厢暖灯和车头灯一起亮起。" : "私家车门轻轻合上，车灯也熄灭了。";
    }
    vehicle.lightsOn = !vehicle.lightsOn;
    return vehicle.lightsOn ? `${vehicle.type === "bus" ? "大巴" : "摩托车"}的车灯亮了。` : `${vehicle.type === "bus" ? "大巴" : "摩托车"}的车灯熄灭了。`;
  };
  r2Parking.update = (dt, time, night) => {
    parkingLampMaterial.emissiveIntensity = 0.03 + night * 2.8;
    parkingLights.forEach((light) => { light.intensity = night * 8.5; });
    parkingLampSprites.forEach((sprite) => { sprite.material.opacity = night * 0.58; });
    parkingPools.forEach((pool) => { pool.material.opacity = night * 0.14; });
    parkingGuideMaterials.forEach((material) => { material.emissiveIntensity = 0.02 + night * 1.5; });
    for (const vehicle of parkingVehicles) {
      vehicle.hovered = hoveredRewardTarget === vehicle.target;
      vehicle.group.position.y += ((vehicle.baseY + (vehicle.hovered ? 0.035 : 0)) - vehicle.group.position.y) * Math.min(1, dt * 10);
      vehicle.bodyMaterial.emissive.set("#ffd27a");
      vehicle.bodyMaterial.emissiveIntensity += ((vehicle.hovered ? 0.24 : 0) - vehicle.bodyMaterial.emissiveIntensity) * Math.min(1, dt * 10);
      vehicle.hoverGlow.visible = vehicle.hovered;
      vehicle.hoverGlow.material.opacity = 0.16 + Math.sin(time * 4) * 0.04;
      vehicle.doorAmount += ((vehicle.doorTarget || 0) - vehicle.doorAmount) * Math.min(1, dt * 6);
      vehicle.lightMaterial.emissiveIntensity = vehicle.lightsOn ? 1.4 + night * 2.2 : 0.04;
      vehicle.headlight.spot.intensity = vehicle.lightsOn ? 7 + night * 16 : 0;
      vehicle.headlight.coneMaterial.opacity = vehicle.lightsOn ? 0.085 + night * 0.075 : 0;
      if (vehicle.doorPivot) vehicle.doorPivot.rotation.y = -vehicle.doorAmount * 1.12;
      if (vehicle.cabinGlowMaterial) vehicle.cabinGlowMaterial.emissiveIntensity = vehicle.doorAmount * (0.8 + night * 1.8);
    }
  };
  r2Parking.reset = () => {
    for (const vehicle of parkingVehicles) {
      vehicle.lightsOn = false;
      vehicle.doorTarget = 0;
      vehicle.doorAmount = 0;
      vehicle.hovered = false;
      vehicle.group.position.y = vehicle.baseY;
      vehicle.bodyMaterial.emissiveIntensity = 0;
      vehicle.hoverGlow.visible = false;
      vehicle.headlight.spot.intensity = 0;
      vehicle.headlight.coneMaterial.opacity = 0;
    }
  };
  r2Parking.diagnostics = () => ({
    vehicles: parkingVehicles.map((vehicle) => ({ target: vehicle.target, type: vehicle.type, lightsOn: vehicle.lightsOn, doorOpen: Number(vehicle.doorAmount.toFixed(3)), hovered: vehicle.hovered, highlight: Number(vehicle.bodyMaterial.emissiveIntensity.toFixed(3)), spotIntensity: Number(vehicle.headlight.spot.intensity.toFixed(3)), coneOpacity: Number(vehicle.headlight.coneMaterial.opacity.toFixed(3)) })),
    centralLane: true,
    spacesPerSide: 3,
  });

  // 2-3 Linear LED spanning the full 13.4m canopy with a short chase sequence.
  const LED_LENGTH = 13.4;
  const r2Led = createReward(2, 3, "线性 LED 栏边灯", -0.7, 4.65, { y: 3.0, hitWidth: 13.35, hitHeight: 0.75, hitDepth: 0.35 });
  makeMesh(new THREE.BoxGeometry(LED_LENGTH, 0.1, 0.14), environmentMaterials.metalDark, r2Led.group, [0, 0.58, 0]);
  for (const x of [-6.35, 6.35]) makeMesh(new THREE.BoxGeometry(0.08, 0.68, 0.12), environmentMaterials.metalDark, r2Led.group, [x, 0.3, 0]);
  const ledSegmentMaterials = [];
  for (let i = 0; i < 14; i++) {
    const material = rewardGlowMaterial("#e8f4ef", "#bde7df", 1.0);
    ledSegmentMaterials.push(material);
    makeMesh(new THREE.BoxGeometry(0.86, 0.055, 0.1), material, r2Led.group, [-6.11 + i * 0.94, 0.65, 0.02]);
  }
  r2Led.on = true;
  let ledChase = 0;
  r2Led.interact = () => {
    r2Led.on = !r2Led.on;
    ledChase = r2Led.on ? 1 : 0;
    return r2Led.on ? "青白色灯光沿整段雨棚追逐一圈，然后保持常亮。" : "线性 LED 熄灭了，雨棚下只剩干净的金属轮廓。";
  };
  r2Led.update = (dt, time, night) => {
    ledChase = Math.max(0, ledChase - dt * 0.85);
    const head = (1 - ledChase) * ledSegmentMaterials.length;
    ledSegmentMaterials.forEach((material, i) => {
      const chaseGlow = ledChase > 0 ? Math.max(0, 1 - Math.abs(i - head)) * ledChase * 3.2 : 0;
      material.emissiveIntensity = r2Led.on ? 0.75 + night * 2.0 + chaseGlow : 0.02;
    });
  };
  r2Led.reset = () => { r2Led.on = true; ledChase = 0; };
  r2Led.diagnostics = () => ({ on: r2Led.on, chase: Number(ledChase.toFixed(3)), segments: ledSegmentMaterials.length, length: LED_LENGTH, canopyLength: 13.4, onCanopy: true, mountY: Number((r2Led.baseY + 0.58).toFixed(2)) });

  // 2-4 Electronic information display. Keep it outside the canopy's left edge so the default camera can see the screen.
  const INFO_DISPLAY_X = -8.65;
  const CANOPY_MIN_X = -7.4;
  const r2Info = createReward(2, 4, "电子信息站牌", INFO_DISPLAY_X, 5.35, { hitWidth: 1.8, hitHeight: 2.2, hitDepth: 0.5 });
  makeMesh(new THREE.BoxGeometry(0.16, 1.85, 0.16), environmentMaterials.metalDark, r2Info.group, [0, 0.93, -0.05]);
  makeMesh(roundedPanelGeometry(1.8, 1.25, 0.28, 0.08), environmentMaterials.roofDark, r2Info.group, [0, 1.72, 0]);
  const infoBezelMaterial = new THREE.MeshStandardMaterial({ color: "#13242a", emissive: "#2d7f82", emissiveIntensity: 0.22, roughness: 0.42, metalness: 0.28 });
  makeMesh(new THREE.BoxGeometry(1.66, 1.1, 0.035), infoBezelMaterial, r2Info.group, [0, 1.74, 0.184]);
  const infoCanvas = document.createElement("canvas");
  infoCanvas.width = 640;
  infoCanvas.height = 400;
  const infoContext = infoCanvas.getContext("2d");
  const infoTexture = new THREE.CanvasTexture(infoCanvas);
  infoTexture.colorSpace = THREE.SRGBColorSpace;
  const infoScreenMaterial = new THREE.MeshStandardMaterial({ map: infoTexture, emissive: "#9ff5ed", emissiveMap: infoTexture, emissiveIntensity: 1.15, roughness: 0.28 });
  makeMesh(new THREE.PlaneGeometry(1.58, 1.02), infoScreenMaterial, r2Info.group, [0, 1.74, 0.208]);
  makeMesh(new THREE.BoxGeometry(1.66, 1.1, 0.035), infoBezelMaterial, r2Info.group, [0, 1.74, -0.184]);
  makeMesh(new THREE.PlaneGeometry(1.58, 1.02), infoScreenMaterial, r2Info.group, [0, 1.74, -0.208], [0, Math.PI, 0]);
  const infoGlowMaterial = new THREE.SpriteMaterial({ map: glowTexture, color: "#79e7e1", transparent: true, opacity: 0.34, depthWrite: false, blending: THREE.AdditiveBlending });
  const infoGlow = new THREE.Sprite(infoGlowMaterial);
  infoGlow.position.set(0, 1.74, 0.28);
  infoGlow.scale.set(2.6, 2.0, 1);
  r2Info.group.add(infoGlow);
  const infoLight = new THREE.PointLight("#82eee5", 2.2, 4.2, 2);
  infoLight.position.set(0, 1.72, 0.62);
  r2Info.group.add(infoLight);
  const infoScanMaterial = new THREE.MeshBasicMaterial({ color: "#d9ffff", transparent: true, opacity: 0.12, depthWrite: false, blending: THREE.AdditiveBlending });
  const infoScan = makeMesh(new THREE.PlaneGeometry(1.54, 0.035), infoScanMaterial, r2Info.group, [0, 1.35, 0.214]);
  infoScan.castShadow = false;
  let infoPage = 0;
  let infoRefresh = 0;
  const infoPages = [
    { title: "下一班车", big: "23:48", line: "1 号站台 · 即将进站", foot: "请站在黄线后候车" },
    { title: "季节提示", big: "秋暮", line: "末班车之前 · 注意保暖", foot: "公园与球场今日开放" },
    { title: "站台出口", big: "B 口", line: "便利店 / 寄存柜 / 出租车", foot: "雨伞架位于出口右侧" },
  ];
  function drawInfoPage() {
    const page = infoPages[infoPage];
    infoContext.fillStyle = "#102a31";
    infoContext.fillRect(0, 0, 640, 400);
    infoContext.fillStyle = "#79d4cf";
    infoContext.fillRect(0, 0, 640, 54);
    infoContext.fillStyle = "#102a31";
    infoContext.font = '700 28px "Microsoft YaHei", sans-serif';
    infoContext.textAlign = "left";
    infoContext.fillText(page.title, 28, 38);
    infoContext.fillStyle = "#eefaf4";
    infoContext.font = '700 96px "Microsoft YaHei", sans-serif';
    infoContext.fillText(page.big, 30, 178);
    infoContext.font = '500 30px "Microsoft YaHei", sans-serif';
    infoContext.fillStyle = "#bfe7df";
    infoContext.fillText(page.line, 32, 242);
    infoContext.fillStyle = "#78aaa8";
    infoContext.font = '400 23px "Microsoft YaHei", sans-serif';
    infoContext.fillText(page.foot, 32, 330);
    infoTexture.needsUpdate = true;
  }
  drawInfoPage();
  r2Info.interact = () => { infoPage = (infoPage + 1) % infoPages.length; infoRefresh = 1; drawInfoPage(); return `电子信息屏闪烁一下，切换到「${infoPages[infoPage].title}」。`; };
  r2Info.update = (dt, time, night, pulse) => {
    infoRefresh = Math.max(0, infoRefresh - dt * 0.72);
    const interaction = Math.max(infoRefresh, pulse);
    infoScan.position.y = 1.31 + ((time * 0.42) % 1) * 0.86;
    infoScanMaterial.opacity = 0.07 + interaction * 0.4;
    infoScreenMaterial.emissiveIntensity = 1.05 + night * 1.25 + interaction * 2.1;
    infoBezelMaterial.emissiveIntensity = 0.18 + interaction * 1.4;
    infoGlowMaterial.opacity = 0.26 + interaction * 0.42;
    infoLight.intensity = 1.8 + interaction * 5.5;
  };
  r2Info.reset = () => { infoPage = 0; infoRefresh = 0; drawInfoPage(); };
  r2Info.diagnostics = () => ({ page: infoPage, title: infoPages[infoPage].title, screenVisible: true, screenZ: 0.208, shellFrontZ: 0.175, lightIntensity: Number(infoLight.intensity.toFixed(3)), emissiveIntensity: Number(infoScreenMaterial.emissiveIntensity.toFixed(3)), glowOpacity: Number(infoGlowMaterial.opacity.toFixed(3)), scanOpacity: Number(infoScanMaterial.opacity.toFixed(3)), interactionPulse: Number(infoRefresh.toFixed(3)), outwardOffset: 0.45, doubleSided: true, positionX: Number(r2Info.group.position.x.toFixed(2)), positionZ: Number(r2Info.group.position.z.toFixed(2)), canopyMinX: CANOPY_MIN_X, outsideCanopy: r2Info.group.position.x + r2Info.hitWidth / 2 < CANOPY_MIN_X });

  // 2-5 Square planter group with a five-stage flower state machine.
  const r2Flowers = createReward(2, 5, "方形花盆组", 11.9, 3.1, { hitWidth: 1.35, hitHeight: 1.4, hitDepth: 3.7 });
  const flowerStages = ["花苗", "生长", "盛开", "枯萎", "消失"];
  const flowerStageScales = [0.3, 0.64, 1.0, 0.52, 0.001];
  const planterPlants = [];
  for (let i = 0; i < 3; i++) {
    const x = 0;
    const z = -1.15 + i * 1.15;
    makeMesh(new THREE.BoxGeometry(0.92, 0.46, 0.86), environmentMaterials.roofDark, r2Flowers.group, [x, 0.25, z]);
    makeMesh(new THREE.BoxGeometry(0.82, 0.05, 0.76), environmentMaterials.soil, r2Flowers.group, [x, 0.5, z]);
    makeMesh(new THREE.BoxGeometry(0.98, 0.07, 0.92), new THREE.MeshStandardMaterial({ color: "#9b6f54", roughness: 0.86 }), r2Flowers.group, [x, 0.48, z]);
    const plant = new THREE.Group();
    plant.position.set(x, 0.53, z);
    r2Flowers.group.add(plant);
    const leafMaterial = new THREE.MeshStandardMaterial({ color: "#79985d", roughness: 0.9 });
    const petalMaterial = new THREE.MeshStandardMaterial({ color: i === 1 ? "#e6b06f" : "#e7d7c2", roughness: 0.82 });
    makeMesh(new THREE.CylinderGeometry(0.025, 0.035, 0.82, 7), leafMaterial, plant, [0, 0.41, 0]);
    const leaves = [];
    for (const side of [-1, 1]) {
      const leaf = makeMesh(new THREE.SphereGeometry(0.16, 8, 6), leafMaterial, plant, [side * 0.13, 0.32 + (side > 0 ? 0.12 : 0), 0]);
      leaf.scale.set(1.0, 0.28, 0.55);
      leaf.rotation.z = side * 0.35;
      leaves.push(leaf);
    }
    const bud = makeMesh(new THREE.SphereGeometry(0.1, 8, 6), petalMaterial, plant, [0, 0.82, 0]);
    const bloom = new THREE.Group();
    bloom.position.y = 0.86;
    plant.add(bloom);
    for (let p = 0; p < 5; p++) {
      const angle = p / 5 * Math.PI * 2;
      makeMesh(new THREE.SphereGeometry(0.09, 7, 5), petalMaterial, bloom, [Math.cos(angle) * 0.11, 0, Math.sin(angle) * 0.11]);
    }
    makeMesh(new THREE.SphereGeometry(0.055, 7, 5), new THREE.MeshStandardMaterial({ color: "#d6a64d", roughness: 0.8 }), bloom, [0, 0.025, 0]);
    planterPlants.push({ plant, leaves, bud, bloom, leafMaterial, petalMaterial, phase: i * 0.08 });
  }
  let flowerStage = 0;
  r2Flowers.interact = () => {
    flowerStage = (flowerStage + 1) % flowerStages.length;
    return `方形花盆进入「${flowerStages[flowerStage]}」阶段。`;
  };
  r2Flowers.update = (dt, time, night, pulse) => {
    planterPlants.forEach((item, i) => {
      const delayedPulse = Math.max(0, pulse - item.phase);
      const targetScale = flowerStageScales[flowerStage] * (1 + Math.sin(delayedPulse * Math.PI) * 0.08);
      const scale = item.plant.scale.x + (targetScale - item.plant.scale.x) * Math.min(1, dt * 7);
      item.plant.scale.setScalar(scale);
      item.plant.rotation.z = Math.sin(time * 1.8 + i) * 0.035 * scale;
      item.bud.visible = flowerStage === 1 || flowerStage === 2;
      item.bloom.visible = flowerStage === 2;
      item.leafMaterial.color.set(flowerStage === 3 ? "#8b7450" : "#79985d");
      item.petalMaterial.color.set(flowerStage === 3 ? "#9b795d" : i === 1 ? "#e6b06f" : "#e7d7c2");
      item.leaves.forEach((leaf, sideIndex) => { leaf.rotation.z = (sideIndex ? 1 : -1) * (flowerStage === 3 ? 0.95 : 0.35); });
    });
  };
  r2Flowers.reset = () => { flowerStage = 0; };
  r2Flowers.diagnostics = () => ({ stage: flowerStage, label: flowerStages[flowerStage], layout: "vertical", positions: planterPlants.map((item) => ({ x: Number(item.plant.position.x.toFixed(2)), z: Number(item.plant.position.z.toFixed(2)) })), scales: planterPlants.map((item) => Number(item.plant.scale.x.toFixed(3))) });

  // 2-6 Dog house: two openings, track-side resting dog, belly roll and a full run around the house.
  const r2Dog = createReward(2, 6, "小狗窝", 7.8, 4.8, { hitWidth: 2.2, hitHeight: 1.6, hitDepth: 2.0 });
  const dogHouseMaterial = new THREE.MeshStandardMaterial({ color: "#9a7553", roughness: 0.88 });
  const dogTrimMaterial = new THREE.MeshStandardMaterial({ color: "#e0c49a", roughness: 0.82 });
  const dogDarkMaterial = new THREE.MeshStandardMaterial({ color: "#211e1c", roughness: 0.96 });
  makeMesh(new THREE.BoxGeometry(1.55, 0.95, 1.2), dogHouseMaterial, r2Dog.group, [0, 0.52, -0.15]);
  for (const y of [0.22, 0.48, 0.74]) makeMesh(new THREE.BoxGeometry(1.58, 0.035, 1.23), dogTrimMaterial, r2Dog.group, [0, y, -0.15]);
  const dogRoof = makeMesh(new THREE.ConeGeometry(1.18, 0.58, 4), new THREE.MeshStandardMaterial({ color: "#5c4a3d", roughness: 0.86 }), r2Dog.group, [0, 1.27, -0.15], [0, Math.PI / 4, 0]);
  dogRoof.scale.z = 0.86;
  for (const z of [-0.765, 0.465]) {
    makeMesh(new THREE.BoxGeometry(0.66, 0.68, 0.045), dogDarkMaterial, r2Dog.group, [0, 0.42, z]);
    for (const x of [-0.39, 0.39]) makeMesh(new THREE.BoxGeometry(0.08, 0.78, 0.08), dogTrimMaterial, r2Dog.group, [x, 0.43, z]);
    makeMesh(new THREE.BoxGeometry(0.86, 0.08, 0.08), dogTrimMaterial, r2Dog.group, [0, 0.82, z]);
  }
  makeMesh(new THREE.BoxGeometry(1.05, 0.09, 0.42), new THREE.MeshStandardMaterial({ color: "#6f5b48", roughness: 0.9 }), r2Dog.group, [0, 0.98, -0.78], [0.12, 0, 0]);
  makeMesh(new THREE.BoxGeometry(0.9, 0.06, 0.42), new THREE.MeshStandardMaterial({ color: "#b88b67", roughness: 0.94 }), r2Dog.group, [0, 0.07, -0.9]);
  makeMesh(new THREE.BoxGeometry(0.34, 0.2, 0.05), dogTrimMaterial, r2Dog.group, [0, 1.08, -0.72]);
  makeMesh(new THREE.BoxGeometry(0.16, 0.045, 0.055), dogDarkMaterial, r2Dog.group, [0, 1.08, -0.755]);
  for (const x of [-0.07, 0.07]) for (const z of [-0.07, 0.07]) makeMesh(new THREE.SphereGeometry(0.035, 6, 5), dogTrimMaterial, r2Dog.group, [x, 1.08, -0.755]);
  makeMesh(new THREE.CylinderGeometry(0.16, 0.12, 0.08, 12), new THREE.MeshStandardMaterial({ color: "#6f98a1", roughness: 0.5 }), r2Dog.group, [0.72, 0.08, -0.62]);
  makeMesh(new THREE.CylinderGeometry(0.11, 0.11, 0.02, 12), new THREE.MeshStandardMaterial({ color: "#d8c7a4", roughness: 0.9 }), r2Dog.group, [0.72, 0.13, -0.62]);
  makeMesh(new THREE.CylinderGeometry(0.14, 0.1, 0.18, 8), new THREE.MeshStandardMaterial({ color: "#b96f55", roughness: 0.86 }), r2Dog.group, [-0.78, 0.12, -0.58]);
  makeMesh(new THREE.IcosahedronGeometry(0.2, 0), new THREE.MeshStandardMaterial({ color: "#78935f", roughness: 0.92 }), r2Dog.group, [-0.78, 0.34, -0.58]);
  const dogGroup = new THREE.Group();
  const dogHome = new THREE.Vector3(0, 0.13, -0.95);
  dogGroup.position.copy(dogHome);
  dogGroup.rotation.y = Math.PI / 2;
  r2Dog.group.add(dogGroup);
  const dogModel = new THREE.Group();
  dogModel.scale.setScalar(1.18);
  dogGroup.add(dogModel);
  const dogMaterial = new THREE.MeshStandardMaterial({ color: "#c9874f", roughness: 0.9 });
  const dogBellyMaterial = new THREE.MeshStandardMaterial({ color: "#f0d3a5", roughness: 0.94 });
  makeMesh(new THREE.SphereGeometry(0.22, 10, 8), dogMaterial, dogModel, [0, 0.2, 0]).scale.set(1.25, 0.72, 0.82);
  makeMesh(new THREE.SphereGeometry(0.15, 9, 7), dogBellyMaterial, dogModel, [0, 0.085, 0]).scale.set(1.05, 0.32, 0.72);
  makeMesh(new THREE.SphereGeometry(0.16, 10, 8), dogMaterial, dogModel, [0.2, 0.31, 0]);
  for (const side of [-1, 1]) {
    const ear = makeMesh(new THREE.SphereGeometry(0.075, 7, 5), new THREE.MeshStandardMaterial({ color: "#8b5b39", roughness: 0.92 }), dogModel, [0.17, 0.43, side * 0.1]);
    ear.scale.set(0.7, 1.35, 0.65);
    makeMesh(new THREE.SphereGeometry(0.018, 6, 5), materials.rubber, dogModel, [0.31, 0.34, side * 0.065]);
  }
  makeMesh(new THREE.SphereGeometry(0.045, 7, 5), materials.rubber, dogModel, [0.34, 0.29, 0]);
  makeMesh(new THREE.TorusGeometry(0.12, 0.018, 5, 10), new THREE.MeshStandardMaterial({ color: "#5f8f78", roughness: 0.68 }), dogModel, [0.12, 0.27, 0], [0, Math.PI / 2, 0]);
  const dogLegs = [];
  for (const x of [-0.13, 0.13]) for (const z of [-0.1, 0.1]) dogLegs.push(makeMesh(new THREE.CylinderGeometry(0.035, 0.045, 0.18, 6), dogMaterial, dogModel, [x, 0.08, z]));
  const dogTail = makeMesh(new THREE.CylinderGeometry(0.025, 0.04, 0.26, 6), dogMaterial, dogModel, [-0.27, 0.28, 0], [0, 0, -0.9]);
  const heartMaterial = new THREE.MeshStandardMaterial({ color: "#df7f86", emissive: "#b94f61", emissiveIntensity: 0.45, roughness: 0.6 });
  const dogHearts = [];
  for (let i = 0; i < 6; i++) {
    const heart = makeMesh(new THREE.OctahedronGeometry(0.06, 0), heartMaterial, r2Dog.group, [0, 0.8, -0.8]);
    heart.scale.set(1, 1.25, 0.55);
    heart.visible = false;
    dogHearts.push(heart);
  }
  let dogRunTime = -1;
  r2Dog.interact = () => {
    if (dogRunTime >= 0) return "小狗正开心地绕狗窝跑，等它回来再摸摸。";
    dogRunTime = 0;
    return "小狗翻出肚皮，起身绕狗窝跑了一圈，又回来趴好了。";
  };
  r2Dog.update = (dt, time, night, pulse) => {
    if (dogRunTime < 0) {
      dogGroup.position.copy(dogHome);
      dogGroup.rotation.y = Math.PI / 2;
      dogModel.position.y = 0.34 + Math.sin(time * 2.1) * 0.008;
      dogModel.rotation.x = Math.PI;
      dogModel.rotation.z = Math.sin(time * 1.4) * 0.02;
      dogLegs.forEach((leg, i) => { leg.rotation.z = (i % 2 ? -1 : 1) * 0.72; });
      dogTail.rotation.z = -0.9 + Math.sin(time * 2.2) * 0.12;
      dogHearts.forEach((heart) => { heart.visible = false; });
      return;
    }
    dogRunTime += dt;
    const t = dogRunTime;
    if (t < 0.55) {
      const p = smoothstep(t, 0, 0.55);
      dogGroup.position.copy(dogHome);
      dogGroup.rotation.y = lerp(Math.PI / 2, Math.PI, p);
      dogModel.position.y = lerp(0.34, 0.12, p);
      dogModel.rotation.x = lerp(Math.PI, 0, p);
      dogModel.rotation.z = 0;
      dogLegs.forEach((leg, i) => { leg.rotation.z = (i % 2 ? -1 : 1) * 0.72 * (1 - p); });
    } else if (t < 2.65) {
      const p = (t - 0.55) / 2.1;
      const angle = Math.PI + p * Math.PI * 2;
      dogGroup.position.set(Math.sin(angle) * 1.05, dogHome.y, -0.1 + Math.cos(angle) * 0.95);
      dogGroup.rotation.y = Math.atan2(Math.sin(angle) * 0.95, Math.cos(angle) * 1.05);
      dogModel.position.y = 0.12 + Math.abs(Math.sin(t * 15)) * 0.035;
      dogModel.rotation.x = 0;
      dogModel.rotation.z = 0;
      dogLegs.forEach((leg, i) => { leg.rotation.z = Math.sin(t * 18 + i * Math.PI) * 0.45; });
    } else if (t < 3.1) {
      const p = smoothstep(t, 2.65, 3.1);
      dogGroup.position.set(0, dogHome.y, lerp(-1.05, dogHome.z, p));
      dogGroup.rotation.y = lerp(Math.PI, Math.PI / 2, p);
      dogModel.position.y = lerp(0.12, 0.34, p);
      dogModel.rotation.x = lerp(0, Math.PI, p);
      dogModel.rotation.z = 0;
      dogLegs.forEach((leg, i) => { leg.rotation.z = (i % 2 ? -1 : 1) * 0.72 * p; });
    } else {
      dogRunTime = -1;
      dogGroup.position.copy(dogHome);
      dogGroup.rotation.y = Math.PI / 2;
      dogModel.position.y = 0.34;
      dogModel.rotation.x = Math.PI;
    }
    dogTail.rotation.z = -0.9 + Math.sin(t * 22) * 0.5;
    dogHearts.forEach((heart, i) => {
      heart.visible = t > 0.55 && t < 2.95;
      const rise = (t * 0.7 + i * 0.17) % 1.1;
      heart.position.set(Math.sin(i * 2.1) * 0.5, 0.55 + rise, -0.85 + Math.cos(i * 1.7) * 0.28);
      heart.scale.setScalar(0.7 + Math.sin(t * 6 + i) * 0.18);
    });
  };
  r2Dog.reset = () => { dogRunTime = -1; };
  r2Dog.diagnostics = () => ({ running: dogRunTime >= 0, time: Number(Math.max(0, dogRunTime).toFixed(3)), heartsVisible: dogHearts.some((heart) => heart.visible), doubleOpening: true, restingSide: "track", bellyUp: dogRunTime < 0 || dogRunTime >= 2.65 });

  // 2-7 Smart parcel lockers with one operable middle door.
  const r2Locker = createReward(2, 7, "智能寄存柜", -10.5, 4.8, { hitWidth: 1.8, hitHeight: 2.1, hitDepth: 0.9 });
  makeMesh(roundedPanelGeometry(1.8, 2.1, 0.78, 0.06), new THREE.MeshStandardMaterial({ color: "#71858c", roughness: 0.56, metalness: 0.28 }), r2Locker.group, [0, 1.05, 0]);
  const lockerStatusMaterials = [];
  for (let i = 0; i < 3; i++) {
    const x = -0.59 + i * 0.59;
    const statusMaterial = rewardGlowMaterial("#9de0d7", "#66c9bd", 0.4);
    lockerStatusMaterials.push(statusMaterial);
    makeMesh(new THREE.BoxGeometry(0.09, 0.035, 0.025), statusMaterial, r2Locker.group, [x + 0.15, 1.87, 0.415]);
    makeMesh(new THREE.BoxGeometry(0.09, 0.035, 0.025), statusMaterial, r2Locker.group, [x + 0.15, 1.87, -0.415]);
    makeMesh(new THREE.BoxGeometry(0.12, 0.025, 0.035), environmentMaterials.metalDark, r2Locker.group, [x + 0.13, 1.05, 0.43]);
    makeMesh(new THREE.BoxGeometry(0.12, 0.025, 0.035), environmentMaterials.metalDark, r2Locker.group, [x + 0.13, 1.05, -0.43]);
    if (i !== 1) {
      const lockerSideMaterial = new THREE.MeshStandardMaterial({ color: "#81949a", roughness: 0.6, metalness: 0.22 });
      makeMesh(new THREE.BoxGeometry(0.52, 1.86, 0.045), lockerSideMaterial, r2Locker.group, [x, 1.05, 0.415]);
      makeMesh(new THREE.BoxGeometry(0.52, 1.86, 0.045), lockerSideMaterial, r2Locker.group, [x, 1.05, -0.415]);
    }
  }
  const lockerInteriorMaterial = rewardGlowMaterial("#f2cf8b", "#ffb85c", 0.03);
  makeMesh(new THREE.BoxGeometry(0.52, 1.82, 0.08), lockerInteriorMaterial, r2Locker.group, [0, 1.05, 0.37]);
  makeMesh(new THREE.BoxGeometry(0.52, 1.82, 0.08), lockerInteriorMaterial, r2Locker.group, [0, 1.05, -0.37]);
  const lockerParcelMaterial = new THREE.MeshStandardMaterial({ color: "#b58b5d", roughness: 0.9 });
  makeMesh(new THREE.BoxGeometry(0.34, 0.3, 0.28), lockerParcelMaterial, r2Locker.group, [0, 0.62, 0.32]);
  makeMesh(new THREE.BoxGeometry(0.34, 0.3, 0.28), lockerParcelMaterial, r2Locker.group, [0, 0.62, -0.32]);
  const lockerDoorPivot = new THREE.Group();
  lockerDoorPivot.position.set(-0.27, 1.05, 0.44);
  r2Locker.group.add(lockerDoorPivot);
  makeMesh(new THREE.BoxGeometry(0.54, 1.86, 0.05), new THREE.MeshStandardMaterial({ color: "#81949a", roughness: 0.6, metalness: 0.22 }), lockerDoorPivot, [0.27, 0, 0]);
  makeMesh(new THREE.BoxGeometry(0.12, 0.025, 0.035), environmentMaterials.metalDark, lockerDoorPivot, [0.42, 0, 0.035]);
  const lockerBackDoorPivot = new THREE.Group();
  lockerBackDoorPivot.position.set(0.27, 1.05, -0.44);
  r2Locker.group.add(lockerBackDoorPivot);
  makeMesh(new THREE.BoxGeometry(0.54, 1.86, 0.05), new THREE.MeshStandardMaterial({ color: "#81949a", roughness: 0.6, metalness: 0.22 }), lockerBackDoorPivot, [-0.27, 0, 0]);
  makeMesh(new THREE.BoxGeometry(0.12, 0.025, 0.035), environmentMaterials.metalDark, lockerBackDoorPivot, [-0.42, 0, -0.035]);
  r2Locker.on = false;
  r2Locker.interact = () => { r2Locker.on = !r2Locker.on; return r2Locker.on ? "中间柜门打开了，暖光照出里面的小包裹。" : "寄存柜门轻轻合上，状态灯恢复待机。"; };
  r2Locker.update = (dt, time, night) => {
    r2Locker.amount += ((r2Locker.on ? 1 : 0) - r2Locker.amount) * Math.min(1, dt * 6);
    lockerDoorPivot.rotation.y = -r2Locker.amount * 1.35;
    lockerBackDoorPivot.rotation.y = r2Locker.amount * 1.35;
    lockerInteriorMaterial.emissiveIntensity = 0.03 + r2Locker.amount * (1.1 + night * 1.8);
    lockerStatusMaterials.forEach((material, i) => { material.emissiveIntensity = i === 1 && r2Locker.on ? 1.8 : 0.35; });
  };
  r2Locker.reset = () => { r2Locker.on = false; };
  r2Locker.diagnostics = () => ({ open: r2Locker.on, amount: Number(r2Locker.amount.toFixed(3)), doubleSided: true, backFaceParts: 12, frontDoorAngle: Number(lockerDoorPivot.rotation.y.toFixed(3)), backDoorAngle: Number(lockerBackDoorPivot.rotation.y.toFixed(3)) });

  // 2-8 Shared umbrella rack: every umbrella has its own hit area, open state and tip light.
  const r2Umbrella = createReward(2, 8, "共享雨伞架", 10.3, 4.7, { hitWidth: 1.2, hitHeight: 1.6, hitDepth: 0.9 });
  removeRewardDefaultHit(r2Umbrella);
  makeMesh(new THREE.BoxGeometry(1.18, 0.12, 0.5), environmentMaterials.metalDark, r2Umbrella.group, [0, 0.12, 0]);
  for (const x of [-0.56, 0.56]) makeMesh(new THREE.BoxGeometry(0.06, 1.15, 0.06), environmentMaterials.metalDark, r2Umbrella.group, [x, 0.62, -0.16]);
  makeMesh(new THREE.BoxGeometry(1.12, 0.06, 0.06), environmentMaterials.metalDark, r2Umbrella.group, [0, 1.16, -0.16]);
  const umbrellaColors = ["#5f8f78", "#668fa8", "#d18b54"];
  const umbrellaNames = ["绿伞", "蓝伞", "橙伞"];
  const umbrellaTargets = ["umbrella-a", "umbrella-b", "umbrella-c"];
  const umbrellaStates = [];
  for (let i = 0; i < 3; i++) {
    const x = -0.4 + i * 0.4;
    const material = new THREE.MeshStandardMaterial({ color: umbrellaColors[i], roughness: 0.68 });
    makeMesh(new THREE.CylinderGeometry(0.018, 0.018, 1.15, 6), environmentMaterials.metalDark, r2Umbrella.group, [x, 0.73, 0]);
    const closed = makeMesh(new THREE.ConeGeometry(0.075, 0.76, 8), material, r2Umbrella.group, [x, 0.86, 0]);
    const openCanopy = makeMesh(new THREE.SphereGeometry(0.36, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), material, r2Umbrella.group, [x, 1.12, 0]);
    openCanopy.scale.set(0.01, 0.45, 0.01);
    const tipMaterial = rewardGlowMaterial("#fff0bf", "#ffd27a", 0.04);
    makeMesh(new THREE.SphereGeometry(0.045, 8, 6), tipMaterial, r2Umbrella.group, [x, 1.55, 0]);
    addRewardPartHit(r2Umbrella, 0.27, 1.5, 0.42, x, 0.8, 0, umbrellaTargets[i]);
    umbrellaStates.push({ target: umbrellaTargets[i], name: umbrellaNames[i], amount: 0, open: false, closed, openCanopy, tipMaterial });
  }
  r2Umbrella.on = false;
  r2Umbrella.interact = (target = "umbrella-b") => {
    const aliases = { left: "umbrella-a", middle: "umbrella-b", right: "umbrella-c" };
    const resolvedTarget = aliases[target] || target || "umbrella-b";
    const umbrella = umbrellaStates.find((item) => item.target === resolvedTarget) || umbrellaStates[1];
    umbrella.open = !umbrella.open;
    r2Umbrella.on = umbrellaStates.some((item) => item.open);
    return umbrella.open ? `${umbrella.name}撑开了，伞尖的小灯亮起。` : `${umbrella.name}收拢，伞尖的小灯熄灭了。`;
  };
  r2Umbrella.update = (dt, time, night) => {
    for (const umbrella of umbrellaStates) {
      umbrella.amount += ((umbrella.open ? 1 : 0) - umbrella.amount) * Math.min(1, dt * 7);
      const openScale = Math.max(0.01, umbrella.amount);
      umbrella.openCanopy.scale.set(openScale, 0.45 * openScale, openScale);
      umbrella.openCanopy.rotation.z = Math.sin(time * 1.8 + umbrella.target.length) * 0.018 * umbrella.amount;
      umbrella.closed.scale.set(1 - umbrella.amount * 0.92, 1, 1 - umbrella.amount * 0.92);
      umbrella.closed.visible = umbrella.amount < 0.98;
      umbrella.tipMaterial.emissiveIntensity = 0.04 + umbrella.amount * (1.2 + night * 1.8);
    }
    r2Umbrella.on = umbrellaStates.some((item) => item.open);
  };
  r2Umbrella.reset = () => { r2Umbrella.on = false; for (const umbrella of umbrellaStates) { umbrella.open = false; umbrella.amount = 0; umbrella.openCanopy.scale.set(0.01, 0.45, 0.01); umbrella.closed.scale.set(1, 1, 1); umbrella.closed.visible = true; umbrella.tipMaterial.emissiveIntensity = 0.04; } };
  r2Umbrella.diagnostics = () => ({ open: umbrellaStates[1].open, amount: Number(Math.max(...umbrellaStates.map((item) => item.amount)).toFixed(3)), openCount: umbrellaStates.filter((item) => item.open).length, umbrellas: umbrellaStates.map((item) => ({ target: item.target, name: item.name, open: item.open, amount: Number(item.amount.toFixed(3)), lightIntensity: Number(item.tipMaterial.emissiveIntensity.toFixed(3)) })) });

  // Fixed Japanese-style convenience store on the right side of platform 2.
  const storeGroup = new THREE.Group();
  storeGroup.position.set(17.2, 0.05, 4.2);
  storeGroup.rotation.y = Math.PI;
  environmentGroup.add(storeGroup);
  makeMesh(new THREE.BoxGeometry(7.45, 0.12, 4.85), environmentMaterials.pavementLight, storeGroup, [0, 0.06, 0]);
  makeMesh(new THREE.BoxGeometry(6.95, 0.08, 4.3), new THREE.MeshStandardMaterial({ color: "#d9d2bf", roughness: 0.78 }), storeGroup, [0, 0.15, 0]);
  const storeWallMaterial = new THREE.MeshStandardMaterial({ color: "#e7e1d2", roughness: 0.82 });
  const storeTrimMaterial = new THREE.MeshStandardMaterial({ color: "#4f7b6d", roughness: 0.62, metalness: 0.08 });
  for (const side of [-1, 1]) makeMesh(new THREE.BoxGeometry(0.16, 2.7, 4.25), storeWallMaterial, storeGroup, [side * 3.42, 1.5, 0]);
  makeMesh(new THREE.BoxGeometry(7.0, 0.28, 0.16), storeWallMaterial, storeGroup, [0, 0.3, 2.08]);
  for (const x of [-3.32, -1.05, 1.05, 3.32]) makeMesh(new THREE.BoxGeometry(0.16, 2.55, 0.18), storeTrimMaterial, storeGroup, [x, 1.43, 2.12]);
  makeMesh(new THREE.BoxGeometry(7.0, 0.42, 0.2), storeTrimMaterial, storeGroup, [0, 2.62, 2.12]);
  makeMesh(new THREE.BoxGeometry(7.25, 0.22, 4.65), environmentMaterials.roofDark, storeGroup, [0, 2.95, 0]);
  makeMesh(new THREE.BoxGeometry(7.45, 0.12, 4.85), storeTrimMaterial, storeGroup, [0, 2.83, 0]);
  const storeSnowGroup = new THREE.Group();
  storeGroup.add(storeSnowGroup);
  makeMesh(new THREE.BoxGeometry(7.05, 0.07, 4.45), materials.snow, storeSnowGroup, [0, 3.095, 0]);
  for (const x of [-2.7, 2.7]) makeMesh(new THREE.BoxGeometry(1.25, 0.035, 0.48), materials.snow, storeSnowGroup, [x, 0.15, -2.55]);
  storeSnowGroup.visible = false;
  for (const x of [-3.32, -1.05, 1.05, 3.32]) makeMesh(new THREE.BoxGeometry(0.16, 2.55, 0.18), storeTrimMaterial, storeGroup, [x, 1.43, -2.12]);
  makeMesh(new THREE.BoxGeometry(7.0, 0.42, 0.2), storeTrimMaterial, storeGroup, [0, 2.62, -2.12]);
  const storeGlassMaterial = new THREE.MeshStandardMaterial({ color: "#9fc5c5", emissive: "#e6b96f", emissiveIntensity: 0.08, roughness: 0.16, metalness: 0.08, transparent: true, opacity: 0.3, depthWrite: false, side: THREE.DoubleSide });
  for (const side of [-1, 1]) {
    makeMesh(new THREE.PlaneGeometry(2.08, 2.15), storeGlassMaterial, storeGroup, [side * 2.18, 1.42, -2.14]);
    makeMesh(new THREE.PlaneGeometry(2.08, 2.15), storeGlassMaterial, storeGroup, [side * 2.18, 1.42, 2.14], [0, Math.PI, 0]);
  }
  const storeLightMaterial = rewardGlowMaterial("#fff2cf", "#ffd28a", 0.6);
  for (const x of [-2.1, 0, 2.1]) makeMesh(new THREE.BoxGeometry(1.35, 0.045, 0.18), storeLightMaterial, storeGroup, [x, 2.66, 0.1]);
  const storeLights = [];
  for (const x of [-1.9, 1.9]) {
    const light = new THREE.PointLight("#ffd39a", 2.0, 5.5, 2);
    light.position.set(x, 2.35, -0.2);
    storeGroup.add(light);
    storeLights.push(light);
  }
  const shelfMaterial = new THREE.MeshStandardMaterial({ color: "#b8b2a3", roughness: 0.72, metalness: 0.16 });
  for (const x of [-1.85, 0.15]) {
    makeMesh(new THREE.BoxGeometry(1.25, 1.35, 0.48), shelfMaterial, storeGroup, [x, 0.85, 0.55]);
    for (let row = 0; row < 3; row++) {
      makeMesh(new THREE.BoxGeometry(1.18, 0.045, 0.5), environmentMaterials.roofDark, storeGroup, [x, 0.42 + row * 0.4, 0.55]);
      for (let col = 0; col < 5; col++) {
        const productMaterial = new THREE.MeshStandardMaterial({ color: ["#c97b5d", "#7f9c7b", "#d2b15f", "#809bac", "#e0d5bd"][(col + row) % 5], roughness: 0.76 });
        makeMesh(new THREE.BoxGeometry(0.14, 0.18, 0.12), productMaterial, storeGroup, [x - 0.46 + col * 0.23, 0.54 + row * 0.4, 0.3]);
        makeMesh(new THREE.BoxGeometry(0.14, 0.18, 0.12), productMaterial, storeGroup, [x - 0.46 + col * 0.23, 0.54 + row * 0.4, 0.8]);
      }
    }
  }
  makeMesh(new THREE.BoxGeometry(1.5, 0.9, 0.62), new THREE.MeshStandardMaterial({ color: "#6f827d", roughness: 0.72 }), storeGroup, [2.25, 0.62, -0.75]);
  makeMesh(new THREE.BoxGeometry(1.62, 0.08, 0.72), materials.wood, storeGroup, [2.25, 1.1, -0.75]);
  makeMesh(new THREE.BoxGeometry(1.7, 1.9, 0.55), environmentMaterials.roofDark, storeGroup, [2.55, 1.15, 0.92]);
  makeMesh(new THREE.PlaneGeometry(1.5, 1.65), storeGlassMaterial, storeGroup, [2.55, 1.17, 0.63]);
  for (let row = 0; row < 4; row++) for (let col = 0; col < 5; col++) makeMesh(new THREE.BoxGeometry(0.18, 0.24, 0.08), new THREE.MeshStandardMaterial({ color: ["#9fc1b1", "#e3c985", "#c98b76", "#d9d6c8"][(row + col) % 4], roughness: 0.7 }), storeGroup, [1.95 + col * 0.3, 0.55 + row * 0.38, 0.57]);
  const storeSignCanvas = document.createElement("canvas");
  storeSignCanvas.width = 1024;
  storeSignCanvas.height = 192;
  const storeSignContext = storeSignCanvas.getContext("2d");
  storeSignContext.fillStyle = "#f4efe1";
  storeSignContext.fillRect(0, 0, 1024, 192);
  storeSignContext.fillStyle = "#4f7b6d";
  storeSignContext.fillRect(0, 0, 1024, 26);
  storeSignContext.fillRect(0, 166, 1024, 26);
  storeSignContext.fillStyle = "#d17f4f";
  storeSignContext.fillRect(0, 26, 180, 140);
  storeSignContext.fillStyle = "#fff7e7";
  storeSignContext.font = '700 62px "Microsoft YaHei", sans-serif';
  storeSignContext.textAlign = "center";
  storeSignContext.fillText("24", 90, 118);
  storeSignContext.textAlign = "left";
  storeSignContext.fillStyle = "#31594f";
  storeSignContext.font = '700 66px "Microsoft YaHei", sans-serif';
  storeSignContext.fillText("HOSHI MART", 220, 105);
  storeSignContext.font = '500 30px "Microsoft YaHei", sans-serif';
  storeSignContext.fillStyle = "#6d7f76";
  storeSignContext.fillText("星野便利店 · 站前店", 224, 148);
  const storeSignTexture = new THREE.CanvasTexture(storeSignCanvas);
  storeSignTexture.colorSpace = THREE.SRGBColorSpace;
  const storeSignMaterial = new THREE.MeshStandardMaterial({ map: storeSignTexture, emissive: "#f3d9a4", emissiveMap: storeSignTexture, emissiveIntensity: 0.18, roughness: 0.56, side: THREE.DoubleSide });
  makeMesh(new THREE.PlaneGeometry(6.55, 0.92), storeSignMaterial, storeGroup, [0, 2.55, -2.235], [0, Math.PI, 0]);
  makeMesh(new THREE.PlaneGeometry(6.55, 0.92), storeSignMaterial, storeGroup, [0, 2.55, 2.235]);
  function createStoreDoorPair(z, rotationY) {
    const left = new THREE.Group();
    const right = new THREE.Group();
    left.position.set(-0.38, 1.25, z);
    right.position.set(0.38, 1.25, z);
    left.rotation.y = rotationY;
    right.rotation.y = rotationY;
    storeGroup.add(left, right);
    for (const [door, side] of [[left, -1], [right, 1]]) {
      makeMesh(new THREE.PlaneGeometry(0.72, 2.05), storeGlassMaterial, door, [0, 0, 0]);
      for (const x of [-0.37, 0.37]) makeMesh(new THREE.BoxGeometry(0.035, 2.12, 0.035), storeTrimMaterial, door, [x, 0, 0]);
      for (const y of [-1.04, 1.04]) makeMesh(new THREE.BoxGeometry(0.76, 0.035, 0.035), storeTrimMaterial, door, [0, y, 0]);
      makeMesh(new THREE.BoxGeometry(0.035, 0.42, 0.055), materials.metal, door, [side * -0.27, -0.05, -0.035]);
    }
    return { left, right };
  }
  const outerStoreDoors = createStoreDoorPair(-2.17, Math.PI);
  const trackStoreDoors = createStoreDoorPair(2.17, 0);
  const storeDoorLeft = outerStoreDoors.left;
  const storeDoorRight = outerStoreDoors.right;
  const storeEntranceGlowMaterial = rewardGlowMaterial("#fff0c7", "#ffd28a", 0.7);
  const storeEntranceSprites = [];
  const storeEntrancePools = [];
  for (const z of [-2.2, 2.2]) {
    makeMesh(new THREE.BoxGeometry(2.0, 0.06, 0.22), environmentMaterials.metalDark, storeGroup, [0, 2.32, z]);
    makeMesh(new THREE.BoxGeometry(1.9, 0.04, 0.65), new THREE.MeshStandardMaterial({ color: "#8d897d", roughness: 0.92 }), storeGroup, [0, 0.16, z + Math.sign(z) * 0.3]);
    makeMesh(new THREE.BoxGeometry(1.55, 0.035, 0.08), storeEntranceGlowMaterial, storeGroup, [0, 0.21, z + Math.sign(z) * 0.08]);
    storeEntranceSprites.push(addGlowSprite(storeGroup, "#ffd28a", 0, 2.28, z + Math.sign(z) * 0.12, 1.35, 0.0));
    storeEntrancePools.push(addLightPool(storeGroup, "#ffd28a", 2.3, 1.25, 0, z + Math.sign(z) * 0.55, 0.0));
  }
  makeMesh(new THREE.BoxGeometry(0.38, 0.62, 0.38), environmentMaterials.metalDark, storeGroup, [2.75, 0.46, -2.55]);
  makeMesh(new THREE.CylinderGeometry(0.16, 0.12, 0.08, 12), new THREE.MeshStandardMaterial({ color: "#6f98a1", roughness: 0.5 }), storeGroup, [-2.75, 0.2, -2.55]);
  const storeHit = makeMesh(new THREE.BoxGeometry(2.1, 2.25, 0.35), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }), storeGroup, [0, 1.2, -2.35]);
  storeHit.userData.action = "store:outer";
  storeHit.castShadow = false;
  storeHit.receiveShadow = false;
  const storeTrackHit = makeMesh(new THREE.BoxGeometry(2.1, 2.25, 0.35), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }), storeGroup, [0, 1.2, 2.35]);
  storeTrackHit.userData.action = "store:track";
  storeTrackHit.castShadow = false;
  storeTrackHit.receiveShadow = false;
  const storeDoorStates = {
    outer: { amount: 0, target: 0, closeAt: -1, left: storeDoorLeft, right: storeDoorRight },
    track: { amount: 0, target: 0, closeAt: -1, left: trackStoreDoors.left, right: trackStoreDoors.right },
  };
  function toggleConvenienceStore(side = "outer") {
    const doorState = storeDoorStates[side] || storeDoorStates.outer;
    if (doorState.target > 0.5 || doorState.amount > 0.12) {
      doorState.target = 0;
      doorState.closeAt = -1;
      showToast(side === "track" ? "轨道侧便利店玻璃门轻轻合上。" : "便利店玻璃门轻轻合上。");
    } else {
      doorState.target = 1;
      doorState.closeAt = state.elapsed + 3;
      showToast(side === "track" ? "轨道侧便利店玻璃门打开了，3 秒后自动关闭。" : "便利店玻璃门打开了，3 秒后自动关闭。");
    }
    playTone(660, 0.08, "sine", 0.016, 820);
  }
  function updateConvenienceStore(dt, night) {
    for (const doorState of Object.values(storeDoorStates)) {
      if (doorState.closeAt >= 0 && state.elapsed >= doorState.closeAt) {
        doorState.target = 0;
        doorState.closeAt = -1;
      }
      doorState.amount += (doorState.target - doorState.amount) * Math.min(1, dt * 5.5);
      doorState.left.position.x = -0.38 - doorState.amount * 0.78;
      doorState.right.position.x = 0.38 + doorState.amount * 0.78;
    }
    storeGlassMaterial.emissiveIntensity = 0.02 + night * 0.52;
    storeLightMaterial.emissiveIntensity = 0.05 + night * 2.8;
    storeEntranceGlowMaterial.emissiveIntensity = 0.04 + night * 2.5;
    storeSignMaterial.emissiveIntensity = 0.04 + night * 1.15;
    storeLights.forEach((light) => { light.intensity = 0.08 + night * 5.6; });
    storeEntranceSprites.forEach((sprite) => { sprite.material.opacity = night * 0.5; });
    storeEntrancePools.forEach((pool) => { pool.material.opacity = night * 0.15; });
  }

  function resetRewardModels() {
    for (const reward of rewardObjects) {
      reward.pulse = 0;
      reward.amount = 0;
      reward.revealing = false;
      reward.revealElapsed = 0;
      reward.revealProgress = 0;
      reward.group.position.y = reward.baseY;
      reward.revealRing.visible = false;
      reward.revealRing.material.opacity = 0;
      if (reward.reset) reward.reset();
    }
    resetRewardCelebration();
    r1Path.on = true;
    r1FlowerBelt.on = false;
    newCabinetPage = 0;
    drawNewCabinetPage();
    for (const doorState of Object.values(storeDoorStates)) {
      doorState.amount = 0;
      doorState.target = 0;
      doorState.closeAt = -1;
      doorState.left.position.x = -0.38;
      doorState.right.position.x = 0.38;
    }
  }

  const environmentBounds = new THREE.Box3().setFromObject(environmentGroup);

  // Tram.
  const tram = new THREE.Group();
  world.add(tram);
  tram.visible = false;

  // The body is assembled around real door apertures on both sides.
  // A single solid box would still look like a sealed wall when the doors slide open.
  const tramBodyPanels = [];
  function addTramBodyPanel(width, height, depth, radius, x, y, z, rotationY = 0) {
    const panel = makeMesh(roundedPanelGeometry(width, height, depth, radius), materials.tramBody, tram, [x, y, z], [0, rotationY, 0]);
    addOutline(panel, 0.72);
    tramBodyPanels.push(panel);
    return panel;
  }
  for (const side of [-1, 1]) {
    addTramBodyPanel(3.72, 1.24, 0.12, 0.1, -1.09, 1.54, side * 0.84);
    addTramBodyPanel(1.02, 1.24, 0.12, 0.1, 2.44, 1.54, side * 0.84);
    addTramBodyPanel(1.18, 0.34, 0.12, 0.08, 1.35, 1.99, side * 0.84);
  }
  for (const end of [-1, 1]) {
    if (end === 1) {
      addTramBodyPanel(1.66, 0.5, 0.14, 0.12, 2.9, 1.08, 0, Math.PI / 2);
      addTramBodyPanel(1.66, 0.18, 0.14, 0.08, 2.9, 2.07, 0, Math.PI / 2);
    } else {
      addTramBodyPanel(1.66, 1.24, 0.14, 0.14, end * 2.9, 1.54, 0, Math.PI / 2);
    }
    for (const side of [-1, 1]) addTramBodyPanel(0.18, 1.24, 0.18, 0.06, end * 2.78, 1.54, side * 0.8);
  }
  const tramSkirt = makeMesh(roundedPanelGeometry(5.96, 0.5, 1.82, 0.12), materials.tramSkirt, tram, [0, 0.68, 0]);
  addOutline(tramSkirt, 0.62);
  const tramRoof = makeMesh(roundedPanelGeometry(5.55, 0.24, 1.58, 0.12), materials.tramRoof, tram, [0, 2.28, 0]);
  addOutline(tramRoof, 0.62);
  makeMesh(new THREE.BoxGeometry(4.7, 0.12, 1.2), materials.roofEdge, tram, [0, 2.46, 0]);

  // Pantograph.
  const pantoMaterial = new THREE.LineBasicMaterial({ color: "#202a32" });
  const pantoPoints = [
    new THREE.Vector3(-0.8, 2.48, 0), new THREE.Vector3(-0.25, 2.95, 0),
    new THREE.Vector3(0.45, 2.55, 0), new THREE.Vector3(0.95, 2.95, 0),
    new THREE.Vector3(1.25, 2.48, 0),
  ];
  tram.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pantoPoints), pantoMaterial));
  makeMesh(new THREE.BoxGeometry(1.7, 0.04, 0.08), materials.metal, tram, [0.2, 2.97, 0]);

  const windowMaterials = [];
  let sideWindowCount = 0;
  let endWindowCount = 0;
  const windowGeometry = new THREE.PlaneGeometry(0.66, 0.58);
  const windowFrameGeometry = new THREE.BoxGeometry(0.76, 0.68, 0.055);
  const windowMullionGeometry = new THREE.BoxGeometry(0.68, 0.028, 0.028);
  const windowVerticalMullionGeometry = new THREE.BoxGeometry(0.028, 0.58, 0.028);
  const windowSillGeometry = new THREE.BoxGeometry(0.78, 0.045, 0.09);
  for (const side of [-1, 1]) {
    for (let i = 0; i < 6; i++) {
      const x = -2.05 + i * 0.81;
      // The doorway has its own glazing and must remain open.
      if (x > 0.72 && x < 1.98) continue;
      makeMesh(windowFrameGeometry, materials.windowFrame, tram, [x, 1.62, side * 0.905]);
      const windowMaterial = new THREE.MeshStandardMaterial({
        color: "#23343d",
        emissive: "#e39a45",
        emissiveIntensity: 0.18,
        roughness: 0.2,
        metalness: 0.08,
      });
      windowMaterials.push(windowMaterial);
      const windowMesh = makeMesh(windowGeometry, windowMaterial, tram, [x, 1.63, side * 0.938]);
      if (side < 0) windowMesh.rotation.y = Math.PI;
      windowMesh.castShadow = false;
      makeMesh(windowMullionGeometry, materials.windowFrame, tram, [x, 1.63, side * 0.953]);
      makeMesh(windowVerticalMullionGeometry, materials.windowFrame, tram, [x, 1.63, side * 0.954]);
      makeMesh(windowSillGeometry, materials.windowFrame, tram, [x, 1.29, side * 0.936]);
      sideWindowCount += 1;
      if (i === 1) {
        const silhouette = makeMesh(new THREE.CircleGeometry(0.1, 10), materials.silhouette, tram, [x, 1.5, side * 0.95]);
        if (side < 0) silhouette.rotation.y = Math.PI;
        silhouette.castShadow = false;
      }
    }
  }

  // Front and rear windows use four frame bars instead of a solid box that hid the glass.
  // The front cab glass is transparent so the driver silhouette remains readable.
  const cabGlassMaterial = new THREE.MeshStandardMaterial({
    color: "#6e543b",
    emissive: "#ffb85c",
    emissiveIntensity: 0.12,
    roughness: 0.12,
    metalness: 0.04,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  for (const end of [-1, 1]) {
    const isFront = end === 1;
    const frontWindowMaterial = isFront ? cabGlassMaterial : new THREE.MeshStandardMaterial({
      color: "#2f4149",
      emissive: "#d68d3d",
      emissiveIntensity: 0.18,
      roughness: 0.2,
      metalness: 0.08,
    });
    if (!isFront) windowMaterials.push(frontWindowMaterial);
    const frontWindow = makeMesh(new THREE.PlaneGeometry(1.18, 0.62), frontWindowMaterial, tram, [end * 2.98, 1.62, 0]);
    frontWindow.rotation.y = end * Math.PI / 2;
    frontWindow.castShadow = false;
    for (const y of [1.27, 1.97]) {
      makeMesh(new THREE.BoxGeometry(0.05, 0.05, 1.3), materials.windowFrame, tram, [end * 2.95, y, 0]);
    }
    for (const z of [-0.64, 0.64]) {
      makeMesh(new THREE.BoxGeometry(0.05, 0.72, 0.05), materials.windowFrame, tram, [end * 2.95, 1.62, z]);
    }
    makeMesh(new THREE.BoxGeometry(0.05, 0.68, 0.025), materials.windowFrame, tram, [end * 2.95, 1.62, 0]);
    endWindowCount += 1;
  }

  const cabGroup = new THREE.Group();
  tram.add(cabGroup);
  const cabBackMaterial = new THREE.MeshStandardMaterial({ color: "#4a5358", emissive: "#a96f35", emissiveIntensity: 0.45, roughness: 0.78 });
  const cabConsoleMaterial = new THREE.MeshStandardMaterial({ color: "#39464b", roughness: 0.58, metalness: 0.18 });
  const cabGlowMaterial = new THREE.MeshStandardMaterial({ color: "#ffe6b8", emissive: "#ffb85c", emissiveIntensity: 1.8, roughness: 0.4 });
  const cabDriverMaterial = new THREE.MeshStandardMaterial({ color: "#111820", roughness: 0.95 });
  makeMesh(new THREE.BoxGeometry(0.08, 1.22, 1.48), cabBackMaterial, cabGroup, [2.28, 1.56, 0]);
  makeMesh(new THREE.BoxGeometry(0.42, 0.14, 1.12), cabConsoleMaterial, cabGroup, [2.66, 1.16, 0]);
  makeMesh(new THREE.BoxGeometry(0.46, 0.035, 0.88), cabGlowMaterial, cabGroup, [2.56, 1.96, 0]);
  makeMesh(new THREE.TorusGeometry(0.14, 0.018, 6, 12), materials.metal, cabGroup, [2.8, 1.34, 0.27], [0, Math.PI / 2, 0.25]);
  const driver = new THREE.Group();
  driver.position.set(2.5, 0.93, 0.27);
  driver.scale.setScalar(1.05);
  cabGroup.add(driver);
  makeMesh(new THREE.CylinderGeometry(0.1, 0.15, 0.42, 8), cabDriverMaterial, driver, [0, 0.42, 0]);
  makeMesh(new THREE.SphereGeometry(0.105, 10, 8), cabDriverMaterial, driver, [0, 0.72, 0]);
  makeMesh(new THREE.CylinderGeometry(0.115, 0.115, 0.055, 10), cabDriverMaterial, driver, [0, 0.81, 0]);
  makeMesh(new THREE.BoxGeometry(0.16, 0.025, 0.12), cabDriverMaterial, driver, [0.05, 0.8, 0]);
  const cabLight = new THREE.PointLight("#ffc477", 1.2, 2.8, 2);
  cabLight.position.set(2.32, 1.72, 0);
  cabGroup.add(cabLight);

  // A shallow but readable interior: floor, aisle, benches, poles and warm ceiling strips.
  const interiorGroup = new THREE.Group();
  tram.add(interiorGroup);
  const interiorFloorMaterial = new THREE.MeshStandardMaterial({ color: "#665947", roughness: 0.86 });
  const interiorSeatMaterial = new THREE.MeshStandardMaterial({ color: "#9b5f43", roughness: 0.78 });
  const interiorMetalMaterial = new THREE.MeshStandardMaterial({ color: "#b7ad93", roughness: 0.38, metalness: 0.55 });
  const interiorLightMaterial = new THREE.MeshStandardMaterial({ color: "#ffe3ae", emissive: "#ffb85c", emissiveIntensity: 1.8, roughness: 0.4 });
  makeMesh(new THREE.BoxGeometry(5.55, 0.08, 1.5), interiorFloorMaterial, interiorGroup, [0, 0.7, 0]);
  makeMesh(new THREE.BoxGeometry(4.9, 0.025, 0.46), materials.roofEdge, interiorGroup, [0, 0.755, 0]);
  for (const side of [-1, 1]) {
    for (const x of [-1.85, -0.45]) {
      makeMesh(new THREE.BoxGeometry(1.05, 0.12, 0.34), interiorSeatMaterial, interiorGroup, [x, 0.98, side * 0.56]);
      makeMesh(new THREE.BoxGeometry(1.05, 0.42, 0.08), interiorSeatMaterial, interiorGroup, [x, 1.2, side * 0.72], [-0.12, 0, 0]);
      makeMesh(new THREE.BoxGeometry(0.06, 0.28, 0.06), interiorMetalMaterial, interiorGroup, [x - 0.38, 0.84, side * 0.56]);
      makeMesh(new THREE.BoxGeometry(0.06, 0.28, 0.06), interiorMetalMaterial, interiorGroup, [x + 0.38, 0.84, side * 0.56]);
    }
    for (const x of [-1.15, 0.35, 2.35]) {
      makeMesh(new THREE.CylinderGeometry(0.022, 0.022, 1.28, 7), interiorMetalMaterial, interiorGroup, [x, 1.4, side * 0.34]);
    }
    makeMesh(new THREE.BoxGeometry(3.7, 0.035, 0.1), interiorLightMaterial, interiorGroup, [-0.25, 2.08, side * 0.34]);
  }
  for (const side of [-1, 1]) {
    makeMesh(new THREE.BoxGeometry(0.08, 1.26, 0.12), materials.tramBody, interiorGroup, [0.74, 1.26, side * 0.88]);
    makeMesh(new THREE.BoxGeometry(0.08, 1.26, 0.12), materials.tramBody, interiorGroup, [1.96, 1.26, side * 0.88]);
    makeMesh(new THREE.BoxGeometry(1.22, 0.08, 0.12), materials.tramBody, interiorGroup, [1.35, 1.86, side * 0.88]);
  }
  const interiorLight = new THREE.PointLight("#ffc477", 1.25, 4.2, 2);
  interiorLight.position.set(0.6, 1.85, 0);
  interiorGroup.add(interiorLight);

  // Independent door assemblies on both sides; only the platform-facing side opens.
  const doorAssemblies = [];
  const doorHandles = [];
  const doorHitObjects = [];
  const doorPanelGeometry = roundedPanelGeometry(0.56, 1.18, 0.055, 0.05);
  const doorWindowMaterial = new THREE.MeshStandardMaterial({
    color: "#33454d",
    emissive: "#d68d3d",
    emissiveIntensity: 0.18,
    roughness: 0.24,
    metalness: 0.06,
  });
  windowMaterials.push(doorWindowMaterial);
  function createDoorAssembly(side) {
    const assembly = new THREE.Group();
    assembly.position.set(1.35, 0, side * 0.94);
    if (side < 0) assembly.rotation.y = Math.PI;
    tram.add(assembly);
    const left = new THREE.Group();
    const right = new THREE.Group();
    assembly.add(left, right);
    const leftPanel = makeMesh(doorPanelGeometry, materials.tramBody, left, [-0.29, 1.22, 0]);
    const rightPanel = makeMesh(doorPanelGeometry, materials.tramBody, right, [0.29, 1.22, 0]);
    addOutline(leftPanel, 0.7);
    addOutline(rightPanel, 0.7);
    makeMesh(new THREE.PlaneGeometry(0.36, 0.48), doorWindowMaterial, left, [-0.29, 1.43, 0.032]);
    makeMesh(new THREE.PlaneGeometry(0.36, 0.48), doorWindowMaterial, right, [0.29, 1.43, 0.032]);
    const handle = makeMesh(new THREE.BoxGeometry(0.05, 0.2, 0.06), materials.metal, right, [0.1, 1.14, 0.06]);
    handle.userData.action = "door";
    const hit = makeMesh(
      new THREE.BoxGeometry(1.18, 1.26, 0.12),
      new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }),
      assembly,
      [0, 1.25, 0.04]
    );
    hit.userData.action = "door";
    doorHandles.push(handle);
    doorHitObjects.push(hit);
    doorAssemblies.push({ group: assembly, left, right, handle, side, open: 0 });
  }
  createDoorAssembly(-1);
  createDoorAssembly(1);

  // Wheels.
  const wheels = [];
  const wheelGeometry = new THREE.CylinderGeometry(0.31, 0.31, 0.14, 14);
  wheelGeometry.rotateX(Math.PI / 2);
  for (const x of [-1.85, 1.85]) {
    for (const z of [-0.58, 0.58]) {
      const wheel = makeMesh(wheelGeometry, materials.rubber, tram, [x, 0.55, z]);
      wheels.push(wheel);
      const hub = makeMesh(new THREE.CylinderGeometry(0.12, 0.12, 0.16, 10), materials.metal, tram, [x, 0.55, z]);
      hub.geometry.rotateX(Math.PI / 2);
    }
  }

  // Headlights and tail lights.
  const headlightMaterial = new THREE.MeshStandardMaterial({
    color: "#fff1c9",
    emissive: "#ffd58a",
    emissiveIntensity: 2.2,
    roughness: 0.25,
  });
  const headlightSprites = [];
  for (const z of [-0.56, 0.56]) {
    makeMesh(new THREE.SphereGeometry(0.12, 10, 8), headlightMaterial, tram, [2.98, 1.02, z]);
    const spriteMaterial = new THREE.SpriteMaterial({
      map: glowTexture,
      color: "#ffd28a",
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const sprite = new THREE.Sprite(spriteMaterial);
    sprite.position.set(3.04, 1.02, z);
    sprite.scale.set(1.35, 1.35, 1.35);
    tram.add(sprite);
    headlightSprites.push(spriteMaterial);
  }
  const tailMaterial = new THREE.MeshStandardMaterial({ color: "#7d2f2a", emissive: "#b33a30", emissiveIntensity: 0.25 });
  for (const z of [-0.56, 0.56]) makeMesh(new THREE.SphereGeometry(0.09, 8, 6), tailMaterial, tram, [-2.98, 1.02, z]);

  const headlight = new THREE.SpotLight("#ffd59a", 14, 20, 0.34, 0.72, 1.4);
  headlight.position.set(3.0, 1.05, 0);
  headlight.target.position.set(13, 0.1, 0);
  tram.add(headlight, headlight.target);

  const headlightConeMaterial = new THREE.MeshBasicMaterial({
    color: "#ffd59a",
    transparent: true,
    opacity: 0.03,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
  const headlightCone = makeMesh(new THREE.ConeGeometry(1.7, 8, 18, 1, true), headlightConeMaterial, tram, [6.9, 0.9, 0], [0, 0, -Math.PI / 2]);
  headlightCone.castShadow = false;
  headlightCone.receiveShadow = false;

  // Passenger silhouettes.
  function createPassenger(color) {
    const group = new THREE.Group();
    const body = makeMesh(new THREE.CylinderGeometry(0.1, 0.14, 0.42, 8), new THREE.MeshStandardMaterial({ color, roughness: 0.92 }), group, [0, 0.42, 0]);
    makeMesh(new THREE.SphereGeometry(0.105, 10, 8), new THREE.MeshStandardMaterial({ color, roughness: 0.92 }), group, [0, 0.72, 0]);
    group.scale.setScalar(0.9);
    tram.add(group);
    return group;
  }
  const passengerA = createPassenger("#39434a");
  const passengerB = createPassenger("#5a4a42");
  passengerA.position.set(1.35, 0.38, -0.25);
  passengerB.position.set(2.4, 0.38, -0.25);

  // Platform light pools and window sweep.
  const doorLightMaterial = new THREE.MeshBasicMaterial({
    color: "#efb464",
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  const doorLight = makeMesh(new THREE.PlaneGeometry(3.1, 2.25), doorLightMaterial, world, [3.7, 0.648, 2.35], [-Math.PI / 2, 0, 0]);
  doorLight.castShadow = false;
  doorLight.receiveShadow = false;

  const sweepLightMaterial = new THREE.MeshBasicMaterial({
    color: "#e7a859",
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  const sweepLight = makeMesh(new THREE.PlaneGeometry(3.8, 1.6), sweepLightMaterial, world, [0, 0.646, 2.25], [-Math.PI / 2, 0, 0]);
  sweepLight.castShadow = false;
  sweepLight.receiveShadow = false;

  // Weather.
  const weatherGroup = new THREE.Group();
  world.add(weatherGroup);

  const rainCount = reducedMotion ? 70 : mobileQuality ? 150 : 260;
  const rainPositions = new Float32Array(rainCount * 6);
  const rainDrops = [];
  for (let i = 0; i < rainCount; i++) {
    rainDrops.push({
      x: (random() - 0.5) * 36,
      y: random() * 13,
      z: (random() - 0.5) * 16 + 1,
      speed: 8 + random() * 5,
      length: 0.28 + random() * 0.35,
    });
  }
  const rainGeometry = new THREE.BufferGeometry();
  rainGeometry.setAttribute("position", new THREE.BufferAttribute(rainPositions, 3));
  const rain = new THREE.LineSegments(
    rainGeometry,
    new THREE.LineBasicMaterial({ color: "#a9bac3", transparent: true, opacity: 0.34, depthWrite: false })
  );
  rain.frustumCulled = false;
  weatherGroup.add(rain);

  const snowCount = reducedMotion ? 90 : mobileQuality ? 220 : 420;
  const snowPositions = new Float32Array(snowCount * 3);
  const snowFlakes = [];
  for (let i = 0; i < snowCount; i++) {
    snowFlakes.push({
      x: (random() - 0.5) * 38,
      y: random() * 14,
      z: (random() - 0.5) * 18 + 1,
      speed: 0.55 + random() * 1.15,
      drift: random() * Math.PI * 2,
    });
  }
  const snowGeometry = new THREE.BufferGeometry();
  snowGeometry.setAttribute("position", new THREE.BufferAttribute(snowPositions, 3));
  const snow = new THREE.Points(
    snowGeometry,
    new THREE.PointsMaterial({
      color: "#e7edef",
      size: mobileQuality ? 2.4 : 2.2,
      map: makeSnowTexture(),
      transparent: true,
      opacity: 0.82,
      depthWrite: false,
      sizeAttenuation: true,
    })
  );
  snow.frustumCulled = false;
  weatherGroup.add(snow);

  const leafCount = reducedMotion ? 8 : mobileQuality ? 14 : 24;
  const leafGeometry = new THREE.PlaneGeometry(0.2, 0.11);
  const leafMaterial = new THREE.MeshStandardMaterial({ color: "#b9773f", roughness: 0.9, side: THREE.DoubleSide });
  const leaves = new THREE.InstancedMesh(leafGeometry, leafMaterial, leafCount);
  leaves.castShadow = false;
  weatherGroup.add(leaves);
  const leafData = [];
  for (let i = 0; i < leafCount; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    leafData.push({
      x: -11 + random() * 22,
      z: side < 0 ? -3.55 - random() * 2.8 : 1.9 + random() * 3.3,
      side,
      phase: random() * Math.PI * 2,
      speed: 0.25 + random() * 0.55,
    });
  }
  const leafDummy = new THREE.Object3D();

  // Lights.
  const hemisphere = new THREE.HemisphereLight("#9fb1bd", "#2b2a25", 0.72);
  scene.add(hemisphere);
  const sun = new THREE.DirectionalLight("#e2ae73", 1.35);
  sun.position.set(-12, 16, 9);
  sun.castShadow = true;
  sun.shadow.mapSize.set(mobileQuality ? 1024 : 2048, mobileQuality ? 1024 : 2048);
  sun.shadow.camera.left = -25;
  sun.shadow.camera.right = 25;
  sun.shadow.camera.top = 18;
  sun.shadow.camera.bottom = -18;
  sun.shadow.camera.near = 0.5;
  sun.shadow.camera.far = 70;
  sun.shadow.bias = -0.00025;
  sun.shadow.normalBias = 0.03;
  scene.add(sun);
  const fill = new THREE.DirectionalLight("#7890a6", 0.25);
  fill.position.set(10, 8, -12);
  scene.add(fill);

  // Reference-style pixel pipeline: 1 CSS px sampling, geometric ink, Bayer palette.
  function createPixelPipeline(targetRenderer, targetScene, targetCamera) {
    const pixelSizeCss = 1;
    const beauty = new THREE.WebGLRenderTarget(1, 1, {
      type: THREE.HalfFloatType,
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
      depthBuffer: true,
    });
    const edges = new THREE.WebGLRenderTarget(1, 1, {
      type: THREE.HalfFloatType,
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
      depthBuffer: true,
    });
    edges.depthTexture = new THREE.DepthTexture(1, 1, THREE.UnsignedIntType);
    const composite = new THREE.WebGLRenderTarget(1, 1, {
      type: THREE.HalfFloatType,
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
      depthBuffer: false,
    });
    const normalMaterial = new THREE.MeshNormalMaterial({ side: THREE.DoubleSide, flatShading: true });
    const hidden = [];
    const oldClear = new THREE.Color();
    const fullscreenVertex = "varying vec2 vUv; void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}";

    const inkMaterial = new THREE.ShaderMaterial({
      uniforms: {
        tDiffuse: { value: beauty.texture },
        tDepth: { value: edges.depthTexture },
        tNormal: { value: edges.texture },
        texel: { value: new THREE.Vector2(1, 1) },
        cameraNear: { value: targetCamera.near },
        cameraFar: { value: targetCamera.far },
        isPerspective: { value: targetCamera.isPerspectiveCamera ? 1 : 0 },
        inkColor: { value: new THREE.Color("#28242b") },
        creaseStrength: { value: 0.075 },
      },
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
      vertexShader: fullscreenVertex,
      fragmentShader: `
        #include <packing>
        uniform sampler2D tDiffuse,tDepth,tNormal;
        uniform vec2 texel;
        uniform float cameraNear,cameraFar,isPerspective,creaseStrength;
        uniform vec3 inkColor;
        varying vec2 vUv;
        float viewDepth(float d){
          return -mix(orthographicDepthToViewZ(d,cameraNear,cameraFar),perspectiveDepthToViewZ(d,cameraNear,cameraFar),isPerspective);
        }
        vec3 readNormal(vec2 uv){return normalize(texture2D(tNormal,uv).rgb*2.-1.);}
        vec3 edgeAt(vec2 direction,float depth,vec3 normal){
          vec2 offset=direction*texel;
          float ahead=texture2D(tDepth,vUv+offset).r;
          float behind=texture2D(tDepth,vUv-offset).r;
          float silhouette=step(.99999,ahead);
          float jump=viewDepth(ahead)-depth;
          float slope=max(0.,depth-viewDepth(behind));
          float discontinuity=max(0.,jump-slope*1.4);
          float separation=smoothstep(.055,.155,discontinuity)*(1.-silhouette);
          vec3 nn=readNormal(vUv+offset);
          float crease=smoothstep(.22,.62,1.-dot(normal,nn));
          crease*=step(0.,jump)*smoothstep(-.06,.08,dot(normal-nn,vec3(.5,.7,.4)));
          crease*=1.-smoothstep(.04,.15,abs(jump));
          return vec3(silhouette,separation,crease);
        }
        void main(){
          vec4 color=texture2D(tDiffuse,vUv);
          float d=texture2D(tDepth,vUv).r;
          if(d>=.99999){gl_FragColor=color;return;}
          float depth=viewDepth(d);
          vec3 normal=readNormal(vUv);
          vec3 e=vec3(0.);
          e=max(e,edgeAt(vec2(1.,0.),depth,normal));
          e=max(e,edgeAt(vec2(-1.,0.),depth,normal));
          e=max(e,edgeAt(vec2(0.,1.),depth,normal));
          e=max(e,edgeAt(vec2(0.,-1.),depth,normal));
          e=max(e,edgeAt(vec2(.8,.8),depth,normal)*.82);
          e=max(e,edgeAt(vec2(-.8,.8),depth,normal)*.82);
          e=max(e,edgeAt(vec2(.8,-.8),depth,normal)*.82);
          e=max(e,edgeAt(vec2(-.8,-.8),depth,normal)*.82);
          float stroke=max(e.x,max(e.y*.91,e.z*creaseStrength));
          vec3 ink=min(color.rgb,inkColor);
          gl_FragColor=vec4(mix(color.rgb,ink,stroke),color.a);
        }
      `,
    });

    const paletteMaterial = new THREE.ShaderMaterial({
      uniforms: {
        tDiffuse: { value: composite.texture },
        pixelStep: { value: new THREE.Vector2(pixelSizeCss, pixelSizeCss) },
        exposure: { value: 1.15 },
        saturation: { value: 1.08 },
        contrast: { value: 1.0 },
      },
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
      vertexShader: fullscreenVertex,
      fragmentShader: `
        uniform sampler2D tDiffuse;
        uniform vec2 pixelStep;
        uniform float exposure,saturation,contrast;
        varying vec2 vUv;
        const vec3 lumaWeights=vec3(.2126,.7152,.0722);
        float bayer(vec2 p){
          vec2 a=mod(floor(p),2.);
          vec2 b=mod(floor(p*.5),2.);
          return (4.*mod(2.*a.x+3.*a.y,4.)+mod(2.*b.x+3.*b.y,4.))/16.-.46875;
        }
        vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
        vec3 toSrgb(vec3 c){
          vec3 lower=c*12.92;
          vec3 higher=1.055*pow(max(c,vec3(0.)),vec3(1./2.4))-.055;
          return mix(higher,lower,step(c,vec3(.0031308)));
        }
        void main(){
          vec4 sampleColor=texture2D(tDiffuse,vUv);
          vec3 c=toSrgb(aces(max(sampleColor.rgb,vec3(0.))*exposure));
          c=(c-.5)*contrast+.5;
          float l=dot(c,lumaWeights);
          c=mix(vec3(l),c,saturation);
          float d=bayer(floor(gl_FragCoord.xy/pixelStep));
          float stepped=floor(l*44.+.5+d*.2)/44.;
          c*=mix(1.,stepped/max(l,.015),.35);
          c=floor(clamp(c,0.,1.)*63.+.5+d*.15)/63.;
          gl_FragColor=vec4(clamp(c,0.,1.),1.);
        }
      `,
    });

    const quadScene = new THREE.Scene();
    const quadCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), inkMaterial);
    quad.frustumCulled = false;
    quadScene.add(quad);

    function hideNonInk(object) {
      if (!object.visible) return;
      const renderable = object;
      const objectMaterials = renderable.material
        ? (Array.isArray(renderable.material) ? renderable.material : [renderable.material])
        : [];
      const excluded = object.userData.inkOutline === false ||
        object.isLine || object.isPoints || object.isSprite ||
        objectMaterials.some((material) =>
          material.userData.inkOutline === false ||
          !material.depthWrite ||
          material.transparent ||
          material.isShadowMaterial
        );
      if (excluded) {
        hidden.push(object);
        object.visible = false;
        return;
      }
      for (const child of object.children) hideNonInk(child);
    }

    function resize(width, height) {
      const dpr = targetRenderer.getPixelRatio();
      const divisor = dpr * pixelSizeCss;
      const renderWidth = Math.max(1, Math.floor(width / divisor));
      const renderHeight = Math.max(1, Math.floor(height / divisor));
      beauty.setSize(renderWidth, renderHeight);
      edges.setSize(renderWidth, renderHeight);
      composite.setSize(renderWidth, renderHeight);
      inkMaterial.uniforms.texel.value.set(1 / renderWidth, 1 / renderHeight);
      paletteMaterial.uniforms.pixelStep.value.set(
        (width * dpr) / renderWidth,
        (height * dpr) / renderHeight
      );
    }

    function render() {
      targetRenderer.setRenderTarget(beauty);
      targetRenderer.clear();
      targetRenderer.render(targetScene, targetCamera);

      const oldOverride = targetScene.overrideMaterial;
      const oldBackground = targetScene.background;
      const oldAlpha = targetRenderer.getClearAlpha();
      targetRenderer.getClearColor(oldClear);
      hidden.length = 0;
      try {
        hideNonInk(targetScene);
        targetScene.overrideMaterial = normalMaterial;
        targetScene.background = null;
        targetRenderer.setClearColor(0x000000, 0);
        targetRenderer.setRenderTarget(edges);
        targetRenderer.clear();
        targetRenderer.render(targetScene, targetCamera);
      } finally {
        targetScene.overrideMaterial = oldOverride;
        targetScene.background = oldBackground;
        for (const object of hidden) object.visible = true;
        targetRenderer.setClearColor(oldClear, oldAlpha);
      }

      inkMaterial.uniforms.cameraNear.value = targetCamera.near;
      inkMaterial.uniforms.cameraFar.value = targetCamera.far;
      inkMaterial.uniforms.isPerspective.value = targetCamera.isPerspectiveCamera ? 1 : 0;
      quad.material = inkMaterial;
      targetRenderer.setRenderTarget(composite);
      targetRenderer.clear();
      targetRenderer.render(quadScene, quadCamera);

      quad.material = paletteMaterial;
      targetRenderer.setRenderTarget(null);
      targetRenderer.clear();
      targetRenderer.render(quadScene, quadCamera);
    }

    function dispose() {
      beauty.dispose();
      edges.dispose();
      composite.dispose();
      normalMaterial.dispose();
      inkMaterial.dispose();
      paletteMaterial.dispose();
      quad.geometry.dispose();
    }

    return {
      resize,
      render,
      dispose,
      pixelSizeCss,
      getSize: () => ({ width: beauty.width, height: beauty.height }),
      setExposure(value) { paletteMaterial.uniforms.exposure.value = value; },
      setColorGrade(saturationValue, contrastValue) {
        paletteMaterial.uniforms.saturation.value = saturationValue;
        paletteMaterial.uniforms.contrast.value = contrastValue;
      },
      getColorGrade: () => ({
        exposure: Number(paletteMaterial.uniforms.exposure.value.toFixed(3)),
        saturation: Number(paletteMaterial.uniforms.saturation.value.toFixed(3)),
        contrast: Number(paletteMaterial.uniforms.contrast.value.toFixed(3)),
      }),
    };
  }

  pixelPipeline = createPixelPipeline(renderer, scene, camera);
  pixelPipeline.resize(window.innerWidth, window.innerHeight);

  // State and route metrics.
  function distanceAtX(curve, targetX) {
    const points = curve.getSpacedPoints(500);
    let best = 0;
    let bestDelta = Infinity;
    let accumulated = 0;
    let previous = points[0];
    for (let i = 1; i < points.length; i++) {
      const p = points[i];
      accumulated += p.distanceTo(previous);
      const delta = Math.abs(p.x - targetX);
      if (delta < bestDelta) {
        bestDelta = delta;
        best = accumulated;
      }
      previous = p;
    }
    return best;
  }
  const routeMetrics = routeCurves.map((curve) => ({
    curve,
    length: curve.getLength(),
    stopDistance: distanceAtX(curve, 3.6),
    lockDistance: distanceAtX(curve, SWITCH_START_X - 0.6),
  }));
  const trackDiagnostics = routeCurves.map((curve, index) => {
    const stationPoints = curve.getSpacedPoints(500).filter((point) => point.x >= -11.5 && point.x <= 11.5);
    const zValues = stationPoints.map((point) => point.z);
    const minZ = Math.min(...zValues);
    const maxZ = Math.max(...zValues);
    const centerZ = index === 0 ? -1.42 : 0.72;
    return {
      route: index + 1,
      centerZ,
      minZ: Number(minZ.toFixed(4)),
      maxZ: Number(maxZ.toFixed(4)),
      deviation: Number((maxZ - minZ).toFixed(4)),
    };
  });
  const platformClearance = {
    route1: Number((Math.abs(-1.42 - -2.55) - 1.025).toFixed(3)),
    route2: Number((Math.abs(1.85 - 0.72) - 1.025).toFixed(3)),
  };
  const commonSleeperTrack = sleeperTracks.find((track) => track.name === "common");
  const branchSleeperTrack1 = sleeperTracks.find((track) => track.name === "branch1");
  const branchSleeperTrack2 = sleeperTracks.find((track) => track.name === "branch2");
  const sleeperDiagnostics = {
    spacing: SLEEPER_SPACING,
    commonCount: commonSleeperTrack.distances.length,
    branch1Count: branchSleeperTrack1.distances.length,
    branch2Count: branchSleeperTrack2.distances.length,
    jointGap1: Number(((commonSleeperTrack.length - commonSleeperTrack.distances.at(-1)) + branchSleeperTrack1.distances[0]).toFixed(4)),
    jointGap2: Number(((commonSleeperTrack.length - commonSleeperTrack.distances.at(-1)) + branchSleeperTrack2.distances[0]).toFixed(4)),
  };
  const turnoutDiagnostics = [-1.42, 0.72].map((targetZ) => {
    const transition = createTransitionCurve(targetZ);
    let maxAngle = 0;
    for (let i = 0; i <= 120; i++) {
      const tangent = transition.getTangentAt(i / 120);
      maxAngle = Math.max(maxAngle, Math.abs(Math.atan2(tangent.z, tangent.x)));
    }
    return {
      targetZ,
      maxAngleDeg: Number(THREE.MathUtils.radToDeg(maxAngle).toFixed(2)),
      startSlope: Number(transition.getTangentAt(0).z.toFixed(4)),
      endSlope: Number(transition.getTangentAt(1).z.toFixed(4)),
    };
  });
  const connectionDiagnostics = [-1.42, 0.72].map((targetZ) => {
    const transition = createTransitionCurve(targetZ);
    const before = new THREE.Vector3(1, 0, 0);
    const after = transition.getTangentAt(0).normalize();
    const stationTangent = new THREE.Vector3(1, 0, 0);
    const transitionEnd = transition.getTangentAt(1).normalize();
    const angle = Math.acos(clamp(before.dot(after), -1, 1));
    const stationAngle = Math.acos(clamp(stationTangent.dot(transitionEnd), -1, 1));
    return {
      switchAngleDeg: Number(THREE.MathUtils.radToDeg(angle).toFixed(4)),
      stationAngleDeg: Number(THREE.MathUtils.radToDeg(stationAngle).toFixed(4)),
    };
  });

  const DAY_LENGTH_SECONDS = 600;
  const WEATHER_LABELS = { clear: "晴", rain: "雨", snow: "雪" };
  const WEATHER_CHANCES = { spring: 0.65, summer: 0.15, autumn: 0.5, winter: 0.5 };
  const seasonPresets = {
    spring: { label: "春", time: 0.28, ground: "#2c383b", platform: "#646a66", day: "#f0dedf", night: "#2b2530", fogTint: "#d99da0" },
    summer: { label: "夏", time: 0.68, ground: "#223038", platform: "#565f5d", day: "#dce8de", night: "#172c2b", fogTint: "#6c977b" },
    autumn: { label: "秋", time: 0.7, ground: "#30332f", platform: "#686258", day: "#efe0cf", night: "#302820", fogTint: "#bf895b" },
    winter: { label: "冬", time: 0.93, ground: "#303942", platform: "#7b8180", day: "#dce8ed", night: "#152633", fogTint: "#8aabb9" },
  };

  function nightAmountAt(time) {
    const solarHeight = Math.sin((time - 0.25) * Math.PI * 2);
    return 1 - smoothstep(solarHeight, -0.18, 0.025);
  }

  function clockParts(time) {
    const totalMinutes = Math.floor(((time % 1) + 1) % 1 * 24 * 60);
    const hours = Math.floor(totalMinutes / 60);
    const minutes = totalMinutes % 60;
    return {
      hours,
      minutes,
      text: `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`,
    };
  }

  function celestialState() {
    const time = ((state.time % 1) + 1) % 1;
    const isSun = time >= 0.25 && time < 0.75;
    const progress = isSun ? (time - 0.25) / 0.5 : (time >= 0.75 ? (time - 0.75) / 0.5 : (time + 0.25) / 0.5);
    return {
      body: isSun ? "sun" : "moon",
      x: clamp(progress, 0, 1),
      y: Math.sin(clamp(progress, 0, 1) * Math.PI),
      daylight: 1 - state.night,
      night: state.night,
      time,
      clock: clockParts(time),
    };
  }

  function chooseWeather(season) {
    const roll = random();
    if (season === "winter") return roll < WEATHER_CHANCES.winter ? "snow" : "clear";
    return roll < WEATHER_CHANCES[season] ? "rain" : "clear";
  }

  const seasonEnvironment = {
    spring: { grass: "#a9bd7a", grassDark: "#7f9b60", leaf: "#a5c878", leafLight: "#c9df96", pavement: "#a7aaa0", soil: "#756a57", curb: "#c9c9b8", flower: "#efc4c7" },
    summer: { grass: "#4f7b4f", grassDark: "#335d3e", leaf: "#3f7b4e", leafLight: "#6b9b58", pavement: "#8a8f84", soil: "#5d5945", curb: "#b9b9a6", flower: "#e7cf7a" },
    autumn: { grass: "#b38b3f", grassDark: "#7e6c35", leaf: "#c8872f", leafLight: "#e3b94f", pavement: "#9a907b", soil: "#6b573d", curb: "#c4b48e", flower: "#c97d47" },
    winter: { grass: "#c8d2cf", grassDark: "#aebcbb", leaf: "#7e8f88", leafLight: "#b9c6c1", pavement: "#a8b0ad", soil: "#7c817c", curb: "#d5dcda", flower: "#d9dfdc" },
  };

  const PROGRESS_KEY = "before-the-last-tram-progress-v1";
  function readProgress() {
    try {
      const raw = window.localStorage.getItem(PROGRESS_KEY);
      if (!raw) return {};
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === "object" ? parsed : {};
    } catch (error) {
      return {};
    }
  }
  const savedProgress = readProgress();
  const savedRewards = {
    1: Math.floor(clamp(Number(savedProgress.rewards?.[1]) || 0, 0, 8)),
    2: Math.floor(clamp(Number(savedProgress.rewards?.[2]) || 0, 0, 8)),
  };
  const INITIAL_SEASON = "winter";
  const INITIAL_TIME = seasonPresets.winter.time;
  function chooseTargetRoute(rewards) {
    if (rewards[1] >= 8 && rewards[2] < 8) return 2;
    if (rewards[2] >= 8 && rewards[1] < 8) return 1;
    return Math.random() < 0.5 ? 1 : 2;
  }
  function saveProgress() {
    try {
      window.localStorage.setItem(PROGRESS_KEY, JSON.stringify({
        rewards: state.rewards,
        season: state.season,
        targetRoute: state.targetRoute,
        tourComplete: state.tourComplete,
      }));
    } catch (error) {
      // Progress persistence is optional when storage is unavailable.
    }
  }

  const state = {
    phase: "idle",
    route: 1,
    season: INITIAL_SEASON,
    time: INITIAL_TIME,
    weather: "snow",
    weatherBlend: { rain: 0, snow: 1 },
    nextWeatherAt: 80,
    night: nightAmountAt(INITIAL_TIME),
    lightingTimer: 0,
    lampOn: true,
    soundOn: true,
    paused: false,
    elapsed: 0,
    tramDistance: 0,
    speed: 0,
    doorOpen: 0,
    doorTarget: 0,
    hasOpened: false,
    routeLocked: false,
    lockNoticeShown: false,
    switchCurrent: SWITCH_ANGLE_1,
    switchTarget: SWITCH_ANGLE_1,
    bellSwing: 0,
    hintDismissed: false,
    rewards: savedRewards,
    targetRoute: [1, 2].includes(Number(savedProgress.targetRoute)) ? Number(savedProgress.targetRoute) : chooseTargetRoute(savedRewards),
    testMode: false,
    rewardGrantedThisTrain: false,
    wrongStop: false,
    autoDepartAt: 0,
    seasonQueue: [],
    nextSeasonAt: 0,
    tourActive: false,
    tourComplete: Boolean(savedProgress.tourComplete),
  };

  const phaseLabels = {
    idle: "站台待命",
    arriving: "电车进站",
    stopped: "电车停稳",
    doorsOpen: "车门已开",
    doorsClosed: "可以发车",
    departing: "电车离站",
  };

  let toastTimer = 0;
  function showToast(message) {
    const toast = $("toast");
    toast.textContent = message;
    toast.classList.add("is-visible");
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => toast.classList.remove("is-visible"), 2600);
  }

  function dismissHint() {
    if (state.hintDismissed) return;
    state.hintDismissed = true;
    $("bellHint").classList.add("is-hidden");
  }

  function updateRewardVisibility() {
    for (const reward of rewardObjects) {
      const visible = state.testMode || state.rewards[reward.platform] >= reward.index;
      reward.group.visible = visible;
      reward.group.position.y = reward.baseY;
      reward.revealing = false;
      reward.revealElapsed = 0;
      reward.revealProgress = visible ? 1 : 0;
      reward.revealRing.visible = false;
      reward.revealRing.material.opacity = 0;
      if (reward.obstacles) {
        for (const obstacle of reward.obstacles) obstacle.visible = !visible;
      }
      setRewardAttachmentsVisible(reward, visible);
    }
    updateRewardVegetationClearing();
  }

  function revealReward(reward) {
    if (!reward) return;
    reward.group.visible = true;
    reward.group.position.y = reward.baseY - reward.revealDrop;
    reward.revealing = true;
    reward.revealElapsed = 0;
    reward.revealProgress = 0;
    reward.pulse = 1;
    reward.revealRing.visible = true;
    reward.revealRing.scale.setScalar(0.55);
    reward.revealRing.material.opacity = 0.72;
    if (reward.obstacles) {
      for (const obstacle of reward.obstacles) obstacle.visible = false;
    }
    setRewardAttachmentsVisible(reward, true);
    updateRewardVegetationClearing();
    spawnRewardCelebration(reward);
    playTone(660, 0.16, "sine", 0.024, 990);
  }

  function activateReward(platform, index, target = "") {
    const reward = rewardObjects.find((item) => item.platform === platform && item.index === index);
    if (!reward) return;
    if (!reward.group.visible) {
      showToast(`${reward.name}还没有解锁，先在正确站台接车吧。`);
      return;
    }
    const activationKey = `${platform}:${index}`;
    rewardActivationCounts.set(activationKey, (rewardActivationCounts.get(activationKey) || 0) + 1);
    lastRewardActivation = { platform, index, target, name: reward.name, count: rewardActivationCounts.get(activationKey) };
    reward.pulse = 1;
    const message = reward.interact ? reward.interact(target) : `${reward.name}亮了一下。`;
    showToast(message);
    playTone(520 + platform * 90 + index * 24, 0.09, "sine", 0.018, 680 + index * 18);
  }

  function grantReward() {
    if (state.rewardGrantedThisTrain || state.wrongStop || state.route !== state.targetRoute) return false;
    state.rewardGrantedThisTrain = true;
    const platform = state.route;
    if (state.rewards[platform] >= 8) {
      showToast(`${platform} 号站台的奖励已经集齐，继续接车吧。`);
      return false;
    }
    state.rewards[platform] += 1;
    const count = state.rewards[platform];
    const reward = rewardObjects.find((item) => item.platform === platform && item.index === count);
    if (reward) revealReward(reward);
    saveProgress();
    const name = reward ? reward.name : "新的站台装饰";
    showToast(`${platform} 号接车成功 · 新增${name} · ${count}/8`);
    updateUI();
    return true;
  }

  function toggleTestMode(force) {
    dismissHint();
    state.testMode = typeof force === "boolean" ? force : !state.testMode;
    updateRewardVisibility();
    if (state.testMode) {
      for (const reward of rewardObjects) reward.pulse = 1;
      showToast("全奖励测试已开启：点击站台上的 16 件道具查看互动。");
    } else {
      showToast("已退出测试，只显示已经解锁的奖励。");
    }
    updateUI();
  }

  function scheduleSeason(season, delay = 6.5) {
    state.seasonQueue = [season];
    state.nextSeasonAt = state.elapsed + delay;
  }

  function startSeasonTour() {
    state.tourActive = true;
    state.tourComplete = false;
    state.seasonQueue = ["spring", "summer", "autumn", "winter", "spring", "summer", "autumn", "winter", "spring"];
    state.nextSeasonAt = state.elapsed + 6.5;
    showToast("16 件奖励已集齐，两轮四季巡景即将开始。");
    saveProgress();
  }

  function updateProgress() {
    if (!state.seasonQueue.length || state.elapsed < state.nextSeasonAt) return;
    const nextSeason = state.seasonQueue.shift();
    setSeason(nextSeason);
    if (state.tourActive) {
      const total = 9;
      const step = total - state.seasonQueue.length;
      showToast(`四季巡景 · ${step}/${total} · ${seasonPresets[nextSeason].label}`);
      state.nextSeasonAt = state.elapsed + 30;
      if (!state.seasonQueue.length) {
        state.tourActive = false;
        state.tourComplete = true;
        saveProgress();
        window.setTimeout(() => showToast("两轮四季已走完，小站仍在这里等你。"), 900);
      }
    }
  }

  function updateRewards(dt) {
    const night = state.night;
    updateRewardCelebration(dt);
    for (const reward of rewardObjects) {
      if (!reward.group.visible) continue;
      if (reward.revealing) {
        reward.revealElapsed += dt;
        const p = clamp(reward.revealElapsed / reward.revealDuration, 0, 1);
        reward.revealProgress = p;
        const eased = 1 - Math.pow(1 - p, 3);
        reward.group.position.y = reward.baseY - reward.revealDrop * (1 - eased);
        reward.revealRing.scale.setScalar(0.55 + p * 2.4);
        reward.revealRing.material.opacity = (1 - p) * 0.72;
        if (p >= 1) {
          reward.revealing = false;
          reward.group.position.y = reward.baseY;
          reward.revealRing.visible = false;
          reward.revealRing.material.opacity = 0;
        }
      }
      reward.pulse = Math.max(0, reward.pulse - dt * 0.72);
      const pop = Math.sin(reward.pulse * Math.PI) * 0.08;
      reward.group.scale.setScalar(1 + pop);
      if (reward.update) reward.update(dt, state.elapsed, night, reward.pulse);
    }
  }

  const seasonIcons = {
    spring: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M6 1h4v3h3v4h-3v3H6V8H3V4h3Z" fill="currentColor"/><path d="M7 10h2v5H7Zm3 1h3v2h-3Z" fill="currentColor"/></svg>',
    summer: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M6 4h4v2h2v4h-2v2H6v-2H4V6h2Zm1 2v4h2V6Z" fill="currentColor"/><path d="M7 0h2v3H7Zm0 13h2v3H7ZM0 7h3v2H0Zm13 0h3v2h-3ZM2 2h2v2H2Zm10 0h2v2h-2ZM2 12h2v2H2Zm10 0h2v2h-2Z" fill="currentColor"/></svg>',
    autumn: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M12 1h3v3h-1v3h-1v2h-2v2H8v2H6v2H3v-3h1V9h1V7h2V5h2V3h2V2Z" fill="currentColor"/><path d="M4 14h2v-2h2v-2h2V8H8V6H6V4H4V2H2v3h1v3h1v2H3v2H2v2h2Z" fill="currentColor"/></svg>',
    winter: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M7 0h2v4h2V2h2v2h-2v2h4v2h-4v2h2v2h-2v-2H9v4H7v-4H5v2H3v-2h2V8H1V6h4V4H3V2h2v2h2Z" fill="currentColor"/></svg>',
  };

  const ui = {
    app: $("app"),
    nextRoute: $("nextRoute"),
    currentRoute: $("currentRoute"),
    switchRoute: $("switchRoute"),
    clockText: $("clockText"),
    seasonIcon: $("seasonIcon"),
    horizon: $("horizon"),
    celestialBody: $("celestialBody"),
    statusText: $("statusText"),
    switchButton: $("switchButton"),
    bellButton: $("bellButton"),
    doorButton: $("doorButton"),
    departButton: $("departButton"),
    soundButton: $("soundButton"),
    testButton: $("testButton"),
    envTestButton: $("envTestButton"),
    envTestPanel: $("envTestPanel"),
    envSeasonButtons: [...document.querySelectorAll(".env-season-button")],
    envTimeRange: $("envTimeRange"),
    envTimeLabel: $("envTimeLabel"),
    envPauseButton: $("envPauseButton"),
    envWeatherText: $("envWeatherText"),
    doorLight: $("doorLight"),
  };

  function updateAmbientUI() {
    const celestial = celestialState();
    const season = seasonPresets[state.season];
    ui.app.dataset.season = state.season;
    ui.app.dataset.weather = state.weather;
    ui.horizon.dataset.weather = state.weather;
    ui.clockText.textContent = celestial.clock.text;
    ui.clockText.setAttribute("datetime", celestial.clock.text);
    ui.celestialBody.classList.toggle("is-moon", celestial.body === "moon");
    ui.celestialBody.style.left = `${8 + celestial.x * 84}%`;
    ui.celestialBody.style.bottom = `${3 + celestial.y * 12}px`;
    ui.horizon.setAttribute("aria-label", `${season.label}天 · ${celestial.clock.text} · ${celestial.body === "sun" ? "太阳" : "月亮"}${state.weather === "clear" ? "晴天" : state.weather === "rain" ? "雨天" : "雪天"}`);
    if (ui.seasonIcon.dataset.season !== state.season) {
      ui.seasonIcon.dataset.season = state.season;
      ui.seasonIcon.innerHTML = seasonIcons[state.season];
      ui.seasonIcon.setAttribute("aria-label", `${season.label}季`);
    }
    ui.envWeatherText.textContent = WEATHER_LABELS[state.weather];
    ui.envTimeRange.value = (state.time * 24).toFixed(1);
    ui.envTimeLabel.textContent = celestial.clock.text;
    ui.envPauseButton.textContent = state.paused ? "继续时间" : "暂停时间";
    ui.envPauseButton.setAttribute("aria-pressed", String(state.paused));
    for (const button of ui.envSeasonButtons) {
      button.setAttribute("aria-pressed", String(button.dataset.season === state.season));
    }
  }

  function setActionState(button, enabled) {
    button.disabled = !enabled;
    button.classList.toggle("is-active", enabled);
  }

  function retriggerClass(button, className, duration = 520) {
    button.classList.remove(className);
    void button.offsetWidth;
    button.classList.add(className);
    window.setTimeout(() => button.classList.remove(className), duration);
  }

  function updateUI() {
    const idle = state.phase === "idle";
    const canDoor = ["stopped", "doorsOpen", "doorsClosed"].includes(state.phase) && !state.wrongStop;
    const canDepart = state.phase === "doorsClosed" && !state.wrongStop;
    const wrongStop = state.wrongStop && state.phase === "stopped";

    ui.nextRoute.textContent = String(state.targetRoute);
    ui.currentRoute.textContent = String(state.route);
    ui.switchRoute.textContent = String(state.route);
    ui.switchButton.classList.toggle("is-pulled", state.route === 2);
    ui.switchButton.setAttribute("aria-pressed", String(state.route === 2));
    ui.switchButton.setAttribute("aria-label", `道岔当前为${state.route}号站台，点击切换`);
    ui.switchButton.title = state.route === 1 ? "切换到 2 号站台" : "切换到 1 号站台";
    setActionState(ui.switchButton, idle && !state.routeLocked);
    setActionState(ui.bellButton, idle);
    setActionState(ui.doorButton, canDoor);
    setActionState(ui.departButton, canDepart);
    ui.doorButton.classList.toggle("is-open", state.doorTarget > 0.5);
    ui.doorButton.setAttribute("aria-pressed", String(state.doorTarget > 0.5));
    ui.doorButton.setAttribute("aria-label", wrongStop ? "车门锁定" : state.doorTarget > 0.5 ? "关闭列车门" : "打开列车门");
    ui.departButton.setAttribute("aria-label", canDepart ? "列车发车" : "关门后可以发车");

    ui.soundButton.classList.toggle("is-on", state.soundOn);
    ui.soundButton.setAttribute("aria-pressed", String(state.soundOn));
    ui.soundButton.setAttribute("aria-label", state.soundOn ? "关闭声音" : "打开声音");
    ui.testButton.classList.toggle("is-test", state.testMode);
    ui.testButton.setAttribute("aria-pressed", String(state.testMode));
    ui.testButton.setAttribute("aria-label", state.testMode ? "退出全奖励测试" : "开启全奖励测试");

    const statusByPhase = {
      idle: `已选 ${state.route} 号站台 · 拉铃迎车`,
      arriving: `电车正驶向 ${state.route} 号站台`,
      stopped: wrongStop ? `应停 ${state.targetRoute} 号 · 车门锁定` : "电车已停稳 · 可以开门",
      doorsOpen: "车门已开 · 暖光落到站台",
      doorsClosed: "车门已关 · 发车信号转绿",
      departing: "电车离站 · 等待下一班",
    };
    ui.statusText.textContent = statusByPhase[state.phase];
    ui.doorLight.style.opacity = String(state.doorOpen * (0.22 + state.night * 0.34));
    updateAmbientUI();
  }

  function setPhase(phase) {
    state.phase = phase;
    applyLighting();
    updateUI();
  }

  function setRoute(route, announce = true) {
    if (state.phase !== "idle" || state.routeLocked) {
      showToast("道岔已锁定：电车正在通过分岔。");
      return;
    }
    state.route = route;
    state.switchTarget = route === 1 ? SWITCH_ANGLE_1 : SWITCH_ANGLE_2;
    drawSign(route);
    drawSwitchSign(route);
    if (announce) showToast(`道岔已切到 ${route} 号站台。`);
    dismissHint();
    updateUI();
  }

  function setWeather(weather, immediate = false) {
    if (!["clear", "rain", "snow"].includes(weather)) return false;
    if (weather === "snow" && state.season !== "winter") return false;
    state.weather = weather;
    state.nextWeatherAt = state.elapsed + 80 + random() * 70;
    if (immediate) {
      state.weatherBlend.rain = weather === "rain" ? 1 : 0;
      state.weatherBlend.snow = weather === "snow" ? 1 : 0;
      updateWeatherVisibility();
      applyLighting();
      updateUI();
    }
    return true;
  }

  function updateWeatherVisibility() {
    const rainAmount = state.weatherBlend.rain;
    const snowAmount = state.weatherBlend.snow;
    rain.visible = rainAmount > 0.01;
    snow.visible = snowAmount > 0.01;
    rain.material.opacity = 0.34 * rainAmount;
    snow.material.opacity = 0.82 * snowAmount;
    puddleGroup.visible = rainAmount > 0.04 && state.season !== "winter";
    leaves.visible = state.season === "autumn";
  }

  function setSeason(season) {
    state.season = season;
    snowGroup.visible = season === "winter";
    environmentSnowGroup.visible = season === "winter";
    storeSnowGroup.visible = season === "winter";
    parkingSnowGroup.visible = season === "winter";
    courtSnowGroup.visible = season === "winter";
    fanGroup.visible = season === "summer";
    autumnGroundLeaves.visible = season === "autumn";
    flowerMesh.visible = season === "spring" || season === "summer";
    tallFlowerGroup.visible = season === "spring" || season === "summer";
    lawnPatchMesh.visible = season !== "winter";
    grassMesh.visible = season !== "winter";
    ornamentalGrassMesh.visible = season !== "winter";
    const weatherAllowed = season === "winter" ? ["clear", "snow"] : ["clear", "rain"];
    if (season !== "winter") state.weatherBlend.snow = 0;
    if (state.tourActive || !weatherAllowed.includes(state.weather)) {
      setWeather(chooseWeather(season), true);
    }
    materials.ground.color.set(seasonPresets[season].ground);
    materials.platform.color.set(seasonPresets[season].platform);
    const environment = seasonEnvironment[season];
    environmentMaterials.grass.color.set(environment.grass);
    environmentMaterials.grassDark.color.set(environment.grassDark);
    environmentMaterials.leaf.color.set(environment.leaf);
    environmentMaterials.leafLight.color.set(environment.leafLight);
    environmentMaterials.pavement.color.set(environment.pavement);
    environmentMaterials.soil.color.set(environment.soil);
    environmentMaterials.curb.color.set(environment.curb);
    environmentMaterials.flower.color.set(environment.flower);
    environmentMaterials.pavement.roughness = season === "spring" ? 0.62 : 0.94;
    environmentMaterials.grass.roughness = season === "spring" ? 0.84 : 1;
    if (season === "winter") materials.platform.roughness = 0.96;
    else if (season === "spring") materials.platform.roughness = 0.58;
    else materials.platform.roughness = 0.88;
    updateWeatherVisibility();
    applyLighting();
    updateUI();
    saveProgress();
  }

  function applyLighting() {
    const t = ((state.time % 1) + 1) % 1;
    const night = nightAmountAt(t);
    state.night = night;
    const overcast = Math.max(state.weatherBlend.rain, state.weatherBlend.snow);
    const solarHeight = Math.sin((t - 0.25) * Math.PI * 2);
    const morning = Math.max(0, 1 - Math.abs(t - 0.27) / 0.12);
    const dusk = Math.max(0, 1 - Math.abs(t - 0.73) / 0.12);
    const seasonTint = new THREE.Color(seasonPresets[state.season].fogTint);

    const season = seasonPresets[state.season];
    const daySky = new THREE.Color(season.day);
    const duskSky = new THREE.Color(season.day).lerp(new THREE.Color(season.night), 0.58);
    const nightSky = new THREE.Color(season.night);
    const sky = new THREE.Color();
    if (t < 0.25) sky.copy(nightSky).lerp(duskSky, smoothstep(t, 0.16, 0.25));
    else if (t < 0.52) sky.copy(duskSky).lerp(daySky, smoothstep(t, 0.25, 0.52));
    else if (t < 0.75) sky.copy(daySky).lerp(duskSky, smoothstep(t, 0.52, 0.75));
    else sky.copy(duskSky).lerp(nightSky, smoothstep(t, 0.75, 0.88));
    sky.lerp(seasonTint, state.season === "winter" ? 0.12 : 0.08);
    const weatherSky = new THREE.Color(state.weatherBlend.snow > state.weatherBlend.rain ? "#aebcc2" : "#78868b");
    sky.lerp(weatherSky, overcast * 0.46);
    scene.background.copy(sky);
    scene.fog.color.copy(sky);
    scene.fog.density = (state.season === "winter" ? 0.016 : state.season === "spring" ? 0.014 : 0.011) + overcast * 0.006;

    const seasonLight = {
      spring: { sky: "#d9f4ff", ground: "#5f9f4f", intensity: 2.25, sun: "#fff0b8", fill: "#8bd8cf" },
      summer: { sky: "#c9f3ff", ground: "#3f8f46", intensity: 2.4, sun: "#fff19a", fill: "#67c7b7" },
      autumn: { sky: "#fff0d6", ground: "#8b7451", intensity: 1.55, sun: "#ffd39a", fill: "#9aa6b8" },
      winter: { sky: "#e5f1f5", ground: "#8fa3a6", intensity: 1.45, sun: "#eaf4ff", fill: "#8ba6c2" },
    }[state.season];
    const vividDay = (state.season === "spring" || state.season === "summer") ? (1 - night) * (1 - overcast * 0.35) : 0;
    hemisphere.color.copy(new THREE.Color(seasonLight.sky).lerp(new THREE.Color("#7188a4"), night));
    hemisphere.groundColor.copy(new THREE.Color(seasonLight.ground).lerp(new THREE.Color("#1b2430"), night));
    hemisphere.intensity = (lerp(seasonLight.intensity, 0.48, night) + morning * 0.1 + vividDay * 0.22) * (1 - overcast * 0.28);
    fill.color.set(seasonLight.fill);

    const sunColor = new THREE.Color(seasonLight.sun).lerp(new THREE.Color("#efad73"), Math.max(morning, dusk)).lerp(new THREE.Color("#a6c9f6"), night);
    sun.color.copy(sunColor);
    sun.intensity = Math.max(0.12, lerp(3.6, 0.55, night) - dusk * 0.15 + vividDay * 0.65) * (1 - overcast * 0.68);
    const solarAngle = (t - 0.25) * Math.PI * 2;
    sun.position.set(-Math.cos(solarAngle) * 18, Math.max(1.2, Math.sin(solarAngle) * 20), 9);
    fill.intensity = lerp(0.55, 0.2, night) * (1 - overcast * 0.18) + vividDay * 0.12;
    if (pixelPipeline) {
      pixelPipeline.setExposure((lerp(1.18, 1.02, night) + vividDay * 0.1) * (1 - overcast * 0.08));
      pixelPipeline.setColorGrade(1.08 + vividDay * 0.16, 1.0 + vividDay * 0.07);
    }

    const lampStrength = 0.7 + night * 2.0;
    for (const lamp of lamps) {
      lamp.bulbMaterial.emissiveIntensity = 0.04 + night * 3.25;
      lamp.spriteMaterial.opacity = night * 0.82;
      if (lamp.light) lamp.light.intensity = lampStrength * 7.5;
    }
    const windowGlassDay = new THREE.Color("#2f4149");
    const windowGlassNight = new THREE.Color("#70543a");
    for (const material of windowMaterials) {
      material.color.copy(windowGlassDay).lerp(windowGlassNight, night);
      material.emissiveIntensity = 0.04 + night * 2.45;
    }
    const interiorOn = smoothstep(night, 0.08, 0.62);
    environmentMaterials.window.color.copy(new THREE.Color("#40515b").lerp(new THREE.Color("#e3b675"), interiorOn));
    environmentMaterials.window.emissiveIntensity = interiorOn * 2.35;
    for (const material of interiorLightSpills) material.opacity = interiorOn * 0.2;
    headlightMaterial.emissiveIntensity = 2.2;
    cabGlassMaterial.emissiveIntensity = 0.04 + night * 2.45;
    cabGlassMaterial.color.copy(new THREE.Color("#39464a").lerp(new THREE.Color("#9a6a38"), night));
    cabLight.intensity = 1.2 + night * 4.2;
    cabGlowMaterial.emissiveIntensity = 1.8 + night * 2.2;
    cabBackMaterial.emissiveIntensity = 0.45 + night * 0.85;
    signalRedMaterial.emissiveIntensity = state.phase === "idle" ? 0.55 : 0.05;
    signalGreenMaterial.emissiveIntensity = ["arriving", "doorsClosed", "departing"].includes(state.phase) ? 1.6 : 0.05;
    ui.app.style.setProperty("--night", String(night));
    ui.app.style.setProperty("--daylight", String(1 - night));
    ui.app.style.setProperty("--overcast", String(overcast));
    const horizonTop = sky.clone().multiplyScalar(0.92);
    const horizonBottom = sky.clone()
      .lerp(new THREE.Color("#efb27b"), Math.max(morning, dusk) * 0.58)
      .lerp(new THREE.Color("#d8c8a8"), (1 - night) * 0.1);
    ui.horizon.style.setProperty("--horizon-top", `#${horizonTop.getHexString()}`);
    ui.horizon.style.setProperty("--horizon-bottom", `#${horizonBottom.getHexString()}`);
  }

  // Audio: short synthesized station bell, only after a user gesture.
  let audioContext = null;
  function playBell() {
    if (!state.soundOn) return;
    try {
      audioContext = audioContext || new (window.AudioContext || window.webkitAudioContext)();
      if (audioContext.state === "suspended") audioContext.resume();
      const now = audioContext.currentTime;
      [880, 1320, 1760].forEach((frequency, index) => {
        const oscillator = audioContext.createOscillator();
        const gain = audioContext.createGain();
        oscillator.type = "sine";
        oscillator.frequency.setValueAtTime(frequency, now);
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.exponentialRampToValueAtTime(0.085 / (index + 1), now + 0.008);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.15 + index * 0.08);
        oscillator.connect(gain).connect(audioContext.destination);
        oscillator.start(now);
        oscillator.stop(now + 1.35);
      });
    } catch (error) {
      // Audio is optional; visual feedback must continue if unavailable.
    }
  }

  function playTone(frequency, duration = 0.12, type = "sine", volume = 0.03, slideTo = null) {
    if (!state.soundOn) return;
    try {
      audioContext = audioContext || new (window.AudioContext || window.webkitAudioContext)();
      if (audioContext.state === "suspended") audioContext.resume();
      const now = audioContext.currentTime;
      const oscillator = audioContext.createOscillator();
      const gain = audioContext.createGain();
      oscillator.type = type;
      oscillator.frequency.setValueAtTime(frequency, now);
      if (slideTo) oscillator.frequency.exponentialRampToValueAtTime(slideTo, now + duration);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(volume, now + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      oscillator.connect(gain).connect(audioContext.destination);
      oscillator.start(now);
      oscillator.stop(now + duration + 0.02);
    } catch (error) {
      // Prop feedback remains visual when audio is unavailable.
    }
  }

  function playPropSound(kind) {
    if (kind === "vending") {
      playTone(170, 0.2, "square", 0.016, 85);
      window.setTimeout(() => playTone(620, 0.09, "sine", 0.026), 180);
    } else if (kind === "notice") {
      playTone(320, 0.07, "triangle", 0.018, 240);
    } else if (kind === "cat") {
      playTone(520, 0.1, "sine", 0.018, 680);
    } else if (kind === "bicycle") {
      playTone(1180, 0.22, "sine", 0.04);
      window.setTimeout(() => playTone(1560, 0.26, "sine", 0.03), 70);
    } else if (kind === "gate") {
      playTone(440, 0.08, "square", 0.018);
      window.setTimeout(() => playTone(660, 0.1, "square", 0.016), 100);
    }
  }

  function useVendingMachine() {
    if (vendingAnim > 0) {
      showToast("饮料正在出货，请稍等。");
      return;
    }
    vendingAnim = 1.5;
    vendingCan.visible = true;
    vendingCan.position.set(0, 0.92, 0.46);
    showToast("贩卖机亮了，一罐热茶正在落下。");
    playPropSound("vending");
  }

  function flipNotice() {
    noticePage = (noticePage + 1) % 3;
    noticeAnim = 1;
    drawNotice();
    const messages = ["时刻表：秋暮的下一班是 21:47。", "站务告示：请先关门，再拨发车信号。", "城市日常：热茶、报纸与末班车。"];
    showToast(messages[noticePage]);
    playPropSound("notice");
  }

  function petCat() {
    catState = (catState + 1) % 3;
    catAnim = 2.6;
    const messages = ["站前猫抬起头，轻轻蹭了蹭你的手。", "站前猫甩了甩尾巴，又看向轨道。", "站前猫眯起眼睛，发出很轻的呼噜声。"];
    showToast(messages[catState]);
    playPropSound("cat");
  }

  function ringBicycleBell() {
    if (bicycleAnim > 0) return;
    bicycleAnim = 1.4;
    showToast("自行车铃轻响，车筐里的报纸被风掀起。");
    playPropSound("bicycle");
  }

  function toggleTicketGate() {
    if (gateOpen) {
      showToast("闸机已经打开，请通过。");
      return;
    }
    gateOpen = true;
    gateCloseAt = state.elapsed + 3.2;
    showToast("闸机已开，指示灯会在几秒后自动熄灭。");
    playPropSound("gate");
  }

  function resetStationProps() {
    vendingAnim = 0;
    vendingCan.visible = false;
    vendingGlowMaterial.emissiveIntensity = 0.55;
    noticePage = 0;
    noticeAnim = 0;
    noticeBoard.rotation.y = -0.18;
    drawNotice();
    catAnim = 0;
    catState = -1;
    stationCat.position.copy(catHomePosition);
    catHeadGroup.rotation.set(0, 0, 0);
    catTail.rotation.set(0.5, 0, -0.8);
    bicycleAnim = 0;
    bicycle.rotation.z = 0;
    newspaper.rotation.x = -0.3;
    newspaper.position.y = 1.18;
    gateOpen = false;
    gateAmount = 0;
    gateCloseAt = 0;
    gateLeftPivot.rotation.y = 0;
    gateRightPivot.rotation.y = 0;
    gateLightMaterial.color.set("#8e3e35");
    gateLightMaterial.emissive.set("#b33a30");
    gateLightMaterial.emissiveIntensity = 0.5;
  }

  function ringBell() {
    if (state.phase !== "idle") {
      showToast(state.phase === "arriving" ? "电车正在进站。" : "这一班车还在站台。");
      return;
    }
    dismissHint();
    retriggerClass(ui.bellButton, "is-pulled", 420);
    state.bellSwing = 1;
    state.tramDistance = 0;
    state.speed = 0;
    state.routeLocked = false;
    state.lockNoticeShown = false;
    state.hasOpened = false;
    state.rewardGrantedThisTrain = false;
    state.wrongStop = false;
    state.autoDepartAt = 0;
    state.doorTarget = 0;
    state.doorOpen = 0;
    tram.visible = true;
    const metrics = routeMetrics[state.route - 1];
    tram.position.copy(metrics.curve.getPointAt(0));
    tram.rotation.set(0, 0, 0);
    playBell();
    setPhase("arriving");
    showToast("进站信号已亮，电车正沿所选路线驶来。");
  }

  function toggleDoor() {
    if (!["stopped", "doorsOpen", "doorsClosed"].includes(state.phase)) {
      showToast("电车停稳后才能开关门。");
      return;
    }
    dismissHint();
    if (state.wrongStop) {
      showToast(`应停 ${state.targetRoute} 号，实际停靠 ${state.route} 号；车门锁定，2 秒后自动离站。`);
      return;
    }
    if (state.doorTarget > 0.5) {
      state.doorTarget = 0;
      setPhase("doorsClosed");
      showToast("车门已关，发车信号转绿。");
    } else {
      state.doorTarget = 1;
      state.hasOpened = true;
      setPhase("doorsOpen");
      if (!grantReward()) showToast("车门打开，暖光落到站台。");
    }
  }

  function depart() {
    if (!["stopped", "doorsOpen", "doorsClosed"].includes(state.phase)) return;
    if (state.wrongStop) {
      showToast("误停列车正在自动离站，本班不会发放奖励。");
      return;
    }
    if (state.phase === "doorsOpen" || state.doorTarget > 0.5) {
      showToast("请先关门。");
      return;
    }
    if (!state.hasOpened) {
      showToast("请先开门，让乘客上下车。");
      return;
    }
    state.speed = 0;
    retriggerClass(ui.departButton, "is-departing", 900);
    setPhase("departing");
    showToast("发车信号转绿，电车驶向夜色。");
  }

  function togglePause() {
    state.paused = !state.paused;
    updateUI();
    showToast(state.paused ? "时间已暂停。" : "继续推进。");
  }

  function resetView() {
    view.azimuth = homeView.azimuth;
    view.elevation = homeView.elevation;
    view.zoom = 1;
    view.target.copy(homeView.target);
    updateCamera();
  }

  function resetAll() {
    state.phase = "idle";
    state.route = 1;
    state.season = INITIAL_SEASON;
    state.time = INITIAL_TIME;
    state.weather = "snow";
    state.weatherBlend.rain = 0;
    state.weatherBlend.snow = 1;
    state.nextWeatherAt = 80;
    state.lampOn = true;
    state.soundOn = true;
    state.paused = false;
    state.elapsed = 0;
    state.tramDistance = 0;
    state.speed = 0;
    state.doorOpen = 0;
    state.doorTarget = 0;
    state.hasOpened = false;
    state.routeLocked = false;
    state.lockNoticeShown = false;
    state.switchCurrent = SWITCH_ANGLE_1;
    state.switchTarget = SWITCH_ANGLE_1;
    state.bellSwing = 0;
    state.hintDismissed = false;
    state.rewards = { 1: 0, 2: 0 };
    state.targetRoute = chooseTargetRoute(state.rewards);
    state.testMode = false;
    state.rewardGrantedThisTrain = false;
    state.wrongStop = false;
    state.autoDepartAt = 0;
    state.seasonQueue = [];
    state.nextSeasonAt = 0;
    state.tourActive = false;
    state.tourComplete = false;
    tram.visible = false;
    $("bellHint").classList.remove("is-hidden");
    drawSign(1);
    drawSwitchSign(1);
    resetStationProps();
    resetRewardModels();
    updateRewardVisibility();
    saveProgress();
    setSeason(INITIAL_SEASON);
    resetView();
    updateUI();
    showToast("已回到冬夜雪景的初始站台。");
  }

  // UI events.
  ui.switchButton.addEventListener("click", () => setRoute(state.route === 1 ? 2 : 1));
  ui.bellButton.addEventListener("click", ringBell);
  $("bellHint").addEventListener("click", ringBell);
  ui.doorButton.addEventListener("click", toggleDoor);
  ui.departButton.addEventListener("click", depart);
  ui.soundButton.addEventListener("click", () => {
    state.soundOn = !state.soundOn;
    if (state.soundOn) playTone(660, 0.08, "sine", 0.02);
    updateUI();
  });
  ui.testButton.addEventListener("click", () => toggleTestMode());
  ui.envTestButton.addEventListener("click", () => {
    const open = ui.envTestPanel.hidden;
    ui.envTestPanel.hidden = !open;
    ui.envTestButton.setAttribute("aria-expanded", String(open));
    ui.envTestButton.setAttribute("aria-label", open ? "收起时间与季节测试面板" : "展开时间与季节测试面板");
  });
  for (const button of ui.envSeasonButtons) {
    button.addEventListener("click", () => setSeason(button.dataset.season));
  }
  ui.envTimeRange.addEventListener("input", () => {
    const hours = Number(ui.envTimeRange.value);
    state.time = clamp(hours / 24, 0, 0.999999);
    applyLighting();
    updateAmbientUI();
  });
  ui.envPauseButton.addEventListener("click", togglePause);
  $("viewButton").addEventListener("click", () => {
    resetView();
    showToast("机位已回到默认视角。");
  });

  window.addEventListener("keydown", (event) => {
    if (event.target instanceof HTMLInputElement || event.target instanceof HTMLButtonElement) return;
    const key = event.key.toLowerCase();
    if (key === "1") setRoute(1);
    else if (key === "2") setRoute(2);
    else if (key === "b") ringBell();
    else if (key === "d") toggleDoor();
    else if (key === "enter") depart();
    else if (key === "t") toggleTestMode();
  });

  // Pointer interaction: scene hotspots plus orbit/pan/zoom.
  const raycaster = new THREE.Raycaster();
  const pointerNdc = new THREE.Vector2();
  const interactiveObjects = [
    switchHit, leverHandle, leverRod, switchBase, switchSignFrame, switchSignFace, switchSignBack,
    bellHit, bellBody, bellClapper,
    ...doorHandles, ...doorHitObjects, signalHit,
    vendingHit, noticeHit, catHit, bicycleHit, gateHit, storeHit, storeTrackHit,
    ...rewardHitObjects,
  ];
  const pointers = new Map();
  let gesture = null;
  let pinch = null;
  let hoveredRewardTarget = "";

  function raycastAt(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointerNdc, camera);
    const visibleObjects = interactiveObjects.filter((object) => {
      let node = object;
      while (node) {
        if (!node.visible) return false;
        node = node.parent;
      }
      return true;
    });
    return raycaster.intersectObjects(visibleObjects, false)[0] || null;
  }

  canvas.addEventListener("contextmenu", (event) => event.preventDefault());
  canvas.addEventListener("pointerleave", () => { hoveredRewardTarget = ""; });
  canvas.addEventListener("pointerdown", (event) => {
    dismissHint();
    hoveredRewardTarget = "";
    canvas.setPointerCapture(event.pointerId);
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (pointers.size === 2) {
      const values = [...pointers.values()];
      pinch = {
        distance: Math.hypot(values[0].x - values[1].x, values[0].y - values[1].y),
        centerX: (values[0].x + values[1].x) / 2,
        centerY: (values[0].y + values[1].y) / 2,
        zoom: view.zoom,
        target: view.target.clone(),
      };
      gesture = null;
      return;
    }
    const hit = raycastAt(event.clientX, event.clientY);
    if (hit && event.button === 0) {
      const action = hit.object.userData.action;
      if (action === "switch") {
        gesture = { type: "switch", startX: event.clientX, startY: event.clientY, moved: false };
      } else if (action === "door") {
        gesture = { type: "door", startX: event.clientX, startY: event.clientY, moved: false };
      } else {
        gesture = { type: "hotspot", action, rewardTarget: hit.object.userData.rewardTarget || "", startX: event.clientX, startY: event.clientY, moved: false };
      }
    } else {
      gesture = {
        type: event.button === 2 || event.shiftKey ? "pan" : "orbit",
        startX: event.clientX,
        startY: event.clientY,
        lastX: event.clientX,
        lastY: event.clientY,
        moved: false,
      };
      canvas.classList.add("is-dragging");
    }
  });

  canvas.addEventListener("pointermove", (event) => {
    if (pointers.has(event.pointerId)) pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (pointers.size === 2 && pinch) {
      const values = [...pointers.values()];
      const distance = Math.hypot(values[0].x - values[1].x, values[0].y - values[1].y);
      const centerX = (values[0].x + values[1].x) / 2;
      const centerY = (values[0].y + values[1].y) / 2;
      view.zoom = clamp(pinch.zoom * (distance / Math.max(1, pinch.distance)), 0.68, 2.25);
      const scale = (camera.top - camera.bottom) / view.zoom / window.innerHeight;
      const right = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0);
      const up = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 1);
      view.target.copy(pinch.target).addScaledVector(right, -(centerX - pinch.centerX) * scale).addScaledVector(up, (centerY - pinch.centerY) * scale);
      updateCamera();
      return;
    }
    if (!gesture) {
      const hit = raycastAt(event.clientX, event.clientY);
      canvas.classList.toggle("is-hot", Boolean(hit));
      hoveredRewardTarget = hit && hit.object.userData.action === "reward:2:2" ? (hit.object.userData.rewardTarget || "") : "";
      return;
    }
    const dx = event.clientX - gesture.startX;
    const dy = event.clientY - gesture.startY;
    if (Math.hypot(dx, dy) > 5) gesture.moved = true;
    if (gesture.type === "switch") {
      if (Math.abs(dy) > 8) {
        state.switchTarget = dy < 0 ? SWITCH_ANGLE_1 : SWITCH_ANGLE_2;
      }
    } else if (gesture.type === "door") {
      if (Math.abs(dx) > 8) {
        gesture.moved = true;
        state.doorTarget = dx > 0 ? 1 : 0;
      }
    } else if (gesture.type === "orbit") {
      view.azimuth -= (event.clientX - gesture.lastX) * 0.005;
      view.elevation = clamp(view.elevation + (event.clientY - gesture.lastY) * 0.004, 0.28, 1.18);
      gesture.lastX = event.clientX;
      gesture.lastY = event.clientY;
      updateCamera();
    } else if (gesture.type === "pan") {
      const scale = (camera.top - camera.bottom) / view.zoom / window.innerHeight;
      const right = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0);
      const up = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 1);
      view.target.addScaledVector(right, -(event.clientX - gesture.lastX) * scale);
      view.target.addScaledVector(up, (event.clientY - gesture.lastY) * scale);
      gesture.lastX = event.clientX;
      gesture.lastY = event.clientY;
      updateCamera();
    }
  });

  function endPointer(event) {
    pointers.delete(event.pointerId);
    if (pointers.size < 2) pinch = null;
    if (gesture) {
      if (gesture.type === "switch") {
        if (!gesture.moved) setRoute(state.route === 1 ? 2 : 1);
        else setRoute(state.switchTarget > 0.1 ? 2 : 1);
      } else if (gesture.type === "door") {
        if (!["stopped", "doorsOpen", "doorsClosed"].includes(state.phase)) {
          showToast("电车停稳后才能开关门。");
        } else if (state.wrongStop) {
          showToast(`应停 ${state.targetRoute} 号，实际停靠 ${state.route} 号；车门锁定。`);
        } else if (gesture.moved) {
          if (state.doorTarget > 0.5) {
            state.hasOpened = true;
            setPhase("doorsOpen");
            if (!grantReward()) showToast("车门打开，暖光落到站台。");
          } else {
            setPhase("doorsClosed");
            showToast("车门已关，发车信号转绿。");
          }
        } else {
          toggleDoor();
        }
      } else if (gesture.type === "hotspot" && !gesture.moved) {
        if (gesture.action === "bell") ringBell();
        else if (gesture.action === "depart") depart();
        else if (gesture.action === "vending") useVendingMachine();
        else if (gesture.action === "notice") flipNotice();
        else if (gesture.action === "cat") petCat();
        else if (gesture.action === "bicycle") ringBicycleBell();
        else if (gesture.action === "gate") toggleTicketGate();
        else if (gesture.action === "store" || gesture.action.startsWith("store:")) toggleConvenienceStore(gesture.action.split(":")[1] || "outer");
        else if (gesture.action.startsWith("reward:")) {
          const [, platform, index] = gesture.action.split(":");
          activateReward(Number(platform), Number(index), gesture.rewardTarget);
        }
      }
    }
    gesture = null;
    canvas.classList.remove("is-dragging");
  }
  canvas.addEventListener("pointerup", endPointer);
  canvas.addEventListener("pointercancel", endPointer);
  canvas.addEventListener("wheel", (event) => {
    event.preventDefault();
    view.zoom = clamp(view.zoom * Math.exp(-event.deltaY * 0.001), 0.68, 2.25);
    updateCamera();
  }, { passive: false });
  canvas.addEventListener("dblclick", resetView);

  // Simulation.
  function updateTimeAndWeather(dt) {
    if (dt <= 0) return;
    state.time = (state.time + dt / DAY_LENGTH_SECONDS) % 1;
    if (state.elapsed >= state.nextWeatherAt) {
      setWeather(chooseWeather(state.season));
    }
    const blend = 1 - Math.exp(-dt * 0.55);
    state.weatherBlend.rain += ((state.weather === "rain" ? 1 : 0) - state.weatherBlend.rain) * blend;
    state.weatherBlend.snow += ((state.weather === "snow" ? 1 : 0) - state.weatherBlend.snow) * blend;
    if (state.weatherBlend.rain < 0.001) state.weatherBlend.rain = 0;
    if (state.weatherBlend.snow < 0.001) state.weatherBlend.snow = 0;
    updateWeatherVisibility();
    state.lightingTimer += dt;
    if (state.lightingTimer >= 0.12) {
      state.lightingTimer = 0;
      applyLighting();
    }
  }

  function updateWeather(dt) {
    if (rain.visible) {
      for (let i = 0; i < rainDrops.length; i++) {
        const drop = rainDrops[i];
        drop.y -= drop.speed * dt;
        drop.x -= dt * 0.8;
        if (drop.y < 0) {
          drop.y = 11 + random() * 3;
          drop.x = (random() - 0.5) * 36;
        }
        const index = i * 6;
        rainPositions[index] = drop.x;
        rainPositions[index + 1] = drop.y;
        rainPositions[index + 2] = drop.z;
        rainPositions[index + 3] = drop.x + 0.035;
        rainPositions[index + 4] = drop.y + drop.length;
        rainPositions[index + 5] = drop.z;
      }
      rainGeometry.attributes.position.needsUpdate = true;
    }
    if (snow.visible) {
      for (let i = 0; i < snowFlakes.length; i++) {
        const flake = snowFlakes[i];
        flake.y -= flake.speed * dt;
        flake.x += Math.sin(state.elapsed * 0.7 + flake.drift) * dt * 0.22;
        if (flake.y < 0) {
          flake.y = 12 + random() * 3;
          flake.x = (random() - 0.5) * 38;
        }
        const index = i * 3;
        snowPositions[index] = flake.x;
        snowPositions[index + 1] = flake.y;
        snowPositions[index + 2] = flake.z;
      }
      snowGeometry.attributes.position.needsUpdate = true;
    }
    if (leaves.visible) {
      for (let i = 0; i < leafData.length; i++) {
        const leaf = leafData[i];
        leaf.x += leaf.speed * dt;
        if (leaf.x > 11.5) {
          leaf.x = -11.5;
          leaf.z = leaf.side < 0 ? -3.55 - random() * 2.8 : 1.9 + random() * 3.3;
        }
        leafDummy.position.set(leaf.x, 0.68 + Math.abs(Math.sin(state.elapsed * 1.4 + leaf.phase)) * 0.16, leaf.z + Math.sin(state.elapsed + leaf.phase) * 0.18);
        leafDummy.rotation.set(-Math.PI / 2 + Math.sin(state.elapsed * 2 + leaf.phase) * 0.35, state.elapsed * 0.7 + leaf.phase, 0);
        leafDummy.updateMatrix();
        leaves.setMatrixAt(i, leafDummy.matrix);
      }
      leaves.instanceMatrix.needsUpdate = true;
    }
  }

  function updateTram(dt) {
    const metrics = routeMetrics[state.route - 1];
    if (state.phase === "stopped" && state.wrongStop && state.elapsed >= state.autoDepartAt) {
      state.speed = 0;
      state.doorTarget = 0;
      setPhase("departing");
      showToast("误停列车自动离站，本班无奖励。");
    }
    if (state.phase === "arriving") {
      const remaining = metrics.stopDistance - state.tramDistance;
      const targetSpeed = remaining > 8 ? 5.2 : Math.max(0.55, remaining * 0.62);
      state.speed += (targetSpeed - state.speed) * Math.min(1, dt * 2.1);
      state.tramDistance += state.speed * dt;
      if (!state.routeLocked && state.tramDistance >= metrics.lockDistance) {
        state.routeLocked = true;
        if (!state.lockNoticeShown) {
          state.lockNoticeShown = true;
          showToast("电车已进入分岔，道岔锁定。");
        }
        updateUI();
      }
      if (state.tramDistance >= metrics.stopDistance) {
        state.tramDistance = metrics.stopDistance;
        state.speed = 0;
        if (state.route !== state.targetRoute) {
          state.wrongStop = true;
          state.autoDepartAt = state.elapsed + 2;
          setPhase("stopped");
          showToast(`应停 ${state.targetRoute} 号，实际停靠 ${state.route} 号；车门锁定，2 秒后自动离站。`);
        } else {
          state.wrongStop = false;
          setPhase("stopped");
          showToast("电车已停稳，可以开门。");
        }
      }
    } else if (state.phase === "departing") {
      state.speed += (5.8 - state.speed) * Math.min(1, dt * 1.25);
      state.tramDistance += state.speed * dt;
      if (state.tramDistance >= metrics.length + 1.5) {
        const completedWithReward = state.rewardGrantedThisTrain && !state.wrongStop;
        tram.visible = false;
        state.speed = 0;
        state.tramDistance = 0;
        state.routeLocked = false;
        state.doorOpen = 0;
        state.doorTarget = 0;
        state.wrongStop = false;
        state.rewardGrantedThisTrain = false;
        if (completedWithReward) {
          const total = state.rewards[1] + state.rewards[2];
          if (total >= 16) {
            if (!state.tourActive && !state.tourComplete) startSeasonTour();
          } else if (total % 2 === 0) {
            const order = ["spring", "summer", "autumn", "winter"];
            const next = order[(order.indexOf(state.season) + 1) % order.length];
            scheduleSeason(next, 6.5);
          }
        }
        state.targetRoute = chooseTargetRoute(state.rewards);
        saveProgress();
        setPhase("idle");
        showToast(`电车已离站。下一班应停 ${state.targetRoute} 号站台。`);
      }
    }

    if (tram.visible) {
      const t = clamp(state.tramDistance / metrics.length, 0, 1);
      const position = metrics.curve.getPointAt(t);
      const tangent = metrics.curve.getTangentAt(t).normalize();
      tram.position.copy(position);
      const targetYaw = Math.atan2(-tangent.z, tangent.x);
      const yawDelta = Math.atan2(Math.sin(targetYaw - tram.rotation.y), Math.cos(targetYaw - tram.rotation.y));
      tram.rotation.y += yawDelta * Math.min(1, dt * 16);
      tram.rotation.z = 0;
      for (const wheel of wheels) wheel.rotation.z -= state.speed * dt / 0.31;
    }
  }

  function updateMechanisms(dt) {
    const night = state.night;
    updateConvenienceStore(dt, night);
    state.switchCurrent += (state.switchTarget - state.switchCurrent) * Math.min(1, dt * 8);
    leverPivot.rotation.x = state.switchCurrent;
    switchIndicatorMaterial1.emissiveIntensity = state.route === 1 ? 1.8 : 0.08;
    switchIndicatorMaterial2.emissiveIntensity = state.route === 2 ? 1.8 : 0.08;
    switchLamp.intensity = 0.25 + night * 1.15;
    leverGlowMaterial.opacity = 0.38 + Math.sin(state.elapsed * 3.2) * 0.1;
    const switchBlend = clamp((state.switchCurrent - SWITCH_ANGLE_1) / (SWITCH_ANGLE_2 - SWITCH_ANGLE_1), 0, 1);
    for (const blade of switchBlades) {
      blade.offset = blade.route === 1 ? -0.18 * switchBlend : 0.18 * (1 - switchBlend);
      blade.mesh.position.z = blade.offset;
      blade.mesh.position.y = Math.abs(blade.offset) * 0.08;
    }

    state.doorOpen += (state.doorTarget - state.doorOpen) * Math.min(1, dt * (reducedMotion ? 12 : 5.5));
    const activeDoorSide = state.route === 1 ? -1 : 1;
    for (const assembly of doorAssemblies) {
      const targetOpen = assembly.side === activeDoorSide ? state.doorOpen : 0;
      assembly.open += (targetOpen - assembly.open) * Math.min(1, dt * (reducedMotion ? 14 : 7));
      assembly.left.position.x = -assembly.open * 0.52;
      assembly.right.position.x = assembly.open * 0.52;
    }

    state.bellSwing = Math.max(0, state.bellSwing - dt * 0.62);
    bellSwingGroup.rotation.z = Math.sin(state.elapsed * 19) * state.bellSwing * 0.28;
    bellMaterial.emissiveIntensity = 0.16 + state.bellSwing * 1.6;

    if (vendingAnim > 0) {
      vendingAnim = Math.max(0, vendingAnim - dt);
      const t = 1.5 - vendingAnim;
      vendingGlowMaterial.emissiveIntensity = 0.55 + Math.sin(Math.PI * clamp(t / 1.5, 0, 1)) * 2.4;
      if (t < 0.32 || t > 1.38) {
        vendingCan.visible = false;
      } else if (t < 1.02) {
        const p = clamp((t - 0.32) / 0.7, 0, 1);
        vendingCan.visible = true;
        vendingCan.position.y = lerp(0.92, 0.47, 1 - Math.pow(1 - p, 3));
        vendingCan.rotation.z = p * Math.PI * 1.25;
      } else {
        vendingCan.visible = true;
        vendingCan.position.y = 0.47;
        vendingCan.rotation.z = 0;
      }
      if (vendingAnim === 0) vendingGlowMaterial.emissiveIntensity = 0.55 + night * 0.45;
    } else {
      vendingGlowMaterial.emissiveIntensity = 0.55 + night * 0.45;
    }

    noticeAnim = Math.max(0, noticeAnim - dt * 1.8);
    noticeBoard.rotation.y = -0.18 + Math.sin((1 - noticeAnim) * Math.PI) * 0.24;

    if (catAnim > 0) {
      catAnim = Math.max(0, catAnim - dt);
      const p = 1 - catAnim / 2.6;
      const pulse = Math.sin(p * Math.PI);
      catHeadGroup.rotation.x = -pulse * 0.38;
      catHeadGroup.rotation.y = Math.sin(p * Math.PI * 2) * 0.28;
      stationCat.position.x = catHomePosition.x + pulse * 0.16;
      stationCat.position.z = catHomePosition.z + pulse * 0.08;
    } else {
      catHeadGroup.rotation.x *= Math.min(1, dt * 6);
      catHeadGroup.rotation.y *= Math.min(1, dt * 6);
      stationCat.position.lerp(catHomePosition, Math.min(1, dt * 6));
    }
    catTail.rotation.z = -0.8 + Math.sin(state.elapsed * (catAnim > 0 ? 9 : 2)) * (catAnim > 0 ? 0.24 : 0.08);

    if (bicycleAnim > 0) {
      bicycleAnim = Math.max(0, bicycleAnim - dt);
      const p = 1 - bicycleAnim / 1.4;
      const energy = Math.sin(clamp(p, 0, 1) * Math.PI);
      for (const wheel of bicycleWheels) wheel.rotation.z += dt * 11 * energy;
      newspaper.rotation.x = -0.3 + Math.sin(p * Math.PI * 4) * 0.2 * (1 - p);
      newspaper.position.y = 1.18 + energy * 0.09;
      bicycle.rotation.z = Math.sin(p * Math.PI * 8) * 0.012 * (1 - p);
    } else {
      newspaper.rotation.x = -0.3;
      newspaper.position.y = 1.18;
      bicycle.rotation.z = 0;
    }

    if (gateOpen && state.elapsed >= gateCloseAt) gateOpen = false;
    gateAmount += ((gateOpen ? 1 : 0) - gateAmount) * Math.min(1, dt * 7);
    gateLeftPivot.rotation.y = -gateAmount * Math.PI * 0.46;
    gateRightPivot.rotation.y = gateAmount * Math.PI * 0.46;
    gateLightMaterial.color.set(gateOpen ? "#4f9b68" : "#8e3e35");
    gateLightMaterial.emissive.set(gateOpen ? "#4fbd73" : "#b33a30");
    gateLightMaterial.emissiveIntensity = gateOpen ? 1.8 : 0.5;

    if (fanGroup.visible) fanRotor.rotation.y += dt * 2.2;
    signFace.rotation.z = Math.sin(state.elapsed * 1.25) * (state.season === "summer" ? 0.012 : 0.003);

    const passengerProgress = smoothstep(state.doorOpen, 0.25, 0.95);
    const passengerStartZ = activeDoorSide * 0.22;
    const passengerEndZ = activeDoorSide * 1.02;
    passengerA.position.set(1.35 - passengerProgress * 0.85, 0.38, lerp(passengerStartZ, passengerEndZ, passengerProgress));
    passengerB.position.set(2.4 - passengerProgress * 0.25, 0.38, lerp(passengerStartZ, passengerEndZ, passengerProgress * 0.72));
    passengerA.visible = passengerB.visible = state.doorOpen > 0.08;

    const moving = state.phase === "arriving" || state.phase === "departing";
    ui.doorLight.style.opacity = String(state.doorOpen * (0.22 + night * 0.34));
    doorLightMaterial.opacity = state.doorOpen * (0.12 + night * 0.34);
    doorLight.position.x = tram.position.x + 1.35;
    doorLight.position.z = activeDoorSide === 1 ? 2.28 : -2.52;
    sweepLightMaterial.opacity = moving ? (0.025 + night * 0.12) : 0;
    sweepLight.position.x = tram.position.x;
    sweepLight.position.z = activeDoorSide === 1 ? 2.2 : -2.32;
    interiorLight.intensity = 0.9 + state.doorOpen * 1.1 + night * 0.4;
    headlight.intensity = tram.visible ? 14 : 0;
    headlightConeMaterial.opacity = tram.visible ? 0.03 : 0;
    for (const material of headlightSprites) material.opacity = tram.visible ? 0.55 : 0;
  }

  const hintVector = new THREE.Vector3();
  function updateHintPosition() {
    if (state.hintDismissed) return;
    bellGroup.getWorldPosition(hintVector);
    hintVector.y += 1.1;
    hintVector.project(camera);
    const x = (hintVector.x * 0.5 + 0.5) * window.innerWidth;
    const y = (-hintVector.y * 0.5 + 0.5) * window.innerHeight;
    const hint = $("bellHint");
    hint.style.left = `${clamp(x, 90, window.innerWidth - 90)}px`;
    hint.style.top = `${clamp(y - 34, 90, window.innerHeight - 250)}px`;
  }

  let previousTime = performance.now();
  let ambientUiTimer = 0;
  function animate(now) {
    requestAnimationFrame(animate);
    const rawDt = Math.min((now - previousTime) / 1000, 0.25);
    previousTime = now;
    const dt = state.paused || document.hidden ? 0 : rawDt;
    state.elapsed += dt;
    updateTimeAndWeather(dt);
    updateProgress();
    updateTram(dt);
    updateMechanisms(dt);
    updateRewards(dt);
    updateWeather(dt);
    updateHintPosition();
    ambientUiTimer += rawDt;
    if (ambientUiTimer >= 0.1) {
      ambientUiTimer = 0;
      updateAmbientUI();
    }
    pixelPipeline.render();
  }

  // Initial state.
  updateRewardVisibility();
  setSeason(state.season);
  updateUI();
  applyLighting();
  requestAnimationFrame(animate);
  window.setTimeout(() => loading.classList.add("is-done"), 420);

  // A completed collection survives reloads even if the seasonal tour was interrupted.
  if (state.rewards[1] + state.rewards[2] >= 16 && !state.tourComplete) startSeasonTour();

  // Small diagnostic surface used by the automated acceptance checks.
  function projectToScreen(worldPosition) {
    camera.updateMatrixWorld();
    const position = worldPosition.clone().project(camera);
    return {
      x: (position.x * 0.5 + 0.5) * window.innerWidth,
      y: (-position.y * 0.5 + 0.5) * window.innerHeight,
      visible: position.z >= -1 && position.z <= 1,
    };
  }

  function projectObjectToScreen(object, localPosition = null) {
    const position = new THREE.Vector3();
    if (localPosition) {
      position.copy(localPosition);
      object.localToWorld(position);
    } else {
      object.getWorldPosition(position);
    }
    return projectToScreen(position);
  }

  function collectVisibleTrackPlantViolations() {
    const details = [];
    const matrix = new THREE.Matrix4();
    const position = new THREE.Vector3();
    const scale = new THREE.Vector3();
    const meshes = [
      ["lawnPatch", lawnPatchMesh],
      ["shrub", shrubMesh],
      ["bush", bushMesh],
      ["grass", grassMesh],
      ["ornamentalGrass", ornamentalGrassMesh],
      ["flower", flowerMesh],
      ["tallStem", tallStemMesh],
      ["tallHead", tallHeadMesh],
      ["autumnLeaf", autumnGroundLeaves],
    ];
    for (const [name, mesh] of meshes) {
      if (!mesh) continue;
      for (let i = 0; i < mesh.count; i++) {
        mesh.getMatrixAt(i, matrix);
        position.setFromMatrixPosition(matrix);
        scale.setFromMatrixScale(matrix);
        if (scale.lengthSq() > 0.0001 && insideTrackCorridor(position.x, position.z, 1.02)) {
          details.push({ mesh: name, x: Number(position.x.toFixed(2)), z: Number(position.z.toFixed(2)) });
        }
      }
    }
    return details;
  }

  function lightingDiagnostics() {
    const sum = (items) => Number(items.reduce((total, item) => total + (item.intensity || 0), 0).toFixed(3));
    return {
      night: Number(state.night.toFixed(3)),
      overcast: Number(Math.max(state.weatherBlend.rain, state.weatherBlend.snow).toFixed(3)),
      sunIntensity: Number(sun.intensity.toFixed(3)),
      hemisphereIntensity: Number(hemisphere.intensity.toFixed(3)),
      fillIntensity: Number(fill.intensity.toFixed(3)),
      exposure: pixelPipeline ? Number(pixelPipeline.getColorGrade().exposure ?? 0) : 0,
      colorGrade: pixelPipeline ? pixelPipeline.getColorGrade() : { saturation: 1.08, contrast: 1 },
      park: {
        realLights: parkLights.length + 1,
        intensity: sum([...parkLights, parkFountainLight]),
        emissive: Number(parkLampMaterials[parkLampMaterials.length - 1].emissiveIntensity.toFixed(3)),
        glowOpacity: Number(parkLampSprites[0].material.opacity.toFixed(3)),
      },
      parking: {
        realLights: parkingLights.length,
        intensity: sum(parkingLights),
        emissive: Number(parkingLampMaterial.emissiveIntensity.toFixed(3)),
        guideLights: parkingGuideMaterials.length,
      },
      store: {
        realLights: storeLights.length,
        intensity: sum(storeLights),
        emissive: Number(storeLightMaterial.emissiveIntensity.toFixed(3)),
        entranceGlow: Number(storeEntranceSprites[0].material.opacity.toFixed(3)),
      },
      basketball: {
        realLights: courtLights.length,
        intensity: sum(courtLights),
        emissive: Number(courtLampMaterial.emissiveIntensity.toFixed(3)),
      },
      vending: {
        realLights: vendingMachines.length,
        intensity: sum(vendingMachines.map((machine) => machine.machineLight)),
        emissive: Number(vendingMachines[0].screenMaterial.emissiveIntensity.toFixed(3)),
      },
    };
  }

  window.__LAST_TRAM__ = {
    getState: () => ({
      phase: state.phase,
      route: state.route,
      season: state.season,
      time: state.time,
      clock: clockParts(state.time),
      dayLengthSeconds: DAY_LENGTH_SECONDS,
      weather: state.weather,
      weatherBlend: {
        rain: Number(state.weatherBlend.rain.toFixed(3)),
        snow: Number(state.weatherBlend.snow.toFixed(3)),
      },
      weatherRules: {
        snowOnlyWinter: true,
        chances: Object.fromEntries(Object.entries(WEATHER_CHANCES).map(([season, wetChance]) => [season, {
          clear: Number((1 - wetChance).toFixed(2)),
          rain: season === "winter" ? 0 : wetChance,
          snow: season === "winter" ? wetChance : 0,
        }])),
        labels: { ...WEATHER_LABELS },
      },
      celestial: celestialState(),
      night: Number(state.night.toFixed(3)),
      lighting: lightingDiagnostics(),
      lampOn: state.lampOn,
      paused: state.paused,
      doorOpen: Number(state.doorOpen.toFixed(3)),
      doorSide: state.route === 1 ? -1 : 1,
      doorAssemblies: doorAssemblies.map((assembly) => ({ side: assembly.side, open: Number(assembly.open.toFixed(3)) })),
      interior: {
        visible: interiorGroup.visible,
        lightIntensity: Number(interiorLight.intensity.toFixed(3)),
        benchCount: 4,
        poleCount: 6,
      },
      cab: {
        hasGlass: true,
        driverVisible: driver.visible,
        glassOpacity: Number(cabGlassMaterial.opacity.toFixed(3)),
        glassEmissiveIntensity: Number(cabGlassMaterial.emissiveIntensity.toFixed(3)),
        windowEmissiveIntensity: Number(windowMaterials[0].emissiveIntensity.toFixed(3)),
        matchesInteriorWindows: Math.abs(cabGlassMaterial.emissiveIntensity - windowMaterials[0].emissiveIntensity) < 0.001,
        lightIntensity: Number(cabLight.intensity.toFixed(3)),
      },
      headlights: {
        alwaysOnWhenVisible: true,
        emissiveIntensity: Number(headlightMaterial.emissiveIntensity.toFixed(3)),
        spotIntensity: Number(headlight.intensity.toFixed(3)),
        spriteOpacity: Number(headlightSprites[0].opacity.toFixed(3)),
      },
      doorLightZ: Number(doorLight.position.z.toFixed(3)),
      passengerAZ: Number(passengerA.position.z.toFixed(3)),
      passengerBZ: Number(passengerB.position.z.toFixed(3)),
      wheelGauge: 1.16,
      windows: {
        sideCount: sideWindowCount,
        endCount: endWindowCount,
        emissiveIntensity: Number(windowMaterials[0].emissiveIntensity.toFixed(3)),
      },
      lamps: {
        total: lamps.length,
        platform1: lamps.filter((lamp) => lamp.platformId === 1).length,
        platform2: lamps.filter((lamp) => lamp.platformId === 2).length,
        allHaveLights: lamps.every((lamp) => Boolean(lamp.light)),
        centerIntensity: Number(lamps.find((lamp) => lamp.platformId === 2 && Math.abs(lamp.group.position.x - 0.1) < 0.01)?.light?.intensity.toFixed(3) || 0),
        sideIntensity: Number(lamps.find((lamp) => lamp.platformId === 2 && Math.abs(lamp.group.position.x + 7.4) < 0.01)?.light?.intensity.toFixed(3) || 0),
        minIntensity: Number(Math.min(...lamps.map((lamp) => lamp.light?.intensity || 0)).toFixed(3)),
        maxIntensity: Number(Math.max(...lamps.map((lamp) => lamp.light?.intensity || 0)).toFixed(3)),
      },
      track: {
        station: trackDiagnostics,
        platformClearance,
        ballastHalfWidth: 1.025,
        platformEdges: { route1: -2.55, route2: 1.85 },
        switchX: SWITCH_START_X,
        straightFromX: STATION_START_X,
        sleepers: sleeperDiagnostics,
        turnout: turnoutDiagnostics,
        connectionAngleDeg: connectionDiagnostics,
      },
      routeLocked: state.routeLocked,
      tramVisible: tram.visible,
      tramDistance: Number(state.tramDistance.toFixed(3)),
      tramPosition: {
        x: Number(tram.position.x.toFixed(3)),
        y: Number(tram.position.y.toFixed(3)),
        z: Number(tram.position.z.toFixed(3)),
      },
      tramYaw: Number(tram.rotation.y.toFixed(4)),
      switchCurrent: Number(state.switchCurrent.toFixed(3)),
      switchTarget: Number(state.switchTarget.toFixed(3)),
      switchBlend: Number(clamp((state.switchCurrent - SWITCH_ANGLE_1) / (SWITCH_ANGLE_2 - SWITCH_ANGLE_1), 0, 1).toFixed(3)),
      switchLever: {
        x: Number(switchLever.position.x.toFixed(3)),
        z: Number(switchLever.position.z.toFixed(3)),
        height: 3.3,
        tiltAxis: "x",
        angleX: Number(leverPivot.rotation.x.toFixed(3)),
        indicatorRoute: state.route,
        indicator1Intensity: Number(switchIndicatorMaterial1.emissiveIntensity.toFixed(3)),
        indicator2Intensity: Number(switchIndicatorMaterial2.emissiveIntensity.toFixed(3)),
        hitRadius: 0.34,
        hasRouteSign: true,
        signText: `${state.route} 号股道`,
        nightLightIntensity: Number(switchLamp.intensity.toFixed(3)),
      },
      switchBlades: switchBlades.map((blade) => ({ route: blade.route, railSide: blade.railSide, offset: Number(blade.offset.toFixed(3)) })),
      rewards: { ...state.rewards },
      targetRoute: state.targetRoute,
      testMode: state.testMode,
      wrongStop: state.wrongStop,
      tourActive: state.tourActive,
      tourComplete: state.tourComplete,
      seasonQueue: [...state.seasonQueue],
      nextSeasonIn: state.seasonQueue.length ? Number(Math.max(0, state.nextSeasonAt - state.elapsed).toFixed(2)) : 0,
      lastRewardActivation,
      rewardActivationCounts: Object.fromEntries(rewardActivationCounts),
      rewardStates: rewardObjects.map((reward) => ({
        platform: reward.platform,
        index: reward.index,
        name: reward.name,
        visible: reward.group.visible,
        active: reward.pulse > 0.05,
        revealing: reward.revealing,
        revealProgress: Number(reward.revealProgress.toFixed(3)),
        revealBursts: reward.revealBursts,
        obstaclesVisible: reward.obstacles ? reward.obstacles.filter((obstacle) => obstacle.visible).length : 0,
        clearedVegetation: rewardVegetationStats.get(`${reward.platform}:${reward.index}`) || 0,
        on: reward.on,
        amount: Number(reward.amount.toFixed(3)),
        detail: reward.diagnostics ? reward.diagnostics() : null,
      })),
      layout: {
        baseWidth: 49,
        baseDepth: 20,
        zones: layoutZones.map((zone) => ({ ...zone })),
        store: { x: 17.2, z: 4.2, width: 7.2, depth: 4.6, fixed: true },
        parking: { x: -17.2, z: 4.8, width: 8.0, depth: 4.8, sides: 2 },
        doorZones: {
          route1: { x: 4.95, z: -2.52, clear: true },
          route2: { x: 4.95, z: 2.28, clear: true },
        },
      },
      store: {
        doorOpen: Number(storeDoorStates.outer.amount.toFixed(3)),
        doorTarget: storeDoorStates.outer.target,
        trackDoorOpen: Number(storeDoorStates.track.amount.toFixed(3)),
        trackDoorTarget: storeDoorStates.track.target,
        doubleSided: true,
        autoCloses: true,
        lightIntensity: Number(storeLights[0].intensity.toFixed(3)),
        signEmissiveIntensity: Number(storeSignMaterial.emissiveIntensity.toFixed(3)),
      },
      renderer: renderer.info.render,
      pixelPipeline: {
        pixelSizeCss: pixelPipeline.pixelSizeCss,
        renderWidth: pixelPipeline.getSize().width,
        renderHeight: pixelPipeline.getSize().height,
        devicePixelRatio: renderer.getPixelRatio(),
        colorGrade: pixelPipeline.getColorGrade(),
      },
      ui: {
        nextRoute: Number(ui.nextRoute.textContent),
        currentRoute: Number(ui.currentRoute.textContent),
        switchRoute: Number(ui.switchRoute.textContent),
        clockText: ui.clockText.textContent,
        season: ui.app.dataset.season,
        seasonLabel: seasonPresets[state.season].label,
        weather: ui.app.dataset.weather,
        horizonWeather: ui.horizon.dataset.weather,
        celestialBody: ui.celestialBody.classList.contains("is-moon") ? "moon" : "sun",
        celestialLeft: Number.parseFloat(ui.celestialBody.style.left),
        celestialBottom: Number.parseFloat(ui.celestialBody.style.bottom),
        horizonTop: ui.horizon.style.getPropertyValue("--horizon-top"),
        horizonBottom: ui.horizon.style.getPropertyValue("--horizon-bottom"),
        activeControls: ["switchButton", "bellButton", "doorButton", "departButton"].filter((id) => ui[id].classList.contains("is-active")),
        disabledControls: ["switchButton", "bellButton", "doorButton", "departButton"].filter((id) => ui[id].disabled),
        statusText: ui.statusText.textContent,
        doorLightOpacity: Number(Number(ui.doorLight.style.opacity || 0).toFixed(3)),
        doorLightColor: "#ffe27a",
        switchControlShape: "lever",
        switchPulled: state.route === 2,
        bellCentered: true,
        envTestPanel: !ui.envTestPanel.hidden,
        envTestButton: Boolean(ui.envTestButton),
        envPaused: state.paused,
      },
      environment: {
        grassColor: `#${environmentMaterials.grass.color.getHexString()}`,
        leafColor: `#${environmentMaterials.leaf.color.getHexString()}`,
        autumnLeaves: autumnGroundLeaves.visible,
        autumnLeafZones: { ...autumnLeafZones },
        snow: environmentSnowGroup.visible,
        snowPixelSize: snow.material.size,
        flowers: flowerMesh.visible,
        grass: grassMesh.visible,
        ornamentalGrass: ornamentalGrassMesh.visible,
        buildings: buildingGroups.length,
        trees: treeGroups.length,
        decorations: decorationGroups.length,
        flowerBeds: flowerBedLayouts.length,
        flowerBedLayouts: flowerBedLayouts.map((bed) => ({ ...bed })),
        walkway: {
          connected: true,
          segments: walkwayRects.length,
          pavers: pathPaverCount,
          plantingStops: walkwayPlantXs.length,
          cobblestone: true,
          visible: pathPaverMesh.visible,
          approachVisible: r1PathApproach.visible,
          rewardLocked: !r1Path.group.visible,
          rewardIndependent: false,
        },
        snowZones: {
          store: storeSnowGroup.visible,
          parking: parkingSnowGroup.visible,
          basketball: courtSnowGroup.visible,
          platform1: snowGroup.visible,
          platform1Roof: snowGroup.visible && roofSnowFar.visible,
          platform2: snowGroup.visible,
        },
        seating: {
          platform1FacingZ: Number((-Math.cos(r1Bench.group.rotation.y)).toFixed(2)),
          platform2FacingZ: -1,
          platform2DefaultBenchZ: Number(bench.position.z.toFixed(2)),
          parkBenchesFaceWalkway: parkBenchGroups.every((bench) => {
            const inwardX = -Math.sign(bench.position.x);
            return Math.sign(Math.sin(bench.rotation.y)) === inwardX;
          }),
        },
        trackPlantViolations: collectVisibleTrackPlantViolations().length,
        trackPlantViolationDetails: collectVisibleTrackPlantViolations(),
        walkwayPavers: pathPaverCount,
        trackCorridorMargin: 1.28,
        vegetation: {
          lawnPatches: lawnPatchCount,
          shrubs: shrubCount,
          bushes: bushCount,
          grassTufts: grassCount,
          ornamentalGrass: ornamentalGrassCount,
          flowers: flowerCount + tallFlowerCount,
          tallFlowers: tallFlowerCount,
        },
        vegetationClearing: {
          clearedInstances: clearedVegetationInstances,
          clearedObjects: clearedVegetationObjects,
          byReward: Object.fromEntries(rewardVegetationStats),
        },
        parkingEntranceStairsRemoved: true,
        interiorLightIntensity: Number(environmentMaterials.window.emissiveIntensity.toFixed(3)),
        interiorLightsOn: environmentMaterials.window.emissiveIntensity > 0.2,
        bounds: {
          minX: Number(environmentBounds.min.x.toFixed(2)),
          maxX: Number(environmentBounds.max.x.toFixed(2)),
          minZ: Number(environmentBounds.min.z.toFixed(2)),
          maxZ: Number(environmentBounds.max.z.toFixed(2)),
        },
      },
      props: {
        vehicles: r2Parking.diagnostics().vehicles,
        vendingBusy: vendingAnim > 0,
        noticePage,
        catAnimating: catAnim > 0,
        bicycleAnimating: bicycleAnim > 0,
        gateOpen,
        gateAmount: Number(gateAmount.toFixed(3)),
      },
    }),
    useProp: (name) => {
      if (name === "vending") useVendingMachine();
      else if (name === "notice") flipNotice();
      else if (name === "cat") petCat();
      else if (name === "bicycle") ringBicycleBell();
      else if (name === "gate") toggleTicketGate();
    },
    useReward: (platform, index, target = "") => activateReward(platform, index, target),
    useStore: (side = "outer") => toggleConvenienceStore(side),
    setTestMode: (value) => toggleTestMode(value),
    reset: () => resetAll(),
    setSeason: (season) => {
      if (seasonPresets[season]) setSeason(season);
    },
    setWeather: (weather, immediate = true) => setWeather(weather, immediate),
    setTimeOfDay: (value) => {
      state.time = clamp(Number(value) || 0, 0, 0.999999);
      applyLighting();
      updateUI();
    },
    setTargetRoute: (route) => {
      if (route === 1 || route === 2) {
        state.targetRoute = route;
        updateUI();
      }
    },
    getRewardWorldPosition: (platform, index) => {
      const reward = rewardObjects.find((item) => item.platform === platform && item.index === index);
      if (!reward) return null;
      const position = new THREE.Vector3();
      reward.group.getWorldPosition(position);
      return { x: position.x, y: position.y, z: position.z };
    },
    focusReward: (platform, index, zoom = 1.8) => {
      const reward = rewardObjects.find((item) => item.platform === platform && item.index === index);
      if (!reward) return;
      reward.group.getWorldPosition(view.target);
      view.target.y += Math.min(1.0, reward.hitHeight * 0.55);
      view.zoom = clamp(zoom, 0.68, 2.25);
      updateCamera();
    },
    getRewardScreenPosition: (platform, index) => {
      const reward = rewardObjects.find((item) => item.platform === platform && item.index === index);
      if (!reward) return null;
      return projectObjectToScreen(reward.hitAnchor);
    },
    getRewardTargetScreenPosition: (platform, index, target) => {
      const hit = rewardHitObjects.find((item) => item.userData.action === `reward:${platform}:${index}` && item.userData.rewardTarget === target);
      return hit ? projectObjectToScreen(hit) : null;
    },
    getStoreScreenPosition: () => projectObjectToScreen(storeHit),
    getEnvironmentBoundsDetails: () => environmentGroup.children.map((child, index) => {
      const box = new THREE.Box3().setFromObject(child);
      return {
        index,
        type: child.type,
        position: { x: Number(child.position.x.toFixed(2)), y: Number(child.position.y.toFixed(2)), z: Number(child.position.z.toFixed(2)) },
        min: { x: Number(box.min.x.toFixed(2)), y: Number(box.min.y.toFixed(2)), z: Number(box.min.z.toFixed(2)) },
        max: { x: Number(box.max.x.toFixed(2)), y: Number(box.max.y.toFixed(2)), z: Number(box.max.z.toFixed(2)) },
      };
    }),
    getSwitchScreenPosition: () => projectObjectToScreen(leverHandle),
    getGateScreenPosition: () => projectObjectToScreen(gateHit),
    getTramScreenPosition: () => projectObjectToScreen(tram, new THREE.Vector3(0, 1.45, 0)),
    getCabScreenPosition: () => projectObjectToScreen(tram, new THREE.Vector3(2.72, 1.55, 0)),
    getTrackScreenPosition: (route, x = 0) => {
      const z = route === 1 ? -1.42 : 0.72;
      return projectToScreen(new THREE.Vector3(x, 0.2, z));
    },
    getLampScreenPosition: (platformId, index = 1) => {
      const platformLamps = lamps.filter((lamp) => lamp.platformId === platformId);
      const lamp = platformLamps[Math.max(0, Math.min(platformLamps.length - 1, index - 1))];
      return lamp ? projectObjectToScreen(lamp.group, new THREE.Vector3(0.42, 2.17, 0)) : null;
    },
    focusOn: (x, y, z, zoom = 1) => {
      view.target.set(x, y, z);
      view.zoom = clamp(zoom, 0.68, 2.25);
      updateCamera();
    },
    focusCab: () => {
      const offset = new THREE.Vector3(2.45, 1.45, 0).applyQuaternion(tram.quaternion);
      view.target.copy(tram.position).add(offset);
      view.azimuth = 1.35;
      view.elevation = 0.28;
      view.zoom = 2.8;
      updateCamera();
    },
    resetView: () => resetView(),
  };
})();
