import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const rootDir = path.resolve(__dirname, '..')
const isPremium = process.env.VITE_EDITION === 'premium'
const svgPath = path.join(
  rootDir,
  'public',
  isPremium ? 'icon-512-premium.svg' : 'icon-512.svg',
)
const outDir = path.join(rootDir, 'build', isPremium ? 'icons-premium' : 'icons')

fs.mkdirSync(outDir, { recursive: true })

const SIZES = [16, 32, 48, 64, 128, 256, 512]

function renderPng(size) {
  const outPath = path.join(outDir, `icon-${size}.png`)
  try {
    execFileSync('rsvg-convert', ['-w', String(size), '-h', String(size), svgPath, '-o', outPath], {
      stdio: 'pipe',
    })
    return outPath
  } catch {
    execFileSync('magick', ['-background', 'none', '-resize', `${size}x${size}`, svgPath, outPath], {
      stdio: 'pipe',
    })
    return outPath
  }
}

function buildIcoFromPngs(pngPaths) {
  const images = pngPaths.map((p) => ({
    buf: fs.readFileSync(p),
    size: Number(path.basename(p).match(/(\d+)/)?.[1] || 256),
  }))

  const header = Buffer.alloc(6)
  header.writeUInt16LE(0, 0) // reserved
  header.writeUInt16LE(1, 2) // type = ICO
  header.writeUInt16LE(images.length, 4)

  const entries = []
  let offset = 6 + images.length * 16
  for (const img of images) {
    const entry = Buffer.alloc(16)
    entry.writeUInt8(img.size >= 256 ? 0 : img.size, 0)
    entry.writeUInt8(img.size >= 256 ? 0 : img.size, 1)
    entry.writeUInt8(0, 2)
    entry.writeUInt8(0, 3)
    entry.writeUInt16LE(1, 4)
    entry.writeUInt16LE(32, 6)
    entry.writeUInt32LE(img.buf.length, 8)
    entry.writeUInt32LE(offset, 12)
    entries.push(entry)
    offset += img.buf.length
  }

  return Buffer.concat([header, ...entries, ...images.map((i) => i.buf)])
}

const pngPaths = SIZES.map((s) => renderPng(s))
const icoSizes = pngPaths.filter((p) => /(16|32|48|64|128|256)\.png$/.test(p))
fs.writeFileSync(path.join(outDir, 'icon.ico'), buildIcoFromPngs(icoSizes))
fs.copyFileSync(path.join(outDir, 'icon-512.png'), path.join(outDir, 'icon.png'))

if (isPremium) {
  const renderCustom = (srcSvg, destPath, width, height = width) => {
    try {
      execFileSync('rsvg-convert', ['-w', String(width), '-h', String(height), srcSvg, '-o', destPath], {
        stdio: 'pipe',
      })
    } catch {
      execFileSync('magick', ['-background', 'none', '-resize', `${width}x${height}`, srcSvg, destPath], {
        stdio: 'pipe',
      })
    }
  }

  // Monochrome light & dark tray variants
  renderCustom(
    path.join(rootDir, 'public', 'tray-mugen-premium.svg'),
    path.join(outDir, 'tray-light.png'),
    32,
  )
  renderCustom(
    path.join(rootDir, 'public', 'tray-mugen-premium-dark.svg'),
    path.join(outDir, 'tray-dark.png'),
    32,
  )

  // Microsoft Store (MSIX / AppX) tile & logo assets
  const appxDir = path.join(rootDir, 'build', 'appx-premium')
  fs.mkdirSync(appxDir, { recursive: true })
  const appxAssets = [
    ['Square44x44Logo.png', 44, 44],
    ['Square44x44Logo.scale-200.png', 88, 88],
    ['Square44x44Logo.targetsize-48_altform-unplated.png', 48, 48],
    ['Square44x44Logo.targetsize-256_altform-unplated.png', 256, 256],
    ['Square150x150Logo.png', 150, 150],
    ['Square150x150Logo.scale-200.png', 300, 300],
    ['Wide310x150Logo.png', 310, 150],
    ['StoreLogo.png', 50, 50],
    ['StoreLogo.scale-200.png', 100, 100],
  ]
  for (const [name, w, h] of appxAssets) {
    renderCustom(svgPath, path.join(appxDir, name), w, h)
  }
  console.log(`Generated MSIX Store assets in ${appxDir}`)
}

console.log(`Generated icons in ${outDir}: ${SIZES.join(', ')}px + icon.ico`)
