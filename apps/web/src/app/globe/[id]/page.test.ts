import { createElement } from "react";
import { act, create, type ReactTestRenderer } from "react-test-renderer";

import { afterEach, expect, it, vi } from "vitest";

import { getDiariesList } from "@/services/diaryService";

import GlobePage from "./page";

// 실제 Next 라우터처럼 렌더마다 같은 객체를 돌려준다
const { router } = vi.hoisted(() => ({ router: { push: () => {}, replace: () => {} } }));
vi.mock("next/navigation", () => ({
  useParams: () => ({ id: "shared-globe" }),
  useRouter: () => router,
}));
vi.mock("next/dynamic", () => ({ default: () => () => null }));
vi.mock("@next/third-parties/google", () => ({ sendGAEvent: vi.fn() }));
vi.mock("@/components/common/Button", () => ({ BackButton: () => null }));
vi.mock("@/components/common/Header", () => ({ Header: () => null }));
vi.mock("@/components/globe/GlobeFooter", () => ({ GlobeFooter: () => null }));
vi.mock("@/components/globe/GlobeHeader", () => ({ GlobeHeader: () => null }));
vi.mock("@/components/listView/ListView", () => ({ default: () => null }));
vi.mock("@/utils/cookies", () => ({ getAuthInfo: () => ({}) }));
vi.mock("@/services/bookmarkService", () => ({ getBookmarks: vi.fn() }));
vi.mock("@/services/diaryService", () => ({ getDiariesList: vi.fn() }));
vi.mock("@/services/memberService", () => ({
  getGlobeData: () => new Promise(() => undefined),
  getTravelInsight: () => new Promise(() => undefined),
}));

let renderer: ReactTestRenderer;
afterEach(async () => {
  if (renderer) await act(() => renderer.unmount());
  vi.unstubAllGlobals();
});

it("공유 지구본 응답이 대기 중이면 빈 화면 대신 로딩 상태를 보여 준다", async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal("sessionStorage", { getItem: () => null });
  await act(() => {
    renderer = create(createElement(GlobePage));
  });
  expect(renderer.root.findAllByProps({ role: "status" })).toHaveLength(1);
  expect(JSON.stringify(renderer.toJSON())).toContain("지구본을 불러오는 중");
});

it("지구본 데이터 응답을 기다리지 않고 여행 기록 목록을 함께 요청한다 (GLB-203)", async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal("sessionStorage", { getItem: () => null });
  vi.mocked(getDiariesList).mockClear();
  await act(() => {
    renderer = create(createElement(GlobePage));
  });
  // getGlobeData는 끝나지 않는 상태지만 기록 목록 요청은 이미 나갔다
  expect(getDiariesList).toHaveBeenCalledExactlyOnceWith("shared-globe");
});
