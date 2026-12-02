import { MetadataRoute } from "next";

import { SITE_URL } from "@/constants/site";

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = SITE_URL;

  // 로그인 없이 200으로 열리는 공개 페이지만 넣는다. 루트(/)는 비로그인 시 /login으로 리다이렉트되어 뺀다 (GLB-283)
  return [
    {
      url: `${baseUrl}/login`,
      lastModified: new Date(),
      changeFrequency: "monthly",
      priority: 1,
    },
    {
      url: `${baseUrl}/terms`,
      lastModified: new Date(),
      changeFrequency: "yearly",
      priority: 0.3,
    },
  ];
}
