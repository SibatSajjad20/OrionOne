"use client";

import { forwardRef } from "react";
import Image from "next/image";

interface LoadingScreenProps {
  progress: number;
  className?: string;
}

const LoadingScreen = forwardRef<HTMLDivElement, LoadingScreenProps>(
  ({ progress, className = "" }, ref) => {
    const clamped = Math.max(0, Math.min(100, Math.round(progress)));

    return (
      <div
        ref={ref}
        data-orion-preloader="true"
        className={`fixed inset-0 z-[90] flex flex-col items-center justify-center select-none pointer-events-auto touch-none bg-[#153D3D] ${className}`}
        style={{
          background:
            "radial-gradient(circle at 50% 42%, #1c4e4e 0%, #153D3D 52%, #081a1a 100%)",
        }}
        role="status"
        aria-live="polite"
        aria-label={`Loading Orion One ${clamped}%`}
      >
        <div className="relative h-12 w-44 sm:h-14 sm:w-52">
          <Image
            src="/orion-logo-white.png"
            alt="Orion One by SP Builders"
            fill
            sizes="208px"
            className="object-contain object-center"
            priority
          />
        </div>

        <div className="mt-8 flex w-[min(18rem,72vw)] flex-col items-center text-center">
          <span className="font-luxia-display text-[13px] sm:text-sm tracking-[0.34em] text-[#EDE5DA] uppercase">
            Orion One
          </span>
          <span className="mt-2 font-serif text-sm text-[#EDE5DA]/80">
            Where the Lake Meets Living
          </span>

          <div className="mt-7 h-[2px] w-full overflow-hidden rounded-full bg-[#EDE5DA]/15">
            <div
              className="h-full origin-left rounded-full bg-[#62AA9E] transition-transform duration-200 ease-out"
              style={{ transform: `scaleX(${clamped / 100})` }}
            />
          </div>

          <div className="mt-3 flex items-center gap-2.5 font-sans-body text-[10px] sm:text-[11px] tracking-[0.32em] text-[#62AA9E] uppercase font-medium">
            <span>Loading</span>
            <span className="text-[#EDE5DA]/30 text-[8px]">•</span>
            <span className="tabular-nums text-[#EDE5DA]">{clamped}%</span>
          </div>
        </div>
      </div>
    );
  }
);

LoadingScreen.displayName = "LoadingScreen";

export default LoadingScreen;
