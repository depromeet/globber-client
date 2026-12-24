import { NextRequest } from "next/server";

import { afterEach, describe, expect, it, vi } from "vitest";

const { mockEnv } = vi.hoisted(() => ({
  mockEnv: {
    API_BASE_URL: "https://api.example.test",
    IS_LOCAL_DEV: false,
    COOKIE_DOMAIN: undefined,
    MAINTENANCE_MODE: false,
  },
}));

vi.mock("@/config/env", () => ({
  env: mockEnv,
}));

import { middleware } from "./middleware";

const makeToken = (expSec: number) =>
  `header.${btoa(JSON.stringify({ sub: "a", exp: expSec }))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "")}.signature`;

const nowSec = () => Math.floor(Date.now() / 1000);

const makeRequest = (path: string, cookies: Record<string, string>) =>
  new NextRequest(`https://globber.world${path}`, {
    headers: {
      cookie: Object.entries(cookies)
        .map(([name, value]) => `${name}=${value}`)
        .join("; "),
    },
  });

afterEach(() => {
  mockEnv.MAINTENANCE_MODE = false;
  vi.unstubAllGlobals();
});

describe("점검 모드 WebView 응답 (GLB-416)", () => {
  it.each(["/record?from=app&tab=photos", "/globe/shared-id?return=%2Fprofile"])(
    "%s 요청은 쿼리를 유지한 채 503 점검 페이지로 rewrite한다",
    async path => {
      mockEnv.MAINTENANCE_MODE = true;
      const response = await middleware(makeRequest(path, {}));

      expect(response.status).toBe(503);
      expect(response.headers.get("Retry-After")).toBe("3600");
      expect(response.headers.get("Cache-Control")).toBe("no-store");
      const rewrite = new URL(response.headers.get("x-middleware-rewrite")!);
      const requestUrl = new URL(`https://globber.world${path}`);
      expect(rewrite.pathname).toBe("/maintenance");
      expect(rewrite.search).toBe(requestUrl.search);
    }
  );

  it("점검 페이지 자체는 rewrite 없이 우회한다", async () => {
    mockEnv.MAINTENANCE_MODE = true;
    const response = await middleware(makeRequest("/maintenance?source=app", {}));

    expect(response.status).toBe(200);
    expect(response.headers.get("x-middleware-rewrite")).toBeNull();
    expect(response.headers.get("Retry-After")).toBeNull();
  });
});

describe("미들웨어의 만료 토큰 재발급 (GLB-201)", () => {
  it("만료된 토큰이면 RefreshToken으로 재발급해 응답과 이번 요청 쿠키에 새 토큰을 넣는다", async () => {
    const expired = makeToken(nowSec() - 60);
    const fetchMock = vi.fn(
      async () =>
        new Response(JSON.stringify({ data: { accessToken: "Bearer new-token" } }), {
          status: 200,
          headers: { "Set-Cookie": "RefreshToken=refresh; Path=/; Max-Age=1209600; HttpOnly; Secure; SameSite=Lax" },
        })
    );
    vi.stubGlobal("fetch", fetchMock);

    const response = await middleware(
      makeRequest("/profile", { kakao_access_token: expired, uuid: "W0kTg5", RefreshToken: "refresh" })
    );

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://api.example.test/api/v1/auth/reissue");
    expect(init.headers).toMatchObject({ Authorization: `Bearer ${expired}`, Cookie: "RefreshToken=refresh" });

    expect(response.cookies.get("kakao_access_token")?.value).toBe("new-token");
    expect(response.headers.get("x-middleware-request-cookie")).toContain("kakao_access_token=new-token");
    expect(response.headers.get("set-cookie")).toContain("RefreshToken=refresh");
  });

  it("아직 유효한 토큰이면 재발급하지 않는다", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    const response = await middleware(
      makeRequest("/profile", { kakao_access_token: makeToken(nowSec() + 3600), RefreshToken: "refresh" })
    );

    expect(fetchMock).not.toHaveBeenCalled();
    expect(response.cookies.get("kakao_access_token")).toBeUndefined();
  });

  it("RefreshToken이 없거나 재발급에 실패하면 지금처럼 그대로 통과시킨다", async () => {
    const fetchMock = vi.fn(async () => new Response(null, { status: 401 }));
    vi.stubGlobal("fetch", fetchMock);
    const expired = makeToken(nowSec() - 60);

    const withoutRefresh = await middleware(makeRequest("/profile", { kakao_access_token: expired }));
    expect(fetchMock).not.toHaveBeenCalled();
    expect(withoutRefresh.cookies.get("kakao_access_token")).toBeUndefined();

    const failed = await middleware(makeRequest("/profile", { kakao_access_token: expired, RefreshToken: "bad" }));
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(failed.cookies.get("kakao_access_token")).toBeUndefined();
    expect(failed.headers.get("location")).toBeNull();
  });

  it("정적 파일 같은 공개 경로는 재발급하지 않는다", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    await middleware(
      makeRequest("/assets/thumbnail.webp", { kakao_access_token: makeToken(nowSec() - 60), RefreshToken: "refresh" })
    );

    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe("로그인 없이 들어온 경로 처리 (GLB-344, GLB-367)", () => {
  it.each(["/", "/profile", "/record", "/record/edit", "/saved-globe", "/globe", "/image-metadata"])(
    "로그인이 필요한 화면 %s는 /login으로 보낸다",
    async path => {
      const response = await middleware(makeRequest(path, {}));
      expect(response.headers.get("location")).toBe("https://globber.world/login");
    }
  );

  it.each(["/does-not-exist", "/test", "/public", "/profilex"])(
    "없는 경로 %s는 로그인으로 보내지 않고 통과시켜 404 화면이 뜨게 한다",
    async path => {
      const response = await middleware(makeRequest(path, {}));
      expect(response.headers.get("location")).toBeNull();
    }
  );

  it("공유 지구본은 로그인 없이 열린다", async () => {
    const response = await middleware(makeRequest("/globe/W0kTg5", {}));
    expect(response.headers.get("location")).toBeNull();
  });

  it("app/ 아래 모든 화면 경로가 공개 또는 로그인 필요 목록 중 하나에 들어 있다", async () => {
    const { readdirSync } = await import("node:fs");
    const { fileURLToPath } = await import("node:url");
    const appDir = fileURLToPath(new URL("./app", import.meta.url));
    const segments = readdirSync(appDir, { withFileTypes: true })
      .filter(entry => entry.isDirectory() && !entry.name.startsWith("(") && !entry.name.startsWith("_"))
      .map(entry => `/${entry.name}`);
    const { PROTECTED_PATHS, PUBLIC_PATHS } = await import("./middleware");
    const unclassified = segments.filter(path => !PROTECTED_PATHS.includes(path) && !PUBLIC_PATHS.includes(path));
    expect(unclassified).toEqual([]);
  });
});
