import { useMemo, useState } from 'react'
import { ArrowLeft, Flower2 } from 'lucide-react'
import { poems, type Language } from '@/data/poems'
import { SiteHeader } from '@/components/SiteHeader'
import { PoemCard } from '@/components/PoemCard'

interface LibraryPageProps {
  onHome: () => void
  onAbout: () => void
}

export function LibraryPage({ onHome, onAbout }: LibraryPageProps) {
  const [filter, setFilter] = useState<'all' | Language>('all')
  const visiblePoems = useMemo(() => poems.filter((poem) => filter === 'all' || poem.language === filter), [filter])

  return (
    <div className="library-page">
      <SiteHeader onHome={onHome} onLibrary={() => window.scrollTo({ top: 0, behavior: 'smooth' })} onAbout={onAbout} active="library" />
      <main className="page-shell library-main">
        <button className="back-link" onClick={onHome}><ArrowLeft size={16} strokeWidth={1.5} /> 返回花园</button>
        <div className="library-heading">
          <div>
            <p className="eyebrow"><span /> THE POETRY COLLECTION</p>
            <h1>选择一首诗</h1>
            <p>十段文字，十种心情。让一朵花，从你喜欢的句子开始。</p>
          </div>
          <div className="library-heading__flower"><Flower2 size={34} strokeWidth={0.9} /><span>10 POEMS<br />50 BLOSSOMS</span></div>
        </div>
        <div className="library-toolbar">
          <div className="filter-tabs filter-tabs--large" role="tablist" aria-label="诗歌语言">
            {([['all', '全部诗选'], ['zh', '中文诗词'], ['en', 'English']] as const).map(([value, label]) => (
              <button key={value} role="tab" aria-selected={filter === value} className={filter === value ? 'is-active' : ''} onClick={() => setFilter(value)}>{label}</button>
            ))}
          </div>
          <span className="library-count">{String(visiblePoems.length).padStart(2, '0')} 首诗</span>
        </div>
        <div className="poem-grid poem-grid--library">
          {visiblePoems.map((poem) => <PoemCard key={poem.id} poem={poem} index={poems.indexOf(poem)} />)}
        </div>
      </main>
      <footer className="site-footer page-shell">
        <p>纸上花事 <span>·</span> Poetry in Bloom</p>
        <p>每一首诗，都值得慢慢读。</p>
        <button onClick={onHome}>返回花园 <ArrowLeft size={15} strokeWidth={1.5} /></button>
      </footer>
    </div>
  )
}
