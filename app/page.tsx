"use client";

import { useEffect, useState } from "react";
import { preload } from "react-dom";
import dynamic from "next/dynamic";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/all";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import CinematicCanvas from "@/components/CinematicCanvas";

const InquiryDrawer = dynamic(() => import("@/components/InquiryDrawer"), {
  ssr: false,
});

if (typeof window !== "undefined") {
  gsap.registerPlugin(ScrollTrigger);
}

export default function Home() {
  preload("/images/hero-original-poster-1280.webp", {
    as: "image",
    fetchPriority: "high",
    imageSrcSet:
      "/images/hero-original-poster-720.webp 720w, /images/hero-original-poster-1280.webp 1280w, /hero-original-poster.webp 1920w",
    imageSizes: "100vw",
  });
  const [isInquiryOpen, setIsInquiryOpen] = useState(false);

  useEffect(() => {
    // Refresh GSAP ScrollTrigger calculations after initial layout mount
    const timer = setTimeout(() => {
      ScrollTrigger.refresh();
    }, 500);

    return () => clearTimeout(timer);
  }, []);

  return (
    <div className="relative min-h-screen bg-[#153D3D] text-[#EDE5DA] overflow-x-clip selection:bg-[#62AA9E] selection:text-[#153D3D]">
      {/* Universal Fixed Header */}
      <Header onOpenInquiry={() => setIsInquiryOpen(true)} />

      {/* Unified 7-Stage Cinematic Canvas Scrubber */}
      <main className="relative min-h-screen min-h-[100dvh] bg-[#153D3D]">
        <CinematicCanvas onOpenInquiry={() => setIsInquiryOpen(true)} />
      </main>

      {/* Grounded Brand Guidelines Footer */}
      <Footer />

      {/* Private Tour / Concierge Slide-over Drawer */}
      <InquiryDrawer
        isOpen={isInquiryOpen}
        onClose={() => setIsInquiryOpen(false)}
      />
    </div>
  );
}
