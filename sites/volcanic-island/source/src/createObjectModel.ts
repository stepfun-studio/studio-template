import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { BokehPass } from 'three/examples/jsm/postprocessing/BokehPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

export type ProceduralModelOptions = {
  wireframe?: boolean;
  castShadow?: boolean;
  receiveShadow?: boolean;
  textureSize?: number;
  textureAnisotropy?: number;
  qualityPriority?: 'reference-fidelity' | 'balanced';
};

export type ProceduralModelRuntime = {
  nodes: Record<string, THREE.Object3D>;
  meshes: Record<string, THREE.Mesh>;
  sockets: Record<string, THREE.Object3D>;
  colliders: Record<string, unknown>;
  destructionGroups: Record<string, THREE.Object3D[]>;
};

type SculptMaterialSpec = Record<string, any>;

// bevelEnabled defaults to true on THREE.ExtrudeGeometry and rounds every
// corner — sharp/pointed profiles (blades, fork tines, spikes) need
// bevelEnabled: false plus lineTo()-only path segments near the tip, since a
// curve command cannot produce a true converging point.
function buildExtrudeShape(points: [number, number][], holes?: [number, number][][]): THREE.Shape {
  const shape = new THREE.Shape();
  if (points.length > 0) {
    shape.moveTo(points[0][0], points[0][1]);
    for (let i = 1; i < points.length; i += 1) {
      shape.lineTo(points[i][0], points[i][1]);
    }
  }
  // Cutouts (e.g. an oval wire-cutter hole) as THREE.Path added to shape.holes —
  // dep-free boolean subtraction via the tessellator, no CSG library needed.
  for (const loop of holes ?? []) {
    if (loop.length < 3) continue;
    const path = new THREE.Path();
    path.moveTo(loop[0][0], loop[0][1]);
    for (let i = 1; i < loop.length; i += 1) path.lineTo(loop[i][0], loop[i][1]);
    path.closePath();
    shape.holes.push(path);
  }
  return shape;
}

// Build an N-gon oval loop (for hole authoring from a compact {cx,cy,rx,ry} descriptor).
function ovalLoop(cx: number, cy: number, rx: number, ry: number, seg = 24): [number, number][] {
  const loop: [number, number][] = [];
  for (let i = 0; i < seg; i += 1) {
    const a = (i / seg) * Math.PI * 2;
    loop.push([cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]);
  }
  return loop;
}

function buildExtrudeGeometry(profile: { points: [number, number][]; depth: number; holes?: [number, number][][]; ovalHoles?: { cx: number; cy: number; rx: number; ry: number }[] }): THREE.ExtrudeGeometry {
  const holes = [...(profile.holes ?? []), ...((profile.ovalHoles ?? []).map((o) => ovalLoop(o.cx, o.cy, o.rx, o.ry)))];
  const shape = buildExtrudeShape(profile.points, holes);
  return new THREE.ExtrudeGeometry(shape, {
    depth: profile.depth,
    bevelEnabled: false,
    steps: 1,
  });
}

function buildLatheGeometry(profile: { points: [number, number][]; segments?: number }): THREE.LatheGeometry {
  const points = profile.points.map(([x, y]) => new THREE.Vector2(Math.max(0.0001, x), y));
  return new THREE.LatheGeometry(points, profile.segments ?? 24);
}

// Plan 1.3 F.6 — sweep a thin 2D cross-section along a 3D spine so a curved
// form (hooked blade, handle) reads correctly from EVERY camera angle, not just
// the reference angle a flat extrude happens to match. Uses ExtrudeGeometry's
// native extrudePath; bevelEnabled: false keeps sharp tips (same rule as F.5).
function buildCurveSweepGeometry(
  sweep: { spine: [number, number, number][]; crossSection: { points: [number, number][] }; closed?: boolean },
): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  const cs = sweep.crossSection.points;
  if (cs.length > 0) {
    shape.moveTo(cs[0][0], cs[0][1]);
    for (let i = 1; i < cs.length; i += 1) shape.lineTo(cs[i][0], cs[i][1]);
    shape.closePath();
  }
  const spine = sweep.spine.map(([x, y, z]) => new THREE.Vector3(x, y, z));
  const path = new THREE.CatmullRomCurve3(spine, sweep.closed ?? false);
  return new THREE.ExtrudeGeometry(shape, {
    extrudePath: path,
    steps: Math.max(24, spine.length * 8),
    bevelEnabled: false,
  });
}

function hashString(value: string): number {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function readLayerNumber(value: unknown, keys: string[], fallback: number): number {
  if (typeof value === 'number') return value;
  if (value && typeof value === 'object') {
    const record = value as Record<string, unknown>;
    for (const key of keys) {
      if (typeof record[key] === 'number') return record[key] as number;
    }
  }
  return fallback;
}

function hexToRgb(hex: string): [number, number, number] {
  const normalized = /^#[0-9a-f]{3}$/i.test(hex)
    ? '#' + hex.slice(1).split('').map((part) => part + part).join('')
    : hex;
  const value = /^#[0-9a-f]{6}$/i.test(normalized) ? Number.parseInt(normalized.slice(1), 16) : 0x8a7a5f;
  return [clampAlbedoChannel((value >> 16) & 255), clampAlbedoChannel((value >> 8) & 255), clampAlbedoChannel(value & 255)];
}

function materialPalette(spec: SculptMaterialSpec): string[] {
  const palette = spec.colorVariation?.palette;
  if (Array.isArray(palette) && palette.length > 0) return palette.filter((value) => typeof value === 'string');
  const secondary = spec.albedo?.secondary;
  const colors = [spec.baseColor ?? spec.color ?? spec.albedo?.dominant, ...(Array.isArray(secondary) ? secondary : [])];
  return colors.filter((value): value is string => typeof value === 'string' && value.startsWith('#'));
}

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}

function clampAlbedoChannel(value: number): number {
  return Math.max(30, Math.min(240, Math.round(value)));
}

function clampPbrF0(value: number): number {
  return Math.max(0.02, Math.min(1, value));
}

function clampPbrIor(value: number): number {
  return Math.max(1, Math.min(2.5, value));
}

function clampPbrMetalness(value: number): number {
  return value >= 0.5 ? 1 : 0;
}

function clampedAlbedoColor(spec: SculptMaterialSpec): THREE.Color {
  const source = typeof spec.baseColor === 'string' ? spec.baseColor : '#8A7A5F';
  // setStyle with an explicit SRGBColorSpace, NOT the numeric constructor.
  //
  // `new THREE.Color(r, g, b)` treats its arguments as LINEAR working-space components,
  // while an authored `baseColor` hex is sRGB. Feeding one to the other skipped the
  // transfer function and lifted every dark albedo: #2e2a28, authored as a near-black
  // vinyl, rendered at roughly sRGB 0.46 — a mid grey. The error is largest exactly where
  // it matters most, because the transfer curve is steepest near black.
  return new THREE.Color().setStyle(source, THREE.SRGBColorSpace);
}

function smoothCurve(value: number): number {
  return value * value * (3 - 2 * value);
}

function periodicHash(x: number, y: number, seed: number, periodX: number, periodY: number): number {
  const wrappedX = ((x % periodX) + periodX) % periodX;
  const wrappedY = ((y % periodY) + periodY) % periodY;
  let value = Math.imul(wrappedX + seed * 17, 374761393) ^ Math.imul(wrappedY + seed * 31, 668265263);
  value = Math.imul(value ^ (value >>> 13), 1274126177);
  return ((value ^ (value >>> 16)) >>> 0) / 4294967295;
}

function periodicValueNoise(u: number, v: number, seed: number, periodX: number, periodY: number): number {
  const x = u * periodX;
  const y = v * periodY;
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const tx = smoothCurve(x - x0);
  const ty = smoothCurve(y - y0);
  const a = periodicHash(x0, y0, seed, periodX, periodY);
  const b = periodicHash(x0 + 1, y0, seed, periodX, periodY);
  const c = periodicHash(x0, y0 + 1, seed, periodX, periodY);
  const d = periodicHash(x0 + 1, y0 + 1, seed, periodX, periodY);
  return THREE.MathUtils.lerp(THREE.MathUtils.lerp(a, b, tx), THREE.MathUtils.lerp(c, d, tx), ty);
}

type SurfaceBand = {
  frequency: number;
  amplitude: number;
  stretchX: number;
  stretchY: number;
  ridge: boolean;
};

function surfaceBands(spec: SculptMaterialSpec): SurfaceBand[] {
  const source = Array.isArray(spec.surfaceFrequencyBands) ? spec.surfaceFrequencyBands : [];
  const parsed = source.flatMap((item: unknown) => {
    if (!item || typeof item !== 'object') return [];
    const band = item as Record<string, unknown>;
    const frequency = typeof band.frequency === 'number' ? band.frequency : 0;
    const amplitude = typeof band.amplitude === 'number' ? band.amplitude : 0;
    if (frequency <= 0 || amplitude <= 0) return [];
    const stretch = Array.isArray(band.stretch) ? band.stretch : [1, 1];
    const description = `${String(band.pattern ?? '')} ${String(band.role ?? '')}`.toLowerCase();
    return [{
      frequency,
      amplitude,
      stretchX: typeof stretch[0] === 'number' ? Math.max(0.1, stretch[0]) : 1,
      stretchY: typeof stretch[1] === 'number' ? Math.max(0.1, stretch[1]) : 1,
      ridge: /(ridge|groove|grain|fiber|striated|crack)/.test(description),
    }];
  });
  return parsed.length > 0 ? parsed : [
    { frequency: 2, amplitude: 0.42, stretchX: 1, stretchY: 1, ridge: false },
    { frequency: 12, amplitude: 0.22, stretchX: 1, stretchY: 1, ridge: false },
    { frequency: 56, amplitude: 0.08, stretchX: 1, stretchY: 1, ridge: false },
  ];
}

function sampleSurface(u: number, v: number, bands: SurfaceBand[], seed: number): number {
  let value = 0;
  let weight = 0;
  for (let index = 0; index < bands.length; index += 1) {
    const band = bands[index];
    const periodX = Math.max(1, Math.round(band.frequency * band.stretchX));
    const periodY = Math.max(1, Math.round(band.frequency * band.stretchY));
    let sample = periodicValueNoise(u, v, seed + index * 1013, periodX, periodY);
    if (band.ridge) sample = 1 - Math.abs(sample * 2 - 1);
    value += sample * band.amplitude;
    weight += band.amplitude;
  }
  return weight > 0 ? clamp01(value / weight) : 0.5;
}

function mixPalette(colors: [number, number, number][], value: number): [number, number, number] {
  if (colors.length === 1) return colors[0];
  const scaled = clamp01(value) * (colors.length - 1);
  const index = Math.min(colors.length - 2, Math.floor(scaled));
  const mix = scaled - index;
  const a = colors[index];
  const b = colors[index + 1];
  return [
    Math.round(THREE.MathUtils.lerp(a[0], b[0], mix)),
    Math.round(THREE.MathUtils.lerp(a[1], b[1], mix)),
    Math.round(THREE.MathUtils.lerp(a[2], b[2], mix)),
  ];
}

type ColorGradientStop = { offset: number; color: string };
type ColorGradientSpec = {
  type: 'linear' | 'radial';
  axis: [number, number];
  stops: ColorGradientStop[];
};

function parseRgba(value: string): [number, number, number] {
  const match = /rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/.exec(value);
  if (!match) return [138, 122, 95];
  return [clampAlbedoChannel(Number(match[1])), clampAlbedoChannel(Number(match[2])), clampAlbedoChannel(Number(match[3]))];
}

// Analytical per-pixel gradient sample. The extraction schema's colorGradient carries
// exact rgba(...) stop colors (see extract_part_color_recipe.py), so this samples the
// same trend directly in JS math rather than round-tripping through a Canvas 2D
// createLinearGradient/createRadialGradient object — same visual result, and it composes
// directly with the existing noise/height-correlated colorVariation blend below.
function sampleColorGradient(gradient: ColorGradientSpec, u: number, v: number): [number, number, number] {
  const stops = gradient.stops.length >= 2 ? gradient.stops : [{ offset: 0, color: 'rgba(138,122,95,1)' }, { offset: 1, color: 'rgba(138,122,95,1)' }];
  let t: number;
  if (gradient.type === 'radial') {
    const [cx, cy] = gradient.axis;
    const dx = u - cx;
    const dy = v - cy;
    const maxRadius = Math.max(0.001, Math.hypot(Math.max(cx, 1 - cx), Math.max(cy, 1 - cy)));
    t = clamp01(Math.hypot(dx, dy) / maxRadius);
  } else {
    const [ax, ay] = gradient.axis;
    const projection = (u - 0.5) * ax + (v - 0.5) * ay;
    const maxProjection = 0.5 * (Math.abs(ax) + Math.abs(ay)) || 0.5;
    t = clamp01(projection / maxProjection + 0.5);
  }
  const scaled = t * (stops.length - 1);
  const index = Math.min(stops.length - 2, Math.max(0, Math.floor(scaled)));
  const mix = scaled - index;
  const a = parseRgba(stops[index].color);
  const b = parseRgba(stops[index + 1].color);
  return [
    THREE.MathUtils.lerp(a[0], b[0], mix),
    THREE.MathUtils.lerp(a[1], b[1], mix),
    THREE.MathUtils.lerp(a[2], b[2], mix),
  ];
}

function writePixel(data: Uint8ClampedArray, offset: number, red: number, green: number, blue: number): void {
  data[offset] = Math.max(0, Math.min(255, Math.round(red)));
  data[offset + 1] = Math.max(0, Math.min(255, Math.round(green)));
  data[offset + 2] = Math.max(0, Math.min(255, Math.round(blue)));
  data[offset + 3] = 255;
}

function makeCanvas(size: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  return canvas;
}

function createMapTexture(
  canvas: HTMLCanvasElement,
  colorSpace: THREE.ColorSpace,
  spec: SculptMaterialSpec,
  options: ProceduralModelOptions,
): THREE.CanvasTexture {
  const texture = new THREE.CanvasTexture(canvas);
  const projection = spec.textureProjection && typeof spec.textureProjection === 'object' ? spec.textureProjection : {};
  const repeat = Array.isArray(projection.repeat) ? projection.repeat : [2, 2];
  texture.colorSpace = colorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(
    typeof repeat[0] === 'number' ? repeat[0] : 2,
    typeof repeat[1] === 'number' ? repeat[1] : 2,
  );
  texture.anisotropy = Math.max(1, Math.round(options.textureAnisotropy ?? projection.anisotropy ?? 8));
  texture.needsUpdate = true;
  return texture;
}

type ProceduralTextureSet = {
  albedo: THREE.Texture;
  roughness: THREE.Texture;
  height: THREE.Texture;
  normal: THREE.Texture;
  ao: THREE.Texture;
  source: 'reference-pixel-extraction' | 'procedural';
};

function referenceMapUrl(spec: SculptMaterialSpec, channel: string): string | null {
  const reference = spec.referencePbr;
  if (!reference || typeof reference !== 'object') return null;
  if (reference.usable === false) return null;
  const confidence = typeof reference.confidence === 'number'
    ? reference.confidence
    : (typeof reference.estimatedFidelity === 'number' ? reference.estimatedFidelity : 0);
  const threshold = typeof reference.targetThreshold === 'number' ? reference.targetThreshold : 0.7;
  if (confidence < threshold) return null;
  const maps = reference.maps;
  if (!maps || typeof maps !== 'object') return null;
  const map = (maps as Record<string, unknown>)[channel];
  if (!map || typeof map !== 'object') return null;
  const record = map as Record<string, unknown>;
  const url = typeof record.url === 'string' && record.url.trim() ? record.url : record.path;
  return typeof url === 'string' && url.trim() ? url : null;
}

function createLoadedMapTexture(
  url: string,
  colorSpace: THREE.ColorSpace,
  spec: SculptMaterialSpec,
  options: ProceduralModelOptions,
): THREE.Texture {
  const texture = new THREE.TextureLoader().load(url);
  const projection = spec.textureProjection && typeof spec.textureProjection === 'object' ? spec.textureProjection : {};
  const repeat = Array.isArray(projection.repeat) ? projection.repeat : [1, 1];
  texture.colorSpace = colorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(
    typeof repeat[0] === 'number' ? repeat[0] : 1,
    typeof repeat[1] === 'number' ? repeat[1] : 1,
  );
  texture.anisotropy = Math.max(1, Math.round(options.textureAnisotropy ?? projection.anisotropy ?? 8));
  texture.needsUpdate = true;
  return texture;
}

function makeReferenceTextureSet(spec: SculptMaterialSpec, options: ProceduralModelOptions): ProceduralTextureSet | null {
  const albedo = referenceMapUrl(spec, 'albedo');
  const roughness = referenceMapUrl(spec, 'roughness');
  const height = referenceMapUrl(spec, 'height');
  const normal = referenceMapUrl(spec, 'normal');
  const ao = referenceMapUrl(spec, 'ao');
  if (!albedo || !roughness || !height || !normal || !ao) return null;
  return {
    albedo: createLoadedMapTexture(albedo, THREE.SRGBColorSpace, spec, options),
    roughness: createLoadedMapTexture(roughness, THREE.NoColorSpace, spec, options),
    height: createLoadedMapTexture(height, THREE.NoColorSpace, spec, options),
    normal: createLoadedMapTexture(normal, THREE.NoColorSpace, spec, options),
    ao: createLoadedMapTexture(ao, THREE.NoColorSpace, spec, options),
    source: 'reference-pixel-extraction',
  };
}

function makeProceduralTextureSet(
  id: string,
  spec: SculptMaterialSpec,
  options: ProceduralModelOptions,
): ProceduralTextureSet | null {
  if (typeof document === 'undefined') return null;
  const qualityFirst = (options.qualityPriority ?? 'reference-fidelity') === 'reference-fidelity';
  const requested = options.textureSize ?? spec.textureResolution;
  const requestedSize = typeof requested === 'number' && Number.isFinite(requested)
    ? requested
    : (qualityFirst ? 1024 : 512);
  const size = Math.max(256, Math.min(2048, 2 ** Math.round(Math.log2(requestedSize))));
  const canvases = {
    albedo: makeCanvas(size),
    roughness: makeCanvas(size),
    height: makeCanvas(size),
    normal: makeCanvas(size),
    ao: makeCanvas(size),
  };
  const contexts = {
    albedo: canvases.albedo.getContext('2d'),
    roughness: canvases.roughness.getContext('2d'),
    height: canvases.height.getContext('2d'),
    normal: canvases.normal.getContext('2d'),
    ao: canvases.ao.getContext('2d'),
  };
  if (!contexts.albedo || !contexts.roughness || !contexts.height || !contexts.normal || !contexts.ao) return null;
  const images = {
    albedo: contexts.albedo.createImageData(size, size),
    roughness: contexts.roughness.createImageData(size, size),
    height: contexts.height.createImageData(size, size),
    normal: contexts.normal.createImageData(size, size),
    ao: contexts.ao.createImageData(size, size),
  };
  const seed = hashString(id);
  const bands = surfaceBands(spec);
  const heightField = new Float32Array(size * size);
  const roughnessField = new Float32Array(size * size);
  const palette = materialPalette(spec);
  const fallback = typeof spec.baseColor === 'string' ? spec.baseColor : '#8A7A5F';
  const colors = (palette.length >= 2 ? palette : [fallback, '#6E614B', '#A08F70']).map(hexToRgb);
  const baseRoughness = clamp01(readLayerNumber(spec.roughness, ['base'], 0.76));
  const roughnessVariation = clamp01(readLayerNumber(spec.roughness, ['variation'], 0.18));
  const colorAmplitude = clamp01(readLayerNumber(spec.colorVariation, ['amplitude', 'variation'], 0.18));
  const heightCorrelation = clamp01(readLayerNumber(spec.colorVariation, ['heightCorrelation'], 0.3));
  const colorGradient: ColorGradientSpec | undefined = spec.colorGradient;
  for (let y = 0; y < size; y += 1) {
    const v = y / size;
    for (let x = 0; x < size; x += 1) {
      const u = x / size;
      const index = y * size + x;
      const height = sampleSurface(u, v, bands, seed + 101);
      const roughNoise = sampleSurface(u, v, bands, seed + 7001);
      const colorNoise = sampleSurface(u, v, bands, seed + 15013);
      heightField[index] = height;
      roughnessField[index] = clamp01(baseRoughness + (roughNoise - 0.5) * roughnessVariation * 2);
      let color: [number, number, number];
      if (colorGradient) {
        // Evidence-derived spatial gradient (Plan 1.3 Workstream C) takes priority
        // over the noise-based palette blend below — it is a measured trend, not a guess.
        color = sampleColorGradient(colorGradient, u, v);
      } else {
        const paletteValue = clamp01(
          0.5 + (colorNoise - 0.5) * colorAmplitude * 2 + (height - 0.5) * heightCorrelation
        );
        color = mixPalette(colors, paletteValue);
      }
      writePixel(images.albedo.data, index * 4, color[0], color[1], color[2]);
    }
  }
  const normalStrength = Math.max(0.05, readLayerNumber(spec.normal, ['strength', 'amplitude'], 0.35));
  const aoStrength = clamp01(readLayerNumber(spec.ambientOcclusion, ['cavityStrength', 'strength'], 0.35));
  for (let y = 0; y < size; y += 1) {
    const up = ((y - 1 + size) % size) * size;
    const down = ((y + 1) % size) * size;
    for (let x = 0; x < size; x += 1) {
      const left = (x - 1 + size) % size;
      const right = (x + 1) % size;
      const index = y * size + x;
      const center = heightField[index];
      const dx = (heightField[y * size + right] - heightField[y * size + left]) * normalStrength * 6;
      const dy = (heightField[down + x] - heightField[up + x]) * normalStrength * 6;
      const inverseLength = 1 / Math.sqrt(dx * dx + dy * dy + 1);
      const normalX = -dx * inverseLength;
      const normalY = -dy * inverseLength;
      const normalZ = inverseLength;
      const neighborAverage = (
        heightField[y * size + left] + heightField[y * size + right]
        + heightField[up + x] + heightField[down + x]
      ) * 0.25;
      const cavity = Math.max(0, neighborAverage - center);
      const ao = clamp01(1 - aoStrength * (cavity * 12 + (1 - center) * 0.16));
      const offset = index * 4;
      const heightByte = center * 255;
      const roughnessByte = roughnessField[index] * 255;
      writePixel(images.height.data, offset, heightByte, heightByte, heightByte);
      writePixel(images.roughness.data, offset, roughnessByte, roughnessByte, roughnessByte);
      writePixel(
        images.normal.data, offset,
        (normalX * 0.5 + 0.5) * 255,
        (normalY * 0.5 + 0.5) * 255,
        (normalZ * 0.5 + 0.5) * 255,
      );
      writePixel(images.ao.data, offset, ao * 255, ao * 255, ao * 255);
    }
  }
  contexts.albedo.putImageData(images.albedo, 0, 0);
  contexts.roughness.putImageData(images.roughness, 0, 0);
  contexts.height.putImageData(images.height, 0, 0);
  contexts.normal.putImageData(images.normal, 0, 0);
  contexts.ao.putImageData(images.ao, 0, 0);
  return {
    albedo: createMapTexture(canvases.albedo, THREE.SRGBColorSpace, spec, options),
    roughness: createMapTexture(canvases.roughness, THREE.NoColorSpace, spec, options),
    height: createMapTexture(canvases.height, THREE.NoColorSpace, spec, options),
    normal: createMapTexture(canvases.normal, THREE.NoColorSpace, spec, options),
    ao: createMapTexture(canvases.ao, THREE.NoColorSpace, spec, options),
    source: 'procedural',
  };
}

function createSculptMaterial(id: string, spec: SculptMaterialSpec, options: ProceduralModelOptions, denseComponent = false): THREE.MeshPhysicalMaterial {
  // A material that declares -- with evidence -- that its subject carries no texture
  // detail gets NO texture set. Synthesising one anyway is not a harmless default: the
  // branch below then forces color to white and roughness to 1 and reads both from the
  // generated maps, so the authored albedo and the reference-derived roughness are both
  // discarded, and the model gains mottling the reference does not have. Measured on the
  // tuxedo cat, whose black fur rendered as speckled grey-and-white from a palette that
  // only ever described two flat regions.
  const textureless = (spec.textureless as { declared?: boolean } | undefined)?.declared === true;
  const textures = textureless
    ? null
    : makeReferenceTextureSet(spec, options) ?? makeProceduralTextureSet(id, spec, options);
  const material = new THREE.MeshPhysicalMaterial({
    color: textures ? 0xffffff : clampedAlbedoColor(spec),
    roughness: textures ? 1 : clamp01(readLayerNumber(spec.roughness, ['base'], 0.76)),
    metalness: clampPbrMetalness(readLayerNumber(spec.metalness, ['base'], 0.0)),
    clearcoat: clamp01(readLayerNumber(spec.clearcoat, ['base', 'amount'], 0)),
    clearcoatRoughness: clamp01(readLayerNumber(spec.clearcoatRoughness, ['base'], 0.25)),
    transmission: clamp01(readLayerNumber(spec.transmission, ['base', 'amount'], 0)),
    ior: clampPbrIor(readLayerNumber(spec.ior, ['base', 'value'], 1.5)),
    thickness: Math.max(0, readLayerNumber(spec.thickness, ['base', 'amount'], 0)),
    attenuationDistance: Math.max(0.001, readLayerNumber(spec.attenuationDistance, ['base', 'value'], Infinity)),
    attenuationColor: new THREE.Color(typeof spec.attenuationColor === 'string' ? spec.attenuationColor : '#ffffff'),
    sheen: clamp01(readLayerNumber(spec.sheen, ['base', 'amount'], 0)),
    sheenColor: new THREE.Color(typeof spec.sheenColor === 'string' ? spec.sheenColor : '#ffffff'),
    sheenRoughness: clamp01(readLayerNumber(spec.sheenRoughness, ['base'], 1.0)),
    iridescence: clamp01(readLayerNumber(spec.iridescence, ['base', 'amount'], 0)),
    iridescenceIOR: clampPbrIor(readLayerNumber(spec.iridescenceIOR, ['base', 'value'], 1.3)),
    anisotropy: clamp01(readLayerNumber(spec.anisotropy, ['base', 'amount'], 0)),
    anisotropyRotation: readLayerNumber(spec.anisotropy, ['rotation'], 0),
    specularIntensity: clampPbrF0(readLayerNumber(spec.specularF0 ?? spec.f0 ?? spec.specularIntensity, ['base', 'value'], 1.0)),
    specularColor: new THREE.Color(typeof spec.specularColor === 'string' ? spec.specularColor : '#ffffff'),
    emissive: new THREE.Color(typeof spec.emissive === 'string' ? spec.emissive : '#000000'),
    emissiveIntensity: Math.max(0, readLayerNumber(spec.emissiveIntensity, ['base'], 1.0)),
    opacity: clamp01(readLayerNumber(spec.opacity, ['base'], 1)),
    transparent: readLayerNumber(spec.transmission, ['base', 'amount'], 0) > 0 || readLayerNumber(spec.opacity, ['base'], 1) < 1,
    alphaTest: Math.max(0, readLayerNumber(spec.alpha, ['cutoff', 'alphaTest'], 0)),
    wireframe: options.wireframe ?? false,
    side: spec.doubleSided === true ? THREE.DoubleSide : THREE.FrontSide,
    flatShading: spec.flatShading === true,
  });
  if (textures) {
    material.map = textures.albedo;
    material.roughnessMap = textures.roughness;
    material.normalMap = textures.normal;
    material.normalScale.setScalar(Math.max(0.05, readLayerNumber(spec.normal, ['strength', 'amplitude'], 0.35)));
    material.aoMap = textures.ao;
    material.aoMap.channel = 0;
    material.aoMapIntensity = readLayerNumber(spec.ambientOcclusion, ['cavityStrength', 'strength'], 0.35);
    const denseMesh = denseComponent || spec.denseMesh === true || spec.geometryDensity === 'dense' || spec.topologyClass === 'dense';
    const bumpScale = Math.max(0, readLayerNumber(spec.bump, ['amplitude', 'strength'], 0));
    const effectiveBumpScale = denseMesh ? Math.max(0.05, bumpScale) : bumpScale;
    if (effectiveBumpScale > 0) {
      material.bumpMap = textures.height;
      material.bumpScale = effectiveBumpScale;
    }
    const displacementScale = Math.max(0, readLayerNumber(spec.displacement, ['amplitude', 'strength'], 0));
    const effectiveDisplacementScale = denseMesh ? Math.max(0.005, displacementScale) : displacementScale;
    if (effectiveDisplacementScale > 0) {
      material.displacementMap = textures.height;
      material.displacementScale = effectiveDisplacementScale;
      material.displacementBias = -effectiveDisplacementScale * 0.5;
    }
  }
  material.envMapIntensity = readLayerNumber(spec, ['envMapIntensity'], 0.8);
  material.userData.sculptMaterial = spec;
  material.userData.proceduralMapsIndependent = true;
  material.userData.pbrConstraints = { albedoRange: [30, 240], binaryMetalness: true, f0Range: [0.02, 1], iorRange: [1, 2.5] };
  material.userData.pbrTextureSource = textures?.source ?? 'flat-fallback';
  material.userData.referencePbr = spec.referencePbr ?? null;
  material.userData.referenceMaterialId = spec.referenceMaterialId ?? spec.materialReference?.profileId ?? null;
  material.userData.materialEvidence = spec.materialEvidence ?? null;
  material.userData.validationViews = spec.materialReference?.validationViews ?? [];
  material.needsUpdate = true;
  return material;
}

type AttachmentEndpoint = {
  start: THREE.Vector3;
  midpoint: THREE.Vector3;
  quaternion: THREE.Quaternion;
  length: number;
  baseRadius: number;
  endRadius: number;
};

function readVector3(value: unknown, fallback: [number, number, number]): THREE.Vector3 {
  if (Array.isArray(value) && value.length === 3 && value.every((item) => typeof item === 'number')) {
    return new THREE.Vector3(value[0], value[1], value[2]);
  }
  return new THREE.Vector3(fallback[0], fallback[1], fallback[2]);
}

function readNumber(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

function makeAttachmentEndpoint(attachment: unknown): AttachmentEndpoint | null {
  if (!attachment || typeof attachment !== 'object') return null;
  const record = attachment as Record<string, unknown>;
  const start = readVector3(record.localStart, [0, 0, 0]);
  const end = readVector3(record.localEnd, [0, 1, 0]);
  const delta = end.clone().sub(start);
  const length = delta.length();
  if (length <= 0.0001) return null;
  const direction = delta.clone().normalize();
  const quaternion = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction);
  const baseRadius = Math.max(0.005, readNumber(record.baseRadius, 0.06));
  const endRadius = Math.max(0.003, readNumber(record.endRadius, baseRadius * 0.55));
  return {
    start,
    midpoint: delta.multiplyScalar(0.5),
    quaternion,
    length,
    baseRadius,
    endRadius,
  };
}

// Generated from ObjectSculptSpec target: Volcanic Island Diorama
// Sculpt build pass: structural-pass
// This factory is intentionally pass-gated. Finish browser screenshot review before unlocking deeper passes.
export function createVolcanicIslandDioramaModel(options: ProceduralModelOptions = {}): THREE.Group {
  const root = new THREE.Group();
  root.name = "Volcanic Island Diorama";
  root.userData.reconstructionEvidence = {"itemFamily": null, "subtype": null, "componentAdapter": null, "route": null, "exactnessTier": null, "referenceCamera": {"solved": false, "fovDegrees": 40.0, "aspect": 1.0, "orientation": {"yaw": 0.0, "pitch": 0.0, "roll": 0.0}, "positionHint": [0.0, 0.0, 3.0], "note": "For likeness work, solve the reference camera (forge/stage1_intake/solve_camera_pose.py) so the review render aligns with the photo and the reference can be projected. Confirm by overlay review."}, "approximationNotes": []};
  root.userData.materialPipeline = {};
  root.userData.materialReferenceRegistry = null;

  const materialMap: Record<string, THREE.Material> = {};
  materialMap["basalt"] = createSculptMaterial(
    "basalt",
    {"id": "basalt", "name": "Matte charcoal basalt", "type": "standard", "shaderModel": "MeshStandardMaterial / PBR approximation", "baseColor": "#4a453d", "color": "#4a453d", "albedo": {"dominant": "#4a453d", "secondary": ["#34322e", "#76563f", "#9a7b58"], "samplingNotes": "Reference-derived palette; procedural variation preserves local geologic zones."}, "colorVariation": {"palette": ["#4a453d", "#34322e", "#76563f", "#9a7b58"], "pattern": "mottled", "amplitude": 0.18, "heightCorrelation": 0.35}, "textureResolution": 1024, "textureProjection": {"mode": "uv", "repeat": [2.0, 2.0], "anisotropy": 8, "texelDensityIntent": "Preserve stable world/object-scale detail; do not stretch micro detail with component scale."}, "surfaceFrequencyBands": [{"id": "macro", "frequency": 2.0, "amplitude": 0.42, "role": "broad color and height breakup"}, {"id": "meso", "frequency": 12.0, "amplitude": 0.22, "role": "ridges, pores, grain, dents, or equivalent visible relief"}, {"id": "micro", "frequency": 56.0, "amplitude": 0.08, "role": "highlight breakup visible under grazing light"}], "roughness": {"base": 0.86, "variation": 0.12, "map": "independent-procedural-field", "localResponse": "rougher in cavities, slightly polished on water and worn lava"}, "metalness": {"base": 0.0, "variation": 0.0}, "normal": {"pattern": "derived-from-independent-height-field", "strength": 0.42, "scale": 18.0, "space": "tangent"}, "bump": {"pattern": "procedural-grain", "amplitude": 0.06, "scale": 12.0}, "displacement": {"pattern": "terrain-height-field", "amplitude": 0.0, "scale": 1.0, "silhouetteAffects": true}, "ambientOcclusion": {"cavityStrength": 0.32, "contactShadowBias": 0.35, "notes": "Darken crater, shelf undersides, column contacts, and reef sand intersections."}, "wear": {"edgeWear": 0.12, "scratches": [], "chips": []}, "dirt": {"amount": 0.16, "cavityBias": 0.55, "color": "#2f2a22"}, "localOverrides": [{"id": "oxide-faces", "kind": "stain", "color": "#76563f", "amount": 0.35, "mask": "upward and light-facing facets"}, {"id": "cavity-darkening", "kind": "stain", "color": "#24231f", "amount": 0.45, "mask": "crater and shelf undersides"}], "shaderNotes": ["Prefer MeshPhysicalMaterial when clearcoat, sheen, transmission, or thin-surface response is observed; otherwise use MeshStandardMaterial-compatible PBR channels.", "Generate albedo, roughness, height/normal, and AO independently; never alias albedo into roughness.", "Use normal/bump/displacement only when they map to observed surface relief.", "Use displacement geometry when the observed relief changes the close-up silhouette; texture-only relief is insufficient there."], "notes": "Dominant rock material; angular facets, warm oxidation on lit faces, dark cavities.", "referencePbr": {"usable": true, "confidence": 0.86, "source": "single-image reference extraction; inference only", "maps": {"albedo": {"path": "E:\\wk的缓存\\2026-11-28-19-51-51\\.img2threejs\\material-evidence\\basalt\\basalt_albedo.png", "channel": "albedo"}, "roughness": {"path": "E:\\wk的缓存\\2026-11-28-19-51-51\\.img2threejs\\material-evidence\\basalt\\basalt_roughness.png", "channel": "roughness"}, "height": {"path": "E:\\wk的缓存\\2026-11-28-19-51-51\\.img2threejs\\material-evidence\\basalt\\basalt_height.png", "channel": "height"}, "normal": {"path": "E:\\wk的缓存\\2026-11-28-19-51-51\\.img2threejs\\material-evidence\\basalt\\basalt_normal.png", "channel": "normal"}, "ao": {"path": "E:\\wk的缓存\\2026-11-28-19-51-51\\.img2threejs\\material-evidence\\basalt\\basalt_ao.png", "channel": "ao"}}}},
    options
  );
  materialMap["column"] = createSculptMaterial(
    "column",
    {"id": "column", "name": "Fractured hexagonal basalt columns", "type": "standard", "shaderModel": "MeshStandardMaterial / PBR approximation", "baseColor": "#555149", "color": "#555149", "albedo": {"dominant": "#555149", "secondary": ["#3b3933", "#80664c", "#b39a78"], "samplingNotes": "Reference-derived palette; procedural variation preserves local geologic zones."}, "colorVariation": {"palette": ["#555149", "#3b3933", "#80664c", "#b39a78"], "pattern": "mottled", "amplitude": 0.18, "heightCorrelation": 0.35}, "textureResolution": 1024, "textureProjection": {"mode": "uv", "repeat": [2.0, 2.0], "anisotropy": 8, "texelDensityIntent": "Preserve stable world/object-scale detail; do not stretch micro detail with component scale."}, "surfaceFrequencyBands": [{"id": "macro", "frequency": 2.0, "amplitude": 0.42, "role": "broad color and height breakup"}, {"id": "meso", "frequency": 12.0, "amplitude": 0.22, "role": "ridges, pores, grain, dents, or equivalent visible relief"}, {"id": "micro", "frequency": 56.0, "amplitude": 0.08, "role": "highlight breakup visible under grazing light"}], "roughness": {"base": 0.83, "variation": 0.12, "map": "independent-procedural-field", "localResponse": "rougher in cavities, slightly polished on water and worn lava"}, "metalness": {"base": 0.0, "variation": 0.0}, "normal": {"pattern": "derived-from-independent-height-field", "strength": 0.5, "scale": 18.0, "space": "tangent"}, "bump": {"pattern": "procedural-grain", "amplitude": 0.06, "scale": 12.0}, "displacement": {"pattern": "none", "amplitude": 0.0, "scale": 1.0, "silhouetteAffects": false}, "ambientOcclusion": {"cavityStrength": 0.32, "contactShadowBias": 0.35, "notes": "Darken crater, shelf undersides, column contacts, and reef sand intersections."}, "wear": {"edgeWear": 0.12, "scratches": [], "chips": []}, "dirt": {"amount": 0.16, "cavityBias": 0.55, "color": "#2f2a22"}, "localOverrides": [], "shaderNotes": ["Prefer MeshPhysicalMaterial when clearcoat, sheen, transmission, or thin-surface response is observed; otherwise use MeshStandardMaterial-compatible PBR channels.", "Generate albedo, roughness, height/normal, and AO independently; never alias albedo into roughness.", "Use normal/bump/displacement only when they map to observed surface relief.", "Use displacement geometry when the observed relief changes the close-up silhouette; texture-only relief is insufficient there."], "notes": "Vertical six-sided prisms with broken caps and subtle vertical striation.", "referencePbr": {"usable": true, "confidence": 0.86, "source": "single-image reference extraction; inference only", "maps": {"albedo": {"path": "E:\\wk的缓存\\2026-11-28-19-51-51\\.img2threejs\\material-evidence\\column\\column_albedo.png", "channel": "albedo"}, "roughness": {"path": "E:\\wk的缓存\\2026-11-28-19-51-51\\.img2threejs\\material-evidence\\column\\column_roughness.png", "channel": "roughness"}, "height": {"path": "E:\\wk的缓存\\2026-11-28-19-51-51\\.img2threejs\\material-evidence\\column\\column_height.png", "channel": "height"}, "normal": {"path": "E:\\wk的缓存\\2026-11-28-19-51-51\\.img2threejs\\material-evidence\\column\\column_normal.png", "channel": "normal"}, "ao": {"path": "E:\\wk的缓存\\2026-11-28-19-51-51\\.img2threejs\\material-evidence\\column\\column_ao.png", "channel": "ao"}}}},
    options
  );
  materialMap["sand"] = createSculptMaterial(
    "sand",
    {"id": "sand", "name": "Pale warm sand", "type": "standard", "shaderModel": "MeshStandardMaterial / PBR approximation", "baseColor": "#d7c59c", "color": "#d7c59c", "albedo": {"dominant": "#d7c59c", "secondary": ["#bfae86", "#e6d8b8", "#a99c7b"], "samplingNotes": "Reference-derived palette; procedural variation preserves local geologic zones."}, "colorVariation": {"palette": ["#d7c59c", "#bfae86", "#e6d8b8", "#a99c7b"], "pattern": "mottled", "amplitude": 0.18, "heightCorrelation": 0.35}, "textureResolution": 1024, "textureProjection": {"mode": "uv", "repeat": [2.0, 2.0], "anisotropy": 8, "texelDensityIntent": "Preserve stable world/object-scale detail; do not stretch micro detail with component scale."}, "surfaceFrequencyBands": [{"id": "macro", "frequency": 2.0, "amplitude": 0.42, "role": "broad color and height breakup"}, {"id": "meso", "frequency": 12.0, "amplitude": 0.22, "role": "ridges, pores, grain, dents, or equivalent visible relief"}, {"id": "micro", "frequency": 56.0, "amplitude": 0.08, "role": "highlight breakup visible under grazing light"}], "roughness": {"base": 0.92, "variation": 0.12, "map": "independent-procedural-field", "localResponse": "rougher in cavities, slightly polished on water and worn lava"}, "metalness": {"base": 0.0, "variation": 0.0}, "normal": {"pattern": "derived-from-independent-height-field", "strength": 0.2, "scale": 18.0, "space": "tangent"}, "bump": {"pattern": "procedural-grain", "amplitude": 0.06, "scale": 12.0}, "displacement": {"pattern": "none", "amplitude": 0.0, "scale": 1.0, "silhouetteAffects": false}, "ambientOcclusion": {"cavityStrength": 0.32, "contactShadowBias": 0.35, "notes": "Darken crater, shelf undersides, column contacts, and reef sand intersections."}, "wear": {"edgeWear": 0.0, "scratches": [], "chips": []}, "dirt": {"amount": 0.04, "cavityBias": 0.55, "color": "#2f2a22"}, "localOverrides": [{"id": "wet-sand", "kind": "gloss", "color": "#a99c7b", "roughness": 0.55, "mask": "waterline band"}], "shaderNotes": ["Prefer MeshPhysicalMaterial when clearcoat, sheen, transmission, or thin-surface response is observed; otherwise use MeshStandardMaterial-compatible PBR channels.", "Generate albedo, roughness, height/normal, and AO independently; never alias albedo into roughness.", "Use normal/bump/displacement only when they map to observed surface relief.", "Use displacement geometry when the observed relief changes the close-up silhouette; texture-only relief is insufficient there."], "notes": "Dry beach and submerged sand; fine granular variation and low ripples.", "referencePbr": {"usable": true, "confidence": 0.86, "source": "single-image reference extraction; inference only", "maps": {"albedo": {"path": "E:\\wk的缓存\\2026-11-28-19-51-51\\.img2threejs\\material-evidence\\sand\\sand_albedo.png", "channel": "albedo"}, "roughness": {"path": "E:\\wk的缓存\\2026-11-28-19-51-51\\.img2threejs\\material-evidence\\sand\\sand_roughness.png", "channel": "roughness"}, "height": {"path": "E:\\wk的缓存\\2026-11-28-19-51-51\\.img2threejs\\material-evidence\\sand\\sand_height.png", "channel": "height"}, "normal": {"path": "E:\\wk的缓存\\2026-11-28-19-51-51\\.img2threejs\\material-evidence\\sand\\sand_normal.png", "channel": "normal"}, "ao": {"path": "E:\\wk的缓存\\2026-11-28-19-51-51\\.img2threejs\\material-evidence\\sand\\sand_ao.png", "channel": "ao"}}}},
    options
  );
  materialMap["water"] = createSculptMaterial(
    "water",
    {"id": "water", "name": "Transparent shallow teal water", "type": "physical", "shaderModel": "MeshPhysicalMaterial / real-time approximation", "baseColor": "#63bdb5", "color": "#63bdb5", "albedo": {"dominant": "#63bdb5", "secondary": ["#a4e2cf", "#2f9ca5", "#d8f1e5"], "samplingNotes": "Reference-derived palette; procedural variation preserves local geologic zones."}, "colorVariation": {"palette": ["#63bdb5", "#a4e2cf", "#2f9ca5", "#d8f1e5"], "pattern": "depth-gradient", "amplitude": 0.18, "heightCorrelation": 0.35}, "textureResolution": 1024, "textureProjection": {"mode": "uv", "repeat": [2.0, 2.0], "anisotropy": 8, "texelDensityIntent": "Preserve stable world/object-scale detail; do not stretch micro detail with component scale."}, "surfaceFrequencyBands": [{"id": "macro", "frequency": 2.0, "amplitude": 0.42, "role": "broad color and height breakup"}, {"id": "meso", "frequency": 12.0, "amplitude": 0.22, "role": "ridges, pores, grain, dents, or equivalent visible relief"}, {"id": "micro", "frequency": 56.0, "amplitude": 0.08, "role": "highlight breakup visible under grazing light"}], "roughness": {"base": 0.18, "variation": 0.12, "map": "independent-procedural-field", "localResponse": "rougher in cavities, slightly polished on water and worn lava"}, "metalness": {"base": 0.0, "variation": 0.0}, "normal": {"pattern": "derived-from-independent-height-field", "strength": 0.12, "scale": 18.0, "space": "tangent"}, "bump": {"pattern": "procedural-grain", "amplitude": 0.06, "scale": 12.0}, "displacement": {"pattern": "none", "amplitude": 0.0, "scale": 1.0, "silhouetteAffects": false}, "ambientOcclusion": {"cavityStrength": 0.32, "contactShadowBias": 0.35, "notes": "Darken crater, shelf undersides, column contacts, and reef sand intersections."}, "wear": {"edgeWear": 0.0, "scratches": [], "chips": []}, "dirt": {"amount": 0.04, "cavityBias": 0.55, "color": "#2f2a22"}, "localOverrides": [{"id": "depth-gradient", "kind": "contour", "description": "Shallow pale cyan to deep teal based on sampled seabed depth."}, {"id": "lava-reflection", "kind": "gloss", "description": "Warm reflection only near the active lava front."}], "shaderNotes": ["Prefer MeshPhysicalMaterial when clearcoat, sheen, transmission, or thin-surface response is observed; otherwise use MeshStandardMaterial-compatible PBR channels.", "Generate albedo, roughness, height/normal, and AO independently; never alias albedo into roughness.", "Use normal/bump/displacement only when they map to observed surface relief.", "Use displacement geometry when the observed relief changes the close-up silhouette; texture-only relief is insufficient there."], "notes": "Real-time depth-aware transparent top and side shader with small ripples and caustics.", "referencePbr": {"usable": true, "confidence": 0.86, "source": "single-image reference extraction; inference only", "maps": {"albedo": {"path": "E:\\wk的缓存\\2026-11-28-19-51-51\\.img2threejs\\material-evidence\\water\\water_albedo.png", "channel": "albedo"}, "roughness": {"path": "E:\\wk的缓存\\2026-11-28-19-51-51\\.img2threejs\\material-evidence\\water\\water_roughness.png", "channel": "roughness"}, "height": {"path": "E:\\wk的缓存\\2026-11-28-19-51-51\\.img2threejs\\material-evidence\\water\\water_height.png", "channel": "height"}, "normal": {"path": "E:\\wk的缓存\\2026-11-28-19-51-51\\.img2threejs\\material-evidence\\water\\water_normal.png", "channel": "normal"}, "ao": {"path": "E:\\wk的缓存\\2026-11-28-19-51-51\\.img2threejs\\material-evidence\\water\\water_ao.png", "channel": "ao"}}}, "transmission": 0.35, "ior": 1.333, "thickness": 1.9, "clearcoat": 0.65, "clearcoatRoughness": 0.16},
    options
  );
  materialMap["lava"] = createSculptMaterial(
    "lava",
    {"id": "lava", "name": "Emissive lava and cooling crust", "type": "standard", "shaderModel": "MeshStandardMaterial / PBR approximation", "baseColor": "#ff5a0a", "color": "#ff5a0a", "albedo": {"dominant": "#ff5a0a", "secondary": ["#ffb21c", "#a81d06", "#2b0905"], "samplingNotes": "Reference-derived palette; procedural variation preserves local geologic zones."}, "colorVariation": {"palette": ["#ff5a0a", "#ffb21c", "#a81d06", "#2b0905"], "pattern": "mottled", "amplitude": 0.18, "heightCorrelation": 0.35}, "textureResolution": 1024, "textureProjection": {"mode": "uv", "repeat": [2.0, 2.0], "anisotropy": 8, "texelDensityIntent": "Preserve stable world/object-scale detail; do not stretch micro detail with component scale."}, "surfaceFrequencyBands": [{"id": "macro", "frequency": 2.0, "amplitude": 0.42, "role": "broad color and height breakup"}, {"id": "meso", "frequency": 12.0, "amplitude": 0.22, "role": "ridges, pores, grain, dents, or equivalent visible relief"}, {"id": "micro", "frequency": 56.0, "amplitude": 0.08, "role": "highlight breakup visible under grazing light"}], "roughness": {"base": 0.68, "variation": 0.12, "map": "independent-procedural-field", "localResponse": "rougher in cavities, slightly polished on water and worn lava"}, "metalness": {"base": 0.0, "variation": 0.0}, "normal": {"pattern": "derived-from-independent-height-field", "strength": 0.3, "scale": 18.0, "space": "tangent"}, "bump": {"pattern": "procedural-grain", "amplitude": 0.06, "scale": 12.0}, "displacement": {"pattern": "none", "amplitude": 0.0, "scale": 1.0, "silhouetteAffects": false}, "ambientOcclusion": {"cavityStrength": 0.32, "contactShadowBias": 0.35, "notes": "Darken crater, shelf undersides, column contacts, and reef sand intersections."}, "wear": {"edgeWear": 0.0, "scratches": [], "chips": []}, "dirt": {"amount": 0.04, "cavityBias": 0.55, "color": "#2f2a22"}, "localOverrides": [], "shaderNotes": ["Prefer MeshPhysicalMaterial when clearcoat, sheen, transmission, or thin-surface response is observed; otherwise use MeshStandardMaterial-compatible PBR channels.", "Generate albedo, roughness, height/normal, and AO independently; never alias albedo into roughness.", "Use normal/bump/displacement only when they map to observed surface relief.", "Use displacement geometry when the observed relief changes the close-up silhouette; texture-only relief is insufficient there."], "notes": "Bright moving core, red cooling margins, and near-black crust; emission responds to heat.", "referencePbr": {"usable": true, "confidence": 0.86, "source": "single-image reference extraction; inference only", "maps": {"albedo": {"path": "E:\\wk的缓存\\2026-11-28-19-51-51\\.img2threejs\\material-evidence\\lava\\lava_albedo.png", "channel": "albedo"}, "roughness": {"path": "E:\\wk的缓存\\2026-11-28-19-51-51\\.img2threejs\\material-evidence\\lava\\lava_roughness.png", "channel": "roughness"}, "height": {"path": "E:\\wk的缓存\\2026-11-28-19-51-51\\.img2threejs\\material-evidence\\lava\\lava_height.png", "channel": "height"}, "normal": {"path": "E:\\wk的缓存\\2026-11-28-19-51-51\\.img2threejs\\material-evidence\\lava\\lava_normal.png", "channel": "normal"}, "ao": {"path": "E:\\wk的缓存\\2026-11-28-19-51-51\\.img2threejs\\material-evidence\\lava\\lava_ao.png", "channel": "ao"}}}},
    options
  );
  materialMap["smoke"] = createSculptMaterial(
    "smoke",
    {"id": "smoke", "name": "Warm gray soft smoke", "type": "standard", "shaderModel": "MeshStandardMaterial / PBR approximation", "baseColor": "#6f6660", "color": "#6f6660", "albedo": {"dominant": "#6f6660", "secondary": ["#4b4540", "#a69a8c"], "samplingNotes": "Reference-derived palette; procedural variation preserves local geologic zones."}, "colorVariation": {"palette": ["#6f6660", "#4b4540", "#a69a8c"], "pattern": "mottled", "amplitude": 0.18, "heightCorrelation": 0.35}, "textureResolution": 1024, "textureProjection": {"mode": "uv", "repeat": [2.0, 2.0], "anisotropy": 8, "texelDensityIntent": "Preserve stable world/object-scale detail; do not stretch micro detail with component scale."}, "surfaceFrequencyBands": [{"id": "macro", "frequency": 2.0, "amplitude": 0.42, "role": "broad color and height breakup"}, {"id": "meso", "frequency": 12.0, "amplitude": 0.22, "role": "ridges, pores, grain, dents, or equivalent visible relief"}, {"id": "micro", "frequency": 56.0, "amplitude": 0.08, "role": "highlight breakup visible under grazing light"}], "roughness": {"base": 1.0, "variation": 0.12, "map": "independent-procedural-field", "localResponse": "rougher in cavities, slightly polished on water and worn lava"}, "metalness": {"base": 0.0, "variation": 0.0}, "normal": {"pattern": "derived-from-independent-height-field", "strength": 0.0, "scale": 18.0, "space": "tangent"}, "bump": {"pattern": "procedural-grain", "amplitude": 0.06, "scale": 12.0}, "displacement": {"pattern": "none", "amplitude": 0.0, "scale": 1.0, "silhouetteAffects": false}, "ambientOcclusion": {"cavityStrength": 0.32, "contactShadowBias": 0.35, "notes": "Darken crater, shelf undersides, column contacts, and reef sand intersections."}, "wear": {"edgeWear": 0.0, "scratches": [], "chips": []}, "dirt": {"amount": 0.04, "cavityBias": 0.55, "color": "#2f2a22"}, "localOverrides": [], "shaderNotes": ["Prefer MeshPhysicalMaterial when clearcoat, sheen, transmission, or thin-surface response is observed; otherwise use MeshStandardMaterial-compatible PBR channels.", "Generate albedo, roughness, height/normal, and AO independently; never alias albedo into roughness.", "Use normal/bump/displacement only when they map to observed surface relief.", "Use displacement geometry when the observed relief changes the close-up silhouette; texture-only relief is insufficient there."], "notes": "Low-opacity soft particles with size growth, fade, and wind drift.", "referencePbr": {"usable": true, "confidence": 0.86, "source": "single-image reference extraction; inference only", "maps": {"albedo": {"path": "E:\\wk的缓存\\2026-11-28-19-51-51\\.img2threejs\\material-evidence\\basalt\\basalt_albedo.png", "channel": "albedo"}, "roughness": {"path": "E:\\wk的缓存\\2026-11-28-19-51-51\\.img2threejs\\material-evidence\\basalt\\basalt_roughness.png", "channel": "roughness"}, "height": {"path": "E:\\wk的缓存\\2026-11-28-19-51-51\\.img2threejs\\material-evidence\\basalt\\basalt_height.png", "channel": "height"}, "normal": {"path": "E:\\wk的缓存\\2026-11-28-19-51-51\\.img2threejs\\material-evidence\\basalt\\basalt_normal.png", "channel": "normal"}, "ao": {"path": "E:\\wk的缓存\\2026-11-28-19-51-51\\.img2threejs\\material-evidence\\basalt\\basalt_ao.png", "channel": "ao"}}}},
    options
  );
  materialMap["vegetation"] = createSculptMaterial(
    "vegetation",
    {"id": "vegetation", "name": "Muted gray-green low vegetation", "type": "standard", "shaderModel": "MeshStandardMaterial / PBR approximation", "baseColor": "#727a58", "color": "#727a58", "albedo": {"dominant": "#727a58", "secondary": ["#596247", "#92906a"], "samplingNotes": "Reference-derived palette; procedural variation preserves local geologic zones."}, "colorVariation": {"palette": ["#727a58", "#596247", "#92906a"], "pattern": "mottled", "amplitude": 0.18, "heightCorrelation": 0.35}, "textureResolution": 1024, "textureProjection": {"mode": "uv", "repeat": [2.0, 2.0], "anisotropy": 8, "texelDensityIntent": "Preserve stable world/object-scale detail; do not stretch micro detail with component scale."}, "surfaceFrequencyBands": [{"id": "macro", "frequency": 2.0, "amplitude": 0.42, "role": "broad color and height breakup"}, {"id": "meso", "frequency": 12.0, "amplitude": 0.22, "role": "ridges, pores, grain, dents, or equivalent visible relief"}, {"id": "micro", "frequency": 56.0, "amplitude": 0.08, "role": "highlight breakup visible under grazing light"}], "roughness": {"base": 1.0, "variation": 0.12, "map": "independent-procedural-field", "localResponse": "rougher in cavities, slightly polished on water and worn lava"}, "metalness": {"base": 0.0, "variation": 0.0}, "normal": {"pattern": "derived-from-independent-height-field", "strength": 0.25, "scale": 18.0, "space": "tangent"}, "bump": {"pattern": "procedural-grain", "amplitude": 0.06, "scale": 12.0}, "displacement": {"pattern": "none", "amplitude": 0.0, "scale": 1.0, "silhouetteAffects": false}, "ambientOcclusion": {"cavityStrength": 0.32, "contactShadowBias": 0.35, "notes": "Darken crater, shelf undersides, column contacts, and reef sand intersections."}, "wear": {"edgeWear": 0.0, "scratches": [], "chips": []}, "dirt": {"amount": 0.04, "cavityBias": 0.55, "color": "#2f2a22"}, "localOverrides": [], "shaderNotes": ["Prefer MeshPhysicalMaterial when clearcoat, sheen, transmission, or thin-surface response is observed; otherwise use MeshStandardMaterial-compatible PBR channels.", "Generate albedo, roughness, height/normal, and AO independently; never alias albedo into roughness.", "Use normal/bump/displacement only when they map to observed surface relief.", "Use displacement geometry when the observed relief changes the close-up silhouette; texture-only relief is insufficient there."], "notes": "Sparse low clumps only on lower slopes and the dry beach edge.", "referencePbr": {"usable": true, "confidence": 0.86, "source": "single-image reference extraction; inference only", "maps": {"albedo": {"path": "E:\\wk的缓存\\2026-11-28-19-51-51\\.img2threejs\\material-evidence\\vegetation\\vegetation_albedo.png", "channel": "albedo"}, "roughness": {"path": "E:\\wk的缓存\\2026-11-28-19-51-51\\.img2threejs\\material-evidence\\vegetation\\vegetation_roughness.png", "channel": "roughness"}, "height": {"path": "E:\\wk的缓存\\2026-11-28-19-51-51\\.img2threejs\\material-evidence\\vegetation\\vegetation_height.png", "channel": "height"}, "normal": {"path": "E:\\wk的缓存\\2026-11-28-19-51-51\\.img2threejs\\material-evidence\\vegetation\\vegetation_normal.png", "channel": "normal"}, "ao": {"path": "E:\\wk的缓存\\2026-11-28-19-51-51\\.img2threejs\\material-evidence\\vegetation\\vegetation_ao.png", "channel": "ao"}}}},
    options
  );
  materialMap["reef"] = createSculptMaterial(
    "reef",
    {"id": "reef", "name": "Submerged black reef rock", "type": "standard", "shaderModel": "MeshStandardMaterial / PBR approximation", "baseColor": "#202b29", "color": "#202b29", "albedo": {"dominant": "#202b29", "secondary": ["#35423c", "#4b554b"], "samplingNotes": "Reference-derived palette; procedural variation preserves local geologic zones."}, "colorVariation": {"palette": ["#202b29", "#35423c", "#4b554b"], "pattern": "mottled", "amplitude": 0.18, "heightCorrelation": 0.35}, "textureResolution": 1024, "textureProjection": {"mode": "uv", "repeat": [2.0, 2.0], "anisotropy": 8, "texelDensityIntent": "Preserve stable world/object-scale detail; do not stretch micro detail with component scale."}, "surfaceFrequencyBands": [{"id": "macro", "frequency": 2.0, "amplitude": 0.42, "role": "broad color and height breakup"}, {"id": "meso", "frequency": 12.0, "amplitude": 0.22, "role": "ridges, pores, grain, dents, or equivalent visible relief"}, {"id": "micro", "frequency": 56.0, "amplitude": 0.08, "role": "highlight breakup visible under grazing light"}], "roughness": {"base": 0.9, "variation": 0.12, "map": "independent-procedural-field", "localResponse": "rougher in cavities, slightly polished on water and worn lava"}, "metalness": {"base": 0.0, "variation": 0.0}, "normal": {"pattern": "derived-from-independent-height-field", "strength": 0.4, "scale": 18.0, "space": "tangent"}, "bump": {"pattern": "procedural-grain", "amplitude": 0.06, "scale": 12.0}, "displacement": {"pattern": "none", "amplitude": 0.0, "scale": 1.0, "silhouetteAffects": false}, "ambientOcclusion": {"cavityStrength": 0.32, "contactShadowBias": 0.35, "notes": "Darken crater, shelf undersides, column contacts, and reef sand intersections."}, "wear": {"edgeWear": 0.0, "scratches": [], "chips": []}, "dirt": {"amount": 0.04, "cavityBias": 0.55, "color": "#2f2a22"}, "localOverrides": [], "shaderNotes": ["Prefer MeshPhysicalMaterial when clearcoat, sheen, transmission, or thin-surface response is observed; otherwise use MeshStandardMaterial-compatible PBR channels.", "Generate albedo, roughness, height/normal, and AO independently; never alias albedo into roughness.", "Use normal/bump/displacement only when they map to observed surface relief.", "Use displacement geometry when the observed relief changes the close-up silhouette; texture-only relief is insufficient there."], "notes": "Dark angular rock visible through the transparent water section.", "referencePbr": {"usable": true, "confidence": 0.86, "source": "single-image reference extraction; inference only", "maps": {"albedo": {"path": "E:\\wk的缓存\\2026-11-28-19-51-51\\.img2threejs\\material-evidence\\reef\\reef_albedo.png", "channel": "albedo"}, "roughness": {"path": "E:\\wk的缓存\\2026-11-28-19-51-51\\.img2threejs\\material-evidence\\reef\\reef_roughness.png", "channel": "roughness"}, "height": {"path": "E:\\wk的缓存\\2026-11-28-19-51-51\\.img2threejs\\material-evidence\\reef\\reef_height.png", "channel": "height"}, "normal": {"path": "E:\\wk的缓存\\2026-11-28-19-51-51\\.img2threejs\\material-evidence\\reef\\reef_normal.png", "channel": "normal"}, "ao": {"path": "E:\\wk的缓存\\2026-11-28-19-51-51\\.img2threejs\\material-evidence\\reef\\reef_ao.png", "channel": "ao"}}}},
    options
  );

  const nodes: Record<string, THREE.Object3D> = { root };
  const meshes: Record<string, THREE.Mesh> = {};
  const sockets: Record<string, THREE.Object3D> = {};
  const colliders: Record<string, unknown> = {};
  const destructionGroups: Record<string, THREE.Object3D[]> = {};

  const endpoint_root_0 = makeAttachmentEndpoint(null);
  const node_root_0 = new THREE.Group();
  node_root_0.name = "Volcanic Island Diorama__pivot";
  node_root_0.scale.set(1, 1, 1);
  if (endpoint_root_0) {
    node_root_0.position.copy(endpoint_root_0.start);
    node_root_0.rotation.set(0.0, 0.0, 0.0);
  } else {
    node_root_0.position.set(0.0, 0.0, 0.0);
    node_root_0.rotation.set(0.0, 0.0, 0.0);
  }
  node_root_0.userData.sculptComponent = {"id": "root", "name": "Volcanic Island Diorama", "level": "macro", "role": "body", "importance": 1.0, "confidence": 0.9, "primitive": "box", "topologyClass": "assembled-solid", "topologyRationale": "Procedural geometry chosen to preserve the observed three-dimensional form and readable cross-section.", "geometryDescriptor": {"topologyIntent": "real-time procedural geometry with deterministic seeded variation", "edgeTreatment": {"type": "none", "bevelRadius": 0.0, "segments": 1}, "deformationStack": [], "uvStrategy": "generated procedural coordinates", "normalStrategy": "computed vertex normals with flat faceting where observed"}, "parent": null, "attachment": null, "dimensions": {"width": 10.1, "height": 5.8, "depth": 10.1, "units": "world", "confidence": 0.9}, "transform": {"position": [0, 0, 0], "rotation": [0, 0, 0], "scale": [1, 1, 1]}, "actionProfile": {"animationRole": "root", "pivot": {"mode": "center", "localPosition": [0, 0, 0], "axis": [0, 1, 0], "confidence": 0.5}, "transformChannels": {"translate": true, "rotate": true, "scale": true, "bend": false, "twist": false, "detach": false, "visibility": true, "materialState": true}, "sockets": [], "collider": {"type": "box", "offset": [0, 0, 0], "scale": [10.1, 5.8, 10.1], "isTrigger": false, "notes": "Replace with sphere/capsule/compound proxy when the object shape demands it."}, "constraints": [], "destruction": {"breakable": false, "fractureGroup": "root", "seamRefs": [], "detachableFragments": [], "breakImpulse": 0.0, "debrisMaterial": "base"}}, "material": "basalt", "materialLayers": ["basalt"], "deformations": [], "joints": [], "seams": [], "localFeatures": [{"id": "complete-specimen", "kind": "contour", "description": "One continuous island and square water slice."}], "surfaceDetail": {"macroRoughness": 0.82, "microRoughness": 0.94, "bumpAmplitude": 0.08, "normalPattern": "independent procedural stone or sand grain", "displacementPattern": "none", "occlusionPattern": "cavity darkening in crater, shelves, and column contacts", "edgeWearPattern": "warm oxidation on upward and light-facing facets", "notes": "Surface variation remains subordinate to silhouette readability."}, "evidenceRefs": ["front", "right", "top"], "details": [], "fidelityTier": "production", "colorMaterialRecipe": {"dominantAlbedo": "rgba(74, 69, 61, 1)", "secondaryAlbedo": "rgba(74, 69, 61, 1)", "materialClass": "stone", "materialClassConfidence": 0.9, "evidenceRefs": ["front", "right", "top"]}};
  node_root_0.userData.actionProfile = {"animationRole": "root", "pivot": {"mode": "center", "localPosition": [0, 0, 0], "axis": [0, 1, 0], "confidence": 0.5}, "transformChannels": {"translate": true, "rotate": true, "scale": true, "bend": false, "twist": false, "detach": false, "visibility": true, "materialState": true}, "sockets": [], "collider": {"type": "box", "offset": [0, 0, 0], "scale": [10.1, 5.8, 10.1], "isTrigger": false, "notes": "Replace with sphere/capsule/compound proxy when the object shape demands it."}, "constraints": [], "destruction": {"breakable": false, "fractureGroup": "root", "seamRefs": [], "detachableFragments": [], "breakImpulse": 0.0, "debrisMaterial": "base"}};
  (nodes["root"] ?? root).add(node_root_0);
  nodes["root"] = node_root_0;
  const mesh_root_0Geometry = endpoint_root_0
    ? new THREE.CylinderGeometry(endpoint_root_0.endRadius, endpoint_root_0.baseRadius, endpoint_root_0.length, 32, 12)
    : new THREE.BoxGeometry(1, 1, 1, 12, 12, 12);
  if (!endpoint_root_0) {
    mesh_root_0Geometry.scale(1.0, 1.0, 1.0);
  }
  const mesh_root_0 = new THREE.Mesh(
    mesh_root_0Geometry,
    materialMap["basalt"] ?? new THREE.MeshStandardMaterial({ color: 0x888888 })
  );
  mesh_root_0.name = "Volcanic Island Diorama";
  if (endpoint_root_0) {
    mesh_root_0.position.copy(endpoint_root_0.midpoint);
    mesh_root_0.quaternion.copy(endpoint_root_0.quaternion);
  }
  mesh_root_0.castShadow = options.castShadow ?? true;
  mesh_root_0.receiveShadow = options.receiveShadow ?? true;
  mesh_root_0.userData.sculptComponent = {"id": "root", "name": "Volcanic Island Diorama", "level": "macro", "role": "body", "importance": 1.0, "confidence": 0.9, "primitive": "box", "topologyClass": "assembled-solid", "topologyRationale": "Procedural geometry chosen to preserve the observed three-dimensional form and readable cross-section.", "geometryDescriptor": {"topologyIntent": "real-time procedural geometry with deterministic seeded variation", "edgeTreatment": {"type": "none", "bevelRadius": 0.0, "segments": 1}, "deformationStack": [], "uvStrategy": "generated procedural coordinates", "normalStrategy": "computed vertex normals with flat faceting where observed"}, "parent": null, "attachment": null, "dimensions": {"width": 10.1, "height": 5.8, "depth": 10.1, "units": "world", "confidence": 0.9}, "transform": {"position": [0, 0, 0], "rotation": [0, 0, 0], "scale": [1, 1, 1]}, "actionProfile": {"animationRole": "root", "pivot": {"mode": "center", "localPosition": [0, 0, 0], "axis": [0, 1, 0], "confidence": 0.5}, "transformChannels": {"translate": true, "rotate": true, "scale": true, "bend": false, "twist": false, "detach": false, "visibility": true, "materialState": true}, "sockets": [], "collider": {"type": "box", "offset": [0, 0, 0], "scale": [10.1, 5.8, 10.1], "isTrigger": false, "notes": "Replace with sphere/capsule/compound proxy when the object shape demands it."}, "constraints": [], "destruction": {"breakable": false, "fractureGroup": "root", "seamRefs": [], "detachableFragments": [], "breakImpulse": 0.0, "debrisMaterial": "base"}}, "material": "basalt", "materialLayers": ["basalt"], "deformations": [], "joints": [], "seams": [], "localFeatures": [{"id": "complete-specimen", "kind": "contour", "description": "One continuous island and square water slice."}], "surfaceDetail": {"macroRoughness": 0.82, "microRoughness": 0.94, "bumpAmplitude": 0.08, "normalPattern": "independent procedural stone or sand grain", "displacementPattern": "none", "occlusionPattern": "cavity darkening in crater, shelves, and column contacts", "edgeWearPattern": "warm oxidation on upward and light-facing facets", "notes": "Surface variation remains subordinate to silhouette readability."}, "evidenceRefs": ["front", "right", "top"], "details": [], "fidelityTier": "production", "colorMaterialRecipe": {"dominantAlbedo": "rgba(74, 69, 61, 1)", "secondaryAlbedo": "rgba(74, 69, 61, 1)", "materialClass": "stone", "materialClassConfidence": 0.9, "evidenceRefs": ["front", "right", "top"]}};
  node_root_0.add(mesh_root_0);
  meshes["root"] = mesh_root_0;
  colliders["root"] = {"type": "box", "offset": [0, 0, 0], "scale": [10.1, 5.8, 10.1], "isTrigger": false, "notes": "Replace with sphere/capsule/compound proxy when the object shape demands it."};
  destructionGroups["root"] ??= [];
  destructionGroups["root"].push(node_root_0);

  const endpoint_island_terrain_1 = makeAttachmentEndpoint(null);
  const node_island_terrain_1 = new THREE.Group();
  node_island_terrain_1.name = "Continuous volcanic island and seabed heightfield__pivot";
  node_island_terrain_1.scale.set(1, 1, 1);
  if (endpoint_island_terrain_1) {
    node_island_terrain_1.position.copy(endpoint_island_terrain_1.start);
    node_island_terrain_1.rotation.set(0.0, 0.0, 0.0);
  } else {
    node_island_terrain_1.position.set(0.0, -0.2, 0.0);
    node_island_terrain_1.rotation.set(0.0, 0.0, 0.0);
  }
  node_island_terrain_1.userData.sculptComponent = {"id": "island-terrain", "name": "Continuous volcanic island and seabed heightfield", "level": "macro", "role": "body", "importance": 1.0, "confidence": 0.9, "primitive": "extrude", "topologyClass": "continuous-sculpt", "topologyRationale": "Procedural geometry chosen to preserve the observed three-dimensional form and readable cross-section.", "geometryDescriptor": {"topologyIntent": "real-time procedural geometry with deterministic seeded variation", "edgeTreatment": {"type": "none", "bevelRadius": 0.0, "segments": 1}, "deformationStack": [], "uvStrategy": "generated procedural coordinates", "normalStrategy": "computed vertex normals with flat faceting where observed"}, "parent": "root", "attachment": null, "dimensions": {"width": 7.2, "height": 5.2, "depth": 6.7, "units": "world", "confidence": 0.9}, "transform": {"position": [0, -0.2, 0], "rotation": [0, 0, 0], "scale": [1, 1, 1]}, "actionProfile": {"animationRole": "static-part", "pivot": {"mode": "center", "localPosition": [0, -0.2, 0], "axis": [0, 1, 0], "confidence": 0.5}, "transformChannels": {"translate": true, "rotate": true, "scale": true, "bend": false, "twist": false, "detach": false, "visibility": true, "materialState": true}, "sockets": [], "collider": {"type": "box", "offset": [0, 0, 0], "scale": [7.2, 5.2, 6.7], "isTrigger": false, "notes": "Replace with sphere/capsule/compound proxy when the object shape demands it."}, "constraints": [], "destruction": {"breakable": false, "fractureGroup": "root", "seamRefs": [], "detachableFragments": [], "breakImpulse": 0.0, "debrisMaterial": "base"}}, "material": "basalt", "materialLayers": ["basalt"], "deformations": [], "joints": [], "seams": [], "localFeatures": [{"id": "rock-shelves", "kind": "ridge", "description": "Disconnected contour shelves with irregular angular edges."}, {"id": "radial-ridges", "kind": "ridge", "description": "Radial raised ridges descend from the crater."}, {"id": "fracture-facets", "kind": "chip", "description": "Faceted basalt planes with warm oxidized highlights."}], "surfaceDetail": {"macroRoughness": 0.82, "microRoughness": 0.94, "bumpAmplitude": 0.08, "normalPattern": "independent procedural stone or sand grain", "displacementPattern": "terrain-height-field", "occlusionPattern": "cavity darkening in crater, shelves, and column contacts", "edgeWearPattern": "warm oxidation on upward and light-facing facets", "notes": "Surface variation remains subordinate to silhouette readability."}, "evidenceRefs": ["front", "right", "top"], "details": [], "fidelityTier": "production", "colorMaterialRecipe": {"dominantAlbedo": "rgba(74, 69, 61, 1)", "secondaryAlbedo": "rgba(74, 69, 61, 1)", "materialClass": "stone", "materialClassConfidence": 0.9, "evidenceRefs": ["front", "right", "top"]}};
  node_island_terrain_1.userData.actionProfile = {"animationRole": "static-part", "pivot": {"mode": "center", "localPosition": [0, -0.2, 0], "axis": [0, 1, 0], "confidence": 0.5}, "transformChannels": {"translate": true, "rotate": true, "scale": true, "bend": false, "twist": false, "detach": false, "visibility": true, "materialState": true}, "sockets": [], "collider": {"type": "box", "offset": [0, 0, 0], "scale": [7.2, 5.2, 6.7], "isTrigger": false, "notes": "Replace with sphere/capsule/compound proxy when the object shape demands it."}, "constraints": [], "destruction": {"breakable": false, "fractureGroup": "root", "seamRefs": [], "detachableFragments": [], "breakImpulse": 0.0, "debrisMaterial": "base"}};
  (nodes["root"] ?? root).add(node_island_terrain_1);
  nodes["island-terrain"] = node_island_terrain_1;
  const mesh_island_terrain_1Geometry = endpoint_island_terrain_1
    ? new THREE.CylinderGeometry(endpoint_island_terrain_1.endRadius, endpoint_island_terrain_1.baseRadius, endpoint_island_terrain_1.length, 32, 12)
    : buildExtrudeGeometry({"points": [[-0.3, -0.3], [0.3, -0.3], [0.3, 0.3], [-0.3, 0.3]], "depth": 0.1});
  if (!endpoint_island_terrain_1) {
    mesh_island_terrain_1Geometry.scale(1.0, 1.0, 1.0);
  }
  const mesh_island_terrain_1 = new THREE.Mesh(
    mesh_island_terrain_1Geometry,
    materialMap["basalt"] ?? new THREE.MeshStandardMaterial({ color: 0x888888 })
  );
  mesh_island_terrain_1.name = "Continuous volcanic island and seabed heightfield";
  if (endpoint_island_terrain_1) {
    mesh_island_terrain_1.position.copy(endpoint_island_terrain_1.midpoint);
    mesh_island_terrain_1.quaternion.copy(endpoint_island_terrain_1.quaternion);
  }
  mesh_island_terrain_1.castShadow = options.castShadow ?? true;
  mesh_island_terrain_1.receiveShadow = options.receiveShadow ?? true;
  mesh_island_terrain_1.userData.sculptComponent = {"id": "island-terrain", "name": "Continuous volcanic island and seabed heightfield", "level": "macro", "role": "body", "importance": 1.0, "confidence": 0.9, "primitive": "extrude", "topologyClass": "continuous-sculpt", "topologyRationale": "Procedural geometry chosen to preserve the observed three-dimensional form and readable cross-section.", "geometryDescriptor": {"topologyIntent": "real-time procedural geometry with deterministic seeded variation", "edgeTreatment": {"type": "none", "bevelRadius": 0.0, "segments": 1}, "deformationStack": [], "uvStrategy": "generated procedural coordinates", "normalStrategy": "computed vertex normals with flat faceting where observed"}, "parent": "root", "attachment": null, "dimensions": {"width": 7.2, "height": 5.2, "depth": 6.7, "units": "world", "confidence": 0.9}, "transform": {"position": [0, -0.2, 0], "rotation": [0, 0, 0], "scale": [1, 1, 1]}, "actionProfile": {"animationRole": "static-part", "pivot": {"mode": "center", "localPosition": [0, -0.2, 0], "axis": [0, 1, 0], "confidence": 0.5}, "transformChannels": {"translate": true, "rotate": true, "scale": true, "bend": false, "twist": false, "detach": false, "visibility": true, "materialState": true}, "sockets": [], "collider": {"type": "box", "offset": [0, 0, 0], "scale": [7.2, 5.2, 6.7], "isTrigger": false, "notes": "Replace with sphere/capsule/compound proxy when the object shape demands it."}, "constraints": [], "destruction": {"breakable": false, "fractureGroup": "root", "seamRefs": [], "detachableFragments": [], "breakImpulse": 0.0, "debrisMaterial": "base"}}, "material": "basalt", "materialLayers": ["basalt"], "deformations": [], "joints": [], "seams": [], "localFeatures": [{"id": "rock-shelves", "kind": "ridge", "description": "Disconnected contour shelves with irregular angular edges."}, {"id": "radial-ridges", "kind": "ridge", "description": "Radial raised ridges descend from the crater."}, {"id": "fracture-facets", "kind": "chip", "description": "Faceted basalt planes with warm oxidized highlights."}], "surfaceDetail": {"macroRoughness": 0.82, "microRoughness": 0.94, "bumpAmplitude": 0.08, "normalPattern": "independent procedural stone or sand grain", "displacementPattern": "terrain-height-field", "occlusionPattern": "cavity darkening in crater, shelves, and column contacts", "edgeWearPattern": "warm oxidation on upward and light-facing facets", "notes": "Surface variation remains subordinate to silhouette readability."}, "evidenceRefs": ["front", "right", "top"], "details": [], "fidelityTier": "production", "colorMaterialRecipe": {"dominantAlbedo": "rgba(74, 69, 61, 1)", "secondaryAlbedo": "rgba(74, 69, 61, 1)", "materialClass": "stone", "materialClassConfidence": 0.9, "evidenceRefs": ["front", "right", "top"]}};
  node_island_terrain_1.add(mesh_island_terrain_1);
  meshes["island-terrain"] = mesh_island_terrain_1;
  colliders["island-terrain"] = {"type": "box", "offset": [0, 0, 0], "scale": [7.2, 5.2, 6.7], "isTrigger": false, "notes": "Replace with sphere/capsule/compound proxy when the object shape demands it."};
  destructionGroups["root"] ??= [];
  destructionGroups["root"].push(node_island_terrain_1);

  const endpoint_seabed_2 = makeAttachmentEndpoint(null);
  const node_seabed_2 = new THREE.Group();
  node_seabed_2.name = "Sand bed and submerged caustics__pivot";
  node_seabed_2.scale.set(1, 1, 1);
  if (endpoint_seabed_2) {
    node_seabed_2.position.copy(endpoint_seabed_2.start);
    node_seabed_2.rotation.set(0.0, 0.0, 0.0);
  } else {
    node_seabed_2.position.set(0.0, -1.76, 0.0);
    node_seabed_2.rotation.set(0.0, 0.0, 0.0);
  }
  node_seabed_2.userData.sculptComponent = {"id": "seabed", "name": "Sand bed and submerged caustics", "level": "macro", "role": "body", "importance": 1.0, "confidence": 0.9, "primitive": "box", "topologyClass": "assembled-solid", "topologyRationale": "Procedural geometry chosen to preserve the observed three-dimensional form and readable cross-section.", "geometryDescriptor": {"topologyIntent": "real-time procedural geometry with deterministic seeded variation", "edgeTreatment": {"type": "none", "bevelRadius": 0.0, "segments": 1}, "deformationStack": [], "uvStrategy": "generated procedural coordinates", "normalStrategy": "computed vertex normals with flat faceting where observed"}, "parent": "root", "attachment": null, "dimensions": {"width": 10, "height": 0.28, "depth": 10, "units": "world", "confidence": 0.9}, "transform": {"position": [0, -1.76, 0], "rotation": [0, 0, 0], "scale": [1, 1, 1]}, "actionProfile": {"animationRole": "static-part", "pivot": {"mode": "center", "localPosition": [0, -1.76, 0], "axis": [0, 1, 0], "confidence": 0.5}, "transformChannels": {"translate": true, "rotate": true, "scale": true, "bend": false, "twist": false, "detach": false, "visibility": true, "materialState": true}, "sockets": [], "collider": {"type": "box", "offset": [0, 0, 0], "scale": [10, 0.28, 10], "isTrigger": false, "notes": "Replace with sphere/capsule/compound proxy when the object shape demands it."}, "constraints": [], "destruction": {"breakable": false, "fractureGroup": "root", "seamRefs": [], "detachableFragments": [], "breakImpulse": 0.0, "debrisMaterial": "base"}}, "material": "sand", "materialLayers": ["sand"], "deformations": [], "joints": [], "seams": [], "localFeatures": [{"id": "sand-ripples", "kind": "linework", "description": "Fine low-amplitude sand ripples."}, {"id": "caustic-lines", "kind": "linework", "description": "Animated pale caustic network below the waterline."}, {"id": "embedded-pebbles", "kind": "contour", "description": "Small scattered pebbles embedded in the sand."}], "surfaceDetail": {"macroRoughness": 0.82, "microRoughness": 0.94, "bumpAmplitude": 0.08, "normalPattern": "independent procedural stone or sand grain", "displacementPattern": "none", "occlusionPattern": "cavity darkening in crater, shelves, and column contacts", "edgeWearPattern": "warm oxidation on upward and light-facing facets", "notes": "Surface variation remains subordinate to silhouette readability."}, "evidenceRefs": ["front", "right", "top"], "details": [], "fidelityTier": "production", "colorMaterialRecipe": {"dominantAlbedo": "rgba(215, 197, 156, 1)", "secondaryAlbedo": "rgba(215, 197, 156, 1)", "materialClass": "stone", "materialClassConfidence": 0.9, "evidenceRefs": ["front", "right", "top"]}};
  node_seabed_2.userData.actionProfile = {"animationRole": "static-part", "pivot": {"mode": "center", "localPosition": [0, -1.76, 0], "axis": [0, 1, 0], "confidence": 0.5}, "transformChannels": {"translate": true, "rotate": true, "scale": true, "bend": false, "twist": false, "detach": false, "visibility": true, "materialState": true}, "sockets": [], "collider": {"type": "box", "offset": [0, 0, 0], "scale": [10, 0.28, 10], "isTrigger": false, "notes": "Replace with sphere/capsule/compound proxy when the object shape demands it."}, "constraints": [], "destruction": {"breakable": false, "fractureGroup": "root", "seamRefs": [], "detachableFragments": [], "breakImpulse": 0.0, "debrisMaterial": "base"}};
  (nodes["root"] ?? root).add(node_seabed_2);
  nodes["seabed"] = node_seabed_2;
  const mesh_seabed_2Geometry = endpoint_seabed_2
    ? new THREE.CylinderGeometry(endpoint_seabed_2.endRadius, endpoint_seabed_2.baseRadius, endpoint_seabed_2.length, 32, 12)
    : new THREE.BoxGeometry(1, 1, 1, 12, 12, 12);
  if (!endpoint_seabed_2) {
    mesh_seabed_2Geometry.scale(1.0, 1.0, 1.0);
  }
  const mesh_seabed_2 = new THREE.Mesh(
    mesh_seabed_2Geometry,
    materialMap["sand"] ?? new THREE.MeshStandardMaterial({ color: 0x888888 })
  );
  mesh_seabed_2.name = "Sand bed and submerged caustics";
  if (endpoint_seabed_2) {
    mesh_seabed_2.position.copy(endpoint_seabed_2.midpoint);
    mesh_seabed_2.quaternion.copy(endpoint_seabed_2.quaternion);
  }
  mesh_seabed_2.castShadow = options.castShadow ?? true;
  mesh_seabed_2.receiveShadow = options.receiveShadow ?? true;
  mesh_seabed_2.userData.sculptComponent = {"id": "seabed", "name": "Sand bed and submerged caustics", "level": "macro", "role": "body", "importance": 1.0, "confidence": 0.9, "primitive": "box", "topologyClass": "assembled-solid", "topologyRationale": "Procedural geometry chosen to preserve the observed three-dimensional form and readable cross-section.", "geometryDescriptor": {"topologyIntent": "real-time procedural geometry with deterministic seeded variation", "edgeTreatment": {"type": "none", "bevelRadius": 0.0, "segments": 1}, "deformationStack": [], "uvStrategy": "generated procedural coordinates", "normalStrategy": "computed vertex normals with flat faceting where observed"}, "parent": "root", "attachment": null, "dimensions": {"width": 10, "height": 0.28, "depth": 10, "units": "world", "confidence": 0.9}, "transform": {"position": [0, -1.76, 0], "rotation": [0, 0, 0], "scale": [1, 1, 1]}, "actionProfile": {"animationRole": "static-part", "pivot": {"mode": "center", "localPosition": [0, -1.76, 0], "axis": [0, 1, 0], "confidence": 0.5}, "transformChannels": {"translate": true, "rotate": true, "scale": true, "bend": false, "twist": false, "detach": false, "visibility": true, "materialState": true}, "sockets": [], "collider": {"type": "box", "offset": [0, 0, 0], "scale": [10, 0.28, 10], "isTrigger": false, "notes": "Replace with sphere/capsule/compound proxy when the object shape demands it."}, "constraints": [], "destruction": {"breakable": false, "fractureGroup": "root", "seamRefs": [], "detachableFragments": [], "breakImpulse": 0.0, "debrisMaterial": "base"}}, "material": "sand", "materialLayers": ["sand"], "deformations": [], "joints": [], "seams": [], "localFeatures": [{"id": "sand-ripples", "kind": "linework", "description": "Fine low-amplitude sand ripples."}, {"id": "caustic-lines", "kind": "linework", "description": "Animated pale caustic network below the waterline."}, {"id": "embedded-pebbles", "kind": "contour", "description": "Small scattered pebbles embedded in the sand."}], "surfaceDetail": {"macroRoughness": 0.82, "microRoughness": 0.94, "bumpAmplitude": 0.08, "normalPattern": "independent procedural stone or sand grain", "displacementPattern": "none", "occlusionPattern": "cavity darkening in crater, shelves, and column contacts", "edgeWearPattern": "warm oxidation on upward and light-facing facets", "notes": "Surface variation remains subordinate to silhouette readability."}, "evidenceRefs": ["front", "right", "top"], "details": [], "fidelityTier": "production", "colorMaterialRecipe": {"dominantAlbedo": "rgba(215, 197, 156, 1)", "secondaryAlbedo": "rgba(215, 197, 156, 1)", "materialClass": "stone", "materialClassConfidence": 0.9, "evidenceRefs": ["front", "right", "top"]}};
  node_seabed_2.add(mesh_seabed_2);
  meshes["seabed"] = mesh_seabed_2;
  colliders["seabed"] = {"type": "box", "offset": [0, 0, 0], "scale": [10, 0.28, 10], "isTrigger": false, "notes": "Replace with sphere/capsule/compound proxy when the object shape demands it."};
  destructionGroups["root"] ??= [];
  destructionGroups["root"].push(node_seabed_2);

  const endpoint_water_volume_3 = makeAttachmentEndpoint(null);
  const node_water_volume_3 = new THREE.Group();
  node_water_volume_3.name = "Square transparent water slice__pivot";
  node_water_volume_3.scale.set(1, 1, 1);
  if (endpoint_water_volume_3) {
    node_water_volume_3.position.copy(endpoint_water_volume_3.start);
    node_water_volume_3.rotation.set(0.0, 0.0, 0.0);
  } else {
    node_water_volume_3.position.set(0.0, -0.95, 0.0);
    node_water_volume_3.rotation.set(0.0, 0.0, 0.0);
  }
  node_water_volume_3.userData.sculptComponent = {"id": "water-volume", "name": "Square transparent water slice", "level": "macro", "role": "body", "importance": 1.0, "confidence": 0.9, "primitive": "box", "topologyClass": "assembled-solid", "topologyRationale": "Procedural geometry chosen to preserve the observed three-dimensional form and readable cross-section.", "geometryDescriptor": {"topologyIntent": "real-time procedural geometry with deterministic seeded variation", "edgeTreatment": {"type": "none", "bevelRadius": 0.0, "segments": 1}, "deformationStack": [], "uvStrategy": "generated procedural coordinates", "normalStrategy": "computed vertex normals with flat faceting where observed"}, "parent": "root", "attachment": null, "dimensions": {"width": 10, "height": 1.9, "depth": 10, "units": "world", "confidence": 0.9}, "transform": {"position": [0, -0.95, 0], "rotation": [0, 0, 0], "scale": [1, 1, 1]}, "actionProfile": {"animationRole": "static-part", "pivot": {"mode": "center", "localPosition": [0, -0.95, 0], "axis": [0, 1, 0], "confidence": 0.5}, "transformChannels": {"translate": true, "rotate": true, "scale": true, "bend": false, "twist": false, "detach": false, "visibility": true, "materialState": true}, "sockets": [], "collider": {"type": "box", "offset": [0, 0, 0], "scale": [10, 1.9, 10], "isTrigger": false, "notes": "Replace with sphere/capsule/compound proxy when the object shape demands it."}, "constraints": [], "destruction": {"breakable": false, "fractureGroup": "root", "seamRefs": [], "detachableFragments": [], "breakImpulse": 0.0, "debrisMaterial": "base"}}, "material": "water", "materialLayers": ["water"], "deformations": [], "joints": [], "seams": [], "localFeatures": [{"id": "shared-waterline", "kind": "seam", "description": "Top surface and four sidewalls meet exactly at y=0."}, {"id": "depth-gradient", "kind": "contour", "description": "Nearly transparent shallow shore to deeper teal outer water."}, {"id": "bright-rim", "kind": "gloss", "description": "Fine bright line along the upper water edges."}], "surfaceDetail": {"macroRoughness": 0.82, "microRoughness": 0.94, "bumpAmplitude": 0.08, "normalPattern": "independent procedural stone or sand grain", "displacementPattern": "none", "occlusionPattern": "cavity darkening in crater, shelves, and column contacts", "edgeWearPattern": "warm oxidation on upward and light-facing facets", "notes": "Surface variation remains subordinate to silhouette readability."}, "evidenceRefs": ["front", "right", "top"], "details": [], "fidelityTier": "production", "colorMaterialRecipe": {"dominantAlbedo": "rgba(99, 189, 181, 1)", "secondaryAlbedo": "rgba(99, 189, 181, 1)", "materialClass": "glass", "materialClassConfidence": 0.9, "evidenceRefs": ["front", "right", "top"]}};
  node_water_volume_3.userData.actionProfile = {"animationRole": "static-part", "pivot": {"mode": "center", "localPosition": [0, -0.95, 0], "axis": [0, 1, 0], "confidence": 0.5}, "transformChannels": {"translate": true, "rotate": true, "scale": true, "bend": false, "twist": false, "detach": false, "visibility": true, "materialState": true}, "sockets": [], "collider": {"type": "box", "offset": [0, 0, 0], "scale": [10, 1.9, 10], "isTrigger": false, "notes": "Replace with sphere/capsule/compound proxy when the object shape demands it."}, "constraints": [], "destruction": {"breakable": false, "fractureGroup": "root", "seamRefs": [], "detachableFragments": [], "breakImpulse": 0.0, "debrisMaterial": "base"}};
  (nodes["root"] ?? root).add(node_water_volume_3);
  nodes["water-volume"] = node_water_volume_3;
  const mesh_water_volume_3Geometry = endpoint_water_volume_3
    ? new THREE.CylinderGeometry(endpoint_water_volume_3.endRadius, endpoint_water_volume_3.baseRadius, endpoint_water_volume_3.length, 32, 12)
    : new THREE.BoxGeometry(1, 1, 1, 12, 12, 12);
  if (!endpoint_water_volume_3) {
    mesh_water_volume_3Geometry.scale(1.0, 1.0, 1.0);
  }
  const mesh_water_volume_3 = new THREE.Mesh(
    mesh_water_volume_3Geometry,
    materialMap["water"] ?? new THREE.MeshStandardMaterial({ color: 0x888888 })
  );
  mesh_water_volume_3.name = "Square transparent water slice";
  if (endpoint_water_volume_3) {
    mesh_water_volume_3.position.copy(endpoint_water_volume_3.midpoint);
    mesh_water_volume_3.quaternion.copy(endpoint_water_volume_3.quaternion);
  }
  mesh_water_volume_3.castShadow = options.castShadow ?? true;
  mesh_water_volume_3.receiveShadow = options.receiveShadow ?? true;
  mesh_water_volume_3.userData.sculptComponent = {"id": "water-volume", "name": "Square transparent water slice", "level": "macro", "role": "body", "importance": 1.0, "confidence": 0.9, "primitive": "box", "topologyClass": "assembled-solid", "topologyRationale": "Procedural geometry chosen to preserve the observed three-dimensional form and readable cross-section.", "geometryDescriptor": {"topologyIntent": "real-time procedural geometry with deterministic seeded variation", "edgeTreatment": {"type": "none", "bevelRadius": 0.0, "segments": 1}, "deformationStack": [], "uvStrategy": "generated procedural coordinates", "normalStrategy": "computed vertex normals with flat faceting where observed"}, "parent": "root", "attachment": null, "dimensions": {"width": 10, "height": 1.9, "depth": 10, "units": "world", "confidence": 0.9}, "transform": {"position": [0, -0.95, 0], "rotation": [0, 0, 0], "scale": [1, 1, 1]}, "actionProfile": {"animationRole": "static-part", "pivot": {"mode": "center", "localPosition": [0, -0.95, 0], "axis": [0, 1, 0], "confidence": 0.5}, "transformChannels": {"translate": true, "rotate": true, "scale": true, "bend": false, "twist": false, "detach": false, "visibility": true, "materialState": true}, "sockets": [], "collider": {"type": "box", "offset": [0, 0, 0], "scale": [10, 1.9, 10], "isTrigger": false, "notes": "Replace with sphere/capsule/compound proxy when the object shape demands it."}, "constraints": [], "destruction": {"breakable": false, "fractureGroup": "root", "seamRefs": [], "detachableFragments": [], "breakImpulse": 0.0, "debrisMaterial": "base"}}, "material": "water", "materialLayers": ["water"], "deformations": [], "joints": [], "seams": [], "localFeatures": [{"id": "shared-waterline", "kind": "seam", "description": "Top surface and four sidewalls meet exactly at y=0."}, {"id": "depth-gradient", "kind": "contour", "description": "Nearly transparent shallow shore to deeper teal outer water."}, {"id": "bright-rim", "kind": "gloss", "description": "Fine bright line along the upper water edges."}], "surfaceDetail": {"macroRoughness": 0.82, "microRoughness": 0.94, "bumpAmplitude": 0.08, "normalPattern": "independent procedural stone or sand grain", "displacementPattern": "none", "occlusionPattern": "cavity darkening in crater, shelves, and column contacts", "edgeWearPattern": "warm oxidation on upward and light-facing facets", "notes": "Surface variation remains subordinate to silhouette readability."}, "evidenceRefs": ["front", "right", "top"], "details": [], "fidelityTier": "production", "colorMaterialRecipe": {"dominantAlbedo": "rgba(99, 189, 181, 1)", "secondaryAlbedo": "rgba(99, 189, 181, 1)", "materialClass": "glass", "materialClassConfidence": 0.9, "evidenceRefs": ["front", "right", "top"]}};
  node_water_volume_3.add(mesh_water_volume_3);
  meshes["water-volume"] = mesh_water_volume_3;
  colliders["water-volume"] = {"type": "box", "offset": [0, 0, 0], "scale": [10, 1.9, 10], "isTrigger": false, "notes": "Replace with sphere/capsule/compound proxy when the object shape demands it."};
  destructionGroups["root"] ??= [];
  destructionGroups["root"].push(node_water_volume_3);

  const endpoint_crater_bowl_4 = makeAttachmentEndpoint(null);
  const node_crater_bowl_4 = new THREE.Group();
  node_crater_bowl_4.name = "Deep crater bowl and fractured rim__pivot";
  node_crater_bowl_4.scale.set(1, 1, 1);
  if (endpoint_crater_bowl_4) {
    node_crater_bowl_4.position.copy(endpoint_crater_bowl_4.start);
    node_crater_bowl_4.rotation.set(0.0, 0.0, 0.0);
  } else {
    node_crater_bowl_4.position.set(-0.58, 2.75, -0.56);
    node_crater_bowl_4.rotation.set(0.0, 0.0, 0.0);
  }
  node_crater_bowl_4.userData.sculptComponent = {"id": "crater-bowl", "name": "Deep crater bowl and fractured rim", "level": "meso", "role": "bowl", "importance": 0.8, "confidence": 0.9, "primitive": "lathe", "topologyClass": "continuous-sculpt", "topologyRationale": "Procedural geometry chosen to preserve the observed three-dimensional form and readable cross-section.", "geometryDescriptor": {"topologyIntent": "real-time procedural geometry with deterministic seeded variation", "edgeTreatment": {"type": "none", "bevelRadius": 0.0, "segments": 1}, "deformationStack": [], "uvStrategy": "generated procedural coordinates", "normalStrategy": "computed vertex normals with flat faceting where observed"}, "parent": "root", "attachment": null, "dimensions": {"width": 1.55, "height": 1.25, "depth": 1.55, "units": "world", "confidence": 0.9}, "transform": {"position": [-0.58, 2.75, -0.56], "rotation": [0, 0, 0], "scale": [1, 1, 1]}, "actionProfile": {"animationRole": "static-part", "pivot": {"mode": "center", "localPosition": [-0.58, 2.75, -0.56], "axis": [0, 1, 0], "confidence": 0.5}, "transformChannels": {"translate": true, "rotate": true, "scale": true, "bend": false, "twist": false, "detach": false, "visibility": true, "materialState": true}, "sockets": [], "collider": {"type": "box", "offset": [0, 0, 0], "scale": [1.55, 1.25, 1.55], "isTrigger": false, "notes": "Replace with sphere/capsule/compound proxy when the object shape demands it."}, "constraints": [], "destruction": {"breakable": false, "fractureGroup": "root", "seamRefs": [], "detachableFragments": [], "breakImpulse": 0.0, "debrisMaterial": "base"}}, "material": "basalt", "materialLayers": ["basalt"], "deformations": [], "joints": [], "seams": [], "localFeatures": [{"id": "broken-rim", "kind": "chip", "description": "High-low irregular rock rim."}, {"id": "inner-wall", "kind": "groove", "description": "Deep dark inner wall with radial fractures."}, {"id": "glow-cracks", "kind": "emissive", "description": "Local orange cracks brighten with pressure."}], "surfaceDetail": {"macroRoughness": 0.82, "microRoughness": 0.94, "bumpAmplitude": 0.08, "normalPattern": "independent procedural stone or sand grain", "displacementPattern": "none", "occlusionPattern": "cavity darkening in crater, shelves, and column contacts", "edgeWearPattern": "warm oxidation on upward and light-facing facets", "notes": "Surface variation remains subordinate to silhouette readability."}, "evidenceRefs": ["front", "right", "top"], "details": [], "fidelityTier": "production", "colorMaterialRecipe": {"dominantAlbedo": "rgba(74, 69, 61, 1)", "secondaryAlbedo": "rgba(74, 69, 61, 1)", "materialClass": "stone", "materialClassConfidence": 0.9, "evidenceRefs": ["front", "right", "top"]}};
  node_crater_bowl_4.userData.actionProfile = {"animationRole": "static-part", "pivot": {"mode": "center", "localPosition": [-0.58, 2.75, -0.56], "axis": [0, 1, 0], "confidence": 0.5}, "transformChannels": {"translate": true, "rotate": true, "scale": true, "bend": false, "twist": false, "detach": false, "visibility": true, "materialState": true}, "sockets": [], "collider": {"type": "box", "offset": [0, 0, 0], "scale": [1.55, 1.25, 1.55], "isTrigger": false, "notes": "Replace with sphere/capsule/compound proxy when the object shape demands it."}, "constraints": [], "destruction": {"breakable": false, "fractureGroup": "root", "seamRefs": [], "detachableFragments": [], "breakImpulse": 0.0, "debrisMaterial": "base"}};
  (nodes["root"] ?? root).add(node_crater_bowl_4);
  nodes["crater-bowl"] = node_crater_bowl_4;
  const mesh_crater_bowl_4Geometry = endpoint_crater_bowl_4
    ? new THREE.CylinderGeometry(endpoint_crater_bowl_4.endRadius, endpoint_crater_bowl_4.baseRadius, endpoint_crater_bowl_4.length, 32, 12)
    : buildLatheGeometry({"points": [[0.3, -0.5], [0.15, 0.0], [0.3, 0.5]], "segments": 24});
  if (!endpoint_crater_bowl_4) {
    mesh_crater_bowl_4Geometry.scale(1.0, 1.0, 1.0);
  }
  const mesh_crater_bowl_4 = new THREE.Mesh(
    mesh_crater_bowl_4Geometry,
    materialMap["basalt"] ?? new THREE.MeshStandardMaterial({ color: 0x888888 })
  );
  mesh_crater_bowl_4.name = "Deep crater bowl and fractured rim";
  if (endpoint_crater_bowl_4) {
    mesh_crater_bowl_4.position.copy(endpoint_crater_bowl_4.midpoint);
    mesh_crater_bowl_4.quaternion.copy(endpoint_crater_bowl_4.quaternion);
  }
  mesh_crater_bowl_4.castShadow = options.castShadow ?? true;
  mesh_crater_bowl_4.receiveShadow = options.receiveShadow ?? true;
  mesh_crater_bowl_4.userData.sculptComponent = {"id": "crater-bowl", "name": "Deep crater bowl and fractured rim", "level": "meso", "role": "bowl", "importance": 0.8, "confidence": 0.9, "primitive": "lathe", "topologyClass": "continuous-sculpt", "topologyRationale": "Procedural geometry chosen to preserve the observed three-dimensional form and readable cross-section.", "geometryDescriptor": {"topologyIntent": "real-time procedural geometry with deterministic seeded variation", "edgeTreatment": {"type": "none", "bevelRadius": 0.0, "segments": 1}, "deformationStack": [], "uvStrategy": "generated procedural coordinates", "normalStrategy": "computed vertex normals with flat faceting where observed"}, "parent": "root", "attachment": null, "dimensions": {"width": 1.55, "height": 1.25, "depth": 1.55, "units": "world", "confidence": 0.9}, "transform": {"position": [-0.58, 2.75, -0.56], "rotation": [0, 0, 0], "scale": [1, 1, 1]}, "actionProfile": {"animationRole": "static-part", "pivot": {"mode": "center", "localPosition": [-0.58, 2.75, -0.56], "axis": [0, 1, 0], "confidence": 0.5}, "transformChannels": {"translate": true, "rotate": true, "scale": true, "bend": false, "twist": false, "detach": false, "visibility": true, "materialState": true}, "sockets": [], "collider": {"type": "box", "offset": [0, 0, 0], "scale": [1.55, 1.25, 1.55], "isTrigger": false, "notes": "Replace with sphere/capsule/compound proxy when the object shape demands it."}, "constraints": [], "destruction": {"breakable": false, "fractureGroup": "root", "seamRefs": [], "detachableFragments": [], "breakImpulse": 0.0, "debrisMaterial": "base"}}, "material": "basalt", "materialLayers": ["basalt"], "deformations": [], "joints": [], "seams": [], "localFeatures": [{"id": "broken-rim", "kind": "chip", "description": "High-low irregular rock rim."}, {"id": "inner-wall", "kind": "groove", "description": "Deep dark inner wall with radial fractures."}, {"id": "glow-cracks", "kind": "emissive", "description": "Local orange cracks brighten with pressure."}], "surfaceDetail": {"macroRoughness": 0.82, "microRoughness": 0.94, "bumpAmplitude": 0.08, "normalPattern": "independent procedural stone or sand grain", "displacementPattern": "none", "occlusionPattern": "cavity darkening in crater, shelves, and column contacts", "edgeWearPattern": "warm oxidation on upward and light-facing facets", "notes": "Surface variation remains subordinate to silhouette readability."}, "evidenceRefs": ["front", "right", "top"], "details": [], "fidelityTier": "production", "colorMaterialRecipe": {"dominantAlbedo": "rgba(74, 69, 61, 1)", "secondaryAlbedo": "rgba(74, 69, 61, 1)", "materialClass": "stone", "materialClassConfidence": 0.9, "evidenceRefs": ["front", "right", "top"]}};
  node_crater_bowl_4.add(mesh_crater_bowl_4);
  meshes["crater-bowl"] = mesh_crater_bowl_4;
  colliders["crater-bowl"] = {"type": "box", "offset": [0, 0, 0], "scale": [1.55, 1.25, 1.55], "isTrigger": false, "notes": "Replace with sphere/capsule/compound proxy when the object shape demands it."};
  destructionGroups["root"] ??= [];
  destructionGroups["root"].push(node_crater_bowl_4);

  const endpoint_rock_shelves_5 = makeAttachmentEndpoint(null);
  const node_rock_shelves_5 = new THREE.Group();
  node_rock_shelves_5.name = "Disconnected contour rock shelves__pivot";
  node_rock_shelves_5.scale.set(1, 1, 1);
  if (endpoint_rock_shelves_5) {
    node_rock_shelves_5.position.copy(endpoint_rock_shelves_5.start);
    node_rock_shelves_5.rotation.set(0.0, 0.0, 0.0);
  } else {
    node_rock_shelves_5.position.set(0.0, 0.0, 0.0);
    node_rock_shelves_5.rotation.set(0.0, 0.0, 0.0);
  }
  node_rock_shelves_5.userData.sculptComponent = {"id": "rock-shelves", "name": "Disconnected contour rock shelves", "level": "meso", "role": "body", "importance": 0.8, "confidence": 0.9, "primitive": "instanced-cluster", "topologyClass": "assembled-solid", "topologyRationale": "Procedural geometry chosen to preserve the observed three-dimensional form and readable cross-section.", "geometryDescriptor": {"topologyIntent": "real-time procedural geometry with deterministic seeded variation", "edgeTreatment": {"type": "none", "bevelRadius": 0.0, "segments": 1}, "deformationStack": [], "uvStrategy": "generated procedural coordinates", "normalStrategy": "computed vertex normals with flat faceting where observed"}, "parent": "root", "attachment": null, "dimensions": {"width": 5.4, "height": 0.55, "depth": 4.8, "units": "world", "confidence": 0.9}, "transform": {"position": [0, 0, 0], "rotation": [0, 0, 0], "scale": [1, 1, 1]}, "actionProfile": {"animationRole": "static-part", "pivot": {"mode": "center", "localPosition": [0, 0, 0], "axis": [0, 1, 0], "confidence": 0.5}, "transformChannels": {"translate": true, "rotate": true, "scale": true, "bend": false, "twist": false, "detach": false, "visibility": true, "materialState": true}, "sockets": [], "collider": {"type": "box", "offset": [0, 0, 0], "scale": [5.4, 0.55, 4.8], "isTrigger": false, "notes": "Replace with sphere/capsule/compound proxy when the object shape demands it."}, "constraints": [], "destruction": {"breakable": false, "fractureGroup": "root", "seamRefs": [], "detachableFragments": [], "breakImpulse": 0.0, "debrisMaterial": "base"}}, "material": "basalt", "materialLayers": ["basalt"], "deformations": [], "joints": [], "seams": [], "localFeatures": [{"id": "shelf-arcs", "kind": "ridge", "description": "Flattened angular slabs form broken contour arcs."}], "surfaceDetail": {"macroRoughness": 0.82, "microRoughness": 0.94, "bumpAmplitude": 0.08, "normalPattern": "independent procedural stone or sand grain", "displacementPattern": "none", "occlusionPattern": "cavity darkening in crater, shelves, and column contacts", "edgeWearPattern": "warm oxidation on upward and light-facing facets", "notes": "Surface variation remains subordinate to silhouette readability."}, "evidenceRefs": ["front", "right", "top"], "details": [], "fidelityTier": "production", "colorMaterialRecipe": {"dominantAlbedo": "rgba(74, 69, 61, 1)", "secondaryAlbedo": "rgba(74, 69, 61, 1)", "materialClass": "stone", "materialClassConfidence": 0.9, "evidenceRefs": ["front", "right", "top"]}};
  node_rock_shelves_5.userData.actionProfile = {"animationRole": "static-part", "pivot": {"mode": "center", "localPosition": [0, 0, 0], "axis": [0, 1, 0], "confidence": 0.5}, "transformChannels": {"translate": true, "rotate": true, "scale": true, "bend": false, "twist": false, "detach": false, "visibility": true, "materialState": true}, "sockets": [], "collider": {"type": "box", "offset": [0, 0, 0], "scale": [5.4, 0.55, 4.8], "isTrigger": false, "notes": "Replace with sphere/capsule/compound proxy when the object shape demands it."}, "constraints": [], "destruction": {"breakable": false, "fractureGroup": "root", "seamRefs": [], "detachableFragments": [], "breakImpulse": 0.0, "debrisMaterial": "base"}};
  (nodes["root"] ?? root).add(node_rock_shelves_5);
  nodes["rock-shelves"] = node_rock_shelves_5;
  const mesh_rock_shelves_5Geometry = endpoint_rock_shelves_5
    ? new THREE.CylinderGeometry(endpoint_rock_shelves_5.endRadius, endpoint_rock_shelves_5.baseRadius, endpoint_rock_shelves_5.length, 32, 12)
    : new THREE.BoxGeometry(1, 1, 1, 12, 12, 12);
  if (!endpoint_rock_shelves_5) {
    mesh_rock_shelves_5Geometry.scale(1.0, 1.0, 1.0);
  }
  const mesh_rock_shelves_5 = new THREE.Mesh(
    mesh_rock_shelves_5Geometry,
    materialMap["basalt"] ?? new THREE.MeshStandardMaterial({ color: 0x888888 })
  );
  mesh_rock_shelves_5.name = "Disconnected contour rock shelves";
  if (endpoint_rock_shelves_5) {
    mesh_rock_shelves_5.position.copy(endpoint_rock_shelves_5.midpoint);
    mesh_rock_shelves_5.quaternion.copy(endpoint_rock_shelves_5.quaternion);
  }
  mesh_rock_shelves_5.castShadow = options.castShadow ?? true;
  mesh_rock_shelves_5.receiveShadow = options.receiveShadow ?? true;
  mesh_rock_shelves_5.userData.sculptComponent = {"id": "rock-shelves", "name": "Disconnected contour rock shelves", "level": "meso", "role": "body", "importance": 0.8, "confidence": 0.9, "primitive": "instanced-cluster", "topologyClass": "assembled-solid", "topologyRationale": "Procedural geometry chosen to preserve the observed three-dimensional form and readable cross-section.", "geometryDescriptor": {"topologyIntent": "real-time procedural geometry with deterministic seeded variation", "edgeTreatment": {"type": "none", "bevelRadius": 0.0, "segments": 1}, "deformationStack": [], "uvStrategy": "generated procedural coordinates", "normalStrategy": "computed vertex normals with flat faceting where observed"}, "parent": "root", "attachment": null, "dimensions": {"width": 5.4, "height": 0.55, "depth": 4.8, "units": "world", "confidence": 0.9}, "transform": {"position": [0, 0, 0], "rotation": [0, 0, 0], "scale": [1, 1, 1]}, "actionProfile": {"animationRole": "static-part", "pivot": {"mode": "center", "localPosition": [0, 0, 0], "axis": [0, 1, 0], "confidence": 0.5}, "transformChannels": {"translate": true, "rotate": true, "scale": true, "bend": false, "twist": false, "detach": false, "visibility": true, "materialState": true}, "sockets": [], "collider": {"type": "box", "offset": [0, 0, 0], "scale": [5.4, 0.55, 4.8], "isTrigger": false, "notes": "Replace with sphere/capsule/compound proxy when the object shape demands it."}, "constraints": [], "destruction": {"breakable": false, "fractureGroup": "root", "seamRefs": [], "detachableFragments": [], "breakImpulse": 0.0, "debrisMaterial": "base"}}, "material": "basalt", "materialLayers": ["basalt"], "deformations": [], "joints": [], "seams": [], "localFeatures": [{"id": "shelf-arcs", "kind": "ridge", "description": "Flattened angular slabs form broken contour arcs."}], "surfaceDetail": {"macroRoughness": 0.82, "microRoughness": 0.94, "bumpAmplitude": 0.08, "normalPattern": "independent procedural stone or sand grain", "displacementPattern": "none", "occlusionPattern": "cavity darkening in crater, shelves, and column contacts", "edgeWearPattern": "warm oxidation on upward and light-facing facets", "notes": "Surface variation remains subordinate to silhouette readability."}, "evidenceRefs": ["front", "right", "top"], "details": [], "fidelityTier": "production", "colorMaterialRecipe": {"dominantAlbedo": "rgba(74, 69, 61, 1)", "secondaryAlbedo": "rgba(74, 69, 61, 1)", "materialClass": "stone", "materialClassConfidence": 0.9, "evidenceRefs": ["front", "right", "top"]}};
  node_rock_shelves_5.add(mesh_rock_shelves_5);
  meshes["rock-shelves"] = mesh_rock_shelves_5;
  colliders["rock-shelves"] = {"type": "box", "offset": [0, 0, 0], "scale": [5.4, 0.55, 4.8], "isTrigger": false, "notes": "Replace with sphere/capsule/compound proxy when the object shape demands it."};
  destructionGroups["root"] ??= [];
  destructionGroups["root"].push(node_rock_shelves_5);

  const attachment_radial_ridges_6 = {"parentSocket": "island-terrain/crater-rim", "localStart": [-0.58, 3.0, -0.56], "localEnd": [0.0, 0.35, 2.9], "contactType": "embedded", "embedDepth": 0.06, "overlap": 0.12, "gapTolerance": 0.01};
  const endpoint_radial_ridges_6 = makeAttachmentEndpoint(attachment_radial_ridges_6);
  const node_radial_ridges_6 = new THREE.Group();
  node_radial_ridges_6.name = "Radial basalt ridges__pivot";
  node_radial_ridges_6.scale.set(1, 1, 1);
  if (endpoint_radial_ridges_6) {
    node_radial_ridges_6.position.copy(endpoint_radial_ridges_6.start);
    node_radial_ridges_6.rotation.set(0.0, 0.0, 0.0);
  } else {
    node_radial_ridges_6.position.set(0.0, 0.0, 0.0);
    node_radial_ridges_6.rotation.set(0.0, 0.0, 0.0);
  }
  node_radial_ridges_6.userData.sculptComponent = {"id": "radial-ridges", "name": "Radial basalt ridges", "level": "meso", "role": "body", "importance": 0.8, "confidence": 0.9, "primitive": "curve-sweep", "topologyClass": "surface-relief", "topologyRationale": "Procedural geometry chosen to preserve the observed three-dimensional form and readable cross-section.", "geometryDescriptor": {"topologyIntent": "real-time procedural geometry with deterministic seeded variation", "edgeTreatment": {"type": "none", "bevelRadius": 0.0, "segments": 1}, "deformationStack": [], "uvStrategy": "generated procedural coordinates", "normalStrategy": "computed vertex normals with flat faceting where observed"}, "parent": "root", "attachment": {"parentSocket": "island-terrain/crater-rim", "localStart": [-0.58, 3.0, -0.56], "localEnd": [0.0, 0.35, 2.9], "contactType": "embedded", "embedDepth": 0.06, "overlap": 0.12, "gapTolerance": 0.01}, "dimensions": {"width": 5.6, "height": 0.32, "depth": 5.2, "units": "world", "confidence": 0.9}, "transform": {"position": [0, 0, 0], "rotation": [0, 0, 0], "scale": [1, 1, 1]}, "actionProfile": {"animationRole": "static-part", "pivot": {"mode": "center", "localPosition": [0, 0, 0], "axis": [0, 1, 0], "confidence": 0.5}, "transformChannels": {"translate": true, "rotate": true, "scale": true, "bend": false, "twist": false, "detach": false, "visibility": true, "materialState": true}, "sockets": [], "collider": {"type": "box", "offset": [0, 0, 0], "scale": [5.6, 0.32, 5.2], "isTrigger": false, "notes": "Replace with sphere/capsule/compound proxy when the object shape demands it."}, "constraints": [], "destruction": {"breakable": false, "fractureGroup": "root", "seamRefs": [], "detachableFragments": [], "breakImpulse": 0.0, "debrisMaterial": "base"}}, "material": "basalt", "materialLayers": ["basalt"], "deformations": [], "joints": [], "seams": [], "localFeatures": [{"id": "ridge-spokes", "kind": "ridge", "description": "Low angular ridges radiate from the crater toward the coast."}], "surfaceDetail": {"macroRoughness": 0.82, "microRoughness": 0.94, "bumpAmplitude": 0.08, "normalPattern": "independent procedural stone or sand grain", "displacementPattern": "none", "occlusionPattern": "cavity darkening in crater, shelves, and column contacts", "edgeWearPattern": "warm oxidation on upward and light-facing facets", "notes": "Surface variation remains subordinate to silhouette readability."}, "evidenceRefs": ["front", "right", "top"], "details": [], "fidelityTier": "production", "colorMaterialRecipe": {"dominantAlbedo": "rgba(74, 69, 61, 1)", "secondaryAlbedo": "rgba(74, 69, 61, 1)", "materialClass": "stone", "materialClassConfidence": 0.9, "evidenceRefs": ["front", "right", "top"]}};
  node_radial_ridges_6.userData.actionProfile = {"animationRole": "static-part", "pivot": {"mode": "center", "localPosition": [0, 0, 0], "axis": [0, 1, 0], "confidence": 0.5}, "transformChannels": {"translate": true, "rotate": true, "scale": true, "bend": false, "twist": false, "detach": false, "visibility": true, "materialState": true}, "sockets": [], "collider": {"type": "box", "offset": [0, 0, 0], "scale": [5.6, 0.32, 5.2], "isTrigger": false, "notes": "Replace with sphere/capsule/compound proxy when the object shape demands it."}, "constraints": [], "destruction": {"breakable": false, "fractureGroup": "root", "seamRefs": [], "detachableFragments": [], "breakImpulse": 0.0, "debrisMaterial": "base"}};
  (nodes["root"] ?? root).add(node_radial_ridges_6);
  nodes["radial-ridges"] = node_radial_ridges_6;
  const mesh_radial_ridges_6Geometry = endpoint_radial_ridges_6
    ? new THREE.CylinderGeometry(endpoint_radial_ridges_6.endRadius, endpoint_radial_ridges_6.baseRadius, endpoint_radial_ridges_6.length, 32, 12)
    : buildCurveSweepGeometry({"spine": [[-0.5, -0.4, 0.0], [-0.1, 0.1, 0.0], [0.3, 0.2, 0.0], [0.6, -0.1, 0.0]], "crossSection": {"points": [[-0.04, -0.02], [0.04, -0.02], [0.04, 0.02], [-0.04, 0.02]]}, "closed": false});
  if (!endpoint_radial_ridges_6) {
    mesh_radial_ridges_6Geometry.scale(1.0, 1.0, 1.0);
  }
  const mesh_radial_ridges_6 = new THREE.Mesh(
    mesh_radial_ridges_6Geometry,
    materialMap["basalt"] ?? new THREE.MeshStandardMaterial({ color: 0x888888 })
  );
  mesh_radial_ridges_6.name = "Radial basalt ridges";
  if (endpoint_radial_ridges_6) {
    mesh_radial_ridges_6.position.copy(endpoint_radial_ridges_6.midpoint);
    mesh_radial_ridges_6.quaternion.copy(endpoint_radial_ridges_6.quaternion);
  }
  mesh_radial_ridges_6.castShadow = options.castShadow ?? true;
  mesh_radial_ridges_6.receiveShadow = options.receiveShadow ?? true;
  mesh_radial_ridges_6.userData.sculptComponent = {"id": "radial-ridges", "name": "Radial basalt ridges", "level": "meso", "role": "body", "importance": 0.8, "confidence": 0.9, "primitive": "curve-sweep", "topologyClass": "surface-relief", "topologyRationale": "Procedural geometry chosen to preserve the observed three-dimensional form and readable cross-section.", "geometryDescriptor": {"topologyIntent": "real-time procedural geometry with deterministic seeded variation", "edgeTreatment": {"type": "none", "bevelRadius": 0.0, "segments": 1}, "deformationStack": [], "uvStrategy": "generated procedural coordinates", "normalStrategy": "computed vertex normals with flat faceting where observed"}, "parent": "root", "attachment": {"parentSocket": "island-terrain/crater-rim", "localStart": [-0.58, 3.0, -0.56], "localEnd": [0.0, 0.35, 2.9], "contactType": "embedded", "embedDepth": 0.06, "overlap": 0.12, "gapTolerance": 0.01}, "dimensions": {"width": 5.6, "height": 0.32, "depth": 5.2, "units": "world", "confidence": 0.9}, "transform": {"position": [0, 0, 0], "rotation": [0, 0, 0], "scale": [1, 1, 1]}, "actionProfile": {"animationRole": "static-part", "pivot": {"mode": "center", "localPosition": [0, 0, 0], "axis": [0, 1, 0], "confidence": 0.5}, "transformChannels": {"translate": true, "rotate": true, "scale": true, "bend": false, "twist": false, "detach": false, "visibility": true, "materialState": true}, "sockets": [], "collider": {"type": "box", "offset": [0, 0, 0], "scale": [5.6, 0.32, 5.2], "isTrigger": false, "notes": "Replace with sphere/capsule/compound proxy when the object shape demands it."}, "constraints": [], "destruction": {"breakable": false, "fractureGroup": "root", "seamRefs": [], "detachableFragments": [], "breakImpulse": 0.0, "debrisMaterial": "base"}}, "material": "basalt", "materialLayers": ["basalt"], "deformations": [], "joints": [], "seams": [], "localFeatures": [{"id": "ridge-spokes", "kind": "ridge", "description": "Low angular ridges radiate from the crater toward the coast."}], "surfaceDetail": {"macroRoughness": 0.82, "microRoughness": 0.94, "bumpAmplitude": 0.08, "normalPattern": "independent procedural stone or sand grain", "displacementPattern": "none", "occlusionPattern": "cavity darkening in crater, shelves, and column contacts", "edgeWearPattern": "warm oxidation on upward and light-facing facets", "notes": "Surface variation remains subordinate to silhouette readability."}, "evidenceRefs": ["front", "right", "top"], "details": [], "fidelityTier": "production", "colorMaterialRecipe": {"dominantAlbedo": "rgba(74, 69, 61, 1)", "secondaryAlbedo": "rgba(74, 69, 61, 1)", "materialClass": "stone", "materialClassConfidence": 0.9, "evidenceRefs": ["front", "right", "top"]}};
  node_radial_ridges_6.add(mesh_radial_ridges_6);
  meshes["radial-ridges"] = mesh_radial_ridges_6;
  colliders["radial-ridges"] = {"type": "box", "offset": [0, 0, 0], "scale": [5.6, 0.32, 5.2], "isTrigger": false, "notes": "Replace with sphere/capsule/compound proxy when the object shape demands it."};
  destructionGroups["root"] ??= [];
  destructionGroups["root"].push(node_radial_ridges_6);

  const attachment_lava_channel_7 = {"parentSocket": "island-terrain/lava-outlet", "localStart": [-0.58, 3.0, -0.56], "localEnd": [2.28, 0.05, 2.2], "contactType": "embedded", "embedDepth": 0.04, "overlap": 0.08, "gapTolerance": 0.01};
  const endpoint_lava_channel_7 = makeAttachmentEndpoint(attachment_lava_channel_7);
  const node_lava_channel_7 = new THREE.Group();
  node_lava_channel_7.name = "Curved front-right lava channel__pivot";
  node_lava_channel_7.scale.set(1, 1, 1);
  if (endpoint_lava_channel_7) {
    node_lava_channel_7.position.copy(endpoint_lava_channel_7.start);
    node_lava_channel_7.rotation.set(0.0, 0.0, 0.0);
  } else {
    node_lava_channel_7.position.set(0.0, 0.0, 0.0);
    node_lava_channel_7.rotation.set(0.0, 0.0, 0.0);
  }
  node_lava_channel_7.userData.sculptComponent = {"id": "lava-channel", "name": "Curved front-right lava channel", "level": "meso", "role": "body", "importance": 0.8, "confidence": 0.9, "primitive": "curve-sweep", "topologyClass": "surface-relief", "topologyRationale": "Procedural geometry chosen to preserve the observed three-dimensional form and readable cross-section.", "geometryDescriptor": {"topologyIntent": "real-time procedural geometry with deterministic seeded variation", "edgeTreatment": {"type": "none", "bevelRadius": 0.0, "segments": 1}, "deformationStack": [], "uvStrategy": "generated procedural coordinates", "normalStrategy": "computed vertex normals with flat faceting where observed"}, "parent": "root", "attachment": {"parentSocket": "island-terrain/lava-outlet", "localStart": [-0.58, 3.0, -0.56], "localEnd": [2.28, 0.05, 2.2], "contactType": "embedded", "embedDepth": 0.04, "overlap": 0.08, "gapTolerance": 0.01}, "dimensions": {"width": 3.2, "height": 0.18, "depth": 2.8, "units": "world", "confidence": 0.9}, "transform": {"position": [0, 0, 0], "rotation": [0, 0, 0], "scale": [1, 1, 1]}, "actionProfile": {"animationRole": "static-part", "pivot": {"mode": "center", "localPosition": [0, 0, 0], "axis": [0, 1, 0], "confidence": 0.5}, "transformChannels": {"translate": true, "rotate": true, "scale": true, "bend": false, "twist": false, "detach": false, "visibility": true, "materialState": true}, "sockets": [], "collider": {"type": "box", "offset": [0, 0, 0], "scale": [3.2, 0.18, 2.8], "isTrigger": false, "notes": "Replace with sphere/capsule/compound proxy when the object shape demands it."}, "constraints": [], "destruction": {"breakable": false, "fractureGroup": "root", "seamRefs": [], "detachableFragments": [], "breakImpulse": 0.0, "debrisMaterial": "base"}}, "material": "lava", "materialLayers": ["lava"], "deformations": [], "joints": [], "seams": [], "localFeatures": [{"id": "bright-core", "kind": "emissive", "description": "Narrow moving orange-yellow core."}, {"id": "cooled-margins", "kind": "groove", "description": "Dark red to black crust along both edges."}, {"id": "terrain-conformity", "kind": "seam", "description": "Ribbon vertices sample the shared terrain height function."}], "surfaceDetail": {"macroRoughness": 0.82, "microRoughness": 0.94, "bumpAmplitude": 0.08, "normalPattern": "independent procedural stone or sand grain", "displacementPattern": "none", "occlusionPattern": "cavity darkening in crater, shelves, and column contacts", "edgeWearPattern": "warm oxidation on upward and light-facing facets", "notes": "Surface variation remains subordinate to silhouette readability."}, "evidenceRefs": ["eruption"], "details": [], "fidelityTier": "production", "colorMaterialRecipe": {"dominantAlbedo": "rgba(255, 90, 10, 1)", "secondaryAlbedo": "rgba(255, 90, 10, 1)", "materialClass": "unknown", "materialClassConfidence": 0.9, "evidenceRefs": ["eruption"]}};
  node_lava_channel_7.userData.actionProfile = {"animationRole": "static-part", "pivot": {"mode": "center", "localPosition": [0, 0, 0], "axis": [0, 1, 0], "confidence": 0.5}, "transformChannels": {"translate": true, "rotate": true, "scale": true, "bend": false, "twist": false, "detach": false, "visibility": true, "materialState": true}, "sockets": [], "collider": {"type": "box", "offset": [0, 0, 0], "scale": [3.2, 0.18, 2.8], "isTrigger": false, "notes": "Replace with sphere/capsule/compound proxy when the object shape demands it."}, "constraints": [], "destruction": {"breakable": false, "fractureGroup": "root", "seamRefs": [], "detachableFragments": [], "breakImpulse": 0.0, "debrisMaterial": "base"}};
  (nodes["root"] ?? root).add(node_lava_channel_7);
  nodes["lava-channel"] = node_lava_channel_7;
  const mesh_lava_channel_7Geometry = endpoint_lava_channel_7
    ? new THREE.CylinderGeometry(endpoint_lava_channel_7.endRadius, endpoint_lava_channel_7.baseRadius, endpoint_lava_channel_7.length, 32, 12)
    : buildCurveSweepGeometry({"spine": [[-0.5, -0.4, 0.0], [-0.1, 0.1, 0.0], [0.3, 0.2, 0.0], [0.6, -0.1, 0.0]], "crossSection": {"points": [[-0.04, -0.02], [0.04, -0.02], [0.04, 0.02], [-0.04, 0.02]]}, "closed": false});
  if (!endpoint_lava_channel_7) {
    mesh_lava_channel_7Geometry.scale(1.0, 1.0, 1.0);
  }
  const mesh_lava_channel_7 = new THREE.Mesh(
    mesh_lava_channel_7Geometry,
    materialMap["lava"] ?? new THREE.MeshStandardMaterial({ color: 0x888888 })
  );
  mesh_lava_channel_7.name = "Curved front-right lava channel";
  if (endpoint_lava_channel_7) {
    mesh_lava_channel_7.position.copy(endpoint_lava_channel_7.midpoint);
    mesh_lava_channel_7.quaternion.copy(endpoint_lava_channel_7.quaternion);
  }
  mesh_lava_channel_7.castShadow = options.castShadow ?? true;
  mesh_lava_channel_7.receiveShadow = options.receiveShadow ?? true;
  mesh_lava_channel_7.userData.sculptComponent = {"id": "lava-channel", "name": "Curved front-right lava channel", "level": "meso", "role": "body", "importance": 0.8, "confidence": 0.9, "primitive": "curve-sweep", "topologyClass": "surface-relief", "topologyRationale": "Procedural geometry chosen to preserve the observed three-dimensional form and readable cross-section.", "geometryDescriptor": {"topologyIntent": "real-time procedural geometry with deterministic seeded variation", "edgeTreatment": {"type": "none", "bevelRadius": 0.0, "segments": 1}, "deformationStack": [], "uvStrategy": "generated procedural coordinates", "normalStrategy": "computed vertex normals with flat faceting where observed"}, "parent": "root", "attachment": {"parentSocket": "island-terrain/lava-outlet", "localStart": [-0.58, 3.0, -0.56], "localEnd": [2.28, 0.05, 2.2], "contactType": "embedded", "embedDepth": 0.04, "overlap": 0.08, "gapTolerance": 0.01}, "dimensions": {"width": 3.2, "height": 0.18, "depth": 2.8, "units": "world", "confidence": 0.9}, "transform": {"position": [0, 0, 0], "rotation": [0, 0, 0], "scale": [1, 1, 1]}, "actionProfile": {"animationRole": "static-part", "pivot": {"mode": "center", "localPosition": [0, 0, 0], "axis": [0, 1, 0], "confidence": 0.5}, "transformChannels": {"translate": true, "rotate": true, "scale": true, "bend": false, "twist": false, "detach": false, "visibility": true, "materialState": true}, "sockets": [], "collider": {"type": "box", "offset": [0, 0, 0], "scale": [3.2, 0.18, 2.8], "isTrigger": false, "notes": "Replace with sphere/capsule/compound proxy when the object shape demands it."}, "constraints": [], "destruction": {"breakable": false, "fractureGroup": "root", "seamRefs": [], "detachableFragments": [], "breakImpulse": 0.0, "debrisMaterial": "base"}}, "material": "lava", "materialLayers": ["lava"], "deformations": [], "joints": [], "seams": [], "localFeatures": [{"id": "bright-core", "kind": "emissive", "description": "Narrow moving orange-yellow core."}, {"id": "cooled-margins", "kind": "groove", "description": "Dark red to black crust along both edges."}, {"id": "terrain-conformity", "kind": "seam", "description": "Ribbon vertices sample the shared terrain height function."}], "surfaceDetail": {"macroRoughness": 0.82, "microRoughness": 0.94, "bumpAmplitude": 0.08, "normalPattern": "independent procedural stone or sand grain", "displacementPattern": "none", "occlusionPattern": "cavity darkening in crater, shelves, and column contacts", "edgeWearPattern": "warm oxidation on upward and light-facing facets", "notes": "Surface variation remains subordinate to silhouette readability."}, "evidenceRefs": ["eruption"], "details": [], "fidelityTier": "production", "colorMaterialRecipe": {"dominantAlbedo": "rgba(255, 90, 10, 1)", "secondaryAlbedo": "rgba(255, 90, 10, 1)", "materialClass": "unknown", "materialClassConfidence": 0.9, "evidenceRefs": ["eruption"]}};
  node_lava_channel_7.add(mesh_lava_channel_7);
  meshes["lava-channel"] = mesh_lava_channel_7;
  colliders["lava-channel"] = {"type": "box", "offset": [0, 0, 0], "scale": [3.2, 0.18, 2.8], "isTrigger": false, "notes": "Replace with sphere/capsule/compound proxy when the object shape demands it."};
  destructionGroups["root"] ??= [];
  destructionGroups["root"].push(node_lava_channel_7);

  const endpoint_beach_8 = makeAttachmentEndpoint(null);
  const node_beach_8 = new THREE.Group();
  node_beach_8.name = "Front-left shallow sand arc__pivot";
  node_beach_8.scale.set(1, 1, 1);
  if (endpoint_beach_8) {
    node_beach_8.position.copy(endpoint_beach_8.start);
    node_beach_8.rotation.set(0.0, 0.0, 0.0);
  } else {
    node_beach_8.position.set(-1.95, 0.18, 2.18);
    node_beach_8.rotation.set(0.0, 0.0, 0.0);
  }
  node_beach_8.userData.sculptComponent = {"id": "beach", "name": "Front-left shallow sand arc", "level": "meso", "role": "body", "importance": 0.8, "confidence": 0.9, "primitive": "extrude", "topologyClass": "surface-relief", "topologyRationale": "Procedural geometry chosen to preserve the observed three-dimensional form and readable cross-section.", "geometryDescriptor": {"topologyIntent": "real-time procedural geometry with deterministic seeded variation", "edgeTreatment": {"type": "none", "bevelRadius": 0.0, "segments": 1}, "deformationStack": [], "uvStrategy": "generated procedural coordinates", "normalStrategy": "computed vertex normals with flat faceting where observed"}, "parent": "root", "attachment": null, "dimensions": {"width": 2.7, "height": 0.22, "depth": 1.45, "units": "world", "confidence": 0.9}, "transform": {"position": [-1.95, 0.18, 2.18], "rotation": [0, 0, 0], "scale": [1, 1, 1]}, "actionProfile": {"animationRole": "static-part", "pivot": {"mode": "center", "localPosition": [-1.95, 0.18, 2.18], "axis": [0, 1, 0], "confidence": 0.5}, "transformChannels": {"translate": true, "rotate": true, "scale": true, "bend": false, "twist": false, "detach": false, "visibility": true, "materialState": true}, "sockets": [], "collider": {"type": "box", "offset": [0, 0, 0], "scale": [2.7, 0.22, 1.45], "isTrigger": false, "notes": "Replace with sphere/capsule/compound proxy when the object shape demands it."}, "constraints": [], "destruction": {"breakable": false, "fractureGroup": "root", "seamRefs": [], "detachableFragments": [], "breakImpulse": 0.0, "debrisMaterial": "base"}}, "material": "sand", "materialLayers": ["sand"], "deformations": [], "joints": [], "seams": [], "localFeatures": [{"id": "sand-arc", "kind": "contour", "description": "Pale crescent of sand with a shallow water edge."}, {"id": "pebble-line", "kind": "contour", "description": "Sparse wet pebbles along the inner beach edge."}, {"id": "vegetation-edge", "kind": "contour", "description": "Low muted-green clumps only along the dry inner edge."}], "surfaceDetail": {"macroRoughness": 0.82, "microRoughness": 0.94, "bumpAmplitude": 0.08, "normalPattern": "independent procedural stone or sand grain", "displacementPattern": "none", "occlusionPattern": "cavity darkening in crater, shelves, and column contacts", "edgeWearPattern": "warm oxidation on upward and light-facing facets", "notes": "Surface variation remains subordinate to silhouette readability."}, "evidenceRefs": ["front", "right", "top"], "details": [], "fidelityTier": "production", "colorMaterialRecipe": {"dominantAlbedo": "rgba(215, 197, 156, 1)", "secondaryAlbedo": "rgba(215, 197, 156, 1)", "materialClass": "stone", "materialClassConfidence": 0.9, "evidenceRefs": ["front", "right", "top"]}};
  node_beach_8.userData.actionProfile = {"animationRole": "static-part", "pivot": {"mode": "center", "localPosition": [-1.95, 0.18, 2.18], "axis": [0, 1, 0], "confidence": 0.5}, "transformChannels": {"translate": true, "rotate": true, "scale": true, "bend": false, "twist": false, "detach": false, "visibility": true, "materialState": true}, "sockets": [], "collider": {"type": "box", "offset": [0, 0, 0], "scale": [2.7, 0.22, 1.45], "isTrigger": false, "notes": "Replace with sphere/capsule/compound proxy when the object shape demands it."}, "constraints": [], "destruction": {"breakable": false, "fractureGroup": "root", "seamRefs": [], "detachableFragments": [], "breakImpulse": 0.0, "debrisMaterial": "base"}};
  (nodes["root"] ?? root).add(node_beach_8);
  nodes["beach"] = node_beach_8;
  const mesh_beach_8Geometry = endpoint_beach_8
    ? new THREE.CylinderGeometry(endpoint_beach_8.endRadius, endpoint_beach_8.baseRadius, endpoint_beach_8.length, 32, 12)
    : buildExtrudeGeometry({"points": [[-0.3, -0.3], [0.3, -0.3], [0.3, 0.3], [-0.3, 0.3]], "depth": 0.1});
  if (!endpoint_beach_8) {
    mesh_beach_8Geometry.scale(1.0, 1.0, 1.0);
  }
  const mesh_beach_8 = new THREE.Mesh(
    mesh_beach_8Geometry,
    materialMap["sand"] ?? new THREE.MeshStandardMaterial({ color: 0x888888 })
  );
  mesh_beach_8.name = "Front-left shallow sand arc";
  if (endpoint_beach_8) {
    mesh_beach_8.position.copy(endpoint_beach_8.midpoint);
    mesh_beach_8.quaternion.copy(endpoint_beach_8.quaternion);
  }
  mesh_beach_8.castShadow = options.castShadow ?? true;
  mesh_beach_8.receiveShadow = options.receiveShadow ?? true;
  mesh_beach_8.userData.sculptComponent = {"id": "beach", "name": "Front-left shallow sand arc", "level": "meso", "role": "body", "importance": 0.8, "confidence": 0.9, "primitive": "extrude", "topologyClass": "surface-relief", "topologyRationale": "Procedural geometry chosen to preserve the observed three-dimensional form and readable cross-section.", "geometryDescriptor": {"topologyIntent": "real-time procedural geometry with deterministic seeded variation", "edgeTreatment": {"type": "none", "bevelRadius": 0.0, "segments": 1}, "deformationStack": [], "uvStrategy": "generated procedural coordinates", "normalStrategy": "computed vertex normals with flat faceting where observed"}, "parent": "root", "attachment": null, "dimensions": {"width": 2.7, "height": 0.22, "depth": 1.45, "units": "world", "confidence": 0.9}, "transform": {"position": [-1.95, 0.18, 2.18], "rotation": [0, 0, 0], "scale": [1, 1, 1]}, "actionProfile": {"animationRole": "static-part", "pivot": {"mode": "center", "localPosition": [-1.95, 0.18, 2.18], "axis": [0, 1, 0], "confidence": 0.5}, "transformChannels": {"translate": true, "rotate": true, "scale": true, "bend": false, "twist": false, "detach": false, "visibility": true, "materialState": true}, "sockets": [], "collider": {"type": "box", "offset": [0, 0, 0], "scale": [2.7, 0.22, 1.45], "isTrigger": false, "notes": "Replace with sphere/capsule/compound proxy when the object shape demands it."}, "constraints": [], "destruction": {"breakable": false, "fractureGroup": "root", "seamRefs": [], "detachableFragments": [], "breakImpulse": 0.0, "debrisMaterial": "base"}}, "material": "sand", "materialLayers": ["sand"], "deformations": [], "joints": [], "seams": [], "localFeatures": [{"id": "sand-arc", "kind": "contour", "description": "Pale crescent of sand with a shallow water edge."}, {"id": "pebble-line", "kind": "contour", "description": "Sparse wet pebbles along the inner beach edge."}, {"id": "vegetation-edge", "kind": "contour", "description": "Low muted-green clumps only along the dry inner edge."}], "surfaceDetail": {"macroRoughness": 0.82, "microRoughness": 0.94, "bumpAmplitude": 0.08, "normalPattern": "independent procedural stone or sand grain", "displacementPattern": "none", "occlusionPattern": "cavity darkening in crater, shelves, and column contacts", "edgeWearPattern": "warm oxidation on upward and light-facing facets", "notes": "Surface variation remains subordinate to silhouette readability."}, "evidenceRefs": ["front", "right", "top"], "details": [], "fidelityTier": "production", "colorMaterialRecipe": {"dominantAlbedo": "rgba(215, 197, 156, 1)", "secondaryAlbedo": "rgba(215, 197, 156, 1)", "materialClass": "stone", "materialClassConfidence": 0.9, "evidenceRefs": ["front", "right", "top"]}};
  node_beach_8.add(mesh_beach_8);
  meshes["beach"] = mesh_beach_8;
  colliders["beach"] = {"type": "box", "offset": [0, 0, 0], "scale": [2.7, 0.22, 1.45], "isTrigger": false, "notes": "Replace with sphere/capsule/compound proxy when the object shape demands it."};
  destructionGroups["root"] ??= [];
  destructionGroups["root"].push(node_beach_8);

  const endpoint_basalt_columns_9 = makeAttachmentEndpoint(null);
  const node_basalt_columns_9 = new THREE.Group();
  node_basalt_columns_9.name = "Right-shore hexagonal basalt column cluster__pivot";
  node_basalt_columns_9.scale.set(1, 1, 1);
  if (endpoint_basalt_columns_9) {
    node_basalt_columns_9.position.copy(endpoint_basalt_columns_9.start);
    node_basalt_columns_9.rotation.set(0.0, 0.0, 0.0);
  } else {
    node_basalt_columns_9.position.set(2.55, 0.2, 0.35);
    node_basalt_columns_9.rotation.set(0.0, 0.0, 0.0);
  }
  node_basalt_columns_9.userData.sculptComponent = {"id": "basalt-columns", "name": "Right-shore hexagonal basalt column cluster", "level": "meso", "role": "body", "importance": 0.8, "confidence": 0.9, "primitive": "instanced-cluster", "topologyClass": "assembled-solid", "topologyRationale": "Procedural geometry chosen to preserve the observed three-dimensional form and readable cross-section.", "geometryDescriptor": {"topologyIntent": "real-time procedural geometry with deterministic seeded variation", "edgeTreatment": {"type": "none", "bevelRadius": 0.0, "segments": 1}, "deformationStack": [], "uvStrategy": "generated procedural coordinates", "normalStrategy": "computed vertex normals with flat faceting where observed"}, "parent": "root", "attachment": null, "dimensions": {"width": 1.35, "height": 2.75, "depth": 2.25, "units": "world", "confidence": 0.9}, "transform": {"position": [2.55, 0.2, 0.35], "rotation": [0, 0, 0], "scale": [1, 1, 1]}, "actionProfile": {"animationRole": "static-part", "pivot": {"mode": "center", "localPosition": [2.55, 0.2, 0.35], "axis": [0, 1, 0], "confidence": 0.5}, "transformChannels": {"translate": true, "rotate": true, "scale": true, "bend": false, "twist": false, "detach": false, "visibility": true, "materialState": true}, "sockets": [], "collider": {"type": "box", "offset": [0, 0, 0], "scale": [1.35, 2.75, 2.25], "isTrigger": false, "notes": "Replace with sphere/capsule/compound proxy when the object shape demands it."}, "constraints": [], "destruction": {"breakable": false, "fractureGroup": "root", "seamRefs": [], "detachableFragments": [], "breakImpulse": 0.0, "debrisMaterial": "base"}}, "material": "column", "materialLayers": ["column"], "deformations": [], "joints": [], "seams": [], "localFeatures": [{"id": "hex-profile", "kind": "contour", "description": "Six-sided vertical prisms."}, {"id": "broken-caps", "kind": "chip", "description": "Uneven and truncated top faces."}, {"id": "height-variation", "kind": "contour", "description": "Columns vary from mid-height to tall sentinels."}], "surfaceDetail": {"macroRoughness": 0.82, "microRoughness": 0.94, "bumpAmplitude": 0.08, "normalPattern": "independent procedural stone or sand grain", "displacementPattern": "none", "occlusionPattern": "cavity darkening in crater, shelves, and column contacts", "edgeWearPattern": "warm oxidation on upward and light-facing facets", "notes": "Surface variation remains subordinate to silhouette readability."}, "evidenceRefs": ["front", "right", "top"], "details": [], "fidelityTier": "production", "colorMaterialRecipe": {"dominantAlbedo": "rgba(85, 81, 73, 1)", "secondaryAlbedo": "rgba(85, 81, 73, 1)", "materialClass": "stone", "materialClassConfidence": 0.9, "evidenceRefs": ["front", "right", "top"]}};
  node_basalt_columns_9.userData.actionProfile = {"animationRole": "static-part", "pivot": {"mode": "center", "localPosition": [2.55, 0.2, 0.35], "axis": [0, 1, 0], "confidence": 0.5}, "transformChannels": {"translate": true, "rotate": true, "scale": true, "bend": false, "twist": false, "detach": false, "visibility": true, "materialState": true}, "sockets": [], "collider": {"type": "box", "offset": [0, 0, 0], "scale": [1.35, 2.75, 2.25], "isTrigger": false, "notes": "Replace with sphere/capsule/compound proxy when the object shape demands it."}, "constraints": [], "destruction": {"breakable": false, "fractureGroup": "root", "seamRefs": [], "detachableFragments": [], "breakImpulse": 0.0, "debrisMaterial": "base"}};
  (nodes["root"] ?? root).add(node_basalt_columns_9);
  nodes["basalt-columns"] = node_basalt_columns_9;
  const mesh_basalt_columns_9Geometry = endpoint_basalt_columns_9
    ? new THREE.CylinderGeometry(endpoint_basalt_columns_9.endRadius, endpoint_basalt_columns_9.baseRadius, endpoint_basalt_columns_9.length, 32, 12)
    : new THREE.BoxGeometry(1, 1, 1, 12, 12, 12);
  if (!endpoint_basalt_columns_9) {
    mesh_basalt_columns_9Geometry.scale(1.0, 1.0, 1.0);
  }
  const mesh_basalt_columns_9 = new THREE.Mesh(
    mesh_basalt_columns_9Geometry,
    materialMap["column"] ?? new THREE.MeshStandardMaterial({ color: 0x888888 })
  );
  mesh_basalt_columns_9.name = "Right-shore hexagonal basalt column cluster";
  if (endpoint_basalt_columns_9) {
    mesh_basalt_columns_9.position.copy(endpoint_basalt_columns_9.midpoint);
    mesh_basalt_columns_9.quaternion.copy(endpoint_basalt_columns_9.quaternion);
  }
  mesh_basalt_columns_9.castShadow = options.castShadow ?? true;
  mesh_basalt_columns_9.receiveShadow = options.receiveShadow ?? true;
  mesh_basalt_columns_9.userData.sculptComponent = {"id": "basalt-columns", "name": "Right-shore hexagonal basalt column cluster", "level": "meso", "role": "body", "importance": 0.8, "confidence": 0.9, "primitive": "instanced-cluster", "topologyClass": "assembled-solid", "topologyRationale": "Procedural geometry chosen to preserve the observed three-dimensional form and readable cross-section.", "geometryDescriptor": {"topologyIntent": "real-time procedural geometry with deterministic seeded variation", "edgeTreatment": {"type": "none", "bevelRadius": 0.0, "segments": 1}, "deformationStack": [], "uvStrategy": "generated procedural coordinates", "normalStrategy": "computed vertex normals with flat faceting where observed"}, "parent": "root", "attachment": null, "dimensions": {"width": 1.35, "height": 2.75, "depth": 2.25, "units": "world", "confidence": 0.9}, "transform": {"position": [2.55, 0.2, 0.35], "rotation": [0, 0, 0], "scale": [1, 1, 1]}, "actionProfile": {"animationRole": "static-part", "pivot": {"mode": "center", "localPosition": [2.55, 0.2, 0.35], "axis": [0, 1, 0], "confidence": 0.5}, "transformChannels": {"translate": true, "rotate": true, "scale": true, "bend": false, "twist": false, "detach": false, "visibility": true, "materialState": true}, "sockets": [], "collider": {"type": "box", "offset": [0, 0, 0], "scale": [1.35, 2.75, 2.25], "isTrigger": false, "notes": "Replace with sphere/capsule/compound proxy when the object shape demands it."}, "constraints": [], "destruction": {"breakable": false, "fractureGroup": "root", "seamRefs": [], "detachableFragments": [], "breakImpulse": 0.0, "debrisMaterial": "base"}}, "material": "column", "materialLayers": ["column"], "deformations": [], "joints": [], "seams": [], "localFeatures": [{"id": "hex-profile", "kind": "contour", "description": "Six-sided vertical prisms."}, {"id": "broken-caps", "kind": "chip", "description": "Uneven and truncated top faces."}, {"id": "height-variation", "kind": "contour", "description": "Columns vary from mid-height to tall sentinels."}], "surfaceDetail": {"macroRoughness": 0.82, "microRoughness": 0.94, "bumpAmplitude": 0.08, "normalPattern": "independent procedural stone or sand grain", "displacementPattern": "none", "occlusionPattern": "cavity darkening in crater, shelves, and column contacts", "edgeWearPattern": "warm oxidation on upward and light-facing facets", "notes": "Surface variation remains subordinate to silhouette readability."}, "evidenceRefs": ["front", "right", "top"], "details": [], "fidelityTier": "production", "colorMaterialRecipe": {"dominantAlbedo": "rgba(85, 81, 73, 1)", "secondaryAlbedo": "rgba(85, 81, 73, 1)", "materialClass": "stone", "materialClassConfidence": 0.9, "evidenceRefs": ["front", "right", "top"]}};
  node_basalt_columns_9.add(mesh_basalt_columns_9);
  meshes["basalt-columns"] = mesh_basalt_columns_9;
  colliders["basalt-columns"] = {"type": "box", "offset": [0, 0, 0], "scale": [1.35, 2.75, 2.25], "isTrigger": false, "notes": "Replace with sphere/capsule/compound proxy when the object shape demands it."};
  destructionGroups["root"] ??= [];
  destructionGroups["root"].push(node_basalt_columns_9);

  const endpoint_underwater_reefs_10 = makeAttachmentEndpoint(null);
  const node_underwater_reefs_10 = new THREE.Group();
  node_underwater_reefs_10.name = "Front-right submerged black reefs__pivot";
  node_underwater_reefs_10.scale.set(1, 1, 1);
  if (endpoint_underwater_reefs_10) {
    node_underwater_reefs_10.position.copy(endpoint_underwater_reefs_10.start);
    node_underwater_reefs_10.rotation.set(0.0, 0.0, 0.0);
  } else {
    node_underwater_reefs_10.position.set(2.75, -1.1, 3.25);
    node_underwater_reefs_10.rotation.set(0.0, 0.0, 0.0);
  }
  node_underwater_reefs_10.userData.sculptComponent = {"id": "underwater-reefs", "name": "Front-right submerged black reefs", "level": "meso", "role": "body", "importance": 0.8, "confidence": 0.9, "primitive": "instanced-cluster", "topologyClass": "assembled-solid", "topologyRationale": "Procedural geometry chosen to preserve the observed three-dimensional form and readable cross-section.", "geometryDescriptor": {"topologyIntent": "real-time procedural geometry with deterministic seeded variation", "edgeTreatment": {"type": "none", "bevelRadius": 0.0, "segments": 1}, "deformationStack": [], "uvStrategy": "generated procedural coordinates", "normalStrategy": "computed vertex normals with flat faceting where observed"}, "parent": "root", "attachment": null, "dimensions": {"width": 3.2, "height": 0.9, "depth": 2.0, "units": "world", "confidence": 0.9}, "transform": {"position": [2.75, -1.1, 3.25], "rotation": [0, 0, 0], "scale": [1, 1, 1]}, "actionProfile": {"animationRole": "static-part", "pivot": {"mode": "center", "localPosition": [2.75, -1.1, 3.25], "axis": [0, 1, 0], "confidence": 0.5}, "transformChannels": {"translate": true, "rotate": true, "scale": true, "bend": false, "twist": false, "detach": false, "visibility": true, "materialState": true}, "sockets": [], "collider": {"type": "box", "offset": [0, 0, 0], "scale": [3.2, 0.9, 2.0], "isTrigger": false, "notes": "Replace with sphere/capsule/compound proxy when the object shape demands it."}, "constraints": [], "destruction": {"breakable": false, "fractureGroup": "root", "seamRefs": [], "detachableFragments": [], "breakImpulse": 0.0, "debrisMaterial": "base"}}, "material": "reef", "materialLayers": ["reef"], "deformations": [], "joints": [], "seams": [], "localFeatures": [{"id": "black-reefs", "kind": "contour", "description": "Angular dark rock masses visible through the water."}, {"id": "sand-contact", "kind": "seam", "description": "Reef bases embed into the sand bed."}], "surfaceDetail": {"macroRoughness": 0.82, "microRoughness": 0.94, "bumpAmplitude": 0.08, "normalPattern": "independent procedural stone or sand grain", "displacementPattern": "none", "occlusionPattern": "cavity darkening in crater, shelves, and column contacts", "edgeWearPattern": "warm oxidation on upward and light-facing facets", "notes": "Surface variation remains subordinate to silhouette readability."}, "evidenceRefs": ["front", "right", "top"], "details": [], "fidelityTier": "production", "colorMaterialRecipe": {"dominantAlbedo": "rgba(32, 43, 41, 1)", "secondaryAlbedo": "rgba(32, 43, 41, 1)", "materialClass": "stone", "materialClassConfidence": 0.9, "evidenceRefs": ["front", "right", "top"]}};
  node_underwater_reefs_10.userData.actionProfile = {"animationRole": "static-part", "pivot": {"mode": "center", "localPosition": [2.75, -1.1, 3.25], "axis": [0, 1, 0], "confidence": 0.5}, "transformChannels": {"translate": true, "rotate": true, "scale": true, "bend": false, "twist": false, "detach": false, "visibility": true, "materialState": true}, "sockets": [], "collider": {"type": "box", "offset": [0, 0, 0], "scale": [3.2, 0.9, 2.0], "isTrigger": false, "notes": "Replace with sphere/capsule/compound proxy when the object shape demands it."}, "constraints": [], "destruction": {"breakable": false, "fractureGroup": "root", "seamRefs": [], "detachableFragments": [], "breakImpulse": 0.0, "debrisMaterial": "base"}};
  (nodes["root"] ?? root).add(node_underwater_reefs_10);
  nodes["underwater-reefs"] = node_underwater_reefs_10;
  const mesh_underwater_reefs_10Geometry = endpoint_underwater_reefs_10
    ? new THREE.CylinderGeometry(endpoint_underwater_reefs_10.endRadius, endpoint_underwater_reefs_10.baseRadius, endpoint_underwater_reefs_10.length, 32, 12)
    : new THREE.BoxGeometry(1, 1, 1, 12, 12, 12);
  if (!endpoint_underwater_reefs_10) {
    mesh_underwater_reefs_10Geometry.scale(1.0, 1.0, 1.0);
  }
  const mesh_underwater_reefs_10 = new THREE.Mesh(
    mesh_underwater_reefs_10Geometry,
    materialMap["reef"] ?? new THREE.MeshStandardMaterial({ color: 0x888888 })
  );
  mesh_underwater_reefs_10.name = "Front-right submerged black reefs";
  if (endpoint_underwater_reefs_10) {
    mesh_underwater_reefs_10.position.copy(endpoint_underwater_reefs_10.midpoint);
    mesh_underwater_reefs_10.quaternion.copy(endpoint_underwater_reefs_10.quaternion);
  }
  mesh_underwater_reefs_10.castShadow = options.castShadow ?? true;
  mesh_underwater_reefs_10.receiveShadow = options.receiveShadow ?? true;
  mesh_underwater_reefs_10.userData.sculptComponent = {"id": "underwater-reefs", "name": "Front-right submerged black reefs", "level": "meso", "role": "body", "importance": 0.8, "confidence": 0.9, "primitive": "instanced-cluster", "topologyClass": "assembled-solid", "topologyRationale": "Procedural geometry chosen to preserve the observed three-dimensional form and readable cross-section.", "geometryDescriptor": {"topologyIntent": "real-time procedural geometry with deterministic seeded variation", "edgeTreatment": {"type": "none", "bevelRadius": 0.0, "segments": 1}, "deformationStack": [], "uvStrategy": "generated procedural coordinates", "normalStrategy": "computed vertex normals with flat faceting where observed"}, "parent": "root", "attachment": null, "dimensions": {"width": 3.2, "height": 0.9, "depth": 2.0, "units": "world", "confidence": 0.9}, "transform": {"position": [2.75, -1.1, 3.25], "rotation": [0, 0, 0], "scale": [1, 1, 1]}, "actionProfile": {"animationRole": "static-part", "pivot": {"mode": "center", "localPosition": [2.75, -1.1, 3.25], "axis": [0, 1, 0], "confidence": 0.5}, "transformChannels": {"translate": true, "rotate": true, "scale": true, "bend": false, "twist": false, "detach": false, "visibility": true, "materialState": true}, "sockets": [], "collider": {"type": "box", "offset": [0, 0, 0], "scale": [3.2, 0.9, 2.0], "isTrigger": false, "notes": "Replace with sphere/capsule/compound proxy when the object shape demands it."}, "constraints": [], "destruction": {"breakable": false, "fractureGroup": "root", "seamRefs": [], "detachableFragments": [], "breakImpulse": 0.0, "debrisMaterial": "base"}}, "material": "reef", "materialLayers": ["reef"], "deformations": [], "joints": [], "seams": [], "localFeatures": [{"id": "black-reefs", "kind": "contour", "description": "Angular dark rock masses visible through the water."}, {"id": "sand-contact", "kind": "seam", "description": "Reef bases embed into the sand bed."}], "surfaceDetail": {"macroRoughness": 0.82, "microRoughness": 0.94, "bumpAmplitude": 0.08, "normalPattern": "independent procedural stone or sand grain", "displacementPattern": "none", "occlusionPattern": "cavity darkening in crater, shelves, and column contacts", "edgeWearPattern": "warm oxidation on upward and light-facing facets", "notes": "Surface variation remains subordinate to silhouette readability."}, "evidenceRefs": ["front", "right", "top"], "details": [], "fidelityTier": "production", "colorMaterialRecipe": {"dominantAlbedo": "rgba(32, 43, 41, 1)", "secondaryAlbedo": "rgba(32, 43, 41, 1)", "materialClass": "stone", "materialClassConfidence": 0.9, "evidenceRefs": ["front", "right", "top"]}};
  node_underwater_reefs_10.add(mesh_underwater_reefs_10);
  meshes["underwater-reefs"] = mesh_underwater_reefs_10;
  colliders["underwater-reefs"] = {"type": "box", "offset": [0, 0, 0], "scale": [3.2, 0.9, 2.0], "isTrigger": false, "notes": "Replace with sphere/capsule/compound proxy when the object shape demands it."};
  destructionGroups["root"] ??= [];
  destructionGroups["root"].push(node_underwater_reefs_10);

  root.userData.sculptRuntime = { nodes, meshes, sockets, colliders, destructionGroups } satisfies ProceduralModelRuntime;
  root.userData.lookDevTargets = {"qualityPriority": "reference-fidelity", "materialPass": {"albedoPaletteRequired": true, "roughnessVariationRequired": true, "normalOrBumpRequired": true, "localOverridesRequired": true, "minimumTextureResolution": 1024, "preferredTextureResolution": 2048, "independentMapChannels": ["albedo", "roughness", "height", "normal", "ambient-occlusion"], "requiredSurfaceFrequencyBands": ["macro", "meso", "micro"], "geometryReliefRequiredWhenSilhouetteAffected": true, "referencePbrExtraction": {"requiredWhenSourceImagePresent": false, "targetThreshold": 0.7, "stopOnLowConfidence": true, "script": "forge/stage1_intake/extract_pbr_evidence.py", "acceptedLimitation": "Durable geology uses reference-derived PBR evidence; smoke and other effect materials remain procedural because single-image extraction is unreliable."}, "mustAvoid": ["single flat albedo per material", "uniform roughness", "albedo texture reused as roughness/height/normal/AO", "single-frequency random noise", "plastic-looking smooth bark, stone, cloth, foliage, or aged material", "local color/detail described only in prose without material masks", "claiming exact PBR recovery when confidence is below the target threshold"]}, "lightingPass": {"requiredTerms": ["key light", "fill light", "rim or environment light", "exposure", "tone mapping", "background", "contact shadow"], "mustAvoid": ["ambient-only lighting", "flat value range", "missing contact shadow", "reference lighting copied without separating material readability"]}, "screenshotReview": ["Compare albedo palette and local color zones.", "Compare roughness/normal/bump response under light.", "Compare cavity dirt, edge wear, stains, moss, scratches, or other local masks.", "Compare key/fill/rim structure, exposure, tone mapping, background, and contact shadows.", "Capture a neutral-light render to verify material readability without reference lighting.", "Capture a grazing-light close-up to expose flat normals, uniform roughness, tiling, and plastic highlights.", "Capture a reference-matched render from the same camera framing as the source."]};
  root.userData.actionReadiness = {
    note: 'Use root.userData.sculptRuntime.nodes for transforms, sockets for attachments, colliders for physics proxies, and destructionGroups for breakable sets.',
  };
  return root;
}

export function createVolcanicIslandDioramaLookDevLights(
  mode: 'neutral' | 'grazing' | 'reference' = 'neutral',
): THREE.Group {
  const lights = new THREE.Group();
  lights.name = "Volcanic Island Diorama look-dev lights";
  const hemi = new THREE.HemisphereLight(
    mode === 'reference' ? 0xfff0d6 : 0xf2f4ff,
    0x363b42,
    mode === 'grazing' ? 0.28 : mode === 'reference' ? 0.72 : 0.85,
  );
  lights.add(hemi);
  const key = new THREE.DirectionalLight(
    mode === 'reference' ? 0xffcf8a : 0xfff4e8,
    mode === 'grazing' ? 4.2 : mode === 'reference' ? 2.6 : 2.15,
  );
  if (mode === 'grazing') key.position.set(7.5, 1.1, 4.0);
  else if (mode === 'reference') key.position.set(-4.5, 7.5, 5.0);
  else key.position.set(-4.0, 6.0, 5.5);
  key.castShadow = true;
  key.shadow.mapSize.set(4096, 4096);
  key.shadow.bias = -0.00025;
  key.shadow.normalBias = 0.018;
  key.shadow.radius = 7;
  key.shadow.blurSamples = 24;
  key.shadow.camera.near = 0.5;
  key.shadow.camera.far = 30;
  key.shadow.camera.left = -2.6;
  key.shadow.camera.right = 2.6;
  key.shadow.camera.top = 2.6;
  key.shadow.camera.bottom = -2.6;
  key.shadow.camera.updateProjectionMatrix();
  lights.add(key);
  const fill = new THREE.DirectionalLight(0xa8c4ff, mode === 'grazing' ? 0.12 : 0.42);
  fill.position.set(4.0, 3.0, 3.5);
  lights.add(fill);
  const rim = new THREE.DirectionalLight(0xfff1c4, mode === 'grazing' ? 0.28 : 0.85);
  rim.position.set(0.5, 4.5, -6.0);
  lights.add(rim);
  lights.userData.reviewMode = mode;
  lights.userData.lightingFromPhoto = ["Warm key light from upper front-left, soft directional shadow, ACES filmic tone mapping at 1.08 exposure.", "Cool hemispheric fill from the sky and a soft teal rim from the rear-right to separate water and rock edges.", "Warm ivory background with a radial contact shadow under the square base; local orange point lights only at the crater and lava front."];
  lights.userData.lookDevTargets = {"qualityPriority": "reference-fidelity", "materialPass": {"albedoPaletteRequired": true, "roughnessVariationRequired": true, "normalOrBumpRequired": true, "localOverridesRequired": true, "minimumTextureResolution": 1024, "preferredTextureResolution": 2048, "independentMapChannels": ["albedo", "roughness", "height", "normal", "ambient-occlusion"], "requiredSurfaceFrequencyBands": ["macro", "meso", "micro"], "geometryReliefRequiredWhenSilhouetteAffected": true, "referencePbrExtraction": {"requiredWhenSourceImagePresent": false, "targetThreshold": 0.7, "stopOnLowConfidence": true, "script": "forge/stage1_intake/extract_pbr_evidence.py", "acceptedLimitation": "Durable geology uses reference-derived PBR evidence; smoke and other effect materials remain procedural because single-image extraction is unreliable."}, "mustAvoid": ["single flat albedo per material", "uniform roughness", "albedo texture reused as roughness/height/normal/AO", "single-frequency random noise", "plastic-looking smooth bark, stone, cloth, foliage, or aged material", "local color/detail described only in prose without material masks", "claiming exact PBR recovery when confidence is below the target threshold"]}, "lightingPass": {"requiredTerms": ["key light", "fill light", "rim or environment light", "exposure", "tone mapping", "background", "contact shadow"], "mustAvoid": ["ambient-only lighting", "flat value range", "missing contact shadow", "reference lighting copied without separating material readability"]}, "screenshotReview": ["Compare albedo palette and local color zones.", "Compare roughness/normal/bump response under light.", "Compare cavity dirt, edge wear, stains, moss, scratches, or other local masks.", "Compare key/fill/rim structure, exposure, tone mapping, background, and contact shadows.", "Capture a neutral-light render to verify material readability without reference lighting.", "Capture a grazing-light close-up to expose flat normals, uniform roughness, tiling, and plastic highlights.", "Capture a reference-matched render from the same camera framing as the source."]};
  return lights;
}

// PBR materials (clearcoat/iridescence/transmission/anisotropy) need an environment
// map to visually behave as intended — call this once per renderer and assign the
// result to scene.environment before rendering. No external HDR asset required.
export function createVolcanicIslandDioramaEnvironment(renderer: THREE.WebGLRenderer): THREE.Texture {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const texture = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  pmrem.dispose();
  return texture;
}

// Plan 1.3 §3.2 — auto-framing by bounding box. The Divine Eye can only compare a
// render to the reference if the object is FRAMED consistently (an object framed
// differently scores as wrong even when its shape is right). This positions the camera
// deterministically from the object's bounding box so it fills the frame at a stable
// margin, and sets near/far to the object scale. Call after adding the model to the
// scene, and again on resize (after updating camera.aspect).
export function frameVolcanicIslandDioramaCamera(
  camera: THREE.PerspectiveCamera,
  object: THREE.Object3D,
  options: { margin?: number; azimuthDeg?: number; elevationDeg?: number } = {},
): void {
  const box = new THREE.Box3().setFromObject(object);
  if (box.isEmpty()) return;
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  const margin = options.margin ?? 1.15;
  const maxDim = Math.max(size.x, size.y, size.z) * margin;
  const fov = (camera.fov * Math.PI) / 180;
  // distance so the largest object dimension fits vertically in the frame
  const distance = (maxDim / 2) / Math.tan(fov / 2);
  const az = ((options.azimuthDeg ?? 0) * Math.PI) / 180;
  const el = ((options.elevationDeg ?? 0) * Math.PI) / 180;
  const dir = new THREE.Vector3(
    Math.sin(az) * Math.cos(el),
    Math.sin(el),
    Math.cos(az) * Math.cos(el),
  );
  camera.position.copy(center).addScaledVector(dir, distance);
  camera.near = Math.max(0.01, distance - maxDim);
  camera.far = distance + maxDim * 2;
  camera.lookAt(center);
  camera.updateProjectionMatrix();
}

// Plan 1.3 §3.2c — PRESENTATION composer (DOF + bloom). CRITICAL (R-POSTFX): this is
// for the showcase/hero render ONLY. The Divine Eye's EVALUATION render MUST use a
// plain renderer with NO composer — bloom blows highlights and DOF blurs edges, which
// would corrupt the deterministic IoU/DCD/edge/blowout signals. Enable dof/bloom ONLY
// when the reference photo actually exhibits them (detect_reference_effects.py authorizes).
export function createVolcanicIslandDioramaPresentationComposer(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  camera: THREE.Camera,
  options: { dof?: boolean; bloom?: boolean; bloomStrength?: number; dofFocus?: number; dofAperture?: number } = {},
): EffectComposer {
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  if (options.dof) {
    composer.addPass(new BokehPass(scene, camera, {
      focus: options.dofFocus ?? 10.0,
      aperture: options.dofAperture ?? 0.0002,
      maxblur: 0.01,
    }));
  }
  if (options.bloom) {
    const size = new THREE.Vector2();
    renderer.getSize(size);
    composer.addPass(new UnrealBloomPass(size, options.bloomStrength ?? 0.4, 0.4, 0.85));
  }
  return composer;
}

export function configureVolcanicIslandDioramaRenderer(renderer: THREE.WebGLRenderer): void {
  // Load-bearing for view-dependent finishes (anodized / Doppler): without ACES + sRGB
  // the environment reflection reads flat/washed instead of a believable metal response.
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
}

export function createVolcanicIslandDioramaInspectControls(
  camera: THREE.Camera,
  domElement: HTMLElement,
): OrbitControls {
  // View-dependent finishes only read correctly once the user orbits — their color
  // comes from the environment reflection, not albedo, so free rotation matters here.
  const controls = new OrbitControls(camera, domElement);
  controls.enableDamping = true;
  controls.minDistance = 1.0;
  controls.maxDistance = 8.0;
  controls.autoRotate = false;
  return controls;
}
