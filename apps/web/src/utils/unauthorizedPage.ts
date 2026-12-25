/** 401 화면이 인증 쿠키를 정리한 history 항목에 남기는 history.state 키 (GLB-410) */
const AUTH_CLEARED_ENTRY_KEY = "globberAuthCleared";

type HistoryState = Record<string, unknown>;

const readState = (state: unknown): HistoryState => (state && typeof state === "object" ? (state as HistoryState) : {});

/**
 * 401 화면에 들어왔을 때 인증 쿠키를 정리해야 하는지 판단함 (GLB-410)
 *
 * 401 화면은 만료된 쿠키가 남아 /login이 지구본으로 튕기지 않도록 들어오자마자 쿠키를 지운다.
 * 그런데 그 뒤 다시 로그인하고 뒤로 가기로 이 화면을 다시 지나가면 새 로그인까지 지워진다.
 * 그래서 이미 정리한 history 항목에 돌아온 경우에만 정리하지 않는다.
 * 문서의 첫 로드 방식(Navigation Timing)은 보지 않는다. 뒤로 가기로 열린 문서에서 앱 안 이동으로 새 401 화면에 와도 정리해야 하기 때문이다.
 * @returns 이 history 항목에서 아직 정리하지 않았으면 true
 */
export const shouldClearAuthOnUnauthorizedPage = (): boolean =>
  readState(window.history.state)[AUTH_CLEARED_ENTRY_KEY] !== true;

/**
 * 지금 history 항목에서 인증 쿠키를 정리했다고 표시함
 * Next.js 라우터가 history.state에 넣어 둔 값은 그대로 두고 표시만 더한다
 */
export const markUnauthorizedPageCleared = () => {
  window.history.replaceState({ ...readState(window.history.state), [AUTH_CLEARED_ENTRY_KEY]: true }, "");
};
