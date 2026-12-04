import type { GlobeInstance } from "globe.gl";
import { expect, it } from "vitest";

import { EFFECTIVE_WIDTH_RATIO, OVERLAP_THRESHOLD_RATIO } from "@/constants/clusteringConstants";
import { estimateBubbleWidth } from "@/lib/globe/calculations";

import { createCountryClusters } from "./clusterCreators";
import { clusterLocations } from "./clusteringAlgorithm";

const FRANCE = { id: "FRA", name: "프랑스", flag: "🇫🇷", lat: 46, lng: 2, color: "blue" };
const GERMANY = { id: "DEU", name: "독일", flag: "🇩🇪", lat: 51, lng: 10, color: "blue" };

// 모든 국가를 같은 화면 좌표로 돌려줘 화면 겹침만으로는 무조건 묶이는 상황을 만듦
const createGlobeRef = (pointOfView?: () => unknown) => ({
  current: {
    getScreenCoords: () => ({ x: 100, y: 100 }),
    ...(pointOfView && { pointOfView }),
  } as unknown as GlobeInstance,
});

const clusterIds = (pointOfView?: () => unknown) =>
  clusterLocations([FRANCE, GERMANY], createGlobeRef(pointOfView))
    .map(({ id }) => id)
    .sort();

it("화면에서 겹쳐도 뒷면 국가는 앞면 국가와 대륙 클러스터로 묶지 않는다 (GLB-231)", () => {
  // 대서양 위 시점에서 프랑스는 앞면, 독일은 뒷면(cos 중심각 약 0.215 < 1 / 3.5)
  expect(clusterIds(() => ({ lat: 0, lng: -60, altitude: 2.5 }))).toEqual(["country_DEU", "country_FRA"]);
});

it("앞면 국가끼리 화면에서 겹치면 기존처럼 대륙 클러스터로 묶는다", () => {
  const ids = clusterIds(() => ({ lat: 48, lng: 5, altitude: 2.5 }));
  expect(ids).toHaveLength(1);
  expect(ids[0]).toMatch(/^continent_/);
});

it.each([
  ["pointOfView가 없으면", undefined],
  ["시점 값이 유한하지 않으면", () => ({ lat: Number.NaN, lng: -60, altitude: 2.5 })],
  [
    "시점 조회가 실패하면",
    () => {
      throw new Error("not ready");
    },
  ],
])("%s 모두 앞면으로 보고 기존처럼 겹침을 판단한다", (_, pointOfView) => {
  const ids = clusterIds(pointOfView);
  expect(ids).toHaveLength(1);
  expect(ids[0]).toMatch(/^continent_/);
});

const KOREA = { id: "KOR", name: "서울", flag: "🇰🇷", lat: 37.5, lng: 127, color: "blue" };
const JAPAN = { id: "JPN", name: "도쿄", flag: "🇯🇵", lat: 35.7, lng: 139.7, color: "blue" };
const TAIWAN = { id: "TWN", name: "타이베이", flag: "🇹🇼", lat: 25, lng: 121.5, color: "blue" };
const EAST_ASIA = [KOREA, JAPAN, TAIWAN];

// 화면 겹침 기준 거리(두 라벨의 유효 너비 합 x 비율)
const overlapThreshold = (a: typeof KOREA, b: typeof KOREA) => {
  const [clusterA, clusterB] = createCountryClusters([a, b]);
  return (
    (estimateBubbleWidth(clusterA) + estimateBubbleWidth(clusterB)) * EFFECTIVE_WIDTH_RATIO * OVERLAP_THRESHOLD_RATIO
  );
};

const clusterWithScreenX = (screenX: Record<string, number>) =>
  clusterLocations(EAST_ASIA, {
    current: {
      getScreenCoords: (lat: number) => ({
        x: screenX[EAST_ASIA.find(country => country.lat === lat)?.id ?? ""] ?? 0,
        y: 0,
      }),
      pointOfView: () => ({ lat: 33, lng: 130, altitude: 2.5 }),
    } as unknown as GlobeInstance,
  });

it("같은 국가가 묶인 대륙 클러스터는 화면 위치가 달라도 내용이 같다 (GLB-296)", () => {
  // 한국이 일본·대만과 모두 겹치는 화면
  const together = clusterWithScreenX({ KOR: 0, JPN: 0, TWN: 0 });
  // 한국-대만-일본 순으로만 이어져 겹침 탐색 순서가 바뀌는 화면(회전 중 화면 좌표 변화)
  const chained = clusterWithScreenX({
    KOR: 0,
    TWN: overlapThreshold(KOREA, TAIWAN) * 0.9,
    JPN: overlapThreshold(KOREA, TAIWAN) * 0.9 + overlapThreshold(TAIWAN, JAPAN) * 0.9,
  });

  expect(together).toHaveLength(1);
  expect(chained).toHaveLength(1);
  expect(chained[0].id).toBe(together[0].id);
  expect(chained[0]).toEqual(together[0]);
});
