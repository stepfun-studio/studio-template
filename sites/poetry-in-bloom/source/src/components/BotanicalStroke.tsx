import type { FlowerAsset, FlowerAssetMap, StrokeTarget } from '@/types'
import flowerAssetData from '@/data/flower-assets.json'

const flowerAssets = flowerAssetData as FlowerAssetMap

interface BotanicalStrokeProps {
  target: StrokeTarget
  flower: number
  language: 'zh' | 'en'
  growing: boolean
}

export interface BotanicalLayout {
  asset: FlowerAsset
  href: string
  transform: string
}

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value))

export function getBotanicalLayout(target: StrokeTarget, flower: number, language: 'zh' | 'en'): BotanicalLayout {
  const safeFlower = Number.isInteger(flower) && flower >= 1 && flower <= 20 ? flower : 1
  const asset = flowerAssets[String(safeFlower)] ?? flowerAssets['1']
  const stemX = asset.head.x - asset.base.x
  const stemY = asset.head.y - asset.base.y
  const stemLength = Math.hypot(stemX, stemY) || 1
  const targetX = target.end.x - target.start.x
  const targetY = target.end.y - target.start.y
  const targetLength = Math.hypot(targetX, targetY) || 1
  const thicknessFactor = clamp(target.strokeWidth / 75, 0.9, 1.1)
  const languageScale = language === 'en' ? 2 : 1
  const scale = targetLength / stemLength * thicknessFactor * languageScale
  const rotation = Math.atan2(targetY, targetX) * 180 / Math.PI - Math.atan2(stemY, stemX) * 180 / Math.PI
  const anchorImage = language === 'en'
    ? { x: (asset.base.x + asset.head.x) / 2, y: (asset.base.y + asset.head.y) / 2 }
    : asset.base
  const anchorTarget = language === 'en'
    ? { x: (target.start.x + target.end.x) / 2, y: (target.start.y + target.end.y) / 2 }
    : target.start
  const transform = `translate(${anchorTarget.x} ${anchorTarget.y}) rotate(${rotation}) scale(${scale}) translate(${-anchorImage.x} ${-anchorImage.y})`
  const href = `${import.meta.env.BASE_URL}assets/flowers/stroke-${String(safeFlower).padStart(2, '0')}.png`
  return { asset, href, transform }
}

export function BotanicalStroke({ target, flower, language, growing }: BotanicalStrokeProps) {
  const { asset, href, transform } = getBotanicalLayout(target, flower, language)
  const seedSize = clamp(target.strokeWidth * 0.16, 3, 12)

  return (
    <g className={`botanical ${growing ? 'is-growing' : ''}`} aria-hidden="true">
      <g transform={transform}>
        <image href={href} x="0" y="0" width={asset.width} height={asset.height} className="botanical__plant" />
        {growing && (
          <>
            <image href={href} x="0" y="0" width={asset.width} height={asset.height} className="botanical__stem" />
            <image href={href} x="0" y="0" width={asset.width} height={asset.height} className="botanical__bloom" />
            <g transform={`translate(${asset.base.x} ${asset.base.y})`} className="botanical__seed">
              <ellipse rx={seedSize * 1.5} ry={seedSize * 0.72} fill="#8d765c" transform="rotate(-16)" />
              <path d={`M${-seedSize} 0 Q0 ${-seedSize * 0.45} ${seedSize} 0`} fill="none" stroke="#66563f" strokeWidth={Math.max(1, seedSize * 0.18)} strokeLinecap="round" />
            </g>
            <g className="botanical__soil">
              <circle cx={asset.base.x - seedSize * 2.4} cy={asset.base.y + seedSize * 0.8} r={seedSize * 0.34} fill="#9a886d" />
              <circle cx={asset.base.x + seedSize * 2.1} cy={asset.base.y + seedSize * 1.1} r={seedSize * 0.24} fill="#9a886d" />
              <circle cx={asset.base.x + seedSize * 0.4} cy={asset.base.y - seedSize * 1.6} r={seedSize * 0.2} fill="#9a886d" />
            </g>
          </>
        )}
      </g>
    </g>
  )
}
