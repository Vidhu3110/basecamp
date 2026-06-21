import { motion, AnimatePresence } from 'framer-motion'

/**
 * Page transition wrapper: 200ms fade+slide-up.
 * Replaces CSS .page-enter animation with Framer Motion.
 */
const pageTransition = {
  duration: 0.2,
  ease: [0.16, 1, 0.3, 1],
}

export default function PageTransition({ children, pageKey }) {
  return (
    <AnimatePresence mode="wait">
      <motion.div
        key={pageKey}
        initial={false}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -4 }}
        transition={pageTransition}
      >
        {children}
      </motion.div>
    </AnimatePresence>
  )
}
