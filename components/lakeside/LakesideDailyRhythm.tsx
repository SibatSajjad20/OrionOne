"use client";

import { useEffect, useRef } from "react";
import Image from "next/image";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/all";

if (typeof window !== "undefined") {
  gsap.registerPlugin(ScrollTrigger);
}

type TextCorner = "top-right" | "bottom-right" | "bottom-left";

interface RhythmPhase {
  id: string;
  title: string;
  narrative: string;
  image: string;
  alt: string;
  mobileObjectPosition: string;
  desktopCorner: TextCorner;
  loading: "eager" | "lazy";
  priority?: boolean;
}

const PHASES: RhythmPhase[] = [
  {
    id: "morning",
    title: "Morning Stillness",
    narrative:
      "Still air and crisp dawn mist drifting across the lake basin. The day begins in undisturbed quiet along the shoreline promenade, where unobstructed water reflections mirror the architecture before the city awakens.",
    image: "/images/lakeside/balcony-panoramic.jpg",
    alt: "Morning Waterfront Horizon and Quiet Strolls",
    mobileObjectPosition: "object-[30%_center] lg:object-center",
    desktopCorner: "bottom-right",
    loading: "eager",
    priority: true,
  },
  {
    id: "day",
    title: "Daytime Vitality",
    narrative:
      "Sunlight glints across the lake surface under expansive open skies. The waterfront pulses with active life: shaded terrace conversations, espresso meetings, and unhurried movement along botanical boardwalks.",
    image: "/images/lakeside/day-lake.jpg",
    alt: "Daytime Waterfront Activities and Outdoor Spaces",
    mobileObjectPosition: "object-[58%_center] lg:object-center",
    desktopCorner: "top-right",
    loading: "eager",
  },
  {
    id: "evening",
    title: "Twilight & Fountains",
    narrative:
      "Twilight settles across Sector F as golden hour transitions to evening elegance. The dancing fountains awaken with warm illumination, and shoreline terraces reflect peaceful night waters.",
    image: "/images/lakeside/Caffe.jpg.jpeg",
    alt: "Evening Illuminated Promenade and Dancing Fountains",
    mobileObjectPosition: "object-[34%_center] lg:object-center",
    desktopCorner: "bottom-left",
    loading: "lazy",
  },
];

const DESKTOP_CORNER_STYLE: Record<
  TextCorner,
  { position: string; scrim: string }
> = {
  "top-right": {
    position: "top-0 right-0 pt-24 pr-8 sm:pr-12 lg:pr-16 pl-6",
    scrim:
      "radial-gradient(ellipse 68% 58% at 90% 10%, rgba(8, 26, 26, 0.82) 0%, rgba(13, 40, 40, 0.48) 48%, rgba(8, 26, 26, 0) 82%)",
  },
  "bottom-right": {
    position: "bottom-0 right-0 pb-10 sm:pb-12 lg:pb-16 pr-8 sm:pr-12 lg:pr-16 pl-6",
    scrim:
      "radial-gradient(ellipse 68% 58% at 90% 92%, rgba(8, 26, 26, 0.86) 0%, rgba(13, 40, 40, 0.52) 48%, rgba(8, 26, 26, 0) 82%)",
  },
  "bottom-left": {
    position: "bottom-0 left-0 pb-8 sm:pb-10 lg:pb-12 pl-8 sm:pl-12 lg:pl-16 pr-6",
    scrim:
      "radial-gradient(ellipse 66% 46% at 14% 96%, rgba(8, 26, 26, 0.9) 0%, rgba(13, 40, 40, 0.58) 50%, rgba(8, 26, 26, 0) 84%)",
  },
};

export default function LakesideDailyRhythm() {
  const containerRef = useRef<HTMLElement>(null);
  const desktopStageRef = useRef<HTMLDivElement>(null);
  const panelRefs = useRef<(HTMLDivElement | null)[]>([]);

  useEffect(() => {
    const stage = desktopStageRef.current;
    const panel2 = panelRefs.current[1];
    const panel3 = panelRefs.current[2];
    if (!stage || !panel2 || !panel3) return;

    const explicitReduced =
      typeof document !== "undefined" &&
      document.documentElement.dataset.reducedMotion === "true";

    const ctx = gsap.context(() => {
      const mm = gsap.matchMedia();

      // Desktop (>= 1024px): Pinned 100dvh stage, total section scroll height ~300vh
      mm.add("(min-width: 1024px)", () => {
        if (explicitReduced) {
          gsap.set([panel2, panel3], { yPercent: 0 });
          return;
        }

        // Panel 2 and 3 start at yPercent: 100 (below view)
        gsap.set(panel2, { yPercent: 100 });
        gsap.set(panel3, { yPercent: 100 });

        // ScrollTrigger pins stage for 200% scroll distance (200vh).
        // Combined with the 100dvh stage height, this creates exactly ~300vh total section scroll height.
        const tl = gsap.timeline({
          scrollTrigger: {
            trigger: stage,
            start: "top top",
            end: "+=200%",
            pin: true,
            pinSpacing: true,
            scrub: true,
            anticipatePin: 1,
            invalidateOnRefresh: true,
          },
        });

        // Panel 2 slides to 0 with ease: "none" over the first half
        tl.to(panel2, {
          yPercent: 0,
          ease: "none",
          duration: 1,
        });

        // Panel 3 slides to 0 with ease: "none" over the second half
        // Unpins as soon as panel 3 reaches 0
        tl.to(panel3, {
          yPercent: 0,
          ease: "none",
          duration: 1,
        });

        return () => {
          tl.kill();
        };
      });

      // Mobile (< 1024px): Normal stacked document flow, clear transforms
      mm.add("(max-width: 1023px)", () => {
        gsap.set([panel2, panel3], { clearProps: "all" });
      });
    }, containerRef);

    const timer = setTimeout(() => {
      ScrollTrigger.refresh();
    }, 250);

    return () => {
      clearTimeout(timer);
      ctx.revert();
    };
  }, []);

  return (
    <section
      id="daily-rhythm"
      ref={containerRef}
      className="relative w-full bg-[#081a1a] text-[#EDE5DA]"
      aria-label="Waterfront Rhythm"
    >
      {/* =================================================================== */}
      {/* DESKTOP (>= 1024px): Pinned 100dvh stage, stacked slide sequence    */}
      {/* =================================================================== */}
      <div
        ref={desktopStageRef}
        className="hidden lg:block relative w-full h-[100dvh] overflow-hidden bg-[#081a1a]"
      >
        {PHASES.map((phase, idx) => {
          const isFirst = idx === 0;
          const corner = DESKTOP_CORNER_STYLE[phase.desktopCorner];

          return (
            <div
              key={phase.id}
              ref={(el) => {
                panelRefs.current[idx] = el;
              }}
              className={`absolute inset-0 w-full h-full overflow-hidden ${
                isFirst ? "" : "will-change-transform"
              }`}
              style={{ zIndex: idx + 1 }}
            >
              <Image
                src={phase.image}
                alt={phase.alt}
                fill
                priority={Boolean(phase.priority)}
                loading={phase.priority ? undefined : phase.loading}
                sizes="100vw"
                className="object-cover object-center"
              />

              {/* Section Heading on Panel 1: Top-Right corner, left-aligned text */}
              {isFirst && (
                <>
                  <div
                    className="absolute inset-0 pointer-events-none z-[1]"
                    style={{
                      background:
                        "radial-gradient(ellipse 68% 58% at 90% 10%, rgba(8, 26, 26, 0.82) 0%, rgba(13, 40, 40, 0.48) 48%, rgba(8, 26, 26, 0) 82%)",
                    }}
                  />
                  <div className="absolute top-0 right-0 pt-24 pr-8 sm:pr-12 lg:pr-16 pl-6 max-w-lg z-10 text-left space-y-2.5">
                    <h2 className="type-section font-serif-heading font-luxia-display text-3xl sm:text-4xl lg:text-5xl text-[#EDE5DA] tracking-tight leading-[1.08] drop-shadow-[0_2px_14px_rgba(8,26,26,0.8)]">
                      The Rhythm of the <br />
                      <span className="type-display-accent font-normal text-sand-gradient">
                        Waterfront
                      </span>
                    </h2>
                    <p className="font-sans-body text-xs sm:text-sm lg:text-base text-[#EDE5DA]/90 font-light leading-relaxed drop-shadow-[0_2px_10px_rgba(8,26,26,0.9)]">
                      From morning stillness to illuminated evening waters, experience a landscape that shifts gracefully throughout the day.
                    </p>
                  </div>
                </>
              )}

              {/* Soft Localized Corner Scrim behind the Phase Text */}
              <div
                className="absolute inset-0 pointer-events-none z-[2]"
                style={{ background: corner.scrim }}
              />

              {/* Phase Title & Narrative: Left-aligned, positioned away from focal area */}
              <div
                className={`absolute ${corner.position} max-w-lg z-10 text-left space-y-2.5`}
              >
                <h3 className="font-serif-heading font-luxia-display text-2xl sm:text-3xl lg:text-4xl text-[#EDE5DA] leading-tight tracking-tight drop-shadow-[0_2px_14px_rgba(8,26,26,0.85)]">
                  {phase.title}
                </h3>
                <p className="font-sans-body text-xs sm:text-sm lg:text-[15px] text-[#EDE5DA]/90 font-light leading-relaxed drop-shadow-[0_2px_10px_rgba(8,26,26,0.9)]">
                  {phase.narrative}
                </p>
              </div>
            </div>
          );
        })}
      </div>

      {/* =================================================================== */}
      {/* MOBILE (< 1024px): Three full-height (100svh) panels in normal flow */}
      {/* =================================================================== */}
      <div className="lg:hidden w-full bg-[#081a1a]">
        {PHASES.map((phase, idx) => {
          const isFirst = idx === 0;

          return (
            <div
              key={phase.id}
              className="relative w-full h-[100svh] overflow-hidden"
            >
              <Image
                src={phase.image}
                alt={phase.alt}
                fill
                priority={isFirst}
                sizes="100vw"
                className={`object-cover ${phase.mobileObjectPosition}`}
              />

              {/* Panel 1 Header: Section Heading & Intro Text */}
              {isFirst && (
                <>
                  <div
                    className="absolute top-0 inset-x-0 h-64 pointer-events-none z-[1]"
                    style={{
                      background:
                        "linear-gradient(to bottom, rgba(8, 26, 26, 0.85) 0%, rgba(8, 26, 26, 0.45) 60%, rgba(8, 26, 26, 0) 100%)",
                    }}
                  />
                  <div className="absolute top-0 left-0 pt-20 px-6 max-w-xl z-10 text-left space-y-2.5">
                    <h2 className="type-section font-serif-heading font-luxia-display text-2xl sm:text-4xl text-[#EDE5DA] tracking-tight leading-[1.08] drop-shadow-[0_2px_12px_rgba(8,26,26,0.8)]">
                      The Rhythm of the <br />
                      <span className="type-display-accent font-normal text-sand-gradient">
                        Waterfront
                      </span>
                    </h2>
                    <p className="font-sans-body text-xs sm:text-sm text-[#EDE5DA]/90 font-light leading-relaxed drop-shadow-[0_1px_10px_rgba(8,26,26,0.85)]">
                      From morning stillness to illuminated evening waters, experience a landscape that shifts gracefully throughout the day.
                    </p>
                  </div>
                </>
              )}

              {/* Bottom Gradient Scrim */}
              <div
                className="absolute inset-0 pointer-events-none z-[2]"
                style={{
                  background:
                    "linear-gradient(to top, rgba(8, 26, 26, 0.88) 0%, rgba(21, 61, 61, 0.48) 38%, rgba(21, 61, 61, 0) 72%)",
                }}
              />

              {/* Title & Description: Bottom-Left, left-aligned */}
              <div className="absolute bottom-0 left-0 p-6 max-w-xl z-10 text-left space-y-2">
                <h3 className="font-serif-heading font-luxia-display text-2xl sm:text-3xl text-[#EDE5DA] leading-tight tracking-tight drop-shadow-[0_2px_12px_rgba(8,26,26,0.85)]">
                  {phase.title}
                </h3>
                <p className="font-sans-body text-xs sm:text-sm text-[#EDE5DA]/90 font-light leading-relaxed drop-shadow-[0_1px_10px_rgba(8,26,26,0.85)]">
                  {phase.narrative}
                </p>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
