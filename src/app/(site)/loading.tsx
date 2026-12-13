/** Shown while a public page streams in: a gold shimmer on the brand mark. */
export default function SiteLoading() {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-5" role="status" aria-live="polite">
      <div className="relative size-16" aria-hidden>
        <span className="absolute inset-0 animate-spin rounded-full border-2 border-gold-500/15 border-t-gold-400 [animation-duration:1.1s]" />
        <span className="absolute inset-3 rounded-full bg-gold-500/10 blur-md" />
        <svg viewBox="0 0 24 24" className="absolute inset-0 m-auto size-6 text-gold-400">
          <path fill="currentColor" d="M12 3 22 20H2z" />
        </svg>
      </div>
      <p className="text-xs font-semibold uppercase tracking-[0.3em] text-mist">Loading…</p>
    </div>
  )
}
