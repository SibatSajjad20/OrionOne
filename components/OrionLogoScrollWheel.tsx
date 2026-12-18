"use client";

import { useEffect, useRef, useCallback } from "react";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/all";

export interface OrionLogoTargetRefs {
  scene1?: React.RefObject<HTMLElement | null>;
  scene2?: React.RefObject<HTMLElement | null>;
  sceneUnveiling?: React.RefObject<HTMLElement | null>;
  scene3?: React.RefObject<HTMLElement | null>;
  scene4?: React.RefObject<HTMLElement | null>;
  col1?: React.RefObject<HTMLElement | null>;
  col2?: React.RefObject<HTMLElement | null>;
  col3?: React.RefObject<HTMLElement | null>;
  scene5?: React.RefObject<HTMLElement | null>;
  scene6?: React.RefObject<HTMLElement | null>;
}

interface OrionLogoScrollWheelProps {
  progressRef?: React.MutableRefObject<number>;
  targetRef?: React.RefObject<HTMLElement | null>;
  targetRefs?: OrionLogoTargetRefs;
  onWheelClick?: () => void;
  isLoaded?: boolean;
}

interface AnchorCoord {
  x: number;
  y: number;
  size: number;
}

const smoothstep = (t: number) => {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
};

const lerpCoord = (a: AnchorCoord, b: AnchorCoord, t: number): AnchorCoord => {
  return {
    x: (1 - t) * a.x + t * b.x,
    y: (1 - t) * a.y + t * b.y,
    size: (1 - t) * a.size + t * b.size,
  };
};

export default function OrionLogoScrollWheel({
  progressRef,
  targetRef,
  targetRefs,
  onWheelClick,
  isLoaded = true,
}: OrionLogoScrollWheelProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const hudRef = useRef<HTMLDivElement>(null);

  const isHoveredRef = useRef(false);

  // Three.js instances ref
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const logoGroupRef = useRef<THREE.Group | null>(null);
  const pivotGroupRef = useRef<THREE.Group | null>(null);

  // Smooth dampening refs
  const smoothedProgressRef = useRef(0);
  const currentHoverScaleRef = useRef(1);

  // Intro loading spin (1080° + 2s pause) and travel animation state
  const introTravelRef = useRef({ progress: isLoaded ? 1 : 0 });
  const currentLoadingSpinYRef = useRef(0);
  const startTravelAngleRef = useRef(0);
  const targetTravelAngleRef = useRef(0);
  const prevLoadedRef = useRef(isLoaded);

  // Stable prop holders to prevent any effect re-runs
  const targetRefsHolder = useRef<OrionLogoTargetRefs | undefined>(targetRefs);
  targetRefsHolder.current = targetRefs;
  const targetRefHolder = useRef<React.RefObject<HTMLElement | null> | undefined>(targetRef);
  targetRefHolder.current = targetRef;
  const progressRefHolder = useRef(progressRef);
  progressRefHolder.current = progressRef;

  // Cached anchor coordinates
  const cachedCoordsRef = useRef<{
    scene1: AnchorCoord;
    scene2: AnchorCoord;
    sceneUnveiling: AnchorCoord;
    scene3: AnchorCoord;
    scene4: AnchorCoord;
    col1: AnchorCoord;
    col2: AnchorCoord;
    col3: AnchorCoord;
    scene5: AnchorCoord;
    scene6: AnchorCoord;
  }>({
    scene1: { x: 0, y: 0, size: 42 },
    scene2: { x: 0, y: 0, size: 40 },
    sceneUnveiling: { x: 0, y: 0, size: 40 },
    scene3: { x: 0, y: 0, size: 38 },
    scene4: { x: 0, y: 0, size: 38 },
    col1: { x: 0, y: 0, size: 32 },
    col2: { x: 0, y: 0, size: 32 },
    col3: { x: 0, y: 0, size: 32 },
    scene5: { x: 0, y: 0, size: 40 },
    scene6: { x: 0, y: 0, size: 46 },
  });

  // Handle click to advance to next narrative milestone
  const handleClick = useCallback(() => {
    if (onWheelClick) {
      onWheelClick();
      return;
    }

    const st = ScrollTrigger.getById("cinematic-pin");
    const lenis = (
      window as unknown as {
        lenis?: {
          scrollTo: (target: number) => void;
          limit: number;
          scroll: number;
        };
      }
    ).lenis;

    const milestones = [0.0, 0.15, 0.27, 0.40, 0.54, 0.65, 0.81, 0.94];
    const curProg = st ? st.progress : (progressRef?.current ?? 0);
    const nextTargetProg = milestones.find((m) => m > curProg + 0.03) ?? 1.0;

    if (st) {
      const targetY = st.start + nextTargetProg * (st.end - st.start);
      if (lenis) {
        lenis.scrollTo(targetY);
      } else {
        window.scrollTo({ top: targetY, behavior: "smooth" });
      }
    } else if (lenis && lenis.limit > 0) {
      const nextTarget = Math.min(lenis.limit, lenis.scroll + window.innerHeight * 1.5);
      lenis.scrollTo(nextTarget);
    } else {
      window.scrollBy({ top: window.innerHeight * 1.5, behavior: "smooth" });
    }
  }, [onWheelClick, progressRef]);

  // Measure and cache target coordinates (compensating for any GSAP y-offset on parent sections)
  const updateAllAnchorCoords = useCallback(() => {
    const container = containerRef.current;
    if (!container) return;
    const containerRect = container.getBoundingClientRect();
    const width = container.clientWidth;
    const height = Math.max(container.clientHeight, 1);
    const isMobile = width < 768;

    const measureRef = (refObj?: React.RefObject<HTMLElement | null>): AnchorCoord | null => {
      if (!refObj || !refObj.current) return null;
      const el = refObj.current;
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return null;

      // Subtract any active GSAP translateY from ancestor section wrappers so we always cache the resting y=0 position
      let ancestorYOffset = 0;
      let parent: HTMLElement | null = el.parentElement;
      while (parent && parent !== container) {
        const tf = getComputedStyle(parent).transform;
        if (tf && tf !== "none") {
          const matrix = new DOMMatrixReadOnly(tf);
          ancestorYOffset += matrix.m42;
        }
        parent = parent.parentElement;
      }

      return {
        x: rect.left - containerRect.left + rect.width * 0.5,
        y: rect.top - ancestorYOffset - containerRect.top + rect.height * 0.5,
        size: Math.max(rect.width, rect.height),
      };
    };

    const refs = targetRefsHolder.current;
    const m1 = measureRef(refs?.scene1);
    if (m1) cachedCoordsRef.current.scene1 = m1;

    const m2 = measureRef(refs?.scene2);
    if (m2) cachedCoordsRef.current.scene2 = m2;

    const mUnv = measureRef(refs?.sceneUnveiling);
    if (mUnv) cachedCoordsRef.current.sceneUnveiling = mUnv;

    const m3 = measureRef(refs?.scene3);
    if (m3) cachedCoordsRef.current.scene3 = m3;

    const m4 = measureRef(refs?.scene4);
    if (m4) cachedCoordsRef.current.scene4 = m4;

    const m5 = measureRef(refs?.scene5);
    if (m5) cachedCoordsRef.current.scene5 = m5;

    const m6 = measureRef(refs?.scene6) || measureRef(targetRefHolder.current);
    if (m6) {
      cachedCoordsRef.current.scene6 = m6;
    } else {
      cachedCoordsRef.current.scene6 = {
        x: width * 0.5,
        y: isMobile ? height * 0.32 : height * 0.36,
        size: isMobile ? 40 : 48,
      };
    }
  }, []);

  // Return companion position: smoothly animates from heading to heading across all chapters
  const getJourneyPos = (prog: number, width: number, height: number): AnchorCoord => {
    const isMobile = width < 768;
    const isTablet = width >= 768 && width < 1024;
    const fallbackSize = isMobile ? 34 : isTablet ? 38 : 42;
    const fallbackCoord: AnchorCoord = {
      x: width - (isMobile ? 32 : isTablet ? 42 : 52),
      y: height * 0.5,
      size: fallbackSize,
    };

    const c = cachedCoordsRef.current;
    const valid = (coord: AnchorCoord) => (coord.x > 0 && coord.y > 0 ? coord : fallbackCoord);

    const s1 = valid(c.scene1);
    const s2 = valid(c.scene2);
    const sUnv = valid(c.sceneUnveiling);
    const s3 = valid(c.scene3);
    const s4 = valid(c.scene4);
    const s5 = valid(c.scene5);
    const s6 = valid(c.scene6);

    // 1. Scene 1: "A New Horizon of Luxury." (0.000 -> 0.070)
    if (prog < 0.070) return s1;
    // Glide Scene 1 -> Scene 2 (0.070 -> 0.118)
    if (prog < 0.118) return lerpCoord(s1, s2, smoothstep((prog - 0.070) / (0.118 - 0.070)));

    // 2. Scene 2: "Life, by the Water." (0.118 -> 0.190)
    if (prog < 0.190) return s2;
    // Glide Scene 2 -> Unveiling (0.190 -> 0.228)
    if (prog < 0.228) return lerpCoord(s2, sUnv, smoothstep((prog - 0.190) / (0.228 - 0.190)));

    // 3. Unveiling: "Where Prestige Meets the Water's Edge." (0.228 -> 0.318)
    if (prog < 0.318) return sUnv;
    // Glide Unveiling -> Scene 3 (0.318 -> 0.365)
    if (prog < 0.365) return lerpCoord(sUnv, s3, smoothstep((prog - 0.318) / (0.365 - 0.318)));

    // 4. Scene 3: "The Lakefront at the Heart of DHA Phase III." (0.365 -> 0.445)
    if (prog < 0.445) return s3;
    // Glide Scene 3 -> Scene 4 (0.445 -> 0.485)
    if (prog < 0.485) return lerpCoord(s3, s4, smoothstep((prog - 0.445) / (0.485 - 0.445)));

    // 5. Scene 4: "Where Lifestyle Meets Investment." (0.485 -> 0.730)
    if (prog < 0.730) return s4;
    // Glide Scene 4 -> Scene 5 (0.730 -> 0.768)
    if (prog < 0.768) return lerpCoord(s4, s5, smoothstep((prog - 0.730) / (0.768 - 0.730)));

    // 6. Scene 5: "A Destination. More Than an Address." (0.768 -> 0.855)
    if (prog < 0.855) return s5;
    // Glide Scene 5 -> Scene 6 (0.855 -> 0.898)
    if (prog < 0.898) return lerpCoord(s5, s6, smoothstep((prog - 0.855) / (0.898 - 0.855)));

    // 7. Scene 6: "The Future Has an Address." (0.898 -> 1.000)
    return s6;
  };

  // Manage intro travel transition from loading screen to journey
  useEffect(() => {
    if (!isLoaded) {
      introTravelRef.current.progress = 0;
    } else {
      if (!prevLoadedRef.current) {
        const curAngle = currentLoadingSpinYRef.current;
        startTravelAngleRef.current = curAngle;
        // Round up to next 360-degree boundary to arrive front-facing
        targetTravelAngleRef.current = Math.ceil(curAngle / (Math.PI * 2)) * (Math.PI * 2);

        gsap.to(introTravelRef.current, {
          progress: 1,
          duration: 1.4,
          ease: "power3.inOut",
        });
      } else {
        introTravelRef.current.progress = 1;
      }
    }
    prevLoadedRef.current = isLoaded;
  }, [isLoaded]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    let animFrameId: number;
    let isCancelled = false;

    // 1. Scene Setup
    const scene = new THREE.Scene();
    sceneRef.current = scene;

    // 2. Camera Setup (FOV 40 degrees)
    const fov = 40;
    const camera = new THREE.PerspectiveCamera(
      fov,
      container.clientWidth / Math.max(container.clientHeight, 1),
      0.1,
      100
    );
    camera.position.set(0, 0, 10);
    camera.lookAt(0, 0, 0);
    cameraRef.current = camera;

    // 3. WebGL Renderer with High-DPI and Tone Mapping (100% Transparent Background)
    const isMobileOrCoarse =
      window.innerWidth < 768 ||
      window.matchMedia("(pointer: coarse)").matches;
    const dpr = isMobileOrCoarse ? 1 : Math.min(window.devicePixelRatio || 1, 1.5);
    const renderer = new THREE.WebGLRenderer({
      canvas,
      alpha: true,
      antialias: true,
      powerPreference: isMobileOrCoarse ? "low-power" : "high-performance",
    });
    renderer.setPixelRatio(dpr);
    renderer.setSize(container.clientWidth, container.clientHeight, false);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.2;
    rendererRef.current = renderer;

    // 4. Studio Lighting Configuration
    // Calibrated for crisp pure white #FFFFFF finish with architectural luxury depth
    const ambientLight = new THREE.AmbientLight(new THREE.Color("#FFFFFF"), 1.8);
    scene.add(ambientLight);

    // Key Light: Crisp pure white directional light
    const keyLight = new THREE.DirectionalLight(new THREE.Color("#FFFFFF"), 2.6);
    keyLight.position.set(5, 7, 8);
    scene.add(keyLight);

    // Rim Light: Pure white accent to define the beveled silhouette
    const rimLight = new THREE.DirectionalLight(new THREE.Color("#FFFFFF"), 2.2);
    rimLight.position.set(-6, -4, 6);
    scene.add(rimLight);

    // Top Light for clean bevel sparkle
    const topLight = new THREE.DirectionalLight(new THREE.Color("#FFFFFF"), 1.8);
    topLight.position.set(0, 9, 4);
    scene.add(topLight);

    // Back fill to keep shadow cavities luminous and clean
    const backFillLight = new THREE.DirectionalLight(new THREE.Color("#EDE5DA"), 1.2);
    backFillLight.position.set(0, -6, -4);
    scene.add(backFillLight);

    // 5. Load GLTF 3D Model: /03 - Sub Mark.glb
    const loader = new GLTFLoader();
    const pivot = new THREE.Group();
    const logoWrapper = new THREE.Group();
    logoWrapper.add(pivot);
    scene.add(logoWrapper);
    logoGroupRef.current = logoWrapper;
    pivotGroupRef.current = pivot;

    // Pure White Luxury Architectural Material (#FFFFFF)
    const orionMaterial = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color("#FFFFFF"), // Pure white #FFFFFF
      emissive: new THREE.Color("#FFFFFF"),
      emissiveIntensity: 0.08,
      roughness: 0.22,
      metalness: 0.1,
      clearcoat: 0.7,
      clearcoatRoughness: 0.15,
      reflectivity: 0.95,
      side: THREE.DoubleSide,
    });

    loader.load(
      "/03 - Sub Mark.glb",
      (gltf) => {
        if (isCancelled) return;

        // Apply theme color material and orient geometry straight up (XY plane)
        gltf.scene.traverse((child) => {
          if ((child as THREE.Mesh).isMesh) {
            const mesh = child as THREE.Mesh;
            // Rotate geometry 90 degrees around X so the logo stands straight up
            mesh.geometry.rotateX(Math.PI / 2);
            mesh.geometry.computeVertexNormals();
            mesh.material = orionMaterial;
            mesh.castShadow = true;
            mesh.receiveShadow = true;
          }
        });

        // Exact geometric centering for upright geometry
        const box = new THREE.Box3().setFromObject(gltf.scene);
        const center = box.getCenter(new THREE.Vector3());
        gltf.scene.position.sub(center);

        pivot.add(gltf.scene);
      },
      undefined,
      (error) => {
        console.error("Failed to load 3D Orion submark logo:", error);
      }
    );

    // 6. Responsive Resize Handler
    let cachedWidth = container.clientWidth;
    let cachedHeight = container.clientHeight;

    const handleResize = () => {
      if (!container || !renderer || !camera) return;
      cachedWidth = container.clientWidth;
      cachedHeight = container.clientHeight;
      if (cachedWidth === 0 || cachedHeight === 0) return;

      camera.aspect = cachedWidth / cachedHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(cachedWidth, cachedHeight, false);
      updateAllAnchorCoords();
    };

    window.addEventListener("resize", handleResize);
    const resizeObserver =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(() => handleResize())
        : null;
    if (resizeObserver) {
      resizeObserver.observe(container);
    }

    // Progressive coordinate measurement updates after initial paint and fonts load
    const timer1 = setTimeout(updateAllAnchorCoords, 300);
    const timer2 = setTimeout(updateAllAnchorCoords, 800);
    const timer3 = setTimeout(updateAllAnchorCoords, 1600);

    // 7. High-Performance Animation Loop
    const startTime = performance.now();
    let lastCoordUpdateProg = -1;
    let lastCoordUpdateTime = 0;

    const animate = () => {
      animFrameId = requestAnimationFrame(animate);

      const introT = introTravelRef.current.progress;
      const width = cachedWidth;
      const height = Math.max(cachedHeight, 1);
      const isMobile = width < 768;
      const isTablet = width >= 768 && width < 1024;
      const now = performance.now();
      const time = (now - startTime) * 0.001;

      // Read current progress from ref or ScrollTrigger directly
      let targetProg = 0;
      const pRef = progressRefHolder.current;
      if (pRef && typeof pRef.current === "number") {
        targetProg = pRef.current;
      } else {
        const st = ScrollTrigger.getById("cinematic-pin");
        if (st) {
          targetProg = st.progress;
        }
      }

      // Smooth progress dampening for ultra-fluid motion; accelerate on fast scrolls/skips
      const progDiff = targetProg - smoothedProgressRef.current;
      const dampFactor = Math.abs(progDiff) > 0.08 ? 0.35 : 0.14;
      smoothedProgressRef.current += progDiff * dampFactor;
      if (Math.abs(progDiff) < 0.001) {
        smoothedProgressRef.current = targetProg;
      }
      const prog = smoothedProgressRef.current;

      // Only refresh anchor coordinates when user is idle (never during active scroll)
      if (
        Math.abs(progDiff) < 0.005 &&
        now - lastCoordUpdateTime > 2000
      ) {
        lastCoordUpdateTime = now;
        lastCoordUpdateProg = prog;
        updateAllAnchorCoords();
      }

      // Hover scale smoothing
      const targetHoverScale = isHoveredRef.current ? 1.12 : 1.0;
      currentHoverScaleRef.current += (targetHoverScale - currentHoverScaleRef.current) * 0.15;

      if (camera && logoWrapper && pivot) {
        const visibleHeight = 2 * Math.tan((fov * Math.PI) / 360) * camera.position.z;
        const visibleWidth = visibleHeight * camera.aspect;
        const worldUnitsPerPixel = visibleHeight / height;

        // Position Resolution:
        // Loading Center Screen Position
        const loadingCenter: AnchorCoord = {
          x: width * 0.5,
          y: height * 0.44,
          size: isMobile ? 120 : isTablet ? 140 : 160,
        };

        const journeyTarget = getJourneyPos(prog, width, height);
        const curScreenCoord =
          introT < 1 ? lerpCoord(loadingCenter, journeyTarget, introT) : journeyTarget;

        const effectivePixelSize = curScreenCoord.size * currentHoverScaleRef.current;

        // Convert Screen Coordinates directly to 3D World Space
        const worldX = (curScreenCoord.x / width - 0.5) * visibleWidth;
        let worldY = -(curScreenCoord.y / height - 0.5) * visibleHeight;

        // Subtle luxury floating bob while on loading screen
        if (introT < 1) {
          worldY += Math.sin(time * 1.5) * 0.04 * (1 - introT);
        }

        // Natural dimension of Sub Mark mesh is ~2.125
        const modelScale = (effectivePixelSize * worldUnitsPerPixel) / 2.125;

        logoWrapper.position.set(worldX, worldY, 0);
        logoWrapper.scale.setScalar(modelScale);

        // Rotation & Choreography:
        // Respect prefers-reduced-motion: static front-facing or gentle orientation
        const isReducedNow =
          document.documentElement.dataset.reducedMotion === "true";
        const scrollRotY = isReducedNow ? 0 : prog * Math.PI * 18;
        const tiltZ = isReducedNow ? 0 : Math.sin(prog * Math.PI * 6) * 0.08;
        const tiltX = isReducedNow ? 0 : Math.cos(prog * Math.PI * 4) * 0.04;

        // CTA docking forward-facing alignment
        const ctaBlend = Math.max(0, Math.min(1, (prog - 0.875) / (0.920 - 0.875)));
        const ctaRotY = Math.sin(time * 0.9) * 0.06;
        const targetDockRotY = Math.round(scrollRotY / (Math.PI * 2)) * (Math.PI * 2);

        const activeRotY = (1 - ctaBlend) * scrollRotY + ctaBlend * (targetDockRotY + ctaRotY);
        const activeRotX = (1 - ctaBlend) * tiltX;
        const activeRotZ = (1 - ctaBlend) * tiltZ;

        if (introT < 1) {
          // 1080° spin (1.8s) + 2.0s pause loop calculated smoothly and deterministically
          const cycleDuration = 3.8; // 1.8s spin + 2.0s pause
          const spinDuration = 1.8;
          const spinAngle = Math.PI * 6; // 1080 degrees (3 full 360° revolutions)

          const cycleIndex = Math.floor(time / cycleDuration);
          const cycleTime = time % cycleDuration;

          let currentSpinY = cycleIndex * spinAngle;
          if (cycleTime < spinDuration) {
            // 1.8s active spin with luxury power2.inOut ease
            const p = cycleTime / spinDuration;
            const easeP = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
            currentSpinY += easeP * spinAngle;
          } else {
            // 2.0s resting pause facing front
            currentSpinY += spinAngle;
          }

          currentLoadingSpinYRef.current = currentSpinY;
          const targetRevY = targetTravelAngleRef.current;
          const travelRotY =
            introT <= 0
              ? currentSpinY
              : (1 - introT) * startTravelAngleRef.current + introT * (targetRevY + activeRotY);
          pivot.rotation.y = travelRotY;
          pivot.rotation.x = 0;
          pivot.rotation.z = introT * activeRotZ;
        } else {
          pivot.rotation.y = activeRotY;
          pivot.rotation.x = activeRotX;
          pivot.rotation.z = activeRotZ;
        }

        // Dynamic Interactive Floating HUD tracking the live 3D logo
        if (hudRef.current) {
          hudRef.current.style.left = `${curScreenCoord.x}px`;
          hudRef.current.style.top = `${curScreenCoord.y}px`;
          const hitSize = Math.max(48, effectivePixelSize + 16);
          hudRef.current.style.width = `${hitSize}px`;
          hudRef.current.style.height = `${hitSize}px`;
          hudRef.current.style.transform = `translate(-50%, -50%)`;
          hudRef.current.style.opacity = introT >= 1 ? "1" : "0";
          hudRef.current.style.pointerEvents = introT >= 1 ? "auto" : "none";
        }
      }

      renderer.render(scene, camera);
    };

    animate();

    // 8. Cleanup & Resource Disposal
    return () => {
      isCancelled = true;
      cancelAnimationFrame(animFrameId);
      window.removeEventListener("resize", handleResize);
      if (resizeObserver) {
        resizeObserver.disconnect();
      }
      clearTimeout(timer1);
      clearTimeout(timer2);
      clearTimeout(timer3);

      orionMaterial.dispose();

      scene.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          if (m.geometry) m.geometry.dispose();
        }
      });

      renderer.dispose();
    };
  }, []);

  return (
    <div
      ref={containerRef}
      className="absolute inset-0 w-full h-full pointer-events-none z-[45] overflow-hidden"
    >
      {/* 3D WebGL Canvas for Orion Sub Mark (100% Transparent Background) */}
      <canvas
        ref={canvasRef}
        className="absolute inset-0 w-full h-full block pointer-events-none"
      />

      {/* Interactive Floating Touch/Click Area dynamically tracking the 3D Logo */}
      <div
        ref={hudRef}
        className="absolute pointer-events-auto select-none cursor-pointer rounded-full transition-opacity duration-300"
        onClick={handleClick}
        onMouseEnter={() => {
          isHoveredRef.current = true;
        }}
        onMouseLeave={() => {
          isHoveredRef.current = false;
        }}
        title="Orion One · Click to advance"
      />
    </div>
  );
}
