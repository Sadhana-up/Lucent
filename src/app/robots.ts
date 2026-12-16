import type { MetadataRoute } from "next";
import { absoluteUrl, getSiteUrl } from "@/lib/site";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: [
          "/admin",
          "/seller",
          "/api/",
          "/chat",
          "/onboarding",
          "/sign-in",
          "/sign-up",
          "/forgot-password",
          "/reset-password",
          "/shop/account",
          "/shop/cart",
          "/shop/checkout",
          "/shop/dashboard",
          "/shop/notifications",
          "/shop/orders",
          "/shop/wishlist",
        ],
      },
    ],
    sitemap: absoluteUrl("/sitemap.xml"),
    host: getSiteUrl().origin,
  };
}
