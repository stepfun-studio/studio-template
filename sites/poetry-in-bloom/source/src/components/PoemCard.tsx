import { ArrowUpRight } from 'lucide-react'
import type { Poem } from '@/data/poems'

interface PoemCardProps {
  poem: Poem
  index: number
}

export function PoemCard({ poem, index }: PoemCardProps) {
  const flower = `${import.meta.env.BASE_URL}assets/flowers/bouquet-${String(poem.palette.flower[0]).padStart(2, '0')}.png`
  return (
    <a className="poem-card" href={`#/poem/${poem.id}`} style={{ '--card-accent': poem.palette.accent, '--card-soft': poem.palette.soft } as React.CSSProperties}>
      <div className="poem-card__art">
        <span className="poem-card__index">{String(index + 1).padStart(2, '0')}</span>
        <span className="poem-card__language">{poem.language === 'zh' ? '中文' : 'ENGLISH'}</span>
        <img src={flower} alt="" loading="lazy" />
        <span className="poem-card__orbit" />
      </div>
      <div className="poem-card__body">
        <div className="poem-card__heading">
          <div>
            <h3>{poem.title}</h3>
            <p>{poem.poet}</p>
          </div>
          <span className="poem-card__arrow"><ArrowUpRight size={18} strokeWidth={1.5} /></span>
        </div>
        <p className="poem-card__excerpt">{poem.excerpt}</p>
      </div>
    </a>
  )
}
