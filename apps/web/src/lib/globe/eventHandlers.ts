/**
 * @file eventHandlers.ts
 * @description Globe 이벤트 핸들러 팩토리 함수들
 * @responsibility 클러스터 선택, 회전, 줌 이벤트 핸들러 생성 로직 제공
 */

import type React from "react";

import type { CountryData } from "@globber/shared/types/travelPatterns";

import {
  AUTO_CLUSTER_DELAY,
  ROTATION_SMOOTHING_FACTOR,
  ROTATION_UPDATE_THRESHOLD,
  ZOOM_ANIMATION_DURATION,
  ZOOM_LEVELS,
} from "@/constants/clusteringConstants";
import type { ClusterData, ClusteringState } from "@/types/clustering";

import { isSignificantRotation } from "./calculations";

/**
 * 클러스터 모드 전환 핸들러 생성
 * @param setState - 클러스터링 상태 업데이트 함수
 * @param setSelectionStack - 선택 스택 업데이트 함수
 * @param setLastRotation - 마지막 회전 위치 업데이트 함수
 * @param selectedClusterData - 현재 선택된 클러스터 데이터
 * @param currentZoomRef - 현재 줌 레벨 ref (stale closure 방지)
 * @param setZoomStack - 줌 스택 업데이트 함수
 * @param onSelectedDataChange - 선택 데이터 변경 콜백
 * @returns 클러스터 선택 핸들러 함수
 * @responsibility 클러스터 클릭 시 모드 전환 및 상태 업데이트
 *
 * @description
 * - continent_cluster 클릭: 국가 모드로 전환하고 스택에 추가
 * - country_cluster 클릭: 도시 모드로 전환하고 줌 애니메이션 실행
 * - individual_city 클릭: 해당 도시의 items 반환
 */
export const createClusterTransitionHandler = (
  setState: React.Dispatch<React.SetStateAction<ClusteringState>>,
  setSelectionStack: React.Dispatch<React.SetStateAction<(CountryData[] | null)[]>>,
  selectedClusterData: CountryData[] | undefined,
  currentZoomRef: React.RefObject<number>,
  setZoomStack: React.Dispatch<React.SetStateAction<number[]>>,
  onSelectedDataChange: (data: CountryData[] | null) => void,
  zoomAnimTimerRef: React.MutableRefObject<NodeJS.Timeout | null>
) => {
  return (cluster: ClusterData) => {
    const { clusterType, items, id } = cluster;

    // 대륙 클러스터 클릭 시
    if (clusterType === "continent_cluster") {
      // 클러스터에 속한 국가 ID 추출 → continent_cluster 재병합 방지용
      const countryIds = new Set(items.map(item => item.id));

      setState(prev => ({
        ...prev,
        mode: "country",
        expandedCountry: null,
        selectedCluster: null,
        clickBasedExpansion: false,
        lastInteraction: Date.now(),
        expandedContinentCountryIds: countryIds,
      }));

      return items;
    }

    // 국가 클러스터 클릭 시
    if (clusterType === "country_cluster") {
      setState(prev => ({
        ...prev,
        mode: "city",
        expandedCountry: id.replace("country_", ""),
        selectedCluster: id,
        clickBasedExpansion: true,
        lastInteraction: Date.now(),
        isZoomAnimating: true,
      }));

      // 줌 애니메이션 완료 후 isZoomAnimating false로 설정
      if (zoomAnimTimerRef.current) clearTimeout(zoomAnimTimerRef.current);
      zoomAnimTimerRef.current = setTimeout(() => {
        setState(prev => ({
          ...prev,
          isZoomAnimating: false,
        }));
      }, ZOOM_ANIMATION_DURATION);

      setZoomStack(prev => [...prev, currentZoomRef.current]);
      setSelectionStack(stack => [...stack, selectedClusterData || null]);
      onSelectedDataChange(items);

      return items;
    }

    return items;
  };
};

type GlobeRotationRefs = {
  modeRef: React.RefObject<string>;
  selectedClusterRef: React.RefObject<string | null>;
  lastRotationRef: React.RefObject<{ lat: number; lng: number }>;
  isZoomAnimatingRef: React.RefObject<boolean>;
  /** 줌 애니메이션 중 마지막으로 받은 카메라 좌표. 애니메이션이 끝난 뒤 첫 회전의 기준점으로 쓴다 */
  animationEndRotationRef: React.MutableRefObject<{ lat: number; lng: number } | null>;
};

/**
 * 지구본 회전 핸들러 생성
 * @param setState - 클러스터링 상태 업데이트 함수
 * @param setSelectionStack - 선택 스택 업데이트 함수
 * @param setLastRotation - 마지막 회전 위치 업데이트 함수
 * @param refs - 최신 상태를 읽기 위한 ref 객체 묶음
 * @param onSelectionStackChange - 선택 스택 변경 콜백 (선택)
 * @returns 회전 핸들러 함수
 * @responsibility 지구본 회전 감지 및 모드 전환 처리
 *
 * @description
 * - 줌 애니메이션 중에는 회전 무시
 * - 도시 모드에서 의미있는 회전 감지 시 국가 모드로 복귀
 * - 일반 모드에서는 부드러운 회전 추적만 수행
 * - refs를 통해 항상 최신 상태값을 읽어 stale closure 방지
 */
export const createGlobeRotationHandler = (
  setState: React.Dispatch<React.SetStateAction<ClusteringState>>,
  setSelectionStack: React.Dispatch<React.SetStateAction<(CountryData[] | null)[]>>,
  setLastRotation: React.Dispatch<React.SetStateAction<{ lat: number; lng: number }>>,
  refs: GlobeRotationRefs,
  onSelectionStackChange?: (newStack: (CountryData[] | null)[]) => void,
  rotationTimerRef?: React.MutableRefObject<NodeJS.Timeout | null>,
  setZoomStack?: React.Dispatch<React.SetStateAction<number[]>>
) => {
  return (lat: number, lng: number) => {
    const { modeRef, selectedClusterRef, lastRotationRef, isZoomAnimatingRef, animationEndRotationRef } = refs;

    const mode = modeRef.current;
    const selectedCluster = selectedClusterRef.current;
    const isZoomAnimating = isZoomAnimatingRef.current;

    // 줌 애니메이션 중에는 회전 이벤트를 무시하되, 카메라가 도착한 좌표는 기억해 둔다
    if (isZoomAnimating) {
      animationEndRotationRef.current = { lat, lng };
      return;
    }

    // 카메라가 클러스터 쪽으로 이동했으므로 이동 전 기준점 대신 도착 좌표를 기준으로 판정한다.
    // 그렇지 않으면 살짝만 돌려도 큰 회전으로 판단된다
    let { lat: lastLat, lng: lastLng } = lastRotationRef.current;
    const animationEndRotation = animationEndRotationRef.current;
    if (animationEndRotation) {
      animationEndRotationRef.current = null;
      ({ lat: lastLat, lng: lastLng } = animationEndRotation);
      setLastRotation(animationEndRotation);
    }

    // 도시 모드에서 회전 감지
    if (mode === "city" && selectedCluster) {
      const isRotated = isSignificantRotation(lat, lng, lastLat, lastLng);

      if (isRotated) {
        if (rotationTimerRef?.current) clearTimeout(rotationTimerRef.current);

        const timer = setTimeout(() => {
          // 모드를 국가로 변경, 대륙 클러스터 확장 상태도 초기화
          setState(prev => ({
            ...prev,
            mode: "country",
            expandedCountry: null,
            selectedCluster: null,
            clickBasedExpansion: false,
            lastInteraction: Date.now(),
            expandedContinentCountryIds: new Set(),
          }));

          // 선택 스택 되돌리기
          setSelectionStack(stack => {
            const newStack = stack.length === 0 ? stack : stack.slice(0, -1);
            if (onSelectionStackChange) onSelectionStackChange(newStack);
            return newStack;
          });

          // zoomStack도 selectionStack과 함께 pop하여 동기화 (급격한 zoom out 방지)
          if (setZoomStack) {
            setZoomStack(s => (s.length === 0 ? s : s.slice(0, -1)));
          }
        }, AUTO_CLUSTER_DELAY);

        if (rotationTimerRef) rotationTimerRef.current = timer;
        setLastRotation({ lat, lng });
      }
    } else {
      // 일반 모드에서는 부드러운 회전 추적
      const latDiff = Math.abs(lat - lastLat);
      const lngDiff = Math.abs(lng - lastLng);

      if (latDiff > ROTATION_UPDATE_THRESHOLD || lngDiff > ROTATION_UPDATE_THRESHOLD) {
        setLastRotation(prev => ({
          lat: prev.lat + (lat - prev.lat) * ROTATION_SMOOTHING_FACTOR,
          lng: prev.lng + (lng - prev.lng) * ROTATION_SMOOTHING_FACTOR,
        }));
      }
    }
  };
};

type ZoomHandlerRefs = {
  zoomStackRef: React.RefObject<number[]>;
  selectionStackRef: React.RefObject<(CountryData[] | null)[]>;
  prevZoomRef: React.RefObject<number>;
  modeRef: React.RefObject<string>;
  isZoomAnimatingRef: React.RefObject<boolean>;
};

/**
 * 도시 모드에서 줌아웃으로 국가 모드에 복귀해야 하는지 판단
 * @param zoom - 현재 줌 레벨
 * @param isZoomAnimating - 도시 모드 진입 줌 애니메이션 진행 여부
 * @returns 국가 모드로 복귀해야 하면 true
 *
 * @description
 * - 페이지가 돌아가기 버튼을 숨기는 기준(ZOOM_THRESHOLD)과 같은 값을 써서 화면 상태와 버튼 상태를 맞춤 (GLB-179)
 * - 도시 모드 진입 애니메이션은 기준값보다 먼 곳에서 출발하므로 애니메이션 중에는 복귀하지 않음
 */
export const shouldExitCityModeOnZoom = (zoom: number, isZoomAnimating: boolean): boolean =>
  !isZoomAnimating && zoom >= ZOOM_LEVELS.ZOOM_THRESHOLD;

/**
 * 줌 변경 핸들러 생성
 * @param setState - 클러스터링 상태 업데이트 함수
 * @param setZoomStack - 줌 스택 업데이트 함수
 * @param setSelectionStack - 선택 스택 업데이트 함수
 * @param refs - 최신 상태를 읽기 위한 ref 객체 묶음 (stale closure 방지)
 * @param onSnapZoomChange - 스냅 줌 변경 콜백
 * @param onSelectedDataChange - 선택 데이터 변경 콜백
 * @param onExitCityMode - 도시 모드에서 기준값 이상으로 줌아웃했을 때 호출할 국가 모드 복귀 함수 (돌아가기 버튼과 같은 초기화)
 * @returns 줌 변경 핸들러 함수
 * @responsibility 줌 레벨에 따른 모드 전환 및 스냅 복원 처리
 *
 * @description
 * - 도시 모드에서는 기준값 이상으로 줌아웃했을 때만 국가 모드로 복귀하고 그 외 줌 변경은 무시
 * - 일정 줌 레벨 이상이면 대륙 모드로 전환 및 스택 초기화
 * - 줌아웃 감지 + 스택이 있으면 직전 단계로 스냅 복원
 * - refs를 통해 항상 최신 상태값을 읽어 stale closure 방지
 */
export const createZoomChangeHandler = (
  setState: React.Dispatch<React.SetStateAction<ClusteringState>>,
  setZoomStack: React.Dispatch<React.SetStateAction<number[]>>,
  setSelectionStack: React.Dispatch<React.SetStateAction<(CountryData[] | null)[]>>,
  refs: ZoomHandlerRefs,
  onSnapZoomChange: (zoom: number | null) => void,
  onSelectedDataChange: (data: CountryData[] | null) => void,
  onExitCityMode: () => void
) => {
  return (newZoomLevel: number) => {
    const rounded = Number(newZoomLevel.toFixed(2));
    const zoomStack = refs.zoomStackRef.current;

    if (refs.modeRef.current === "city") {
      // 페이지는 이 기준에서 돌아가기 버튼을 숨기므로 도시 모드도 함께 끝내야 라벨만 남지 않음 (GLB-179)
      if (shouldExitCityModeOnZoom(rounded, refs.isZoomAnimatingRef.current)) {
        onExitCityMode();
        return { exitedCityMode: true, newZoom: rounded };
      }
      return { newZoom: rounded };
    }

    // 줌아웃 감지 + 스택이 있으면 직전 단계로 스냅 복원
    if (rounded > refs.prevZoomRef.current + ZOOM_LEVELS.THRESHOLDS.ZOOM_DETECTION && zoomStack.length > 0) {
      const last = zoomStack[zoomStack.length - 1];
      const currentSelectionStack = refs.selectionStackRef.current;
      const newSelectionStack =
        currentSelectionStack.length === 0 ? currentSelectionStack : currentSelectionStack.slice(0, -1);
      const parent = newSelectionStack.length > 0 ? newSelectionStack[newSelectionStack.length - 1] : null;

      // 줌아웃으로 상위 단계 복귀 시 대륙 클러스터 확장 상태 초기화
      setState(prev => ({ ...prev, expandedContinentCountryIds: new Set() }));
      onSnapZoomChange(last);
      onSelectedDataChange(parent);
      setZoomStack(s => s.slice(0, -1));
      setSelectionStack(newSelectionStack);

      return { snapped: true };
    }

    return { newZoom: rounded };
  };
};

// ============================================
// DOM 클릭 핸들러
// ============================================

/**
 * 클러스터 클릭 핸들러 생성
 * @param clusterId - 클릭된 클러스터 ID
 * @param onClusterClick - 클러스터 클릭 콜백
 * @returns 클릭 이벤트 핸들러
 * @responsibility DOM 클릭 이벤트 차단 및 클러스터 콜백 위임
 */
export const createClusterDOMClickHandler = (clusterId: string, onClusterClick: (clusterId: string) => void) => {
  return (event: MouseEvent) => {
    event.preventDefault();
    event.stopPropagation();

    onClusterClick(clusterId);
  };
};

/**
 * 도시 클릭 시 이동할 경로 생성
 * @param cityName - 도시명 (형식: "도시명, 국가명")
 * @param cityId - 도시 ID
 * @param hasRecords - 기록 존재 여부
 * @param uuid - 사용자 UUID (선택)
 * @returns 이동할 경로
 * @responsibility 기록 유무에 따른 이동 경로 결정
 *
 * @description
 * - 기록 있음: 엔드뷰(상세 기록)로 이동
 * - 기록 없음: 기록하기 페이지로 이동
 */
export const buildCityNavigationPath = (
  cityName: string,
  cityId?: number,
  hasRecords: boolean = true,
  uuid?: string
): string => {
  if (hasRecords && cityId) return uuid ? `/record/${cityId}?uuid=${uuid}` : `/record/${cityId}`;

  const parts = cityName.split(",").map(s => s.trim());
  const params = new URLSearchParams();
  if (cityId) params.set("cityId", String(cityId));
  params.set("city", parts[0]);
  params.set("country", parts[1] || "");

  return `/image-metadata?${params.toString()}`;
};

/**
 * 도시 클릭 핸들러 생성
 * @param cityName - 도시명 (형식: "도시명, 국가명")
 * @param cityId - 도시 ID
 * @param hasRecords - 기록 존재 여부
 * @param onNavigate - 네비게이션 콜백
 * @param disableCityClick - 도시 클릭 비활성화 여부
 * @param uuid - 사용자 UUID (선택)
 * @returns 클릭 이벤트 핸들러
 * @responsibility 도시 DOM 클릭 이벤트 처리 및 페이지 이동
 *
 * @description
 * - 기록 있음: 상세 기록 뷰로 이동
 * - 기록 없음: 기록하기 페이지로 이동
 * - disableCityClick이 true면 클릭 무시
 */
export const createCityClickHandler = (
  cityName: string,
  cityId?: number,
  hasRecords: boolean = true,
  onNavigate?: (path: string) => void,
  disableCityClick?: boolean,
  uuid?: string
) => {
  return (event: MouseEvent) => {
    event.preventDefault();
    event.stopPropagation();

    if (disableCityClick) return;

    const path = buildCityNavigationPath(cityName, cityId, hasRecords, uuid);

    if (onNavigate) onNavigate(path);
    else window.location.href = path;
  };
};

/**
 * 라벨 안의 role="button" 요소(도시 '+' 버튼 등)를 Enter·Space로 누를 수 있게 한다 (GLB-346)
 * 라벨 HTML은 문자열로 그려 button 요소가 아니므로, 키를 누르면 라벨의 click 처리로 넘긴다
 */
export const createLabelButtonKeyHandler = (label: HTMLElement) => {
  return (event: KeyboardEvent) => {
    if (event.key !== "Enter" && event.key !== " ") return;
    const target = event.target as Element | null;
    if (!target?.closest?.('[role="button"]')) return;
    // Space가 화면을 스크롤하지 않도록 막는다
    event.preventDefault();
    label.click();
  };
};
