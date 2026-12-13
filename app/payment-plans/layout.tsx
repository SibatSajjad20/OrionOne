import type { Metadata } from "next";

export const metadata: Metadata = {
  title:
    "Payment Plans | Orion One — 48-Month Installment Schedule (DHA Phase III)",
  description:
    "Explore the official Orion One payment plans and floor plans in DHA Phase III, Islamabad. 20% down payment and 48 monthly installments across Ground & First Floor commercial and 1, 2 & 3 bedroom residences.",
  keywords: [
    "Orion One Payment Plan",
    "Orion One Installment Plan",
    "DHA Phase III Islamabad Apartments Payment Plan",
    "Orion One Floor Plans",
    "SP Builders Payment Plan",
    "Commercial Shops Installment Plan Islamabad",
  ],
  alternates: {
    canonical: "/payment-plans",
  },
  openGraph: {
    title: "Payment Plans | Orion One — DHA Phase III, Islamabad",
    description:
      "20% down payment and 48 monthly installments across commercial retail, 1-bedroom, 2-bedroom, and 3-bedroom lakefront residences.",
    url: "https://orionone.com.pk/payment-plans",
    images: ["/images/hero-lakefront.jpg"],
  },
};

export default function PaymentPlansLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
