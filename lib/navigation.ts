export interface NavLinkItem {
  name: string;
  href: string;
  subtitle: string;
  match?: string[];
}

export const RESIDENCE_SUITES_MENU = [
  { name: "1 Bedroom Apartments", href: "/residence/1-bedroom" },
  { name: "2 Bedroom Apartments", href: "/residence/2-bedroom" },
  { name: "3 Bedroom Apartments", href: "/residence/3-bedroom" },
  { name: "Private Pool Residences", href: "/residence/private-pool" },
];

export const NAV_LINKS: NavLinkItem[] = [
  { name: "Home", href: "/", subtitle: "Lakefront Living" },
  { name: "Orion One", href: "/orion-one", subtitle: "The Destination" },
  {
    name: "Residences",
    href: "/residence",
    subtitle: "Curated Living",
    match: ["/residence", "/residences"],
  },
  { name: "Commercial", href: "/commercial", subtitle: "Retail & Terraces" },
  {
    name: "Payment Plans",
    href: "/payment-plans",
    subtitle: "20% Down · 48 Months",
    match: ["/payment-plans", "/payment-plan"],
  },
  {
    name: "Lakeside",
    href: "/lakeside",
    subtitle: "Waterfront Story",
    match: ["/lakeside", "/lakeside-experience"],
  },
  { name: "About Us", href: "/about", subtitle: "SP Builders Heritage" },
  { name: "Location", href: "/location", subtitle: "DHA Phase III Waterfront" },
  { name: "Amenities", href: "/amenities", subtitle: "Movement & Wellness" },
  {
    name: "Blogs & Events",
    href: "/blogs",
    subtitle: "Stories & Gatherings",
    match: ["/blogs", "/blog", "/events", "/event"],
  },
  { name: "Contact Us", href: "/contact", subtitle: "Headquarters & Suite" },
];
