import type { CSSProperties } from 'react'
import type { Poem } from '@/data/poems'

interface GrowthGardenProps {
  poem: Poem
  progress: number
  flower: number
}

const clamp = (value: number) => Math.max(0, Math.min(1, value))

export function GrowthGarden({ poem, progress, flower }: GrowthGardenProps) {
  const stem = clamp((progress - 2) / 7)
  const leaves = clamp((progress - 5) / 3)
  const bloom = clamp((progress - 11) / 4)
  const sprout = clamp(progress / 2)
  const flowerSrc = `${import.meta.env.BASE_URL}assets/flowers/bouquet-${String(flower).padStart(2, '0')}.png`

  return (
    <div className={`growth-garden ${progress === 15 ? 'is-blooming' : ''}`} style={{ '--accent': poem.palette.accent, '--soft': poem.palette.soft } as CSSProperties}>
      <div className="growth-garden__halo" />
      <svg viewBox="0 0 320 350" className="growth-garden__svg" aria-hidden="true">
        <ellipse cx="160" cy="304" rx="92" ry="15" fill="#6f7d62" opacity=".09" />
        <ellipse cx="160" cy="302" rx="54" ry="7" fill="#6f7d62" opacity=".08" />
        <g className="growth-seed" style={{ opacity: progress === 0 ? 1 : 0.55 }}>
          <ellipse cx="160" cy="292" rx="10" ry="6" fill="#9b8063" transform="rotate(-18 160 292)" />
          <path d="M154 291q6-4 12 0" stroke="#705a45" strokeWidth="1" fill="none" />
        </g>
        <g style={{ opacity: sprout }}>
          <path d="M160 292c-1-14 1-24 0-36" stroke="#7e9672" strokeWidth="3" strokeLinecap="round" fill="none" />
          <path d="M160 276c-13-1-19-8-18-16 10 0 17 6 18 16Z" fill="#9aae88" />
          <path d="M160 270c11-2 17-8 16-15-9 0-15 6-16 15Z" fill="#879e76" />
        </g>
        <path d="M160 292C145 244 176 202 160 128" stroke="#7e9672" strokeWidth="4" strokeLinecap="round" fill="none" pathLength="1" strokeDasharray="1" strokeDashoffset={1 - stem} className="growth-stem" />
        <g style={{ opacity: leaves, transform: `translate(160px, 220px) scale(${0.6 + leaves * 0.4}) translate(-160px, -220px)` }}>
          <path d="M159 231c-37-4-55-24-52-45 28 0 47 17 52 45Z" fill="#93a982" />
          <path d="M164 207c34-7 50-26 46-46-26 2-43 19-46 46Z" fill="#7f9872" />
          <path d="M159 257c-28-3-43-18-40-34 21 0 36 13 40 34Z" fill="#a3b48e" />
          <path d="M113 194q33 18 46 37M205 169q-27 17-41 38" stroke="#657e5d" strokeWidth="1" opacity=".45" fill="none" />
        </g>
        <image
          key={flower}
          href={flowerSrc}
          x="91"
          y="22"
          width="138"
          height="175"
          style={{ opacity: bloom, transform: `translate(160px, 128px) scale(${0.55 + bloom * 0.45}) translate(-160px, -128px)` }}
          className="growth-garden__flower"
        />
      </svg>
      <span className="growth-garden__caption">{progress === 15 ? '你的花园，正在盛开' : '每一次点亮，都让生长更近一点'}</span>
    </div>
  )
}
