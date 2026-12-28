import { JSDOM } from "jsdom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { attachLabelPinch } from "./labelPinch";

let canvas: HTMLCanvasElement;
let label: HTMLElement;
let detach: () => void;
const received = vi.fn();

const fire = (target: EventTarget, type: string, pointerId: number, clientX = 0) =>
  target.dispatchEvent(new PointerEvent(type, { pointerId, clientX, pointerType: "touch", bubbles: true }));

beforeEach(() => {
  const { window } = new JSDOM('<div id="globe"><canvas></canvas><span></span></div>');
  vi.stubGlobal("window", window);
  // jsdom에 PointerEvent가 없어 필요한 속성만 더한 MouseEvent로 대신한다
  vi.stubGlobal(
    "PointerEvent",
    class extends window.MouseEvent {
      pointerId: number;
      pointerType: string;
      constructor(type: string, init: PointerEventInit) {
        super(type, { clientX: init.clientX, bubbles: init.bubbles });
        this.pointerId = init.pointerId ?? 0;
        this.pointerType = init.pointerType ?? "";
      }
    }
  );
  canvas = window.document.querySelector("canvas")!;
  label = window.document.querySelector("span")!;
  canvas.setPointerCapture = vi.fn();
  canvas.addEventListener("pointerdown", event => received(event.pointerId, event.clientX));
  detach = attachLabelPinch(window.document.getElementById("globe")!);
});

afterEach(() => {
  detach();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

it("한 손가락으로 라벨을 누르면 캔버스로 넘기지 않는다", () => {
  fire(label, "pointerdown", 1);
  fire(label, "pointerup", 1);
  fire(label, "pointerdown", 2);
  expect(received).not.toHaveBeenCalled();
});

it("라벨에서 시작한 뒤 둘째 손가락이 바다에 닿으면 라벨 터치를 마지막 위치로 먼저 넘긴다", () => {
  fire(label, "pointerdown", 1, 10);
  fire(label, "pointermove", 1, 25);
  fire(canvas, "pointerdown", 2, 90);
  expect(received.mock.calls).toEqual([
    [1, 25],
    [2, 90],
  ]);
  expect(canvas.setPointerCapture).toHaveBeenCalledExactlyOnceWith(1);
});

it("두 손가락이 모두 라벨이거나 둘째 손가락만 라벨이어도 각각 한 번씩 넘긴다", () => {
  fire(label, "pointerdown", 1);
  fire(label, "pointerdown", 2);
  expect(received.mock.calls.map(([id]) => id)).toEqual([1, 2]);

  fire(canvas, "pointerup", 1);
  fire(canvas, "pointerup", 2);
  received.mockClear();
  fire(canvas, "pointerdown", 3);
  fire(label, "pointerdown", 4);
  expect(received.mock.calls.map(([id]) => id)).toEqual([3, 4]);
});
