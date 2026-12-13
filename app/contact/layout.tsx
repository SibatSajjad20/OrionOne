import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Contact Us | SP Builders — Luxury Real Estate & Landmark Developments",
  description:
    "Get in touch with SP Builders. Discover Orion One in Sector F, DHA Phase III, Islamabad. Reach our executive concierge desk at Lakeview Commercial, Sector F, DHA Phase III, Islamabad.",
  keywords: [
    "SP Builders Contact",
    "Orion One Contact",
    "DHA Phase III Islamabad Real Estate",
    "Orion One Sector F DHA Phase 3",
    "Prestige Lakefront Living",
  ],
  alternates: {
    canonical: "/contact",
  },
};

export default function ContactLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
