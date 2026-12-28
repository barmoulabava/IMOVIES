import { useEffect, useRef } from "react";
import { isWeakDevice, prefersReducedMotion } from "../three/webglUtils";
function HeroAtmosphere() {
  const canvasRef = useRef(null);
  const disableMotion = prefersReducedMotion() || isWeakDevice();
  useEffect(() => {
    if (disableMotion) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    let rafId = 0;
    let width = 0;
    let height = 0;
    const resize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      width = parent.clientWidth;
      height = parent.clientHeight;
      canvas.width = width;
      canvas.height = height;
    };
    resize();
    window.addEventListener("resize", resize, { passive: true });
    const count = Math.min(34, Math.max(14, Math.floor(width / 46)));
    const particles = Array.from({ length: count }, (_, i) => ({
      x: Math.random() * width,
      y: Math.random() * height,
      r: 1 + Math.random() * 2,
      vx: 0.08 + Math.random() * 0.22,
      vy: -0.1 - Math.random() * 0.28,
      alpha: 0.14 + Math.random() * 0.34,
      crimson: i % 3 === 0
    }));
    const tick = () => {
      ctx.clearRect(0, 0, width, height);
      for (const p of particles) {
        p.x += p.vx;
        p.y += p.vy;
        if (p.y < -10) {
          p.y = height + 10;
          p.x = Math.random() * width;
        }
        if (p.x > width + 10) {
          p.x = -10;
        }
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = p.crimson ? `rgba(255, 26, 26, ${p.alpha})` : `rgba(255, 255, 255, ${p.alpha * 0.7})`;
        ctx.fill();
      }
      rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
    };
  }, [disableMotion]);
  return <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      {
    /* Subtle diagonal red projector light beams */
  }
      <div
    className="absolute -top-24 right-[8%] w-[420px] h-[140%] rotate-[24deg] opacity-30"
    style={{
      background: "linear-gradient(180deg, rgba(255,26,26,0.28) 0%, rgba(201,0,0,0.08) 42%, transparent 80%)",
      filter: "blur(36px)"
    }}
  />
      <div
    className="absolute -top-20 right-[34%] w-[260px] h-[130%] rotate-[14deg] opacity-20"
    style={{
      background: "linear-gradient(180deg, rgba(255,255,255,0.14) 0%, rgba(255,26,26,0.08) 45%, transparent 78%)",
      filter: "blur(40px)"
    }}
  />
      <div
    className="absolute -bottom-24 left-[4%] w-[360px] h-[260px] opacity-25 rounded-full"
    style={{
      background: "radial-gradient(circle, rgba(201,0,0,0.38) 0%, transparent 72%)",
      filter: "blur(48px)"
    }}
  />
      {!disableMotion && <canvas ref={canvasRef} className="absolute inset-0 w-full h-full" />}
    </div>;
}
export {
  HeroAtmosphere
};
