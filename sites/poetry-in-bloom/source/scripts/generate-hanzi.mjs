import fs from 'node:fs'
import path from 'node:path'

const root = path.resolve('.')
const source = fs.readFileSync(path.join(root, 'src/data/poems.ts'), 'utf8')
const poemBlocks = [...source.matchAll(/id: '([^']+)',[\s\S]*?language: '(zh|en)',[\s\S]*?lines: \[([\s\S]*?)\],[\s\S]*?flower: \[([^\]]+)\]/g)]
  .map((match) => ({
    id: match[1],
    language: match[2],
    lines: [...match[3].matchAll(/'([^']*)'/g)].map((line) => line[1]),
    flowers: match[4].split(',').map((value) => Number(value.trim())),
  }))
  .filter((poem) => poem.language === 'zh')

const punctuation = new Set([...'，。！？；：、,.!?;:'])
const characters = [...new Set(poemBlocks.flatMap((poem) => [...poem.lines.join('')]).filter((char) => !punctuation.has(char)))]

const cacheDir = path.join(root, '.cache/hanzi-writer-data')
fs.mkdirSync(cacheDir, { recursive: true })

async function loadCharacter(char) {
  const cachePath = path.join(cacheDir, `${char.codePointAt(0).toString(16)}.json`)
  if (fs.existsSync(cachePath)) return JSON.parse(fs.readFileSync(cachePath, 'utf8'))
  const url = `https://cdn.jsdelivr.net/npm/hanzi-writer-data@2.0.1/${encodeURIComponent(char)}.json`
  let lastError
  for (let attempt = 0; attempt < 4; attempt += 1) {
    try {
      const response = await fetch(url)
      if (!response.ok) throw new Error(`${response.status} ${url}`)
      const data = await response.json()
      if (!Array.isArray(data.strokes) || !Array.isArray(data.medians) || data.strokes.length === 0 || data.strokes.length !== data.medians.length) {
        throw new Error(`Invalid stroke data for ${char}`)
      }
      fs.writeFileSync(cachePath, JSON.stringify(data))
      return data
    } catch (error) {
      lastError = error
      await new Promise((resolve) => setTimeout(resolve, 350 * (attempt + 1)))
    }
  }
  throw lastError
}

const hanzi = {}
for (let index = 0; index < characters.length; index += 1) {
  const char = characters[index]
  const data = await loadCharacter(char)
  hanzi[char] = { strokes: data.strokes, medians: data.medians }
  process.stdout.write(`\rloaded ${index + 1}/${characters.length}`)
}
process.stdout.write('\n')

function hashString(value) {
  let hash = 2166136261
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index)
    hash = Math.imul(hash, 16777619)
  }
  return hash >>> 0
}

function mulberry32(seed) {
  return () => {
    seed |= 0
    seed = (seed + 0x6d2b79f5) | 0
    let value = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    value ^= value + Math.imul(value ^ (value >>> 7), 61 | value)
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296
  }
}

function medianLength(points) {
  return points.slice(1).reduce((sum, point, index) => sum + Math.hypot(point[0] - points[index][0], point[1] - points[index][1]), 0)
}

const targetsByPoem = {}
for (const poem of poemBlocks) {
  const random = mulberry32(hashString(poem.id))
  const positions = []
  poem.lines.forEach((line, lineIndex) => {
    ;[...line].forEach((char, index) => {
      if (!punctuation.has(char)) positions.push({ line: lineIndex, index, char })
    })
  })
  for (let index = positions.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(random() * (index + 1))
    ;[positions[index], positions[swapIndex]] = [positions[swapIndex], positions[index]]
  }
  const selected = positions.slice(0, Math.min(15, positions.length)).sort((a, b) => a.line - b.line || a.index - b.index)
  targetsByPoem[poem.id] = selected.map((position, slot) => {
    const data = hanzi[position.char]
    const ranked = data.medians.map((median, strokeIndex) => ({ strokeIndex, length: medianLength(median) })).sort((a, b) => b.length - a.length)
    const viable = ranked.filter((item) => item.length >= 45)
    const pool = viable.length ? viable : ranked.slice(0, Math.min(3, ranked.length))
    const chosen = pool[Math.floor(random() * pool.length)]
    return {
      id: `${poem.id}-${position.line}-${position.index}-s${chosen.strokeIndex}`,
      line: position.line,
      index: position.index,
      char: position.char,
      strokeIndex: chosen.strokeIndex,
      stroke: data.strokes[chosen.strokeIndex],
      median: data.medians[chosen.strokeIndex],
      flower: poem.flowers[slot % poem.flowers.length],
      slot,
    }
  })
}

fs.writeFileSync(path.join(root, 'src/data/hanzi-strokes.json'), JSON.stringify(hanzi))
fs.writeFileSync(path.join(root, 'src/data/hanzi-targets.json'), JSON.stringify(targetsByPoem))
console.log(`characters=${characters.length} poems=${poemBlocks.length} targets=${Object.values(targetsByPoem).reduce((sum, items) => sum + items.length, 0)}`)
