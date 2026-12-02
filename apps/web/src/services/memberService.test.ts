import { afterEach, expect, it, vi } from "vitest";

import { ApiError } from "@/lib/apiClient";

import { getGlobeData } from "./memberService";

vi.mock("@/config/env", () => ({ env: { API_BASE_URL: "https://api.example.test", IS_LOCAL_DEV: false } }));
vi.mock("@/utils/cookies", () => ({ getAuthInfo: () => ({}), clearAuthCookies: vi.fn() }));
vi.mock("@/utils/sentry", () => ({ reportError: vi.fn() }));
afterEach(() => {
  vi.unstubAllGlobals();
});

it("지구본 조회 실패는 기존처럼 null로 돌려준다", async () => {
  vi.stubGlobal("window", { location: { href: "/globe/abc", pathname: "/globe/abc", search: "" } });
  vi.stubGlobal("fetch", async () => new Response(null, { status: 404 }));

  await expect(getGlobeData("abc", undefined, false)).resolves.toBeNull();
});

it("throwOnError면 상태 코드가 남은 ApiError를 그대로 던지고 전역 이동은 하지 않는다 (GLB-204)", async () => {
  const location = { href: "/globe/abc", pathname: "/globe/abc", search: "" };
  vi.stubGlobal("window", { location });
  vi.stubGlobal("fetch", async () => new Response(null, { status: 500 }));

  const error = await getGlobeData("abc", undefined, false, {
    skipGlobalErrorHandling: true,
    throwOnError: true,
  }).catch((e: unknown) => e);
  expect(error).toBeInstanceOf(ApiError);
  expect(error).toMatchObject({ status: 500 });
  expect(location.href).toBe("/globe/abc");
});
