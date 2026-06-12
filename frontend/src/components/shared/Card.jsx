import { forwardRef } from 'react'
import { motion } from 'framer-motion'

const MotionDiv = motion.div

/**
 * Level 1 content card — near-solid, NO blur.
 * @param {string} moduleHue - CSS color for 2px left edge-glow
 * @param {boolean} hoverable - enable scale+shadow lift on hover
 */
const Card = forwardRef(function Card(
  { children, className = '', moduleHue, hoverable = true, style, ...props },
  ref
) {
  const edgeStyle = moduleHue
    ? { borderLeft: `2px solid ${moduleHue}`, ...style }
    : style

  if (!hoverable) {
    return (
      <div
        ref={ref}
        className={`card ${className}`}
        style={edgeStyle}
        {...props}
      >
        {children}
      </div>
    )
  }

  return (
    <MotionDiv
      ref={ref}
      className={`card ${className}`}
      style={edgeStyle}
      whileHover={{ scale: 1.01, boxShadow: 'var(--glass-shadow-lg)' }}
      transition={{ type: 'spring', stiffness: 400, damping: 25 }}
      {...props}
    >
      {children}
    </MotionDiv>
  )
})

export default Card
