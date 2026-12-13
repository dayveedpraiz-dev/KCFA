'use client'

import { FileText, ImageUp, RefreshCw, X } from 'lucide-react'
import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { Spinner } from '@/components/ui/button'
import { cn } from '@/lib/cn'
import { RECEIPT_RULES } from '@/lib/site'
import { compressImage } from '@/lib/compress-image'

const ALLOWED = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf']
const MAX_EDGE = 2000

/** Shrink large photos/screenshots in the browser so uploads stay fast on mobile data. */
export function ReceiptDropzone({
  file,
  onChange,
  error,
  disabled,
}: {
  file: File | null
  onChange: (file: File | null) => void
  error?: string
  disabled?: boolean
}) {
  const inputId = useId()
  const inputRef = useRef<HTMLInputElement>(null)
  const [dragging, setDragging] = useState(false)
  const [busy, setBusy] = useState(false)
  const [localError, setLocalError] = useState<string | null>(null)
  const preview = useMemo(
    () => (file && file.type.startsWith('image/') ? URL.createObjectURL(file) : null),
    [file],
  )
  useEffect(() => {
    if (!preview) return
    return () => URL.revokeObjectURL(preview)
  }, [preview])

  async function accept(picked: File | undefined) {
    setLocalError(null)
    if (!picked) return
    if (!ALLOWED.includes(picked.type)) {
      setLocalError('Upload a JPG, PNG, WEBP or PDF receipt.')
      return
    }
    setBusy(true)
    const ready = picked.type === 'application/pdf' ? picked : await compressImage(picked, { maxEdge: MAX_EDGE })
    setBusy(false)
    if (ready.size > RECEIPT_RULES.maxBytes) {
      setLocalError('This file is larger than 4 MB. Take a screenshot of the receipt instead.')
      return
    }
    onChange(ready)
  }

  const shownError = localError ?? error
  const errorId = `${inputId}-error`

  return (
    <div>
      <input
        ref={inputRef}
        id={inputId}
        type="file"
        accept={RECEIPT_RULES.accept}
        className="sr-only"
        disabled={disabled}
        aria-invalid={Boolean(shownError)}
        aria-describedby={shownError ? errorId : undefined}
        onChange={(e) => {
          void accept(e.target.files?.[0])
          e.target.value = ''
        }}
      />
      {file ? (
        <div className="flex items-center gap-4 rounded-2xl border border-gold-500/30 bg-gold-500/[0.05] p-3">
          <div className="relative size-20 shrink-0 overflow-hidden rounded-xl border border-white/10 bg-ink-950">
            {preview ? (
              // eslint-disable-next-line @next/next/no-img-element -- local object URL preview
              <img src={preview} alt="Receipt preview" className="size-full object-cover" />
            ) : (
              <span className="flex size-full items-center justify-center">
                <FileText className="size-8 text-gold-300" aria-hidden />
              </span>
            )}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-ivory">{file.name}</p>
            <p className="text-xs text-smoke">{(file.size / 1024 / 1024).toFixed(2)} MB · ready to upload</p>
            <div className="mt-2 flex gap-2">
              <button
                type="button"
                onClick={() => inputRef.current?.click()}
                disabled={disabled}
                className="inline-flex items-center gap-1 text-xs font-semibold text-gold-300 hover:underline"
              >
                <RefreshCw className="size-3.5" aria-hidden /> Replace
              </button>
              <button
                type="button"
                onClick={() => onChange(null)}
                disabled={disabled}
                className="inline-flex items-center gap-1 text-xs font-semibold text-ember-300 hover:underline"
              >
                <X className="size-3.5" aria-hidden /> Remove
              </button>
            </div>
          </div>
        </div>
      ) : (
        <label
          htmlFor={inputId}
          onDragOver={(e) => {
            e.preventDefault()
            setDragging(true)
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault()
            setDragging(false)
            void accept(e.dataTransfer.files?.[0])
          }}
          className={cn(
            'flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-9 text-center transition-colors',
            dragging ? 'border-gold-400 bg-gold-500/10' : 'border-white/15 bg-ink-950/50 hover:border-gold-500/50',
            shownError && 'border-ember-500/60',
            disabled && 'pointer-events-none opacity-60',
          )}
        >
          {busy ? <Spinner className="size-7 text-gold-300" /> : <ImageUp className="size-8 text-gold-300" aria-hidden />}
          <span className="mt-3 text-sm font-semibold text-ivory">
            {busy ? 'Preparing receipt…' : 'Tap to upload your receipt'}
          </span>
          <span className="mt-1 text-xs text-smoke">or drag it here · {RECEIPT_RULES.label}</span>
        </label>
      )}
      {shownError && (
        <p id={errorId} role="alert" className="mt-1.5 text-sm text-ember-300">
          {shownError}
        </p>
      )}
    </div>
  )
}
