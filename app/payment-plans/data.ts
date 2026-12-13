export type UnitCategory =
  | "General"
  | "Lake View"
  | "Park View"
  | "Corner"
  | "Lake View + Corner"
  | "Park View + Corner"
  | "Boulevard"
  | "Boulevard + Corner"
  | "Food Court";

export interface PaymentPlanUnit {
  unit: string;
  sizeSqFt: number;
  ratePerSqFt: number | "Lump Sum";
  category: UnitCategory;
  price: number;
  downPayment: number;
  monthlyInstallment: number;
  isCorner: boolean;
  /** Optional designation printed on floor plan (e.g. Signature Residence) */
  note?: string;
}

export interface PaymentPlanFloorGroup {
  id: string;
  tabLabel: string;
  title: string;
  subtitle: string;
  kind: "commercial" | "residential";
  rateSummary: string;
  floorPlanSrc: string;
  floorPlanAlt: string;
  cornerNote: string;
  units: PaymentPlanUnit[];
}

export const PAYMENT_PLAN_META = {
  planName: "Installment Plan — Nov 26",
  downPaymentPercent: 20,
  installmentMonths: 48,
  cornerPremiumPercent: 10,
  cornerNote: "10% additional charge applies on Corner category units.",
  pdfUrl: "/orion-one-payment-plan.pdf",
  whatsappNumber: "92030166633",
};

export function formatPKR(amount: number): string {
  return Math.round(amount).toLocaleString("en-PK");
}

export function formatRate(rate: number | "Lump Sum"): string {
  return rate === "Lump Sum" ? "Lump Sum" : rate.toLocaleString("en-PK");
}

export const PAYMENT_PLAN_FLOORS: PaymentPlanFloorGroup[] = [
  {
    id: "ground-floor",
    tabLabel: "Ground Floor",
    title: "Ground Floor — Commercial",
    subtitle: "Double-Height Retail Shops & Waterfront Kiosks",
    kind: "commercial",
    rateSummary: "100,000 PKR / Sq. Ft. (Shops) · Lump Sum (Kiosks)",
    floorPlanSrc: "/images/payment-plan/ground-floor.webp",
    floorPlanAlt: "Orion One Ground Floor Commercial Floor Plan",
    cornerNote: "10% additional charge applies on Corner category units.",
    units: [
      { unit: "G-1", sizeSqFt: 171, ratePerSqFt: 100000, category: "General", price: 17100000, downPayment: 3420000, monthlyInstallment: 285000, isCorner: false },
      { unit: "G-2", sizeSqFt: 127, ratePerSqFt: 100000, category: "General", price: 12700000, downPayment: 2540000, monthlyInstallment: 211667, isCorner: false },
      { unit: "G-3", sizeSqFt: 127, ratePerSqFt: 100000, category: "General", price: 12700000, downPayment: 2540000, monthlyInstallment: 211667, isCorner: false },
      { unit: "G-4", sizeSqFt: 127, ratePerSqFt: 100000, category: "General", price: 12700000, downPayment: 2540000, monthlyInstallment: 211667, isCorner: false },
      { unit: "G-5", sizeSqFt: 412, ratePerSqFt: 100000, category: "Lake View", price: 41200000, downPayment: 8240000, monthlyInstallment: 686667, isCorner: false },
      { unit: "G-6", sizeSqFt: 393, ratePerSqFt: 100000, category: "Lake View", price: 39300000, downPayment: 7860000, monthlyInstallment: 655000, isCorner: false },
      { unit: "G-7", sizeSqFt: 700, ratePerSqFt: 100000, category: "Park View", price: 70000000, downPayment: 14000000, monthlyInstallment: 1166667, isCorner: false },
      { unit: "G-8", sizeSqFt: 550, ratePerSqFt: 100000, category: "Park View", price: 55000000, downPayment: 11000000, monthlyInstallment: 916667, isCorner: false },
      { unit: "G-9", sizeSqFt: 534, ratePerSqFt: 100000, category: "Park View", price: 53400000, downPayment: 10680000, monthlyInstallment: 890000, isCorner: false },
      { unit: "G-10", sizeSqFt: 350, ratePerSqFt: 100000, category: "Park View + Corner", price: 35000000, downPayment: 7000000, monthlyInstallment: 583333, isCorner: true },
      { unit: "G-11", sizeSqFt: 292, ratePerSqFt: 100000, category: "General", price: 29200000, downPayment: 5840000, monthlyInstallment: 486667, isCorner: false },
      { unit: "G-12", sizeSqFt: 441, ratePerSqFt: 100000, category: "General", price: 44100000, downPayment: 8820000, monthlyInstallment: 735000, isCorner: false },
      { unit: "G-13", sizeSqFt: 158, ratePerSqFt: 100000, category: "General", price: 15800000, downPayment: 3160000, monthlyInstallment: 263333, isCorner: false },
      { unit: "G-14", sizeSqFt: 120, ratePerSqFt: 100000, category: "General", price: 12000000, downPayment: 2400000, monthlyInstallment: 200000, isCorner: false },
      { unit: "G-15", sizeSqFt: 216, ratePerSqFt: 100000, category: "General", price: 21600000, downPayment: 4320000, monthlyInstallment: 360000, isCorner: false },
      { unit: "Kiosk 1", sizeSqFt: 141, ratePerSqFt: "Lump Sum", category: "Lake View", price: 25000000, downPayment: 5000000, monthlyInstallment: 416667, isCorner: false },
      { unit: "Kiosk 2", sizeSqFt: 115, ratePerSqFt: "Lump Sum", category: "Lake View", price: 20000000, downPayment: 4000000, monthlyInstallment: 333333, isCorner: false },
      { unit: "Kiosk 3", sizeSqFt: 147, ratePerSqFt: "Lump Sum", category: "Lake View", price: 22500000, downPayment: 4500000, monthlyInstallment: 375000, isCorner: false },
      { unit: "Kiosk 4", sizeSqFt: 192, ratePerSqFt: "Lump Sum", category: "Lake View", price: 25000000, downPayment: 5000000, monthlyInstallment: 416667, isCorner: false },
    ],
  },
  {
    id: "first-floor",
    tabLabel: "First Floor",
    title: "First Floor — Commercial",
    subtitle: "Boulevard Retail, Dining Terraces & Food Court",
    kind: "commercial",
    rateSummary: "70,000 – 75,000 PKR / Sq. Ft. · Lump Sum (Food Court)",
    floorPlanSrc: "/images/payment-plan/first-floor.webp",
    floorPlanAlt: "Orion One First Floor Commercial Floor Plan",
    cornerNote: "10% additional charge applies on Corner category units.",
    units: [
      { unit: "F-1", sizeSqFt: 356, ratePerSqFt: 70000, category: "Boulevard", price: 24920000, downPayment: 4984000, monthlyInstallment: 415333, isCorner: false },
      { unit: "F-2", sizeSqFt: 344, ratePerSqFt: 70000, category: "Boulevard", price: 24080000, downPayment: 4816000, monthlyInstallment: 401333, isCorner: false },
      { unit: "F-3", sizeSqFt: 431, ratePerSqFt: 70000, category: "Boulevard", price: 30170000, downPayment: 6034000, monthlyInstallment: 502833, isCorner: false },
      { unit: "F-4", sizeSqFt: 662, ratePerSqFt: 70000, category: "Boulevard + Corner", price: 46340000, downPayment: 9268000, monthlyInstallment: 772333, isCorner: true },
      { unit: "F-5", sizeSqFt: 617, ratePerSqFt: 70000, category: "Park View", price: 43190000, downPayment: 8638000, monthlyInstallment: 719833, isCorner: false },
      { unit: "F-6", sizeSqFt: 828, ratePerSqFt: 70000, category: "Park View", price: 57960000, downPayment: 11592000, monthlyInstallment: 966000, isCorner: false },
      { unit: "F-7", sizeSqFt: 507, ratePerSqFt: 70000, category: "Lake View", price: 35490000, downPayment: 7098000, monthlyInstallment: 591500, isCorner: false },
      { unit: "F-8", sizeSqFt: 268, ratePerSqFt: "Lump Sum", category: "Food Court", price: 25000000, downPayment: 5000000, monthlyInstallment: 416667, isCorner: false },
      { unit: "F-9", sizeSqFt: 216, ratePerSqFt: 75000, category: "Corner", price: 16200000, downPayment: 3240000, monthlyInstallment: 270000, isCorner: true },
      { unit: "F-10", sizeSqFt: 278, ratePerSqFt: 75000, category: "Corner", price: 20850000, downPayment: 4170000, monthlyInstallment: 347500, isCorner: true },
      { unit: "F-11", sizeSqFt: 278, ratePerSqFt: 75000, category: "General", price: 20850000, downPayment: 4170000, monthlyInstallment: 347500, isCorner: false },
      { unit: "Kiosk 1", sizeSqFt: 218, ratePerSqFt: "Lump Sum", category: "Food Court", price: 27000000, downPayment: 5400000, monthlyInstallment: 450000, isCorner: false },
      { unit: "Kiosk 2", sizeSqFt: 198, ratePerSqFt: "Lump Sum", category: "Food Court", price: 22500000, downPayment: 4500000, monthlyInstallment: 375000, isCorner: false },
      { unit: "Kiosk 3", sizeSqFt: 270, ratePerSqFt: "Lump Sum", category: "Food Court", price: 20000000, downPayment: 4000000, monthlyInstallment: 333333, isCorner: false },
      { unit: "Kiosk 4", sizeSqFt: 295, ratePerSqFt: "Lump Sum", category: "Food Court", price: 27500000, downPayment: 5500000, monthlyInstallment: 458333, isCorner: false },
    ],
  },
  {
    id: "third-floor",
    tabLabel: "3rd Floor · 1 Bed",
    title: "Third Floor — Residential",
    subtitle: "1 Bedroom Apartments",
    kind: "residential",
    rateSummary: "19,000 – 22,000 PKR / Sq. Ft.",
    floorPlanSrc: "/images/payment-plan/third-floor.webp",
    floorPlanAlt: "Orion One Third Floor 1 Bedroom Apartments Floor Plan",
    cornerNote: "10% additional charge applies on Corner category units.",
    units: [
      { unit: "301", sizeSqFt: 798, ratePerSqFt: 22000, category: "Lake View + Corner", price: 17556000, downPayment: 3511200, monthlyInstallment: 292600, isCorner: true },
      { unit: "302", sizeSqFt: 690, ratePerSqFt: 22000, category: "Lake View", price: 15180000, downPayment: 3036000, monthlyInstallment: 253000, isCorner: false },
      { unit: "303", sizeSqFt: 679, ratePerSqFt: 22000, category: "Lake View", price: 14938000, downPayment: 2987600, monthlyInstallment: 248967, isCorner: false },
      { unit: "304", sizeSqFt: 838, ratePerSqFt: 22000, category: "Lake View", price: 18436000, downPayment: 3687200, monthlyInstallment: 307267, isCorner: false },
      { unit: "305", sizeSqFt: 783, ratePerSqFt: 22000, category: "Lake View", price: 17226000, downPayment: 3445200, monthlyInstallment: 287100, isCorner: false },
      { unit: "306", sizeSqFt: 735, ratePerSqFt: 22000, category: "Lake View", price: 16170000, downPayment: 3234000, monthlyInstallment: 269500, isCorner: false },
      { unit: "307", sizeSqFt: 750, ratePerSqFt: 22000, category: "Lake View", price: 16500000, downPayment: 3300000, monthlyInstallment: 275000, isCorner: false },
      { unit: "308", sizeSqFt: 790, ratePerSqFt: 22000, category: "Lake View + Corner", price: 17380000, downPayment: 3476000, monthlyInstallment: 289667, isCorner: true },
      { unit: "309", sizeSqFt: 721, ratePerSqFt: 22000, category: "Park View + Corner", price: 15862000, downPayment: 3172400, monthlyInstallment: 264367, isCorner: true },
      { unit: "310", sizeSqFt: 584, ratePerSqFt: 19000, category: "General", price: 11096000, downPayment: 2219200, monthlyInstallment: 184933, isCorner: false },
      { unit: "311", sizeSqFt: 829, ratePerSqFt: 19000, category: "General", price: 15751000, downPayment: 3150200, monthlyInstallment: 262517, isCorner: false },
      { unit: "312", sizeSqFt: 631, ratePerSqFt: 19000, category: "General", price: 11989000, downPayment: 2397800, monthlyInstallment: 199817, isCorner: false },
      { unit: "313", sizeSqFt: 656, ratePerSqFt: 19000, category: "General", price: 12464000, downPayment: 2492800, monthlyInstallment: 207733, isCorner: false },
      { unit: "314", sizeSqFt: 646, ratePerSqFt: 19000, category: "General", price: 12274000, downPayment: 2454800, monthlyInstallment: 204567, isCorner: false },
      { unit: "315", sizeSqFt: 609, ratePerSqFt: 19000, category: "General", price: 11571000, downPayment: 2314200, monthlyInstallment: 192850, isCorner: false },
      { unit: "316", sizeSqFt: 581, ratePerSqFt: 19000, category: "General", price: 11039000, downPayment: 2207800, monthlyInstallment: 183983, isCorner: false },
      { unit: "317", sizeSqFt: 596, ratePerSqFt: 19000, category: "Corner", price: 11324000, downPayment: 2264800, monthlyInstallment: 188733, isCorner: true },
    ],
  },
  {
    id: "fourth-sixth-eighth-floor",
    tabLabel: "4th, 6th & 8th · 2 Bed",
    title: "4th, 6th & 8th Floor — Residential",
    subtitle: "2 Bedroom Apartments & Signature Residences",
    kind: "residential",
    rateSummary: "19,000 – 22,000 PKR / Sq. Ft.",
    floorPlanSrc: "/images/payment-plan/fourth-sixth-eighth-floor.webp",
    floorPlanAlt: "Orion One 4th, 6th and 8th Floor 2 Bedroom Apartments Floor Plan",
    cornerNote: "10% additional charge applies on Corner category units.",
    units: [
      { unit: "01", sizeSqFt: 1556, ratePerSqFt: 22000, category: "Lake View + Corner", price: 34232000, downPayment: 6846400, monthlyInstallment: 570533, isCorner: true },
      { unit: "02", sizeSqFt: 1433, ratePerSqFt: 22000, category: "Lake View", price: 31526000, downPayment: 6305200, monthlyInstallment: 525433, isCorner: false },
      { unit: "03", sizeSqFt: 1519, ratePerSqFt: 22000, category: "Lake View", price: 33418000, downPayment: 6683600, monthlyInstallment: 556967, isCorner: false },
      { unit: "04", sizeSqFt: 1716, ratePerSqFt: 22000, category: "Lake View + Corner", price: 37752000, downPayment: 7550400, monthlyInstallment: 629200, isCorner: true, note: "Signature Residence" },
      { unit: "05", sizeSqFt: 2205, ratePerSqFt: 22000, category: "Park View + Corner", price: 48510000, downPayment: 9702000, monthlyInstallment: 808500, isCorner: true, note: "Signature Residence" },
      { unit: "06", sizeSqFt: 1341, ratePerSqFt: 19000, category: "General", price: 25479000, downPayment: 5095800, monthlyInstallment: 424650, isCorner: false },
      { unit: "07", sizeSqFt: 1194, ratePerSqFt: 19000, category: "General", price: 22686000, downPayment: 4537200, monthlyInstallment: 378100, isCorner: false },
      { unit: "08", sizeSqFt: 1264, ratePerSqFt: 19000, category: "Corner", price: 24016000, downPayment: 4803200, monthlyInstallment: 400267, isCorner: true },
    ],
  },
  {
    id: "fifth-seventh-floor",
    tabLabel: "5th & 7th · 2 Bed",
    title: "5th & 7th Floor — Residential",
    subtitle: "2 Bedroom Apartments",
    kind: "residential",
    rateSummary: "19,000 – 22,000 PKR / Sq. Ft.",
    floorPlanSrc: "/images/payment-plan/fifth-seventh-floor.webp",
    floorPlanAlt: "Orion One 5th and 7th Floor 2 Bedroom Apartments Floor Plan",
    cornerNote: "10% additional charge applies on Corner category units.",
    units: [
      { unit: "01", sizeSqFt: 1556, ratePerSqFt: 22000, category: "Lake View + Corner", price: 34232000, downPayment: 6846400, monthlyInstallment: 570533, isCorner: true },
      { unit: "02", sizeSqFt: 1433, ratePerSqFt: 22000, category: "Lake View", price: 31526000, downPayment: 6305200, monthlyInstallment: 525433, isCorner: false },
      { unit: "03", sizeSqFt: 1519, ratePerSqFt: 22000, category: "Lake View", price: 33418000, downPayment: 6683600, monthlyInstallment: 556967, isCorner: false },
      { unit: "04", sizeSqFt: 1865, ratePerSqFt: 22000, category: "Lake View + Corner", price: 41030000, downPayment: 8206000, monthlyInstallment: 683833, isCorner: true },
      { unit: "05", sizeSqFt: 2205, ratePerSqFt: 22000, category: "Park View + Corner", price: 48510000, downPayment: 9702000, monthlyInstallment: 808500, isCorner: true },
      { unit: "06", sizeSqFt: 1341, ratePerSqFt: 19000, category: "General", price: 25479000, downPayment: 5095800, monthlyInstallment: 424650, isCorner: false },
      { unit: "07", sizeSqFt: 1194, ratePerSqFt: 19000, category: "General", price: 22686000, downPayment: 4537200, monthlyInstallment: 378100, isCorner: false },
      { unit: "08", sizeSqFt: 1264, ratePerSqFt: 19000, category: "Corner", price: 24016000, downPayment: 4803200, monthlyInstallment: 400267, isCorner: true },
    ],
  },
  {
    id: "tenth-to-fifteenth-floor",
    tabLabel: "10th – 15th · 3 Bed",
    title: "10th to 15th Floor — Residential",
    subtitle: "3 Bedroom Apartments",
    kind: "residential",
    rateSummary: "21,000 – 25,000 PKR / Sq. Ft.",
    floorPlanSrc: "/images/payment-plan/tenth-to-fifteenth-floor.webp",
    floorPlanAlt: "Orion One 10th to 15th Floor 3 Bedroom Apartments Floor Plan",
    cornerNote: "10% additional charge applies on Corner category units.",
    units: [
      { unit: "01", sizeSqFt: 2525, ratePerSqFt: 25000, category: "Lake View + Corner", price: 63125000, downPayment: 12625000, monthlyInstallment: 1052083, isCorner: true },
      { unit: "02", sizeSqFt: 2706, ratePerSqFt: 25000, category: "Lake View + Corner", price: 67650000, downPayment: 13530000, monthlyInstallment: 1127500, isCorner: true },
      { unit: "03", sizeSqFt: 2700, ratePerSqFt: 25000, category: "Park View + Corner", price: 67500000, downPayment: 13500000, monthlyInstallment: 1125000, isCorner: true },
      { unit: "04", sizeSqFt: 2321, ratePerSqFt: 21000, category: "Corner", price: 48741000, downPayment: 9748200, monthlyInstallment: 812350, isCorner: true },
    ],
  },
];
