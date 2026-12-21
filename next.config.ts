import type { NextConfig } from "next";
import path from "path";

const nextConfig: NextConfig = {
  // Turbopack workspace root preservation
  turbopack: {
    root: path.resolve("."),
  },

  // Note: Hostinger Node.js Web Apps automatically injects output: 'standalone' during deploy.
  // We omit output: 'standalone' here so `next start` works smoothly out of the box locally.
  // Do NOT set output: 'export'.

  // Image optimization using Next.js default built-in optimizer (fully supported on Node.js / Hostinger).
  // All current assets are served locally from public/.
  images: {
    formats: ["image/avif", "image/webp"],
    qualities: [75, 90, 95, 100],
    deviceSizes: [640, 750, 828, 1080, 1200, 1920, 2048, 3840],
    imageSizes: [16, 32, 48, 64, 96, 128, 256, 384],
  },

  // Redirects previously handled via Vercel / client routes
  async redirects() {
    return [
      {
        source: "/lakeside-experience",
        destination: "/lakeside",
        permanent: true,
      },
      {
        source: "/residences",
        destination: "/residence",
        permanent: true,
      },
      {
        source: "/listings",
        destination: "/listing",
        permanent: true,
      },
      {
        source: "/blog",
        destination: "/blogs",
        permanent: true,
      },
      {
        source: "/event",
        destination: "/blogs",
        permanent: true,
      },
      {
        source: "/events",
        destination: "/blogs",
        permanent: true,
      },
    ];
  },

  // Rewrites for media asset paths to preserve legacy root video URLs
  async rewrites() {
    return [
      {
        source: "/scene_3.mp4",
        destination: "/videos/scene_3.mp4",
      },
      {
        source: "/scene_5_balcony_backup.mp4",
        destination: "/videos/scene_5_balcony_backup.mp4",
      },
    ];
  },

  // Security and static asset caching headers for Node.js / Hostinger reverse proxy
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          {
            key: "X-Content-Type-Options",
            value: "nosniff",
          },
          {
            key: "X-Frame-Options",
            value: "SAMEORIGIN",
          },
          {
            key: "Referrer-Policy",
            value: "strict-origin-when-cross-origin",
          },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
          {
            key: "X-Robots-Tag",
            value: "index, follow",
          },
        ],
      },
      ...(process.env.NODE_ENV === "production"
        ? [
            {
              source:
                "/(images|videos|fonts|_next/static|hero-frames|hero-frames-mobile|hero-original-frames-1080|hero-original-frames-720|video-frames|closing-frames|column-1-frames|column-2-frames|column-3-frames|column-1-frames-720|column-2-frames-720|column-3-frames-720)/:path*",
              headers: [
                {
                  key: "Cache-Control",
                  value: "public, max-age=31536000, immutable",
                },
              ],
            },
            {
              // Root media (hero video, poster, legacy mp4s) otherwise ships as max-age=0.
              source: "/:file(.*\\.(?:mp4|webm|webp|avif|woff2|pdf))",
              headers: [
                {
                  key: "Cache-Control",
                  value: "public, max-age=31536000, immutable",
                },
              ],
            },
          ]
        : []),
    ];
  },
};

export default nextConfig;
