import type { MetadataRoute } from "next";

import { SITE_URL } from "@/constants/site";

export default function robots(): MetadataRoute.Robots {
  // 개발 서버(dev.globber.world)는 검색 엔진이 수집하지 않도록 전부 막는다
  if (process.env.NEXT_PUBLIC_DEPLOYMENT_ENV === "development") {
    return {
      rules: { userAgent: "*", disallow: "/" },
    };
  }

  return {
    rules: {
      userAgent: "*",
      allow: "/",
      // 색인할 필요가 없는 API·Sentry 터널·웹훅·오류·점검 화면은 막는다 (GLB-283)
      disallow: ["/api/", "/monitoring", "/webhooks/", "/error", "/maintenance"],
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
