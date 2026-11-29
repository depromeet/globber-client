import { AUTH_COOKIE } from "@/constants/authCookies";
// 쿠키에서 값을 가져오는 유틸 함수 (클라이언트 전용)
export const getCookie = (name: string): string | null => {
  if (typeof document === "undefined") return null;

  const value = document.cookie
    .split("; ")
    .find(row => row.startsWith(`${name}=`))
    ?.split("=")[1];

  return value || null;
};

// 쿠키에서 토큰과 멤버 ID를 가져오는 함수 (클라이언트 전용)
export const getAuthInfo = () => {
  const token = getCookie(AUTH_COOKIE.ACCESS_TOKEN);
  const memberId = getCookie(AUTH_COOKIE.MEMBER_ID);
  const uuid = getCookie(AUTH_COOKIE.UUID);

  return { token, memberId, uuid };
};

/**
 * 인증 토큰을 검증하고 반환합니다.
 * 토큰이 제공되지 않으면 클라이언트 환경에서 쿠키에서 가져옵니다.
 *
 * @param token - 선택사항. 인증 토큰
 * @returns 검증된 인증 토큰
 * @throws 인증 정보가 없을 경우
 */
export const getValidatedAuthToken = (token?: string): string => {
  let authToken = token;

  // 토큰이 없을 경우, 클라이언트 환경에서만 쿠키에서 가져오기
  if (!authToken && typeof document !== "undefined") {
    const { token: clientToken } = getAuthInfo();
    authToken = clientToken || undefined;
  }

  if (!authToken) {
    throw new Error("인증 정보가 없어요. 다시 로그인해 주세요.");
  }

  return authToken;
};

/**
 * 현재 환경의 인증 쿠키(AUTH_COOKIE)를 삭제합니다. 다른 쿠키(GA, 운영 세션 등)는 지우지 않습니다.
 * 저장할 때의 domain을 알 수 없으므로 domain 없이, 현재 호스트, 부모 도메인으로 모두 만료시킵니다.
 * 로그아웃·탈퇴·인증 오류에서 함께 쓰는 유일한 쿠키 삭제 함수입니다. 클라이언트 전용 함수입니다.
 */
export const clearAuthCookies = (): void => {
  if (typeof document === "undefined") return;

  const hostname = window.location.hostname;
  const isLocalhost = hostname === "localhost" || /^[0-9.]+$/.test(hostname);

  // domain 후보: (1) 지정 안 함, (2) 현재 호스트, (3) 부모 도메인들(.example.com 등)
  const parentDomains = isLocalhost
    ? []
    : (() => {
        const parts = hostname.split(".");
        const acc: string[] = [];
        for (let i = 1; i < parts.length - 0; i++) {
          const d = `.${parts.slice(i).join(".")}`;
          acc.push(d);
        }
        return Array.from(new Set([hostname, ...acc]));
      })();

  const domainCandidates: (string | undefined)[] = [undefined, ...parentDomains];

  // 개발 환경의 인증 쿠키만 삭제해 운영 세션과 다른 쿠키를 보존한다
  for (const cookieName of Object.values(AUTH_COOKIE)) {
    for (const d of domainCandidates) {
      const domainAttr = d ? `; domain=${d}` : "";
      document.cookie = `${cookieName}=; Max-Age=0; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/${domainAttr}`;
    }
  }
};

/**
 * 내 지구본으로 이동합니다. 클라이언트 전용.
 * uuid 쿠키가 없으면 세션이 깨진 상태이므로, 아무 반응이 없게 두지 않고 쿠키를 정리한 뒤 로그인으로 보냅니다.
 * (토큰만 남아 있으면 /login이 다시 지구본으로 되돌려 보내기 때문에 쿠키 정리가 필요합니다)
 *
 * 브라우저 뒤로가기(popstate) 처리처럼 history 항목을 더 쌓으면 안 되는 곳에서는 replace: true로 지금 항목을 바꿉니다 (GLB-272)
 */
export const goToMyGlobe = (
  router: { push: (href: string) => void; replace?: (href: string) => void },
  options?: { replace?: boolean }
): void => {
  const navigate = (href: string) => {
    if (options?.replace && router.replace) router.replace(href);
    else router.push(href);
  };
  const { uuid } = getAuthInfo();
  if (uuid) {
    navigate(`/globe/${uuid}`);
    return;
  }
  clearAuthCookies();
  navigate("/login");
};
