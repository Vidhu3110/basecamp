/**
 * Small colored pill for status/priority/difficulty labels.
 * @param {string} color - text color
 * @param {string} bg - background color (defaults to color at 10% opacity)
 * @param {string} borderColor - border color (defaults to color at 20% opacity)
 */
export default function Badge({
  children,
  color = 'var(--text-muted)',
  bg,
  borderColor,
  className = '',
  style,
  ...props
}) {
  return (
    <span
      className={`inline-flex items-center justify-center px-2 py-0.5 text-[0.65rem] font-bold rounded-full uppercase tracking-wide border whitespace-nowrap ${className}`}
      style={{
        color,
        backgroundColor: bg || `color-mix(in srgb, ${color} 10%, transparent)`,
        borderColor: borderColor || `color-mix(in srgb, ${color} 20%, transparent)`,
        ...style,
      }}
      {...props}
    >
      {children}
    </span>
  )
}
