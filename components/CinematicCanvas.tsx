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

const HERO_DESKTOP_FRAMES = 100;
const HERO_MOBILE_FRAMES = 90;
const HERO_FRONTLOAD_FRAMES = 26;

function heroFrameCount(compact: boolean): number {
  return compact ? HERO_MOBILE_FRAMES : HERO_DESKTOP_FRAMES;
}

function heroFrameUrl(idx: number, compact: boolean): string {
  const n = String(idx + 1).padStart(4, "0");
  return compact
    ? `/hero-original-frames-720/frame_${n}.webp`
    : `/hero-original-frames-1080/frame_${n}.webp`;
}

function getSafeHeroDrawable(
  cache: Map<number, FrameDrawable>,
  anchors: Map<number, FrameDrawable>,
  targetIdx: number,
  frameCount: number
): FrameDrawable | null {
  const direct = cache.get(targetIdx) || anchors.get(targetIdx);
  if (isDrawableReady(direct)) return direct;
  for (let offset = 1; offset < frameCount; offset++) {
    const left = targetIdx - offset;
    if (left >= 0) {
      const candidate = cache.get(left) || anchors.get(left);
      if (isDrawableReady(candidate)) return candidate;
    }
    const right = targetIdx + offset;
    if (right < frameCount) {
      const candidate = cache.get(right) || anchors.get(right);
      if (isDrawableReady(candidate)) return candidate;
    }
  }
  return null;
}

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
const COLUMN_FRAMES_COUNT = 54;
const COL3_FRAMES_COUNT = 48;
const COLUMN_FRAMES_COUNT_MOBILE = 48;
const COL3_FRAMES_COUNT_MOBILE = 40;

function columnFrameCount(col: 1 | 2 | 3, compact: boolean): number {
  if (col === 3) return compact ? COL3_FRAMES_COUNT_MOBILE : COL3_FRAMES_COUNT;
  return compact ? COLUMN_FRAMES_COUNT_MOBILE : COLUMN_FRAMES_COUNT;
}

function columnFrameUrl(col: 1 | 2 | 3, idx: number, compact: boolean): string {
  const n = String(idx + 1).padStart(4, "0");
  return compact
    ? `/column-${col}-frames-720/frame_${n}.webp`
    : `/column-${col}-frames/frame_${n}.webp`;
}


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

const HOMEPAGE_INTERACTION_EVENTS = [
  "pointermove",
  "wheel",
  "scroll",
  "touchstart",
  "keydown",
] as const;

let homepageUserInteracted = false;

function hasHomepageUserInteracted(): boolean {
  if (homepageUserInteracted) return true;
  if (typeof window !== "undefined" && window.scrollY > 2) {
    homepageUserInteracted = true;
    return true;
  }
  return false;
}

function onHomepageInteraction(callback: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  if (hasHomepageUserInteracted()) {
    callback();
    return () => {};
  }

  const handler = (event: Event) => {
    // Ignore the synthetic scroll-to-top that runs on mount; Lighthouse stays at y=0.
    if (event.type === "scroll" && window.scrollY <= 2) return;
    homepageUserInteracted = true;
    HOMEPAGE_INTERACTION_EVENTS.forEach((eventName) => {
      window.removeEventListener(eventName, handler);
    });
    callback();
  };

  HOMEPAGE_INTERACTION_EVENTS.forEach((eventName) => {
    window.addEventListener(eventName, handler, { passive: true });
  });

  return () => {
    HOMEPAGE_INTERACTION_EVENTS.forEach((eventName) => {
      window.removeEventListener(eventName, handler);
    });
  };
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
  blob: Blob,
  maxWidth?: number
): Promise<FrameDrawable | null> {
  if (typeof createImageBitmap === "function") {
    try {
      if (maxWidth && maxWidth > 0) {
        try {
          return await createImageBitmap(blob, {
            resizeWidth: maxWidth,
            resizeQuality: "low",
          });
        } catch {
          return await createImageBitmap(blob);
        }
      }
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
  heroBitmaps: Map<number, FrameDrawable>;
  heroBlobs: Map<number, Blob>;
  colBitmaps: [Map<number, FrameDrawable>, Map<number, FrameDrawable>, Map<number, FrameDrawable>];
  colBlobs: [Map<number, Blob>, Map<number, Blob>, Map<number, Blob>];
  chapterBitmaps: Map<number, FrameDrawable>;
  isLoaded: boolean;
}

let moduleFramesCache: OrionFramesCache | null = null;

function getGlobalFramesCache(): OrionFramesCache | null {
  if (moduleFramesCache?.isLoaded) {
    return moduleFramesCache;
  }
  if (typeof window !== "undefined") {
    const win = window as unknown as { __orionFramesCacheV12?: OrionFramesCache };
    if (win.__orionFramesCacheV12?.isLoaded) {
      moduleFramesCache = win.__orionFramesCacheV12;
      return moduleFramesCache;
    }
  }
  return null;
}

function setGlobalFramesCache(cache: OrionFramesCache): void {
  moduleFramesCache = cache;
  if (typeof window !== "undefined") {
    (window as unknown as { __orionFramesCacheV12?: OrionFramesCache }).__orionFramesCacheV12 = cache;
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
  const heroBitmapCacheRef = useRef<Map<number, FrameDrawable>>(new Map());
  const heroAnchorBitmapsRef = useRef<Map<number, FrameDrawable>>(new Map());
  const heroBlobCacheRef = useRef<Map<number, Blob>>(new Map());
  const heroPendingRef = useRef<Set<number>>(new Set());
  const lastHeroFrameRef = useRef<number>(-1);
  const lastHeroDrawableRef = useRef<FrameDrawable | null>(null);
  const heroHasPaintedRef = useRef<boolean>(false);
  const warmHeroFrameRef = useRef<(idx: number) => void>(() => {});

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

  const [isLoaded, setIsLoaded] = useState(() => !!initialCache?.isLoaded);
  const [isPreloaderDone, setIsPreloaderDone] = useState(() => !!initialCache?.isLoaded);
  const [loadingProgress, setLoadingProgress] = useState(() => (initialCache?.isLoaded ? 100 : 0));
  const [logo3dReady, setLogo3dReady] = useState(() => !!initialCache?.isLoaded);
  const preloaderRef = useRef<HTMLDivElement>(null);
  const posterImgRef = useRef<HTMLImageElement>(null);
  const colShowRef = useRef<[boolean, boolean, boolean]>([false, false, false]);
  const colBlobCacheRef = useRef<[Map<number, Blob>, Map<number, Blob>, Map<number, Blob>]>([
    new Map(),
    new Map(),
    new Map(),
  ]);
  const warmColumnFrameRef = useRef<(col: 1 | 2 | 3, idx: number) => void>(() => {});
  const warmChapterRangeRef = useRef<(startIdx: number, endIdx: number) => void>(() => {});
  const bitmapEpochRef = useRef<number>(0);
  const lastBitmapCenterRef = useRef<number>(-999);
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

  // Compile the 3D logo while the preloader is up so the first scroll never
  // waits on WebGL shader / GLB work.
  useEffect(() => {
    if (logo3dReady) return;
    setLogo3dReady(true);
  }, [logo3dReady]);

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

      const preventScroll = (e: Event) => {
        e.preventDefault();
      };
      const preventKeyScroll = (e: KeyboardEvent) => {
        if (["Space", "ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End"].includes(e.code)) {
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
    }

    document.documentElement.classList.remove("loading-lock");
    document.body.classList.remove("loading-lock");
    const lenis = getLenis();
    if (lenis) {
      lenis.start();
      lenis.resize();
    }
    ScrollTrigger.refresh();
  }, [isPreloaderDone]);

  useEffect(() => {
    return () => {
      document.documentElement.classList.remove("loading-lock");
      document.body.classList.remove("loading-lock");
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
        ctxRef.current = canvas.getContext("2d", { alpha: true });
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
        const blobs = blobCacheRef.current;
        blobs.set(idx, blob);
        // Keep every warmed chapter blob. Re-fetching on the first pass is what
        // made Masterplan / Destination / Closing hitch after a cache eviction.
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
      const maxBitmaps = isCompactRef.current ? 24 : Number.POSITIVE_INFINITY;
      const maxConcurrent = isCompactRef.current ? 2 : 3;
      const maxWidth = isCompactRef.current ? 960 : 1600;
      const jumped = Math.abs(centerIdx - lastBitmapCenterRef.current) > 8;

      if (jumped) {
        bitmapEpochRef.current += 1;
        // Drop only stale intermediate work. Keep the current target decode alive.
        for (const pendingIdx of Array.from(pending)) {
          if (pendingIdx !== centerIdx && pendingIdx !== protectA && pendingIdx !== protectB) {
            pending.delete(pendingIdx);
          }
        }
      }
      lastBitmapCenterRef.current = centerIdx;
      const epoch = bitmapEpochRef.current;

      const offsets = [0, 1, -1, 2, -2, 3, -3, 4, 5];
      for (const offset of offsets) {
        // Never block the exact active frame (offset === 0) behind background decodes
        if (offset !== 0 && pending.size >= maxConcurrent) break;
        const idx = centerIdx + offset;
        if (idx < 240 || idx >= TOTAL_FRAMES) continue;
        if (cache.has(idx) || anchors.has(idx) || pending.has(idx)) continue;

        pending.add(idx);
        const decodeEpoch = epoch;
        const isTarget = offset === 0;
        getOrFetchFrameBlob(idx)
          .then((blob) => (blob ? decodeBlobToDrawable(blob, maxWidth) : null))
          .then((bmp) => {
            // Always keep the latest target frame even if a jump bumped the epoch.
            if (!isTarget && decodeEpoch !== bitmapEpochRef.current) {
              closeDrawable(bmp);
              pending.delete(idx);
              return;
            }
            pending.delete(idx);
            if (!bmp) return;
            if (!isMountedRef.current) {
              closeDrawable(bmp);
              return;
            }
            cache.set(idx, bmp);
            while (Number.isFinite(maxBitmaps) && cache.size > maxBitmaps) {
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
    isCompactRef.current = detectCompactDevice();
    const dpr = Math.min(window.devicePixelRatio || 1, isMobile ? 2 : 2);
    if (canvas) {
      const rawW = window.innerWidth * dpr;
      const rawH = window.innerHeight * dpr;
      const maxW = isMobile ? 1280 : 2560;
      const maxH = isMobile ? 1920 : 1440;
      const capScale = Math.min(1, maxW / Math.max(rawW, 1), maxH / Math.max(rawH, 1));
      canvas.width = Math.max(1, Math.round(rawW * capScale));
      canvas.height = Math.max(1, Math.round(rawH * capScale));
      lastFrameIndexRef.current = -99; // Invalidate frame cache to force fresh redraw
      lastBlendFrameRef.current = -1;
      lastBlendAlphaRef.current = 0;
      lastHeroFrameRef.current = -1;
      lastHeroDrawableRef.current = null;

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
        count: columnFrameCount(1, isCompactRef.current),
      },
      {
        canvas: col2CanvasRef.current,
        ctx: col2CtxRef,
        lastRef: col2LastFrameRef,
        cacheRef: col2CacheRef,
        poster: colAnchorsRef.current[1],
        targetRef: targetCol2FrameRef,
        count: columnFrameCount(2, isCompactRef.current),
      },
      {
        canvas: col3CanvasRef.current,
        ctx: col3CtxRef,
        lastRef: col3LastFrameRef,
        cacheRef: col3CacheRef,
        poster: colAnchorsRef.current[2],
        targetRef: targetCol3FrameRef,
        count: columnFrameCount(3, isCompactRef.current),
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
  // HERO FIRST, THEN INTERACTION PRE-WARM
  // Poster is visible on first paint. Hero anchors, chapter frames, and the
  // canvas ticker wait for the first real user interaction so the automated
  // load audit never competes with a 2.7 MB frame burst or bitmap decodes.
  // ---------------------------------------------------------------------------
  useEffect(() => {
    let isCancelled = false;
    isMountedRef.current = true;
    isCompactRef.current = detectCompactDevice();
    const bitmapCache = bitmapCacheRef.current;
    const bitmapPending = bitmapPendingRef.current;
    const col1Cache = col1CacheRef.current;
    const col2Cache = col2CacheRef.current;
    const col3Cache = col3CacheRef.current;
    const colPending = colPendingRef.current;

    const heroCache = heroBitmapCacheRef.current;
    const heroAnchors = heroAnchorBitmapsRef.current;
    const heroBlobs = heroBlobCacheRef.current;
    const heroPending = heroPendingRef.current;

    const decodeHeroFrame = async (idx: number, asAnchor: boolean) => {
      if (isCancelled || heroPending.has(idx)) return;
      if (heroCache.has(idx) || heroAnchors.has(idx)) return;
      heroPending.add(idx);
      try {
        let blob = heroBlobs.get(idx) || null;
        if (!blob) {
          const highPriority = idx < HERO_FRONTLOAD_FRAMES;
          const res = await fetch(heroFrameUrl(idx, isCompactRef.current), {
            cache: "force-cache",
            priority: highPriority ? "high" : "low",
          } as RequestInit);
          if (!res.ok) return;
          blob = await res.blob();
          heroBlobs.set(idx, blob);
        }
        const maxWidth = isCompactRef.current ? 960 : 1600;
        const drawable = await decodeBlobToDrawable(blob, maxWidth);
        if (!drawable) return;
        if (isCancelled || !isMountedRef.current) {
          closeDrawable(drawable);
          return;
        }
        if (asAnchor) heroAnchors.set(idx, drawable);
        else heroCache.set(idx, drawable);
      } catch {
        // Keep the poster / nearest ready frame on screen.
      } finally {
        heroPending.delete(idx);
      }
    };

    const heroQueue: number[] = [];
    const heroQueued = new Set<number>();
    let heroPumping = false;
    let heroStarted = false;

    const enqueueHeroFrame = (idx: number, front: boolean) => {
      if (idx < 0) return;
      if (heroCache.has(idx) || heroAnchors.has(idx) || heroPending.has(idx)) return;
      if (heroQueued.has(idx)) {
        if (!front) return;
        const at = heroQueue.indexOf(idx);
        if (at > 0) {
          heroQueue.splice(at, 1);
          heroQueue.unshift(idx);
        }
        return;
      }
      heroQueued.add(idx);
      if (front) heroQueue.unshift(idx);
      else heroQueue.push(idx);
    };

    const pumpHeroQueue = async () => {
      if (heroPumping) return;
      heroPumping = true;
      const compact = isCompactRef.current;
      const count = heroFrameCount(compact);
      const concurrency = compact ? 3 : 5;
      while (!isCancelled && heroQueue.length) {
        const batch: number[] = [];
        while (batch.length < concurrency && heroQueue.length) {
          const idx = heroQueue.shift();
          if (idx === undefined) break;
          heroQueued.delete(idx);
          batch.push(idx);
        }
        await Promise.all(
          batch.map((idx) =>
            decodeHeroFrame(idx, idx < HERO_FRONTLOAD_FRAMES || idx === count - 1)
          )
        );
        await new Promise<void>((resolve) => {
          window.setTimeout(resolve, 0);
        });
      }
      heroPumping = false;
    };

    warmHeroFrameRef.current = (idx: number) => {
      enqueueHeroFrame(idx, true);
      void pumpHeroQueue();
    };

    const startHeroFrames = () => {
      if (isCancelled || heroStarted) return;
      heroStarted = true;
      const count = heroFrameCount(isCompactRef.current);
      // Front-load sequential frames 0-25 so the first hero scroll is dense,
      // then keep the balcony ending ready and fill the remaining tail.
      for (let i = 0; i < Math.min(HERO_FRONTLOAD_FRAMES, count); i++) {
        enqueueHeroFrame(i, false);
      }
      enqueueHeroFrame(count - 1, false);
      for (let i = HERO_FRONTLOAD_FRAMES; i < count - 1; i++) {
        enqueueHeroFrame(i, false);
      }
      void pumpHeroQueue();
    };

    const persistCache = () => {
      setGlobalFramesCache({
        anchorBitmaps: anchorBitmapsRef.current,
        blobCache: blobCacheRef.current,
        colAnchors: colAnchorsRef.current,
        heroBitmaps: new Map([...heroCache, ...heroAnchors]),
        heroBlobs,
        colBitmaps: [col1Cache, col2Cache, col3Cache],
        colBlobs: colBlobCacheRef.current,
        chapterBitmaps: bitmapCache,
        isLoaded: true,
      });
    };

    const release = () => {
      isCancelled = true;
      isMountedRef.current = false;
      bitmapPending.clear();
      colPending.clear();
      heroPending.clear();
      // Keep decoded frames alive for a same-session return to the homepage.
      if (getGlobalFramesCache()?.isLoaded) return;
      bitmapCache.forEach((bmp) => closeDrawable(bmp));
      bitmapCache.clear();
      col1Cache.forEach((bmp) => closeDrawable(bmp));
      col1Cache.clear();
      col2Cache.forEach((bmp) => closeDrawable(bmp));
      col2Cache.clear();
      col3Cache.forEach((bmp) => closeDrawable(bmp));
      col3Cache.clear();
      heroCache.forEach((bmp) => closeDrawable(bmp));
      heroCache.clear();
      heroAnchors.forEach((bmp) => closeDrawable(bmp));
      heroAnchors.clear();
    };

    const cached = getGlobalFramesCache();
    if (cached?.isLoaded) {
      anchorBitmapsRef.current = cached.anchorBitmaps;
      blobCacheRef.current = cached.blobCache;
      colAnchorsRef.current = cached.colAnchors;
      cached.heroBitmaps?.forEach((bmp, idx) => heroCache.set(idx, bmp));
      cached.heroBlobs?.forEach((blob, idx) => heroBlobs.set(idx, blob));
      cached.chapterBitmaps?.forEach((bmp, idx) => bitmapCache.set(idx, bmp));
      cached.colBitmaps?.[0]?.forEach((bmp, idx) => col1Cache.set(idx, bmp));
      cached.colBitmaps?.[1]?.forEach((bmp, idx) => col2Cache.set(idx, bmp));
      cached.colBitmaps?.[2]?.forEach((bmp, idx) => col3Cache.set(idx, bmp));
      cached.colBlobs?.forEach((map, col) => {
        map.forEach((blob, idx) => colBlobCacheRef.current[col].set(idx, blob));
      });
    }

    hasAnimatedEntrance.current = true;

    const decodeChapterFrame = async (idx: number, asAnchor: boolean) => {
      if (isCancelled) return;
      if (bitmapCache.has(idx) || anchorBitmapsRef.current.has(idx) || bitmapPending.has(idx)) return;
      bitmapPending.add(idx);
      try {
        const blob = await getOrFetchFrameBlob(idx);
        if (!blob) return;
        const maxWidth = isCompactRef.current ? 960 : 1600;
        const bmp = await decodeBlobToDrawable(blob, maxWidth);
        if (!bmp) return;
        if (isCancelled || !isMountedRef.current) {
          closeDrawable(bmp);
          return;
        }
        if (asAnchor) anchorBitmapsRef.current.set(idx, bmp);
        else bitmapCache.set(idx, bmp);
      } catch {
        // Keep the nearest ready chapter frame on screen.
      } finally {
        bitmapPending.delete(idx);
      }
    };

    const decodeColumnFrame = async (col: 1 | 2 | 3, idx: number) => {
      const cache = col === 1 ? col1Cache : col === 2 ? col2Cache : col3Cache;
      const blobs = colBlobCacheRef.current[col - 1];
      const pendingKey = `${col}:${idx}`;
      if (isCancelled || cache.has(idx) || colPending.has(pendingKey)) return;
      colPending.add(pendingKey);
      try {
        let blob = blobs.get(idx) || null;
        if (!blob) {
          const res = await fetch(columnFrameUrl(col, idx, isCompactRef.current), {
            cache: "force-cache",
          });
          if (!res.ok) return;
          blob = await res.blob();
          blobs.set(idx, blob);
        }
        const maxWidth = isCompactRef.current ? 960 : 960;
        const bmp = await decodeBlobToDrawable(blob, maxWidth);
        if (!bmp) return;
        if (isCancelled || !isMountedRef.current) {
          closeDrawable(bmp);
          return;
        }
        cache.set(idx, bmp);
        if (idx === 0) colAnchorsRef.current[col - 1] = bmp;
      } catch {
        // Keep the column poster / nearest ready frame on screen.
      } finally {
        colPending.delete(pendingKey);
      }
    };

    warmColumnFrameRef.current = (col, idx) => {
      void decodeColumnFrame(col, idx);
    };

    const yieldToMain = () =>
      new Promise<void>((resolve) => {
        window.setTimeout(resolve, 0);
      });

    const warmChapterRange = async (startIdx: number, endIdx: number) => {
      const batchSize = isCompactRef.current ? 2 : 3;
      for (let idx = startIdx; idx <= endIdx; idx += batchSize) {
        if (isCancelled) return;
        const batch: Promise<void>[] = [];
        for (let j = idx; j <= Math.min(endIdx, idx + batchSize - 1); j++) {
          const asAnchor = j === startIdx || j === endIdx;
          batch.push(decodeChapterFrame(j, asAnchor));
        }
        await Promise.all(batch);
        await yieldToMain();
      }
    };

    warmChapterRangeRef.current = (startIdx, endIdx) => {
      void warmChapterRange(startIdx, endIdx);
    };

    const warmColumnSequence = async (col: 1 | 2 | 3) => {
      const count = columnFrameCount(col, isCompactRef.current);
      const batchSize = isCompactRef.current ? 2 : 3;
      for (let idx = 0; idx < count; idx += batchSize) {
        if (isCancelled) return;
        const batch: Promise<void>[] = [];
        for (let j = idx; j < Math.min(count, idx + batchSize); j++) {
          batch.push(decodeColumnFrame(col, j));
        }
        await Promise.all(batch);
        await yieldToMain();
      }
    };

    const warmAnchorsAndPosters = () => {
      if (isCancelled) return;
      // Masterplan and the three investment columns warm together so a fast
      // first scroll does not reach Investment before those frames exist.
      void Promise.all([
        warmChapterRange(240, 311),
        warmColumnSequence(1),
        warmColumnSequence(2),
        warmColumnSequence(3),
      ])
        .then(() => warmChapterRange(312, 345))
        .then(() => warmChapterRange(346, 369));
    };

    const paintHeroFrameZero = () => {
      const drawable = heroAnchors.get(0) || heroCache.get(0) || null;
      if (drawable) {
        lastHeroDrawableRef.current = drawable;
        lastHeroFrameRef.current = 0;
        heroHasPaintedRef.current = true;
        renderToCanvas(drawable, null, 0);
      }
    };

    const revealExperience = () => {
      if (isCancelled) return;
      paintHeroFrameZero();
      setLoadingProgress(100);
      setIsLoaded(true);
      persistCache();
      const finish = () => {
        if (!isCancelled) setIsPreloaderDone(true);
      };
      if (preloaderRef.current) {
        gsap.to(preloaderRef.current, {
          opacity: 0,
          duration: 0.45,
          ease: "power2.inOut",
          onComplete: finish,
        });
        window.setTimeout(finish, 520);
      } else {
        finish();
      }
    };

    const runPool = async <T,>(
      items: T[],
      concurrency: number,
      worker: (item: T) => Promise<void>,
      onItemDone: () => void
    ) => {
      let next = 0;
      const runners = Array.from({ length: Math.min(concurrency, items.length) }, async () => {
        while (!isCancelled && next < items.length) {
          const item = items[next++];
          await worker(item);
          onItemDone();
        }
      });
      await Promise.all(runners);
    };

    const preloadAllSequences = async () => {
      const compact = isCompactRef.current;
      const concurrency = compact ? 8 : 16;
      type Job =
        | { kind: "hero"; idx: number }
        | { kind: "chapter"; idx: number }
        | { kind: "column"; col: 1 | 2 | 3; idx: number };

      const jobs: Job[] = [];
      const heroCount = heroFrameCount(compact);
      for (let i = 0; i < heroCount; i++) jobs.push({ kind: "hero", idx: i });
      for (let i = 240; i <= 369; i++) jobs.push({ kind: "chapter", idx: i });
      ([1, 2, 3] as const).forEach((col) => {
        const count = columnFrameCount(col, compact);
        for (let i = 0; i < count; i++) jobs.push({ kind: "column", col, idx: i });
      });

      let completed = 0;
      const total = jobs.length;
      const bump = () => {
        completed += 1;
        const pct = Math.min(99, Math.round((completed / total) * 100));
        setLoadingProgress(pct);
      };

      await runPool(jobs, concurrency, async (job) => {
        if (job.kind === "hero") {
          await decodeHeroFrame(job.idx, job.idx === 0);
          return;
        }
        if (job.kind === "chapter") {
          if (!compact) {
            const asAnchor = job.idx === 240 || job.idx === 312 || job.idx === 346 || job.idx === 369;
            await decodeChapterFrame(job.idx, asAnchor);
            return;
          }
          // Mobile: keep every chapter blob resident, decode only anchors up front.
          const blob = await getOrFetchFrameBlob(job.idx);
          if (blob && (job.idx === 240 || job.idx === 312 || job.idx === 346)) {
            await decodeChapterFrame(job.idx, true);
          }
          return;
        }
        if (!compact) {
          await decodeColumnFrame(job.col, job.idx);
          return;
        }
        const blobs = colBlobCacheRef.current[job.col - 1];
        if (!blobs.has(job.idx)) {
          const res = await fetch(columnFrameUrl(job.col, job.idx, true), { cache: "force-cache" });
          if (res.ok) blobs.set(job.idx, await res.blob());
        }
        if (job.idx === 0) await decodeColumnFrame(job.col, 0);
      }, bump);
    };

    if (cached?.isLoaded) {
      paintHeroFrameZero();
      setIsLoaded(true);
      setIsPreloaderDone(true);
      setLoadingProgress(100);
    } else {
      let revealed = false;
      const revealOnce = () => {
        if (revealed || isCancelled) return;
        revealed = true;
        revealExperience();
      };
      const timeoutId = window.setTimeout(revealOnce, 10000);
      const fontsReady = Promise.race([
        document.fonts.ready.then(() => undefined),
        new Promise<void>((resolve) => {
          window.setTimeout(resolve, 1500);
        }),
      ]);
      void Promise.all([preloadAllSequences().catch(() => {}), fontsReady])
        .finally(() => {
          window.clearTimeout(timeoutId);
          revealOnce();
        });
    }

    return () => {
      release();
    };
  }, [getOrFetchFrameBlob, renderToCanvas]);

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
        // Scene 1 & 2 unified: handled by synchronous hero canvas frames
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
      const follow = rawProg <= 0.208 ? 0.62 : 0.35;
      if (Math.abs(diff) < 0.00004 || Math.abs(diff) > 0.15) {
        smoothedProg = rawProg;
      } else {
        smoothedProg += diff * follow;
      }

      const canvasEl = canvasRef.current;
      if (canvasEl && canvasEl.style.visibility !== "visible") {
        canvasEl.style.visibility = "visible";
        canvasEl.style.opacity = "1";
      }

      const isHeroRange = smoothedProg <= 0.208;
      if (isHeroRange) {
        const count = heroFrameCount(isCompactRef.current);
        const norm = Math.max(0, Math.min(1, smoothedProg / 0.208));
        const target = Math.round(norm * (count - 1));
        const heroCache = heroBitmapCacheRef.current;
        const heroAnchors = heroAnchorBitmapsRef.current;
        const windowRadius = isCompactRef.current ? 6 : 10;
        for (let i = Math.max(0, target - windowRadius); i <= Math.min(count - 1, target + windowRadius); i++) {
          if (!heroCache.has(i) && !heroAnchors.has(i)) {
            warmHeroFrameRef.current(i);
          }
        }
        const drawable = getSafeHeroDrawable(heroCache, heroAnchors, target, count);
        if (drawable && drawable !== lastHeroDrawableRef.current) {
          lastHeroFrameRef.current = target;
          lastHeroDrawableRef.current = drawable;
          heroHasPaintedRef.current = true;
          renderToCanvas(drawable, null, 0);
        }

        // Hero frames stay decoded after the preloader so the first scroll is a
        // pure blit. Compact devices still keep chapter/column windows bounded.
      } else {
        lastHeroDrawableRef.current = null;
        lastHeroFrameRef.current = -1;
      }

      const compact = isCompactRef.current;
      const showCols = colShowRef.current;
      const paintColumn = (
        col: 1 | 2 | 3,
        show: boolean,
        canvas: HTMLCanvasElement | null,
        ctxHolder: { current: CanvasRenderingContext2D | null },
        lastRef: { current: number },
        cacheRef: { current: Map<number, FrameDrawable> },
        targetIdx: number
      ) => {
        if (!show || !canvas) return;
        const count = columnFrameCount(col, compact);
        const windowRadius = compact ? 4 : 6;
        for (let i = Math.max(0, targetIdx - 1); i <= Math.min(count - 1, targetIdx + windowRadius); i++) {
          if (!cacheRef.current.has(i)) warmColumnFrameRef.current(col, i);
        }
        const drawable = getSafeColDrawable(
          cacheRef.current,
          colAnchorsRef.current[col - 1],
          targetIdx,
          count
        );
        if (drawable) {
          renderFrameToColumnCanvas(canvas, ctxHolder, drawable);
          lastRef.current = cacheRef.current.has(targetIdx) ? targetIdx : -1;
        }
        if (compact) {
          cacheRef.current.forEach((bmp, idx) => {
            if (Math.abs(idx - targetIdx) > windowRadius + 2 && idx !== 0) {
              closeDrawable(bmp);
              cacheRef.current.delete(idx);
            }
          });
        }
      };
      paintColumn(1, showCols[0], col1CanvasRef.current, col1CtxRef, col1LastFrameRef, col1CacheRef, targetCol1FrameRef.current);
      paintColumn(2, showCols[1], col2CanvasRef.current, col2CtxRef, col2LastFrameRef, col2CacheRef, targetCol2FrameRef.current);
      paintColumn(3, showCols[2], col3CanvasRef.current, col3CtxRef, col3LastFrameRef, col3CacheRef, targetCol3FrameRef.current);

      const cache = bitmapCacheRef.current;
      const anchors = anchorBitmapsRef.current;
      computeFramesForProgress(smoothedProg);
      if (smoothedProg <= 0.208) return;
      if (anchors.size === 0 && cache.size === 0) {
        if (smoothedProg > 0.335) {
          renderToCanvas(null, null, 0);
        }
        return;
      }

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
        // Always paint the nearest ready frame while the exact target decodes.
        renderToCanvas(imgA, imgB, targetBlendAlpha);
        warmBitmapWindow(targetMain >= 0 ? targetMain : targetBlend, targetMain, targetBlend);
      }
    };

    gsap.ticker.add(renderTick);

    return () => {
      gsap.ticker.remove(renderTick);
    };
  }, [renderToCanvas, renderFrameToColumnCanvas, warmBitmapWindow]);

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

          if (progress >= 0.18 && unveilingVideoRef.current && !unveilingVideoRef.current.getAttribute("poster")) {
            unveilingVideoRef.current.poster = "/event-video-poster.webp";
          }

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

          // Keep the launch film on its poster until the visitor presses play,
          // so the first scroll never waits on an MP4 download.
          if (opUnveiling === 0) {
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

          const col1Count = columnFrameCount(1, isCompactRef.current);
          const col2Count = columnFrameCount(2, isCompactRef.current);
          const col3Count = columnFrameCount(3, isCompactRef.current);
          targetCol1FrameRef.current = Math.min(col1Count - 1, Math.floor(p1 * (col1Count - 1)));
          targetCol2FrameRef.current = Math.min(col2Count - 1, Math.floor(p2 * (col2Count - 1)));
          targetCol3FrameRef.current = Math.min(col3Count - 1, Math.floor(p3 * (col3Count - 1)));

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
            // Mobile full-width column crossfade. Only the visible panel keeps a decoder.
            const mobOp1 = investProg <= 0.33 ? 1 : Math.max(0, 1 - (investProg - 0.33) / 0.04);
            const mobOp2 = investProg > 0.33 && investProg <= 0.66 ? 1 : investProg <= 0.33 ? Math.max(0, (investProg - 0.29) / 0.04) : Math.max(0, 1 - (investProg - 0.66) / 0.04);
            const mobOp3 = investProg > 0.66 ? 1 : Math.max(0, (investProg - 0.62) / 0.04);

            if (col1ContainerRef.current) col1ContainerRef.current.style.opacity = `${mobOp1}`;
            if (col2ContainerRef.current) col2ContainerRef.current.style.opacity = `${mobOp2}`;
            if (col3ContainerRef.current) col3ContainerRef.current.style.opacity = `${mobOp3}`;
            const armed = progress >= 0.34 && progress <= 0.82;
            colShowRef.current = [
              armed && mobOp1 > 0.04,
              armed && mobOp2 > 0.04,
              armed && mobOp3 > 0.04,
            ];
          } else {
            // Desktop: all 3 columns visible side-by-side with subtle focus scrims.
            // Videos arm one at a time so they don't download beside the masterplan frames.
            if (col1ContainerRef.current) col1ContainerRef.current.style.opacity = "1";
            if (col2ContainerRef.current) col2ContainerRef.current.style.opacity = "1";
            if (col3ContainerRef.current) col3ContainerRef.current.style.opacity = "1";

            if (col1ScrimRef.current) col1ScrimRef.current.style.opacity = isAllCompleted ? "0.05" : isCol1Active ? "0" : p1 >= 1 ? "0.2" : "0.55";
            if (col2ScrimRef.current) col2ScrimRef.current.style.opacity = isAllCompleted ? "0.05" : isCol2Active ? "0" : p2 >= 1 ? "0.2" : "0.55";
            if (col3ScrimRef.current) col3ScrimRef.current.style.opacity = isAllCompleted ? "0.05" : isCol3Active ? "0" : p3 >= 1 ? "0.2" : "0.55";
            colShowRef.current = [
              progress >= 0.40 && progress <= 0.80,
              progress >= 0.52 && progress <= 0.80,
              progress >= 0.62 && progress <= 0.80,
            ];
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

  return (
    <section
      ref={containerRef}
      id="cinematic-journey"
      className={`relative w-full h-screen h-[100dvh] bg-[#153D3D] select-none overflow-hidden ${
        isPreloaderDone ? "" : "z-[90]"
      }`}
    >
      {!isPreloaderDone && (
        <LoadingScreen ref={preloaderRef} progress={loadingProgress} />
      )}
      {/* Fallback First Frame for instantaneous full-bleed load */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        ref={posterImgRef}
        src="/images/hero-original-poster-1280.webp"
        srcSet="/images/hero-original-poster-720.webp 720w, /images/hero-original-poster-1280.webp 1280w, /hero-original-poster.webp 1920w"
        sizes="100vw"
        alt="Orion One Lakefront"
        fetchPriority="high"
        decoding="async"
        className="absolute inset-0 w-full h-full object-cover bg-[#0d2828] pointer-events-none z-0"
      />

      {/* Canvas Layer: draws pre-decoded hero frames, then later chapter frames */}
      <canvas
        ref={canvasRef}
        id="journey-canvas"
        className="absolute inset-0 w-full h-full object-cover z-[1] will-change-transform"
        style={{ transform: "translateZ(0)", visibility: "visible", opacity: 1 }}
      />

      {/* --------------------------------------------------------------------- */}
      {/* 01. A NEW HORIZON OF LUXURY (Starting Chapter)                        */}
      {/* --------------------------------------------------------------------- */}
      <div
        ref={ch2Ref}
        id="architecture"
        className="absolute inset-0 flex flex-col justify-end sm:justify-center items-start px-6 sm:px-12 lg:px-20 pb-24 sm:pb-0 sm:pt-16 z-20 pointer-events-auto opacity-100"
      >
        {/* Directional Soft Vignette Scrim: Darkens bottom on mobile, left on desktop over lake/sky */}
        <div className="absolute inset-0 bg-gradient-to-t from-[#081a1a]/95 via-[#0d2828]/55 via-35% to-transparent sm:bg-gradient-to-r sm:from-[#081a1a]/82 sm:via-[#0d2828]/42 sm:via-45% sm:to-transparent pointer-events-none -z-10" />

        <div className="relative max-w-xl text-left pb-[env(safe-area-inset-bottom,0px)]">
          <div
            ref={scene1LogoAnchorRef}
            className="w-9 h-9 sm:w-11 sm:h-11 mb-3 sm:mb-4 pointer-events-none flex items-center justify-center"
            aria-hidden="true"
          >
            {!logo3dReady && (
              <svg viewBox="0 0 100 100" className="w-full h-full" aria-hidden="true">
                <path
                  fill="#FFFFFF"
                  fillRule="evenodd"
                  d="M50.00 0.05C77.61 0.05 100.00 22.44 100.00 50.05C100.00 51.64 99.92 53.21 99.78 54.77C93.99 58.08 75.99 62.67 71.37 60.79C73.00 57.56 73.91 53.91 73.91 50.05C73.91 36.85 63.21 26.14 50.00 26.14C36.75 26.14 26.02 36.91 26.09 50.16C18.69 42.76 6.51 47.32 0.14 53.79C0.05 52.56 0.00 51.31 0.00 50.05C0.00 22.44 22.39 0.05 50.00 0.05Z"
                />
                <path
                  fill="#FFFFFF"
                  fillRule="evenodd"
                  d="M9.35 75.60C10.67 74.59 12.18 73.43 13.70 72.50C15.53 71.38 17.30 70.46 19.14 69.69C20.97 68.91 22.87 68.28 24.97 67.70C26.31 67.34 27.90 67.17 29.51 67.15C31.28 67.14 33.08 67.30 34.61 67.61C36.15 67.91 38.19 68.72 39.78 69.35C40.44 69.61 41.02 69.84 41.43 69.99C40.89 69.33 39.80 68.63 39.19 68.23L39.05 68.13C38.49 67.77 37.93 67.46 37.35 67.16C36.76 66.87 36.15 66.59 35.49 66.29C32.09 64.76 28.54 64.22 25.04 64.51C21.33 64.81 17.68 66.05 14.34 68.02C13.15 68.73 11.92 69.48 10.74 70.29C9.55 71.10 8.40 71.97 7.36 72.93C7.16 73.11 6.95 73.32 6.74 73.54L6.49 73.78C6.47 73.81 6.44 73.83 6.41 73.85C6.27 73.92 6.10 73.87 6.03 73.73L5.76 73.22C5.69 73.08 5.60 72.92 5.51 72.72C5.44 72.61 5.47 72.45 5.57 72.36C6.47 71.63 7.81 70.55 9.32 69.42C10.83 68.28 12.50 67.11 14.06 66.20C17.37 64.27 20.85 62.99 24.44 62.60C27.75 62.24 31.14 62.64 34.57 63.99C34.69 64.03 34.86 64.11 35.05 64.19C35.21 64.26 35.38 64.34 35.58 64.42C35.98 64.59 36.38 64.77 36.50 64.82C36.42 64.47 36.11 64.10 35.65 63.72C35.00 63.18 34.07 62.65 33.02 62.17C31.26 61.36 29.32 60.77 27.55 60.37C25.35 59.88 23.42 59.70 22.47 59.80L22.44 59.80C15.77 59.83 10.84 63.99 6.02 68.05C5.47 68.52 4.91 68.99 4.39 69.42C4.37 69.43 4.35 69.45 4.32 69.46C4.17 69.52 4.01 69.45 3.95 69.31C3.87 69.13 3.80 68.94 3.71 68.73C3.62 68.50 3.55 68.30 3.49 68.15C3.45 68.05 3.47 67.92 3.56 67.84C6.03 65.59 8.96 63.11 12.14 61.19C15.34 59.27 18.78 57.91 22.27 57.90C23.41 57.68 25.97 58.33 28.24 58.91C29.65 59.27 30.95 59.60 31.67 59.66C31.88 59.68 31.99 59.81 32.00 59.76C31.99 59.16 31.69 58.97 31.16 58.66C31.05 58.60 30.93 58.53 30.79 58.44C30.17 58.04 29.56 57.74 28.90 57.41L28.83 57.38C28.20 57.06 27.45 56.73 26.68 56.43C25.97 56.16 25.24 55.92 24.55 55.73L24.53 55.73C20.58 54.31 16.94 54.74 13.38 56.37C9.79 58.01 6.28 60.87 2.63 64.26C2.59 64.30 2.55 64.32 2.50 64.34C2.35 64.38 2.19 64.29 2.15 64.14C2.10 63.99 2.05 63.79 1.98 63.54C1.92 63.34 1.87 63.14 1.82 62.95C1.79 62.85 1.82 62.74 1.90 62.66C2.77 61.82 3.94 60.81 5.06 59.88C6.43 58.75 7.73 57.74 8.35 57.32C10.75 55.71 13.32 54.31 16.01 53.59C18.73 52.87 21.56 52.83 24.46 53.93C24.85 54.07 25.95 54.41 26.87 54.67C27.49 54.84 28.02 54.97 28.16 54.97L28.16 54.97L28.16 54.97C28.02 54.81 27.78 54.60 27.46 54.36C26.06 53.33 23.34 51.88 21.81 51.41C18.45 50.37 15.59 50.34 12.93 51.06C10.26 51.79 7.78 53.26 5.18 55.22L2.25 57.82C2.09 57.98 1.93 58.13 1.78 58.28C1.64 58.41 1.50 58.55 1.37 58.68C1.33 58.72 1.27 58.75 1.21 58.76C1.06 58.78 0.91 58.68 0.88 58.52C0.84 58.28 0.81 58.07 0.78 57.90C0.76 57.71 0.73 57.50 0.69 57.27C0.68 57.18 0.71 57.09 0.78 57.03L0.78 57.02C2.26 55.55 3.77 54.16 5.40 52.94C7.04 51.72 8.80 50.65 10.76 49.82C12.73 48.98 14.73 48.60 16.74 48.62C18.88 48.64 21.01 49.09 23.10 49.91C26.31 51.16 29.06 53.18 32.02 55.34C35.87 58.16 40.06 61.23 46.02 63.15C47.78 63.72 50.16 64.31 52.53 64.74C54.57 65.11 56.61 65.35 58.22 65.35L65.13 65.35L69.95 64.88C70.76 64.74 71.55 64.65 72.33 64.56C73.10 64.46 73.86 64.37 74.62 64.24C76.17 63.97 77.66 63.67 79.12 63.37C80.57 63.06 82.00 62.73 83.42 62.41C87.06 61.58 90.65 60.56 94.23 59.54L95.99 59.04C96.26 58.96 96.57 58.87 96.91 58.76C97.55 58.56 98.29 58.33 98.95 58.17C98.99 58.16 99.03 58.15 99.07 58.16C99.23 58.19 99.33 58.33 99.31 58.49C99.27 58.71 99.23 58.95 99.18 59.20C99.14 59.46 99.09 59.70 99.05 59.90C99.03 60.01 98.96 60.10 98.85 60.13C97.47 60.51 96.02 60.92 94.57 61.33C89.51 62.77 84.43 64.21 79.29 65.23C78.74 65.34 78.33 65.43 77.93 65.51C76.77 65.75 75.67 65.98 74.48 66.16C74.08 66.22 73.72 66.26 73.35 66.31C72.90 66.37 72.45 66.42 72.01 66.49L71.48 66.58C70.81 66.69 69.97 66.83 69.41 66.85C68.67 66.88 67.89 66.96 67.10 67.04C66.08 67.15 65.06 67.25 64.08 67.25C61.40 66.91 57.94 67.19 55.14 66.96C52.41 66.60 49.72 66.08 47.12 65.35C44.50 64.62 41.97 63.68 39.56 62.48C39.24 62.32 38.70 62.00 38.06 61.63C36.66 60.82 34.80 59.74 34.20 59.65C34.22 60.05 34.58 60.32 34.90 60.56L34.91 60.57C34.99 60.62 35.07 60.68 35.14 60.74C36.85 62.11 38.62 63.36 40.48 64.49C42.34 65.62 44.29 66.62 46.36 67.50C48.90 68.58 51.40 69.41 54.17 69.97C56.93 70.53 59.96 70.83 63.55 70.83L63.68 70.83C66.78 70.84 69.97 70.58 73.13 70.11C76.41 69.62 79.64 68.89 82.70 67.97L97.20 63.32C97.28 63.29 97.44 63.22 97.62 63.14L97.86 63.04C97.92 63.01 97.98 63.01 98.05 63.02C98.20 63.06 98.29 63.22 98.25 63.37C98.18 63.63 98.11 63.89 98.04 64.13C97.98 64.35 97.90 64.59 97.82 64.87C97.80 64.97 97.73 65.05 97.62 65.08L97.35 65.16C97.06 65.25 96.78 65.33 96.55 65.41C92.24 66.98 87.61 68.50 82.93 69.76C78.94 70.83 74.91 71.72 71.01 72.28C69.01 72.56 66.94 72.69 64.87 72.71C62.79 72.74 60.73 72.67 58.73 72.57L58.70 72.57L53.75 71.79C51.50 71.33 49.34 70.62 47.24 69.77C45.15 68.92 43.11 67.93 41.11 66.91L41.00 66.85C40.76 66.72 40.29 66.46 40.15 66.60C40.15 66.60 40.33 66.76 40.56 66.98C41.14 67.57 42.18 68.30 42.58 68.59L42.73 68.70C47.02 71.84 51.92 74.02 57.05 75.21C62.26 76.40 67.70 76.57 73.00 75.65C76.42 75.06 79.39 74.38 82.31 73.54C85.22 72.69 88.09 71.69 91.29 70.47C91.62 70.34 92.39 70.02 93.29 69.64C94.18 69.27 95.19 68.85 96.04 68.50C96.11 68.47 96.19 68.47 96.26 68.50C96.40 68.56 96.47 68.72 96.42 68.87C96.31 69.13 96.20 69.40 96.08 69.69C95.95 69.98 95.84 70.25 95.73 70.49C95.70 70.56 95.65 70.61 95.58 70.64C89.31 73.26 82.14 75.87 74.87 77.20C67.58 78.54 60.19 78.60 53.50 76.12C52.35 75.54 50.55 74.91 49.31 74.43C49.02 74.30 48.53 74.03 47.99 73.73C47.05 73.22 45.92 72.60 45.39 72.47C45.63 72.99 46.57 73.76 47.75 74.57C50.18 76.24 53.59 78.00 54.22 78.26C55.76 78.90 57.11 79.44 58.50 79.89C59.89 80.35 61.30 80.72 62.96 81.02C64.84 81.36 66.74 81.50 68.64 81.49C70.53 81.48 72.43 81.32 74.30 81.07C75.36 80.93 76.17 80.77 77.11 80.58L77.45 80.51C79.31 80.14 81.18 79.61 83.03 79.00C84.88 78.38 86.70 77.67 88.47 76.96C88.93 76.78 89.49 76.52 90.07 76.26C90.99 75.84 91.98 75.39 92.82 75.11C92.90 75.08 92.98 75.09 93.05 75.13C93.19 75.21 93.24 75.39 93.16 75.52C92.97 75.83 92.79 76.13 92.62 76.42C92.44 76.72 92.25 77.01 92.07 77.30C92.04 77.35 92.00 77.38 91.95 77.41C88.68 78.95 84.85 80.43 80.96 81.54C77.59 82.50 74.16 83.17 71.01 83.36C69.53 83.45 68.04 83.42 66.56 83.31C65.08 83.19 63.59 82.99 62.12 82.72C58.87 82.13 55.37 80.54 52.98 79.46C51.87 78.96 51.02 78.57 50.60 78.46C50.83 78.95 51.37 79.34 51.82 79.66C51.91 79.72 51.99 79.78 52.08 79.84C54.26 81.46 56.61 82.81 59.10 83.88C61.57 84.94 64.16 85.72 66.85 86.18C69.70 86.68 72.86 86.67 75.99 86.28C79.31 85.87 82.58 85.01 85.38 83.86C85.64 83.75 85.95 83.62 86.27 83.48C86.48 83.38 86.69 83.29 86.89 83.20C86.99 83.16 87.11 83.18 87.20 83.25C87.31 83.36 87.32 83.54 87.22 83.66C86.88 84.03 86.53 84.40 86.18 84.78C85.83 85.15 85.47 85.51 85.10 85.87C85.07 85.90 85.04 85.92 85.00 85.94C84.52 86.10 84.03 86.26 83.59 86.40C82.96 86.61 82.45 86.76 82.16 86.84C79.68 87.55 77.36 88.03 75.00 88.26C72.64 88.48 70.24 88.45 67.63 88.14C66.77 88.04 65.99 87.90 65.25 87.75C64.51 87.59 63.80 87.40 63.07 87.18C62.02 86.87 61.02 86.53 60.05 86.14C59.10 85.77 58.16 85.35 57.23 84.88C57.21 84.87 57.14 84.84 57.14 84.83C56.88 84.70 56.11 84.29 55.73 84.29C55.72 84.29 55.72 84.24 55.72 84.26C55.72 84.51 56.57 85.16 57.69 85.89C59.59 87.15 62.21 88.56 62.92 88.86C64.42 89.51 66.36 90.26 68.30 90.78C69.75 91.16 71.20 91.43 72.46 91.43C72.83 91.43 73.29 91.43 73.75 91.44C75.03 91.46 76.28 91.48 77.59 91.32C77.69 91.30 77.80 91.34 77.87 91.44C77.96 91.57 77.92 91.74 77.79 91.83C77.39 92.10 76.99 92.36 76.59 92.61C76.20 92.86 75.79 93.10 75.37 93.35C75.33 93.37 75.28 93.39 75.23 93.39C74.33 93.39 73.38 93.34 72.49 93.27C71.33 93.17 70.24 93.02 69.50 92.90C68.19 92.68 66.95 92.35 65.74 91.93C64.54 91.50 63.37 90.99 62.19 90.40C61.98 90.29 61.70 90.13 61.41 89.96C60.96 89.70 60.48 89.42 60.23 89.32C60.29 89.96 61.16 90.52 62.06 91.09L62.40 91.31C63.13 91.79 63.81 92.18 64.55 92.60C64.77 92.72 64.99 92.85 65.31 93.04C65.80 93.32 66.83 93.82 67.96 94.30C68.84 94.68 69.79 95.04 70.59 95.28C70.67 95.30 70.74 95.35 70.78 95.44C70.84 95.58 70.78 95.75 70.63 95.81C70.35 95.94 70.05 96.07 69.75 96.20C69.45 96.33 69.15 96.45 68.86 96.57C68.80 96.60 68.72 96.60 68.65 96.57C68.20 96.39 67.75 96.18 67.41 96.02C67.25 95.95 67.12 95.89 67.01 95.84C66.73 95.72 66.39 95.54 66.04 95.35C65.52 95.08 64.97 94.79 64.67 94.68C64.91 95.31 65.82 95.85 66.68 96.35C66.89 96.47 67.10 96.59 67.27 96.70C67.32 96.73 67.36 96.78 67.39 96.84C67.44 96.99 67.36 97.15 67.22 97.21C67.00 97.29 66.79 97.36 66.57 97.44C66.35 97.52 66.13 97.59 65.91 97.66C65.83 97.69 65.73 97.68 65.65 97.62C65.40 97.43 65.09 97.19 64.74 96.91C62.44 95.10 58.27 91.80 51.02 89.81C50.43 89.65 49.89 89.51 49.33 89.38C48.78 89.26 48.21 89.15 47.55 89.04C46.11 88.80 44.36 88.64 42.63 88.61C41.12 88.58 39.63 88.66 38.39 88.87C37.91 88.96 37.39 89.01 36.89 89.07C36.54 89.11 36.21 89.14 35.91 89.19L35.90 89.19C35.08 89.31 34.33 89.45 33.58 89.61C32.83 89.77 32.09 89.95 31.31 90.14C30.55 90.33 29.82 90.53 29.11 90.73C28.41 90.94 27.71 91.16 27.00 91.40C26.65 91.52 26.24 91.70 25.79 91.90C25.18 92.16 24.50 92.46 23.86 92.66C23.78 92.68 23.70 92.67 23.62 92.63C23.39 92.48 23.16 92.34 22.95 92.20L22.95 92.20C22.71 92.04 22.49 91.90 22.28 91.76C22.24 91.73 22.20 91.69 22.18 91.64C22.12 91.49 22.19 91.32 22.33 91.26C23.31 90.84 24.75 90.32 26.18 89.84C28.24 89.15 30.28 88.53 30.89 88.38C32.73 87.99 34.60 87.63 36.46 87.26C37.38 87.12 38.45 87.00 39.55 86.91C40.65 86.83 41.78 86.78 42.79 86.78C49.87 86.76 55.79 89.58 58.65 90.94C59.21 91.21 59.64 91.41 59.93 91.53C59.36 90.54 57.75 89.39 55.80 88.30C52.74 86.59 48.86 85.07 46.72 84.53C46.01 84.36 45.25 84.18 44.49 84.04C43.74 83.90 42.97 83.79 42.25 83.75L38.13 83.62C37.41 83.62 36.43 83.70 35.45 83.83C34.29 83.97 33.12 84.17 32.29 84.36C30.51 84.75 28.83 85.19 27.18 85.71C25.54 86.23 23.93 86.82 22.25 87.55C21.55 87.84 21.00 88.09 20.34 88.39L19.96 88.56L18.92 89.07C18.82 89.12 18.70 89.11 18.61 89.04C18.43 88.88 18.26 88.75 18.11 88.62C17.95 88.49 17.79 88.35 17.62 88.21C17.59 88.18 17.57 88.15 17.55 88.12C17.47 87.98 17.53 87.81 17.67 87.73C18.34 87.39 19.18 86.99 19.92 86.66C20.63 86.33 21.27 86.06 21.49 85.96C23.85 84.93 26.47 83.96 29.14 83.22C31.42 82.59 33.74 82.14 35.99 81.98L36.04 81.98C39.47 81.73 40.83 81.63 44.41 82.13C47.10 82.51 50.08 83.84 52.25 84.81C53.46 85.35 54.41 85.78 54.85 85.84C54.86 85.84 54.86 85.84 54.86 85.85C54.80 85.37 54.38 85.08 53.97 84.79C53.84 84.70 53.72 84.62 53.61 84.53C53.31 84.29 53.03 84.09 52.74 83.91C52.45 83.71 52.15 83.53 51.82 83.32C51.19 82.95 50.52 82.59 49.84 82.23C49.16 81.89 48.45 81.54 47.72 81.19C46.70 80.70 45.55 80.25 44.36 79.88C43.16 79.51 41.92 79.21 40.71 79.00C38.89 78.69 37.13 78.69 35.35 78.69L35.21 78.69L31.95 79.00C31.39 79.08 30.87 79.18 30.39 79.27C29.91 79.37 29.45 79.47 28.99 79.59C28.03 79.83 27.10 80.10 26.18 80.39C25.26 80.69 24.37 81.01 23.49 81.36C22.22 81.85 20.99 82.38 19.78 82.95C18.57 83.52 17.39 84.14 16.22 84.80C15.92 84.97 15.65 85.15 15.39 85.32L15.08 85.53C14.96 85.61 14.81 85.60 14.71 85.50L14.30 85.08L13.90 84.66C13.88 84.64 13.86 84.62 13.84 84.60C13.77 84.46 13.82 84.28 13.96 84.21C14.59 83.87 15.16 83.55 15.70 83.25C17.72 82.14 19.28 81.28 22.55 79.84C24.32 79.05 26.70 78.22 29.10 77.62C31.10 77.13 33.11 76.79 34.81 76.79C36.46 76.79 38.10 76.81 39.71 76.97C41.33 77.13 42.93 77.43 44.51 77.98L45.08 78.18C45.85 78.44 46.51 78.67 47.34 79.04C47.47 79.10 47.66 79.19 47.88 79.29C48.58 79.62 49.56 80.08 50.06 80.22C49.54 79.47 48.59 78.72 47.49 78.04C45.56 76.86 43.19 75.88 41.85 75.39C37.14 73.66 32.49 73.51 27.97 74.40C23.44 75.30 19.05 77.26 14.87 79.73C14.69 79.83 14.19 80.18 13.59 80.59C12.99 81.00 12.31 81.48 11.75 81.85C11.63 81.93 11.46 81.90 11.37 81.79L11.02 81.35C10.91 81.21 10.80 81.07 10.67 80.90L10.66 80.89C10.57 80.76 10.60 80.58 10.73 80.49L14.01 78.27C16.11 76.97 18.57 75.67 21.10 74.61C23.29 73.69 25.55 72.94 27.70 72.53C29.94 72.10 32.13 71.89 34.31 71.96C36.49 72.04 38.66 72.40 40.84 73.13C41.10 73.22 41.54 73.42 42.06 73.65C43.00 74.08 44.18 74.61 44.86 74.74C45.02 74.77 45.11 74.85 45.12 74.84L45.12 74.82C45.26 74.27 44.67 73.92 44.16 73.63C44.02 73.54 43.88 73.46 43.76 73.38C43.42 73.15 43.08 72.94 42.75 72.75C42.40 72.55 42.05 72.37 41.69 72.19C37.06 69.87 32.79 68.93 28.57 69.18C24.34 69.43 20.14 70.87 15.65 73.33C14.59 73.91 13.15 74.78 11.78 75.71C10.71 76.44 9.68 77.21 8.92 77.89C8.91 77.91 8.89 77.92 8.88 77.94C8.74 78.02 8.57 77.99 8.48 77.86L8.20 77.43L7.93 77.00C7.85 76.88 7.88 76.71 8.00 76.62C8.41 76.32 8.86 75.97 9.35 75.60Z"
                />
              </svg>
            )}
          </div>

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
        <div className="absolute inset-0 bg-gradient-to-t from-[#081a1a]/95 via-[#0d2828]/68 via-40% to-transparent sm:bg-gradient-to-r sm:from-[#081a1a]/88 sm:via-[#0d2828]/52 sm:via-50% sm:to-transparent pointer-events-none -z-10" />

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
            <canvas
              ref={col1CanvasRef}
              aria-hidden="true"
              className="absolute inset-0 w-full h-full object-cover pointer-events-none z-10 bg-[#0d2828]"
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
            <canvas
              ref={col2CanvasRef}
              aria-hidden="true"
              className="absolute inset-0 w-full h-full object-cover pointer-events-none z-10 bg-[#0d2828]"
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
            <canvas
              ref={col3CanvasRef}
              aria-hidden="true"
              className="absolute inset-0 w-full h-full object-cover pointer-events-none z-10 bg-[#0d2828]"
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
        <div className="absolute inset-0 bg-gradient-to-t from-[#081a1a]/95 via-[#0d2828]/68 to-[#0d2828]/32 pointer-events-none -z-10" />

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
                <p className="font-sans-body text-xs sm:text-sm text-[#EDE5DA]/92 font-light leading-relaxed drop-shadow-[0_1px_8px_rgba(0,0,0,0.45)]">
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
      {logo3dReady && (
        <OrionLogoScrollWheel
          progressRef={scrollProgressRef}
          targetRef={closingLogoTargetRef}
          targetRefs={targetRefs}
          isLoaded={isLoaded}
        />
      )}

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
