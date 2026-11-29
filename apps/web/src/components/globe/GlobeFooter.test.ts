import React from "react";
import { act, create, type ReactTestRenderer } from "react-test-renderer";

import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { GlobeFooter } from "./GlobeFooter";

const { addBookmark, removeBookmark, toastError, toastSuccess } = vi.hoisted(() => ({
  addBookmark: vi.fn(),
  removeBookmark: vi.fn(),
  toastError: vi.fn(),
  toastSuccess: vi.fn(),
}));

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }) }));
vi.mock("@next/third-parties/google", () => ({ sendGAEvent: vi.fn() }));
vi.mock("@/assets/icons", () => ({ BookmarkIcon: "svg", BookmarkFilledIcon: "svg" }));
vi.mock("@/assets/icons/globe.svg", () => ({ default: "svg" }));
vi.mock("@/assets/icons/list.svg", () => ({ default: "svg" }));
vi.mock("@/assets/icons/plus.svg", () => ({ default: "svg" }));
vi.mock("@/components/common/GlobalToast", () => ({ toast: { error: toastError, success: toastSuccess } }));
vi.mock("@/utils/cookies", () => ({ goToMyGlobe: vi.fn() }));
vi.mock("./ShareButton", () => ({ ShareButton: "button" }));
vi.mock("@/hooks/mutation/useBookmarkMutations", () => ({
  useAddBookmarkMutation: () => ({ mutateAsync: addBookmark }),
  useRemoveBookmarkMutation: () => ({ mutateAsync: removeBookmark }),
}));

let renderer: ReactTestRenderer;

beforeEach(async () => {
  vi.stubGlobal("React", React);
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  await act(async () => {
    renderer = create(React.createElement(GlobeFooter, { isZoomed: false, isMyGlobe: false, memberId: 7 }));
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

const clickSave = () => renderer.root.findByProps({ "aria-label": "저장" }).props.onClick();

it("요청이 끝나기 전 다시 누르면 반대 요청을 보내지 않는다 (GLB-275)", async () => {
  let finish: () => void = () => {};
  addBookmark.mockImplementation(() => new Promise<void>(resolve => (finish = resolve)));

  await act(async () => {
    clickSave();
    clickSave();
    clickSave();
  });
  expect(addBookmark).toHaveBeenCalledTimes(1);
  expect(removeBookmark).not.toHaveBeenCalled();

  await act(async () => finish());
  expect(toastSuccess).toHaveBeenCalledTimes(1);
});

it("저장이 실패하면 아이콘을 되돌리고 실패를 토스트로 알린다 (GLB-276)", async () => {
  addBookmark.mockRejectedValue(new Error("실패"));
  const onBookmarkChange = vi.fn();
  await act(async () => {
    renderer.update(
      React.createElement(GlobeFooter, { isZoomed: false, isMyGlobe: false, memberId: 7, onBookmarkChange })
    );
  });

  await act(async () => clickSave());

  expect(onBookmarkChange).toHaveBeenLastCalledWith(false);
  expect(toastError).toHaveBeenCalledTimes(1);
  expect(toastSuccess).not.toHaveBeenCalled();
});
