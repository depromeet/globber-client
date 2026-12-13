import { afterEach, describe, expect, it, vi } from "vitest";

import { markUnauthorizedPageCleared, shouldClearAuthOnUnauthorizedPage } from "./unauthorizedPage";

const ERROR_URL = "https://globber.world/error?type=401";

type NavigationEntry = { type: string; name: string } | undefined;

const stubWindow = ({ state = null, navigation }: { state?: unknown; navigation?: NavigationEntry }) => {
  const history = {
    state,
    replaceState: vi.fn((next: unknown) => {
      history.state = next;
    }),
  };
  vi.stubGlobal("window", {
    history,
    location: { href: ERROR_URL },
    performance: { getEntriesByType: () => (navigation ? [navigation] : []) },
  });
  return history;
};

describe("401 화면 인증 쿠키 정리 (GLB-410)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("처음 들어온 401 화면이면 정리한다", () => {
    stubWindow({ navigation: { type: "navigate", name: ERROR_URL } });
    expect(shouldClearAuthOnUnauthorizedPage()).toBe(true);
  });

  it("이미 정리한 history 항목에 뒤로 가기로 돌아오면 정리하지 않는다", () => {
    const history = stubWindow({ state: { __NA: true }, navigation: { type: "navigate", name: ERROR_URL } });
    markUnauthorizedPageCleared();
    expect(history.state).toEqual({ __NA: true, globberAuthCleared: true });
    expect(shouldClearAuthOnUnauthorizedPage()).toBe(false);
  });

  it("뒤로 가기로 열린 문서에서 앱 안 이동으로 같은 401 주소에 새로 오면 정리한다", () => {
    // 표시가 없는 새 history 항목 (router.push/replace로 다시 온 경우)
    stubWindow({ state: { __NA: true }, navigation: { type: "back_forward", name: ERROR_URL } });
    expect(shouldClearAuthOnUnauthorizedPage()).toBe(true);
  });

  it("표시를 남긴 뒤 다른 화면에 갔다가 뒤로 가기로 돌아오면 정리하지 않는다", () => {
    const history = stubWindow({ state: { __NA: true } });
    markUnauthorizedPageCleared();
    const marked = history.state;
    history.state = { __NA: true, other: 1 };
    expect(shouldClearAuthOnUnauthorizedPage()).toBe(true);
    history.state = marked;
    expect(shouldClearAuthOnUnauthorizedPage()).toBe(false);
  });
});
