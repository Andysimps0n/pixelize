import { useCallback, useEffect, useRef, useState } from 'react'
import AdSlot from './components/AdSlot'
import Dropdown from './components/Dropdown'
import { DEFAULT_ADJUST, FULL_TONES, isDefaultAdjust } from './lib/adjust'
import { exportPng, exportSvg, loadImageData, renderGrid } from './lib/pixelate'
import { SHAPES } from './lib/shapes'

const FORMATS = [
  { value: 'png', label: 'PNG' },
  { value: 'svg', label: 'SVG' },
]

// Shapes shown while the shape list is folded.
const PRIMARY_SHAPES = ['square', 'circle']

// The Tones slider runs 2–17; its top step means "all tones".
const TONES_MAX_STEP = 17

function ShapeIcon({ d }) {
  return (
    <svg viewBox="-1.15 -1.15 2.3 2.3" aria-hidden="true">
      <path d={d} />
    </svg>
  )
}

// One setting in the More section: label and value on top, slider below.
function Field({ id, label, value, display, min, max, step, onChange }) {
  return (
    <div className="field">
      <div className="field-head">
        <label htmlFor={id}>{label}</label>
        <output htmlFor={id}>{display}</output>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
      />
    </div>
  )
}

export default function App() {
  const canvasRef = useRef(null)
  const dataRef = useRef(null)
  const inputRef = useRef(null)
  const [hasImage, setHasImage] = useState(false)
  const [version, setVersion] = useState(0)
  const [cell, setCell] = useState(16)
  const [shape, setShape] = useState('square')
  const [format, setFormat] = useState('png')
  const [gap, setGap] = useState(1)
  const [adjust, setAdjust] = useState(DEFAULT_ADJUST)
  const [moreOpen, setMoreOpen] = useState(false)
  const [shapesOpen, setShapesOpen] = useState(false)

  const setAdj = (key) => (v) => setAdjust((a) => ({ ...a, [key]: v }))
  const adjusted = !isDefaultAdjust(adjust)
  const visibleShapes = shapesOpen
    ? SHAPES
    : SHAPES.filter((s) => PRIMARY_SHAPES.includes(s.id) || s.id === shape)
  const [dragging, setDragging] = useState(false)
  const [error, setError] = useState('')

  const handleFile = useCallback(async (file) => {
    if (!file) return
    if (!file.type.startsWith('image/')) {
      setError('That file isn’t an image. Try a JPG, PNG, or WebP.')
      return
    }
    try {
      dataRef.current = await loadImageData(file)
      setError('')
      setHasImage(true)
      setVersion((v) => v + 1)
    } catch {
      setError('Couldn’t read that image. Try another one.')
    }
  }, [])

  useEffect(() => {
    if (!hasImage) return
    const id = requestAnimationFrame(() =>
      renderGrid(canvasRef.current, dataRef.current, { size: cell, shape, adjust, gap }),
    )
    return () => cancelAnimationFrame(id)
  }, [hasImage, cell, shape, adjust, gap, version])

  const onDrop = (e) => {
    e.preventDefault()
    setDragging(false)
    handleFile(e.dataTransfer.files?.[0])
  }

  const onExport = () => {
    if (!hasImage) {
      setError('Add a photo first.')
      return
    }
    if (format === 'png') exportPng(canvasRef.current)
    else exportSvg(dataRef.current, { size: cell, shape, adjust, gap })
  }

  return (
    <main className="page">
      <header className="head">
        <h1>Pixel Grid Studio</h1>
        <p>Turn a photo into a grid of gray.</p>
      </header>

      <div className="workspace">
        <div className="viewer">
          <section
            className={`stage${dragging ? ' is-dragging' : ''}${hasImage ? ' has-image' : ''}`}
            onDragOver={(e) => {
              e.preventDefault()
              setDragging(true)
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={onDrop}
          >
            {hasImage ? (
              <canvas ref={canvasRef} className="preview" aria-label="Pixel grid preview" />
            ) : (
              <button type="button" className="drop" onClick={() => inputRef.current?.click()}>
                <span className="drop-title">Drop a photo to begin</span>
                <span className="drop-sub">or click to choose a file</span>
              </button>
            )}
          </section>

          <p className="error" role="status">
            {error}
          </p>
        </div>

        <aside className={`controls${hasImage ? '' : ' is-idle'}`} aria-label="Settings">
          <div className="row">
            <label htmlFor="cell">Cell size</label>
            <input
              id="cell"
              type="range"
              min="6"
              max="48"
              step="1"
              value={cell}
              onChange={(e) => setCell(Number(e.target.value))}
            />
            <output>{cell}px</output>
          </div>

          <div className="row">
            <label htmlFor="gap">Grid</label>
            <input
              id="gap"
              type="range"
              min="0"
              max="4"
              step="1"
              value={gap}
              onChange={(e) => setGap(Number(e.target.value))}
            />
            <output>{gap ? `${gap}px` : 'Off'}</output>
          </div>

          <div className="row split">
            <div className="group">
              <span className="label">Shape</span>
              <div className="shapes" id="shape-list" role="group" aria-label="Cell shape">
                {visibleShapes.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    className={shape === s.id ? 'on' : ''}
                    aria-pressed={shape === s.id}
                    aria-label={s.name}
                    title={s.name}
                    onClick={() => setShape(s.id)}
                  >
                    <ShapeIcon d={s.d} />
                  </button>
                ))}
                <button
                  type="button"
                  className="shapes-toggle"
                  aria-expanded={shapesOpen}
                  aria-controls="shape-list"
                  aria-label={shapesOpen ? 'Show fewer shapes' : 'Show more shapes'}
                  title={shapesOpen ? 'Fewer shapes' : 'More shapes'}
                  onClick={() => setShapesOpen((o) => !o)}
                >
                  {shapesOpen ? '−' : `+${SHAPES.length - visibleShapes.length}`}
                </button>
              </div>
            </div>

            <div className="more">
              <button
                type="button"
                className="more-toggle"
                aria-expanded={moreOpen}
                aria-controls="more-panel"
                onClick={() => setMoreOpen((o) => !o)}
              >
                <svg className="more-caret" viewBox="0 0 6 10" aria-hidden="true">
                  <path d="M1 1l4 4-4 4" />
                </svg>
                More
                {adjusted && !moreOpen && (
                  <>
                    <span className="more-dot" aria-hidden="true" />
                    <span className="sr-only">(adjusted)</span>
                  </>
                )}
              </button>

              {moreOpen && (
                <div className="more-panel" id="more-panel">
                  <Field
                    id="tones"
                    label="Tones"
                    min={2}
                    max={TONES_MAX_STEP}
                    step={1}
                    value={adjust.tones >= FULL_TONES ? TONES_MAX_STEP : adjust.tones}
                    display={adjust.tones >= FULL_TONES ? 'All' : adjust.tones}
                    onChange={(v) => setAdj('tones')(v >= TONES_MAX_STEP ? FULL_TONES : v)}
                  />
                  <Field
                    id="exposure"
                    label="Exposure"
                    min={-1.5}
                    max={1.5}
                    step={0.1}
                    value={adjust.exposure}
                    display={`${adjust.exposure > 0 ? '+' : ''}${adjust.exposure.toFixed(1)}`}
                    onChange={setAdj('exposure')}
                  />
                  <Field
                    id="clip"
                    label="Contrast clip"
                    min={0}
                    max={10}
                    step={0.5}
                    value={adjust.clip}
                    display={`${adjust.clip}%`}
                    onChange={setAdj('clip')}
                  />
                  <Field
                    id="local"
                    label="Local contrast"
                    min={0}
                    max={100}
                    step={5}
                    value={adjust.local}
                    display={`${adjust.local}%`}
                    onChange={setAdj('local')}
                  />
                  <button
                    type="button"
                    className="link"
                    disabled={!adjusted}
                    onClick={() => setAdjust(DEFAULT_ADJUST)}
                  >
                    Reset
                  </button>
                </div>
              )}
            </div>

            <div className="group">
              <span className="label">Format</span>
              <Dropdown
                label="Export format"
                value={format}
                options={FORMATS}
                onChange={setFormat}
              />
              <button type="button" className="export" onClick={onExport}>
                Export
              </button>
            </div>
          </div>

          {hasImage && (
            <button type="button" className="replace" onClick={() => inputRef.current?.click()}>
              Replace photo
            </button>
          )}
        </aside>
      </div>

      <AdSlot />

      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        hidden
        onChange={(e) => {
          handleFile(e.target.files?.[0])
          e.target.value = ''
        }}
      />
    </main>
  )
}
