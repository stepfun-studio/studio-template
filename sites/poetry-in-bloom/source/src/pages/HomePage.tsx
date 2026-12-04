import { useMemo, useState } from 'react'
import { ArrowRight, ArrowUpRight, Flower2, MousePointer2, MoveDown, Sprout } from 'lucide-react'
import { poems, type Language } from '@/data/poems'
import { SiteHeader } from '@/components/SiteHeader'
import { PoemCard } from '@/components/PoemCard'

interface HomePageProps {
  onLibrary: () => void
  onAbout: () => void
  onPoem: (id: string) => void
}

export function HomePage({ onLibrary, onAbout, onPoem }: HomePageProps) {
  const [filter, setFilter] = useState<'all' | Language>('all')
  const visiblePoems = useMemo(() => poems.filter((poem) => filter === 'all' || poem.language === filter), [filter])

  return (
    <div className="home-page">
      <SiteHeader onHome={() => window.scrollTo({ top: 0, behavior: 'smooth' })} onLibrary={onLibrary} onAbout={onAbout} active="home" />
      <main>
        <section className="hero page-shell">
          <div className="hero__copy">
            <p className="eyebrow"><span /> AN INTERACTIVE POETRY GARDEN</p>
            <h1>在文字里，<br />种一座<span className="ink-underline">花园</span>。</h1>
            <p className="hero__description">十首诗，十五个空缺的笔画。<br />每一次轻触，都有一朵花为你生长。</p>
            <div className="hero__actions">
              <button className="button button--primary" onClick={onLibrary}>开始漫步 <ArrowRight size={17} strokeWidth={1.6} /></button>
              <button className="button button--text" onClick={() => onPoem('spring-dawn')}>点亮第一朵花 <ArrowUpRight size={17} strokeWidth={1.6} /></button>
            </div>
            <div className="hero__meta">
              <span><i /> 10 首诗</span>
              <span><i /> 50 朵花</span>
              <span><i /> 6 个生长阶段</span>
            </div>
          </div>

          <div className="hero__garden" aria-label="三株同色系粉色几何花卉">
            <img className="hero__flower hero__flower--one" src={`${import.meta.env.BASE_URL}assets/flowers/bouquet-03.png`} alt="粉色几何郁金香" />
            <img className="hero__flower hero__flower--two" src={`${import.meta.env.BASE_URL}assets/flowers/bouquet-10.png`} alt="珊瑚粉色几何花" />
            <img className="hero__flower hero__flower--three" src={`${import.meta.env.BASE_URL}assets/flowers/bouquet-15.png`} alt="浅粉色几何花" />
          </div>
        </section>

        <div className="scroll-cue"><MoveDown size={15} strokeWidth={1.4} /><span>向下，走进诗里</span></div>

        <section className="invitation page-shell">
          <div className="invitation__mark"><Flower2 size={25} strokeWidth={1.1} /></div>
          <div className="invitation__copy">
            <p className="section-kicker">HOW IT WORKS</p>
            <h2>诗没有写完，<br />剩下的部分，交给花。</h2>
          </div>
          <div className="invitation__steps">
            <div><span>01</span><p><strong>选择一首诗</strong>在十段文字里，遇见此刻的心情。</p></div>
            <div><span>02</span><p><strong>点亮空缺笔画</strong>轻触虚线，让植物沿着笔迹生长。</p></div>
            <div><span>03</span><p><strong>收藏你的花园</strong>十五次生长，换一场完整的花开。</p></div>
          </div>
        </section>

        <section className="collection page-shell" id="collection">
          <div className="section-heading">
            <div>
              <p className="section-kicker">THE COLLECTION</p>
              <h2>十首诗，十座小小的花园</h2>
            </div>
            <div className="filter-tabs" role="tablist" aria-label="诗歌语言">
              {([['all', '全部'], ['zh', '中文'], ['en', 'English']] as const).map(([value, label]) => (
                <button key={value} role="tab" aria-selected={filter === value} className={filter === value ? 'is-active' : ''} onClick={() => setFilter(value)}>{label}</button>
              ))}
            </div>
          </div>
          <div className="poem-grid">
            {visiblePoems.map((poem) => <PoemCard key={poem.id} poem={poem} index={poems.indexOf(poem)} />)}
          </div>
        </section>

        <section className="about-section" id="about">
          <div className="page-shell about-section__inner">
            <div className="about-section__title">
              <p className="section-kicker">ABOUT THE GARDEN</p>
              <h2>让读诗，<br />成为一件缓慢的事。</h2>
            </div>
            <div className="about-section__copy">
              <p>纸上花事是一座可以触摸的数字花园。我们把诗词里的一笔一画，变成种子、枝叶与花朵，让阅读从凝视变成参与。</p>
              <p>无需急着抵达。选一首诗，点一点，听声音慢慢响起，看文字在自己的手里开花。</p>
              <div className="about-section__signature"><Sprout size={18} strokeWidth={1.3} /><span>Made for slow moments</span></div>
            </div>
            <div className="about-section__note">
              <MousePointer2 size={20} strokeWidth={1.3} />
              <p>每一首诗都藏着 <strong>15</strong> 个可点亮的笔画。<br />试着找找看。</p>
            </div>
          </div>
        </section>
      </main>

      <footer className="site-footer page-shell">
        <p>纸上花事 <span>·</span> Poetry in Bloom</p>
        <p>愿你在文字里，遇见一座花园。</p>
        <button onClick={onLibrary}>继续漫步 <ArrowUpRight size={15} strokeWidth={1.5} /></button>
      </footer>
    </div>
  )
}
