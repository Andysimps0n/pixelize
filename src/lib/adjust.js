// Tone adjustments.
// Exposure, contrast clip and local contrast edit the photo itself: they run on
// the per-pixel gray image before it is cut into cells. Tones runs last, on the
// averaged cell grays, because it sets how many gray levels the output uses.

export const FULL_TONES = 256

export const DEFAULT_ADJUST = {
  tones: FULL_TONES, // number of gray levels in the output; FULL_TONES means no quantizing
  exposure: 0, // gamma steps, -1.5 to +1.5
  clip: 0, // percent of pixels clipped to black and to white, 0 to 10
  local: 0, // local contrast strength in percent, 0 to 100
}

export function isDefaultAdjust(a) {
  return Object.keys(DEFAULT_ADJUST).every((k) => a[k] === DEFAULT_ADJUST[k])
}

const clamp = (v) => (v < 0 ? 0 : v > 255 ? 255 : v)

// A gamma curve: lifts or darkens midtones and shadows without clipping the
// highlights. Black stays 0 and white stays 255. Positive ev brightens, negative darkens.
function exposure(g, ev) {
  if (!ev) return
  const lut = new Float32Array(256)
  for (let v = 0; v < 256; v++) lut[v] = 255 * (v / 255) ** (2 ** -ev)
  for (let i = 0; i < g.length; i++) {
    // Interpolate the lookup table, because values are floats.
    const v = g[i]
    const lo = v | 0
    const hi = lo < 255 ? lo + 1 : 255
    g[i] = lut[lo] + (lut[hi] - lut[lo]) * (v - lo)
  }
}

// Stretch levels so the darkest `pct`% of pixels turn black and the lightest `pct`% turn white.
function contrastClip(g, pct) {
  if (!pct) return
  const hist = new Uint32Array(256)
  for (let i = 0; i < g.length; i++) hist[Math.round(g[i])]++
  const cut = (pct / 100) * g.length
  let lo = 0
  for (let acc = 0; lo < 255 && (acc += hist[lo]) <= cut; lo++);
  let hi = 255
  for (let acc = 0; hi > 0 && (acc += hist[hi]) <= cut; hi--);
  if (hi - lo < 1) return
  const k = 255 / (hi - lo)
  for (let i = 0; i < g.length; i++) g[i] = clamp((g[i] - lo) * k)
}

// Box blur along lines with a running sum, so its cost doesn't depend on r. Edges are clamped.
function blurLines(from, to, len, count, lineStride, step, r) {
  const span = 2 * r + 1
  const last = len - 1
  for (let line = 0; line < count; line++) {
    const base = line * lineStride
    const at = (j) => from[base + (j < 0 ? 0 : j > last ? last : j) * step]
    let sum = 0
    for (let j = -r; j <= r; j++) sum += at(j)
    for (let i = 0; i < len; i++) {
      to[base + i * step] = sum / span
      sum += at(i + r + 1) - at(i - r)
    }
  }
}

// Two box-blur passes in each direction approximate a smooth (tent) blur.
function blur(g, width, height, r) {
  const a = new Float32Array(g.length)
  const b = new Float32Array(g.length)
  blurLines(g, a, width, height, width, 1, r)
  blurLines(a, b, width, height, width, 1, r)
  blurLines(b, a, height, width, 1, width, r)
  blurLines(a, b, height, width, 1, width, r)
  return b
}

// Wide-radius unsharp mask: pushes each pixel away from its neighborhood average.
// The radius is a fixed share of the photo size, so it doesn't change with cell size.
function localContrast(g, width, height, pct) {
  if (!pct) return
  const r = Math.max(2, Math.round(Math.max(width, height) / 40))
  const soft = blur(g, width, height, r)
  const amount = (pct / 100) * 1.5
  for (let i = 0; i < g.length; i++) g[i] = clamp(g[i] + amount * (g[i] - soft[i]))
}

// Edits a per-pixel gray image (Float32Array, width × height) and returns the
// result. The input is left untouched.
export function adjustPhoto(gray, width, height, a = DEFAULT_ADJUST) {
  if (!a.exposure && !a.clip && !a.local) return gray
  const g = Float32Array.from(gray)
  exposure(g, a.exposure)
  contrastClip(g, a.clip)
  localContrast(g, width, height, a.local)
  return g
}

// Snaps cell grays to `tones` evenly spaced levels, in place.
export function quantize(g, tones) {
  if (tones >= FULL_TONES) return
  const steps = tones - 1
  for (let i = 0; i < g.length; i++) g[i] = (Math.round((g[i] / 255) * steps) / steps) * 255
}
