import { afterEach, expect, it, vi } from "vitest";

import { createDiary, deleteDiary, updateDiary } from "./diaryService";

vi.mock("@/config/env", () => ({ env: { API_BASE_URL: "https://api.example.test", IS_LOCAL_DEV: false } }));
vi.mock("@/utils/cookies", () => ({ getAuthInfo: () => ({ token: "token" }), clearAuthCookies: vi.fn() }));
vi.mock("@/utils/sentry", () => ({ reportError: vi.fn() }));
afterEach(() => {
  vi.unstubAllGlobals();
});

const PARAMS = { cityId: 1, text: "기록", photos: [] };

const writes = [
  ["작성", () => createDiary(PARAMS)],
  ["수정", () => updateDiary(1, PARAMS)],
  ["삭제", () => deleteDiary(1)],
] as const;

it.each(writes)(
  "여행 기록 %s 요청이 401이면 일반 실패 안내 대신 로그인 만료 화면으로 이동한다 (GLB-225)",
  async (_, run) => {
    const location = { href: "/image-metadata", pathname: "/image-metadata", search: "" };
    vi.stubGlobal("window", { location });
    vi.stubGlobal("fetch", async () => new Response(null, { status: 401 }));

    await expect(run()).rejects.toBeInstanceOf(Error);
    expect(location.href).toBe("/error?type=401");
  }
);

it.each(writes)("여행 기록 %s 요청이 5xx면 입력을 지키도록 오류 화면으로 이동하지 않는다", async (_, run) => {
  const location = { href: "/image-metadata", pathname: "/image-metadata", search: "" };
  vi.stubGlobal("window", { location });
  vi.stubGlobal("fetch", async () => new Response(null, { status: 500 }));

  await expect(run()).rejects.toBeInstanceOf(Error);
  expect(location.href).toBe("/image-metadata");
});
