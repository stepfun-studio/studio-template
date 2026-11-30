import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { toPng } from 'html-to-image'
import { ArrowLeft, ArrowRight, Check, ChevronLeft, ChevronRight, Download, Flower2, LoaderCircle, RotateCcw, Volume2, VolumeX } from 'lucide-react'
import { getPoem, poems } from '@/data/poems'
import type { GlyphMap, HanziTargetMap } from '@/types'
import glyphData from '@/data/latin-glyphs.json'
import hanziTargetData from '@/data/hanzi-targets.json'
import { SiteHeader } from '@/components/SiteHeader'
import { PoemText } from '@/components/PoemText'
import { HanziPoemText } from '@/components/HanziPoemText'
import { GrowthGarden } from '@/components/GrowthGarden'
import { playGrowthSound } from '@/lib/audio'

const glyphs = glyphData as GlyphMap
const hanziTargets = hanziTargetData as HanziTargetMap
const stages = [
  { name: '种子', en: 'SEED' },
  { name: '萌芽', en: 'SPROUT' },
  { name: '抽茎', en: 'STEM' },
  { name: '生叶', en: 'LEAF' },
  { name: '结蕾', en: 'BUD' },
  { name: '绽放', en: 'BLOOM' },
]
const storageKey = 'poetry-in-bloom-progress-v1'
const plantedStorageKey = 'poetry-in-bloom-planted-flowers-v1'
const flowerChoices = Array.from({ length: 20 }, (_, index) => index + 1)
const emptyIds: string[] = []
const emptyFlowers: Record<string, number> = {}

interface PoemPageProps {
  poemId: string
  onHome: () => void
  onLibrary: () => void
  onAbout: () => void
  onPoem: (id: string) => void
}

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value)

const readProgress = (): Record<string, string[]> => {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(storageKey) ?? '{}')
    if (!isRecord(parsed)) return {}
    const result: Record<string, string[]> = {}
    for (const [poemId, ids] of Object.entries(parsed)) {
      const validIds = new Set((getPoem(poemId).language === 'zh' ? hanziTargets[poemId] ?? [] : glyphs[poemId] ?? []).map((target) => target.id))
      if (!Array.isArray(ids)) continue
      result[poemId] = [...new Set(ids.filter((id): id is string => typeof id === 'string' && validIds.has(id)))].slice(0, 15)
    }
    return result
  } catch {
    return {}
  }
}

const readPlantedFlowers = (): Record<string, Record<string, number>> => {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(plantedStorageKey) ?? '{}')
    if (!isRecord(parsed)) return {}
    const result: Record<string, Record<string, number>> = {}
    for (const [poemId, flowers] of Object.entries(parsed)) {
      if (!isRecord(flowers)) continue
      const validIds = new Set((getPoem(poemId).language === 'zh' ? hanziTargets[poemId] ?? [] : glyphs[poemId] ?? []).map((target) => target.id))
      const clean: Record<string, number> = {}
      for (const [targetId, flower] of Object.entries(flowers)) {
        if (validIds.has(targetId) && typeof flower === 'number' && Number.isInteger(flower) && flower >= 1 && flower <= 20) clean[targetId] = flower
      }
      result[poemId] = clean
    }
    return result
  } catch {
    return {}
  }
}

export function PoemPage({ poemId, onHome, onLibrary, onAbout, onPoem }: PoemPageProps) {
  const poem = getPoem(poemId)
  const targets = poem.language === 'zh' ? hanziTargets[poem.id] ?? [] : glyphs[poem.id] ?? []
  const [progressMap, setProgressMap] = useState<Record<string, string[]>>(readProgress)
  const [plantedMap, setPlantedMap] = useState<Record<string, Record<string, number>>>(readPlantedFlowers)
  const [selectedFlower, setSelectedFlower] = useState(() => poem.palette.flower[0])
  const [soundOn, setSoundOn] = useState(() => localStorage.getItem('poetry-in-bloom-sound') !== 'off')
  const [exporting, setExporting] = useState(false)
  const [toast, setToast] = useState('')
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const experienceRef = useRef<HTMLDivElement>(null)
  const completedIds = progressMap[poem.id] ?? emptyIds
  const completed = useMemo(() => new Set(completedIds), [completedIds])
  const plantedFlowers = plantedMap[poem.id] ?? emptyFlowers
  const progress = completedIds.length
  const activeStage = Math.min(5, Math.floor(progress / 3))
  const poemIndex = poems.findIndex((item) => item.id === poem.id)
  const previous = poems[(poemIndex - 1 + poems.length) % poems.length]
  const next = poems[(poemIndex + 1) % poems.length]

  useEffect(() => {
    localStorage.setItem(storageKey, JSON.stringify(progressMap))
  }, [progressMap])

  useEffect(() => {
    localStorage.setItem(plantedStorageKey, JSON.stringify(plantedMap))
  }, [plantedMap])

  useEffect(() => {
    setSelectedFlower(poem.palette.flower[0])
  }, [poem.id, poem.palette.flower])

  useEffect(() => {
    localStorage.setItem('poetry-in-bloom-sound', soundOn ? 'on' : 'off')
  }, [soundOn])

  useEffect(() => () => {
    if (toastTimer.current) clearTimeout(toastTimer.current)
  }, [])

  const showToast = (message: string) => {
    setToast(message)
    if (toastTimer.current) clearTimeout(toastTimer.current)
    toastTimer.current = setTimeout(() => setToast(''), 2600)
  }

  const handleStroke = (target: { id: string; slot: number }) => {
    if (completed.has(target.id)) return
    const nextIds = [...completedIds, target.id]
    setProgressMap((current) => ({ ...current, [poem.id]: nextIds }))
    setPlantedMap((current) => ({
      ...current,
      [poem.id]: { ...(current[poem.id] ?? {}), [target.id]: selectedFlower },
    }))
    if (soundOn) playGrowthSound(target.slot + nextIds.length)
    if (nextIds.length === 15) showToast('十五次生长，花园已绽放')
  }

  const reset = () => {
    setProgressMap((current) => ({ ...current, [poem.id]: [] }))
    setPlantedMap((current) => ({ ...current, [poem.id]: {} }))
    showToast('已重新播下种子')
  }

  const download = async () => {
    if (!experienceRef.current || exporting) return
    setExporting(true)
    try {
      const dataUrl = await toPng(experienceRef.current, {
        pixelRatio: 3,
        cacheBust: true,
        backgroundColor: '#f5f2e9',
        filter: (node) => !(node instanceof HTMLElement && node.dataset.exportHide !== undefined),
      })
      const link = document.createElement('a')
      link.download = `${poem.id}-poetry-in-bloom.png`
      link.href = dataUrl
      link.click()
      showToast('高清花园图已保存')
    } catch {
      showToast('保存失败，请稍后重试')
    } finally {
      setExporting(false)
    }
  }

  const pageStyle = {
    '--ink': poem.palette.ink,
    '--accent': poem.palette.accent,
    '--soft': poem.palette.soft,
    '--paper': '#f8f5ec',
  } as CSSProperties

  return (
    <div className="poem-page" style={pageStyle}>
      <SiteHeader onHome={onHome} onLibrary={onLibrary} onAbout={onAbout} active="poem" />
      <main className="page-shell poem-main">
        <div className="poem-breadcrumb">
          <button onClick={onLibrary}><ArrowLeft size={15} strokeWidth={1.5} /> 诗选</button>
          <span>/</span>
          <span>{poem.language === 'zh' ? '中文诗词' : 'English Poetry'}</span>
          <span>/</span>
          <strong>{poem.title}</strong>
        </div>

        <div className={`poem-experience ${exporting ? 'is-exporting' : ''}`} ref={experienceRef}>
          <section className="poem-sheet">
            <div className="poem-sheet__top">
              <span>NO. {String(poemIndex + 1).padStart(2, '0')}</span>
              <span>{poem.language === 'zh' ? `中文诗词 · ${poem.era}` : 'ENGLISH POETRY'}</span>
            </div>
            <div className="poem-sheet__title">
              <h1>{poem.title}</h1>
              <p className="poem-sheet__title-en">{poem.titleEn}</p>
              <p className="poem-sheet__author">{poem.poet}<span> · </span>{poem.era}</p>
            </div>
            {poem.language === 'zh' ? (
              <HanziPoemText key={poem.id} poem={poem} completed={completed} plantedFlowers={plantedFlowers} onStroke={handleStroke} />
            ) : (
              <PoemText key={poem.id} poem={poem} completed={completed} plantedFlowers={plantedFlowers} onStroke={handleStroke} />
            )}
            <div className="poem-sheet__note">
              <span className="poem-sheet__note-line" />
              <p>{poem.language === 'zh' ? poem.note : poem.noteEn}</p>
            </div>
            <p className="poem-guide">选择一朵喜欢的花，点击缺失的笔画，让诗句重新绽放。</p>
            <div className="poem-sheet__footer" data-export-hide>
              <div className="poem-progress-copy">
                <span>已点亮</span>
                <strong>{String(progress).padStart(2, '0')}</strong>
                <span>/ 15</span>
              </div>
              <div className="poem-controls">
                <button onClick={() => setSoundOn((value) => !value)} className={`icon-button ${soundOn ? 'is-on' : ''}`} aria-label={soundOn ? '关闭声音' : '开启声音'} title={soundOn ? '关闭声音' : '开启声音'}>
                  {soundOn ? <Volume2 size={18} strokeWidth={1.5} /> : <VolumeX size={18} strokeWidth={1.5} />}
                </button>
                <button onClick={download} disabled={exporting} className="button button--small">
                  {exporting ? <LoaderCircle size={16} className="spin" /> : <Download size={16} strokeWidth={1.5} />}
                  {exporting ? '正在保存' : '保存花园'}
                </button>
              </div>
            </div>
          </section>

          <aside className="garden-panel">
            <div className="garden-panel__heading">
              <p className="section-kicker">YOUR GARDEN</p>
              <div className="garden-panel__tools">
                <span>{Math.round((progress / 15) * 100)}%</span>
                <button onClick={reset} className="garden-reset-button" title="清空当前诗歌的种植进度"><RotateCcw size={14} strokeWidth={1.6} />重置植物</button>
              </div>
            </div>
            <GrowthGarden poem={poem} progress={progress} flower={selectedFlower} />
            <div className="growth-status">
              <div>
                <span>生长阶段</span>
                <strong>{stages[activeStage].name}<small>{stages[activeStage].en}</small></strong>
              </div>
              <Flower2 size={22} strokeWidth={1.2} />
            </div>
            <div className="stage-track" aria-label="六个生长阶段">
              {stages.map((stage, index) => (
                <div key={stage.en} className={`stage ${index <= activeStage ? 'is-reached' : ''} ${index === activeStage ? 'is-current' : ''}`}>
                  <span>{index < activeStage || progress === 15 ? <Check size={10} strokeWidth={2} /> : index + 1}</span>
                  <small>{stage.name}</small>
                </div>
              ))}
            </div>
            <div className="flower-collection">
              <div className="flower-collection__label"><span>选择一朵花</span><small>已选 {String(selectedFlower).padStart(2, '0')} / 20</small></div>
              <div className="flower-collection__items">
                {flowerChoices.map((flower) => {
                  const planted = targets.some((target) => completed.has(target.id) && (plantedFlowers[target.id] ?? target.flower) === flower)
                  return (
                    <button
                      key={flower}
                      className={`${selectedFlower === flower ? 'is-selected' : ''} ${planted ? 'is-planted' : ''}`}
                      onClick={() => setSelectedFlower(flower)}
                      aria-label={`选择 ${flower} 号花卉`}
                      aria-pressed={selectedFlower === flower}
                      title={`${flower} 号花卉`}
                    >
                      <img src={`${import.meta.env.BASE_URL}assets/flowers/bouquet-${String(flower).padStart(2, '0')}.png`} alt="" />
                    </button>
                  )
                })}
              </div>
            </div>
            {progress === 15 && (
              <div className="completion-note">
                <Flower2 size={20} strokeWidth={1.3} />
                <p><strong>花园已绽放</strong>谢谢你，让这些文字开了花。</p>
              </div>
            )}
          </aside>
        </div>

        <div className="poem-navigation">
          <button onClick={() => onPoem(previous.id)}><ChevronLeft size={17} strokeWidth={1.4} /><span><small>上一首</small>{previous.title}</span></button>
          <button onClick={onLibrary} className="poem-navigation__all">全部诗选 <ArrowRight size={16} strokeWidth={1.4} /></button>
          <button onClick={() => onPoem(next.id)}><span><small>下一首</small>{next.title}</span><ChevronRight size={17} strokeWidth={1.4} /></button>
        </div>
      </main>
      {toast && <div className="toast" role="status"><Check size={15} strokeWidth={1.8} />{toast}</div>}
    </div>
  )
}
