// Every shape is an SVG path in a unit box from -1 to 1, centered on 0.
// The canvas preview, the SVG export and the UI icons all draw from these
// same paths, so they always match.

const r3 = (n) => Math.round(n * 1000) / 1000

function polyPath(points) {
  return points.map(([x, y], i) => `${i ? 'L' : 'M'}${r3(x)} ${r3(y)}`).join('') + 'Z'
}

// Scale and center points so their bounding box fills [-1, 1] on the longer side.
function fit(points) {
  const xs = points.map((p) => p[0])
  const ys = points.map((p) => p[1])
  const [minX, maxX, minY, maxY] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]
  const k = 2 / Math.max(maxX - minX, maxY - minY)
  const cx = (minX + maxX) / 2
  const cy = (minY + maxY) / 2
  return points.map(([x, y]) => [(x - cx) * k, (y - cy) * k])
}

function regular(n, rotation = -Math.PI / 2) {
  return Array.from({ length: n }, (_, i) => {
    const a = rotation + (i * 2 * Math.PI) / n
    return [Math.cos(a), Math.sin(a)]
  })
}

function star(points, inner) {
  return Array.from({ length: points * 2 }, (_, i) => {
    const a = -Math.PI / 2 + (i * Math.PI) / points
    const r = i % 2 ? inner : 1
    return [Math.cos(a) * r, Math.sin(a) * r]
  })
}

function plus(arm) {
  const a = arm
  return polyPath([
    [-a, -1], [a, -1], [a, -a], [1, -a], [1, a], [a, a],
    [a, 1], [-a, 1], [-a, a], [-1, a], [-1, -a], [-a, -a],
  ])
}

// Three bars at 0°, 60° and 120°. They share a winding direction, so the
// default nonzero fill rule fills their overlap.
function asterisk(arm) {
  return [90, 30, -30]
    .map((deg) => {
      const t = (deg * Math.PI) / 180
      const [c, s] = [Math.cos(t), Math.sin(t)]
      const rot = ([x, y]) => [x * c - y * s, x * s + y * c]
      return polyPath([[-1, -arm], [1, -arm], [1, arm], [-1, arm]].map(rot))
    })
    .join('')
}

export const SHAPES = [
  { id: 'square', name: 'Square', d: 'M-1 -1H1V1H-1Z' },
  { id: 'circle', name: 'Circle', d: 'M-1 0A1 1 0 1 0 1 0A1 1 0 1 0 -1 0Z' },
  { id: 'plus', name: 'Plus', d: plus(0.32) },
  { id: 'asterisk', name: 'Asterisk', d: asterisk(0.2) },
  { id: 'triangle', name: 'Triangle', d: polyPath(fit(regular(3))) },
  { id: 'diamond', name: 'Diamond', d: polyPath(regular(4)) },
  { id: 'pentagon', name: 'Pentagon', d: polyPath(fit(regular(5))) },
  { id: 'hexagon', name: 'Hexagon', d: polyPath(fit(regular(6, 0))) },
  { id: 'star', name: 'Star', d: polyPath(fit(star(5, 0.45))) },
]

export const SHAPE_BY_ID = Object.fromEntries(SHAPES.map((s) => [s.id, s]))
