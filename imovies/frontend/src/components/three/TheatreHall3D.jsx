import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import {
  createAfterDraw,
  createAisleTileTextures,
  createDefaultScreenTexture,
  createSoftGlowTexture,
  detectSoftwareWebGL,
  isWebGLAvailable,
  prefersReducedMotion
} from "./webglUtils";
const _dummy = new THREE.Object3D();
const _color = new THREE.Color();
const _lookTarget = new THREE.Vector3(0, 3.85, -17.8);
function createRoundedRectShape(w, h, r) {
  const s = new THREE.Shape();
  const hw = w / 2;
  const hh = h / 2;
  s.moveTo(-hw + r, -hh);
  s.lineTo(hw - r, -hh);
  s.quadraticCurveTo(hw, -hh, hw, -hh + r);
  s.lineTo(hw, hh - r);
  s.quadraticCurveTo(hw, hh, hw - r, hh);
  s.lineTo(-hw + r, hh);
  s.quadraticCurveTo(-hw, hh, -hw, hh - r);
  s.lineTo(-hw, -hh + r);
  s.quadraticCurveTo(-hw, -hh, -hw + r, -hh);
  return s;
}
function createBackrestGeometry() {
  const shape = createRoundedRectShape(0.84, 1.04, 0.17);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.14,
    bevelEnabled: true,
    bevelSegments: 3,
    steps: 1,
    bevelSize: 0.045,
    bevelThickness: 0.055
  });
  geo.center();
  return geo;
}
function createBolsterGeometry() {
  const shape = createRoundedRectShape(0.7, 0.8, 0.12);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.08,
    bevelEnabled: true,
    bevelSegments: 2,
    steps: 1,
    bevelSize: 0.035,
    bevelThickness: 0.035
  });
  geo.center();
  return geo;
}
function createSeatPadGeometry() {
  const shape = createRoundedRectShape(0.82, 0.72, 0.13);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.15,
    bevelEnabled: true,
    bevelSegments: 2,
    steps: 1,
    bevelSize: 0.035,
    bevelThickness: 0.035
  });
  geo.rotateX(-Math.PI / 2);
  geo.center();
  return geo;
}
function createArmrestGeometry() {
  const shape = createRoundedRectShape(0.11, 0.64, 0.04);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.065,
    bevelEnabled: true,
    bevelSegments: 2,
    steps: 1,
    bevelSize: 0.015,
    bevelThickness: 0.015
  });
  geo.rotateX(-Math.PI / 2);
  geo.center();
  return geo;
}
function TheatreHall3D({
  backdropUrl,
  backdropUrls,
  movieTitle = "IMOVIES",
  mode = "ambient",
  onIntroComplete,
  className = ""
}) {
  const containerRef = useRef(null);
  const onCompleteRef = useRef(onIntroComplete);
  onCompleteRef.current = onIntroComplete;
  const backdropListRef = useRef([]);
  const mergedBackdrops = Array.from(
    new Set([...backdropUrls || [], ...backdropUrl ? [backdropUrl] : []].filter(Boolean))
  );
  const backdropKey = mergedBackdrops.join("|");
  backdropListRef.current = mergedBackdrops;
  const [fallback, setFallback] = useState(false);
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    if (!isWebGLAvailable()) {
      setFallback(true);
      if (mode === "intro") {
        const t = window.setTimeout(() => onCompleteRef.current?.(), 1200);
        return () => window.clearTimeout(t);
      }
      return;
    }
    const isSoftwareGl = detectSoftwareWebGL();
    const reduced = prefersReducedMotion();
    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    const isMobile = width < 768;
    const disposableGeos = [];
    const disposableMats = [];
    const disposableTexs = [];
    const trackGeo = (g) => {
      disposableGeos.push(g);
      return g;
    };
    const trackMat = (m) => {
      disposableMats.push(m);
      return m;
    };
    const trackTex = (t) => {
      disposableTexs.push(t);
      return t;
    };
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(591114);
    scene.fog = new THREE.FogExp2(853515, 0.024);
    const camera = new THREE.PerspectiveCamera(isMobile ? 62 : 54, width / height, 0.1, 90);
    const startZ = mode === "intro" ? 15.8 : 13.8;
    camera.position.set(0, 2.05, startZ);
    camera.lookAt(_lookTarget);
    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl && !isMobile,
      powerPreference: "high-performance"
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    const maxDpr = isSoftwareGl ? 1 : isMobile ? 1.25 : 2;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl && !isMobile;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envRT.texture;
    pmrem.dispose();
    let composer = null;
    let bloomPass = null;
    if (!isSoftwareGl) {
      composer = new EffectComposer(renderer);
      composer.addPass(new RenderPass(scene, camera));
      bloomPass = new UnrealBloomPass(
        new THREE.Vector2(width, height),
        isMobile ? 0.34 : 0.56,
        // subtle cinematic bloom strength
        isMobile ? 0.42 : 0.58,
        // spread radius
        0.86
        // keep non-emissive surfaces sharp
      );
      composer.addPass(bloomPass);
      composer.addPass(new OutputPass());
    }
    const handleContextLost = (e) => {
      e.preventDefault();
      setFallback(true);
    };
    renderer.domElement.addEventListener("webglcontextlost", handleContextLost);
    const hemi = new THREE.HemisphereLight(5401494, 3868428, 0.78);
    scene.add(hemi);
    const screenWash = new THREE.PointLight(13953279, 46, 36, 1.45);
    screenWash.position.set(0, 4.9, -15.4);
    scene.add(screenWash);
    const screenFloorBounce = new THREE.DirectionalLight(12901887, 0.9);
    screenFloorBounce.position.set(0, 5.2, -16);
    screenFloorBounce.target.position.set(0, 1.2, 6);
    scene.add(screenFloorBounce, screenFloorBounce.target);
    const redGlowFront = new THREE.PointLight(16716820, 18, 22, 1.65);
    redGlowFront.position.set(0, 3.4, -7.5);
    scene.add(redGlowFront);
    const redGlowMid = new THREE.PointLight(16716306, 15, 22, 1.7);
    redGlowMid.position.set(0, 3.8, 3.8);
    scene.add(redGlowMid);
    const redGlowRear = new THREE.PointLight(15076884, 11, 20, 1.75);
    redGlowRear.position.set(0, 3.5, 13.5);
    scene.add(redGlowRear);
    const redGlowTex = trackTex(
      createSoftGlowTexture("rgba(255,24,24,0.46)", "rgba(180,0,12,0.16)")
    );
    const screenGlowTex = trackTex(
      createSoftGlowTexture("rgba(220,238,255,0.42)", "rgba(120,165,245,0.12)")
    );
    const hallGroup = new THREE.Group();
    scene.add(hallGroup);
    const HALL_HALF_W = 10.6;
    const HALL_Z_MIN = -18.2;
    const HALL_Z_MAX = 18;
    const HALL_LEN = HALL_Z_MAX - HALL_Z_MIN;
    const HALL_Z_CENTER = (HALL_Z_MIN + HALL_Z_MAX) / 2;
    const CEIL_Y = 9.2;
    const AISLE_HALF_W = 1.72;
    const { map: aisleMap, roughnessMap: aisleRoughMap } = createAisleTileTextures(renderer);
    trackTex(aisleMap);
    trackTex(aisleRoughMap);
    const aisleMat = trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 16777215,
        map: aisleMap,
        roughnessMap: aisleRoughMap,
        roughness: 0.42,
        metalness: 0.28,
        clearcoat: 0.72,
        clearcoatRoughness: 0.16,
        envMapIntensity: 1.45
      })
    );
    const aisleFloor = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(AISLE_HALF_W * 2, HALL_LEN)), aisleMat);
    aisleFloor.rotation.x = -Math.PI / 2;
    aisleFloor.position.set(0, 0.01, HALL_Z_CENTER);
    aisleFloor.receiveShadow = true;
    hallGroup.add(aisleFloor);
    const darkFloorMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 526091, roughness: 0.92, metalness: 0.04 })
    );
    const baseFloor = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(HALL_HALF_W * 2 + 1, HALL_LEN + 2)), darkFloorMat);
    baseFloor.rotation.x = -Math.PI / 2;
    baseFloor.position.set(0, -0.02, HALL_Z_CENTER);
    hallGroup.add(baseFloor);
    const aisleScreenReflectMat = trackMat(
      new THREE.MeshBasicMaterial({
        map: screenGlowTex,
        transparent: true,
        opacity: 0.42,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1
      })
    );
    const aisleScreenReflect = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(3.2, 22)), aisleScreenReflectMat);
    aisleScreenReflect.rotation.x = -Math.PI / 2;
    aisleScreenReflect.position.set(0, 0.022, -6.4);
    hallGroup.add(aisleScreenReflect);
    const ledRedMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(2.4, 0.14, 0.14),
        toneMapped: false,
        fog: false
      })
    );
    const ledRedSoftMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(1.6, 0.08, 0.08),
        toneMapped: false,
        fog: false
      })
    );
    const ledTrackMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 1447709, roughness: 0.42, metalness: 0.72 })
    );
    const aisleEdgeBleedMat = trackMat(
      new THREE.MeshBasicMaterial({
        map: redGlowTex,
        transparent: true,
        opacity: 0.46,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    );
    for (const side of [-1, 1]) {
      const edgeX = side * (AISLE_HALF_W - 0.02);
      const track = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.14, 0.04, HALL_LEN - 2.2)), ledTrackMat);
      track.position.set(edgeX, 0.02, HALL_Z_CENTER + 0.5);
      hallGroup.add(track);
      const led = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.065, 0.045, HALL_LEN - 2.2)), ledRedMat);
      led.position.set(edgeX, 0.042, HALL_Z_CENTER + 0.5);
      hallGroup.add(led);
      const bleed = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(0.95, HALL_LEN - 1.5)), aisleEdgeBleedMat);
      bleed.rotation.x = -Math.PI / 2;
      bleed.position.set(side * (AISLE_HALF_W - 0.34), 0.024, HALL_Z_CENTER + 0.5);
      hallGroup.add(bleed);
    }
    const wallBackingMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 1251362, roughness: 0.78, metalness: 0.14 })
    );
    const panelBlueGreyMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 2107963, roughness: 0.68, metalness: 0.16 })
    );
    const panelDarkRedMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 4525333, roughness: 0.84, metalness: 0.06 })
    );
    const wainscotRedMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 3541520, roughness: 0.88, metalness: 0.04 })
    );
    const pilasterMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 1185054, roughness: 0.52, metalness: 0.42 })
    );
    const doorFrameMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 1580070, roughness: 0.4, metalness: 0.6 })
    );
    const doorSlabMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 1251362, roughness: 0.62, metalness: 0.28 })
    );
    const metalHandleMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 8029078, roughness: 0.28, metalness: 0.85 })
    );
    const wallWashMat = trackMat(
      new THREE.MeshBasicMaterial({
        map: redGlowTex,
        transparent: true,
        opacity: 0.34,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    );
    const bayGeo = trackGeo(new THREE.BoxGeometry(0.18, 5.95, 3.65));
    const wainscotGeo = trackGeo(new THREE.BoxGeometry(0.22, 2.35, HALL_LEN));
    const chairRailGeo = trackGeo(new THREE.BoxGeometry(0.28, 0.12, HALL_LEN));
    const pilasterGeo = trackGeo(new THREE.BoxGeometry(0.32, CEIL_Y - 0.1, 0.56));
    const vLedGeo = trackGeo(new THREE.BoxGeometry(0.08, CEIL_Y - 0.7, 0.09));
    const washPlaneGeo = trackGeo(new THREE.PlaneGeometry(2.6, CEIL_Y - 0.4));
    const doorZPositions = [-12.4, 5.2];
    const isDoorBay = (z) => doorZPositions.some((dz) => Math.abs(dz - z) < 2.2);
    for (const side of [-1, 1]) {
      const wallX = side * HALL_HALF_W;
      const inward = -side;
      const wall = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.45, CEIL_Y + 0.6, HALL_LEN + 1)), wallBackingMat);
      wall.position.set(wallX + side * 0.22, CEIL_Y / 2, HALL_Z_CENTER);
      hallGroup.add(wall);
      const wainscot = new THREE.Mesh(wainscotGeo, wainscotRedMat);
      wainscot.position.set(wallX + inward * 0.08, 1.18, HALL_Z_CENTER);
      hallGroup.add(wainscot);
      const rail = new THREE.Mesh(chairRailGeo, pilasterMat);
      rail.position.set(wallX + inward * 0.11, 2.4, HALL_Z_CENTER);
      hallGroup.add(rail);
      let bayIdx = 0;
      for (let z = -15.4; z <= 15.8; z += 4.35) {
        if (!isDoorBay(z)) {
          const panelMat = bayIdx % 2 === 0 ? panelBlueGreyMat : panelDarkRedMat;
          const panel = new THREE.Mesh(bayGeo, panelMat);
          panel.position.set(wallX + inward * 0.09, 5.65, z);
          hallGroup.add(panel);
          if (bayIdx % 2 === 0) {
            const innerAccent = new THREE.Mesh(
              trackGeo(new THREE.BoxGeometry(0.06, 4.9, 2.85)),
              panelDarkRedMat
            );
            innerAccent.position.set(wallX + inward * 0.18, 5.65, z);
            hallGroup.add(innerAccent);
          }
        }
        bayIdx++;
      }
      for (let z = -13.2; z <= 14.5; z += 4.35) {
        const pilaster = new THREE.Mesh(pilasterGeo, pilasterMat);
        pilaster.position.set(wallX + inward * 0.15, CEIL_Y / 2, z);
        hallGroup.add(pilaster);
        const vLed = new THREE.Mesh(vLedGeo, ledRedMat);
        vLed.position.set(wallX + inward * 0.31, CEIL_Y / 2 + 0.05, z);
        hallGroup.add(vLed);
        const wash = new THREE.Mesh(washPlaneGeo, wallWashMat);
        wash.rotation.y = side < 0 ? Math.PI / 2 : -Math.PI / 2;
        wash.position.set(wallX + inward * 0.23, CEIL_Y / 2, z);
        hallGroup.add(wash);
      }
      for (const dz of doorZPositions) {
        const doorGroup = new THREE.Group();
        doorGroup.position.set(wallX + inward * 0.2, 0, dz);
        doorGroup.rotation.y = side < 0 ? Math.PI / 2 : -Math.PI / 2;
        const frame = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.75, 2.62, 0.18)), doorFrameMat);
        frame.position.set(0, 1.31, 0);
        doorGroup.add(frame);
        const slab = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.48, 2.46, 0.14)), doorSlabMat);
        slab.position.set(0, 1.24, 0.06);
        doorGroup.add(slab);
        const seam = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.03, 2.44, 0.04)), pilasterMat);
        seam.position.set(0, 1.24, 0.14);
        doorGroup.add(seam);
        const pushBar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.18, 0.06, 0.06)), metalHandleMat);
        pushBar.position.set(0, 1.06, 0.17);
        doorGroup.add(pushBar);
        const lintel = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.62, 0.11, 0.06)), ledRedSoftMat);
        lintel.position.set(0, 2.78, 0.06);
        doorGroup.add(lintel);
        const upperPanel = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.6, 5.4, 0.14)), panelBlueGreyMat);
        upperPanel.position.set(0, 6, -0.02);
        doorGroup.add(upperPanel);
        hallGroup.add(doorGroup);
      }
    }
    const backWall = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(HALL_HALF_W * 2 + 1, CEIL_Y + 0.6, 0.5)),
      panelBlueGreyMat
    );
    backWall.position.set(0, CEIL_Y / 2, HALL_Z_MAX + 0.2);
    hallGroup.add(backWall);
    const frontWall = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(HALL_HALF_W * 2 + 1, CEIL_Y + 0.6, 0.5)),
      trackMat(new THREE.MeshStandardMaterial({ color: 1051410, roughness: 0.85, metalness: 0.1 }))
    );
    frontWall.position.set(0, CEIL_Y / 2, HALL_Z_MIN - 0.2);
    hallGroup.add(frontWall);
    const ceilingMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 592400, roughness: 0.9, metalness: 0.08 })
    );
    const ceiling = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(HALL_HALF_W * 2 + 1, HALL_LEN + 1)),
      ceilingMat
    );
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.set(0, CEIL_Y, HALL_Z_CENTER);
    hallGroup.add(ceiling);
    const ribGeo = trackGeo(new THREE.BoxGeometry(HALL_HALF_W * 2 - 0.4, 0.24, 0.36));
    for (let z = -15; z <= 16; z += 4.35) {
      const rib = new THREE.Mesh(ribGeo, pilasterMat);
      rib.position.set(0, CEIL_Y - 0.12, z);
      hallGroup.add(rib);
    }
    const ceilWashMat = trackMat(
      new THREE.MeshBasicMaterial({
        map: redGlowTex,
        transparent: true,
        opacity: 0.34,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    );
    for (const x of [-3.4, 3.4]) {
      const cTrack = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.24, 0.09, HALL_LEN - 2.4)), ledTrackMat);
      cTrack.position.set(x, CEIL_Y - 0.05, HALL_Z_CENTER - 0.2);
      hallGroup.add(cTrack);
      const cLed = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.11, 0.06, HALL_LEN - 2.4)), ledRedMat);
      cLed.position.set(x, CEIL_Y - 0.1, HALL_Z_CENTER - 0.2);
      hallGroup.add(cLed);
      const cWash = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(2.4, HALL_LEN - 1.5)), ceilWashMat);
      cWash.rotation.x = Math.PI / 2;
      cWash.position.set(x, CEIL_Y - 0.06, HALL_Z_CENTER - 0.2);
      hallGroup.add(cWash);
    }
    const dotXs = isMobile ? [-6.8, -1.6, 1.6, 6.8] : [-8.2, -5.6, -1.5, 1.5, 5.6, 8.2];
    const dotZStep = isMobile ? 4.4 : 3.2;
    const dotPositions = [];
    for (let z = -14.8; z <= 15.8; z += dotZStep) {
      for (const x of dotXs) {
        dotPositions.push([x, z]);
      }
    }
    const dotGeo = trackGeo(new THREE.CircleGeometry(0.085, 12));
    const dotMat = trackMat(
      new THREE.MeshBasicMaterial({ color: new THREE.Color(1.45, 1.5, 1.75), toneMapped: false })
    );
    const dotRingGeo = trackGeo(new THREE.RingGeometry(0.085, 0.13, 12));
    const dotRingMat = trackMat(new THREE.MeshBasicMaterial({ color: 1777712 }));
    const dots = new THREE.InstancedMesh(dotGeo, dotMat, dotPositions.length);
    const dotRings = new THREE.InstancedMesh(dotRingGeo, dotRingMat, dotPositions.length);
    dotPositions.forEach(([dx, dz], i) => {
      _dummy.position.set(dx, CEIL_Y - 0.03, dz);
      _dummy.rotation.set(Math.PI / 2, 0, 0);
      _dummy.scale.setScalar(1);
      _dummy.updateMatrix();
      dots.setMatrixAt(i, _dummy.matrix);
      _dummy.position.set(dx, CEIL_Y - 0.025, dz);
      _dummy.updateMatrix();
      dotRings.setMatrixAt(i, _dummy.matrix);
    });
    dots.instanceMatrix.needsUpdate = true;
    dotRings.instanceMatrix.needsUpdate = true;
    dots.computeBoundingSphere();
    dotRings.computeBoundingSphere();
    hallGroup.add(dots, dotRings);
    const stage = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(HALL_HALF_W * 2, 0.72, 2.2)),
      trackMat(new THREE.MeshStandardMaterial({ color: 789266, roughness: 0.7, metalness: 0.22 }))
    );
    stage.position.set(0, 0.36, HALL_Z_MIN + 1);
    hallGroup.add(stage);
    const stageEdgeLed = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(17.6, 0.045, 0.05)),
      ledRedSoftMat
    );
    stageEdgeLed.position.set(0, 0.72, HALL_Z_MIN + 2.1);
    hallGroup.add(stageEdgeLed);
    const SCREEN_W = 16.4;
    const SCREEN_H = 6.95;
    const SCREEN_Y = 4.65;
    const SCREEN_Z = HALL_Z_MIN + 0.35;
    const screenFrame = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(SCREEN_W + 0.9, SCREEN_H + 0.85, 0.36)),
      trackMat(new THREE.MeshStandardMaterial({ color: 526605, roughness: 0.42, metalness: 0.52 }))
    );
    screenFrame.position.set(0, SCREEN_Y, SCREEN_Z - 0.16);
    hallGroup.add(screenFrame);
    const screenBackHalo = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(SCREEN_W + 6.5, SCREEN_H + 4.8)),
      trackMat(
        new THREE.MeshBasicMaterial({
          map: screenGlowTex,
          transparent: true,
          opacity: 0.65,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          fog: false
        })
      )
    );
    screenBackHalo.position.set(0, SCREEN_Y, SCREEN_Z - 0.04);
    hallGroup.add(screenBackHalo);
    for (const sx of [-(SCREEN_W / 2 + 0.56), SCREEN_W / 2 + 0.56]) {
      const sLed = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.07, SCREEN_H + 0.5, 0.06)), ledRedSoftMat);
      sLed.position.set(sx, SCREEN_Y, SCREEN_Z + 0.02);
      hallGroup.add(sLed);
    }
    const defaultScreenTex = trackTex(createDefaultScreenTexture(movieTitle));
    const screenUniforms = {
      uTexA: { value: defaultScreenTex },
      uTexB: { value: defaultScreenTex },
      uMix: { value: 0 },
      uHasA: { value: 0 },
      uHasB: { value: 0 }
    };
    const screenMat = trackMat(
      new THREE.ShaderMaterial({
        uniforms: screenUniforms,
        toneMapped: false,
        fog: false,
        vertexShader: `
          varying vec2 vUv;
          void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: `
          uniform sampler2D uTexA;
          uniform sampler2D uTexB;
          uniform float uMix;
          uniform float uHasA;
          uniform float uHasB;
          varying vec2 vUv;

          vec3 blendSoftBlue(vec3 texColor, float hasTex) {
            // Soft luminous white-blue projection base
            vec2 centered = (vUv - 0.5) * vec2(1.0, 1.12);
            float r = length(centered);
            vec3 screenGlow = mix(vec3(0.95, 0.98, 1.04), vec3(0.60, 0.76, 0.98), clamp(r * 1.18, 0.0, 1.0));
            if (hasTex < 0.5) {
              return screenGlow * 1.18;
            }
            // Gently lift dark movie backdrops into the bright white-blue screen aesthetic
            vec3 lifted = mix(screenGlow, texColor * 1.05 + vec3(0.16, 0.22, 0.34), 0.72);
            return clamp(lifted * mix(1.16, 0.96, r * 0.8), 0.0, 1.35);
          }

          void main() {
            vec3 colA = blendSoftBlue(texture2D(uTexA, vUv).rgb, uHasA);
            vec3 colB = blendSoftBlue(texture2D(uTexB, vUv).rgb, uHasB);
            vec3 finalCol = mix(colA, colB, uMix);
            // Delicate edge vignette inside bezel
            float edge = smoothstep(0.0, 0.035, vUv.x) * smoothstep(0.0, 0.035, 1.0 - vUv.x)
                       * smoothstep(0.0, 0.045, vUv.y) * smoothstep(0.0, 0.045, 1.0 - vUv.y);
            finalCol *= mix(0.75, 1.0, edge);
            gl_FragColor = vec4(finalCol, 1.0);
          }
        `
      })
    );
    const screenMesh = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(SCREEN_W, SCREEN_H)), screenMat);
    screenMesh.position.set(0, SCREEN_Y, SCREEN_Z + 0.05);
    hallGroup.add(screenMesh);
    const loadedBackdrops = [];
    let currentSlideIdx = 0;
    let nextSlideTimer = null;
    let transitioning = false;
    let mixVal = 0;
    let disposed = false;
    const urls = backdropListRef.current.slice(0, 8);
    if (urls.length > 0) {
      const loader = new THREE.TextureLoader();
      loader.setCrossOrigin("anonymous");
      urls.forEach((url) => {
        loader.load(
          url,
          (tex) => {
            if (disposed) {
              tex.dispose();
              return;
            }
            tex.colorSpace = THREE.SRGBColorSpace;
            tex.minFilter = THREE.LinearFilter;
            tex.magFilter = THREE.LinearFilter;
            loadedBackdrops.push(tex);
            trackTex(tex);
            if (loadedBackdrops.length === 1) {
              screenUniforms.uTexA.value = tex;
              screenUniforms.uHasA.value = 1;
              screenUniforms.uTexB.value = tex;
              screenUniforms.uHasB.value = 1;
              screenUniforms.uMix.value = 0;
            }
          },
          void 0,
          () => {
          }
        );
      });
      if (mode === "ambient" && !reduced) {
        nextSlideTimer = window.setInterval(() => {
          if (disposed || loadedBackdrops.length < 2 || transitioning) return;
          const nextIdx = (currentSlideIdx + 1) % loadedBackdrops.length;
          screenUniforms.uTexB.value = loadedBackdrops[nextIdx];
          screenUniforms.uHasB.value = 1;
          mixVal = 0;
          transitioning = true;
          currentSlideIdx = nextIdx;
        }, 5200);
      }
    }
    const rows = isMobile ? 7 : 11;
    const seatsPerSide = isMobile ? 4 : 6;
    const rowSpacing = isMobile ? 2.55 : 2.18;
    const seatSpacing = isMobile ? 1.38 : 1.24;
    const rowStartZ = isMobile ? -10.5 : -11.4;
    const riserStepH = 0.24;
    const totalSeats = rows * seatsPerSide * 2;
    const totalArmrests = rows * (seatsPerSide + 1) * 2;
    const backrestGeo = trackGeo(createBackrestGeometry());
    const bolsterGeo = trackGeo(createBolsterGeometry());
    const seatPadGeo = trackGeo(createSeatPadGeometry());
    const armrestGeo = trackGeo(createArmrestGeometry());
    const legGeo = trackGeo(new THREE.BoxGeometry(0.085, 0.54, 0.42));
    const headrestTrimGeo = trackGeo(new THREE.BoxGeometry(0.62, 0.08, 0.14));
    const velvetBackMat = trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 16777215,
        // tinted per-instance via setColorAt
        roughness: 0.84,
        metalness: 0.02,
        sheen: 0.9,
        sheenRoughness: 0.52,
        sheenColor: new THREE.Color(16728642)
      })
    );
    const velvetBolsterMat = trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 16777215,
        // tinted per-instance via setColorAt
        roughness: 0.78,
        metalness: 0.02,
        sheen: 0.95,
        sheenRoughness: 0.48,
        sheenColor: new THREE.Color(16732754)
      })
    );
    const armrestMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 1973286, roughness: 0.42, metalness: 0.24 })
    );
    const legMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 1250331, roughness: 0.34, metalness: 0.78 })
    );
    const riserMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 723472, roughness: 0.88, metalness: 0.06 })
    );
    const backs = new THREE.InstancedMesh(backrestGeo, velvetBackMat, totalSeats);
    const bolsters = new THREE.InstancedMesh(bolsterGeo, velvetBolsterMat, totalSeats);
    const cushions = new THREE.InstancedMesh(seatPadGeo, velvetBolsterMat, totalSeats);
    const headrests = new THREE.InstancedMesh(headrestTrimGeo, velvetBackMat, totalSeats);
    const armrests = new THREE.InstancedMesh(armrestGeo, armrestMat, totalArmrests);
    const legs = new THREE.InstancedMesh(legGeo, legMat, totalArmrests);
    const sideRiserW = seatsPerSide * seatSpacing + 1.4;
    const riserStartOffset = AISLE_HALF_W + 0.14 + sideRiserW / 2;
    const riserStepLedGeo = trackGeo(new THREE.BoxGeometry(0.055, 0.035, 0.35));
    let sIdx = 0;
    let aIdx = 0;
    for (let r = 0; r < rows; r++) {
      const z = rowStartZ + r * rowSpacing;
      const yBase = r * riserStepH;
      const riserH = yBase + 0.24;
      for (const side of [-1, 1]) {
        const riser = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(sideRiserW, riserH, rowSpacing - 0.04)),
          riserMat
        );
        riser.position.set(side * riserStartOffset, riserH / 2 - 0.02, z + 0.12);
        hallGroup.add(riser);
        const stepLed = new THREE.Mesh(riserStepLedGeo, ledRedSoftMat);
        stepLed.position.set(side * (AISLE_HALF_W + 0.12), yBase + 0.21, z - rowSpacing * 0.44);
        hallGroup.add(stepLed);
      }
      for (const side of [-1, 1]) {
        const rowFirstSeatX = AISLE_HALF_W + 0.92;
        for (let c = 0; c < seatsPerSide; c++) {
          const x = side * (rowFirstSeatX + c * seatSpacing);
          const tint = 0.88 + (r * 7 + c * 13) % 9 * 0.025;
          _color.setRGB(0.68 * tint, 0.055 * tint, 0.075 * tint);
          backs.setColorAt(sIdx, _color);
          headrests.setColorAt(sIdx, _color);
          _color.setRGB(0.8 * tint, 0.068 * tint, 0.09 * tint);
          bolsters.setColorAt(sIdx, _color);
          cushions.setColorAt(sIdx, _color);
          _dummy.position.set(x, yBase + 1, z + 0.34);
          _dummy.rotation.set(-0.14, 0, 0);
          _dummy.scale.setScalar(1);
          _dummy.updateMatrix();
          backs.setMatrixAt(sIdx, _dummy.matrix);
          _dummy.position.set(x, yBase + 0.99, z + 0.24);
          _dummy.rotation.set(-0.14, 0, 0);
          _dummy.updateMatrix();
          bolsters.setMatrixAt(sIdx, _dummy.matrix);
          _dummy.position.set(x, yBase + 1.54, z + 0.41);
          _dummy.rotation.set(-0.14, 0, 0);
          _dummy.updateMatrix();
          headrests.setMatrixAt(sIdx, _dummy.matrix);
          _dummy.position.set(x, yBase + 0.52, z - 0.02);
          _dummy.rotation.set(-0.07, 0, 0);
          _dummy.updateMatrix();
          cushions.setMatrixAt(sIdx, _dummy.matrix);
          sIdx++;
        }
        for (let a = 0; a <= seatsPerSide; a++) {
          const ax = side * (rowFirstSeatX - seatSpacing / 2 + a * seatSpacing);
          _dummy.position.set(ax, yBase + 0.72, z + 0.04);
          _dummy.rotation.set(0.03, 0, 0);
          _dummy.scale.setScalar(1);
          _dummy.updateMatrix();
          armrests.setMatrixAt(aIdx, _dummy.matrix);
          _dummy.position.set(ax, yBase + 0.46, z + 0.08);
          _dummy.rotation.set(0, 0, 0);
          _dummy.updateMatrix();
          legs.setMatrixAt(aIdx, _dummy.matrix);
          aIdx++;
        }
      }
    }
    for (const im of [backs, bolsters, cushions, headrests, armrests, legs]) {
      im.instanceMatrix.needsUpdate = true;
      if (im.instanceColor) im.instanceColor.needsUpdate = true;
      im.computeBoundingSphere();
      hallGroup.add(im);
    }
    const pCount = isMobile ? 36 : 110;
    const pPos = new Float32Array(pCount * 3);
    for (let i = 0; i < pCount; i++) {
      pPos[i * 3] = (Math.random() - 0.5) * 18;
      pPos[i * 3 + 1] = 0.8 + Math.random() * 7.8;
      pPos[i * 3 + 2] = -16 + Math.random() * 31;
    }
    const pGeo = trackGeo(new THREE.BufferGeometry());
    pGeo.setAttribute("position", new THREE.BufferAttribute(pPos, 3));
    const pMat = trackMat(
      new THREE.PointsMaterial({
        color: 16768220,
        size: isMobile ? 0.055 : 0.068,
        transparent: true,
        opacity: 0.34,
        depthWrite: false
      })
    );
    const particles = new THREE.Points(pGeo, pMat);
    hallGroup.add(particles);
    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }
    let targetMouseX = 0;
    let targetMouseY = 0;
    let smoothMouseX = 0;
    let smoothMouseY = 0;
    const handlePointerMove = (e) => {
      if (reduced || mode === "intro") return;
      const rect = container.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      targetMouseX = THREE.MathUtils.clamp(((e.clientX - rect.left) / rect.width - 0.5) * 2, -1, 1);
      targetMouseY = THREE.MathUtils.clamp(((e.clientY - rect.top) / rect.height - 0.5) * 2, -1, 1);
    };
    const handlePointerLeave = () => {
      targetMouseX = 0;
      targetMouseY = 0;
    };
    window.addEventListener("pointermove", handlePointerMove, { passive: true });
    container.addEventListener("pointerleave", handlePointerLeave);
    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      if (composer) composer.setSize(w, h);
      if (bloomPass) bloomPass.resolution.set(w, h);
    };
    window.addEventListener("resize", handleResize);
    const clock = new THREE.Clock();
    const afterDraw = createAfterDraw(renderer);
    let frameId = 0;
    let introDone = false;
    const tick = () => {
      if (disposed) return;
      const delta = Math.min(0.05, clock.getDelta());
      const elapsed = clock.getElapsedTime();
      if (transitioning) {
        mixVal = Math.min(1, mixVal + delta * 1.15);
        screenUniforms.uMix.value = mixVal;
        if (mixVal >= 1) {
          screenUniforms.uTexA.value = screenUniforms.uTexB.value;
          screenUniforms.uHasA.value = screenUniforms.uHasB.value;
          screenUniforms.uMix.value = 0;
          transitioning = false;
        }
      }
      if (mode === "intro") {
        const dur = reduced ? 0.5 : 2.9;
        const t = Math.min(1, elapsed / dur);
        const eased = 1 - Math.pow(1 - t, 3);
        camera.position.z = THREE.MathUtils.lerp(15.8, -5.2, eased);
        camera.position.y = THREE.MathUtils.lerp(2.05, 3.05, eased);
        camera.position.x = 0;
        _lookTarget.set(0, 4.15, -17.8);
        camera.lookAt(_lookTarget);
        if (t >= 1 && !introDone) {
          introDone = true;
          onCompleteRef.current?.();
        }
      } else {
        if (!reduced) {
          const glide = 0.5 - 0.5 * Math.cos(elapsed * 0.22);
          camera.position.z = THREE.MathUtils.lerp(13.8, 3.2, glide);
          smoothMouseX = THREE.MathUtils.damp(smoothMouseX, targetMouseX, 3.5, delta);
          smoothMouseY = THREE.MathUtils.damp(smoothMouseY, targetMouseY, 3.5, delta);
          camera.position.x = smoothMouseX * 0.58;
          camera.position.y = 2.05 - smoothMouseY * 0.22 + Math.sin(elapsed * 0.35) * 0.04;
          _lookTarget.set(smoothMouseX * 1.15, 3.85 - smoothMouseY * 0.45, -17.8);
          camera.lookAt(_lookTarget);
          particles.position.y = Math.sin(elapsed * 0.28) * 0.18;
          redGlowFront.intensity = 17.5 + Math.sin(elapsed * 0.8) * 1.4;
        } else {
          camera.position.set(0, 2.05, 11.5);
          _lookTarget.set(0, 3.85, -17.8);
          camera.lookAt(_lookTarget);
        }
      }
      if (composer) {
        composer.render();
      } else {
        renderer.render(scene, camera);
      }
      if (mode === "intro" && introDone) return;
      if (isSoftwareGl) {
        frameId = afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };
    tick();
    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      if (nextSlideTimer !== null) window.clearInterval(nextSlideTimer);
      window.removeEventListener("resize", handleResize);
      window.removeEventListener("pointermove", handlePointerMove);
      container.removeEventListener("pointerleave", handlePointerLeave);
      renderer.domElement.removeEventListener("webglcontextlost", handleContextLost);
      envRT.dispose();
      composer?.dispose();
      for (const g of disposableGeos) g.dispose();
      for (const m of disposableMats) m.dispose();
      for (const t of disposableTexs) t.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [backdropKey, movieTitle, mode]);
  if (fallback) {
    const img = mergedBackdrops[0];
    return <div
      className={`relative w-full h-full overflow-hidden bg-[#050505] ${className}`}
      style={{
        backgroundImage: img ? `linear-gradient(180deg, rgba(5,5,5,0.5) 0%, rgba(5,5,5,0.92) 100%), url(${img})` : "radial-gradient(circle at 50% 42%, rgba(160,200,255,0.22), rgba(255,20,20,0.16) 35%, #050505 72%)",
        backgroundSize: "cover",
        backgroundPosition: "center"
      }}
    />;
  }
  return <div ref={containerRef} className={`w-full h-full ${className}`} />;
}
export {
  TheatreHall3D
};
