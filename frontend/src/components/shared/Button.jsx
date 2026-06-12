import { forwardRef } from 'react'
import { motion } from 'framer-motion'

const MotionButton = motion.button

const VARIANTS = {
  primary: 'btn btn-primary',
  ghost: 'btn btn-ghost',
  danger: 'btn btn-danger',
  secondary: 'btn btn-secondary',
  glass: 'btn btn-glass',
  icon: 'icon-btn',
}

/**
 * Unified Button with Framer Motion whileTap.
 * @param {'primary'|'ghost'|'danger'|'secondary'|'glass'|'icon'} variant
 */
const Button = forwardRef(function Button(
  { children, variant = 'primary', className = '', ...props },
  ref
) {
  return (
    <MotionButton
      ref={ref}
      className={`${VARIANTS[variant] || VARIANTS.primary} ${className}`}
      whileTap={{ scale: 0.97 }}
      transition={{ type: 'spring', stiffness: 500, damping: 30 }}
      {...props}
    >
      {children}
    </MotionButton>
  )
})

export default Button
