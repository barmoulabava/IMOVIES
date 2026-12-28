import * as THREE from "three";
let cachedSoftwareFlag = null;
function detectSoftwareWebGL() {
  if (cachedSoftwareFlag !== null) return cachedSoftwareFlag;
  try {
    const canvas = document.createElement("canvas");
    const gl = canvas.getContext("webgl2") || canvas.getContext("webgl");
    if (!gl) {
      cachedSoftwareFlag = true;
      return true;
    }
    const ext = gl.getExtension("WEBGL_debug_renderer_info");
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || "");
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    cachedSoftwareFlag = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    return cachedSoftwareFlag;
  } catch {
    cachedSoftwareFlag = true;
    return true;
  }
}
function isWebGLAvailable() {
  try {
    const canvas = document.createElement("canvas");
    const gl = canvas.getContext("webgl2") || canvas.getContext("webgl");
    if (!gl) return false;
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return true;
  } catch {
    return false;
  }
}
function prefersReducedMotion() {
  if (typeof window === "undefined" || !window.matchMedia) return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}
function isWeakDevice() {
  if (typeof window === "undefined") return true;
  if (prefersReducedMotion()) return true;
  try {
    const nav = navigator;
    if (nav.connection?.saveData) return true;
    if (typeof nav.deviceMemory === "number" && nav.deviceMemory <= 2) return true;
    if (typeof nav.hardwareConcurrency === "number" && nav.hardwareConcurrency <= 2) return true;
  } catch {
  }
  return false;
}
function createAisleTileTextures(renderer) {
  const size = 512;
  const albedo = document.createElement("canvas");
  albedo.width = size;
  albedo.height = size;
  const ctx = albedo.getContext("2d");
  const rough = document.createElement("canvas");
  rough.width = size;
  rough.height = size;
  const rctx = rough.getContext("2d");
  ctx.fillStyle = "#07070a";
  ctx.fillRect(0, 0, size, size);
  rctx.fillStyle = "#d8d8d8";
  rctx.fillRect(0, 0, size, size);
  const tiles = 4;
  const step = size / tiles;
  const seedRand = (n) => {
    const x = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
    return x - Math.floor(x);
  };
  for (let x = 0; x < tiles; x++) {
    for (let y = 0; y < tiles; y++) {
      const idx = x * tiles + y + 1;
      const base = 18 + Math.floor(seedRand(idx) * 14);
      const blueBias = 4 + Math.floor(seedRand(idx + 31) * 6);
      const px = x * step + 3;
      const py = y * step + 3;
      const pw = step - 6;
      const ph = step - 6;
      ctx.fillStyle = `rgb(${base}, ${base + 1}, ${base + blueBias})`;
      ctx.fillRect(px, py, pw, ph);
      for (let g = 0; g < 90; g++) {
        const gx = px + seedRand(idx * 100 + g) * pw;
        const gy = py + seedRand(idx * 200 + g + 17) * ph;
        const gs = 1 + seedRand(idx * 300 + g) * 2.5;
        const alpha = 0.03 + seedRand(idx * 400 + g) * 0.05;
        ctx.fillStyle = seedRand(idx * 500 + g) > 0.5 ? `rgba(190,205,235,${alpha})` : `rgba(5,5,8,${alpha * 1.4})`;
        ctx.fillRect(gx, gy, gs, gs);
      }
      ctx.strokeStyle = "rgba(130, 145, 175, 0.09)";
      ctx.lineWidth = 1.5;
      ctx.strokeRect(px + 1, py + 1, pw - 2, ph - 2);
      const rv = 48 + Math.floor(seedRand(idx + 77) * 40);
      rctx.fillStyle = `rgb(${rv}, ${rv}, ${rv})`;
      rctx.fillRect(px, py, pw, ph);
    }
  }
  const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const map = new THREE.CanvasTexture(albedo);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(2, 11);
  map.anisotropy = maxAniso;
  const roughnessMap = new THREE.CanvasTexture(rough);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(2, 11);
  roughnessMap.anisotropy = maxAniso;
  return { map, roughnessMap };
}
function createAisleTileTexture(renderer) {
  return createAisleTileTextures(renderer).map;
}
function createDefaultScreenTexture(title) {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 460;
  const ctx = canvas.getContext("2d");
  const grad = ctx.createRadialGradient(512, 220, 30, 512, 230, 590);
  grad.addColorStop(0, "#f7fbff");
  grad.addColorStop(0.45, "#dcebff");
  grad.addColorStop(0.82, "#a7ccf5");
  grad.addColorStop(1, "#6f9ad6");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  const vig = ctx.createRadialGradient(512, 230, 260, 512, 230, 620);
  vig.addColorStop(0, "rgba(255,255,255,0)");
  vig.addColorStop(1, "rgba(35,55,95,0.22)");
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  if (title) {
    ctx.fillStyle = "rgba(25, 40, 72, 0.22)";
    ctx.font = "600 32px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(title.slice(0, 36).toUpperCase(), 512, 242);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
function createSoftGlowTexture(innerRgba, midRgba) {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");
  const g = ctx.createRadialGradient(128, 128, 4, 128, 128, 126);
  g.addColorStop(0, innerRgba);
  g.addColorStop(0.4, midRgba);
  g.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
function createAfterDraw(renderer) {
  return (cb) => {
    try {
      const gl = renderer.getContext();
      if (gl && typeof gl.fenceSync === "function") {
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (state === gl.UNSIGNALED) {
            window.setTimeout(poll, 6);
          } else {
            if (sync) gl.deleteSync(sync);
            window.setTimeout(cb, 80);
          }
        };
        return window.setTimeout(poll, 6);
      }
    } catch {
    }
    return window.setTimeout(cb, 80);
  };
}
export {
  createAfterDraw,
  createAisleTileTexture,
  createAisleTileTextures,
  createDefaultScreenTexture,
  createSoftGlowTexture,
  detectSoftwareWebGL,
  isWeakDevice,
  isWebGLAvailable,
  prefersReducedMotion
};
