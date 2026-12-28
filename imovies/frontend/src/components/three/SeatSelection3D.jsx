import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import {
  createAisleTileTexture,
  createAfterDraw,
  createDefaultScreenTexture,
  detectSoftwareWebGL,
  isWebGLAvailable
} from "./webglUtils";
const COLOR_AVAILABLE = new THREE.Color(3816005);
const COLOR_PREMIUM = new THREE.Color(10092544);
const COLOR_SELECTED = new THREE.Color(16718362);
const COLOR_LOCKED = new THREE.Color(14251782);
const COLOR_BOOKED = new THREE.Color(1579037);
const COLOR_DISABLED = new THREE.Color(789519);
function SeatSelection3D({
  seats,
  rows,
  columns,
  selectedSeatIds,
  bookedSeats,
  lockedByOthers,
  lockedByMe,
  backdropUrl,
  movieTitle,
  onToggleSeat,
  focusSeatId,
  resetSignal = 0
}) {
  const containerRef = useRef(null);
  const [webglError, setWebglError] = useState(false);
  const [hoveredInfo, setHoveredInfo] = useState(null);
  const selectedRef = useRef(selectedSeatIds);
  selectedRef.current = selectedSeatIds;
  const bookedRef = useRef(bookedSeats);
  bookedRef.current = bookedSeats;
  const lockedOtherRef = useRef(lockedByOthers);
  lockedOtherRef.current = lockedByOthers;
  const lockedMeRef = useRef(lockedByMe);
  lockedMeRef.current = lockedByMe;
  const toggleRef = useRef(onToggleSeat);
  toggleRef.current = onToggleSeat;
  const updateColorsRef = useRef(null);
  const animateToSeatRef = useRef(null);
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    if (!isWebGLAvailable()) {
      setWebglError(true);
      return;
    }
    const isSoftwareGl = detectSoftwareWebGL();
    const width = container.clientWidth || 800;
    const height = container.clientHeight || 520;
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(328965);
    scene.fog = new THREE.FogExp2(328965, 0.02);
    const camera = new THREE.PerspectiveCamera(50, width / height, 0.1, 100);
    const overviewPos = new THREE.Vector3(0, 13.5, 19.5);
    const overviewTarget = new THREE.Vector3(0, 1.5, -2);
    camera.position.copy(overviewPos);
    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: "high-performance"
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    container.appendChild(renderer.domElement);
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.target.copy(overviewTarget);
    controls.minDistance = 4;
    controls.maxDistance = 30;
    controls.minPolarAngle = 0.25;
    controls.maxPolarAngle = Math.PI / 2.02;
    controls.minAzimuthAngle = -Math.PI / 2.4;
    controls.maxAzimuthAngle = Math.PI / 2.4;
    scene.add(new THREE.HemisphereLight(6580354, 1443077, 0.85));
    const key = new THREE.DirectionalLight(16773610, 1.1);
    key.position.set(10, 18, 12);
    scene.add(key);
    const screenGlow = new THREE.PointLight(16718362, 24, 30, 1.7);
    screenGlow.position.set(0, 4.5, -10.5);
    scene.add(screenGlow);
    const aisleTex = createAisleTileTexture(renderer);
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(34, 36),
      new THREE.MeshStandardMaterial({ map: aisleTex, roughness: 0.45, metalness: 0.15 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, 0, 2);
    scene.add(floor);
    const ledMat = new THREE.MeshStandardMaterial({ color: 16718362, emissive: 16718362, emissiveIntensity: 2 });
    for (let z = -10; z <= 14; z += 4.5) {
      [-14.5, 14.5].forEach((x) => {
        const strip = new THREE.Mesh(new THREE.BoxGeometry(0.1, 8.5, 0.12), ledMat);
        strip.position.set(x, 4.3, z);
        scene.add(strip);
      });
    }
    const fallbackTex = createDefaultScreenTexture(movieTitle);
    const screenMat = new THREE.MeshBasicMaterial({ map: fallbackTex });
    const screenMesh = new THREE.Mesh(new THREE.PlaneGeometry(18.5, 7.6), screenMat);
    screenMesh.position.set(0, 4.8, -12.6);
    scene.add(screenMesh);
    const frame = new THREE.Mesh(
      new THREE.BoxGeometry(19.3, 8.4, 0.35),
      new THREE.MeshStandardMaterial({ color: 723728, roughness: 0.4, metalness: 0.6 })
    );
    frame.position.set(0, 4.8, -12.82);
    scene.add(frame);
    let loadedTex = null;
    if (backdropUrl) {
      const loader = new THREE.TextureLoader();
      loader.setCrossOrigin("anonymous");
      loader.load(backdropUrl, (tex) => {
        tex.colorSpace = THREE.SRGBColorSpace;
        loadedTex = tex;
        screenMat.map = tex;
        screenMat.needsUpdate = true;
        requestRender();
      });
    }
    const seatCount = seats.length;
    const cushionGeo = new THREE.BoxGeometry(0.84, 0.24, 0.8);
    const backGeo = new THREE.BoxGeometry(0.84, 0.96, 0.22);
    const cushionMat = new THREE.MeshStandardMaterial({
      color: 16777215,
      roughness: 0.62,
      metalness: 0.08
    });
    const backMat = new THREE.MeshStandardMaterial({
      color: 16777215,
      roughness: 0.68,
      metalness: 0.05
    });
    const cushions = new THREE.InstancedMesh(cushionGeo, cushionMat, seatCount);
    const backs = new THREE.InstancedMesh(backGeo, backMat, seatCount);
    cushions.layers.set(1);
    backs.layers.set(1);
    const seatPositions = [];
    const colSpacing = 1.25;
    const rowSpacing = 1.55;
    const xCenter = (columns + 1) / 2;
    const dummy = new THREE.Object3D();
    const syncSeatTransformsAndColors = () => {
      const selSet = new Set(selectedRef.current);
      for (let i = 0; i < seatCount; i++) {
        const s = seats[i];
        const x = (s.gridCol - xCenter) * colSpacing;
        const z = -6.5 + (s.gridRow - 1) * rowSpacing;
        const baseHeight = (s.gridRow - 1) * 0.32;
        const isSelected = selSet.has(s.seatId);
        const lift = isSelected ? 0.34 : 0;
        if (!seatPositions[i]) {
          seatPositions[i] = new THREE.Vector3(x, baseHeight + 0.5, z);
        }
        dummy.position.set(x, baseHeight + 0.32 + lift, z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.setScalar(isSelected ? 1.07 : 1);
        dummy.updateMatrix();
        cushions.setMatrixAt(i, dummy.matrix);
        dummy.position.set(x, baseHeight + 0.8 + lift, z + 0.32);
        dummy.rotation.set(-0.09, 0, 0);
        dummy.scale.setScalar(isSelected ? 1.07 : 1);
        dummy.updateMatrix();
        backs.setMatrixAt(i, dummy.matrix);
        let col = COLOR_AVAILABLE;
        if (s.disabled) col = COLOR_DISABLED;
        else if (bookedRef.current.has(s.seatId)) col = COLOR_BOOKED;
        else if (isSelected) col = COLOR_SELECTED;
        else if (lockedOtherRef.current.has(s.seatId)) col = COLOR_LOCKED;
        else if (lockedMeRef.current.has(s.seatId)) col = COLOR_SELECTED;
        else if (s.category === "PREMIUM" || s.category === "RECLINER") col = COLOR_PREMIUM;
        cushions.setColorAt(i, col);
        backs.setColorAt(i, col);
      }
      cushions.instanceMatrix.needsUpdate = true;
      backs.instanceMatrix.needsUpdate = true;
      if (cushions.instanceColor) cushions.instanceColor.needsUpdate = true;
      if (backs.instanceColor) backs.instanceColor.needsUpdate = true;
      cushions.computeBoundingSphere();
      backs.computeBoundingSphere();
    };
    syncSeatTransformsAndColors();
    scene.add(cushions, backs);
    let transitionPos = null;
    let transitionTarget = null;
    controls.addEventListener("start", () => {
      transitionPos = null;
      transitionTarget = null;
    });
    const raycaster = new THREE.Raycaster();
    raycaster.layers.set(1);
    const pointer = new THREE.Vector2();
    let lastHover = 0;
    const getHitSeatIndex = (event) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = (event.clientX - rect.left) / rect.width * 2 - 1;
      pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects([backs, cushions], false);
      if (hits.length > 0 && typeof hits[0].instanceId === "number") {
        return hits[0].instanceId;
      }
      return null;
    };
    const onPointerMove = (e) => {
      const now = Date.now();
      if (now - lastHover < 40) return;
      lastHover = now;
      const idx = getHitSeatIndex(e);
      if (idx === null) {
        setHoveredInfo(null);
        renderer.domElement.style.cursor = "grab";
        return;
      }
      const seat = seats[idx];
      const status = bookedRef.current.has(seat.seatId) ? "Booked" : lockedOtherRef.current.has(seat.seatId) ? "Locked" : selectedRef.current.includes(seat.seatId) ? "Selected" : "Available";
      setHoveredInfo({ seatId: seat.seatId, category: seat.category, status });
      renderer.domElement.style.cursor = status === "Booked" || status === "Locked" ? "not-allowed" : "pointer";
    };
    let downPos = { x: 0, y: 0 };
    const onPointerDown = (e) => {
      downPos = { x: e.clientX, y: e.clientY };
    };
    const onPointerUp = (e) => {
      const dist = Math.hypot(e.clientX - downPos.x, e.clientY - downPos.y);
      if (dist > 6) return;
      const idx = getHitSeatIndex(e);
      if (idx === null) return;
      const seat = seats[idx];
      if (!seat.disabled && !bookedRef.current.has(seat.seatId) && !lockedOtherRef.current.has(seat.seatId)) {
        toggleRef.current(seat.seatId);
      }
    };
    renderer.domElement.addEventListener("pointermove", onPointerMove);
    renderer.domElement.addEventListener("pointerdown", onPointerDown);
    renderer.domElement.addEventListener("pointerup", onPointerUp);
    let renderBusy = false;
    let renderDirty = false;
    let frameId = 0;
    let disposed = false;
    const afterDraw = createAfterDraw(renderer);
    const requestRender = () => {
      if (disposed) return;
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame(() => {
        if (disposed) return;
        renderDirty = false;
        if (transitionPos && transitionTarget) {
          camera.position.lerp(transitionPos, isSoftwareGl ? 0.45 : 0.12);
          controls.target.lerp(transitionTarget, isSoftwareGl ? 0.45 : 0.12);
          if (camera.position.distanceTo(transitionPos) < 0.08) {
            camera.position.copy(transitionPos);
            controls.target.copy(transitionTarget);
            transitionPos = null;
            transitionTarget = null;
          } else {
            renderDirty = true;
          }
        }
        controls.update();
        renderer.render(scene, camera);
        const done = () => {
          renderBusy = false;
          if (renderDirty) requestRender();
        };
        if (isSoftwareGl) afterDraw(done);
        else done();
      });
    };
    controls.addEventListener("change", requestRender);
    updateColorsRef.current = () => {
      syncSeatTransformsAndColors();
      requestRender();
    };
    animateToSeatRef.current = (seatId) => {
      if (!seatId) {
        transitionPos = overviewPos.clone();
        transitionTarget = overviewTarget.clone();
      } else {
        const idx = seats.findIndex((s) => s.seatId === seatId);
        if (idx >= 0 && seatPositions[idx]) {
          const p = seatPositions[idx];
          transitionPos = new THREE.Vector3(p.x, p.y + 1.1, p.z + 0.1);
          transitionTarget = new THREE.Vector3(0, 4.7, -12.6);
        }
      }
      requestRender();
    };
    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth || 800;
      const h = container.clientHeight || 520;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      requestRender();
    };
    window.addEventListener("resize", handleResize);
    requestRender();
    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener("resize", handleResize);
      renderer.domElement.removeEventListener("pointermove", onPointerMove);
      renderer.domElement.removeEventListener("pointerdown", onPointerDown);
      renderer.domElement.removeEventListener("pointerup", onPointerUp);
      controls.dispose();
      aisleTex.dispose();
      fallbackTex.dispose();
      loadedTex?.dispose();
      cushionGeo.dispose();
      backGeo.dispose();
      cushionMat.dispose();
      backMat.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [seats, rows, columns, backdropUrl, movieTitle]);
  useEffect(() => {
    updateColorsRef.current?.();
  }, [selectedSeatIds, bookedSeats, lockedByOthers, lockedByMe]);
  useEffect(() => {
    if (focusSeatId) animateToSeatRef.current?.(focusSeatId);
  }, [focusSeatId]);
  useEffect(() => {
    if (resetSignal > 0) animateToSeatRef.current?.(null);
  }, [resetSignal]);
  if (webglError) {
    return <div className="flex flex-col items-center justify-center h-[420px] rounded-xl bg-[#111115] border border-white/10 text-center p-6">
        <p className="font-display font-semibold text-white text-lg">3D Hall Preview Unavailable</p>
        <p className="text-sm text-white/60 mt-2 max-w-sm">
          Your device does not currently support WebGL. Switch to the 2D Kiosk view above to select your seats.
        </p>
      </div>;
  }
  return <div className="relative w-full h-[460px] md:h-[520px] rounded-xl overflow-hidden border border-white/10 bg-[#050505]">
      <div ref={containerRef} className="w-full h-full" />
      {hoveredInfo && <div className="pointer-events-none absolute top-3 left-3 px-3 py-1.5 rounded-md bg-[#111115]/95 border border-white/15 text-xs text-white flex items-center gap-2">
          <span className="font-mono-tabular font-semibold text-[#FF1A1A]">{hoveredInfo.seatId}</span>
          <span aria-hidden="true" className="text-white/30">·</span>
          <span>{hoveredInfo.category}</span>
          <span aria-hidden="true" className="text-white/30">·</span>
          <span className="text-white/70">{hoveredInfo.status}</span>
        </div>}
      <div className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 px-3 py-1 rounded-md bg-[#111115]/90 border border-white/10 text-[11px] text-white/65 whitespace-nowrap">
        Drag to orbit · Scroll to zoom · Click any available seat
      </div>
    </div>;
}
export {
  SeatSelection3D
};
