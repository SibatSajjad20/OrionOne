"use client";

import { useEffect, useRef, useState, useCallback, useMemo, memo } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/all";
import { ArrowRight, Play, Pause, Volume2, VolumeX, Maximize2, X } from "lucide-react";
import LoadingScreen from "./LoadingScreen";

const OrionLogoScrollWheel = dynamic(
  () => import("./OrionLogoScrollWheel"),
  { ssr: false }
);

if (typeof window !== "undefined") {
  gsap.registerPlugin(ScrollTrigger);
}

// ---------------------------------------------------------------------------
// MODULAR FRAME & ASSET CONFIGURATION
// Ready for future section video frames:
// When new section-specific cut frames are provided, simply swap the folder path
// or configure chapter-specific frame sequences below.
// ---------------------------------------------------------------------------
const CLOSING_FRAMES_COUNT = 24;
const TOTAL_FRAMES = 346 + CLOSING_FRAMES_COUNT;
const COLUMN_FRAMES_COUNT = 240;
const COL3_FRAMES_COUNT = 120;

// ---------------------------------------------------------------------------
// CHAPTER FRAME BOUNDARIES & GUARANTEED ANCHORS
// Strictly guarantees that fast scrolling NEVER displays frames outside their chapter.
// ---------------------------------------------------------------------------
interface ChapterDef {
  id: string;
  name: string;
  startIdx: number;  // 0-indexed inclusive
  endIdx: number;    // 0-indexed inclusive
  anchorIdx: number; // Guaranteed priority-loaded anchor frame index
}

const CHAPTER_DEFS: ChapterDef[] = [
  { id: "scene5", name: "Masterplan", startIdx: 240, endIdx: 311, anchorIdx: 240 },      // video-frames 205..276 (pure Masterplan)
  { id: "scene4", name: "Destination", startIdx: 312, endIdx: 345, anchorIdx: 312 },     // video-frames 164..197 (Infinity Pool)
  { id: "scene7", name: "Closing", startIdx: 346, endIdx: 369, anchorIdx: 346 },         // closing-frames 1..24
];

function getMainFrameUrl(idx: number): string {
  if (idx < 240) {
    return "";
  }
  if (idx <= 311) {
    const frameNum = String(idx - 240 + 205).padStart(4, "0");
    return `/video-frames/frame_${frameNum}.webp`;
  }
  if (idx <= 345) {
    const frameNum = String(idx - 312 + 164).padStart(4, "0");
    return `/video-frames/frame_${frameNum}.webp`;
  }
  const frameNum = String(idx - 346 + 1).padStart(4, "0");
  return `/closing-frames/frame_${frameNum}.webp`;
}

type FrameDrawable = HTMLImageElement | ImageBitmap;

function detectCompactDevice(): boolean {
  if (typeof window === "undefined") return false;
  const nav = navigator as Navigator & {
    deviceMemory?: number;
    connection?: { saveData?: boolean };
  };
  return (
    window.innerWidth < 768 ||
    (typeof nav.deviceMemory === "number" && nav.deviceMemory <= 3) ||
    Boolean(nav.connection?.saveData)
  );
}

function isDrawableReady(src: FrameDrawable | null | undefined): src is FrameDrawable {
  if (!src) return false;
  if (typeof HTMLImageElement !== "undefined" && src instanceof HTMLImageElement) {
    return src.complete && src.naturalWidth > 0;
  }
  const bmp = src as ImageBitmap;
  return bmp.width > 0 && bmp.height > 0;
}

function getDrawableSize(src: FrameDrawable): { w: number; h: number } {
  if (typeof HTMLImageElement !== "undefined" && src instanceof HTMLImageElement) {
    return { w: src.naturalWidth || src.width, h: src.naturalHeight || src.height };
  }
  const bmp = src as ImageBitmap;
  return { w: bmp.width, h: bmp.height };
}

// Bidirectional, chapter-clamped safe drawable lookup across sliding window + anchors
function getSafeDrawable(
  cache: Map<number, FrameDrawable>,
  anchors: Map<number, FrameDrawable>,
  targetIdx: number
): FrameDrawable | null {
  const direct = cache.get(targetIdx);
  if (isDrawableReady(direct)) return direct;
  const anchorDirect = anchors.get(targetIdx);
  if (isDrawableReady(anchorDirect)) return anchorDirect;

  const chapter = CHAPTER_DEFS.find((c) => targetIdx >= c.startIdx && targetIdx <= c.endIdx);
  if (!chapter) {
    return anchors.get(312) || anchors.get(346) || anchors.get(240) || null;
  }

  let bestFrame: FrameDrawable | null = null;
  let minDiff = Infinity;
  for (let i = chapter.startIdx; i <= chapter.endIdx; i++) {
    const candidate = cache.get(i) || anchors.get(i);
    if (isDrawableReady(candidate)) {
      const diff = Math.abs(i - targetIdx);
      if (diff < minDiff) {
        minDiff = diff;
        bestFrame = candidate;
      }
    }
  }

  if (bestFrame) return bestFrame;
  return anchors.get(chapter.anchorIdx) || null;
}

function getSafeColDrawable(
  cache: Map<number, FrameDrawable>,
  poster: FrameDrawable | null,
  targetIdx: number,
  frameCount: number = COLUMN_FRAMES_COUNT
): FrameDrawable | null {
  const direct = cache.get(targetIdx);
  if (isDrawableReady(direct)) return direct;
  if (targetIdx === 0 && isDrawableReady(poster)) return poster;

  for (let offset = 1; offset < frameCount; offset++) {
    const left = targetIdx - offset;
    if (left >= 0) {
      const f = cache.get(left);
      if (isDrawableReady(f)) return f;
    }
    const right = targetIdx + offset;
    if (right < frameCount) {
      const f = cache.get(right);
      if (isDrawableReady(f)) return f;
    }
  }

  return isDrawableReady(poster) ? poster : null;
}

function closeDrawable(d: FrameDrawable | null | undefined): void {
  if (!d) return;
  if (typeof ImageBitmap !== "undefined" && d instanceof ImageBitmap) {
    try {
      d.close();
    } catch {
      // already closed
    }
  }
}

async function decodeBlobToDrawable(
  blob: Blob
): Promise<FrameDrawable | null> {
  if (typeof createImageBitmap === "function") {
    try {
      return await createImageBitmap(blob);
    } catch {
      return null;
    }
  }
  return new Promise((resolve) => {
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(null);
    };
    img.src = url;
  });
}

async function fetchDecodeDrawable(src: string): Promise<FrameDrawable | null> {
  if (typeof createImageBitmap === "function" && typeof fetch === "function") {
    try {
      const res = await fetch(src, { cache: "force-cache" });
      if (!res.ok) return null;
      const blob = await res.blob();
      return await createImageBitmap(blob);
    } catch {
      return null;
    }
  }
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

const BRAND_PILLARS = [
  {
    name: "Lakefront",
    desc: "Designed around open water and walkable paths so the lake is part of daily life.",
  },
  {
    name: "Wellness",
    desc: "Landscaped trails, fresh air, and quiet spaces to slow down and recharge.",
  },
  {
    name: "Community",
    desc: "Lakeside dining, cafés, and shared outdoor spaces where neighbors naturally gather.",
  },
  {
    name: "Luxury",
    desc: "Honest materials, careful detailing, and lasting finishes without unnecessary clutter.",
  },
];

// ---------------------------------------------------------------------------
// MODULAR 3-COLUMN INVESTMENT CONFIGURATION
// Ready for future column-specific video frames / folders:
// Simply update startFrame / endFrame or point to separate column asset arrays.
// ---------------------------------------------------------------------------
interface InvestmentColumnConfig {
  id: string;
  number: string;
  title: string;
  subtitle: string;
  detail: string;
  folder: string;
}

const INVESTMENT_COLUMNS: InvestmentColumnConfig[] = [
  {
    id: "col-1",
    number: "01",
    title: "Commercial Arcade",
    subtitle: "High-End Galleria",
    detail: "Double-height retail spaces built for flagship stores, cafés, and everyday footfall.",
    folder: "column-1-frames",
  },
  {
    id: "col-2",
    number: "02",
    title: "Curated Residences",
    subtitle: "Panoramic Lake Living",
    detail: "Bright, open apartments with floor-to-ceiling glass and private terraces facing the lake.",
    folder: "column-2-frames",
  },
  {
    id: "col-3",
    number: "03",
    title: "Signature Amenities",
    subtitle: "Promenade & Fine Dining",
    detail: "Waterfront dining, a residents' wellness club, and shaded walkways along the shore.",
    folder: "column-3-frames",
  },
];

// ---------------------------------------------------------------------------
// GLOBAL FRAME CACHE ACROSS NEXT.JS CLIENT-SIDE ROUTE TRANSITIONS
// When navigating between pages (e.g. Home -> Residences -> Home), Next.js unmounts
// CinematicCanvasComponent. This persistent cache keeps all decoded Image objects
// in memory so returning to the home page skips the preloader entirely and renders
// frame 0 and Section 1 instantly without any loading screen or scroll lock.
// ---------------------------------------------------------------------------
interface OrionFramesCache {
  anchorBitmaps: Map<number, FrameDrawable>;
  blobCache: Map<number, Blob>;
  colAnchors: (FrameDrawable | null)[];
  isLoaded: boolean;
}

let moduleFramesCache: OrionFramesCache | null = null;

function getGlobalFramesCache(): OrionFramesCache | null {
  if (moduleFramesCache?.isLoaded && moduleFramesCache.anchorBitmaps.size > 0) {
    return moduleFramesCache;
  }
  if (typeof window !== "undefined") {
    const win = window as unknown as { __orionFramesCacheV11?: OrionFramesCache };
    if (win.__orionFramesCacheV11?.isLoaded && win.__orionFramesCacheV11.anchorBitmaps.size > 0) {
      moduleFramesCache = win.__orionFramesCacheV11;
      return moduleFramesCache;
    }
  }
  return null;
}

function setGlobalFramesCache(cache: OrionFramesCache): void {
  moduleFramesCache = cache;
  if (typeof window !== "undefined") {
    (window as unknown as { __orionFramesCacheV11?: OrionFramesCache }).__orionFramesCacheV11 = cache;
  }
}

interface CinematicCanvasProps {
  onOpenInquiry?: () => void;
}

function formatVideoTime(seconds: number): string {
  if (isNaN(seconds) || seconds < 0) return "0:00";
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${s < 10 ? "0" : ""}${s}`;
}

function CinematicCanvasComponent({ onOpenInquiry }: CinematicCanvasProps) {
  const containerRef = useRef<HTMLElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const heroVideoRef = useRef<HTMLVideoElement>(null);
  const latestHeroTargetTimeRef = useRef<number | null>(null);
  const isHeroVisibleRef = useRef<boolean>(true);

  // Story Chapter Overlay Refs
  const ch2Ref = useRef<HTMLDivElement>(null); // 01. Architecture / A New Horizon
  const ch3Ref = useRef<HTMLDivElement>(null); // 02. Waterfront
  const unveilingRef = useRef<HTMLDivElement>(null); // 02.5 Official Unveiling / Launch Event
  const ch4Ref = useRef<HTMLDivElement>(null); // 03. Destination & Pillars
  const ch5Ref = useRef<HTMLDivElement>(null); // 04. District Masterplan
  const ch6Ref = useRef<HTMLDivElement>(null); // 05. Investment Proposition
  const ch7Ref = useRef<HTMLDivElement>(null); // 06. Closing Horizon & CTA
  const closingLogoTargetRef = useRef<HTMLDivElement>(null); // 3D Orion Logo Docking Anchor (Scene 6 / CTA)
  const scene1LogoAnchorRef = useRef<HTMLDivElement>(null); // Scene 1 beside heading
  const scene2LogoAnchorRef = useRef<HTMLDivElement>(null); // Scene 2 Waterfront left heading
  const sceneUnveilingLogoAnchorRef = useRef<HTMLDivElement>(null); // Scene 2.5 Unveiling
  const scene3LogoAnchorRef = useRef<HTMLDivElement>(null); // Scene 3 District Masterplan top
  const scene4LogoAnchorRef = useRef<HTMLDivElement>(null); // Scene 4 Investment top
  const col1LogoAnchorRef = useRef<HTMLDivElement>(null); // Scene 4 Column 1 top
  const col2LogoAnchorRef = useRef<HTMLDivElement>(null); // Scene 4 Column 2 top
  const col3LogoAnchorRef = useRef<HTMLDivElement>(null); // Scene 4 Column 3 top
  const scene5LogoAnchorRef = useRef<HTMLDivElement>(null); // Scene 5 Destination top
  const scrollProgressRef = useRef<number>(0);

  // Video Player state & refs for Launch Event Chapter
  const unveilingVideoRef = useRef<HTMLVideoElement>(null);
  const cinemaModalVideoRef = useRef<HTMLVideoElement>(null);
  const hasStartedVideoRef = useRef(false);
  const [isVideoPlaying, setIsVideoPlaying] = useState(false);
  const [isVideoMuted, setIsVideoMuted] = useState(true);
  const [isCinemaModalOpen, setIsCinemaModalOpen] = useState(false);
  const [videoProgress, setVideoProgress] = useState(0);
  const [videoCurrentTime, setVideoCurrentTime] = useState(0);
  const [videoDuration, setVideoDuration] = useState(68);
  const [isHoveringVideo, setIsHoveringVideo] = useState(false);

  const targetRefs = useMemo(
    () => ({
      scene1: scene1LogoAnchorRef,
      scene2: scene2LogoAnchorRef,
      sceneUnveiling: sceneUnveilingLogoAnchorRef,
      scene3: scene3LogoAnchorRef,
      scene4: scene4LogoAnchorRef,
      col1: col1LogoAnchorRef,
      col2: col2LogoAnchorRef,
      col3: col3LogoAnchorRef,
      scene5: scene5LogoAnchorRef,
      scene6: closingLogoTargetRef,
    }),
    []
  );

  // 3 Investment Column Canvas, Content, Bar & Scrim Refs
  const col1ContainerRef = useRef<HTMLDivElement>(null);
  const col2ContainerRef = useRef<HTMLDivElement>(null);
  const col3ContainerRef = useRef<HTMLDivElement>(null);
  const col1CanvasRef = useRef<HTMLCanvasElement>(null);
  const col2CanvasRef = useRef<HTMLCanvasElement>(null);
  const col3CanvasRef = useRef<HTMLCanvasElement>(null);
  const col1CardRef = useRef<HTMLDivElement>(null);
  const col2CardRef = useRef<HTMLDivElement>(null);
  const col3CardRef = useRef<HTMLDivElement>(null);
  const col1BarRef = useRef<HTMLDivElement>(null);
  const col2BarRef = useRef<HTMLDivElement>(null);
  const col3BarRef = useRef<HTMLDivElement>(null);
  const col1ScrimRef = useRef<HTMLDivElement>(null);
  const col2ScrimRef = useRef<HTMLDivElement>(null);
  const col3ScrimRef = useRef<HTMLDivElement>(null);
  const col1CtxRef = useRef<CanvasRenderingContext2D | null>(null);
  const col2CtxRef = useRef<CanvasRenderingContext2D | null>(null);
  const col3CtxRef = useRef<CanvasRenderingContext2D | null>(null);
  const col1LastFrameRef = useRef<number>(-1);
  const col2LastFrameRef = useRef<number>(-1);
  const col3LastFrameRef = useRef<number>(-1);

  // Frame Cache Refs & Initial Cache Check
  const initialCache = getGlobalFramesCache();
  const anchorBitmapsRef = useRef<Map<number, FrameDrawable>>(
    initialCache?.anchorBitmaps || new Map()
  );
  const blobCacheRef = useRef<Map<number, Blob>>(
    initialCache?.blobCache || new Map()
  );
  const inFlightBlobRef = useRef<Map<number, Promise<Blob | null>>>(new Map());
  const colAnchorsRef = useRef<(FrameDrawable | null)[]>(
    initialCache?.colAnchors || [null, null, null]
  );

  // Render Target State Refs for Decoupled RAF Engine (with Dual-Frame Hardware Crossfade)
  const targetMainFrameRef = useRef<number>(-1);
  const targetBlendFrameRef = useRef<number>(-1);
  const targetBlendAlphaRef = useRef<number>(0);
  const lastBlendFrameRef = useRef<number>(-1);
  const lastBlendAlphaRef = useRef<number>(0);
  const targetCol1FrameRef = useRef<number>(0);
  const targetCol2FrameRef = useRef<number>(0);
  const targetCol3FrameRef = useRef<number>(0);
  const isSection6ActiveRef = useRef<boolean>(false);
  const isSection6FullyOpaqueRef = useRef<boolean>(false);

  const [loadingProgress, setLoadingProgress] = useState(() => (initialCache?.isLoaded ? 100 : 0));
  const [isLoaded, setIsLoaded] = useState(() => !!initialCache?.isLoaded);
  const [isPreloaderDone, setIsPreloaderDone] = useState(() => !!initialCache?.isLoaded);
  const [activeMobileCol, setActiveMobileCol] = useState<number>(0);
  const lastMobileColRef = useRef<number>(0);
  const preloaderRef = useRef<HTMLDivElement>(null);
  const hasAnimatedEntrance = useRef(!!initialCache?.isLoaded);
  const ctxRef = useRef<CanvasRenderingContext2D | null>(null);
  const ambientCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const lastFrameIndexRef = useRef<number>(-99);
  const bitmapCacheRef = useRef<Map<number, FrameDrawable>>(new Map());
  const bitmapPendingRef = useRef<Set<number>>(new Set());
  const col1CacheRef = useRef<Map<number, FrameDrawable>>(new Map());
  const col2CacheRef = useRef<Map<number, FrameDrawable>>(new Map());
  const col3CacheRef = useRef<Map<number, FrameDrawable>>(new Map());
  const colPendingRef = useRef<Set<string>>(new Set());
  const isCompactRef = useRef<boolean>(false);
  const isMountedRef = useRef<boolean>(true);

  // Lock scroll, hide scrollbar, and prevent all scroll interactions until loading completes
  useEffect(() => {
    const getLenis = () =>
      (
        window as unknown as {
          lenis?: {
            stop: () => void;
            start: () => void;
            scrollTo: (target: number, opts?: { immediate?: boolean }) => void;
            resize: () => void;
          };
        }
      ).lenis;

    if (!isPreloaderDone) {
      document.documentElement.classList.add("loading-lock");
      document.body.classList.add("loading-lock");

      const lenis = getLenis();
      if (lenis) {
        lenis.stop();
        lenis.scrollTo(0, { immediate: true });
      }
      window.scrollTo(0, 0);

      // Prevent wheel, touch, and scroll keys while loading
      const preventScroll = (e: Event) => {
        e.preventDefault();
      };
      const preventKeyScroll = (e: KeyboardEvent) => {
        if (
          [
            "Space",
            "ArrowUp",
            "ArrowDown",
            "PageUp",
            "PageDown",
            "Home",
            "End",
          ].includes(e.code)
        ) {
          e.preventDefault();
        }
      };

      window.addEventListener("wheel", preventScroll, { passive: false });
      window.addEventListener("touchmove", preventScroll, { passive: false });
      window.addEventListener("keydown", preventKeyScroll, { passive: false });

      return () => {
        window.removeEventListener("wheel", preventScroll);
        window.removeEventListener("touchmove", preventScroll);
        window.removeEventListener("keydown", preventKeyScroll);
      };
    } else {
      document.documentElement.classList.remove("loading-lock");
      document.body.classList.remove("loading-lock");

      const lenis = getLenis();
      if (lenis) {
        lenis.start();
        lenis.resize();
      }
      ScrollTrigger.refresh();
    }
  }, [isPreloaderDone]);

  // Ensure scroll lock is released if component unmounts
  useEffect(() => {
    return () => {
      document.documentElement.classList.remove("loading-lock");
      document.body.classList.remove("loading-lock");
      const lenis = (window as unknown as { lenis?: { start: () => void; resize: () => void } }).lenis;
      if (lenis) {
        lenis.start();
        lenis.resize();
      }
      ScrollTrigger.refresh();
    };
  }, []);

  // Launch Film Video Player Handlers & Scrubbing
  const togglePlay = useCallback((e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    const v = unveilingVideoRef.current;
    if (!v) return;
    if (v.paused) {
      v.play().then(() => setIsVideoPlaying(true)).catch(() => {});
    } else {
      v.pause();
      setIsVideoPlaying(false);
    }
  }, []);

  const toggleMute = useCallback((e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    const v = unveilingVideoRef.current;
    if (!v) return;
    v.muted = !v.muted;
    setIsVideoMuted(v.muted);
  }, []);

  const handleTimeUpdate = useCallback(() => {
    const v = unveilingVideoRef.current;
    if (!v) return;
    setVideoCurrentTime(v.currentTime);
    if (v.duration && !isNaN(v.duration) && v.duration > 0) {
      setVideoDuration(v.duration);
      setVideoProgress((v.currentTime / v.duration) * 100);
    }
  }, []);

  const handleScrub = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    e.stopPropagation();
    const v = unveilingVideoRef.current;
    if (!v || !v.duration) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const pct = Math.max(0, Math.min(1, clickX / rect.width));
    v.currentTime = pct * v.duration;
    setVideoProgress(pct * 100);
  }, []);

  const openCinemaModal = useCallback((e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    const v = unveilingVideoRef.current;
    if (v) {
      v.pause();
      setIsVideoPlaying(false);
    }
    const lenis = (window as unknown as { lenis?: { stop: () => void } }).lenis;
    if (lenis) lenis.stop();
    setIsCinemaModalOpen(true);
  }, []);

  const closeCinemaModal = useCallback(() => {
    const modalVideo = cinemaModalVideoRef.current;
    if (modalVideo) {
      modalVideo.pause();
    }
    const lenis = (window as unknown as { lenis?: { start: () => void } }).lenis;
    if (lenis) lenis.start();
    setIsCinemaModalOpen(false);
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isCinemaModalOpen) {
        closeCinemaModal();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isCinemaModalOpen, closeCinemaModal]);

  // Dual-frame rendering engine with GPU ImageBitmap & high-quality scaling
  const renderToCanvas = useCallback(
    (
      imgA: FrameDrawable | null,
      imgB: FrameDrawable | null = null,
      blendAlpha: number = 0
    ) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      if (!ctxRef.current) {
        ctxRef.current = canvas.getContext("2d", { alpha: false });
      }
      const ctx = ctxRef.current;
      if (!ctx) return;

      const drawBackdrop = () => {
        const grad = ctx.createRadialGradient(
          canvas.width * 0.3,
          canvas.height * 0.45,
          0,
          canvas.width * 0.45,
          canvas.height * 0.5,
          Math.max(canvas.width, canvas.height) * 0.85
        );
        grad.addColorStop(0, "#1b4a4a");
        grad.addColorStop(0.5, "#153D3D");
        grad.addColorStop(1, "#091c1c");
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      };

      const drawFrame = (src: FrameDrawable, alpha: number) => {
        if (!isDrawableReady(src)) return;
        const { w: srcW, h: srcH } = getDrawableSize(src);
        if (srcW === 0 || srcH === 0) return;

        if (alpha < 0.999) {
          ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
        }

        // Full-bleed cover across all viewports for 16:9 2K & HD sequences
        const hRatio = canvas.width / srcW;
        const vRatio = canvas.height / srcH;
        const ratio = Math.max(hRatio, vRatio);

        const centerShift_x = (canvas.width - srcW * ratio) / 2;
        const centerShift_y = (canvas.height - srcH * ratio) / 2;

        ctx.drawImage(
          src,
          0,
          0,
          srcW,
          srcH,
          centerShift_x,
          centerShift_y,
          srcW * ratio,
          srcH * ratio
        );

        if (alpha < 0.999) {
          ctx.globalAlpha = 1.0;
        }
      };

      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "medium";

      if (isDrawableReady(imgA)) {
        drawFrame(imgA, 1.0);
      } else {
        drawBackdrop();
      }

      // Optical crossfade: smoothly blend secondary incoming frame directly into the exact same buffer
      if (blendAlpha > 0.002 && isDrawableReady(imgB)) {
        drawFrame(imgB, blendAlpha);
      }
    },
    []
  );

  const getOrFetchFrameBlob = useCallback((idx: number): Promise<Blob | null> => {
    const existing = blobCacheRef.current.get(idx);
    if (existing) return Promise.resolve(existing);

    const inflight = inFlightBlobRef.current.get(idx);
    if (inflight) return inflight;

    const url = getMainFrameUrl(idx);
    if (!url) return Promise.resolve(null);
    const p = fetch(url, { cache: "force-cache" })
      .then(async (res) => {
        if (!res.ok) return null;
        const blob = await res.blob();
        blobCacheRef.current.set(idx, blob);
        return blob;
      })
      .catch(() => null)
      .finally(() => {
        inFlightBlobRef.current.delete(idx);
      });

    inFlightBlobRef.current.set(idx, p);
    return p;
  }, []);

  // Sliding-window off-thread ImageBitmap pre-decoder with compressed Blob cache
  const warmBitmapWindow = useCallback(
    (centerIdx: number, protectA: number, protectB: number) => {
      if (centerIdx < 0) return;
      const cache = bitmapCacheRef.current;
      const pending = bitmapPendingRef.current;
      const anchors = anchorBitmapsRef.current;
      const maxBitmaps = isCompactRef.current ? 32 : 72;
      const maxConcurrent = 14;

      const offsets = [0, 1, -1, 2, -2, 3, -3, 4, -4, 5, -5, 6, 7, 8, -6, 9, 10, 11, 12, 13, 14, 15, 16];
      for (const offset of offsets) {
        // Never block the exact active frame (offset === 0) behind background decodes
        if (offset !== 0 && pending.size >= maxConcurrent) break;
        const idx = centerIdx + offset;
        if (idx < 240 || idx >= TOTAL_FRAMES) continue;
        if (cache.has(idx) || anchors.has(idx) || pending.has(idx)) continue;

        pending.add(idx);
        getOrFetchFrameBlob(idx)
          .then((blob) => (blob ? decodeBlobToDrawable(blob) : null))
          .then((bmp) => {
            pending.delete(idx);
            if (!bmp) return;
            if (!isMountedRef.current) {
              closeDrawable(bmp);
              return;
            }
            cache.set(idx, bmp);
            while (cache.size > maxBitmaps) {
              let evicted = false;
              for (const oldestKey of cache.keys()) {
                if (oldestKey !== protectA && oldestKey !== protectB && oldestKey !== centerIdx) {
                  const oldBmp = cache.get(oldestKey);
                  cache.delete(oldestKey);
                  closeDrawable(oldBmp);
                  evicted = true;
                  break;
                }
              }
              if (!evicted) break;
            }
            if (Math.abs(targetMainFrameRef.current - idx) <= 6) {
              lastFrameIndexRef.current = -99;
            }
            if (targetBlendFrameRef.current === idx) {
              lastBlendFrameRef.current = -1;
            }
          })
          .catch(() => {
            pending.delete(idx);
          });
      }
    },
    [getOrFetchFrameBlob]
  );

  const warmColumnBitmapWindow = useCallback(
    (colNum: 1 | 2 | 3, centerIdx: number, frameCount: number) => {
      if (centerIdx < 0) return;
      const cache =
        colNum === 1 ? col1CacheRef.current : colNum === 2 ? col2CacheRef.current : col3CacheRef.current;
      const pending = colPendingRef.current;
      const folder =
        colNum === 1 ? "column-1-frames" : colNum === 2 ? "column-2-frames" : "column-3-frames";
      const maxColBitmaps = 10;

      const offsets = [0, 1, -1, 2, -2, 3, 4];
      for (const offset of offsets) {
        const idx = centerIdx + offset;
        if (idx < 0 || idx >= frameCount) continue;
        const key = `${colNum}:${idx}`;
        if (cache.has(idx) || pending.has(key)) continue;

        pending.add(key);
        const frameNum = String(idx + 1).padStart(4, "0");
        fetchDecodeDrawable(`/${folder}/frame_${frameNum}.webp`)
          .then((bmp) => {
            pending.delete(key);
            if (!bmp) return;
            if (!isMountedRef.current) {
              closeDrawable(bmp);
              return;
            }
            cache.set(idx, bmp);
            while (cache.size > maxColBitmaps) {
              let evicted = false;
              for (const oldestKey of cache.keys()) {
                if (oldestKey !== centerIdx) {
                  const oldBmp = cache.get(oldestKey);
                  cache.delete(oldestKey);
                  closeDrawable(oldBmp);
                  evicted = true;
                  break;
                }
              }
              if (!evicted) break;
            }
            if (colNum === 1 && targetCol1FrameRef.current === idx) col1LastFrameRef.current = -1;
            if (colNum === 2 && targetCol2FrameRef.current === idx) col2LastFrameRef.current = -1;
            if (colNum === 3 && targetCol3FrameRef.current === idx) col3LastFrameRef.current = -1;
          })
          .catch(() => {
            pending.delete(key);
          });
      }
    },
    []
  );

  // Column-specific canvas renderer with aspect-ratio cover
  const renderFrameToColumnCanvas = useCallback(
    (
      canvas: HTMLCanvasElement | null,
      ctxHolder: { current: CanvasRenderingContext2D | null },
      img: FrameDrawable | null
    ) => {
      if (!canvas || !isDrawableReady(img)) return;
      if (canvas.width === 0 || canvas.height === 0) {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const rect = canvas.getBoundingClientRect();
        canvas.width = (rect.width || 360) * dpr;
        canvas.height = (rect.height || 420) * dpr;
      }
      if (!ctxHolder.current) {
        ctxHolder.current = canvas.getContext("2d", { alpha: false });
      }
      const ctx = ctxHolder.current;
      if (!ctx) return;

      const { w: srcW, h: srcH } = getDrawableSize(img);
      if (srcW === 0 || srcH === 0) return;
      const hRatio = canvas.width / srcW;
      const vRatio = canvas.height / srcH;
      const ratio = Math.max(hRatio, vRatio);

      const centerShift_x = (canvas.width - srcW * ratio) / 2;
      const centerShift_y = (canvas.height - srcH * ratio) / 2;

      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "medium";
      ctx.drawImage(
        img,
        0,
        0,
        srcW,
        srcH,
        centerShift_x,
        centerShift_y,
        srcW * ratio,
        srcH * ratio
      );
    },
    []
  );

  // High-DPI Canvas Resizing tuned for 2K desktop & sharp mobile viewports
  const updateCanvasSize = useCallback(() => {
    const canvas = canvasRef.current;
    const isMobile = window.innerWidth < 768;
    const dpr = Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2);
    if (canvas) {
      const rawW = window.innerWidth * dpr;
      const rawH = window.innerHeight * dpr;
      const maxW = isMobile ? 1280 : 2560;
      const maxH = 1440;
      const capScale = Math.min(1, maxW / Math.max(rawW, 1), maxH / Math.max(rawH, 1));
      canvas.width = Math.max(1, Math.round(rawW * capScale));
      canvas.height = Math.max(1, Math.round(rawH * capScale));
      lastFrameIndexRef.current = -99; // Invalidate frame cache to force fresh redraw
      lastBlendFrameRef.current = -1;
      lastBlendAlphaRef.current = 0;

      if (anchorBitmapsRef.current.size > 0 || bitmapCacheRef.current.size > 0) {
        const curImg =
          targetMainFrameRef.current >= 0
            ? getSafeDrawable(bitmapCacheRef.current, anchorBitmapsRef.current, targetMainFrameRef.current)
            : null;
        const blendImg =
          targetBlendFrameRef.current >= 0
            ? getSafeDrawable(bitmapCacheRef.current, anchorBitmapsRef.current, targetBlendFrameRef.current)
            : null;
        renderToCanvas(curImg, blendImg, targetBlendAlphaRef.current);
      }
    }

    const colWidth = isMobile ? window.innerWidth : window.innerWidth / 3;
    const colHeight = window.innerHeight;
    const colDpr = Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2);
    const colCanvases = [
      {
        canvas: col1CanvasRef.current,
        ctx: col1CtxRef,
        lastRef: col1LastFrameRef,
        cacheRef: col1CacheRef,
        poster: colAnchorsRef.current[0],
        targetRef: targetCol1FrameRef,
        count: COLUMN_FRAMES_COUNT,
      },
      {
        canvas: col2CanvasRef.current,
        ctx: col2CtxRef,
        lastRef: col2LastFrameRef,
        cacheRef: col2CacheRef,
        poster: colAnchorsRef.current[1],
        targetRef: targetCol2FrameRef,
        count: COLUMN_FRAMES_COUNT,
      },
      {
        canvas: col3CanvasRef.current,
        ctx: col3CtxRef,
        lastRef: col3LastFrameRef,
        cacheRef: col3CacheRef,
        poster: colAnchorsRef.current[2],
        targetRef: targetCol3FrameRef,
        count: COL3_FRAMES_COUNT,
      },
    ];
    colCanvases.forEach(({ canvas: c, ctx, lastRef, cacheRef, poster, targetRef, count }) => {
      if (!c) return;
      const rect = c.getBoundingClientRect();
      const w = rect.width > 0 ? rect.width : colWidth;
      const h = rect.height > 0 ? rect.height : colHeight;
      c.width = Math.min(Math.round(w * colDpr), 1600);
      c.height = Math.min(Math.round(h * colDpr), 1440);
      lastRef.current = -1;
      const curColImg = getSafeColDrawable(cacheRef.current, poster, targetRef.current, count);
      if (curColImg) {
        renderFrameToColumnCanvas(c, ctx, curColImg);
      }
    });
  }, [renderToCanvas, renderFrameToColumnCanvas]);

  // ---------------------------------------------------------------------------
  // BOUNDED STREAMING FRAME ENGINE (WebP + Off-Thread ImageBitmap LRU)
  // 1. Phase 0 decodes only critical opening frames (0..10) + 14 chapter/hero anchors
  //    into a small persistent anchor map (~15 frames) for instant unlock & scrubbing.
  // 2. Active scroll frames are decoded off-thread into a bounded LRU ImageBitmap
  //    sliding window (max 28 desktop / 16 mobile), closing evicted bitmaps
  //    immediately to prevent browser OOM / tab crashes.
  // 3. Remaining frames are gently warmed into the browser HTTP cache without
  //    retaining decoded RGBA bitmaps in JS/GPU memory.
  // ---------------------------------------------------------------------------
  useEffect(() => {
    let isCancelled = false;
    isMountedRef.current = true;
    const isCompact = detectCompactDevice();
    isCompactRef.current = isCompact;
    const heroSrc = isCompact
      ? "/hero-original-720.mp4"
      : "/hero-original-upscaled-1080.mp4";
    if (heroVideoRef.current && heroVideoRef.current.getAttribute("src") !== heroSrc) {
      heroVideoRef.current.src = heroSrc;
      heroVideoRef.current.load();
    }
    const bitmapCache = bitmapCacheRef.current;
    const bitmapPending = bitmapPendingRef.current;
    const col1Cache = col1CacheRef.current;
    const col2Cache = col2CacheRef.current;
    const col3Cache = col3CacheRef.current;
    const colPending = colPendingRef.current;

    const runWorkerPool = async (
      tasks: (() => Promise<void>)[],
      concurrency = 6
    ) => {
      let taskIdx = 0;
      const workers = new Array(concurrency).fill(null).map(async () => {
        while (taskIdx < tasks.length) {
          if (isCancelled) break;
          const currentTask = tasks[taskIdx++];
          try {
            await currentTask();
          } catch {
            // continue
          }
        }
      });
      await Promise.all(workers);
    };

    const streamBlobsBackground = (indices: number[], concurrency = 8) => {
      const tasks = indices.map((idx) => async () => {
        if (isCancelled) return;
        await getOrFetchFrameBlob(idx);
      });
      runWorkerPool(tasks, concurrency);
    };

    // If anchor frames were already cached from a prior visit, restore immediately
    const cached = getGlobalFramesCache();
    if (cached?.isLoaded && cached.anchorBitmaps.size > 0) {
      anchorBitmapsRef.current = cached.anchorBitmaps;
      blobCacheRef.current = cached.blobCache;
      colAnchorsRef.current = cached.colAnchors;

      if (col1CanvasRef.current && cached.colAnchors[0]) {
        renderFrameToColumnCanvas(col1CanvasRef.current, col1CtxRef, cached.colAnchors[0]);
      }
      if (col2CanvasRef.current && cached.colAnchors[1]) {
        renderFrameToColumnCanvas(col2CanvasRef.current, col2CtxRef, cached.colAnchors[1]);
      }
      if (col3CanvasRef.current && cached.colAnchors[2]) {
        renderFrameToColumnCanvas(col3CanvasRef.current, col3CtxRef, cached.colAnchors[2]);
      }

      if (ch2Ref.current) {
        gsap.set(ch2Ref.current, { opacity: 1, y: 0, pointerEvents: "auto" });
        hasAnimatedEntrance.current = true;
      }

      warmBitmapWindow(240, 240, -1);

      return () => {
        isCancelled = true;
        isMountedRef.current = false;
        bitmapPending.clear();
        colPending.clear();
        bitmapCache.forEach((bmp) => closeDrawable(bmp));
        bitmapCache.clear();
        col1Cache.forEach((bmp) => closeDrawable(bmp));
        col1Cache.clear();
        col2Cache.forEach((bmp) => closeDrawable(bmp));
        col2Cache.clear();
        col3Cache.forEach((bmp) => closeDrawable(bmp));
        col3Cache.clear();
      };
    }

    const anchorMap = new Map<number, FrameDrawable>();
    const anchorSet = new Set<number>([240, 312, 346]);

    const decodeAtStartSet = new Set<number>(anchorSet);
    const phase0Set = new Set<number>(decodeAtStartSet);
    const phase0Indices = Array.from(phase0Set).sort((a, b) => a - b);

    const startPreload = async () => {
      let loadedCount = 0;
      const totalCount = phase0Indices.length;

      const mainTasks = phase0Indices.map((idx) => async () => {
        if (isCancelled) return;
        const blob = await getOrFetchFrameBlob(idx);
        if (isCancelled) return;
        if (blob && decodeAtStartSet.has(idx)) {
          const bmp = await decodeBlobToDrawable(blob);
          if (isCancelled) {
            closeDrawable(bmp);
            return;
          }
          if (bmp) {
            if (anchorSet.has(idx)) {
              anchorMap.set(idx, bmp);
            } else {
              bitmapCache.set(idx, bmp);
            }
          }
        }
        loadedCount++;
        const percent = Math.min(100, Math.floor((loadedCount / totalCount) * 100));
        setLoadingProgress(percent);
      });

      const timeoutPromise = new Promise<void>((resolve) => {
        setTimeout(resolve, 15000);
      });

      await Promise.race([
        runWorkerPool(mainTasks, 12),
        timeoutPromise,
      ]);

      if (isCancelled) return;

      anchorBitmapsRef.current = anchorMap;
      setIsLoaded(true);
      setLoadingProgress(100);

      const cacheEntry: OrionFramesCache = {
        anchorBitmaps: anchorMap,
        blobCache: blobCacheRef.current,
        colAnchors: [null, null, null],
        isLoaded: true,
      };
      setGlobalFramesCache(cacheEntry);

      warmBitmapWindow(240, 240, -1);

      // Smooth preloader dissolve with guaranteed completion even in background tabs
      let preloaderFinished = false;
      const finishPreloader = () => {
        if (preloaderFinished || isCancelled) return;
        preloaderFinished = true;
        setIsPreloaderDone(true);
      };

      if (preloaderRef.current) {
        gsap.to(preloaderRef.current, {
          opacity: 0,
          duration: 0.5,
          ease: "power2.inOut",
          onComplete: finishPreloader,
        });
        setTimeout(finishPreloader, 600);
      } else {
        finishPreloader();
      }

      if (ch2Ref.current) {
        gsap.fromTo(
          ch2Ref.current,
          { opacity: 0, y: 24 },
          {
            opacity: 1,
            y: 0,
            duration: 1.0,
            delay: 0.1,
            ease: "power3.out",
            onComplete: () => {
              hasAnimatedEntrance.current = true;
            },
          }
        );
      }

      // Load only the 3 column starter poster frames (no 600-frame startup flood)
      const colUrls = [
        "/column-1-frames/frame_0001.webp",
        "/column-2-frames/frame_0001.webp",
        "/column-3-frames/frame_0001.webp",
      ];
      Promise.all(colUrls.map((u) => fetchDecodeDrawable(u))).then(([p1, p2, p3]) => {
        if (isCancelled) {
          closeDrawable(p1);
          closeDrawable(p2);
          closeDrawable(p3);
          return;
        }
        colAnchorsRef.current = [p1, p2, p3];
        cacheEntry.colAnchors = [p1, p2, p3];
        if (p1) {
          col1LastFrameRef.current = 0;
          renderFrameToColumnCanvas(col1CanvasRef.current, col1CtxRef, p1);
        }
        if (p2) {
          col2LastFrameRef.current = 0;
          renderFrameToColumnCanvas(col2CanvasRef.current, col2CtxRef, p2);
        }
        if (p3) {
          col3LastFrameRef.current = 0;
          renderFrameToColumnCanvas(col3CanvasRef.current, col3CtxRef, p3);
        }
      });

      // Stream remaining compressed WebP Blobs into memory for Masterplan, Destination & Closing
      const laterScenes: number[] = [];
      for (let i = 240; i < TOTAL_FRAMES; i++) {
        if (phase0Set.has(i)) continue;
        laterScenes.push(i);
      }
      streamBlobsBackground(laterScenes, 8);
    };

    startPreload();

    return () => {
      isCancelled = true;
      isMountedRef.current = false;
      bitmapPending.clear();
      colPending.clear();
      bitmapCache.forEach((bmp) => closeDrawable(bmp));
      bitmapCache.clear();
      col1Cache.forEach((bmp) => closeDrawable(bmp));
      col1Cache.clear();
      col2Cache.forEach((bmp) => closeDrawable(bmp));
      col2Cache.clear();
      col3Cache.forEach((bmp) => closeDrawable(bmp));
      col3Cache.clear();
    };
  }, [renderToCanvas, renderFrameToColumnCanvas, warmBitmapWindow, getOrFetchFrameBlob]);

  // Handle Resize
  useEffect(() => {
    updateCanvasSize();
    window.addEventListener("resize", updateCanvasSize);
    return () => window.removeEventListener("resize", updateCanvasSize);
  }, [updateCanvasSize]);

  // ---------------------------------------------------------------------------
  // DECOUPLED RAF RENDER TICKER
  // Coalesces canvas draws to at most 1 draw per display refresh (60Hz / 120Hz)
  // with sub-frame progress smoothing so every 24fps frame glides without stepping.
  // ---------------------------------------------------------------------------
  useEffect(() => {
    let smoothedProg = scrollProgressRef.current;

    const computeFramesForProgress = (progress: number) => {
      if (progress <= 0.208) {
        // Scene 1 & 2 unified: handled by scroll-scrubbed <video> element
        targetMainFrameRef.current = -1;
        targetBlendFrameRef.current = -1;
        targetBlendAlphaRef.current = 0;
      } else if (progress <= 0.335) {
        // Scene 2.5: Official Launch Unveiling ("Where Prestige Meets the Water's Edge")
        // Hero video cuts off here and is no longer rendered in the background
        targetMainFrameRef.current = -1;
        targetBlendFrameRef.current = -1;
        targetBlendAlphaRef.current = 0;
      } else if (progress <= 0.365) {
        // Smooth Optical Fade from deep Moss backdrop into Scene 3 Masterplan (240..311)
        const normMP = Math.max(0, Math.min(1, (progress - 0.335) / (0.465 - 0.335)));
        const frameMP = 240 + Math.round(normMP * (311 - 240));

        const t = (progress - 0.335) / (0.365 - 0.335);
        const smoothT = t * t * (3 - 2 * t); // Smooth Hermite S-curve ease

        targetMainFrameRef.current = -1;
        targetBlendFrameRef.current = Math.min(311, Math.max(240, frameMP));
        targetBlendAlphaRef.current = smoothT;
      } else if (progress <= 0.465) {
        // Scene 3: Masterplan (frames 240..311)
        const norm = Math.max(0, Math.min(1, (progress - 0.335) / (0.465 - 0.335)));
        targetMainFrameRef.current = 240 + Math.round(norm * (311 - 240));
        targetBlendFrameRef.current = -1;
        targetBlendAlphaRef.current = 0;
      } else if (progress <= 0.745) {
        // Section 4 (Investment) active: holds frame 312 ready for Scene 5 (Destination)
        targetMainFrameRef.current = 312;
        targetBlendFrameRef.current = -1;
        targetBlendAlphaRef.current = 0;
      } else if (progress <= 0.875) {
        // Scene 5: Destination & Pillars (frames 312..345 - Infinity Pool)
        const norm = Math.max(0, Math.min(1, (progress - 0.745) / (0.875 - 0.745)));
        targetMainFrameRef.current = 312 + Math.round(norm * (345 - 312));
        targetBlendFrameRef.current = -1;
        targetBlendAlphaRef.current = 0;
      } else {
        // Scene 6: Closing (frames 346..369)
        const norm = Math.max(0, Math.min(1, (progress - 0.875) / (1.0 - 0.875)));
        targetMainFrameRef.current = 346 + Math.round(norm * (369 - 346));
        targetBlendFrameRef.current = -1;
        targetBlendAlphaRef.current = 0;
      }

      if (targetMainFrameRef.current >= 0) {
        targetMainFrameRef.current = Math.min(TOTAL_FRAMES - 1, targetMainFrameRef.current);
      }
    };

    const renderTick = () => {
      // Micro-smoothed progress interpolation for 60Hz/120Hz butter-smooth frame stepping
      const rawProg = scrollProgressRef.current;
      const diff = rawProg - smoothedProg;
      if (Math.abs(diff) < 0.00004 || Math.abs(diff) > 0.15) {
        smoothedProg = rawProg;
      } else {
        smoothedProg += diff * 0.35;
      }

      const heroVideo = heroVideoRef.current;
      const isHeroRange = smoothedProg <= 0.208;
      if (heroVideo) {
        if (isHeroRange !== isHeroVisibleRef.current) {
          isHeroVisibleRef.current = isHeroRange;
          heroVideo.style.visibility = isHeroRange ? "visible" : "hidden";
          heroVideo.style.opacity = isHeroRange ? "1" : "0";
        }
        if (isHeroRange) {
          const norm = Math.max(0, Math.min(1, smoothedProg / 0.208));
          const duration = heroVideo.duration;
          if (Number.isFinite(duration) && duration > 0) {
            const targetTime = norm * duration;
            latestHeroTargetTimeRef.current = targetTime;
            if (!heroVideo.seeking && Math.abs(targetTime - heroVideo.currentTime) >= 1 / 48) {
              heroVideo.currentTime = targetTime;
            }
          }
        }
      }

      const cache = bitmapCacheRef.current;
      const anchors = anchorBitmapsRef.current;
      if (anchors.size === 0 && cache.size === 0) return;

      computeFramesForProgress(smoothedProg);

      const targetMain = targetMainFrameRef.current;
      const targetBlend = targetBlendFrameRef.current;
      const targetBlendAlpha = targetBlendAlphaRef.current;

      const mainChanged = targetMain !== lastFrameIndexRef.current;
      const blendChanged = targetBlend !== lastBlendFrameRef.current;
      const alphaChanged = Math.abs(targetBlendAlpha - lastBlendAlphaRef.current) > 0.003;

      // Skip main canvas draw if Section 6 is fully covering the viewport
      if (!isSection6FullyOpaqueRef.current && (mainChanged || blendChanged || alphaChanged)) {
        lastFrameIndexRef.current = targetMain;
        lastBlendFrameRef.current = targetBlend;
        lastBlendAlphaRef.current = targetBlendAlpha;

        const getFastDrawable = (idx: number): FrameDrawable | null => {
          if (idx < 0) return null;
          const bmp = cache.get(idx);
          if (isDrawableReady(bmp)) {
            cache.delete(idx);
            cache.set(idx, bmp);
            return bmp;
          }
          return getSafeDrawable(cache, anchors, idx);
        };

        const imgA = getFastDrawable(targetMain);
        const imgB = getFastDrawable(targetBlend);
        renderToCanvas(imgA, imgB, targetBlendAlpha);
        warmBitmapWindow(targetMain >= 0 ? targetMain : targetBlend, targetMain, targetBlend);
      }

      // Only draw and stream column canvases when Section 6 is in the visible viewport
      if (isSection6ActiveRef.current) {
        const col1Idx = targetCol1FrameRef.current;
        if (col1Idx !== col1LastFrameRef.current) {
          col1LastFrameRef.current = col1Idx;
          const img1 = getSafeColDrawable(col1CacheRef.current, colAnchorsRef.current[0], col1Idx);
          if (img1) renderFrameToColumnCanvas(col1CanvasRef.current, col1CtxRef, img1);
          warmColumnBitmapWindow(1, col1Idx, COLUMN_FRAMES_COUNT);
        }

        const col2Idx = targetCol2FrameRef.current;
        if (col2Idx !== col2LastFrameRef.current) {
          col2LastFrameRef.current = col2Idx;
          const img2 = getSafeColDrawable(col2CacheRef.current, colAnchorsRef.current[1], col2Idx);
          if (img2) renderFrameToColumnCanvas(col2CanvasRef.current, col2CtxRef, img2);
          warmColumnBitmapWindow(2, col2Idx, COLUMN_FRAMES_COUNT);
        }

        const col3Idx = targetCol3FrameRef.current;
        if (col3Idx !== col3LastFrameRef.current) {
          col3LastFrameRef.current = col3Idx;
          const img3 = getSafeColDrawable(col3CacheRef.current, colAnchorsRef.current[2], col3Idx, COL3_FRAMES_COUNT);
          if (img3) renderFrameToColumnCanvas(col3CanvasRef.current, col3CtxRef, img3);
          warmColumnBitmapWindow(3, col3Idx, COL3_FRAMES_COUNT);
        }
      }
    };

    gsap.ticker.add(renderTick);

    return () => {
      gsap.ticker.remove(renderTick);
    };
  }, [renderToCanvas, renderFrameToColumnCanvas, warmBitmapWindow, warmColumnBitmapWindow]);

  // ---------------------------------------------------------------------------
  // GSAP SCROLL LOGIC SYNCHRONIZED WITH LENIS
  // ---------------------------------------------------------------------------
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const calcOpacity = (
      prog: number,
      inStart: number,
      inEnd: number,
      outStart: number,
      outEnd: number
    ) => {
      if (prog < inStart || prog > outEnd) return 0;
      if (prog >= inEnd && prog <= outStart) return 1;
      if (prog < inEnd) return (prog - inStart) / (inEnd - inStart);
      return 1 - (prog - outStart) / (outEnd - outStart);
    };

    let lastOp2 = -1;
    let lastOp3 = -1;
    let lastOpUnveiling = -1;
    let lastOp4 = -1;
    let lastOp5 = -1;
    let lastOp6 = -1;
    let lastOp7 = -1;

    const ctx = gsap.context(() => {
      ScrollTrigger.create({
        id: "cinematic-pin",
        trigger: container,
        start: "top top",
        end: "+=1850%",
        pin: true,
        pinSpacing: true,
        scrub: true, // Synchronous lock with Lenis smooth scroll ticker (eliminates 600ms lag delay)
        anticipatePin: 1,
        invalidateOnRefresh: true,
        onUpdate: (self) => {
          const progress = self.progress;
          scrollProgressRef.current = progress;

          // Keep Section 6 active states synchronized for render loop gating
          isSection6ActiveRef.current = progress >= 0.44 && progress <= 0.77;
          isSection6FullyOpaqueRef.current = progress >= 0.485 && progress <= 0.730;

          // 2. DOM Opacities with Delta Throttling to prevent layout thrashing
          const op2 = progress <= 0.070 ? 1 : Math.max(0, 1 - (progress - 0.070) / (0.100 - 0.070));
          if (ch2Ref.current && Math.abs(op2 - lastOp2) > 0.005) {
            lastOp2 = op2;
            if (progress > 0) {
              gsap.killTweensOf(ch2Ref.current);
              hasAnimatedEntrance.current = true;
              gsap.set(ch2Ref.current, {
                opacity: op2,
                y: (1 - op2) * -18,
                pointerEvents: op2 > 0.5 ? "auto" : "none",
              });
            } else if (hasAnimatedEntrance.current) {
              gsap.set(ch2Ref.current, { opacity: 1, y: 0, pointerEvents: "auto" });
            }
          }

          const op3 = calcOpacity(progress, 0.100, 0.118, 0.190, 0.208);
          if (ch3Ref.current && Math.abs(op3 - lastOp3) > 0.005) {
            lastOp3 = op3;
            gsap.set(ch3Ref.current, {
              opacity: op3,
              y: (1 - op3) * 20,
              pointerEvents: op3 > 0.5 ? "auto" : "none",
              visibility: op3 > 0.01 ? "visible" : "hidden",
            });
          }

          const opUnveiling = calcOpacity(progress, 0.208, 0.228, 0.318, 0.338);
          if (unveilingRef.current && Math.abs(opUnveiling - lastOpUnveiling) > 0.005) {
            lastOpUnveiling = opUnveiling;
            const isInteractive = opUnveiling > 0.3;
            gsap.set(unveilingRef.current, {
              opacity: opUnveiling,
              y: (1 - opUnveiling) * 20,
              pointerEvents: isInteractive ? "auto" : "none",
              visibility: opUnveiling > 0.01 ? "visible" : "hidden",
              zIndex: isInteractive ? 40 : 10,
            });
          }

          // Unveiling Video scroll autoplay / pause gating
          if (opUnveiling > 0.1) {
            const v = unveilingVideoRef.current;
            if (v && v.paused && !hasStartedVideoRef.current && !isCinemaModalOpen) {
              hasStartedVideoRef.current = true;
              v.play().then(() => setIsVideoPlaying(true)).catch(() => {});
            }
          } else if (opUnveiling === 0) {
            const v = unveilingVideoRef.current;
            if (v && !v.paused) {
              v.pause();
              setIsVideoPlaying(false);
              hasStartedVideoRef.current = false;
            }
          }

          const op5 = calcOpacity(progress, 0.342, 0.365, 0.445, 0.465);
          if (ch5Ref.current && Math.abs(op5 - lastOp5) > 0.005) {
            lastOp5 = op5;
            gsap.set(ch5Ref.current, {
              opacity: op5,
              pointerEvents: op5 > 0.5 ? "auto" : "none",
              visibility: op5 > 0.01 ? "visible" : "hidden",
            });
          }

          const op6 = calcOpacity(progress, 0.465, 0.485, 0.730, 0.750);
          if (ch6Ref.current && Math.abs(op6 - lastOp6) > 0.005) {
            lastOp6 = op6;
            gsap.set(ch6Ref.current, {
              opacity: op6,
              y: (1 - op6) * 20,
              pointerEvents: op6 > 0.5 ? "auto" : "none",
              visibility: op6 > 0.01 ? "visible" : "hidden",
            });
          }

          // 3. Investment Column Scrubbing Math
          const investProg = Math.max(0, Math.min(1, (progress - 0.488) / (0.725 - 0.488)));
          const p1 = Math.max(0, Math.min(1, investProg / 0.33));
          const p2 = Math.max(0, Math.min(1, (investProg - 0.33) / 0.33));
          const p3 = Math.max(0, Math.min(1, (investProg - 0.66) / 0.34));

          targetCol1FrameRef.current = Math.min(COLUMN_FRAMES_COUNT - 1, Math.floor(p1 * (COLUMN_FRAMES_COUNT - 1)));
          targetCol2FrameRef.current = Math.min(COLUMN_FRAMES_COUNT - 1, Math.floor(p2 * (COLUMN_FRAMES_COUNT - 1)));
          targetCol3FrameRef.current = Math.min(COL3_FRAMES_COUNT - 1, Math.floor(p3 * (COL3_FRAMES_COUNT - 1)));

          // Update progress bars via GPU transform to eliminate layout thrashing
          if (col1BarRef.current) col1BarRef.current.style.transform = `scaleX(${p1})`;
          if (col2BarRef.current) col2BarRef.current.style.transform = `scaleX(${p2})`;
          if (col3BarRef.current) col3BarRef.current.style.transform = `scaleX(${p3})`;

          // Focus scrims and mobile responsive column visibility
          const isCol1Active = investProg >= 0 && investProg <= 0.33;
          const isCol2Active = investProg > 0.33 && investProg <= 0.66;
          const isCol3Active = investProg > 0.66 && investProg <= 1.0;
          const isAllCompleted = investProg >= 0.98;

          const isMobile = window.innerWidth < 768;
          if (isMobile) {
            const currentMobileCol = isCol1Active ? 0 : isCol2Active ? 1 : 2;
            if (lastMobileColRef.current !== currentMobileCol) {
              lastMobileColRef.current = currentMobileCol;
              setActiveMobileCol(currentMobileCol);
            }

            // Mobile full-width column crossfade
            const mobOp1 = investProg <= 0.33 ? 1 : Math.max(0, 1 - (investProg - 0.33) / 0.04);
            const mobOp2 = investProg > 0.33 && investProg <= 0.66 ? 1 : investProg <= 0.33 ? Math.max(0, (investProg - 0.29) / 0.04) : Math.max(0, 1 - (investProg - 0.66) / 0.04);
            const mobOp3 = investProg > 0.66 ? 1 : Math.max(0, (investProg - 0.62) / 0.04);

            if (col1ContainerRef.current) col1ContainerRef.current.style.opacity = `${mobOp1}`;
            if (col2ContainerRef.current) col2ContainerRef.current.style.opacity = `${mobOp2}`;
            if (col3ContainerRef.current) col3ContainerRef.current.style.opacity = `${mobOp3}`;
          } else {
            // Desktop: all 3 columns visible side-by-side with subtle focus scrims
            if (col1ContainerRef.current) col1ContainerRef.current.style.opacity = "1";
            if (col2ContainerRef.current) col2ContainerRef.current.style.opacity = "1";
            if (col3ContainerRef.current) col3ContainerRef.current.style.opacity = "1";

            if (col1ScrimRef.current) col1ScrimRef.current.style.opacity = isAllCompleted ? "0.05" : isCol1Active ? "0" : p1 >= 1 ? "0.2" : "0.55";
            if (col2ScrimRef.current) col2ScrimRef.current.style.opacity = isAllCompleted ? "0.05" : isCol2Active ? "0" : p2 >= 1 ? "0.2" : "0.55";
            if (col3ScrimRef.current) col3ScrimRef.current.style.opacity = isAllCompleted ? "0.05" : isCol3Active ? "0" : p3 >= 1 ? "0.2" : "0.55";
          }

          // Card content gentle lift via hardware-accelerated transform
          const y1 = Math.round((1 - p1) * 16 * 10) / 10;
          const y2 = Math.round((1 - p2) * 16 * 10) / 10;
          const y3 = Math.round((1 - p3) * 16 * 10) / 10;
          if (col1CardRef.current) col1CardRef.current.style.transform = `translate3d(0, ${y1}px, 0)`;
          if (col2CardRef.current) col2CardRef.current.style.transform = `translate3d(0, ${y2}px, 0)`;
          if (col3CardRef.current) col3CardRef.current.style.transform = `translate3d(0, ${y3}px, 0)`;

          // 4. Destination & Brand Pillars
          const op4 = calcOpacity(progress, 0.748, 0.768, 0.855, 0.875);
          if (ch4Ref.current && Math.abs(op4 - lastOp4) > 0.005) {
            lastOp4 = op4;
            gsap.set(ch4Ref.current, {
              opacity: op4,
              y: (1 - op4) * 20,
              pointerEvents: op4 > 0.5 ? "auto" : "none",
              visibility: op4 > 0.01 ? "visible" : "hidden",
            });
          }

          // 5. Closing Horizon & CTA
          const op7 = calcOpacity(progress, 0.875, 0.898, 0.99, 1.0);
          if (ch7Ref.current && Math.abs(op7 - lastOp7) > 0.005) {
            lastOp7 = op7;
            gsap.set(ch7Ref.current, {
              opacity: op7,
              y: (1 - op7) * 15,
              pointerEvents: op7 > 0.5 ? "auto" : "none",
              visibility: op7 > 0.01 ? "visible" : "hidden",
            });
          }
        },
      });
    }, container);

    // Chapter anchor smooth navigation mapping
    const CHAPTER_PROGRESS: Record<string, number> = {
      "#architecture": 0.0,
      "#waterfront": 0.15,
      "#unveiling": 0.27,
      "#masterplan": 0.40,
      "#investment": 0.54,
      "#destination": 0.81,
      "#closing": 0.94,
    };

    const handleAnchorClick = (e: MouseEvent) => {
      const target = (e.target as HTMLElement).closest("a");
      if (!target) return;
      const href = target.getAttribute("href");
      if (!href || !(href in CHAPTER_PROGRESS)) return;

      const st = ScrollTrigger.getById("cinematic-pin");
      if (!st) return;

      e.preventDefault();
      e.stopPropagation();
      const prog = CHAPTER_PROGRESS[href];
      const targetY = st.start + prog * (st.end - st.start);

      const lenis = (window as unknown as { lenis?: { scrollTo: (target: number) => void } }).lenis;
      if (lenis) {
        lenis.scrollTo(targetY);
      } else {
        window.scrollTo({ top: targetY, behavior: "smooth" });
      }
    };

    document.addEventListener("click", handleAnchorClick);

    // Refresh ScrollTrigger & Lenis scrollLimit
    const timer1 = setTimeout(() => {
      ScrollTrigger.refresh();
      (window as unknown as { lenis?: { resize: () => void } }).lenis?.resize();
    }, 100);

    const timer2 = setTimeout(() => {
      ScrollTrigger.refresh();
      (window as unknown as { lenis?: { resize: () => void } }).lenis?.resize();
    }, 500);

    return () => {
      document.removeEventListener("click", handleAnchorClick);
      clearTimeout(timer1);
      clearTimeout(timer2);
      ctx.revert();
    };
  }, [renderToCanvas, renderFrameToColumnCanvas]);

  const handleHeroSeeked = useCallback(() => {
    const video = heroVideoRef.current;
    const target = latestHeroTargetTimeRef.current;
    if (
      video &&
      isHeroVisibleRef.current &&
      target !== null &&
      Number.isFinite(video.duration) &&
      video.duration > 0 &&
      !video.seeking &&
      Math.abs(target - video.currentTime) >= 1 / 48
    ) {
      video.currentTime = target;
    }
  }, []);

  return (
    <section
      ref={containerRef}
      id="cinematic-journey"
      className="relative w-full h-screen h-[100dvh] bg-[#153D3D] select-none overflow-hidden"
    >
      {/* Fallback First Frame for instantaneous full-bleed load */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/hero-original-poster.webp"
        alt="Orion One Lakefront"
        fetchPriority="high"
        decoding="async"
        className="absolute inset-0 w-full h-full object-cover bg-[#0d2828] pointer-events-none z-0"
      />

      {/* Preloader: Understated Quiet Luxury Screen */}
      {!isPreloaderDone && (
        <LoadingScreen ref={preloaderRef} progress={loadingProgress} />
      )}

      {/* Canvas Layer */}
      <canvas
        ref={canvasRef}
        id="journey-canvas"
        className="absolute inset-0 w-full h-full object-cover z-0 will-change-transform"
        style={{ transform: "translateZ(0)" }}
      />

      {/* Original Hero Video Layer (scroll-scrubbed, progress 0..0.208) */}
      <video
        ref={heroVideoRef}
        muted
        playsInline
        preload="auto"
        poster="/hero-original-poster.webp"
        onSeeked={handleHeroSeeked}
        onLoadedMetadata={handleHeroSeeked}
        className="absolute inset-0 w-full h-full object-cover z-0 pointer-events-none will-change-transform"
        style={{ transform: "translateZ(0)", visibility: "visible", opacity: 1 }}
      />

      {/* --------------------------------------------------------------------- */}
      {/* 01. A NEW HORIZON OF LUXURY (Starting Chapter)                        */}
      {/* --------------------------------------------------------------------- */}
      <div
        ref={ch2Ref}
        id="architecture"
        className={`absolute inset-0 flex flex-col justify-end sm:justify-center items-start px-6 sm:px-12 lg:px-20 pb-24 sm:pb-0 sm:pt-16 z-20 pointer-events-auto ${isPreloaderDone ? "opacity-100" : "opacity-0"}`}
      >
        {/* Directional Soft Vignette Scrim: Darkens bottom on mobile, left on desktop over lake/sky */}
        <div className="absolute inset-0 bg-gradient-to-t from-[#081a1a]/95 via-[#0d2828]/55 via-35% to-transparent sm:bg-gradient-to-r sm:from-[#081a1a]/82 sm:via-[#0d2828]/42 sm:via-45% sm:to-transparent pointer-events-none -z-10" />

        <div className="relative max-w-xl text-left pb-[env(safe-area-inset-bottom,0px)]">
          <div
            ref={scene1LogoAnchorRef}
            className="w-9 h-9 sm:w-11 sm:h-11 mb-3 sm:mb-4 pointer-events-none flex items-center justify-center opacity-0"
            aria-hidden="true"
          />

          <h1 className="type-display font-luxia-display text-[34px] sm:text-5xl lg:text-6xl text-[#EDE5DA] leading-[1.03] tracking-[-0.01em] drop-shadow-[0_4px_20px_rgba(0,0,0,0.45)]">
            <span className="block">A New Horizon</span>
            <span className="type-display-accent block font-luxia-display text-[#62AA9E] mt-0">
              of Luxury.
            </span>
          </h1>

          <p className="font-sans-body text-sm sm:text-base lg:text-lg font-light not-italic text-[#EDE5DA]/90 leading-relaxed max-w-md drop-shadow-[0_2px_10px_rgba(0,0,0,0.5)] mt-4 sm:mt-6">
            Curved sky terraces set above the hills and water, built for natural light, open air, and sweeping lakeside views.
          </p>

          <div className="hidden sm:flex flex-wrap items-center gap-3 sm:gap-4 mt-7">
            <button
              type="button"
              onClick={() => {
                if (onOpenInquiry) onOpenInquiry();
              }}
              className="inline-flex items-center gap-2 min-h-[44px] px-7 py-3 rounded-full bg-[#62AA9E] hover:bg-[#7ec1b6] text-[#0d2828] font-sans-body font-semibold text-xs tracking-[0.18em] uppercase transition-all duration-300 shadow-xl cursor-pointer"
            >
              <span>Book a Private Tour</span>
              <ArrowRight className="w-4 h-4 shrink-0" />
            </button>

            <Link
              href="/residence"
              className="inline-flex items-center gap-2 min-h-[44px] px-7 py-3 rounded-full bg-[#0d2828]/75 hover:bg-[#0d2828] border border-[#EDE5DA]/25 hover:border-[#62AA9E] text-[#EDE5DA] backdrop-blur-md font-sans-body font-medium text-xs tracking-[0.18em] uppercase transition-all duration-300"
            >
              <span>Explore Residences</span>
            </Link>
          </div>
        </div>
      </div>

      {/* --------------------------------------------------------------------- */}
      {/* 03. WATERFRONT (Frame 03 from 01 - Home Page.pdf)                     */}
      {/* --------------------------------------------------------------------- */}
      <div
        ref={ch3Ref}
        id="waterfront"
        className="absolute inset-0 flex flex-col justify-end sm:justify-center items-start px-6 sm:px-12 lg:px-20 pb-24 sm:pb-0 sm:pt-16 z-20 opacity-0 pointer-events-none"
      >
        {/* Directional Soft Vignette Scrim: Darkens bottom on mobile, left on desktop over lake/sky */}
        <div className="absolute inset-0 bg-gradient-to-t from-[#081a1a]/95 via-[#0d2828]/55 via-35% to-transparent sm:bg-gradient-to-r sm:from-[#081a1a]/82 sm:via-[#0d2828]/42 sm:via-45% sm:to-transparent pointer-events-none -z-10" />

        <div className="relative max-w-xl text-left pb-[env(safe-area-inset-bottom,0px)]">
          <div
            ref={scene2LogoAnchorRef}
            className="w-9 h-9 sm:w-10 sm:h-10 mb-3 sm:mb-4 pointer-events-none flex items-center justify-center opacity-0"
            aria-hidden="true"
          />

          <h2 className="type-section font-luxia-display text-[34px] sm:text-5xl lg:text-6xl text-[#EDE5DA] leading-[1.05] tracking-[-0.01em] drop-shadow-[0_4px_20px_rgba(0,0,0,0.45)]">
            <span className="block">Life,{" "}</span>
            <span className="type-display-accent block font-luxia-display text-[#62AA9E] mt-0">
              by the Water.
            </span>
          </h2>

          <p className="text-xs sm:text-base font-sans-body text-[#EDE5DA]/90 font-light leading-relaxed max-w-md drop-shadow-[0_2px_10px_rgba(0,0,0,0.5)] mt-4 sm:mt-6">
            Sunlit waterfront dining, dancing fountains, and a lively shoreline promenade designed around the lake.
          </p>

          <div className="hidden sm:flex flex-wrap items-center gap-3 sm:gap-4 mt-7">
            <Link
              href="/lakeside"
              className="inline-flex items-center gap-2 min-h-[44px] px-7 py-3 rounded-full bg-[#0d2828]/75 hover:bg-[#0d2828] border border-[#EDE5DA]/25 hover:border-[#62AA9E] text-[#EDE5DA] backdrop-blur-md font-sans-body font-medium text-xs tracking-[0.18em] uppercase transition-all duration-300"
            >
              <span>Explore Lakeside</span>
              <ArrowRight className="w-4 h-4 shrink-0" />
            </Link>
          </div>
        </div>
      </div>

      {/* --------------------------------------------------------------------- */}
      {/* 02.5 OFFICIAL UNVEILING / LAUNCH EVENT FILM                           */}
      {/* --------------------------------------------------------------------- */}
      <div
        ref={unveilingRef}
        id="unveiling"
        className="absolute inset-0 flex items-center justify-center px-4 sm:px-8 lg:px-12 xl:px-16 z-30 opacity-0 pointer-events-none"
      >
        {/* Soft atmospheric gradient scrim ensuring contrast against sunset water */}
        <div className="absolute inset-0 bg-gradient-to-t from-[#081a1a]/95 via-[#0d2828]/60 via-40% to-[#081a1a]/70 pointer-events-none -z-10" />

        <div className="relative max-w-[1720px] w-full mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 xl:gap-16 items-center py-8 sm:py-12">
          {/* Left Column: Narrative Headline & Unveiling Story */}
          <div className="lg:col-span-4 xl:col-span-4 text-left flex flex-col justify-center order-2 lg:order-1 pr-0 lg:pr-4">
            {/* 3D Orion Logo Anchor (Logo rests above heading during unveiling) */}
            <div
              ref={sceneUnveilingLogoAnchorRef}
              className="w-9 h-9 sm:w-10 sm:h-10 mb-4 pointer-events-none flex items-center justify-center opacity-0"
              aria-hidden="true"
            />

            <h2 className="type-section font-luxia-display text-[30px] sm:text-4xl lg:text-[42px] xl:text-5xl text-[#EDE5DA] leading-[1.08] tracking-[-0.01em]">
              <span className="block">Where Prestige</span>
              <span className="type-display-accent block font-luxia-display text-[#62AA9E] mt-1">
                Meets the Water’s Edge.
              </span>
            </h2>

            <p className="font-sans-body text-sm sm:text-base font-light text-[#EDE5DA]/85 leading-relaxed drop-shadow-[0_2px_8px_rgba(0,0,0,0.5)] mt-4 sm:mt-6 max-w-md">
              Now unveiled in DHA Phase III. Thoughtfully designed residences and retail terraces set along the waterfront.
            </p>

            {/* Quick Actions */}
            <div className="flex flex-wrap items-center gap-3 sm:gap-4 mt-6 sm:mt-8 z-30">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  openCinemaModal(e);
                }}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#62AA9E] hover:bg-[#7ec1b6] text-[#0d2828] font-sans-body font-semibold text-xs tracking-[0.18em] uppercase transition-all duration-300 shadow-xl cursor-pointer pointer-events-auto"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>Watch Film</span>
              </button>

              <a
                href="#masterplan"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  const st = ScrollTrigger.getById("cinematic-pin");
                  if (!st) return;
                  const targetY = st.start + 0.40 * (st.end - st.start);
                  const lenis = (window as unknown as { lenis?: { scrollTo: (target: number) => void } }).lenis;
                  if (lenis) {
                    lenis.scrollTo(targetY);
                  } else {
                    window.scrollTo({ top: targetY, behavior: "smooth" });
                  }
                }}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#0d2828]/80 hover:bg-[#0d2828] border border-[#EDE5DA]/20 hover:border-[#62AA9E] text-[#EDE5DA] font-sans-body font-medium text-xs tracking-[0.18em] uppercase transition-all duration-300 cursor-pointer pointer-events-auto"
              >
                <span>Explore Plan</span>
                <ArrowRight className="w-4 h-4" />
              </a>
            </div>
          </div>

          {/* Right Column: Grand Cinematic Video Theater Card */}
          <div className="lg:col-span-8 xl:col-span-8 w-full flex flex-col justify-center order-1 lg:order-2">
            <div
              className="relative w-full aspect-video lg:aspect-[16/9.5] xl:aspect-[16/9] min-h-[260px] sm:min-h-[380px] lg:min-h-[480px] xl:min-h-[560px] max-h-[75vh] rounded-2xl sm:rounded-3xl overflow-hidden border border-[#EDE5DA]/20 bg-[#081a1a]/90 shadow-[0_30px_90px_rgba(0,0,0,0.8)] group cursor-pointer"
              onClick={togglePlay}
              onMouseEnter={() => setIsHoveringVideo(true)}
              onMouseLeave={() => setIsHoveringVideo(false)}
            >
              {/* HTML5 Video element */}
              <video
                ref={unveilingVideoRef}
                playsInline
                muted={isVideoMuted}
                loop
                preload="none"
                poster="/event-video-poster.webp"
                onTimeUpdate={handleTimeUpdate}
                onEnded={() => setIsVideoPlaying(false)}
                className="w-full h-full object-cover select-none"
              >
                <source src="/event-video-crf26.mp4" type="video/mp4" media="(min-width: 768px)" />
                <source src="/event-video-720p.mp4" type="video/mp4" media="(max-width: 767px)" />
                <source src="/Event video.mp4" type="video/mp4" />
              </video>

              {/* Gentle inner gradient for contrast */}
              <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-black/25 pointer-events-none" />

              {/* Center Play / Pause Button */}
              {(!isVideoPlaying || isHoveringVideo) && (
                <button
                  type="button"
                  onClick={togglePlay}
                  aria-label={isVideoPlaying ? "Pause launch film" : "Play launch film"}
                  className="absolute inset-0 m-auto w-16 h-16 sm:w-20 sm:h-20 rounded-full bg-[#153D3D]/90 hover:bg-[#62AA9E] text-[#EDE5DA] hover:text-[#0d2828] border border-[#62AA9E]/50 backdrop-blur-md flex items-center justify-center transition-all duration-300 transform hover:scale-110 shadow-2xl z-30 cursor-pointer pointer-events-auto"
                >
                  {isVideoPlaying ? (
                    <Pause className="w-6 h-6 sm:w-8 sm:h-8 fill-current" />
                  ) : (
                    <Play className="w-6 h-6 sm:w-8 sm:h-8 fill-current translate-x-0.5" />
                  )}
                </button>
              )}

              {/* Bottom Custom Controls Bar */}
              <div
                className="absolute bottom-0 inset-x-0 p-4 sm:p-6 bg-gradient-to-t from-black/90 via-black/50 to-transparent flex flex-col gap-2.5 z-30 pointer-events-auto transition-opacity duration-300"
                onClick={(e) => e.stopPropagation()}
              >
                {/* Scrub Bar */}
                <div
                  className="w-full h-1.5 sm:h-2 rounded-full bg-white/20 hover:bg-white/30 cursor-pointer overflow-hidden relative transition-all"
                  onClick={handleScrub}
                >
                  <div
                    className="h-full bg-gradient-to-r from-[#62AA9E] to-[#EDE5DA] rounded-full transition-all duration-100"
                    style={{ width: `${videoProgress}%` }}
                  />
                </div>

                <div className="flex items-center justify-between text-xs sm:text-sm text-[#EDE5DA]/90 font-sans-body pt-1">
                  <div className="flex items-center gap-3 sm:gap-4">
                    <button
                      type="button"
                      onClick={togglePlay}
                      className="hover:text-[#62AA9E] p-1 transition-colors cursor-pointer"
                      aria-label={isVideoPlaying ? "Pause" : "Play"}
                    >
                      {isVideoPlaying ? <Pause className="w-4 h-4 sm:w-5 sm:h-5" /> : <Play className="w-4 h-4 sm:w-5 sm:h-5" />}
                    </button>
                    <button
                      type="button"
                      onClick={toggleMute}
                      className="hover:text-[#62AA9E] p-1 transition-colors cursor-pointer flex items-center gap-1.5"
                      aria-label={isVideoMuted ? "Unmute audio" : "Mute audio"}
                    >
                      {isVideoMuted ? (
                        <>
                          <VolumeX className="w-4 h-4 sm:w-5 sm:h-5 text-[#EDE5DA]/70" />
                          <span className="text-[11px] sm:text-xs uppercase tracking-wider hidden sm:inline">Unmute</span>
                        </>
                      ) : (
                        <>
                          <Volume2 className="w-4 h-4 sm:w-5 sm:h-5 text-[#62AA9E]" />
                          <span className="text-[11px] sm:text-xs uppercase tracking-wider hidden sm:inline text-[#62AA9E]">Sound On</span>
                        </>
                      )}
                    </button>
                    <span className="text-[11px] sm:text-xs tracking-wider text-[#EDE5DA]/70 font-mono">
                      {formatVideoTime(videoCurrentTime)} / {formatVideoTime(videoDuration || 68)}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={openCinemaModal}
                    className="flex items-center gap-1.5 text-[11px] sm:text-xs uppercase tracking-wider px-3 py-1.5 rounded-full bg-white/10 hover:bg-[#62AA9E] hover:text-[#0d2828] transition-all cursor-pointer shadow-md"
                  >
                    <Maximize2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                    <span className="hidden sm:inline">Cinema Mode</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* --------------------------------------------------------------------- */}
      {/* 03. DISTRICT & MASTERPLAN (Frame 05 from 01 - Home Page.pdf)          */}
      {/* --------------------------------------------------------------------- */}
      <div
        ref={ch5Ref}
        id="masterplan"
        className="absolute inset-0 z-30 opacity-0 pointer-events-none"
      >
        {/* Section Header */}
        <div className="absolute top-20 sm:top-28 left-6 sm:left-12 lg:left-16 right-6 sm:right-auto max-w-sm sm:max-w-lg z-30">
          <div
            ref={scene3LogoAnchorRef}
            className="w-8 h-8 sm:w-10 sm:h-10 mb-2 pointer-events-none flex items-center justify-center opacity-0"
            aria-hidden="true"
          />

          <h2 className="type-section font-luxia-display text-[28px] sm:text-4xl lg:text-5xl text-[#EDE5DA] leading-[1.1] tracking-[-0.01em]">
            <span className="block">The Lakefront</span>
            <span className="type-display-accent block font-luxia-display text-[#62AA9E] mt-0">
              at the Heart of DHA Phase III.
            </span>
          </h2>
        </div>
      </div>

      {/* --------------------------------------------------------------------- */}
      {/* 04. INVESTMENT (Frame 06 from 01 - Home Page.pdf)                     */}
      {/* --------------------------------------------------------------------- */}
      <div
        ref={ch6Ref}
        id="investment"
        className="absolute inset-0 w-full h-full z-20 opacity-0 pointer-events-none overflow-hidden bg-[#0d2828]"
      >
        {/* Floating Top Header across the 3 columns */}
        <div className="absolute top-0 left-0 right-0 z-30 pointer-events-none pt-16 sm:pt-24 lg:pt-28 pb-14 sm:pb-20 bg-gradient-to-b from-[#153D3D] via-[#153D3D]/80 to-transparent">
          <div className="w-full max-w-[1720px] mx-auto px-4 sm:px-6 lg:px-8 xl:px-10">
            <div
              ref={scene4LogoAnchorRef}
              className="w-8 h-8 sm:w-10 sm:h-10 mb-2 pointer-events-none flex items-center justify-center opacity-0"
              aria-hidden="true"
            />
            <h2 className="type-section font-luxia-display text-[28px] sm:text-4xl lg:text-5xl text-[#EDE5DA] leading-[1.1] tracking-[-0.01em]">
              Where Lifestyle{" "}
              <span className="type-display-accent font-luxia-display text-[#62AA9E]">
                Meets Investment.
              </span>
            </h2>
          </div>
        </div>

        {/* Columns Container: Responsive full-width active cards on mobile, 3 side-by-side columns on desktop */}
        <div className="w-full h-full relative md:grid md:grid-cols-3">
          {/* Column 01: Commercial Arcade */}
          <div
            ref={col1ContainerRef}
            className="absolute inset-0 md:relative md:inset-auto h-full overflow-hidden border-b md:border-b-0 md:border-r border-[#EDE5DA]/15 flex flex-col justify-end transition-opacity duration-300"
          >
            {/* Poster fallback for instant display */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/column-1-frames/frame_0001.webp"
              alt="Commercial Arcade"
              loading="lazy"
              decoding="async"
              className="absolute inset-0 w-full h-full object-cover pointer-events-none z-0"
            />
            <canvas
              ref={col1CanvasRef}
              className="absolute inset-0 w-full h-full object-cover pointer-events-none z-10"
            />
            {/* Base gradient for text readability */}
            <div className="absolute inset-0 bg-gradient-to-t from-[#0d2828]/95 via-[#0d2828]/35 to-transparent pointer-events-none z-[15]" />
            {/* Dynamic focus scrim */}
            <div
              ref={col1ScrimRef}
              className="absolute inset-0 bg-[#0d2828] transition-opacity duration-300 pointer-events-none z-[15]"
              style={{ opacity: 0.55 }}
            />

            {/* Column Bottom Content */}
            <div
              ref={col1CardRef}
              className="relative z-20 p-6 sm:p-8 lg:p-12 pb-24 sm:pb-12 lg:pb-16 space-y-2 sm:space-y-4 pb-[max(5.5rem,env(safe-area-inset-bottom,20px))]"
            >
              {/* Column 1 Anchor: Top of heading */}
              <div
                ref={col1LogoAnchorRef}
                className="w-9 h-9 sm:w-11 sm:h-11 mb-1 pointer-events-none flex items-center justify-center"
                aria-hidden="true"
              />

              <div>
                <h3 className="font-serif text-xl sm:text-2xl lg:text-3xl text-[#EDE5DA] leading-[1.2] tracking-[-0.01em]">
                  {INVESTMENT_COLUMNS[0].title}
                </h3>
                <p className="font-sans-body text-xs sm:text-sm text-[#EDE5DA]/85 font-light leading-relaxed mt-3">
                  {INVESTMENT_COLUMNS[0].detail}
                </p>
              </div>

              {/* Progress Indicator */}
              <div className="pt-2 sm:pt-4">
                <div className="w-full h-1 sm:h-1.5 rounded-full bg-[#EDE5DA]/20 overflow-hidden backdrop-blur-sm">
                  <div
                    ref={col1BarRef}
                    className="h-full w-full bg-gradient-to-r from-[#62AA9E] to-[#EDE5DA] rounded-full origin-left will-change-transform"
                    style={{ transform: "scaleX(0)" }}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Column 02: Curated Residences */}
          <div
            ref={col2ContainerRef}
            className="absolute inset-0 md:relative md:inset-auto h-full overflow-hidden border-b md:border-b-0 md:border-r border-[#EDE5DA]/15 flex flex-col justify-end transition-opacity duration-300"
          >
            {/* Poster fallback for instant display */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/column-2-frames/frame_0001.webp"
              alt="Curated Residences"
              loading="lazy"
              decoding="async"
              className="absolute inset-0 w-full h-full object-cover pointer-events-none z-0"
            />
            <canvas
              ref={col2CanvasRef}
              className="absolute inset-0 w-full h-full object-cover pointer-events-none z-10"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0d2828]/95 via-[#0d2828]/35 to-transparent pointer-events-none z-[15]" />
            <div
              ref={col2ScrimRef}
              className="absolute inset-0 bg-[#0d2828] transition-opacity duration-300 pointer-events-none z-[15]"
              style={{ opacity: 0.55 }}
            />

            <div
              ref={col2CardRef}
              className="relative z-20 p-6 sm:p-8 lg:p-12 pb-24 sm:pb-12 lg:pb-16 space-y-2 sm:space-y-4 pb-[max(5.5rem,env(safe-area-inset-bottom,20px))]"
            >
              {/* Column 2 Anchor: Top of heading */}
              <div
                ref={col2LogoAnchorRef}
                className="w-9 h-9 sm:w-11 sm:h-11 mb-1 pointer-events-none flex items-center justify-center"
                aria-hidden="true"
              />

              <div>
                <h3 className="font-serif text-xl sm:text-2xl lg:text-3xl text-[#EDE5DA] leading-[1.2] tracking-[-0.01em]">
                  {INVESTMENT_COLUMNS[1].title}
                </h3>
                <p className="font-sans-body text-xs sm:text-sm text-[#EDE5DA]/85 font-light leading-relaxed mt-3">
                  {INVESTMENT_COLUMNS[1].detail}
                </p>
              </div>

              <div className="pt-2 sm:pt-4">
                <div className="w-full h-1 sm:h-1.5 rounded-full bg-[#EDE5DA]/20 overflow-hidden backdrop-blur-sm">
                  <div
                    ref={col2BarRef}
                    className="h-full w-full bg-gradient-to-r from-[#62AA9E] to-[#EDE5DA] rounded-full origin-left will-change-transform"
                    style={{ transform: "scaleX(0)" }}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Column 03: Signature Amenities */}
          <div
            ref={col3ContainerRef}
            className="absolute inset-0 md:relative md:inset-auto h-full overflow-hidden flex flex-col justify-end transition-opacity duration-300"
          >
            {/* Poster fallback for instant display */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/column-3-frames/frame_0001.webp"
              alt="Signature Amenities"
              loading="lazy"
              decoding="async"
              className="absolute inset-0 w-full h-full object-cover pointer-events-none z-0"
            />
            <canvas
              ref={col3CanvasRef}
              className="absolute inset-0 w-full h-full object-cover pointer-events-none z-10"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0d2828]/95 via-[#0d2828]/35 to-transparent pointer-events-none z-[15]" />
            <div
              ref={col3ScrimRef}
              className="absolute inset-0 bg-[#0d2828] transition-opacity duration-300 pointer-events-none z-[15]"
              style={{ opacity: 0.55 }}
            />

            <div
              ref={col3CardRef}
              className="relative z-20 p-6 sm:p-8 lg:p-12 pb-24 sm:pb-12 lg:pb-16 space-y-2 sm:space-y-4 pb-[max(5.5rem,env(safe-area-inset-bottom,20px))]"
            >
              {/* Column 3 Anchor: Top of heading */}
              <div
                ref={col3LogoAnchorRef}
                className="w-9 h-9 sm:w-11 sm:h-11 mb-1 pointer-events-none flex items-center justify-center"
                aria-hidden="true"
              />

              <div>
                <h3 className="font-serif text-xl sm:text-2xl lg:text-3xl text-[#EDE5DA] leading-[1.2] tracking-[-0.01em]">
                  {INVESTMENT_COLUMNS[2].title}
                </h3>
                <p className="font-sans-body text-xs sm:text-sm text-[#EDE5DA]/85 font-light leading-relaxed mt-3">
                  {INVESTMENT_COLUMNS[2].detail}
                </p>
              </div>

              <div className="pt-2 sm:pt-4">
                <div className="w-full h-1 sm:h-1.5 rounded-full bg-[#EDE5DA]/20 overflow-hidden backdrop-blur-sm">
                  <div
                    ref={col3BarRef}
                    className="h-full w-full bg-gradient-to-r from-[#62AA9E] to-[#EDE5DA] rounded-full origin-left will-change-transform"
                    style={{ transform: "scaleX(0)" }}
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* --------------------------------------------------------------------- */}
      {/* 05. DESTINATION & PILLARS (Frame 04 from 01 - Home Page.pdf)          */}
      {/* --------------------------------------------------------------------- */}
      <div
        ref={ch4Ref}
        id="destination"
        className="absolute inset-0 flex flex-col justify-center px-4 sm:px-8 lg:px-16 z-20 opacity-0 overflow-hidden pointer-events-none"
      >
        {/* Soft atmospheric vignette guaranteeing text legibility against infinity pool canvas */}
        <div className="absolute inset-0 bg-gradient-to-t from-[#081a1a]/95 via-[#0d2828]/55 to-[#0d2828]/20 pointer-events-none -z-10" />

        <div className="relative max-w-6xl mx-auto w-full">
          {/* Section Header */}
          <div className="text-center space-y-2 sm:space-y-3 mb-6 sm:mb-10 lg:mb-12">
            {/* Scene 5 Anchor: Top of Destination heading */}
            <div
              ref={scene5LogoAnchorRef}
              className="w-9 h-9 sm:w-10 sm:h-10 mx-auto mb-2 pointer-events-none flex items-center justify-center opacity-0"
              aria-hidden="true"
            />

            <h2 className="type-section font-luxia-display text-[34px] sm:text-5xl lg:text-6xl text-[#EDE5DA] tracking-[-0.01em] leading-[1.05]">
              <span className="block">A Destination.</span>
              <span className="type-display-accent block font-luxia-display text-[#62AA9E] mt-0">
                More Than an Address.
              </span>
            </h2>
          </div>

          {/* Open Architectural Multi-Column Editorial Grid unified by understated top rule */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-8 lg:gap-10">
            {BRAND_PILLARS.map((pillar) => (
              <div
                key={pillar.name}
                className="border-t border-[#EDE5DA]/20 pt-4 sm:pt-8 flex flex-col justify-start"
              >
                <h3 className="font-serif text-lg sm:text-2xl lg:text-3xl text-[#EDE5DA] tracking-[-0.01em] leading-[1.2] mb-3">
                  {pillar.name}
                </h3>
                <p className="font-sans-body text-xs sm:text-sm text-[#EDE5DA]/85 font-light leading-relaxed drop-shadow-[0_1px_3px_rgba(0,0,0,0.3)]">
                  {pillar.desc}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* --------------------------------------------------------------------- */}
      {/* 06. CLOSING HORIZON & CTA (Frame 07 from 01 - Home Page.pdf)         */}
      {/* --------------------------------------------------------------------- */}
      <div
        ref={ch7Ref}
        id="closing"
        className="absolute inset-0 flex flex-col items-center justify-center text-center max-w-4xl mx-auto px-4 sm:px-6 z-20 opacity-0 pointer-events-none"
      >
        {/* 3D Orion Logo Docking Anchor */}
        <div
          ref={closingLogoTargetRef}
          className="w-10 h-10 sm:w-12 sm:h-12 mx-auto mb-5 sm:mb-6 pointer-events-none flex items-center justify-center relative opacity-0"
          aria-hidden="true"
        />

        <h2 className="type-section font-luxia-display text-[38px] sm:text-6xl lg:text-7xl text-[#EDE5DA] tracking-[-0.01em] leading-[1.05] text-center mx-auto mb-10">
          <span className="block">The Future</span>
          <span className="type-display-accent block font-luxia-display text-[#62AA9E] mt-0">
            Has an Address.
          </span>
        </h2>

        {/* Dual Actions from 01 - Home Page.pdf */}
        <div className="flex flex-col sm:flex-row items-center justify-center gap-3 sm:gap-4 w-full max-w-md px-2 sm:px-0">
          <button
            onClick={() => {
              if (onOpenInquiry) {
                onOpenInquiry();
              }
            }}
            className="w-full sm:w-auto min-h-[48px] px-8 py-3.5 rounded-full bg-[#62AA9E] hover:bg-[#7ec1b6] text-[#0d2828] font-sans-body font-semibold text-xs tracking-[0.2em] uppercase transition-all duration-300 shadow-xl flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
          >
            <span className="whitespace-nowrap">Book a Private Tour</span>
            <ArrowRight className="w-4 h-4 shrink-0" />
          </button>

          <a
            href="#architecture"
            className="w-full sm:w-auto min-h-[48px] px-8 py-3.5 rounded-full bg-[#0d2828]/80 hover:bg-[#0d2828] border border-[#EDE5DA]/20 hover:border-[#62AA9E] text-[#EDE5DA] font-sans-body font-medium text-xs tracking-[0.2em] uppercase transition-all duration-300 shadow-lg flex items-center justify-center text-center whitespace-nowrap"
          >
            <span className="whitespace-nowrap">Explore Orion One</span>
          </a>
        </div>
      </div>

      {/* 3D Orion Sub Mark Cinematic Companion & Scroll Anchor */}
      <OrionLogoScrollWheel
        progressRef={scrollProgressRef}
        targetRef={closingLogoTargetRef}
        targetRefs={targetRefs}
        isLoaded={isLoaded}
      />

      {/* --------------------------------------------------------------------- */}
      {/* FULLSCREEN CINEMA MODAL (Unveiling Launch Film)                       */}
      {/* --------------------------------------------------------------------- */}
      {isCinemaModalOpen && (
        <div
          className="fixed inset-0 z-[100] bg-black/95 backdrop-blur-2xl flex flex-col items-center justify-center p-4 sm:p-8 pointer-events-auto"
          role="dialog"
          aria-modal="true"
          aria-label="Orion One Official Launch Film"
          onClick={closeCinemaModal}
        >
          <button
            type="button"
            onClick={closeCinemaModal}
            className="absolute top-6 right-6 sm:top-8 sm:right-8 w-11 h-11 rounded-full bg-white/10 hover:bg-white/20 text-[#EDE5DA] flex items-center justify-center transition-colors cursor-pointer z-50"
            aria-label="Close cinema mode"
          >
            <X className="w-6 h-6" />
          </button>

          <div 
            className="w-full max-w-5xl aspect-video relative rounded-2xl overflow-hidden shadow-[0_0_80px_rgba(98,170,158,0.25)] border border-[#EDE5DA]/20 bg-black pointer-events-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <video
              ref={cinemaModalVideoRef}
              autoPlay
              controls
              playsInline
              poster="/event-video-poster.webp"
              className="w-full h-full object-contain"
            >
              <source src="/event-video-crf26.mp4" type="video/mp4" />
              <source src="/Event video.mp4" type="video/mp4" />
            </video>
          </div>

          <div className="mt-4 text-center max-w-xl pointer-events-auto" onClick={(e) => e.stopPropagation()}>
            <h3 className="font-luxia-display text-lg sm:text-2xl text-[#EDE5DA]">
              Where Prestige Meets the Water’s Edge
            </h3>
            <p className="font-sans-body text-xs sm:text-sm text-[#EDE5DA]/70 font-light mt-1">
              Take a look inside the official unveiling of Orion One in DHA Phase III, Islamabad.
            </p>
          </div>
        </div>
      )}
    </section>
  );
}

// React.memo optimization to prevent unnecessary re-renders during high-frequency scroll scrubbing
export default memo(CinematicCanvasComponent);
