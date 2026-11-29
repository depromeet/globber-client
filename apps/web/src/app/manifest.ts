import type { MetadataRoute } from "next";

import { DEFAULT_DESCRIPTION, SITE_NAME, THEME_COLOR } from "@/constants/site";

/**
 * 홈 화면에 추가했을 때 쓰는 웹 앱 정보 (GLB-284)
 * 아이콘이 없으면 iOS는 페이지 스크린샷을, 안드로이드는 기본 아이콘을 쓴다
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: SITE_NAME,
    short_name: SITE_NAME,
    description: DEFAULT_DESCRIPTION,
    start_url: "/",
    display: "standalone",
    background_color: THEME_COLOR,
    theme_color: THEME_COLOR,
    lang: "ko",
    icons: [
      { src: "/icons/app/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/app/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/app/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
