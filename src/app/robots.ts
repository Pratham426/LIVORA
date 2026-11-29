import type { MetadataRoute } from "next";
import { getSiteUrl } from "@/lib/auth-helpers";

export default function robots(): MetadataRoute.Robots {
  const siteUrl = getSiteUrl();

  return {
    rules: [
      {
        userAgent: "*",
        allow: [
          "/",
          "/listings",
          "/about",
          "/safety",
          "/faq",
          "/contact",
          "/report",
          "/privacy",
          "/terms",
          "/cookies",
        ],
        disallow: [
          "/dashboard",
          "/profile",
          "/onboarding",
          "/saved",
          "/discover",
          "/matches",
          "/messages",
          "/notifications",
          "/my-listings",
          "/listings/create",
          "/auth/",
        ],
      },
    ],
    sitemap: `${siteUrl}/sitemap.xml`,
  };
}
