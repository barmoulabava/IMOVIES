import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { BrandLogo } from "../common/BrandLogo";
import { TheatreHall3D } from "./TheatreHall3D";
import { isWeakDevice, isWebGLAvailable, prefersReducedMotion } from "./webglUtils";
function IntroFlythrough({ backdropUrl, backdropUrls, onFinish }) {
  const reduced = prefersReducedMotion();
  const use2DFallback = reduced || !isWebGLAvailable() || isWeakDevice();
  const [phase, setPhase] = useState(use2DFallback ? "logo" : "fly");
  useEffect(() => {
    if (reduced) {
      setPhase("done");
      onFinish();
      return;
    }
    if (use2DFallback) return;
    const safety = window.setTimeout(() => {
      setPhase("logo");
    }, 3100);
    return () => window.clearTimeout(safety);
  }, [reduced, use2DFallback, onFinish]);
  useEffect(() => {
    if (phase === "logo") {
      const t = window.setTimeout(() => {
        setPhase("done");
        onFinish();
      }, use2DFallback ? 900 : 950);
      return () => window.clearTimeout(t);
    }
  }, [phase, onFinish, use2DFallback]);
  if (phase === "done") return null;
  return <motion.div
    className="fixed inset-0 z-[100] bg-[#050505] overflow-hidden"
    initial={{ opacity: 1 }}
    exit={{ opacity: 0 }}
    transition={{ duration: 0.45 }}
  >
      {use2DFallback ? <div className="absolute inset-0">
          {backdropUrl && <img
    src={backdropUrl}
    alt=""
    className="w-full h-full object-cover opacity-25 scale-105"
  />}
          <div
    className="absolute inset-0"
    style={{
      background: "radial-gradient(circle at center, rgba(255,26,26,0.22) 0%, rgba(5,5,5,0.88) 55%, #050505 100%)"
    }}
  />
        </div> : <TheatreHall3D
    mode="intro"
    backdropUrl={backdropUrl}
    backdropUrls={backdropUrls}
    movieTitle="WELCOME TO IMOVIES"
    onIntroComplete={() => setPhase("logo")}
  />}

      <AnimatePresence>
        {phase === "logo" && <motion.div
    initial={{ opacity: 0, scale: 0.9 }}
    animate={{ opacity: 1, scale: 1 }}
    exit={{ opacity: 0 }}
    transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
    className="absolute inset-0 flex flex-col items-center justify-center bg-black/50"
  >
            <BrandLogo size="lg" />
            <p className="text-xs tracking-[0.26em] text-white/75 mt-3 uppercase">
              Unlimited Movies &amp; 3D Halls
            </p>
          </motion.div>}
      </AnimatePresence>

      <button
    type="button"
    onClick={() => {
      setPhase("done");
      onFinish();
    }}
    className="absolute bottom-6 right-6 z-20 px-4 py-2 text-xs font-medium text-white bg-[#111115]/90 border border-white/20 rounded-lg hover:border-[#FF1A1A] transition-colors whitespace-nowrap"
  >
        Skip Intro
      </button>
    </motion.div>;
}
export {
  IntroFlythrough
};
