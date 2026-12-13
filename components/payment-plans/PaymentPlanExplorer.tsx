"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/all";
import { ChevronDown, Maximize2, MessageCircle, X } from "lucide-react";
import {
  PAYMENT_PLAN_FLOORS,
  PAYMENT_PLAN_META,
  PaymentPlanFloorGroup,
  PaymentPlanUnit,
  formatPKR,
  formatRate,
} from "@/app/payment-plans/data";

if (typeof window !== "undefined") {
  gsap.registerPlugin(ScrollTrigger);
}

interface PaymentPlanExplorerProps {
  onInquireUnit: (unitLabel: string, interest: string) => void;
}

const INITIAL_VISIBLE_UNITS = 8;

function getAdjustedAmounts(
  unit: PaymentPlanUnit,
  includeCornerPremium: boolean
) {
  const multiplier =
    includeCornerPremium && unit.isCorner
      ? 1 + PAYMENT_PLAN_META.cornerPremiumPercent / 100
      : 1;

  if (multiplier === 1) {
    return {
      price: unit.price,
      downPayment: unit.downPayment,
      monthlyInstallment: unit.monthlyInstallment,
      balance: unit.price - unit.downPayment,
      hasCornerAdjustment: false,
    };
  }

  const price = Math.round(unit.price * multiplier);
  const downPayment = Math.round(
    (price * PAYMENT_PLAN_META.downPaymentPercent) / 100
  );
  const balance = price - downPayment;
  const monthlyInstallment = Math.round(
    balance / PAYMENT_PLAN_META.installmentMonths
  );

  return {
    price,
    downPayment,
    monthlyInstallment,
    balance,
    hasCornerAdjustment: true,
  };
}

function formatUnitHeading(floor: PaymentPlanFloorGroup, unitName: string) {
  if (floor.kind === "commercial") {
    return unitName.startsWith("Kiosk") ? unitName : `Shop ${unitName}`;
  }
  return `Apartment ${unitName}`;
}

export default function PaymentPlanExplorer({
  onInquireUnit,
}: PaymentPlanExplorerProps) {
  const [activeFloorId, setActiveFloorId] = useState<string>(
    PAYMENT_PLAN_FLOORS[0].id
  );
  const [selectedCategory, setSelectedCategory] = useState<string>("All");
  const [includeCornerPremium, setIncludeCornerPremium] = useState(false);
  const [expandedUnitId, setExpandedUnitId] = useState<string | null>(null);
  const [showAllUnits, setShowAllUnits] = useState(false);
  const [isPlanLightboxOpen, setIsPlanLightboxOpen] = useState(false);

  const sectionRef = useRef<HTMLElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);

  const activeFloor: PaymentPlanFloorGroup = useMemo(
    () =>
      PAYMENT_PLAN_FLOORS.find((f) => f.id === activeFloorId) ||
      PAYMENT_PLAN_FLOORS[0],
    [activeFloorId]
  );

  const categories = useMemo(() => {
    const distinct = Array.from(
      new Set(activeFloor.units.map((u) => u.category))
    );
    return ["All", ...distinct];
  }, [activeFloor]);

  const filteredUnits = useMemo(() => {
    if (selectedCategory === "All") return activeFloor.units;
    return activeFloor.units.filter((u) => u.category === selectedCategory);
  }, [activeFloor, selectedCategory]);

  const visibleUnits = useMemo(() => {
    if (showAllUnits || filteredUnits.length <= INITIAL_VISIBLE_UNITS) {
      return filteredUnits;
    }
    return filteredUnits.slice(0, INITIAL_VISIBLE_UNITS);
  }, [filteredUnits, showAllUnits]);

  const hasCornerUnitsOnFloor = useMemo(
    () => activeFloor.units.some((u) => u.isCorner),
    [activeFloor]
  );

  const handleFloorChange = (floorId: string) => {
    setActiveFloorId(floorId);
    setSelectedCategory("All");
    setExpandedUnitId(null);
    setShowAllUnits(false);
  };

  const handleToggleUnit = (unitId: string) => {
    setExpandedUnitId((prev) => (prev === unitId ? null : unitId));
  };

  useEffect(() => {
    const el = contentRef.current;
    if (!el) return;

    const ctx = gsap.context(() => {
      gsap.fromTo(
        el,
        { opacity: 0, y: 24 },
        {
          opacity: 1,
          y: 0,
          duration: 0.85,
          ease: "power3.out",
          clearProps: "all",
          scrollTrigger: {
            trigger: el,
            start: "top 92%",
            once: true,
          },
        }
      );
    }, sectionRef);

    return () => ctx.revert();
  }, []);

  // Preload all floor plan WebPs in the background for instant tab switching
  useEffect(() => {
    PAYMENT_PLAN_FLOORS.forEach((floor) => {
      const img = new window.Image();
      img.decoding = "async";
      img.src = floor.floorPlanSrc;
    });
  }, []);

  // Lock Lenis & body scroll when floor plan lightbox is open
  useEffect(() => {
    if (!isPlanLightboxOpen) return;

    const lenis = (
      window as unknown as { lenis?: { stop: () => void; start: () => void } }
    ).lenis;

    document.documentElement.classList.add("modal-lock");
    document.body.classList.add("modal-lock");
    if (lenis) lenis.stop();
    window.dispatchEvent(new CustomEvent("lenis:stop"));

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setIsPlanLightboxOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.documentElement.classList.remove("modal-lock");
      document.body.classList.remove("modal-lock");
      if (lenis) lenis.start();
      window.dispatchEvent(new CustomEvent("lenis:start"));
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isPlanLightboxOpen]);

  const defaultInterest =
    activeFloor.kind === "commercial" ? "Commercial" : "Residences";

  const buildUnitInquiryLabel = (unit: PaymentPlanUnit) =>
    `${activeFloor.tabLabel} — ${formatUnitHeading(
      activeFloor,
      unit.unit
    )} (${unit.sizeSqFt.toLocaleString("en-PK")} sq. ft., ${unit.category})`;

  return (
    <>
      <section
        id="schedule"
        ref={sectionRef}
        data-bg="moss"
        className="relative py-12 sm:py-20 pb-20 sm:pb-28 border-t border-[#EDE5DA]/12"
      >
        <div
          ref={contentRef}
          className="max-w-[1400px] mx-auto px-4 sm:px-8 lg:px-16 space-y-8"
        >
          {/* Header & Corner Toggle */}
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
            <div>
              <h2 className="type-section font-serif-heading font-luxia-display text-3xl sm:text-4xl lg:text-5xl text-[#EDE5DA] tracking-tight">
                Floor-by-Floor Schedule
              </h2>
              <p className="font-sans-body text-xs sm:text-sm text-[#C9BFB1] font-light mt-2">
                Select a floor level and expand any unit to view its 20%
                booking deposit and 48-month payment breakdown.
              </p>
            </div>

            {hasCornerUnitsOnFloor && (
              <button
                type="button"
                onClick={() => setIncludeCornerPremium((prev) => !prev)}
                className={`min-h-[38px] px-4 py-1.5 rounded-full text-[10.5px] font-sans-body uppercase tracking-[0.16em] border transition-colors self-start lg:self-auto cursor-pointer ${
                  includeCornerPremium
                    ? "bg-[#62AA9E]/18 border-[#62AA9E] text-[#EDE5DA] font-semibold"
                    : "border-[#EDE5DA]/20 text-[#C9BFB1] hover:border-[#EDE5DA]/40 hover:text-[#EDE5DA]"
                }`}
              >
                {includeCornerPremium
                  ? "+10% Corner Included"
                  : "Include +10% Corner"}
              </button>
            )}
          </div>

          {/* Clean Underline Floor Tabs */}
          <div
            role="tablist"
            aria-label="Orion One floor payment schedules"
            className="flex items-center gap-6 sm:gap-9 overflow-x-auto no-scrollbar border-b border-[#EDE5DA]/15"
          >
            {PAYMENT_PLAN_FLOORS.map((floor) => {
              const isSelected = floor.id === activeFloor.id;
              return (
                <button
                  key={floor.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => handleFloorChange(floor.id)}
                  className={`relative min-h-[46px] pb-3 pt-1 font-sans-body text-[11px] uppercase tracking-[0.16em] whitespace-nowrap transition-colors duration-200 cursor-pointer shrink-0 ${
                    isSelected
                      ? "text-[#EDE5DA] font-semibold"
                      : "text-[#C9BFB1]/80 hover:text-[#EDE5DA] font-medium"
                  }`}
                >
                  <span>{floor.tabLabel}</span>
                  {isSelected && (
                    <span
                      aria-hidden="true"
                      className="absolute bottom-0 left-0 right-0 h-[2px] bg-[#62AA9E]"
                    />
                  )}
                </button>
              );
            })}
          </div>

          {/* Clean 2-Column Layout: Floor Plan (Left) | Expandable Unit Ledger (Right) */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start pt-2">
            {/* Left Column: Floor Plan Frame */}
            <div className="lg:col-span-4 space-y-3">
              <div
                onClick={() => setIsPlanLightboxOpen(true)}
                style={{ aspectRatio: "13 / 18" }}
                className="group relative w-full overflow-hidden rounded-xl bg-[#0d2828]/80 border border-[#EDE5DA]/15 hover:border-[#62AA9E]/45 transition-colors cursor-zoom-in"
              >
                <Image
                  src={activeFloor.floorPlanSrc}
                  alt={activeFloor.floorPlanAlt}
                  fill
                  unoptimized
                  sizes="(max-width: 1024px) 92vw, 420px"
                  className="object-contain p-3 transition-transform duration-500 ease-out group-hover:scale-[1.015]"
                  priority
                />
              </div>

              <div className="flex items-center justify-between gap-3 pt-1">
                <div>
                  <p className="font-serif-heading text-base sm:text-lg text-[#EDE5DA]">
                    {activeFloor.title}
                  </p>
                  <p className="font-sans-body text-xs text-[#C9BFB1] font-light">
                    {activeFloor.subtitle}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setIsPlanLightboxOpen(true)}
                  className="min-h-[40px] inline-flex items-center gap-1.5 text-[10.5px] uppercase tracking-[0.16em] font-semibold text-[#62AA9E] hover:text-[#EDE5DA] transition-colors shrink-0 cursor-pointer"
                >
                  <Maximize2 className="w-3.5 h-3.5" />
                  <span>Full Plan</span>
                </button>
              </div>
            </div>

            {/* Right Column: Filter Pills + Expandable Unit Ledger */}
            <div className="lg:col-span-8 space-y-5">
              {/* Category Filter Pills */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  {categories.map((cat) => {
                    const isCatActive = selectedCategory === cat;
                    return (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => {
                          setSelectedCategory(cat);
                          setExpandedUnitId(null);
                          setShowAllUnits(false);
                        }}
                        className={`min-h-[36px] px-3.5 py-1 rounded-full text-[10.5px] font-sans-body tracking-[0.14em] uppercase transition-colors cursor-pointer ${
                          isCatActive
                            ? "bg-[#62AA9E] text-[#081a1a] font-semibold"
                            : "text-[#C9BFB1] border border-[#EDE5DA]/15 hover:border-[#EDE5DA]/35 hover:text-[#EDE5DA]"
                        }`}
                      >
                        {cat}
                      </button>
                    );
                  })}
                </div>

                <span className="font-sans-body text-[11px] text-[#C9BFB1] font-light tabular-nums">
                  {filteredUnits.length}{" "}
                  {filteredUnits.length === 1 ? "unit" : "units"}
                </span>
              </div>

              {/* Collapsible Unit Cards (Collapsed by Default) */}
              <div className="space-y-3">
                {visibleUnits.map((unit) => {
                  const isExpanded = expandedUnitId === unit.unit;
                  const amounts = getAdjustedAmounts(
                    unit,
                    includeCornerPremium
                  );
                  const unitTitle = formatUnitHeading(activeFloor, unit.unit);
                  const unitInquiryLabel = buildUnitInquiryLabel(unit);

                  return (
                    <div
                      key={unit.unit}
                      className={`rounded-xl border transition-colors duration-200 ${
                        isExpanded
                          ? "bg-[#0d2828]/80 border-[#62AA9E]/45"
                          : "bg-[#0d2828]/45 border-[#EDE5DA]/12 hover:border-[#EDE5DA]/30 hover:bg-[#0d2828]/65"
                      }`}
                    >
                      {/* Card Summary Header */}
                      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 sm:gap-6 px-4 sm:px-5 py-4">
                        <button
                          type="button"
                          aria-expanded={isExpanded}
                          onClick={() => handleToggleUnit(unit.unit)}
                          className="flex-1 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 sm:gap-8 text-left cursor-pointer group min-w-0"
                        >
                          {/* Unit Heading & Metadata */}
                          <div className="flex items-start justify-between gap-4 min-w-0">
                            <div className="space-y-1 min-w-0">
                              <div className="font-medium text-[15px] text-[#EDE5DA] group-hover:text-[#62AA9E] transition-colors">
                                {unitTitle}
                              </div>
                              <div className="text-xs text-[#C9BFB1] font-light tabular-nums">
                                {unit.sizeSqFt.toLocaleString("en-PK")} sq. ft.
                                {" · "}
                                {unit.category}
                                {unit.note ? ` · ${unit.note}` : ""}
                              </div>
                            </div>

                            <ChevronDown
                              className={`sm:hidden w-4 h-4 mt-1 shrink-0 text-[#62AA9E] transition-transform duration-300 ease-[cubic-bezier(0.25,1,0.5,1)] motion-reduce:transition-none ${
                                isExpanded ? "rotate-180" : "rotate-0"
                              }`}
                            />
                          </div>

                          {/* Price Summary (with breathing room from heading) */}
                          <div className="flex items-center justify-between sm:justify-end gap-6 sm:gap-8 pt-3 sm:pt-0 border-t border-[#EDE5DA]/10 sm:border-t-0 tabular-nums shrink-0">
                            <div className="sm:text-right space-y-1">
                              <span className="block font-sans-body text-[10px] uppercase tracking-[0.16em] text-[#C9BFB1]/80">
                                Total Price
                              </span>
                              <span className="block font-medium text-sm text-[#EDE5DA] whitespace-nowrap">
                                PKR {formatPKR(amounts.price)}
                              </span>
                            </div>

                            <div className="text-right space-y-1">
                              <span className="block font-sans-body text-[10px] uppercase tracking-[0.16em] text-[#62AA9E]/90">
                                Monthly (×48)
                              </span>
                              <span className="block font-semibold text-sm text-[#62AA9E] whitespace-nowrap">
                                PKR {formatPKR(amounts.monthlyInstallment)}
                              </span>
                            </div>
                          </div>
                        </button>

                        {/* Desktop Reserve + Toggle */}
                        <div className="hidden sm:flex items-center justify-end gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() =>
                              onInquireUnit(unitInquiryLabel, defaultInterest)
                            }
                            className="min-h-[34px] px-4 py-1 rounded-full border border-[#EDE5DA]/25 hover:border-[#62AA9E] hover:bg-[#62AA9E] text-[#EDE5DA] hover:text-[#081a1a] text-[10.5px] uppercase tracking-[0.15em] font-semibold transition-colors cursor-pointer"
                          >
                            Reserve
                          </button>

                          <button
                            type="button"
                            aria-expanded={isExpanded}
                            aria-label={`${
                              isExpanded ? "Collapse" : "Expand"
                            } ${unitTitle} payment details`}
                            onClick={() => handleToggleUnit(unit.unit)}
                            className="inline-flex items-center justify-center w-8 h-8 rounded-full text-[#C9BFB1] hover:text-[#62AA9E] transition-colors cursor-pointer"
                          >
                            <ChevronDown
                              className={`w-4 h-4 transition-transform duration-300 ease-[cubic-bezier(0.25,1,0.5,1)] motion-reduce:transition-none ${
                                isExpanded ? "rotate-180 text-[#62AA9E]" : ""
                              }`}
                            />
                          </button>
                        </div>
                      </div>

                      {/* Collapsible Breakdown Drawer (0px height when collapsed) */}
                      <div
                        aria-hidden={!isExpanded}
                        inert={!isExpanded ? true : undefined}
                        style={{
                          display: "grid",
                          gridTemplateRows: isExpanded ? "1fr" : "0fr",
                        }}
                        className={`transition-[grid-template-rows,opacity] duration-300 ease-[cubic-bezier(0.25,1,0.5,1)] motion-reduce:transition-none ${
                          isExpanded ? "opacity-100" : "opacity-0"
                        }`}
                      >
                        <div style={{ minHeight: 0, overflow: "hidden" }}>
                          <div className="px-4 sm:px-5 pb-4 pt-3.5 border-t border-[#EDE5DA]/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                            <div className="grid grid-cols-2 sm:flex sm:flex-wrap sm:items-start gap-4 sm:gap-x-8 sm:gap-y-3 tabular-nums flex-1">
                              <div>
                                <span className="font-sans-body text-[10px] uppercase tracking-[0.16em] text-[#C9BFB1] block">
                                  Rate
                                </span>
                                <span className="font-sans-body text-xs sm:text-[13px] text-[#EDE5DA] font-medium mt-0.5 block whitespace-nowrap">
                                  {unit.ratePerSqFt === "Lump Sum"
                                    ? "Lump Sum"
                                    : `PKR ${formatRate(
                                        unit.ratePerSqFt
                                      )} / sq. ft.`}
                                </span>
                              </div>

                              <div>
                                <span className="font-sans-body text-[10px] uppercase tracking-[0.16em] text-[#C9BFB1] block">
                                  Booking (20%)
                                </span>
                                <span className="font-serif-heading text-base sm:text-lg text-[#EDE5DA] mt-0.5 block whitespace-nowrap">
                                  PKR {formatPKR(amounts.downPayment)}
                                </span>
                              </div>

                              <div>
                                <span className="font-sans-body text-[10px] uppercase tracking-[0.16em] text-[#62AA9E] block">
                                  Monthly (×48)
                                </span>
                                <span className="font-serif-heading text-base sm:text-lg text-[#62AA9E] mt-0.5 block whitespace-nowrap">
                                  PKR {formatPKR(amounts.monthlyInstallment)}
                                </span>
                              </div>

                              <div>
                                <span className="font-sans-body text-[10px] uppercase tracking-[0.16em] text-[#C9BFB1] block">
                                  80% Balance
                                </span>
                                <span className="font-serif-heading text-base sm:text-lg text-[#EDE5DA] mt-0.5 block whitespace-nowrap">
                                  PKR {formatPKR(amounts.balance)}
                                </span>
                              </div>
                            </div>

                            <div className="flex items-center justify-between sm:justify-end gap-4 pt-2 sm:pt-0 border-t border-[#EDE5DA]/8 sm:border-t-0 shrink-0">
                              <button
                                type="button"
                                onClick={() =>
                                  onInquireUnit(
                                    unitInquiryLabel,
                                    defaultInterest
                                  )
                                }
                                className="sm:hidden min-h-[34px] px-4 py-1 rounded-full border border-[#EDE5DA]/25 hover:border-[#62AA9E] hover:bg-[#62AA9E] text-[#EDE5DA] hover:text-[#081a1a] text-[10.5px] uppercase tracking-[0.15em] font-semibold transition-colors cursor-pointer"
                              >
                                Reserve
                              </button>

                              <a
                                href={`https://wa.me/${
                                  PAYMENT_PLAN_META.whatsappNumber
                                }?text=${encodeURIComponent(
                                  `Hello, I would like to inquire about ${unitInquiryLabel} at Orion One.`
                                )}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1.5 text-[10.5px] font-sans-body uppercase tracking-[0.15em] text-[#62AA9E] hover:text-[#EDE5DA] transition-colors shrink-0"
                              >
                                <MessageCircle className="w-3.5 h-3.5" />
                                <span>WhatsApp</span>
                              </a>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Expand / Collapse + Quiet Footnote */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
                {filteredUnits.length > INITIAL_VISIBLE_UNITS ? (
                  <button
                    type="button"
                    onClick={() => setShowAllUnits((prev) => !prev)}
                    className="min-h-[40px] self-start text-[11px] font-sans-body uppercase tracking-[0.16em] font-semibold text-[#62AA9E] hover:text-[#EDE5DA] transition-colors cursor-pointer"
                  >
                    {showAllUnits
                      ? `Show First ${INITIAL_VISIBLE_UNITS} Units`
                      : `View All ${filteredUnits.length} Units`}
                  </button>
                ) : (
                  <span />
                )}

                <p className="font-sans-body text-xs text-[#C9BFB1]/85 font-light">
                  {activeFloor.cornerNote} All figures in PKR.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Full Floor Plan Lightbox Modal */}
      {isPlanLightboxOpen && (
        <div
          data-lenis-prevent="true"
          className="fixed inset-0 z-[100] bg-[#081a1a]/95 backdrop-blur-xl flex flex-col p-4 sm:p-8"
        >
          <div className="flex items-center justify-between pb-4 border-b border-[#EDE5DA]/15 shrink-0">
            <div>
              <h3 className="font-serif-heading text-xl sm:text-2xl text-[#EDE5DA]">
                {activeFloor.title}
              </h3>
              <p className="font-sans-body text-xs text-[#C9BFB1] font-light">
                {activeFloor.subtitle}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setIsPlanLightboxOpen(false)}
              className="p-2.5 rounded-full bg-[#153D3D] hover:bg-[#62AA9E] text-[#EDE5DA] hover:text-[#081a1a] border border-[#EDE5DA]/20 transition-colors cursor-pointer"
              aria-label="Close floor plan view"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="relative flex-1 w-full max-w-4xl mx-auto my-4">
            <Image
              src={activeFloor.floorPlanSrc}
              alt={activeFloor.floorPlanAlt}
              fill
              unoptimized
              sizes="100vw"
              className="object-contain"
              priority
            />
          </div>
        </div>
      )}
    </>
  );
}
