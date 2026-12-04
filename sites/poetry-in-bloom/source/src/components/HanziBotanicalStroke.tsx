import type { FlowerAssetMap, HanziStrokeTarget, Point } from '@/types'
import flowerAssetData from '@/data/flower-assets.json'

const flowerAssets = flowerAssetData as FlowerAssetMap

interface HanziBotanicalStrokeProps {
  target: HanziStrokeTarget
  flower: number
  growing: boolean
}

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value))

const distance = (a: Point, b: Point) => Math.hypot(b.x - a.x, b.y - a.y)

function smoothPath(points: Point[]) {
  if (points.length < 2) return ''
  let path = `M${points[0].x} ${points[0].y}`
  for (let index = 0; index < points.length - 1; index += 1) {
    const previous = points[index - 1] ?? points[index]
    const current = points[index]
    const next = points[index + 1]
    const after = points[index + 2] ?? next
    const control1 = { x: current.x + (next.x - previous.x) / 6, y: current.y + (next.y - previous.y) / 6 }
    const control2 = { x: next.x - (after.x - current.x) / 6, y: next.y - (after.y - current.y) / 6 }
    path += ` C${control1.x} ${control1.y} ${control2.x} ${control2.y} ${next.x} ${next.y}`
  }
  return path
}

function sampleAlong(points: Point[], ratio: number) {
  const lengths = points.slice(1).map((point, index) => distance(points[index], point))
  const total = lengths.reduce((sum, value) => sum + value, 0) || 1
  let remaining = total * ratio
  for (let index = 0; index < lengths.length; index += 1) {
    if (remaining <= lengths[index] || index === lengths.length - 1) {
      const start = points[index]
      const end = points[index + 1]
      const t = clamp(remaining / (lengths[index] || 1), 0, 1)
      return {
        point: { x: start.x + (end.x - start.x) * t, y: start.y + (end.y - start.y) * t },
        angle: Math.atan2(end.y - start.y, end.x - start.x) * 180 / Math.PI,
      }
    }
    remaining -= lengths[index]
  }
  return { point: points[0], angle: 0 }
}

export function HanziBotanicalStroke({ target, flower, growing }: HanziBotanicalStrokeProps) {
  const safeFlower = Number.isInteger(flower) && flower >= 1 && flower <= 20 ? flower : 1
  const asset = flowerAssets[String(safeFlower)] ?? flowerAssets['1']
  const points = target.median.map(([x, y]) => ({ x, y: -y }))
  const stemPath = smoothPath(points)
  const stemLength = points.slice(1).reduce((sum, point, index) => sum + distance(points[index], point), 0)
  const stemWidth = clamp(stemLength * 0.1, 14, 42)
  const end = points[points.length - 1] ?? { x: 0, y: 0 }
  const previous = points[points.length - 2] ?? end
  const tangent = Math.atan2(end.y - previous.y, end.x - previous.x) * 180 / Math.PI
  const plantAngle = Math.atan2(asset.head.y - asset.base.y, asset.head.x - asset.base.x) * 180 / Math.PI
  const rotation = tangent - plantAngle
  const bloomScale = clamp(stemWidth / 12, 1.25, 2.2)
  const leafScale = clamp(stemWidth / 14, 1.2, 2.4)
  const bloomTransform = `translate(${end.x} ${end.y}) rotate(${rotation}) scale(${bloomScale}) translate(${-asset.head.x} ${-asset.head.y})`
  const clipId = `hanzi-bloom-${target.id}`
  const leafA = sampleAlong(points, 0.36)
  const leafB = sampleAlong(points, 0.64)

  return (
    <g className={`hanzi-botanical ${growing ? 'is-growing' : ''}`} aria-hidden="true">
      <defs>
        <clipPath id={clipId}><rect x="0" y="0" width={asset.width} height={asset.height * 0.4} /></clipPath>
      </defs>
      <path d={stemPath} className="hanzi-botanical__stem" pathLength="1" strokeWidth={stemWidth} />
      <g className="hanzi-botanical__leaves">
        <path d="M0 0C-10-8-18-20-14-32C-2-28 6-14 0 0Z" transform={`translate(${leafA.point.x} ${leafA.point.y}) rotate(${leafA.angle + 38}) scale(${leafScale})`} />
        <path d="M0 0C10-8 18-20 14-32C2-28-6-14 0 0Z" transform={`translate(${leafB.point.x} ${leafB.point.y}) rotate(${leafB.angle - 38}) scale(${leafScale})`} />
      </g>
      <image href={`${import.meta.env.BASE_URL}assets/flowers/stroke-${String(safeFlower).padStart(2, '0')}.png`} x="0" y="0" width={asset.width} height={asset.height} transform={bloomTransform} clipPath={`url(#${clipId})`} className="hanzi-botanical__bloom" />
    </g>
  )
}
