/** 로그인 화면으로 보내며 실패 이유를 알릴 때 쓰는 쿼리 이름 (GLB-387) */
export const LOGIN_ERROR_PARAM = "error";

export const LOGIN_ERROR_MESSAGES = {
  // 카카오 동의 취소 등 OAuth 로그인이 끝나지 않았을 때. 사용자가 직접 취소한 경우도 있어 실패를 강조하지 않는다 (디자인 검수)
  oauth_failed: "로그인이 완료되지 않았어요. 다시 시도해 주세요.",
} as const;

export type LoginErrorCode = keyof typeof LOGIN_ERROR_MESSAGES;

/** 쿼리 값이 알려진 실패 코드일 때만 안내 문구를 돌려준다. 임의 문자열은 화면에 그대로 보여 주지 않는다 */
export const getLoginErrorMessage = (code: string | null | undefined): string | null =>
  code && Object.hasOwn(LOGIN_ERROR_MESSAGES, code) ? LOGIN_ERROR_MESSAGES[code as LoginErrorCode] : null;

/** 실패 안내를 띄울 로그인 화면 경로(상대 경로). 실패 라우트와 로그인 콜백이 함께 쓴다 */
export const buildLoginErrorPath = (code: LoginErrorCode): string =>
  `/login?${new URLSearchParams({ [LOGIN_ERROR_PARAM]: code })}`;
