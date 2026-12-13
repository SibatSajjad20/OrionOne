"use client";

import { useEffect, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/all";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import InquiryDrawer from "@/components/InquiryDrawer";
import PaymentPlansHero from "@/components/payment-plans/PaymentPlansHero";
import PaymentPlanExplorer from "@/components/payment-plans/PaymentPlanExplorer";
import PaymentPlansCtaBanner from "@/components/payment-plans/PaymentPlansCtaBanner";

if (typeof window !== "undefined") {
  gsap.registerPlugin(ScrollTrigger);
}

export default function PaymentPlansPage() {
  const [isInquiryOpen, setIsInquiryOpen] = useState(false);
  const [selectedUnitLabel, setSelectedUnitLabel] = useState<string | null>(
    null
  );
  const [defaultInterest, setDefaultInterest] = useState<string>("Residences");

  useEffect(() => {
    const timer = setTimeout(() => {
      ScrollTrigger.refresh();
    }, 400);

    return () => clearTimeout(timer);
  }, []);

  const handleOpenGeneralInquiry = () => {
    setSelectedUnitLabel(null);
    setDefaultInterest("Residences");
    setIsInquiryOpen(true);
  };

  const handleInquireUnit = (unitLabel: string, interest: string) => {
    setSelectedUnitLabel(unitLabel);
    setDefaultInterest(interest);
    setIsInquiryOpen(true);
  };

  return (
    <div className="relative min-h-screen bg-[#153D3D] text-[#EDE5DA] overflow-x-clip selection:bg-[#62AA9E] selection:text-[#153D3D]">
      <Header onOpenInquiry={handleOpenGeneralInquiry} />

      <main className="relative">
        <PaymentPlansHero onOpenInquiry={handleOpenGeneralInquiry} />

        <PaymentPlanExplorer onInquireUnit={handleInquireUnit} />

        <PaymentPlansCtaBanner onOpenInquiry={handleOpenGeneralInquiry} />
      </main>

      <Footer />

      <InquiryDrawer
        isOpen={isInquiryOpen}
        onClose={() => setIsInquiryOpen(false)}
        defaultInterest={defaultInterest}
        selectedUnitLabel={selectedUnitLabel}
      />
    </div>
  );
}
