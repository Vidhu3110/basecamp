/** Animated Siri-style waveform icon */
export default function SiriWavesIcon({ size = 22, className = '', animated = true }) {
  const bars = [
    { x: 3, h: 8, delay: '0s' },
    { x: 7.5, h: 14, delay: '0.12s' },
    { x: 12, h: 18, delay: '0.24s' },
    { x: 16.5, h: 14, delay: '0.36s' },
    { x: 21, h: 8, delay: '0.48s' },
  ]

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      className={className}
      aria-hidden
    >
      <defs>
        <linearGradient id="siri-wave-grad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#a78bfa" />
          <stop offset="45%" stopColor="#6366f1" />
          <stop offset="100%" stopColor="#38bdf8" />
        </linearGradient>
      </defs>
      {bars.map((bar, i) => (
        <rect
          key={i}
          x={bar.x}
          y={12 - bar.h / 2}
          width={2.5}
          height={bar.h}
          rx={1.25}
          fill="url(#siri-wave-grad)"
          className={animated ? 'siri-wave-bar' : undefined}
          style={animated ? { animationDelay: bar.delay } : undefined}
        />
      ))}
    </svg>
  )
}