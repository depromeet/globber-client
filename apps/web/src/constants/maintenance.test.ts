import { afterEach, expect, it, vi } from "vitest";

const loadDetails = async (env: Record<string, string | undefined>) => {
  vi.resetModules();
  vi.doMock("@/config/env", () => ({ env }));
  const { getMaintenanceDetails } = await import("./maintenance");
  return Object.fromEntries(getMaintenanceDetails().map(({ label, value }) => [label, value]));
};

afterEach(() => vi.doUnmock("@/config/env"));

it("점검 내용·재개 예정을 정하지 않으면 일반 문구를 쓴다 (GLB-350)", async () => {
  const details = await loadDetails({});
  expect(details["점검 내용"]).toBe("서비스 안정화 작업");
  expect(details["재개 예정"]).toBe("작업 완료 즉시");
});

it("환경 변수로 정한 점검 내용·재개 예정을 보여 준다", async () => {
  const details = await loadDetails({ MAINTENANCE_REASON: "DB 이전", MAINTENANCE_RESUME_AT: "오후 3시" });
  expect(details["점검 내용"]).toBe("DB 이전");
  expect(details["재개 예정"]).toBe("오후 3시");
});
