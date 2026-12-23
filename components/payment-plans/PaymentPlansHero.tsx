"use client";

import { useEffect, useRef } from "react";
import Image from "next/image";
import gsap from "gsap";
import { ArrowUpRight, FileDown } from "lucide-react";
import { PAYMENT_PLAN_META } from "@/app/payment-plans/data";

interface PaymentPlansHeroProps {
  onOpenInquiry: () => void;
}

export default function PaymentPlansHero({
  onOpenInquiry,
}: PaymentPlansHeroProps) {
  const containerRef = useRef<HTMLElement>(null);
  const copyRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = containerRef.current;
    const copy = copyRef.current;
    const frame = frameRef.current;
    if (!container || !copy || !frame) return;

    const ctx = gsap.context(() => {
      const tl = gsap.timeline({ defaults: { ease: "power3.out" } });

      tl.fromTo(
        copy,
        { opacity: 0, y: 28 },
        { opacity: 1, y: 0, duration: 0.9, clearProps: "all" }
      ).fromTo(
        frame,
        { opacity: 0, y: 32, scale: 0.98 },
        { opacity: 1, y: 0, scale: 1, duration: 1.0, clearProps: "all" },
        "-=0.7"
      );
    }, container);

    return () => ctx.revert();
  }, []);

  return (
    <section
      ref={containerRef}
      data-bg="moss"
      className="relative pt-28 sm:pt-36 lg:pt-40 pb-14 sm:pb-20 overflow-hidden"
    >
      {/* Subtle ambient radial vignette */}
      <div
        className="absolute top-0 left-1/2 -translate-x-1/2 w-[900px] h-[520px] bg-[#62AA9E]/8 rounded-full blur-[200px] pointer-events-none -z-10"
        aria-hidden="true"
      />

      <div className="max-w-[1400px] mx-auto px-4 sm:px-8 lg:px-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-16 items-center">
          {/* Left Column: Clean Display & Key Figures */}
          <div ref={copyRef} className="lg:col-span-7 space-y-8">
            <div className="space-y-5">
              <h1 className="type-display font-serif-heading font-luxia-display text-4xl sm:text-5xl md:text-6xl lg:text-[4.25rem] xl:text-[4.75rem] text-[#EDE5DA] tracking-tight leading-[1.06]">
                <span className="block">Payment Plans</span>
                <span className="type-display-accent block font-normal text-sand-gradient">
                  Built Around Clarity
                </span>
              </h1>

              <p className="font-sans-body text-sm sm:text-base lg:text-lg text-[#C9BFB1] font-light leading-relaxed max-w-xl">
                Acquire a lakefront residence or commercial space at Orion One
                through a transparent 48-month schedule with a 20% down payment.
              </p>
            </div>

            {/* Clean 3-Stat Ledger */}
            <div className="border-t border-[#EDE5DA]/15 pt-7 grid grid-cols-3 gap-6 sm:gap-10 max-w-xl">
              <div className="space-y-1">
                <div className="font-serif-heading text-3xl sm:text-4xl text-[#EDE5DA] tabular-nums leading-none">
                  20%
                </div>
                <div className="font-sans-body text-[11px] text-[#C9BFB1] font-light pt-1">
                  Down Payment
                </div>
              </div>

              <div className="space-y-1 border-l border-[#EDE5DA]/15 pl-6 sm:pl-10">
                <div className="font-serif-heading text-3xl sm:text-4xl text-[#EDE5DA] tabular-nums leading-none">
                  48
                </div>
                <div className="font-sans-body text-[11px] text-[#C9BFB1] font-light pt-1">
                  Monthly Installments
                </div>
              </div>

              <div className="space-y-1 border-l border-[#EDE5DA]/15 pl-6 sm:pl-10">
                <div className="font-serif-heading text-3xl sm:text-4xl text-[#EDE5DA] tabular-nums leading-none">
                  +10%
                </div>
                <div className="font-sans-body text-[11px] text-[#C9BFB1] font-light pt-1">
                  Corner Category
                </div>
              </div>
            </div>

            {/* Minimal Actions */}
            <div className="flex flex-wrap items-center gap-4 pt-1">
              <button
                type="button"
                onClick={onOpenInquiry}
                data-magnetic
                data-magnetic-strength="14"
                className="min-h-[46px] inline-flex items-center justify-center gap-2.5 text-[11px] font-bold uppercase tracking-[0.18em] bg-[#62AA9E] hover:bg-[#7ec1b6] text-[#081a1a] px-7 py-3 rounded-full transition-all duration-300 shadow-lg cursor-pointer"
              >
                <span>Book a Private Tour</span>
                <ArrowUpRight className="w-4 h-4 stroke-[2]" />
              </button>

              <a
                href={PAYMENT_PLAN_META.pdfUrl}
                target="_blank"
                rel="noopener noreferrer"
                download="Orion-One-Payment-Plan.pdf"
                className="min-h-[46px] inline-flex items-center justify-center gap-2 text-[11px] font-medium uppercase tracking-[0.16em] text-[#EDE5DA]/85 hover:text-[#62AA9E] px-3 py-2 transition-colors cursor-pointer"
              >
                <FileDown className="w-4 h-4 text-[#62AA9E] stroke-[1.75]" />
                <span>Download Official PDF</span>
              </a>
            </div>
          </div>

          {/* Right Column: Arched Architectural Frame (Zero Overlays) */}
          <div ref={frameRef} className="lg:col-span-5 relative">
            <div
              style={{ aspectRatio: "4 / 4.4" }}
              className="relative w-full overflow-hidden rounded-t-[240px] rounded-b-xl bg-[#0d2828] border border-[#EDE5DA]/15 shadow-2xl"
            >
              <Image
                src="/images/lakeside/Firefly 8k realistic architectural cgi rendered image of lake-front.png"
                alt="Orion One Lakefront Residences and Commercial Terraces Elevation"
                fill
                priority
                unoptimized
                sizes="(max-width: 1024px) 100vw, 40vw"
                className="object-cover object-left"
              />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
