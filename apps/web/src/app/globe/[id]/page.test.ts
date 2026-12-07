import { createElement } from "react";
import { act, create, type ReactTestRenderer } from "react-test-renderer";

import { afterEach, expect, it, vi } from "vitest";

import { Header } from "@/components/common/Header";
import { GlobeFooter } from "@/components/globe/GlobeFooter";
import { WORLD_GEOJSON_WAIT_MS } from "@/constants/globeConfig";
import { ApiError } from "@/lib/apiClient";
import { loadWorldFeatures } from "@/lib/globe/worldGeoJson";
import { getDiariesList } from "@/services/diaryService";
import { getGlobeData } from "@/services/memberService";

import GlobePage from "./page";

// 실제 Next 라우터처럼 렌더마다 같은 객체를 돌려주고, 오류 화면 이동을 확인하도록 호출을 기록함
const { router } = vi.hoisted(() => ({ router: { push: vi.fn(), replace: vi.fn() } }));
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
vi.mock("@/lib/globe/worldGeoJson", () => ({ loadWorldFeatures: vi.fn(() => Promise.resolve([])) }));
vi.mock("@/utils/cookies", () => ({ getAuthInfo: () => ({}) }));
vi.mock("@/services/bookmarkService", () => ({ getBookmarks: vi.fn() }));
vi.mock("@/services/diaryService", () => ({ getDiariesList: vi.fn() }));
vi.mock("@/services/memberService", () => ({
  getGlobeData: vi.fn(() => new Promise(() => undefined)),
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
  expect(JSON.stringify(renderer.toJSON())).toContain("지구본을 불러오고 있어요");
});

it("공유 지구본 데이터를 불러오지 못하면 빈 지구본 대신 로딩을 유지한 채 오류 화면으로 이동한다 (GLB-204)", async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal("sessionStorage", { getItem: () => null });
  vi.stubGlobal("window", { location: { pathname: "/globe/shared-globe", search: "" } });
  router.replace.mockClear();
  vi.mocked(getGlobeData).mockRejectedValueOnce(new ApiError("not found", 404, "/api/v1/globes/shared-globe"));

  await act(() => {
    renderer = create(createElement(GlobePage));
  });

  expect(getGlobeData).toHaveBeenLastCalledWith("shared-globe", undefined, false, {
    skipGlobalErrorHandling: true,
    throwOnError: true,
  });
  expect(router.replace).toHaveBeenCalledExactlyOnceWith("/error?type=404");
  expect(renderer.root.findAllByProps({ role: "status" })).toHaveLength(1);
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

it("지도 데이터가 실패해도 오류 화면으로 이동하지 않고 정상 진행한다", async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal("sessionStorage", { getItem: () => null });
  vi.stubGlobal("window", { location: { pathname: "/globe/shared-globe", search: "" } });
  router.replace.mockClear();
  vi.mocked(loadWorldFeatures).mockClear();
  vi.mocked(loadWorldFeatures).mockRejectedValueOnce(new Error("offline"));
  vi.mocked(getGlobeData).mockResolvedValueOnce(null);
  vi.mocked(getDiariesList).mockResolvedValueOnce([]);

  await act(() => {
    renderer = create(createElement(GlobePage));
  });

  expect(loadWorldFeatures).toHaveBeenCalledTimes(1);
  expect(router.replace).not.toHaveBeenCalled();
  expect(JSON.stringify(renderer.toJSON())).not.toContain("지구본을 불러오고 있어요");
});

it("지도 데이터가 끝나기 전에는 로딩 화면을 유지하고, 끝나면 내려간다", async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal("sessionStorage", { getItem: () => null });
  let finishMap: (features: never[]) => void = () => undefined;
  vi.mocked(loadWorldFeatures).mockReturnValueOnce(new Promise(resolve => (finishMap = resolve)));
  vi.mocked(getGlobeData).mockResolvedValueOnce(null);
  vi.mocked(getDiariesList).mockResolvedValueOnce([]);

  await act(() => {
    renderer = create(createElement(GlobePage));
  });
  expect(JSON.stringify(renderer.toJSON())).toContain("지구본을 불러오고 있어요");

  await act(async () => finishMap([]));
  expect(JSON.stringify(renderer.toJSON())).not.toContain("지구본을 불러오고 있어요");
});

it("지도 데이터가 대기 상한을 넘기면 기다리지 않고 진행한다", async () => {
  vi.useFakeTimers();
  try {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    vi.stubGlobal("sessionStorage", { getItem: () => null });
    vi.mocked(loadWorldFeatures).mockReturnValueOnce(new Promise(() => undefined));
    vi.mocked(getGlobeData).mockResolvedValueOnce(null);
    vi.mocked(getDiariesList).mockResolvedValueOnce([]);

    await act(() => {
      renderer = create(createElement(GlobePage));
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(WORLD_GEOJSON_WAIT_MS - 1);
    });
    expect(JSON.stringify(renderer.toJSON())).toContain("지구본을 불러오고 있어요");

    await act(async () => {
      await vi.advanceTimersByTimeAsync(1);
    });
    expect(JSON.stringify(renderer.toJSON())).not.toContain("지구본을 불러오고 있어요");
  } finally {
    vi.useRealTimers();
  }
});

it("기록이 0건이어도 헤더와 하단 메뉴를 보여 다른 화면으로 이동할 수 있다 (GLB-233)", async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal("sessionStorage", { getItem: () => null });
  vi.mocked(getGlobeData).mockResolvedValueOnce({
    status: "success",
    data: { nickname: "여행자", cityCount: 0, countryCount: 0, regions: [] },
  } as unknown as Awaited<ReturnType<typeof getGlobeData>>);
  vi.mocked(getDiariesList).mockResolvedValueOnce([]);

  await act(() => {
    renderer = create(createElement(GlobePage));
  });

  expect(renderer.root.findAllByType(Header)).toHaveLength(1);
  expect(renderer.root.findAllByType(GlobeFooter)).toHaveLength(1);
});
