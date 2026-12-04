interface BrandProps {
  onClick?: () => void
  compact?: boolean
}

export function Brand({ onClick, compact = false }: BrandProps) {
  return (
    <button className={`brand ${compact ? 'brand--compact' : ''}`} onClick={onClick} aria-label="纸上花事首页">
      <svg className="brand__mark" viewBox="0 0 42 42" fill="none" aria-hidden="true">
        <path d="M21 20C12 18 9 12 11 7c6-1 11 3 10 13Z" stroke="currentColor" strokeWidth="1.2" />
        <path d="M21 20c8-2 12-8 10-13-6-1-11 4-10 13Z" stroke="currentColor" strokeWidth="1.2" />
        <path d="M21 21c-7 4-8 10-4 14 6 0 9-6 4-14Z" stroke="currentColor" strokeWidth="1.2" />
        <path d="M21 21c7 4 8 10 4 14-6 0-9-6-4-14Z" stroke="currentColor" strokeWidth="1.2" />
        <circle cx="21" cy="21" r="2.2" fill="currentColor" />
      </svg>
      <span className="brand__type">
        <span className="brand__cn">纸上花事</span>
        <span className="brand__en">POETRY IN BLOOM</span>
      </span>
    </button>
  )
}
