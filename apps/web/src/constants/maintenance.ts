import { env } from "@/config/env";

export const MAINTENANCE_PATH = "/maintenance";

// 점검 중에도 점검 화면을 그리는 데 필요한 경로 (정적 리소스, Sentry 터널, 에러 알림 웹훅)와 검색 엔진용 파일(robots.txt, sitemap.xml)
export const MAINTENANCE_BYPASS_PATHS: readonly string[] = [
  MAINTENANCE_PATH,
  "/_next",
  "/assets",
  "/icons",
  "/monitoring",
  "/webhooks",
  "/favicon.svg",
  "/favicon.png",
  "/robots.txt",
  "/sitemap.xml",
  "/manifest.webmanifest",
];

export const isMaintenanceMode = () => env.MAINTENANCE_MODE;

/** 점검 사유를 따로 정하지 않았을 때 보여 줄 일반 문구 (GLB-350) */
export const DEFAULT_MAINTENANCE_REASON = "서비스 안정화 작업";
export const DEFAULT_MAINTENANCE_RESUME_AT = "작업 완료 즉시";

/**
 * 점검 화면에 보여 줄 점검 내용·재개 예정.
 * 점검마다 코드를 고치지 않도록 NEXT_PUBLIC_MAINTENANCE_REASON·NEXT_PUBLIC_MAINTENANCE_RESUME_AT으로 정하고, 없으면 일반 문구를 쓴다
 */
export const getMaintenanceDetails = () => [
  { label: "점검 내용", value: env.MAINTENANCE_REASON?.trim() || DEFAULT_MAINTENANCE_REASON },
  { label: "진행 상태", value: "작업 중", highlight: true },
  { label: "재개 예정", value: env.MAINTENANCE_RESUME_AT?.trim() || DEFAULT_MAINTENANCE_RESUME_AT },
];
