import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';

const EASE_OUT = [0.23, 1, 0.32, 1];

// Fades/slides each routed page in on mount and back out on navigation —
// keyed by pathname so AnimatePresence treats every route as a distinct
// element instead of morphing between them. Respects prefers-reduced-motion
// by collapsing to an instant, opacity-only swap.
export function PageTransition({ routeKey, children }) {
  const reduceMotion = useReducedMotion();

  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.div
        key={routeKey}
        initial={{ opacity: 0, y: reduceMotion ? 0 : 12 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: reduceMotion ? 0 : -8 }}
        transition={{ duration: reduceMotion ? 0.01 : 0.22, ease: EASE_OUT }}
      >
        {children}
      </motion.div>
    </AnimatePresence>
  );
}
