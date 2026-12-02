export default function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <span className="brand-lockup">
      <span className="brand-mark" aria-hidden="true">
        <svg viewBox="0 0 34 34" fill="none" role="presentation">
          <rect x="1" y="1" width="32" height="32" rx="10" fill="currentColor" fillOpacity=".11" />
          <path d="M9 24v-6M15 24V10M21 24v-9M27 24V6" stroke="currentColor" strokeWidth="3.1" strokeLinecap="round"/>
          <path d="M7 27h21" stroke="currentColor" strokeWidth="1.1" opacity=".4"/>
        </svg>
      </span>
      {!compact && <span className="brand-name">DASH<span>BOARD</span><span className="brand-dot">.</span></span>}
    </span>
  )
}
