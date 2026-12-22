import React, { useEffect, useRef, useState } from 'react'
import { Eraser, Pen, RotateCcw, Trash2 } from 'lucide-react'

interface SketchBlockProps {
  dataUrl?: string
  onChange: (nextDataUrl: string) => void
  onDeleteBlock: () => void
}

const PEN_COLORS = [
  '#221D24',
  '#F29BB5',
  '#F4A261',
  '#2E6F40',
  '#6FA8DC',
  '#9B8AE6',
]

export const SketchBlock: React.FC<SketchBlockProps> = ({
  dataUrl,
  onChange,
  onDeleteBlock,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const drawingRef = useRef(false)
  const lastPosRef = useRef<{ x: number; y: number } | null>(null)
  const [penColor, setPenColor] = useState('#221D24')
  const [strokeWidth, setStrokeWidth] = useState(3)
  const [eraser, setEraser] = useState(false)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    ctx.fillStyle = '#FFFFFF'
    ctx.fillRect(0, 0, canvas.width, canvas.height)

    if (dataUrl) {
      const img = new Image()
      img.onload = () => {
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
      }
      img.src = dataUrl
    }
  }, [dataUrl])

  const getPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current!
    const rect = canvas.getBoundingClientRect()
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
    }
  }

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId)
    drawingRef.current = true
    lastPosRef.current = getPoint(e)
  }

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current || !lastPosRef.current) return
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return

    const pt = getPoint(e)
    ctx.beginPath()
    ctx.moveTo(lastPosRef.current.x, lastPosRef.current.y)
    ctx.lineTo(pt.x, pt.y)
    ctx.strokeStyle = eraser ? '#FFFFFF' : penColor
    ctx.lineWidth = eraser ? strokeWidth * 4 : strokeWidth
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    ctx.stroke()
    lastPosRef.current = pt
  }

  const handlePointerUp = () => {
    if (!drawingRef.current) return
    drawingRef.current = false
    lastPosRef.current = null
    const canvas = canvasRef.current
    if (canvas) {
      onChange(canvas.toDataURL('image/png'))
    }
  }

  const handleClear = () => {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return
    ctx.fillStyle = '#FFFFFF'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    onChange(canvas.toDataURL('image/png'))
  }

  return (
    <div className="rounded-xl border border-[var(--border-card)] bg-[var(--bg-subtle)] p-2.5 space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)] mr-1">
            Sketch
          </span>
          {PEN_COLORS.map((c) => (
            <button
              key={c}
              type="button"
              aria-label={`Sketch color ${c}`}
              onClick={() => {
                setPenColor(c)
                setEraser(false)
              }}
              style={{ backgroundColor: c }}
              className={`w-4 h-4 rounded-full cursor-pointer ${
                !eraser && penColor === c
                  ? 'ring-2 ring-offset-1 ring-[var(--accent-primary)]'
                  : ''
              }`}
            />
          ))}
          <button
            type="button"
            onClick={() => setEraser((v) => !v)}
            aria-pressed={eraser}
            className={`px-2 py-0.5 rounded-md border text-[10px] font-semibold flex items-center gap-1 cursor-pointer ${
              eraser
                ? 'bg-[var(--header-strip)] text-[var(--header-strip-text)] border-[var(--accent-primary)]'
                : 'bg-[var(--bg-card)] border-[var(--border-card)]'
            }`}
          >
            {eraser ? <Eraser className="w-3 h-3" /> : <Pen className="w-3 h-3" />}
            {eraser ? 'Eraser' : 'Pen'}
          </button>
          <select
            value={strokeWidth}
            onChange={(e) => setStrokeWidth(Number(e.target.value))}
            aria-label="Stroke size"
            className="px-1.5 py-0.5 rounded-md border border-[var(--border-card)] bg-[var(--bg-card)] text-[10px]"
          >
            <option value={2}>Thin</option>
            <option value={4}>Medium</option>
            <option value={7}>Bold</option>
          </select>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={handleClear}
            title="Clear drawing"
            className="p-1 rounded-md border border-[var(--border-card)] bg-[var(--bg-card)] hover:opacity-80 cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" />
          </button>
          <button
            type="button"
            onClick={onDeleteBlock}
            title="Remove sketch block"
            className="p-1 rounded-md border border-[var(--border-card)] bg-[var(--bg-card)] text-rose-500 hover:opacity-80 cursor-pointer"
          >
            <Trash2 className="w-3 h-3" />
          </button>
        </div>
      </div>

      <canvas
        ref={canvasRef}
        width={680}
        height={240}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        className="w-full h-48 rounded-lg border border-[var(--border-cell)] bg-white cursor-crosshair touch-none"
      />
    </div>
  )
}
