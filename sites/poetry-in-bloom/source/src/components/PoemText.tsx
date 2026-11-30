import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react'
import type { Poem } from '@/data/poems'
import type { GlyphMap, MetricMap, StrokeTarget } from '@/types'
import glyphData from '@/data/latin-glyphs.json'
import metricData from '@/data/metrics.json'
import { BotanicalStroke, getBotanicalLayout } from '@/components/BotanicalStroke'

const glyphs = glyphData as GlyphMap
const metrics = metricData as MetricMap

interface PoemTextProps {
  poem: Poem
  completed: Set<string>
  plantedFlowers: Record<string, number>
  onStroke: (target: StrokeTarget) => void
}

export function PoemText({ poem, completed, plantedFlowers, onStroke }: PoemTextProps) {
  const targets = glyphs[poem.id] ?? []
  const poemMetrics = metrics[poem.id] ?? []
  const fontSize = poem.language === 'zh' ? 82 : 45
  const scale = fontSize / 1000
  const baselines = poem.language === 'zh' ? [102, 212, 322, 432] : [116, 216, 316, 416]
  const fontFamily = poem.language === 'zh' ? 'Songti, serif' : 'Baskerville, serif'
  const targetMap = new Map(targets.map((target) => [`${target.line}:${target.index}`, target]))
  const [growingIds, setGrowingIds] = useState<Set<string>>(new Set())
  const timers = useRef(new Map<string, ReturnType<typeof setTimeout>>())

  useEffect(() => () => {
    timers.current.forEach((timer) => clearTimeout(timer))
  }, [])

  const activate = (target: StrokeTarget) => {
    if (completed.has(target.id)) return
    setGrowingIds((current) => new Set(current).add(target.id))
    onStroke(target)
    const timer = setTimeout(() => {
      setGrowingIds((current) => {
        const next = new Set(current)
        next.delete(target.id)
        return next
      })
      timers.current.delete(target.id)
    }, 1900)
    timers.current.set(target.id, timer)
  }

  const handleKey = (event: KeyboardEvent<SVGGElement>, target: StrokeTarget) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      activate(target)
    }
  }

  return (
    <svg className="poem-text is-fresh" viewBox="0 0 1000 500" role="group" aria-label={`${poem.title}，点击虚线笔画让花生长`}>
      <defs>
        {targets.map((target) => {
          const layout = getBotanicalLayout(target, plantedFlowers[target.id] ?? target.flower, poem.language)
          return (
            <g key={target.id}>
              <clipPath id={`clip-${target.id}`}><path d={target.shape} /></clipPath>
              <mask id={`mask-${target.id}`} maskUnits="userSpaceOnUse" x={target.bbox.x1 - 80} y={target.bbox.y1 - 80} width={target.bbox.x2 - target.bbox.x1 + 160} height={target.bbox.y2 - target.bbox.y1 + 160}>
                <rect x={target.bbox.x1 - 80} y={target.bbox.y1 - 80} width={target.bbox.x2 - target.bbox.x1 + 160} height={target.bbox.y2 - target.bbox.y1 + 160} fill="white" />
                <image href={layout.href} x="0" y="0" width={layout.asset.width} height={layout.asset.height} transform={layout.transform} clipPath={`url(#clip-${target.id})`} style={{ filter: 'brightness(0)' }} />
              </mask>
            </g>
          )
        })}
      </defs>
      {poem.lines.map((line, lineIndex) => {
        const advances = poemMetrics[lineIndex] ?? [...line].map(() => 1000)
        const totalWidth = advances.reduce((sum, value) => sum + value, 0) * scale
        let cursor = (1000 - totalWidth) / 2
        const baseline = baselines[lineIndex]
        return (
          <g key={`${poem.id}-${lineIndex}`} className="poem-text__line">
            {[...line].map((char, index) => {
              const x = cursor
              cursor += (advances[index] ?? 1000) * scale
              const target = targetMap.get(`${lineIndex}:${index}`)
              if (!target) {
                return <text key={index} x={x} y={baseline} fontSize={fontSize} fontFamily={fontFamily} fill="var(--ink)">{char}</text>
              }
              const done = completed.has(target.id)
              const growing = growingIds.has(target.id)
              const pad = Math.max(36, target.strokeWidth * 0.8)
              return (
                <g
                  key={target.id}
                  className={`stroke-target ${done ? 'is-complete' : ''}`}
                  transform={`translate(${x} ${baseline}) scale(${scale} ${scale})`}
                  role="button"
                  tabIndex={done ? -1 : 0}
                  aria-label={`${done ? '已点亮' : '点亮'}笔画 ${target.char}`}
                  aria-disabled={done}
                  data-target-id={target.id}
                  style={{ '--breath-delay': `${index * 55}ms` } as CSSProperties}
                  onClick={() => !done && activate(target)}
                  onKeyDown={(event) => !done && handleKey(event, target)}
                >
                  <title>{target.char}</title>
                  {done ? (
                    <>
                      <BotanicalStroke target={target} flower={plantedFlowers[target.id] ?? target.flower} language={poem.language} growing={growing} />
                      <path d={target.glyph} fill="var(--ink)" mask={growing ? undefined : `url(#mask-${target.id})`} />
                    </>
                  ) : (
                    <>
                      <path d={target.glyph} fill="var(--ink)" />
                      <g className="stroke-target__void">
                        <path className="stroke-target__dash" d={target.shape} fill="none" stroke="var(--accent)" strokeWidth="1.35" strokeDasharray="5 5" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
                        <path className="stroke-target__dash" d={target.centerline} fill="none" stroke="var(--accent)" strokeWidth="1.35" strokeDasharray="5 5" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
                        <path d={target.shape} fill="none" stroke="var(--accent)" strokeWidth="7" strokeLinejoin="round" opacity="0" className="stroke-target__glow" />
                      </g>
                    </>
                  )}
                  <rect x={target.bbox.x1 - pad} y={target.bbox.y1 - pad} width={target.bbox.x2 - target.bbox.x1 + pad * 2} height={target.bbox.y2 - target.bbox.y1 + pad * 2} fill="transparent" className="stroke-target__hit" />
                </g>
              )
            })}
          </g>
        )
      })}
    </svg>
  )
}
