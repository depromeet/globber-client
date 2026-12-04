"use client";

import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { useParams, useRouter } from "next/navigation";

import type { TravelPattern } from "@globber/shared/types/travelPatterns";
import { buildErrorPagePath } from "@globber/shared/utils/errorType";
import { mapGlobeDataToTravelPatterns } from "@globber/shared/utils/globeDataMapper";
import { logger } from "@globber/shared/utils/logger";
import { sendGAEvent } from "@next/third-parties/google";

import { BackButton } from "@/components/common/Button";
import { GlobeLoadingState } from "@/components/common/GlobeLoadingState";
import { Header } from "@/components/common/Header";
import type { GlobeRef } from "@/components/globe/Globe";
import { GlobeFooter } from "@/components/globe/GlobeFooter";
import { GlobeHeader } from "@/components/globe/GlobeHeader";
import ListView from "@/components/listView/ListView";
import { ZOOM_LEVELS } from "@/constants/clusteringConstants";
import { WORLD_GEOJSON_WAIT_MS } from "@/constants/globeConfig";
import { loadWorldFeatures } from "@/lib/globe/worldGeoJson";
import { getBookmarks } from "@/services/bookmarkService";
import { getDiariesList } from "@/services/diaryService";
import { getGlobeData, getTravelInsight } from "@/services/memberService";
import { getAuthInfo } from "@/utils/cookies";
import { getDiaryThumbnails } from "@/utils/diaryThumbnailMapper";

import { getSharedGlobeErrorPath } from "./sharedGlobeErrorPath";

const Globe = dynamic(() => import("@/components/globe/Globe"), {
  ssr: false,
  loading: () => <GlobeLoadingState />,
});

const GlobePage = () => {
  const router = useRouter();

  const { id: urlUuid } = useParams<{ id: string }>();

  const globeRef = useRef<GlobeRef | null>(null);

  const [travelPatterns, setTravelPatterns] = useState<TravelPattern[]>([]);
  const [travelInsight, setTravelInsight] = useState<string>("");
  const [cityCount, setCityCount] = useState<number>(0);
  const [countryCount, setCountryCount] = useState<number>(0);
  const [viewMode, setViewMode] = useState<"globe" | "list">("globe");
  const [isMyGlobe, setIsMyGlobe] = useState<boolean>(true);
  const [nickname, setNickname] = useState<string>("");
  const [targetMemberId, setTargetMemberId] = useState<number | undefined>(undefined);
  const [isBookmarked, setIsBookmarked] = useState<boolean>(false);
  const [countryThumbnails, setCountryThumbnails] = useState<Record<string, string>>({});
  const [fromSavedGlobe, setFromSavedGlobe] = useState<boolean>(false);
  const [isDataLoaded, setIsDataLoaded] = useState(false);

  // Globe UI 표시 상태 (Globe 이벤트로부터 동기화)
  const [isZoomed, setIsZoomed] = useState(false);
  const [hasClusterSelected, setHasClusterSelected] = useState(false);

  useEffect(() => {
    if (!isDataLoaded || !urlUuid) return;
    sendGAEvent("event", "home_view", { flow: "home", screen: isMyGlobe ? "globe_main" : "globe_other" });
  }, [isDataLoaded, isMyGlobe, urlUuid]);

  // 이전 경로 확인 (sessionStorage 사용)
  useEffect(() => {
    // 저장된 지구본에서 연 그 지구본일 때만 뒤로가기를 보여, 같은 탭에서 직접 연 다른 공유 링크에는 보이지 않게 한다
    setFromSavedGlobe(sessionStorage.getItem("fromSavedGlobe") === urlUuid);
  }, [urlUuid]);

  // 변수
  // 헤더 높이 + 보정값 = 80 (글로브 뷰 pt-20과 맞춤). 아이콘 헤더 61px(5 + 44 + 12), 아이콘 없는 헤더 60px(min-h-15)
  const listViewPaddingTop = isMyGlobe || fromSavedGlobe ? 19 : 20; // 80 - 61 or 80 - 60

  // 실제 API 데이터 로드
  useEffect(() => {
    let waitTimer: ReturnType<typeof setTimeout> | undefined;
    // 언마운트나 주소 변경 뒤 늦게 온 응답이 화면 상태를 바꾸거나 오류 화면으로 보내지 않도록 막음
    let isCancelled = false;

    const loadData = async () => {
      try {
        const { uuid: myUuid } = getAuthInfo();
        if (!urlUuid) {
          router.push(buildErrorPagePath("404"));
          return;
        }

        // 내 지구본 여부 설정
        const isMyGlobeCheck = myUuid === urlUuid;
        setIsMyGlobe(isMyGlobeCheck);

        // 지도 데이터는 일정 시간까지만 기다림
        // 상한을 넘기면 진행 중인 요청을 Globe가 이어받아 스피너와 결과/실패 화면을 보여줌
        const worldFeaturesReady = new Promise<void>(resolve => {
          waitTimer = setTimeout(resolve, WORLD_GEOJSON_WAIT_MS);
          loadWorldFeatures()
            .catch(() => undefined)
            .then(() => {
              clearTimeout(waitTimer);
              resolve();
            });
        });

        // 서로 기다릴 필요가 없는 지구본 데이터와 여행 기록 목록은 함께 요청한다 (GLB-203)
        // URL의 uuid로 지구본 데이터 요청 (토큰 없이)
        const [globeResponse, diaryData] = await Promise.all([
          // 실패를 빈 지구본으로 보이지 않도록 오류를 그대로 받아 이 화면이 오류 화면으로 보냄 (GLB-204)
          getGlobeData(urlUuid, undefined, false, { skipGlobalErrorHandling: true, throwOnError: true }),
          getDiariesList(urlUuid),
          // 지도 데이터까지 받은 뒤 한 번에 화면을 바꿈
          // 지도 실패는 막지 않고 Globe의 오류 화면이 다시 시도를 맡음
          worldFeaturesReady,
        ]);
        if (isCancelled) return;
        const globeMemberId = globeResponse?.data?.memberId;

        // memberId가 필요한 여행 인사이트와 (타인 지구본의) 북마크 상태도 함께 요청한다
        const [insightResponse, isAlreadyBookmarked] = await Promise.all([
          globeMemberId ? getTravelInsight(globeMemberId, false) : Promise.resolve(undefined),
          !isMyGlobeCheck && globeMemberId
            ? getBookmarks()
                .then(bookmarks => bookmarks.some(({ memberId }) => memberId === globeMemberId))
                // 북마크 목록 조회 실패 시 기본값 유지
                .catch(() => null)
            : Promise.resolve(null),
        ]);
        if (isCancelled) return;

        // 여행 기록 데이터로 도시별/국가별 썸네일 생성
        const {
          cityThumbnails,
          countryThumbnails: countryThumbMap,
          cityThumbnailsArray,
          cityDiaryCount,
        } = getDiaryThumbnails(diaryData);

        // 국가 썸네일 state 설정
        setCountryThumbnails(countryThumbMap);

        if (globeResponse?.data) {
          const mappedPatterns = mapGlobeDataToTravelPatterns(
            globeResponse.data,
            cityThumbnails,
            cityThumbnailsArray,
            cityDiaryCount
          );
          setTravelPatterns(mappedPatterns);

          // 도시와 국가 개수 설정
          setCityCount(globeResponse.data.cityCount);
          setCountryCount(globeResponse.data.countryCount);

          // 닉네임 설정 (내 지구본이 아닌 경우 사용)
          if (globeResponse.data.nickname) {
            setNickname(globeResponse.data.nickname);
          }

          // 타인의 지구본인 경우 memberId 저장
          if (!isMyGlobeCheck && globeResponse.data.memberId) {
            setTargetMemberId(globeResponse.data.memberId);

            // 북마크 상태 반영 (조회 실패 시 기본값 유지)
            if (isAlreadyBookmarked !== null) setIsBookmarked(isAlreadyBookmarked);
          }
        }
        setTravelInsight(insightResponse || "");
        setIsDataLoaded(true);
      } catch (err) {
        if (isCancelled) return;
        logger.error("Globe data load failed:", err);

        // 실패 시 빈 지구본 화면을 거치지 않도록 로딩 화면을 유지한 채 오류 화면으로 이동함 (GLB-204)
        router.replace(getSharedGlobeErrorPath(err, `${window.location.pathname}${window.location.search}`));
      }
    };

    // API 데이터 로드
    loadData();

    return () => {
      isCancelled = true;
      clearTimeout(waitTimer);
    };
  }, [urlUuid, router]);

  const hasBackButton = isZoomed || hasClusterSelected;

  if (!isDataLoaded) return <GlobeLoadingState />;

  if (travelPatterns.length === 0) {
    return (
      <div className="w-full h-dvh flex items-center justify-center">
        <div className="text-white text-xl text-center">
          <div>🌍 여행 데이터가 없어요</div>
          <div className="text-sm text-gray-400 mt-2">사진을 추가해 여행 기록을 만들어보세요</div>
        </div>
      </div>
    );
  }

  return (
    <div className="overflow-hidden text-text-primary relative flex flex-col h-dvh">
      <div className="max-w-lg mx-auto w-full relative z-20">
        <Header
          title={`${nickname}님의 지구본`}
          variant="navy"
          {...(isMyGlobe && {
            leftIcon: "menu",
            onLeftClick: () => {
              sendGAEvent("event", "home_menu_click", {
                flow: "home",
                screen: viewMode === "globe" ? "globe_main" : "list_main",
                click_code: "home.header.menu",
              });
              router.push("/profile");
            },
            rightIcon: "people",
            onRightClick: () => {
              sendGAEvent("event", "home_friends_click", {
                flow: "home",
                screen: viewMode === "globe" ? "globe_main" : "list_main",
                click_code: "home.header.friends",
              });
              router.push("/saved-globe");
            },
          })}
          {...(!isMyGlobe &&
            fromSavedGlobe && {
              leftIcon: "back",
              onLeftClick: () => {
                sendGAEvent("event", "home_back_click", {
                  flow: "home",
                  screen: viewMode === "globe" ? "globe_other" : "list_other",
                  click_code: "home.other.header.back",
                });
                sessionStorage.removeItem("fromSavedGlobe");
                router.push(`/saved-globe`);
              },
            })}
          className="bg-transparent"
        />
      </div>
      {viewMode === "globe" ? (
        <div className="absolute inset-0">
          {/* 글로브 뷰 */}

          {/* 상단 헤더 - position absolute */}
          <div className="absolute top-0 left-0 right-0 z-10 px-4 pt-20">
            <GlobeHeader
              isZoomed={hasBackButton}
              travelInsight={travelInsight}
              cityCount={cityCount}
              countryCount={countryCount}
            />
          </div>

          {/* Country Based Globe 컴포넌트 - 전체 화면 사용 */}
          <div className="w-full h-full">
            <Globe
              ref={globeRef}
              travelPatterns={travelPatterns}
              currentGlobeIndex={0}
              onZoomChange={zoom => {
                const zoomed = zoom < ZOOM_LEVELS.ZOOM_THRESHOLD;
                setIsZoomed(zoomed);
                if (!zoomed) setHasClusterSelected(false);
              }}
              onClusterSelect={() => setHasClusterSelected(true)}
              onInteractionStart={() =>
                sendGAEvent("event", "home_globe_interaction_start", {
                  flow: "home",
                  screen: isMyGlobe ? "globe_main" : "globe_other",
                })
              }
              countryThumbnails={countryThumbnails}
              isMyGlobe={isMyGlobe}
              uuid={urlUuid}
            />
          </div>

          {/* 하단 버튼들 - position absolute */}
          <div className="absolute bottom-[calc(46px+var(--safe-area-bottom))] left-0 right-0 z-10 px-4">
            <GlobeFooter
              isZoomed={hasBackButton}
              viewMode={viewMode}
              onViewModeChange={setViewMode}
              isMyGlobe={isMyGlobe}
              memberId={targetMemberId}
              isBookmarked={isBookmarked}
              onBookmarkChange={setIsBookmarked}
            />
          </div>

          {/* 돌아가기 버튼 */}
          <BackButton
            isZoomed={hasBackButton}
            globeRef={globeRef}
            onReset={() => {
              sendGAEvent("event", "home_globe_view_reset", {
                flow: "home",
                screen: isMyGlobe ? "globe_main" : "globe_other",
                click_code: isMyGlobe ? "home.globe.view.reset" : "home.other.globe.view.reset",
              });
              setIsZoomed(false);
              setHasClusterSelected(false);
            }}
          />
        </div>
      ) : (
        <>
          {/* 리스트 뷰 */}

          {/* 상단 헤더 */}
          <div className="px-4" style={{ paddingTop: `${listViewPaddingTop}px` }}>
            <GlobeHeader
              isZoomed={false}
              travelInsight={travelInsight}
              cityCount={cityCount}
              countryCount={countryCount}
            />
          </div>

          {/* 리스트뷰 콘텐츠 - 헤더 아래, 푸터 위 */}
          <div className="flex-1 flex flex-col items-center overflow-hidden pb-[calc(120px+var(--safe-area-bottom))]">
            <div className="max-w-lg w-full h-full mt-4">
              <ListView travelPatterns={travelPatterns} isMyGlobe={isMyGlobe} uuid={urlUuid} />
            </div>
          </div>

          {/* 하단 버튼들 - 푸터 영역 (absolute 제거) */}
          <div
            className="fixed bottom-0 left-0 right-0 z-10 h-[calc(146px+var(--safe-area-bottom))]"
            style={{
              background: "linear-gradient(180deg, rgba(13, 13, 20, 0.00) 0%, #0D0D14 16.35%)",
            }}
          >
            <GlobeFooter
              isZoomed={false}
              viewMode={viewMode}
              onViewModeChange={setViewMode}
              isMyGlobe={isMyGlobe}
              memberId={targetMemberId}
              isBookmarked={isBookmarked}
              onBookmarkChange={setIsBookmarked}
            />
          </div>
        </>
      )}
    </div>
  );
};

export default GlobePage;
