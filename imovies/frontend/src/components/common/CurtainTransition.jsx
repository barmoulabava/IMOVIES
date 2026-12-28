import { useEffect, useState } from "react";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
function CurtainTransition({ routeKey }) {
  const prefersReduced = useReducedMotion();
  const [visible, setVisible] = useState(false);
  const isMovieOpen = routeKey.startsWith("/movies/");
  useEffect(() => {
    if (prefersReduced) {
      setVisible(false);
      return;
    }
    setVisible(true);
    const durationMs = isMovieOpen ? 680 : 440;
    const timer = window.setTimeout(() => setVisible(false), durationMs);
    return () => window.clearTimeout(timer);
  }, [routeKey, isMovieOpen, prefersReduced]);
  if (prefersReduced) return null;
  return <AnimatePresence>
      {visible && <div
    aria-hidden="true"
    className="fixed inset-0 z-[60] pointer-events-none flex overflow-hidden"
  >
          {
    /* Left drape */
  }
          <motion.div
    key={`l-${routeKey}`}
    initial={{ x: "0%" }}
    animate={{ x: "-102%" }}
    exit={{ opacity: 0 }}
    transition={{
      duration: isMovieOpen ? 0.65 : 0.42,
      ease: [0.76, 0, 0.24, 1]
    }}
    className="w-1/2 h-full relative"
    style={{
      background: isMovieOpen ? "repeating-linear-gradient(90deg, #050505 0px, #111115 24px, #C90000 58px, #050505 88px), linear-gradient(90deg, #050505 0%, #C90000 94%, #FF1A1A 100%)" : "linear-gradient(90deg, #050505 0%, #111115 58%, #C90000 96%, #FF1A1A 100%)",
      boxShadow: "inset -22px 0 42px rgba(5,5,5,0.72)"
    }}
  />
          {
    /* Right drape */
  }
          <motion.div
    key={`r-${routeKey}`}
    initial={{ x: "0%" }}
    animate={{ x: "102%" }}
    exit={{ opacity: 0 }}
    transition={{
      duration: isMovieOpen ? 0.65 : 0.42,
      ease: [0.76, 0, 0.24, 1]
    }}
    className="w-1/2 h-full relative"
    style={{
      background: isMovieOpen ? "repeating-linear-gradient(270deg, #050505 0px, #111115 24px, #C90000 58px, #050505 88px), linear-gradient(270deg, #050505 0%, #C90000 94%, #FF1A1A 100%)" : "linear-gradient(270deg, #050505 0%, #111115 58%, #C90000 96%, #FF1A1A 100%)",
      boxShadow: "inset 22px 0 42px rgba(5,5,5,0.72)"
    }}
  />
        </div>}
    </AnimatePresence>;
}
export {
  CurtainTransition
};
