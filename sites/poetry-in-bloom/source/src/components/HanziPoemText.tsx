import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import type { Poem } from '@/data/poems'
import type { HanziMap, HanziStrokeTarget, HanziTargetMap } from '@/types'
import hanziData from '@/data/hanzi-strokes.json'
import targetData from '@/data/hanzi-targets.json'
import { HanziBotanicalStroke } from '@/components/HanziBotanicalStroke'

const hanzi = hanziData as HanziMap
const targetsByPoem = targetData as HanziTargetMap

interface HanziPoemTextProps {
  poem: Poem
  completed: Set<string>
  plantedFlowers: Record<string, number>
  onStroke: (target: HanziStrokeTarget) => void
}

const fontSize = 82
const scale = fontSize / 1000
const baselines = [102, 212, 322, 432]

export function HanziPoemText({ poem, completed, plantedFlowers, onStroke }: HanziPoemTextProps) {
  const targets = targetsByPoem[poem.id] ?? []
  const targetMap = new Map(targets.map((target) => [`${target.line}:${target.index}`, target]))
  const [growingIds, setGrowingIds] = useState<Set<string>>(new Set())
  const timers = useRef(new Map<string, ReturnType<typeof setTimeout>>())

  useEffect(() => () => {
    timers.current.forEach((timer) => clearTimeout(timer))
  }, [])

  const activate = (target: HanziStrokeTarget) => {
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

  const handleKey = (event: KeyboardEvent<SVGGElement>, target: HanziStrokeTarget) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      activate(target)
    }
  }

  const charX = (lineIndex: number, charIndex: number) => {
    const lineWidth = [...poem.lines[lineIndex]].length * fontSize
    return (1000 - lineWidth) / 2 + charIndex * fontSize
  }

  return (
    <svg className="poem-text hanzi-poem-text is-fresh" viewBox="0 0 1000 500" role="group" aria-label={`${poem.title}，点击虚线笔画让花生长`}>
      <desc>{poem.lines.join('')}</desc>
      <g className="hanzi-poem-text__plants" aria-hidden="true">
        {targets.filter((target) => completed.has(target.id)).map((target) => (
          <g key={target.id} transform={`translate(${charX(target.line, target.index)} ${baselines[target.line]}) scale(${scale})`}>
            <HanziBotanicalStroke target={target} flower={plantedFlowers[target.id] ?? target.flower} growing={growingIds.has(target.id)} />
          </g>
        ))}
      </g>
      {poem.lines.map((line, lineIndex) => (
        <g key={`${poem.id}-${lineIndex}`} className="poem-text__line">
          {[...line].map((char, charIndex) => {
            const x = charX(lineIndex, charIndex)
            const target = targetMap.get(`${lineIndex}:${charIndex}`)
            const data = hanzi[char]
            if (!target || !data) {
              return <text key={charIndex} x={x} y={baselines[lineIndex]} fontSize={fontSize} fontFamily="'Songti', 'Noto Serif SC', serif" fill="var(--ink)">{char}</text>
            }
            const done = completed.has(target.id)
            return (
              <g key={target.id} data-char={char} data-line={lineIndex} data-index={charIndex} transform={`translate(${x} ${baselines[lineIndex]}) scale(${scale})`}>
                <g transform="scale(1 -1)">
                  {data.strokes.map((stroke, strokeIndex) => strokeIndex === target.strokeIndex ? null : (
                    <path key={strokeIndex} d={stroke} fill="var(--ink)" />
                  ))}
                  {!done && (
                    <g
                      className={`stroke-target hanzi-stroke-target ${done ? 'is-complete' : ''}`}
                      role="button"
                      tabIndex={0}
                      aria-label={`点亮笔画 ${char}`}
                      data-target-id={target.id}
                      onClick={() => activate(target)}
                      onKeyDown={(event) => handleKey(event, target)}
                    >
                      <title>{char}</title>
                      <path d={target.stroke} className="hanzi-stroke__dash" fill="none" stroke="var(--accent)" strokeWidth="1.5" strokeDasharray="5 5" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
                      <path d={target.stroke} className="hanzi-stroke__hit" fill="transparent" pointerEvents="all" />
                    </g>
                  )}
                </g>
              </g>
            )
          })}
        </g>
      ))}
    </svg>
  )
}
