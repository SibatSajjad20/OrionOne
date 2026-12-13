import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Blogs & Events | Orion One — DHA Phase III, Islamabad",
  description:
    "Read the latest updates, architectural perspectives, private showcases, and waterfront events from Orion One and SP Builders.",
  keywords: [
    "Orion One Blogs & Events",
    "SP Builders News",
    "Islamabad Real Estate Insights",
    "Lakefront Living Journal",
    "Orion One Events",
  ],
  alternates: {
    canonical: "/blogs",
  },
};

export default function BlogsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
