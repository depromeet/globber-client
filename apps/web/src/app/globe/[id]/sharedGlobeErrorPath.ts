import { buildErrorPagePath, toErrorTypeFromStatus } from "@globber/shared/utils/errorType";

import { ApiError } from "@/lib/apiClient";

/**
 * 공유 지구본 데이터를 불러오지 못했을 때 이동할 오류 화면 주소 계산함.
 * 실패를 빈 지구본 화면으로 보여 주면 데이터가 없는 것처럼 오해하므로 모든 실패를 오류 화면으로 보냄 (GLB-204)
 * @param error - 지구본 데이터 요청에서 던져진 값
 * @param currentPath - 오류 화면의 "다시 시도"가 다시 열 현재 주소(pathname + search)
 * @returns 오류 화면 주소
 */
export const getSharedGlobeErrorPath = (error: unknown, currentPath: string): string => {
  const errorType = error instanceof ApiError ? toErrorTypeFromStatus(error.status) : null;

  if (errorType === "401" || errorType === "404") return buildErrorPagePath(errorType);

  // 분류되지 않은 상태 코드나 네트워크 오류도 다시 시도할 수 있는 500 화면으로 안내함 (GLB-135)
  return buildErrorPagePath("500", currentPath);
};
