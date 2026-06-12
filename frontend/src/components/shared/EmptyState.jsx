/**
 * Unified empty state: centered Lucide icon at 40px in module hue,
 * one muted sentence, one ghost-button CTA.
 */
export default function EmptyState({
  icon: Icon,
  iconColor = 'var(--accent)',
  title = 'Nothing here yet',
  description,
  actionLabel,
  onAction,
}) {
  return (
    <div className="flex flex-col items-center justify-center py-16 px-4 text-center">
      {Icon && (
        <div
          className="w-16 h-16 rounded-2xl flex items-center justify-center mb-4"
          style={{
            backgroundColor: `color-mix(in srgb, ${iconColor} 10%, transparent)`,
            color: iconColor,
          }}
        >
          <Icon size={40} strokeWidth={1.5} />
        </div>
      )}
      <p className="text-sm font-medium text-foreground-muted mb-1">{title}</p>
      {description && (
        <p className="text-xs text-foreground-muted opacity-60 max-w-xs">{description}</p>
      )}
      {actionLabel && onAction && (
        <button
          onClick={onAction}
          className="btn btn-ghost mt-4 text-xs gap-1.5"
          style={{ color: iconColor }}
        >
          {actionLabel}
        </button>
      )}
    </div>
  )
}
