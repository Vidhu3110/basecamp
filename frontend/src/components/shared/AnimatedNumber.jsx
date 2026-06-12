import { useEffect, useRef } from 'react'
import { useSpring, useMotionValue, motion } from 'framer-motion'

/**
 * Stat number that animates count-up on mount (400ms, ease-out).
 * Respects prefers-reduced-motion via CSS class check.
 *
 * @param {number} value - target number
 * @param {string} className - additional classes
 * @param {number} duration - animation duration in seconds
 */
export default function AnimatedNumber({
  value,
  className = '',
  duration = 0.4,
  style,
}) {
  const ref = useRef(null)
  const motionValue = useMotionValue(0)
  const springValue = useSpring(motionValue, {
    duration: duration * 1000,
    bounce: 0,
  })

  useEffect(() => {
    // Check prefers-reduced-motion
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (prefersReduced) {
      if (ref.current) ref.current.textContent = Math.round(value)
      return
    }
    motionValue.set(value)
  }, [value, motionValue])

  useEffect(() => {
    const unsubscribe = springValue.on('change', (v) => {
      if (ref.current) {
        ref.current.textContent = Math.round(v)
      }
    })
    return unsubscribe
  }, [springValue])

  return (
    <motion.span
      ref={ref}
      className={`font-mono tabular-nums ${className}`}
      style={style}
    >
      0
    </motion.span>
  )
}
