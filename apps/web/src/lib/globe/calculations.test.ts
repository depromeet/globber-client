import { expect, it } from "vitest";

import { isFacingCamera } from "./calculations";

const POV = { lat: 0, lng: 0, altitude: 2.5 };

it("카메라 바로 아래 지점은 앞면이다", () => {
  expect(isFacingCamera(0, 0, POV)).toBe(true);
});

it("카메라 반대편 지점은 뒷면이다", () => {
  expect(isFacingCamera(0, 180, POV)).toBe(false);
  expect(isFacingCamera(10, -170, POV)).toBe(false);
});

it("중심각이 90도보다 작아도 카메라 접선 밖이면 뒷면이다", () => {
  // altitude 2.5에서 보이는 한계는 cos 중심각 > 1 / 3.5, 약 73.4도
  expect(isFacingCamera(0, 70, POV)).toBe(true);
  expect(isFacingCamera(0, 76, POV)).toBe(false);
});

it("카메라가 멀어질수록 더 넓은 범위가 앞면이다", () => {
  expect(isFacingCamera(0, 80, POV)).toBe(false);
  expect(isFacingCamera(0, 80, { ...POV, altitude: 20 })).toBe(true);
});

it("경도가 ±180도를 넘어가도 같은 방향으로 판단한다", () => {
  expect(isFacingCamera(0, -175, { lat: 0, lng: 175, altitude: 2.5 })).toBe(true);
});
