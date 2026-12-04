export interface Point {
  x: number
  y: number
}

export interface StrokeTarget {
  id: string
  line: number
  index: number
  char: string
  glyph: string
  advance: number
  shape: string
  centerline: string
  points: Point[]
  start: Point
  end: Point
  length: number
  angle: number
  strokeWidth: number
  plantSize: number
  bbox: { x1: number; y1: number; x2: number; y2: number }
  flower: number
  slot: number
}

export type GlyphMap = Record<string, StrokeTarget[]>
export type MetricMap = Record<string, number[][]>

export interface FlowerAsset {
  width: number
  height: number
  base: Point
  head: Point
}

export type FlowerAssetMap = Record<string, FlowerAsset>

export interface HanziCharacterData {
  strokes: string[]
  medians: number[][][]
}

export type HanziMap = Record<string, HanziCharacterData>

export interface HanziStrokeTarget {
  id: string
  line: number
  index: number
  char: string
  strokeIndex: number
  stroke: string
  median: number[][]
  flower: number
  slot: number
}

export type HanziTargetMap = Record<string, HanziStrokeTarget[]>
