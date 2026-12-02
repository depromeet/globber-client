import { expect, it } from "vitest";

import { ApiError } from "@/lib/apiClient";

import { getSharedGlobeErrorPath } from "./sharedGlobeErrorPath";

const CURRENT_PATH = "/globe/abc?ref=share";
const SERVER_ERROR_PATH = `/error?type=500&from=${encodeURIComponent(CURRENT_PATH)}`;

const apiError = (status: number) => new ApiError("failed", status, "/api/v1/globes/abc");

it("401은 다시 열 주소 없이 로그인 만료 화면으로 보낸다", () => {
  expect(getSharedGlobeErrorPath(apiError(401), CURRENT_PATH)).toBe("/error?type=401");
});

it.each([403, 404])("%i는 없는 지구본과 같은 404 화면으로 보낸다", status => {
  expect(getSharedGlobeErrorPath(apiError(status), CURRENT_PATH)).toBe("/error?type=404");
});

it.each([500, 503, 408])("%i는 현재 주소를 다시 시도 대상으로 넘겨 500 화면으로 보낸다", status => {
  expect(getSharedGlobeErrorPath(apiError(status), CURRENT_PATH)).toBe(SERVER_ERROR_PATH);
});

it.each([400, 409, 429])("오류 화면 종류로 분류되지 않는 %i도 500 화면으로 보낸다", status => {
  expect(getSharedGlobeErrorPath(apiError(status), CURRENT_PATH)).toBe(SERVER_ERROR_PATH);
});

it("ApiError가 아닌 네트워크 오류도 500 화면으로 보낸다", () => {
  expect(getSharedGlobeErrorPath(new TypeError("Failed to fetch"), CURRENT_PATH)).toBe(SERVER_ERROR_PATH);
});
