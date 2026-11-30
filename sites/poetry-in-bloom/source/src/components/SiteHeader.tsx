import { Brand } from './Brand'

interface SiteHeaderProps {
  onHome: () => void
  onLibrary: () => void
  onAbout: () => void
  active?: 'home' | 'library' | 'poem'
}

export function SiteHeader({ onHome, onLibrary, onAbout, active }: SiteHeaderProps) {
  return (
    <header className="site-header">
      <Brand onClick={onHome} />
      <nav className="site-nav" aria-label="主导航">
        <button className={active === 'home' ? 'is-active' : ''} onClick={onHome}>花园</button>
        <button className={active === 'library' || active === 'poem' ? 'is-active' : ''} onClick={onLibrary}>诗选</button>
        <button onClick={onAbout}>关于</button>
      </nav>
      <span className="header-note">让文字，慢慢生长</span>
    </header>
  )
}
