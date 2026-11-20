import * as THREE from 'three';
import type { Book } from '../types';

export interface AtlasGrid { cols: number; rows: number }
export type Cell = [number, number];
export const SPINE_ATLAS_GRID: AtlasGrid = { cols: 4, rows: 4 };
export const SPINE_ATLAS_PAGES_CELL: Cell = [3, 3];
export function atlasCellFor(index: number, grid: AtlasGrid): Cell {
  return [index % grid.cols, Math.floor(index / grid.cols)];
}
export interface SpineAtlasMaterialOptions { grid: AtlasGrid; pagesCell: Cell }

/** Surface identity comes from geometry, never a rounded edge's interpolated normal. */
export function createSpineAtlasMaterial(texture: THREE.Texture, { grid }: SpineAtlasMaterialOptions): THREE.MeshStandardMaterial {
  const material = new THREE.MeshStandardMaterial({ map: texture, roughness: 0.78, metalness: 0 });
  material.onBeforeCompile = shader => {
    shader.uniforms.uAtlasGrid = { value: new THREE.Vector2(grid.cols, grid.rows) };
    const varyings = 'varying float vBookSurface; varying vec2 vBookUv; varying vec3 vBindingColor; varying vec3 vGiltColor;';
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
        attribute float aSurface; attribute vec2 aAtlasCell;
        attribute vec3 aBindingColor; attribute vec3 aGiltColor;
        uniform vec2 uAtlasGrid; ${varyings}`)
      .replace('#include <uv_vertex>', `#include <uv_vertex>
        vBookSurface = aSurface; vBookUv = uv;
        vBindingColor = aBindingColor; vGiltColor = aGiltColor;
        #ifdef USE_MAP
          vec2 cell = vec2(aAtlasCell.x, uAtlasGrid.y - 1.0 - aAtlasCell.y);
          vec2 insetUv = mix(vec2(0.035, 0.009), vec2(0.965, 0.991), clamp(uv, 0.0, 1.0));
          vMapUv = (insetUv + cell) / uAtlasGrid;
        #endif`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${varyings}`)
      .replace('#include <map_fragment>', `#include <map_fragment>
        if (vBookSurface > 1.5) {
          float paper = 0.93 + 0.07 * sin(vBookUv.y * 630.0);
          diffuseColor.rgb = vec3(0.72, 0.64, 0.48) * paper;
        } else if (vBookSurface > 0.5) {
          vec2 edge = min(vBookUv, 1.0 - vBookUv);
          float border = min(edge.x, edge.y);
          float line = 1.0 - smoothstep(0.002, 0.006, min(abs(border - 0.075), abs(border - 0.094)));
          float ring = 1.0 - smoothstep(0.003, 0.009, abs(length((vBookUv - 0.5) * vec2(1.0, 1.6)) - 0.16));
          diffuseColor.rgb = mix(vBindingColor, vGiltColor * 0.8, max(line, ring) * 0.6);
        }`);
  };
  material.customProgramCacheKey = () => `binding-atlas-v2-${grid.cols}x${grid.rows}`;
  return material;
}

export function attachAtlasCells(geometry: THREE.BufferGeometry, books: Book[], grid: AtlasGrid, instanced = true): void {
  const count = instanced ? books.length : geometry.getAttribute('position').count;
  const cells = new Float32Array(count * 2);
  const colors = new Float32Array(count * 3);
  const gilts = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    cells.set(atlasCellFor(instanced ? i : 0, grid), i * 2);
    const book = books[instanced ? i : 0];
    new THREE.Color(book.spineColor).toArray(colors, i * 3);
    new THREE.Color(book.giltColor).toArray(gilts, i * 3);
  }
  const Attribute = instanced ? THREE.InstancedBufferAttribute : THREE.BufferAttribute;
  geometry.setAttribute('aAtlasCell', new Attribute(cells, 2));
  geometry.setAttribute('aBindingColor', new Attribute(colors, 3));
  geometry.setAttribute('aGiltColor', new Attribute(gilts, 3));
}
