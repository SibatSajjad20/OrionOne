"use client";

import { useEffect, useLayoutEffect, useRef } from "react";
import Image from "next/image";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/all";
import { ArrowDown } from "lucide-react";
import { scrollToY } from "@/lib/scrollTo";

const useIsomorphicLayoutEffect =
  typeof window !== "undefined" ? useLayoutEffect : useEffect;

if (typeof window !== "undefined") {
  gsap.registerPlugin(ScrollTrigger);
}

interface DestinationPillar {
  id: string;
  title: string;
  image: string;
  alt: string;
}

const DESTINATION_PILLARS: DestinationPillar[] = [
  {
    id: "residences",
    title: "Lakeside Residences",
    image: "/images/orion-one/lakefront-view.jpg",
    alt: "Thoughtfully planned residences at Orion One",
  },
  {
    id: "commercial",
    title: "Curated Commercial",
    image: "/images/orion-one/commercial-lobby.jpg",
    alt: "Curated commercial terraces and retail at Orion One",
  },
  {
    id: "wellness",
    title: "Restorative Wellness",
    image: "/images/gym.jpg",
    alt: "Wellness and recreation facilities at Orion One",
  },
];

interface OrionOneHeroOverviewProps {
  onOpenInquiry?: () => void;
}

export default function OrionOneHeroOverview({
  onOpenInquiry: _onOpenInquiry,
}: OrionOneHeroOverviewProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);

  // Hero Layer (Splits open as dual doors)
  const heroLayerRef = useRef<HTMLDivElement>(null);
  const heroLeftDoorRef = useRef<HTMLDivElement>(null);
  const heroRightDoorRef = useRef<HTMLDivElement>(null);
  const heroContentRef = useRef<HTMLDivElement>(null);

  // Transition Page 1: "MORE THAN AN ADDRESS" + one-liner subheading
  const addressLayerRef = useRef<HTMLDivElement>(null);
  const addressStatementRef = useRef<HTMLDivElement>(null);
  const addressGlowRef = useRef<HTMLDivElement>(null);

  // Transition Page 2: "A DESTINATION" + supporting one-liner
  const destinationLayerRef = useRef<HTMLDivElement>(null);
  const destinationStatementRef = useRef<HTMLDivElement>(null);
  const destinationGlowRef = useRef<HTMLDivElement>(null);

  // The 4 Full-Screen Slides (Slide in from right, heading on the right side)
  const slidesContainerRef = useRef<HTMLDivElement>(null);
  const slidesRef = useRef<(HTMLDivElement | null)[]>([]);
  const slideInnersRef = useRef<(HTMLDivElement | null)[]>([]);
  const slideShadesRef = useRef<(HTMLDivElement | null)[]>([]);

  // Split door video playback & sync refs
  const leftVideoRef = useRef<HTMLVideoElement>(null);
  const rightVideoRef = useRef<HTMLVideoElement>(null);

  // Auto-play and frame-sync the video across both doors
  useEffect(() => {
    const v1 = leftVideoRef.current;
    const v2 = rightVideoRef.current;

    if (v1) {
      v1.muted = true;
      v1.defaultMuted = true;
    }
    if (v2) {
      v2.muted = true;
      v2.defaultMuted = true;
    }

    const playVideos = () => {
      if (v1 && v1.paused) v1.play().catch(() => {});
      if (v2 && v2.paused) v2.play().catch(() => {});
    };

    playVideos();

    const syncVideos = () => {
      if (v1 && v2 && Math.abs(v1.currentTime - v2.currentTime) > 0.08) {
        v2.currentTime = v1.currentTime;
      }
    };

    if (v1) {
      v1.addEventListener("timeupdate", syncVideos);
    }

    return () => {
      if (v1) {
        v1.removeEventListener("timeupdate", syncVideos);
      }
    };
  }, []);

  useIsomorphicLayoutEffect(() => {
    const container = containerRef.current;
    const stage = stageRef.current;
    const heroLayer = heroLayerRef.current;
    const heroLeftDoor = heroLeftDoorRef.current;
    const heroRightDoor = heroRightDoorRef.current;
    const heroContent = heroContentRef.current;

    const addressLayer = addressLayerRef.current;
    const addressStatement = addressStatementRef.current;
    const addressGlow = addressGlowRef.current;

    const destinationLayer = destinationLayerRef.current;
    const destinationStatement = destinationStatementRef.current;
    const destinationGlow = destinationGlowRef.current;

    const slidesContainer = slidesContainerRef.current;

    if (
      !container ||
      !stage ||
      !heroLayer ||
      !heroLeftDoor ||
      !heroRightDoor ||
      !heroContent ||
      !addressLayer ||
      !addressStatement ||
      !addressGlow ||
      !destinationLayer ||
      !destinationStatement ||
      !destinationGlow ||
      !slidesContainer
    ) {
      return;
    }

    const slides = slidesRef.current.filter(Boolean) as HTMLDivElement[];
    const slideInners = slideInnersRef.current.filter(Boolean) as HTMLDivElement[];
    const slideShades = slideShadesRef.current.filter(Boolean) as HTMLDivElement[];

    const ctx = gsap.context(() => {
      // 1. Initial State Setup
      gsap.set(heroLayer, { autoAlpha: 1, display: "block" });
      gsap.set(heroLeftDoor, { xPercent: 0 });
      gsap.set(heroRightDoor, { xPercent: 0 });
      gsap.set(heroContent, { autoAlpha: 1, scale: 1, y: 0 });

      gsap.set(addressLayer, { autoAlpha: 1, display: "flex" });
      gsap.set(addressStatement, {
        scale: 0.9,
        autoAlpha: 0,
        filter: "blur(12px)",
        y: 25,
      });
      gsap.set(addressGlow, { scale: 0.6, opacity: 0 });

      gsap.set(destinationLayer, {
        yPercent: 100,
        autoAlpha: 1,
        display: "flex",
        pointerEvents: "none",
      });
      gsap.set(destinationStatement, {
        scale: 1,
        autoAlpha: 1,
        filter: "blur(0px)",
        y: 0,
      });
      gsap.set(destinationGlow, { scale: 1.2, opacity: 0.8 });

      // Slides container starts completely hidden so slides can never bleed through
      gsap.set(slidesContainer, { autoAlpha: 0 });
      slides.forEach((slide) => {
        gsap.set(slide, { xPercent: 100 });
      });

      const masterTl = gsap.timeline({
        scrollTrigger: {
          trigger: container,
          start: "top top",
          end: "+=520%",
          pin: stage,
          pinSpacing: true,
          scrub: 0.8,
          anticipatePin: 1,
          invalidateOnRefresh: true,
        },
      });

      masterTl.to({}, { duration: 0.3 });

      masterTl.addLabel("heroSplit", 0.3);

      masterTl.to(
        heroContent,
        {
          autoAlpha: 0,
          scale: 0.94,
          duration: 0.8,
          ease: "power2.inOut",
        },
        "heroSplit"
      );

      masterTl.to(
        heroLeftDoor,
        {
          xPercent: -105,
          duration: 1.5,
          ease: "power2.inOut",
        },
        "heroSplit+=0.1"
      );

      masterTl.to(
        heroRightDoor,
        {
          xPercent: 105,
          duration: 1.5,
          ease: "power2.inOut",
        },
        "heroSplit+=0.1"
      );

      masterTl.to(
        addressGlow,
        {
          scale: 1.2,
          opacity: 0.8,
          duration: 1.3,
          ease: "power2.out",
        },
        "heroSplit+=0.3"
      );

      masterTl.to(
        addressStatement,
        {
          scale: 1,
          autoAlpha: 1,
          filter: "blur(0px)",
          y: 0,
          duration: 1.3,
          ease: "power2.out",
        },
        "heroSplit+=0.3"
      );

      // Hide heroLayer completely once the doors finish splitting open so it never overlaps lower slides
      masterTl.to(
        heroLayer,
        {
          autoAlpha: 0,
          duration: 0.1,
        },
        "heroSplit+=1.5"
      );

      // Hold on "More Than An Address" so the user can read it
      masterTl.to({}, { duration: 0.8 });

      masterTl.addLabel("toDestination");

      masterTl.to(
        addressStatement,
        {
          scale: 0.94,
          autoAlpha: 0,
          filter: "blur(8px)",
          y: -40,
          duration: 1.2,
          ease: "power2.inOut",
        },
        "toDestination"
      );

      masterTl.to(
        addressGlow,
        {
          opacity: 0,
          duration: 1.0,
          ease: "power2.out",
        },
        "toDestination"
      );

      masterTl.to(
        destinationLayer,
        {
          yPercent: 0,
          duration: 1.5,
          ease: "power2.out",
          pointerEvents: "auto",
        },
        "toDestination"
      );

      // Hold on "A Destination" so the user can read it
      masterTl.to({}, { duration: 0.8 });

      for (let i = 0; i < slides.length; i++) {
        const label = `card_${i}`;
        masterTl.addLabel(label);

        if (i === 0) {
          // Reveal the slides container at card_0
          masterTl.set(slidesContainer, { autoAlpha: 1, pointerEvents: "auto" }, label);
        }

        masterTl.to(
          slides[i],
          {
            xPercent: 0,
            duration: 1.4,
            ease: "none",
          },
          label
        );

        if (i === 0) {
          masterTl.to(
            destinationStatement,
            {
              scale: 0.92,
              autoAlpha: 0,
              filter: "blur(8px)",
              duration: 1.2,
              ease: "none",
            },
            label
          );
          masterTl.to(
            destinationGlow,
            {
              opacity: 0,
              duration: 1.0,
              ease: "none",
            },
            label
          );
        } else {
          if (slideInners[i - 1]) {
            masterTl.to(
              slideInners[i - 1],
              {
                scale: 0.94,
                duration: 1.3,
                ease: "none",
              },
              label
            );
          }
          if (slideShades[i - 1]) {
            masterTl.to(
              slideShades[i - 1],
              {
                opacity: 0.55,
                duration: 1.3,
                ease: "none",
              },
              label
            );
          }
        }

        masterTl.to({}, { duration: i === slides.length - 1 ? 1.0 : 0.7 });
      }
    
    }, container);

    const refreshTimer = setTimeout(() => {
      ScrollTrigger.refresh();
    }, 400);

    return () => {
      clearTimeout(refreshTimer);
      ctx.revert();
    };
  }, []);

  const handleScrollDown = () => {
    if (containerRef.current) {
      const offsetTop =
        containerRef.current.offsetTop + containerRef.current.offsetHeight * 0.18;
      scrollToY(offsetTop);
    }
  };

  return (
    <section ref={containerRef} className="relative w-full bg-[#153D3D]">
      {/* Stage: vertical document on mobile, pinned viewport on md+ */}
      <div
        ref={stageRef}
        className="relative w-full h-[100dvh] overflow-hidden bg-[#153D3D] text-[#EDE5DA]"
      >
        {/* ========================================================= */}
        {/* TOP LAYER: Hero with Seamless Split Doors                 */}
        {/* ========================================================= */}
        <div
          ref={heroLayerRef}
          className="absolute inset-0 z-50 overflow-hidden pointer-events-none"
        >
          {/* Left Door */}
          <div
            ref={heroLeftDoorRef}
            className="absolute top-0 bottom-0 left-0 w-[calc(50%+1px)] overflow-hidden will-change-transform z-10 bg-[#0a2222]"
          >
            <div className="absolute top-0 bottom-0 left-0 w-[200%] h-full">
              <video
                ref={leftVideoRef}
                key="/videos/scene_5_balcony_backup.mp4"
                src="/videos/scene_5_balcony_backup.mp4"
                autoPlay
                muted
                loop
                playsInline
                preload="metadata"
                poster="/images/orion-one/hero-balcony.jpg"
                className="w-full h-full object-cover object-center filter brightness-[0.88]"
              >
                <source src="/videos/scene_5_balcony_backup.mp4" type="video/mp4" />
              </video>
              <div className="absolute inset-0 bg-[#0a2222]/45" />
            </div>
          </div>

          {/* Right Door */}
          <div
            ref={heroRightDoorRef}
            className="absolute top-0 bottom-0 left-[50%] w-1/2 overflow-hidden will-change-transform z-10 bg-[#0a2222]"
          >
            <div className="absolute top-0 bottom-0 -left-full w-[200%] h-full">
              <video
                ref={rightVideoRef}
                key="/videos/scene_5_balcony_backup.mp4"
                src="/videos/scene_5_balcony_backup.mp4"
                autoPlay
                muted
                loop
                playsInline
                preload="metadata"
                poster="/images/orion-one/hero-balcony.jpg"
                className="w-full h-full object-cover object-center filter brightness-[0.88]"
              >
                <source src="/videos/scene_5_balcony_backup.mp4" type="video/mp4" />
              </video>
              <div className="absolute inset-0 bg-[#0a2222]/45" />
            </div>
          </div>

          {/* Hero Typography & CTA */}
          <div
            ref={heroContentRef}
            className="absolute inset-0 z-30 flex flex-col items-center justify-center text-center px-4 sm:px-8 pointer-events-auto will-change-transform pt-16"
          >
            <div className="max-w-4xl mx-auto space-y-6">
              <h1 className="type-display font-serif-heading font-luxia-display text-3xl sm:text-6xl md:text-7xl lg:text-8xl text-[#EDE5DA] leading-[1.06]">
                A New Horizon <br />
                <span className="type-display-accent font-normal text-sand-gradient">
                  of Luxury
                </span>
              </h1>

              <p className="font-serif-heading text-base sm:text-xl md:text-2xl text-[#EDE5DA] max-w-2xl mx-auto">
                Where architecture flows like water and every view inspires
              </p>

              <div className="pt-2">
                <p className="font-sans-body text-[11px] sm:text-xs tracking-[0.25em] text-[#62AA9E] uppercase font-semibold">
                  ORION ONE · DHA PHASE III · ISLAMABAD
                </p>
              </div>

              <div className="pt-4 flex items-center justify-center">
                <button
                  type="button"
                  onClick={handleScrollDown}
                  className="inline-flex items-center gap-2.5 text-[11px] font-bold uppercase tracking-[0.2em] bg-[#62AA9E] hover:bg-[#7ec1b6] text-[#0d2828] px-9 py-3.5 sm:py-4 rounded-full transition-all duration-300 shadow-xl hover:shadow-[#62AA9E]/25 hover:-translate-y-0.5 cursor-pointer"
                >
                  <span>Explore Orion One</span>
                  <ArrowDown className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Scroll Indicator */}
            <div className="absolute bottom-6 sm:bottom-8 left-1/2 -translate-x-1/2 flex flex-col items-center gap-2 text-[#EDE5DA]/50 pointer-events-none">
              <div className="w-4 h-7 rounded-full border border-[#EDE5DA]/30 flex items-start justify-center p-1">
                <div className="w-1 h-1.5 rounded-full bg-[#62AA9E] animate-bounce" />
              </div>
            </div>
          </div>
        </div>

        {/* ========================================================= */}
        {/* UNDERNEATH LAYER 1: First Transition Page                 */}
        {/* ========================================================= */}
        <div
          ref={addressLayerRef}
          className="absolute inset-0 flex flex-col items-center justify-center px-4 sm:px-8 z-10 select-none bg-[#0a2222]"
        >
          <div
            ref={addressGlowRef}
            className="absolute w-[600px] sm:w-[900px] h-[350px] sm:h-[450px] bg-[#62AA9E]/15 rounded-full blur-[140px] pointer-events-none"
            aria-hidden="true"
          />

          <div
            ref={addressStatementRef}
            className="relative z-10 max-w-4xl text-center space-y-4 will-change-transform"
          >
            <h2 className="type-section font-serif-heading font-luxia-display text-2xl sm:text-5xl lg:text-7xl xl:text-8xl text-[#EDE5DA] leading-[1.06]">
              More Than an Address
            </h2>

            <p className="font-sans-body text-xs sm:text-sm md:text-base lg:text-lg text-[#C9BFB1] font-light max-w-2xl mx-auto leading-relaxed pt-1">
              A lakefront mixed-use development designed around architecture, nature, and everyday life.
            </p>
          </div>
        </div>

        {/* ========================================================= */}
        {/* UNDERNEATH LAYER 2: Second Transition Page                */}
        {/* ========================================================= */}
        <div
          ref={destinationLayerRef}
          className="absolute inset-0 flex flex-col items-center justify-center px-4 sm:px-8 z-20 select-none bg-[#0a2222] will-change-transform shadow-[0_-25px_60px_rgba(0,0,0,0.6)] overflow-hidden"
        >
          {/* Background Image */}
          <Image
            src="/images/lakeview-commercial.jpg"
            alt="Lakeview Commercial"
            fill
            sizes="100vw"
            className="object-cover object-[50%_65%] pointer-events-none"
          />

          {/* Atmospheric Dark Overlay to ensure readability and match aesthetic */}
          <div className="absolute inset-0 bg-[#0a2222]/70 pointer-events-none" />

          <div
            ref={destinationGlowRef}
            className="absolute w-[600px] sm:w-[900px] h-[350px] sm:h-[450px] bg-[#62AA9E]/15 rounded-full blur-[140px] pointer-events-none"
            aria-hidden="true"
          />

          <div
            ref={destinationStatementRef}
            className="relative z-10 max-w-4xl text-center space-y-4 will-change-transform"
          >
            <h2 className="type-section font-serif-heading font-luxia-display text-2xl sm:text-5xl lg:text-7xl xl:text-8xl leading-[1.06]">
              <span className="type-display-accent font-normal text-sand-gradient">
                A Destination
              </span>
            </h2>

            <p className="font-sans-body text-xs sm:text-sm md:text-base lg:text-lg text-[#C9BFB1] font-light max-w-2xl mx-auto leading-relaxed pt-1">
              Where the calm of the waterfront meets the convenience of contemporary urban living.
            </p>
          </div>
        </div>

        {/* ========================================================= */}
        {/* THE 4 FULL-SCREEN SLIDES (Wrapped in dedicated container) */}
        {/* ========================================================= */}
        <div
          ref={slidesContainerRef}
          className="absolute inset-0 z-30 pointer-events-none"
        >
          {DESTINATION_PILLARS.map((pillar, idx) => (
            <div
              key={pillar.id}
              ref={(el) => {
                slidesRef.current[idx] = el;
              }}
              className="absolute inset-0 w-full h-full overflow-hidden will-change-transform bg-[#081a1a]"
              style={{ zIndex: 30 + idx }}
            >
              <div
                ref={(el) => {
                  slideInnersRef.current[idx] = el;
                }}
                className="relative w-full h-full will-change-transform"
              >
                <Image
                  src={pillar.image}
                  alt={pillar.alt}
                  fill
                  priority={idx === 0}
                  sizes="100vw"
                  className="object-cover object-center"
                />

                <div
                  ref={(el) => {
                    slideShadesRef.current[idx] = el;
                  }}
                  className="absolute inset-0 bg-[#081a1a] opacity-0 pointer-events-none z-[4]"
                />

                <div className="absolute top-0 inset-x-0 h-40 sm:h-52 bg-gradient-to-b from-[#081a1a]/85 via-[#081a1a]/30 to-transparent pointer-events-none z-[3]" />
                <div className="absolute inset-0 bg-gradient-to-t from-[#081a1a]/95 via-[#081a1a]/45 via-40% to-transparent pointer-events-none z-[3]" />
                <div className="absolute inset-0 bg-gradient-to-l from-[#081a1a]/85 via-[#081a1a]/25 to-transparent pointer-events-none z-[3]" />

                <div className="absolute right-6 sm:right-12 lg:right-16 xl:right-24 bottom-10 sm:bottom-16 lg:bottom-20 z-20 pointer-events-none select-none max-w-xl text-right">
                  <h3 className="type-section font-serif-heading font-luxia-display text-2xl sm:text-5xl md:text-7xl lg:text-8xl text-[#EDE5DA] pr-2">
                    {pillar.title}
                  </h3>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
