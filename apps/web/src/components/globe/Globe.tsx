"use client";

import type React from "react";
import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";

import type { GeoJSONFeature, PointOfView } from "@globber/shared/types/geography";
import type { TravelPattern } from "@globber/shared/types/travelPatterns";
import { logger } from "@globber/shared/utils/logger";
import { sendGAEvent } from "@next/third-parties/google";
import type { GlobeInstance } from "globe.gl";

import { Button } from "@/components/common/Button";
import { LoadingSpinner } from "@/components/common/LoadingSpinner";
import { env } from "@/config/env";
import { ZOOM_LEVELS } from "@/constants/clusteringConstants";
import { ANIMATION_DURATION, COLORS, GLOBE_CONFIG, VIEWPORT_DEFAULTS } from "@/constants/globeConfig";
import { type ClusterData, useClustering } from "@/hooks/useClustering";
import { useGlobeState } from "@/hooks/useGlobeState";
import { calculateAnimationDuration, calculateAutoFitCamera } from "@/lib/globe/autoFit";
import {
  createCityClickHandler,
  createClusterDOMClickHandler,
  createLabelButtonKeyHandler,
} from "@/lib/globe/eventHandlers";
import { createGlobeMaterial } from "@/lib/globe/globeMaterial";
import { createLabelElementCache } from "@/lib/globe/labelElementCache";
import { attachLabelPinch } from "@/lib/globe/labelPinch";
import {
  attachThumbnailFallback,
  calculateLabelPosition,
  type CityStyles,
  type ContinentClusterStyles,
  type CountryClusterStyles,
  createCityHTML,
  createContinentClusterHTML,
  createCountryClusterHTML,
} from "@/lib/globe/labelRenderer";
import {
  createContinentClusterStyles,
  createCountryClusterStyles,
  createSingleLabelStyles,
} from "@/lib/globe/labelStyles";
import { smoothOrbitControls } from "@/lib/globe/orbitControls";
import { createZoomPreventListeners, getISOCode, getPolygonColor } from "@/lib/globe/polygonRenderer";
import { getCachedWorldFeatures, loadWorldFeatures } from "@/lib/globe/worldGeoJson";

const GlobeComponent = dynamic(() => import("react-globe.gl"), {
  ssr: false,
});

// 지구본 accessor에 문자열을 넘기면 색이 아니라 데이터의 속성 이름으로 해석되므로, 고정 값도 함수로 넘긴다
// 렌더마다 새 함수를 만들지 않도록 모듈 수준에 둔다
// 폴리곤 옆면을 그리면 비스듬히 볼 때 국경선 옆에 그림자 같은 띠가 생기므로 그리지 않는다 (빈 값이면 옆면 생략)
const getPolygonSideColor = () => "";
const getPolygonStrokeColor = () => COLORS.POLYGON_STROKE;

type GlobeProps = {
  travelPatterns: TravelPattern[];
  currentGlobeIndex: number;
  onClusterSelect?: (cluster: ClusterData) => void;
  onZoomChange?: (zoom: number) => void;
  onInteractionStart?: () => void;
  disableCityClick?: boolean;
  countryThumbnails?: Record<string, string>;
  isMyGlobe?: boolean;
  isFirstGlobe?: boolean;
  uuid?: string;
};

export type GlobeRef = {
  globeRef: React.RefObject<GlobeInstance | null>;
  resetGlobe: () => void;
};

const Globe = forwardRef<GlobeRef, GlobeProps>(
  (
    {
      travelPatterns,
      currentGlobeIndex: _,
      onClusterSelect,
      onZoomChange,
      onInteractionStart,
      disableCityClick,
      countryThumbnails,
      isMyGlobe = true,
      isFirstGlobe = false,
      uuid,
    },
    ref
  ) => {
    const router = useRouter();

    const globeRef = useRef<GlobeInstance | null>(null);
    const containerRef = useRef<HTMLDivElement>(null);
    const isGlobeInitializedRef = useRef(false);
    const hasInteractedRef = useRef(false);

    // 이전에 받은 GeoJSON이 있으면 로딩 없이 바로 그린다
    const [globeLoading, setGlobeLoading] = useState(() => getCachedWorldFeatures() === null);
    const [globeError, setGlobeError] = useState<string | null>(null);
    // 재시도 버튼을 누를 때마다 올려 GeoJSON 요청 effect를 다시 실행한다 (GLB-230)
    const [loadAttempt, setLoadAttempt] = useState(0);
    const [countriesData, setCountriesData] = useState<GeoJSONFeature[]>(() => getCachedWorldFeatures() ?? []);
    const [windowSize, setWindowSize] = useState({
      width: typeof window !== "undefined" ? window.innerWidth : VIEWPORT_DEFAULTS.WIDTH,
      height: typeof window !== "undefined" ? window.innerHeight : VIEWPORT_DEFAULTS.HEIGHT,
    });

    // Globe state 관리
    const {
      zoomLevel,
      selectedClusterData,
      snapZoomTo,
      currentPattern,
      topCountryCities, // topCountry는 초기화 이후 필요한 경우 다른 컴포넌트에서 사용 가능
      updateZoomLevel,
      handleSelectedDataChange,
      handleSnapZoomChange,
      resetGlobeState,
    } = useGlobeState(travelPatterns);

    // 클러스터링 시스템 사용
    const {
      visibleItems,
      handleClusterSelect,
      handleZoomChange,
      handleGlobeRotation,
      resetGlobe: resetClustering,
    } = useClustering({
      countries: currentPattern?.countries || [],
      zoomLevel,
      selectedClusterData: selectedClusterData || undefined,
      globeRef,
      onSelectedDataChange: handleSelectedDataChange,
      onSnapZoomChange: handleSnapZoomChange,
      countryThumbnails,
    });

    // 부모 컴포넌트에 globeRef와 리셋 함수들 노출
    useImperativeHandle(ref, () => ({
      globeRef,
      resetGlobe: () => {
        resetGlobeState();
        resetClustering();
      },
    }));

    const [globeMaterial] = useState(createGlobeMaterial);

    // 지구본 props에 매 렌더마다 새 함수를 넘기면 국가 폴리곤 전체를 다시 계산하므로 참조를 고정한다
    const currentCountries = currentPattern?.countries;
    const getPolygonCapColor = useCallback(
      (feature: unknown) => getPolygonColor(feature as GeoJSONFeature, currentCountries || [], getISOCode),
      [currentCountries]
    );

    const labelCacheRef = useRef<ReturnType<typeof createLabelElementCache> | null>(null);
    const labelInteractionRef = useRef({ handleClusterSelect, onClusterSelect, router });
    labelInteractionRef.current = { handleClusterSelect, onClusterSelect, router };

    useEffect(() => {
      labelCacheRef.current?.retain(new Set(visibleItems.map(({ id }) => id)));
    }, [visibleItems]);

    useEffect(() => () => labelCacheRef.current?.retain(new Set()), []);

    // globe.gl은 언마운트 때 애니메이션만 멈추고 WebGL 렌더러는 그대로 둔다.
    // 리스트·지구본 보기를 오가면 WebGL 컨텍스트가 쌓이므로 직접 해제한다 (GLB-207)
    // 언마운트 시점에는 globeRef가 이미 비어 있을 수 있어, 렌더러를 미리 담아 둔다
    const rendererRef = useRef<ReturnType<GlobeInstance["renderer"]> | null>(null);
    useEffect(() => {
      const renderer = globeRef.current?.renderer?.();
      if (renderer) rendererRef.current = renderer;
    });
    useEffect(
      () => () => {
        const renderer = rendererRef.current ?? globeRef.current?.renderer?.();
        rendererRef.current = null;
        if (!renderer) return;
        try {
          renderer.dispose();
          renderer.forceContextLoss();
        } catch {
          // 이미 해제된 렌더러면 무시
        }
      },
      []
    );

    // HTML 요소 렌더링
    const renderHtmlElement = useCallback(
      (d: unknown) => {
        const clusterData = d as ClusterData;

        // SSR 환경에서는 빈 div 반환
        if (typeof window === "undefined" || typeof document === "undefined")
          return new Proxy({} as HTMLDivElement, {
            get: () => () => {},
          });

        const { angleOffset, dynamicDistance } = calculateLabelPosition(clusterData, visibleItems);
        labelCacheRef.current ??= createLabelElementCache(document);
        const signature = JSON.stringify([
          clusterData.name,
          clusterData.flag,
          clusterData.clusterType,
          clusterData.items,
          clusterData.count,
          clusterData.hasRecords,
          clusterData.thumbnailUrl,
          clusterData.recordCount,
          angleOffset,
          dynamicDistance,
          isMyGlobe,
          isFirstGlobe,
          disableCityClick,
          uuid,
        ]);
        const { element: el, signal, shouldRender, isNew } = labelCacheRef.current.get(clusterData.id, signature);
        if (!shouldRender) return el;
        // HTML 컨테이너는 정확히 지구본의 좌표에 위치 (0,0 기준점)
        el.style.position = "absolute";
        el.style.top = "0px";
        el.style.left = "0px";
        el.style.width = "0px";
        el.style.height = "0px";
        el.style.overflow = "visible";
        el.style.pointerEvents = "none"; // 컨테이너는 이벤트 차단
        el.style.zIndex = "999";
        if (isNew) attachThumbnailFallback(el);

        let styles: CityStyles | ContinentClusterStyles | CountryClusterStyles;

        // ClusterData의 hasRecords 확인
        const hasRecords = clusterData.hasRecords ?? false;
        // 타인의 지구본이거나 최초 지구본이고 기록이 없는 경우 우측 패딩 12px, 그 외는 30px
        const shouldHidePlusButton = (!isMyGlobe || isFirstGlobe) && !hasRecords;
        const rightPadding = shouldHidePlusButton ? 12 : 30;

        if (clusterData.clusterType === "continent_cluster") {
          styles = createContinentClusterStyles(0, angleOffset, dynamicDistance);
        } else if (clusterData.clusterType === "country_cluster") {
          styles = createCountryClusterStyles(0, angleOffset, dynamicDistance, rightPadding);
        } else {
          // 개별 도시는 기존 스타일 유지
          styles = createSingleLabelStyles(0, angleOffset, dynamicDistance, rightPadding);
        }

        if (clusterData.clusterType === "individual_city") {
          // 개별 도시 표시
          const cityName = clusterData.name.split(",")[0];
          // ClusterData 자체의 값 사용
          const cityHasRecords = clusterData.hasRecords ?? false;
          const thumbnailUrl = clusterData.thumbnailUrl;
          const cityId = clusterData.items?.[0]?.cityId;
          const recordCount = clusterData.recordCount;

          el.innerHTML = createCityHTML(
            styles as CityStyles,
            clusterData.flag,
            cityName,
            cityHasRecords,
            thumbnailUrl,
            isMyGlobe,
            isFirstGlobe,
            recordCount
          );

          // 타인의 지구본에서 기록이 없는 경우 클릭 비활성화
          const shouldDisableClick = !isMyGlobe && !cityHasRecords;

          if (!shouldDisableClick) {
            // 온보딩 지구본처럼 도시 클릭을 막은 화면에서는 홈 화면용 GA 이벤트를 보내지 않음 (GLB-246)
            el.addEventListener(
              "click",
              () => {
                if (disableCityClick) return;
                if (cityHasRecords) {
                  sendGAEvent("event", "home_globe_city_detail", {
                    flow: "home",
                    screen: isMyGlobe ? "globe_main" : "globe_other",
                    click_code: isMyGlobe ? "home.globe.city.detail" : "home.other.globe.city.detail",
                  });
                } else {
                  sendGAEvent("event", "home_record_add", {
                    flow: "home",
                    screen: "globe_main",
                    click_code: "home.globe.city.add",
                    entry: "globe_city",
                  });
                }
              },
              { signal }
            );
            const clickHandler = createCityClickHandler(
              clusterData.name,
              cityId,
              cityHasRecords,
              path => labelInteractionRef.current.router.push(path),
              disableCityClick,
              uuid
            );
            el.addEventListener("click", clickHandler, { signal });
            // 키보드로 포커스한 '+' 버튼도 Enter·Space로 누를 수 있게 한다 (GLB-346)
            el.addEventListener("keydown", createLabelButtonKeyHandler(el), { signal });
          }
        } else if (clusterData.clusterType === "continent_cluster") {
          // 대륙 클러스터 표시 (텍스트로 +숫자)
          el.innerHTML = createContinentClusterHTML(styles as ContinentClusterStyles, clusterData.name);

          // 대륙 클러스터 클릭 시 국가 클러스터로 쪼개기
          // clusteredData.find()는 배열 순서 변경 시 잘못된 클러스터를 반환할 수 있으므로
          // 클로저에 캡처된 clusterData를 직접 사용
          const clickHandler = createClusterDOMClickHandler(clusterData.id, () => {
            const { handleClusterSelect, onClusterSelect } = labelInteractionRef.current;
            sendGAEvent("event", "home_globe_continent_select", {
              flow: "home",
              screen: isMyGlobe ? "globe_main" : "globe_other",
              click_code: isMyGlobe ? "home.globe.continent.select" : "home.other.globe.continent.select",
            });

            const cluster = clusterData;
            if (cluster && handleClusterSelect && globeRef.current) {
              const clusterItems = handleClusterSelect(cluster);
              onClusterSelect?.(cluster);

              // 국가별로 그룹핑하여 각 국가의 중심점 계산
              const countryGroups = new Map<string, typeof clusterItems>();
              clusterItems.forEach(item => {
                if (!countryGroups.has(item.id)) {
                  countryGroups.set(item.id, []);
                }
                countryGroups.get(item.id)?.push(item);
              });

              // 각 국가의 중심점
              const countryCenters = Array.from(countryGroups.values()).map(countryItems => {
                const centerLat = countryItems.reduce((sum, item) => sum + item.lat, 0) / countryItems.length;
                const centerLng = countryItems.reduce((sum, item) => sum + item.lng, 0) / countryItems.length;
                return {
                  ...countryItems[0],
                  lat: centerLat,
                  lng: centerLng,
                };
              });

              // 국가들이 모두 보이도록 자동 줌인
              const autoFitCamera = calculateAutoFitCamera(countryCenters);
              const currentPov = globeRef.current.pointOfView();

              const animationDuration = calculateAnimationDuration(
                currentPov.lat || 0,
                currentPov.lng || 0,
                currentPov.altitude || 2.5,
                autoFitCamera.lat,
                autoFitCamera.lng,
                autoFitCamera.altitude
              );

              globeRef.current.pointOfView(
                {
                  lat: autoFitCamera.lat,
                  lng: autoFitCamera.lng,
                  altitude: autoFitCamera.altitude,
                },
                animationDuration
              );
            }
          });
          el.addEventListener("click", clickHandler, { signal });
        } else if (clusterData.clusterType === "country_cluster") {
          // 국가 클러스터 표시 (원 안의 숫자)
          // ClusterData 자체의 hasRecords와 thumbnailUrl 사용
          const countryHasRecords = clusterData.hasRecords ?? false;
          const thumbnailUrl = clusterData.thumbnailUrl;

          el.innerHTML = createCountryClusterHTML(
            styles as CountryClusterStyles,
            clusterData.name,
            clusterData.count,
            clusterData.flag,
            countryHasRecords,
            thumbnailUrl,
            isMyGlobe,
            isFirstGlobe
          );

          const clickHandler = createClusterDOMClickHandler(clusterData.id, () => {
            const { handleClusterSelect, onClusterSelect } = labelInteractionRef.current;
            sendGAEvent("event", "home_globe_country_select", {
              flow: "home",
              screen: isMyGlobe ? "globe_main" : "globe_other",
              click_code: isMyGlobe ? "home.globe.country.select" : "home.other.globe.country.select",
            });

            const cluster = clusterData;
            if (cluster && handleClusterSelect) {
              const clusterItems = handleClusterSelect(cluster);
              onClusterSelect?.(cluster);

              // 자동 fit 기능: 클러스터의 도시들이 모두 보이도록 카메라 이동
              if (clusterItems && clusterItems.length > 0 && globeRef.current) {
                const autoFitCamera = calculateAutoFitCamera(clusterItems);
                const currentPov = globeRef.current.pointOfView();

                const animationDuration = calculateAnimationDuration(
                  currentPov.lat || 0,
                  currentPov.lng || 0,
                  currentPov.altitude || 2.5,
                  autoFitCamera.lat,
                  autoFitCamera.lng,
                  autoFitCamera.altitude
                );

                // 부드러운 카메라 이동
                globeRef.current.pointOfView(
                  {
                    lat: autoFitCamera.lat,
                    lng: autoFitCamera.lng,
                    altitude: autoFitCamera.altitude,
                  },
                  animationDuration
                );
              }
            }
          });
          el.addEventListener("click", clickHandler, { signal });
        }

        return el;
      },
      [visibleItems, disableCityClick, isFirstGlobe, isMyGlobe, uuid]
    );

    const renderHtmlElementRef = useRef(renderHtmlElement);
    renderHtmlElementRef.current = renderHtmlElement;
    const getHtmlElement = useCallback((data: unknown) => renderHtmlElementRef.current(data), []);

    useEffect(() => {
      // 데이터가 같아도 소유권이나 클릭 옵션 변경은 기존 DOM에 반영한다.
      visibleItems.forEach(item => renderHtmlElement(item));
    }, [visibleItems, renderHtmlElement]);

    // 줌 변경 핸들러
    const handleZoomChangeInternal = useCallback(
      (pov: PointOfView) => {
        if (pov && typeof pov.altitude === "number") {
          let newZoom = pov.altitude;

          // 줌 범위 제한
          if (newZoom < GLOBE_CONFIG.MIN_ZOOM) {
            newZoom = GLOBE_CONFIG.MIN_ZOOM;
            if (globeRef.current) {
              globeRef.current.pointOfView({ altitude: GLOBE_CONFIG.MIN_ZOOM }, 0);
            }
          } else if (newZoom > ZOOM_LEVELS.DEFAULT) {
            newZoom = ZOOM_LEVELS.DEFAULT;
            if (globeRef.current) {
              globeRef.current.pointOfView({ altitude: ZOOM_LEVELS.DEFAULT }, 0);
            }
          }

          // 외부에서 스냅 지시가 있으면 해당 값으로 고정
          if (typeof snapZoomTo === "number") {
            newZoom = snapZoomTo;
            if (globeRef.current) {
              globeRef.current.pointOfView({ altitude: newZoom }, 0);
            }
          }

          // 줌 레벨 상태 업데이트
          updateZoomLevel(newZoom);
          // 클러스터링 모드 전환 및 스냅 복원 처리
          handleZoomChange(newZoom);
          // 초기 카메라 애니메이션 완료 후에만 외부로 알림 (중간값 노이즈 제거)
          // isZoomed는 updateZoomLevel 이후 다음 렌더에서 반영되므로 직접 계산해서 전달
          if (isGlobeInitializedRef.current) {
            if (!hasInteractedRef.current) {
              hasInteractedRef.current = true;
              onInteractionStart?.();
            }
            const outVal = newZoom < ZOOM_LEVELS.ZOOM_THRESHOLD ? newZoom : ZOOM_LEVELS.DEFAULT;
            onZoomChange?.(outVal);
          }
        }

        // 지구본 회전 감지
        if (pov && typeof pov.lat === "number" && typeof pov.lng === "number") {
          handleGlobeRotation(pov.lat, pov.lng);
        }
      },
      [updateZoomLevel, handleZoomChange, snapZoomTo, onZoomChange, onInteractionStart, handleGlobeRotation]
    );

    // 국가 데이터 로드 (모듈 캐시가 있으면 다시 요청하지 않음)
    // 캐시가 있어도 같은 경로로 상태를 맞춘다: 렌더 시점엔 캐시가 없었는데 effect 전에 다른 지구본의 요청이 끝난 경우를 위해
    useEffect(() => {
      let isActive = true;
      loadWorldFeatures()
        .then(features => {
          if (!isActive) return;
          setCountriesData(features);
          setGlobeLoading(false);
        })
        .catch(error => {
          if (!isActive) return;
          // 원인은 로그에만 남기고 화면에는 고정 문구를 보여 줌 (GLB-240)
          logger.error("국가 데이터 로드 실패:", error);
          setGlobeError("국가 데이터를 불러오지 못했어요.");
          setGlobeLoading(false);
          setCountriesData([]);
        });

      return () => {
        isActive = false;
      };
    }, [loadAttempt]);

    // 실패한 요청은 모듈 캐시에 남지 않으므로 다시 부르면 GeoJSON을 새로 요청한다
    const handleRetryLoad = () => {
      setGlobeError(null);
      setGlobeLoading(true);
      setLoadAttempt(prev => prev + 1);
    };

    // 윈도우 리사이즈 감지
    useEffect(() => {
      if (typeof window === "undefined") return;

      const handleResize = () => {
        setWindowSize({
          width: window.innerWidth,
          height: window.innerHeight,
        });
      };

      window.addEventListener("resize", handleResize);
      return () => window.removeEventListener("resize", handleResize);
    }, []);

    // Globe 초기 설정
    useEffect(() => {
      if (typeof window === "undefined") return;

      // Timer 변수들을 배열로 관리
      const timers: NodeJS.Timeout[] = [];

      // Globe가 완전히 로드될 때까지 반복적으로 시도
      let attempts = 0;
      const maxAttempts = 50; // 최대 5초까지 시도 (100ms * 50)

      const trySetupControls = () => {
        if (globeRef.current && !globeLoading) {
          // 초기 앵커링: Top 1 국가로 카메라 포커싱
          let initialLat = 0;
          let initialLng = 0;

          if (topCountryCities && topCountryCities.length > 0) {
            // Top 1 국가의 중심 좌표 계산
            const centerLat = topCountryCities.reduce((sum, city) => sum + city.lat, 0) / topCountryCities.length;
            const centerLng = topCountryCities.reduce((sum, city) => sum + city.lng, 0) / topCountryCities.length;

            initialLat = centerLat;
            initialLng = centerLng;
          }

          // 카메라 초기화
          globeRef.current.pointOfView(
            { lat: initialLat, lng: initialLng, altitude: ZOOM_LEVELS.DEFAULT },
            ANIMATION_DURATION.INITIAL_SETUP
          );

          // 줌 제한 설정
          try {
            const controls = globeRef.current.controls();
            if (controls) {
              controls.minDistance = GLOBE_CONFIG.MIN_DISTANCE;
              controls.maxDistance = GLOBE_CONFIG.MAX_DISTANCE;
              controls.enableZoom = true;
              smoothOrbitControls(controls);
              // 초기 카메라 애니메이션 완료 후 onZoomChange 활성화
              const initTimer = setTimeout(() => {
                isGlobeInitializedRef.current = true;
              }, ANIMATION_DURATION.INITIAL_SETUP + 200);
              timers.push(initTimer);
              return; // 성공, 더 이상 시도하지 않음
            }
          } catch (error) {
            if (env.IS_LOCAL_DEV) {
              logger.error("Error accessing controls:", error);
            }
          }
        }

        // Globe가 준비되지 않았으면 다시 시도
        attempts++;
        if (attempts < maxAttempts) {
          const nextTimer = setTimeout(trySetupControls, 100);
          timers.push(nextTimer);
        }
      };

      // 첫 번째 시도
      const initialTimer = setTimeout(trySetupControls, ANIMATION_DURATION.SETUP_DELAY);
      timers.push(initialTimer);

      return () => {
        // 모든 타이머 정리
        timers.forEach(timer => {
          clearTimeout(timer);
        });
      };
    }, [globeLoading, topCountryCities]);

    // 지구본 위 휠·핀치가 페이지 확대로 새지 않게 지구본 영역에서만 막는다 (GLB-326)
    // 지구본 밖과 키보드 확대(Ctrl +/-/0)는 접근성을 위해 브라우저 기본 동작을 둔다
    useEffect(() => {
      const container = containerRef.current;
      if (!container) return;

      const { preventZoom, preventTouchZoom } = createZoomPreventListeners();

      container.addEventListener("wheel", preventZoom, { passive: false });
      container.addEventListener("touchstart", preventTouchZoom, { passive: false });
      const detachLabelPinch = attachLabelPinch(container);

      return () => {
        detachLabelPinch();
        container.removeEventListener("wheel", preventZoom);
        container.removeEventListener("touchstart", preventTouchZoom);
      };
    }, [globeLoading, globeError]);

    // 고정 크기 대신 지구본이 그려질 영역을 그대로 채워 화면 폭에 맞춘다 (GLB-230)
    if (globeLoading) {
      return (
        <div role="status" className="w-full h-full flex items-center justify-center">
          <LoadingSpinner />
          {/* aria-label만으로는 읽지 않는 스크린 리더가 있어 화면 밖 텍스트로 안내한다 */}
          <span className="sr-only">지구본을 불러오는 중</span>
        </div>
      );
    }

    if (globeError) {
      return (
        <div role="alert" className="w-full h-full flex flex-col items-center justify-center gap-5 px-4 text-center">
          <div className="flex flex-col gap-2">
            <p className="text-[var(--color-text-primary)] text-lg font-bold break-keep">{globeError}</p>
            <p className="text-[var(--color-text-secondary)] text-sm break-keep">
              인터넷 연결을 확인하고 다시 시도해 주세요.
            </p>
          </div>
          <div className="w-full max-w-xs flex flex-col gap-2">
            <Button variant="primary" size="lg" onClick={handleRetryLoad} className="w-full">
              다시 시도
            </Button>
            <button
              type="button"
              onClick={() => router.push("/")}
              className="w-full h-14 px-12 py-4 rounded-2xl inline-flex justify-center items-center gap-2.5 text-[var(--color-text-primary)] text-lg font-bold hover:bg-[var(--color-surface-placeholder--8)] transition-colors"
            >
              홈으로 이동
            </button>
          </div>
        </div>
      );
    }

    return (
      <div
        ref={containerRef}
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          // 캔버스에만 걸린 touch-action이 라벨에는 적용되지 않아, 라벨에서 시작한 핀치가 브라우저를 확대하는 것을 막는다 (GLB-420)
          touchAction: "none",
        }}
      >
        <GlobeComponent
          ref={globeRef as React.RefObject<GlobeInstance>}
          width={windowSize.width}
          height={windowSize.height}
          backgroundColor="rgba(0,0,0,0)"
          globeMaterial={globeMaterial}
          showAtmosphere={true}
          atmosphereColor={COLORS.ATMOSPHERE}
          atmosphereAltitude={GLOBE_CONFIG.ATMOSPHERE_ALTITUDE}
          polygonsData={countriesData}
          polygonCapColor={getPolygonCapColor}
          polygonSideColor={getPolygonSideColor}
          polygonStrokeColor={getPolygonStrokeColor}
          polygonAltitude={GLOBE_CONFIG.POLYGON_ALTITUDE}
          // 기본값(1000ms)이면 폴리곤이 지구 표면 아래에서 솟아오르는 동안 표면과 겹쳐 깜빡이므로(z-fighting) 바로 최종 높이로 그린다
          polygonsTransitionDuration={0}
          htmlElementsData={visibleItems as ClusterData[]}
          htmlElement={getHtmlElement}
          htmlAltitude={0}
          // 3D 객체 hover/click은 쓰지 않으므로 끈다 (도시 라벨 클릭은 HTML 이벤트로 처리)
          // 켜 두면 마우스가 지구본 위에 있는 동안 50ms마다 모든 국가 폴리곤에 raycast를 해 PC에서 주기적으로 프레임이 밀린다
          enablePointerInteraction={false}
          onZoom={handleZoomChangeInternal}
        />
      </div>
    );
  }
);

Globe.displayName = "Globe";

export default Globe;
