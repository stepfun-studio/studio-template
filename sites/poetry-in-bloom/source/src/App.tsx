import { useCallback, useEffect, useState } from 'react'
import { HomePage } from '@/pages/HomePage'
import { LibraryPage } from '@/pages/LibraryPage'
import { PoemPage } from '@/pages/PoemPage'
import { getPoem } from '@/data/poems'
import './App.css'

type Route = { page: 'home' } | { page: 'library' } | { page: 'poem'; id: string }

const parseRoute = (): Route => {
  const hash = window.location.hash.replace(/^#\/?/, '')
  if (hash.startsWith('poem/')) return { page: 'poem', id: hash.slice(5) }
  if (hash === 'library') return { page: 'library' }
  return { page: 'home' }
}

export default function App() {
  const [route, setRoute] = useState<Route>(parseRoute)

  useEffect(() => {
    const onHashChange = () => {
      setRoute(parseRoute())
      window.scrollTo({ top: 0, behavior: 'instant' })
    }
    window.addEventListener('hashchange', onHashChange)
    return () => window.removeEventListener('hashchange', onHashChange)
  }, [])

  useEffect(() => {
    document.title = route.page === 'poem' ? `${getPoem(route.id).title} · 纸上花事` : route.page === 'library' ? '诗选 · 纸上花事' : '纸上花事 · Poetry in Bloom'
  }, [route])

  const navigate = useCallback((path: string) => {
    window.location.hash = path
  }, [])

  const goHome = useCallback(() => {
    if (parseRoute().page === 'home') window.scrollTo({ top: 0, behavior: 'smooth' })
    else navigate('/')
  }, [navigate])

  const goLibrary = useCallback(() => {
    if (parseRoute().page === 'library') window.scrollTo({ top: 0, behavior: 'smooth' })
    else navigate('/library')
  }, [navigate])

  const goAbout = useCallback(() => {
    if (parseRoute().page !== 'home') {
      navigate('/')
      window.setTimeout(() => document.getElementById('about')?.scrollIntoView({ behavior: 'smooth' }), 80)
    } else {
      document.getElementById('about')?.scrollIntoView({ behavior: 'smooth' })
    }
  }, [navigate])

  const goPoem = useCallback((id: string) => navigate(`/poem/${id}`), [navigate])

  if (route.page === 'library') return <LibraryPage onHome={goHome} onAbout={goAbout} />
  if (route.page === 'poem') return <PoemPage poemId={route.id} onHome={goHome} onLibrary={goLibrary} onAbout={goAbout} onPoem={goPoem} />
  return <HomePage onLibrary={goLibrary} onAbout={goAbout} onPoem={goPoem} />
}
