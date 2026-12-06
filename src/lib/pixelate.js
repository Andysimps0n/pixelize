import { adjustPhoto, quantize } from './adjust'
import { SHAPE_BY_ID } from './shapes'

const MAX_SIDE = 1200
const BG = '#ffffff'

export function loadImageData(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      const scale = Math.min(1, MAX_SIDE / Math.max(img.naturalWidth, img.naturalHeight))
      const width = Math.max(1, Math.round(img.naturalWidth * scale))
      const height = Math.max(1, Math.round(img.naturalHeight * scale))
      const c = document.createElement('canvas')
      c.width = width
      c.height = height
      const ctx = c.getContext('2d', { willReadFrequently: true })
      ctx.drawImage(img, 0, 0, width, height)
      const { data } = ctx.getImageData(0, 0, width, height)
      URL.revokeObjectURL(url)
      resolve({ data, width, height })
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('decode'))
    }
    img.src = url
  })
}

// Per-pixel gray (Rec. 709 luma, alpha composited onto white), cached per source image.
const grayCache = new WeakMap()
function grayOf(src) {
  let gray = grayCache.get(src)
  if (!gray) {
    const { data } = src
    gray = new Float32Array(src.width * src.height)
    for (let p = 0, i = 0; p < gray.length; p++, i += 4) {
      const a = data[i + 3] / 255
      const l = 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2]
      gray[p] = l * a + 255 * (1 - a)
    }
    grayCache.set(src, gray)
  }
  return gray
}

// The edited photo, cached for the last source and settings. Cell size, shape
// and gap changes then reuse it without recomputing.
let photoCache = { src: null, key: '', gray: null }
function editedPhoto(src, adjust) {
  const key = adjust ? `${adjust.exposure}|${adjust.clip}|${adjust.local}` : ''
  if (photoCache.src !== src || photoCache.key !== key) {
    const gray = adjust ? adjustPhoto(grayOf(src), src.width, src.height, adjust) : grayOf(src)
    photoCache = { src, key, gray }
  }
  return photoCache.gray
}

// Edits the photo (exposure, clip, local contrast), averages each size×size
// block to one gray, snaps the cells to `tones` levels, then calls cb once per cell.
function forEachCell(src, size, adjust, cb) {
  const { width, height } = src
  const photo = editedPhoto(src, adjust)
  const cols = Math.ceil(width / size)
  const rows = Math.ceil(height / size)
  const g = new Float32Array(cols * rows)
  for (let row = 0; row < rows; row++) {
    const y0 = row * size
    const y1 = Math.min(height, y0 + size)
    for (let col = 0; col < cols; col++) {
      const x0 = col * size
      const x1 = Math.min(width, x0 + size)
      let sum = 0
      for (let y = y0; y < y1; y++) {
        for (let x = x0, i = y * width + x0; x < x1; x++, i++) sum += photo[i]
      }
      g[row * cols + col] = sum / ((x1 - x0) * (y1 - y0))
    }
  }
  if (adjust) quantize(g, adjust.tones)
  for (let row = 0; row < rows; row++) {
    const y = row * size
    const h = Math.min(height, y + size) - y
    for (let col = 0; col < cols; col++) {
      const x = col * size
      cb(x, y, Math.min(width, x + size) - x, h, Math.round(g[row * cols + col]))
    }
  }
}

// Shrinks a cell so a gap of `gap` px of background shows between neighbors.
// Odd gaps are split with the extra pixel on the right and bottom, which keeps
// edges on whole pixels.
function inset(x, y, w, h, gap) {
  const a = Math.floor(gap / 2)
  return [x + a, y + a, w - gap, h - gap]
}

function shapeDef(shape) {
  return shape === 'square' ? null : SHAPE_BY_ID[shape] ?? SHAPE_BY_ID.circle
}

// opts: { size, shape, adjust, gap }
export function renderGrid(canvas, src, { size, shape, adjust, gap = 0 }) {
  if (!canvas || !src) return
  canvas.width = src.width
  canvas.height = src.height
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = BG
  ctx.fillRect(0, 0, src.width, src.height)
  const def = shapeDef(shape)
  const path = def && new Path2D(def.d)
  forEachCell(src, size, adjust, (cx, cy, cw, ch, g) => {
    const [x, y, w, h] = inset(cx, cy, cw, ch, gap)
    if (w <= 0 || h <= 0) return
    ctx.fillStyle = `rgb(${g},${g},${g})`
    if (!path) {
      ctx.fillRect(x, y, w, h)
      return
    }
    const k = Math.min(w, h) / 2
    ctx.setTransform(k, 0, 0, k, x + w / 2, y + h / 2)
    ctx.fill(path)
  })
  ctx.setTransform(1, 0, 0, 1, 0, 0)
}

function download(blob, name) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = name
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function exportPng(canvas) {
  canvas.toBlob((blob) => blob && download(blob, 'pixel-grid.png'), 'image/png')
}

export function exportSvg(src, { size, shape, adjust, gap = 0 }) {
  const def = shapeDef(shape)
  const parts = [
    `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 ${src.width} ${src.height}" width="${src.width}" height="${src.height}">`,
    `<rect width="${src.width}" height="${src.height}" fill="${BG}"/>`,
  ]
  // The shape is defined once and placed with <use>, which keeps big exports small.
  if (def) parts.push(`<defs><path id="c" d="${def.d}"/></defs>`)
  forEachCell(src, size, adjust, (cx, cy, cw, ch, g) => {
    const [x, y, w, h] = inset(cx, cy, cw, ch, gap)
    if (w <= 0 || h <= 0) return
    const hex = g.toString(16).padStart(2, '0')
    const fill = `#${hex}${hex}${hex}`
    if (def) {
      const k = Math.min(w, h) / 2
      parts.push(`<use xlink:href="#c" transform="translate(${x + w / 2} ${y + h / 2}) scale(${k})" fill="${fill}"/>`)
    } else {
      parts.push(`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" shape-rendering="crispEdges"/>`)
    }
  })
  parts.push('</svg>')
  download(new Blob([parts.join('')], { type: 'image/svg+xml' }), 'pixel-grid.svg')
}
