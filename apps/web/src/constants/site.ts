/** 검색 엔진과 공유 미리보기에 쓰는 대표 주소로, canonical·OG·사이트맵·robots가 같은 도메인을 가리키게 함 */
export const SITE_URL = "https://globber.world";

export const SITE_NAME = "Globber";

/** 페이지별 값이 없을 때 쓰는 기본 제목과 설명 */
export const DEFAULT_TITLE = "Globber(글로버) - 지구본 위에서, 나의 여행을 한눈에!";
export const DEFAULT_DESCRIPTION = "지구본으로 완성하는 여행 기록 서비스";

/**
 * 하위 화면의 탭 제목 형식
 * 문자열 제목을 둔 레이아웃 아래로는 Next.js가 템플릿을 넘기지 않으므로, 하위 경로가 있는 레이아웃도 함께 씀 (GLB-359)
 */
export const TITLE_TEMPLATE = "%s | Globber";

/**
 * 링크 공유 미리보기에 쓰는 대표 이미지
 * public/assets/thumbnail.webp의 실제 크기와 같아야 함 (GLB-361)
 */
export const OG_IMAGE = {
  url: "/assets/thumbnail.webp",
  width: 1200,
  height: 630,
  type: "image/webp",
} as const;

/** 지구본 화면 배경과 같은 남색. 주소창·홈 화면 앱 스플래시 색에 쓴다 (GLB-284) */
export const THEME_COLOR = "#001D39";
