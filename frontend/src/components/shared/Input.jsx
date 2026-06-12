import { forwardRef } from 'react'

/**
 * Unified Input with accent focus ring.
 * Supports both <input> and <textarea> via `as` prop.
 */
const Input = forwardRef(function Input(
  { className = '', as = 'input', ...props },
  ref
) {
  const Tag = as
  return (
    <Tag
      ref={ref}
      className={`input ${className}`}
      {...props}
    />
  )
})

export default Input
