/** Sutna's own mark: something being said, in three voices. The bubble has the square corner of the
 * university's S, and the voices are its colours. */
export function Mark({ size = 32, plain = false }: { size?: number; plain?: boolean }) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden className="sutna-mark">
      <path d="M50 0A50 50 0 0 1 100 50V100H50A50 50 0 0 1 50 0Z" fill={plain ? "currentColor" : "var(--mark, #58286e)"} />
      <g strokeWidth="12" strokeLinecap="round" fill="none">
        <path d="M29 42V58" stroke="#fff" />
        <path d="M50 28V72" stroke="#f08d72" />
        <path d="M71 37V63" stroke="#63c3d3" />
      </g>
    </svg>
  );
}
