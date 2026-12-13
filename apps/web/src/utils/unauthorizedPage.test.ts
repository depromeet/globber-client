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

  it("앱 안에서 이동해 온 401 화면이면 문서가 뒤로 가기로 열렸어도 정리한다", () => {
    stubWindow({ navigation: { type: "back_forward", name: "https://globber.world/globe/abc" } });
    expect(shouldClearAuthOnUnauthorizedPage()).toBe(true);
  });

  it("이미 정리한 history 항목에 뒤로 가기로 돌아오면 정리하지 않는다", () => {
    const history = stubWindow({ state: { __NA: true }, navigation: { type: "navigate", name: ERROR_URL } });
    markUnauthorizedPageCleared();
    expect(history.state).toEqual({ __NA: true, globberAuthCleared: true });
    expect(shouldClearAuthOnUnauthorizedPage()).toBe(false);
  });

  it("뒤로·앞으로 가기로 401 주소를 다시 연 문서면 정리하지 않는다", () => {
    stubWindow({ navigation: { type: "back_forward", name: ERROR_URL } });
    expect(shouldClearAuthOnUnauthorizedPage()).toBe(false);
  });

  it("Navigation Timing을 지원하지 않는 브라우저에서는 표시만 보고 판단한다", () => {
    vi.stubGlobal("window", {
      history: { state: null, replaceState: vi.fn() },
      location: { href: ERROR_URL },
    });
    expect(shouldClearAuthOnUnauthorizedPage()).toBe(true);
  });
});
