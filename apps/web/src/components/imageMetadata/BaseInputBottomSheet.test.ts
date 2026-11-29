import { createElement, useLayoutEffect, useState } from "react";
import { act, create, type ReactTestRenderer } from "react-test-renderer";

import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { BaseInputBottomSheet } from "./BaseInputBottomSheet";
import { LEAVE_GUARD_KEY, useLeaveGuard } from "./hooks/useLeaveGuard";

vi.mock("lucide-react", () => ({ X: "svg" }));
vi.mock("@/components/common/Button", () => ({ Button: "button" }));
vi.mock("@/components/common/BottomSheet", () => ({
  BottomSheet: ({ children }: { children: unknown }) => children,
  BottomSheetContent: "div",
  BottomSheetHeader: "div",
  BottomSheetTitle: "h2",
  BottomSheetCloseButton: "button",
}));

type Entry = Record<string, unknown> | null;

/**
 * 브라우저 history를 흉내 낸다
 * 실제 브라우저처럼 back은 비동기로 이동하고, 이동이 끝난 뒤에 state가 바뀌고 popstate가 온다
 */
const createFakeWindow = (initial: Entry[]) => {
  const target = new EventTarget();
  const entries = [...initial];
  let index = entries.length - 1;
  const history = {
    get state() {
      return entries[index];
    },
    pushState(state: Entry) {
      entries.splice(index + 1);
      entries.push(state);
      index = entries.length - 1;
    },
    replaceState(state: Entry) {
      entries[index] = state;
    },
    back() {
      setTimeout(() => {
        if (index === 0) return;
        index -= 1;
        const event = new Event("popstate") as PopStateEvent;
        Object.defineProperty(event, "state", { value: entries[index] });
        target.dispatchEvent(event);
      }, 0);
    },
  };
  return {
    window: {
      history,
      // 항목의 url(없으면 작성 화면 주소)을 현재 주소로 쓴다
      get location() {
        const url = new URL(String(entries[index]?.url ?? "/image-metadata?diaryId=1"), "https://test.local");
        return { pathname: url.pathname, search: url.search };
      },
      setTimeout: globalThis.setTimeout.bind(globalThis),
      clearTimeout: globalThis.clearTimeout.bind(globalThis),
      addEventListener: target.addEventListener.bind(target),
      removeEventListener: target.removeEventListener.bind(target),
    },
    entries,
    get index() {
      return index;
    },
    get current() {
      return entries[index];
    },
  };
};

const flush = (ms = 10) => act(() => new Promise(resolve => setTimeout(resolve, ms)));

let fake: ReturnType<typeof createFakeWindow>;
let renderer: ReactTestRenderer;
let openSheet: () => void;
const onBlocked = vi.fn();

/** 작성 화면처럼 날짜 바텀시트와 나가기 가드를 함께 쓴다. 확인을 누르면 변경 내용이 생긴다 */
const Screen = ({ withGuard }: { withGuard: boolean }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [dirty, setDirty] = useState(false);
  useLeaveGuard({ enabled: withGuard, armed: dirty, shouldBlock: () => dirty, onBlocked });
  useLayoutEffect(() => {
    openSheet = () => setIsOpen(true);
  });
  const props = {
    isOpen,
    onClose: () => setIsOpen(false),
    onConfirm: () => {
      setDirty(true);
      setIsOpen(false);
    },
    title: "날짜",
    isValid: true,
  };
  return createElement(BaseInputBottomSheet, props as Parameters<typeof BaseInputBottomSheet>[0], null);
};

const render = async (withGuard: boolean) => {
  await act(async () => {
    renderer = create(createElement(Screen, { withGuard }));
  });
};

const press = async (label: "닫기" | "확인") => {
  const button =
    label === "닫기"
      ? renderer.root.findByProps({ "aria-label": "닫기" })
      : renderer.root.findAll(node => node.props.children === "확인")[0];
  await act(async () => button.props.onClick());
  await flush();
};

beforeEach(() => {
  fake = createFakeWindow([{ page: "P" }, { page: "E" }]);
  vi.stubGlobal("window", fake.window);
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  onBlocked.mockReset();
});

afterEach(() => {
  act(() => renderer?.unmount());
  vi.unstubAllGlobals();
});

it.each(["닫기", "확인"] as const)(
  "%s 버튼으로 닫으면 바텀시트가 쌓은 history 항목을 걷어 낸다 (GLB-188)",
  async label => {
    await render(false);
    for (let i = 0; i < 3; i += 1) {
      await act(async () => openSheet());
      expect(fake.current).toEqual({ bottomSheetOpen: true });
      await press(label);
    }
    expect(fake.index).toBe(1);
    expect(fake.current).toMatchObject({ page: "E" });

    // 뒤로가기 한 번이면 바로 전 화면으로 간다
    fake.window.history.back();
    await flush();
    expect(fake.current).toEqual({ page: "P" });
  }
);

it("확인으로 변경 내용이 생기면 바텀시트 항목을 걷어 낸 뒤 그 자리에 나가기 가드를 쌓는다", async () => {
  await render(true);
  await act(async () => openSheet());
  await press("확인");

  expect(fake.entries).toHaveLength(3);
  expect(fake.current).toMatchObject({ [LEAVE_GUARD_KEY]: expect.any(String) });
  expect(fake.entries.some(entry => entry?.bottomSheetOpen)).toBe(false);
  expect(onBlocked).not.toHaveBeenCalled();

  // 뒤로가기 한 번에 나가기 확인 창이 뜬다
  fake.window.history.back();
  await flush();
  expect(onBlocked).toHaveBeenCalledTimes(1);
});

it("브라우저 뒤로가기로 닫아도 그대로 닫힌다", async () => {
  await render(false);
  await act(async () => openSheet());
  fake.window.history.back();
  await flush();
  expect(fake.current).toMatchObject({ page: "E" });
  expect(renderer.root.findByType(BaseInputBottomSheet).props.isOpen).toBe(false);
});
