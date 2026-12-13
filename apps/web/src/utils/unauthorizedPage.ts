/** 401 화면이 인증 쿠키를 정리한 history 항목에 남기는 history.state 키 (GLB-410) */
const AUTH_CLEARED_ENTRY_KEY = "globberAuthCleared";

type HistoryState = Record<string, unknown>;

const readState = (state: unknown): HistoryState => (state && typeof state === "object" ? (state as HistoryState) : {});

/**
 * 401 화면에 들어왔을 때 인증 쿠키를 정리해야 하는지 판단함 (GLB-410)
 *
 * 401 화면은 만료된 쿠키가 남아 /login이 지구본으로 튕기지 않도록 들어오자마자 쿠키를 지운다.
 * 그런데 그 뒤 다시 로그인하고 뒤로 가기로 이 화면을 다시 지나가면 새 로그인까지 지워진다.
 * 그래서 이미 정리한 history 항목이거나, 뒤로·앞으로 가기로 이 주소를 다시 연 경우에는 정리하지 않는다.
 * @returns 처음 들어온 401 화면이면 true
 */
export const shouldClearAuthOnUnauthorizedPage = (): boolean => {
  if (readState(window.history.state)[AUTH_CLEARED_ENTRY_KEY] === true) return false;

  const navigation = window.performance?.getEntriesByType?.("navigation")[0] as PerformanceNavigationTiming | undefined;
  // 문서가 처음 열린 주소가 지금 주소와 같을 때만 본다. 앱 안에서 이동해 온 401 화면은 문서의 첫 주소와 다르다
  if (navigation?.type === "back_forward" && navigation.name === window.location.href) return false;

  return true;
};

/**
 * 지금 history 항목에서 인증 쿠키를 정리했다고 표시함
 * Next.js 라우터가 history.state에 넣어 둔 값은 그대로 두고 표시만 더한다
 */
export const markUnauthorizedPageCleared = () => {
  window.history.replaceState({ ...readState(window.history.state), [AUTH_CLEARED_ENTRY_KEY]: true }, "");
};
