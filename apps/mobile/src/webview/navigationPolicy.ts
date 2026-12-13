/**
 * WebView 안에서 직접 열어도 되는 주소인지 판단합니다.
 *
 * - 서비스 도메인과 카카오 로그인 도메인은 WebView 안에서 이동합니다.
 * - 그 외 http(s) 링크와 커스텀 스킴(kakaotalk://, tel:, mailto: 등)은 시스템이 처리하도록 외부로 넘깁니다.
 */

const KAKAO_HOST_SUFFIXES = [".kakao.com", ".kakaocdn.net"];

/**
 * http(s) URL의 hostname을 꺼냅니다. (그 외 스킴은 null)
 *
 * React Native 내장 `URL`은 표준(WHATWG) 파서가 아니라 정규식 기반이라
 * `https://evil.example/?a=b@globber.world` 의 hostname을 `globber.world`로 잘못 읽습니다.
 * 그래서 표준과 같은 순서로 직접 파싱합니다.
 * 1. authority = `scheme://` 뒤부터 첫 `/`, `\`, `?`, `#` 전까지 (`\`는 표준에서 `/`와 같이 취급)
 * 2. userinfo(`아이디:비밀번호@`) 제거: authority 안의 마지막 `@` 뒤가 호스트
 * 3. 포트 제거 (IPv6 `[::1]:8080` 형태 고려)
 */
const getHostname = (url: string): string | null => {
  const match = /^https?:\/\/([^/\\?#]*)/i.exec(url.trim());
  if (!match) return null;

  const authority = match[1];
  const hostAndPort = authority.slice(authority.lastIndexOf("@") + 1);
  const host = hostAndPort.startsWith("[")
    ? hostAndPort.slice(0, hostAndPort.indexOf("]") + 1)
    : hostAndPort.split(":")[0];

  return host ? host.toLowerCase() : null;
};

const isIpOrSingleLabel = (hostname: string): boolean =>
  hostname.startsWith("[") || /^\d+(\.\d+){3}$/.test(hostname) || !hostname.includes(".");

const isSameSite = (hostname: string, webHostname: string): boolean => {
  if (hostname === webHostname) return true;

  // localhost, IP(로컬 개발용 10.0.2.2 등)는 하위 도메인 개념이 없으므로 정확히 일치할 때만 허용
  if (isIpOrSingleLabel(webHostname)) return false;

  // 서비스 루트 도메인(globber.world)과 그 하위 도메인
  const rootDomain = webHostname.split(".").slice(-2).join(".");
  return hostname === rootDomain || hostname.endsWith(`.${rootDomain}`);
};

const isKakaoHost = (hostname: string): boolean => KAKAO_HOST_SUFFIXES.some(suffix => hostname.endsWith(suffix));

/** 서비스 도메인(웹 주소와 같은 사이트)의 주소인지 확인함 */
const isServiceUrl = (url: string, webUrl: string): boolean => {
  const hostname = getHostname(url);
  const webHostname = getHostname(webUrl);
  return Boolean(hostname && webHostname && isSameSite(hostname, webHostname));
};

/** http(s) URL의 경로(authority 뒤 첫 `/`부터 `?`, `#` 전까지)를 꺼내고, 없으면 "/"를 돌려줌 */
const getPathname = (url: string): string => {
  const match = /^https?:\/\/[^/\\?#]*([^?#]*)/i.exec(url.trim());
  const path = match?.[1].replace(/\\/g, "/") ?? "";
  return path || "/";
};

export const shouldLoadInWebView = (url: string, webUrl: string): boolean => {
  if (url === "about:blank") return true;

  const hostname = getHostname(url);
  if (!hostname) return false;

  if (isServiceUrl(url, webUrl)) return true;

  return isKakaoHost(hostname);
};

/**
 * 카카오 로그인 진행 중인 주소(카카오 도메인, 서비스의 /login/oauth/*, 백엔드 콜백 /login/oauth2/*)인지 확인함
 * 로그인 화면에서 약관을 열었다가 돌아오는 기록은 남겨야 하므로 로그인 화면(/login) 자체는 제외함
 * @param url - 확인할 주소
 * @param webUrl - WebView가 여는 서비스 주소
 * @returns 로그인 진행 중인 주소면 true
 */
export const isLoginFlowUrl = (url: string, webUrl: string): boolean => {
  const hostname = getHostname(url);
  if (!hostname) return false;
  if (isKakaoHost(hostname)) return true;
  return isServiceUrl(url, webUrl) && getPathname(url).startsWith("/login/oauth");
};

/**
 * 로그인을 마치고 들어온 서비스 화면(/login 아래가 아닌 서비스 주소)인지 확인함
 * 로그인에 실패하면 /login?error=...로 돌아오므로 /login 아래는 제외함
 * @param url - 확인할 주소
 * @param webUrl - WebView가 여는 서비스 주소
 * @returns 로그인 후 서비스 화면이면 true
 */
export const isPostLoginPageUrl = (url: string, webUrl: string): boolean => {
  if (!isServiceUrl(url, webUrl)) return false;
  const pathname = getPathname(url);
  return pathname !== "/login" && !pathname.startsWith("/login/");
};
