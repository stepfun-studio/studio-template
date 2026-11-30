import fs from 'node:fs'
import path from 'node:path'
import sharp from 'sharp'

const root = path.resolve('.')
const sourceDir = '/Users/xiaozhang/Downloads'
const outputDir = path.join(root, 'public/assets/flowers')
const simplifiedSource = path.join(sourceDir, '20款极简几何花卉精灵图.png')
const bouquetSource = path.join(sourceDir, '20款几何花卉素材表.png')
const columns = 5
const rows = 4
const padding = 4

const ensureDir = (dir) => fs.mkdirSync(dir, { recursive: true })

const cleanSimplifiedAlpha = (data) => {
  for (let i = 3; i < data.length; i += 4) {
    const alpha = data[i]
    data[i] = alpha <= 165 ? 0 : Math.round((alpha - 165) / 90 * 255)
  }
}

const alphaBounds = (data, width, height) => {
  let x1 = width, y1 = height, x2 = -1, y2 = -1
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (data[(y * width + x) * 4 + 3] > 8) {
        if (x < x1) x1 = x
        if (y < y1) y1 = y
        if (x > x2) x2 = x
        if (y > y2) y2 = y
      }
    }
  }
  return x2 < x1 ? null : { x1, y1, x2, y2 }
}

const trimWithPadding = (bounds, width, height) => ({
  left: Math.max(0, bounds.x1 - padding),
  top: Math.max(0, bounds.y1 - padding),
  width: Math.min(width, bounds.x2 + padding + 1) - Math.max(0, bounds.x1 - padding),
  height: Math.min(height, bounds.y2 + padding + 1) - Math.max(0, bounds.y1 - padding),
})

const assetMetrics = (data, width, height) => {
  let minY = height, maxY = -1
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (data[(y * width + x) * 4 + 3] > 24) {
        if (y < minY) minY = y
        if (y > maxY) maxY = y
      }
    }
  }
  const baseStart = Math.max(minY, Math.floor(maxY - height * 0.16))
  const headEnd = Math.min(maxY, Math.ceil(minY + height * 0.34))
  const centroid = (fromY, toY) => {
    let sum = 0, weight = 0
    for (let y = fromY; y <= toY; y++) {
      for (let x = 0; x < width; x++) {
        const alpha = data[(y * width + x) * 4 + 3]
        sum += x * alpha
        weight += alpha
      }
    }
    return weight ? sum / weight : width / 2
  }
  const baseX = centroid(baseStart, maxY)
  const headX = centroid(minY, headEnd)
  const baseY = Math.max(0, maxY - 1)
  const headY = Math.min(height - 1, minY + Math.max(2, height * 0.1))
  return {
    width,
    height,
    base: { x: Number(baseX.toFixed(2)), y: baseY },
    head: { x: Number(headX.toFixed(2)), y: Number(headY.toFixed(2)) },
  }
}

const cropSheet = async (source, prefix, simplify) => {
  const image = sharp(source).ensureAlpha()
  const meta = await image.metadata()
  const cellWidth = meta.width / columns
  const cellHeight = meta.height / rows
  const assets = {}

  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      const index = row * columns + column + 1
      const left = Math.round(column * cellWidth)
      const top = Math.round(row * cellHeight)
      const right = Math.round((column + 1) * cellWidth)
      const bottom = Math.round((row + 1) * cellHeight)
      const width = right - left
      const height = bottom - top
      const { data } = await sharp(source).extract({ left, top, width, height }).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
      if (simplify) cleanSimplifiedAlpha(data)
      const bounds = alphaBounds(data, width, height)
      if (!bounds) throw new Error(`Empty flower cell ${index} in ${source}`)
      const crop = trimWithPadding(bounds, width, height)
      const cropped = await sharp(data, { raw: { width, height, channels: 4 } }).extract(crop).png().toBuffer()
      const filename = `${prefix}-${String(index).padStart(2, '0')}.png`
      fs.writeFileSync(path.join(outputDir, filename), cropped)
      if (simplify) {
        const { data: trimmedData, info } = await sharp(cropped).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
        assets[index] = assetMetrics(trimmedData, info.width, info.height)
      }
    }
  }
  return assets
}

ensureDir(outputDir)
for (const file of fs.readdirSync(outputDir)) {
  if (/^flower-\d+\.png$/.test(file)) fs.unlinkSync(path.join(outputDir, file))
}
const strokeAssets = await cropSheet(simplifiedSource, 'stroke', true)
await cropSheet(bouquetSource, 'bouquet', false)
fs.writeFileSync(path.join(root, 'src/data/flower-assets.json'), JSON.stringify(strokeAssets, null, 2))
console.log(`Cropped ${Object.keys(strokeAssets).length} stroke flowers and 20 bouquet flowers.`)
