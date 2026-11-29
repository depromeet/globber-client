"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

import { sendGAEvent } from "@next/third-parties/google";

import { BookmarkFilledIcon, BookmarkIcon } from "@/assets/icons";
import GlobeIcon from "@/assets/icons/globe.svg";
import ListIcon from "@/assets/icons/list.svg";
import PlusIcon from "@/assets/icons/plus.svg";
import { toast } from "@/components/common/GlobalToast";
import { useAddBookmarkMutation, useRemoveBookmarkMutation } from "@/hooks/mutation/useBookmarkMutations";
import { LoginRequiredError } from "@/lib/apiClient";
import { cn } from "@/utils/cn";
import { goToMyGlobe } from "@/utils/cookies";

import { ShareButton } from "./ShareButton";

// 지구본 저장 결과는 진한 배경으로 3초 보여 준다 (GLB-352: 띄우는 방식만 전역 토스트로 모음)
// 지구본 보기에서는 버튼 줄 위(하단 118px), 리스트 보기에서는 하단 72px로 이전 위치를 유지한다
const SAVE_TOAST_DURATION = 3000;

// 저장·저장 취소가 5xx·시간 초과로 실패해도 오류 화면으로 넘어가지 않고 토스트로 안내한다 (GLB-276). 401은 전역 처리 유지
const BOOKMARK_TOGGLE_REQUEST_OPTIONS = { skipServerErrorRedirect: true };
const BOOKMARK_FAILURE_MESSAGE = "저장 상태를 변경하지 못했어요. 잠시 후 다시 시도해 주세요.";

type GlobeFooterProps = {
  isZoomed: boolean;
  viewMode?: "globe" | "list";
  onViewModeChange?: (mode: "globe" | "list") => void;
  isMyGlobe?: boolean;
  isFirstGlobe?: boolean;
  memberId?: number;
  isBookmarked?: boolean;
  onBookmarkChange?: (isBookmarked: boolean) => void;
};

const DESCRIPTIONS = ["다녀온 도시가 많을수록 나라 색이 밝아져요.", "+ 버튼을 눌러 새로운 여행을 기록해보세요."];

const VIEW_MODE_TOGGLE_DELAY_MS = 220;

const getRandomDescriptionIndex = (currentIndex: number): number => {
  let nextIndex = Math.floor(Math.random() * DESCRIPTIONS.length);
  while (nextIndex === currentIndex) nextIndex = Math.floor(Math.random() * DESCRIPTIONS.length);

  return nextIndex;
};

export const GlobeFooter = ({
  isZoomed,
  viewMode = "globe",
  onViewModeChange,
  isMyGlobe = true,
  isFirstGlobe = false,
  memberId,
  isBookmarked: initialIsBookmarked = false,
  onBookmarkChange,
}: GlobeFooterProps) => {
  const router = useRouter();

  const toggleTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [descriptionIndex, setDescriptionIndex] = useState(() => Math.floor(Math.random() * DESCRIPTIONS.length));
  const [isBookmarked, setIsBookmarked] = useState(initialIsBookmarked);
  // 저장·저장 취소 요청이 끝나기 전 클릭은 무시해 추가·해제 요청이 겹치지 않게 한다 (GLB-275)
  const isBookmarkPendingRef = useRef(false);
  const [visualViewMode, setVisualViewMode] = useState<"globe" | "list">(viewMode);

  const handleToggleViewMode = useCallback(() => {
    const nextMode = visualViewMode === "list" ? "globe" : "list";

    sendGAEvent("event", "home_view_switch", {
      flow: "home",
      screen: isMyGlobe
        ? visualViewMode === "globe"
          ? "globe_main"
          : "list_main"
        : visualViewMode === "globe"
          ? "globe_other"
          : "list_other",
      click_code: isMyGlobe
        ? nextMode === "globe"
          ? "home.bottom.view.globe"
          : "home.bottom.view.list"
        : nextMode === "globe"
          ? "home.other.bottom.view.globe"
          : "home.other.bottom.view.list",
      from: visualViewMode,
      to: nextMode,
    });

    setVisualViewMode(nextMode);

    if (!onViewModeChange) return;
    if (toggleTimeoutRef.current) clearTimeout(toggleTimeoutRef.current);

    toggleTimeoutRef.current = setTimeout(() => {
      onViewModeChange(nextMode);
      toggleTimeoutRef.current = null;
    }, VIEW_MODE_TOGGLE_DELAY_MS);
  }, [onViewModeChange, visualViewMode, isMyGlobe]);

  const { mutateAsync: addBookmark } = useAddBookmarkMutation(
    () =>
      sendGAEvent("event", "auth_login_gate_view", {
        flow: "home",
        screen: viewMode === "globe" ? "globe_other" : "list_other",
        source_event: "home_globe_bookmark_click",
      }),
    BOOKMARK_TOGGLE_REQUEST_OPTIONS
  );
  const { mutateAsync: removeBookmark } = useRemoveBookmarkMutation(BOOKMARK_TOGGLE_REQUEST_OPTIONS);

  const renderViewToggle = () => {
    const isListMode = visualViewMode === "list";

    return (
      <button
        type="button"
        onClick={handleToggleViewMode}
        className="relative flex items-center gap-2 h-15 px-2 py-1.5 rounded-[50px] bg-opacity-10 backdrop-blur-sm bg-(--color-surface-placeholder--8) overflow-hidden cursor-pointer transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-white/50"
        aria-label="지구본으로 보기"
        aria-pressed={!isListMode}
      >
        <span
          className={cn(
            "absolute left-2 top-1/2 z-0 size-11 rounded-[50px] bg-(--color-surface-inverseprimary) transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] -translate-y-1/2",
            isListMode ? "translate-x-0" : "translate-x-13"
          )}
        />
        <span className="relative z-10 flex items-center justify-center size-11 rounded-[50px] transition-colors pointer-events-none">
          <ListIcon
            className={cn(
              "w-6 h-6 transition-colors duration-200 ease-in-out",
              isListMode ? "text-(--color-surface-primary)" : "text-white"
            )}
          />
        </span>
        <span className="relative z-10 flex items-center justify-center size-11 rounded-[50px] transition-colors pointer-events-none">
          <GlobeIcon
            className={cn(
              "w-8 h-8 transition-colors duration-200 ease-in-out",
              isListMode ? "text-white" : "text-(--color-surface-primary)"
            )}
          />
        </span>
      </button>
    );
  };

  useEffect(() => {
    const interval = setInterval(() => {
      setDescriptionIndex(prevIndex => getRandomDescriptionIndex(prevIndex));
    }, 5000);

    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    setVisualViewMode(current => (current === viewMode ? current : viewMode));
  }, [viewMode]);

  // 부모에서 북마크 상태가 업데이트되면 로컬 상태도 동기화
  useEffect(() => {
    setIsBookmarked(initialIsBookmarked);
  }, [initialIsBookmarked]);

  useEffect(() => {
    return () => {
      if (toggleTimeoutRef.current) {
        clearTimeout(toggleTimeoutRef.current);
      }
    };
  }, []);

  const handleBookmarkClick = async () => {
    if (!memberId || isBookmarkPendingRef.current) return;
    isBookmarkPendingRef.current = true;

    sendGAEvent("event", "home_bookmark_click", {
      flow: "home",
      screen: viewMode === "globe" ? "globe_other" : "list_other",
      click_code: "home.other.bottom.action.bookmark",
    });

    const previousState = isBookmarked;
    const willBeBookmarked = !isBookmarked;
    const saveToastOptions = {
      variant: viewMode === "globe" ? "solidRaised" : "solid",
      duration: SAVE_TOAST_DURATION,
    } as const;
    setIsBookmarked(willBeBookmarked);

    // 부모 컴포넌트에게 상태 변경 알림
    onBookmarkChange?.(willBeBookmarked);

    try {
      if (isBookmarked) {
        await removeBookmark({ targetMemberId: memberId });
        sendGAEvent("event", "home_bookmark_remove", {
          flow: "home",
          screen: viewMode === "globe" ? "globe_other" : "list_other",
          click_code: "home.other.bottom.action.bookmark",
        });
        toast.success("저장이 해제되었습니다.", saveToastOptions);
      } else {
        await addBookmark({ targetMemberId: memberId });
        sendGAEvent("event", "home_bookmark_add", {
          flow: "home",
          screen: viewMode === "globe" ? "globe_other" : "list_other",
          click_code: "home.other.bottom.action.bookmark",
        });
        toast.success("저장되었습니다.", saveToastOptions);
      }
    } catch (error) {
      setIsBookmarked(previousState);
      // 실패 시 부모 상태도 롤백
      onBookmarkChange?.(previousState);
      // 로그인 화면으로 보내는 경우는 안내 없이 이동만 한다
      if (!(error instanceof LoginRequiredError)) toast.error(BOOKMARK_FAILURE_MESSAGE, saveToastOptions);
    } finally {
      isBookmarkPendingRef.current = false;
    }
  };

  return (
    <>
      <div
        aria-hidden={isZoomed}
        // 줌인 중 숨겨진 푸터의 버튼에 Tab 포커스가 가지 않도록 한다
        inert={isZoomed}
        className={cn(
          "transition-opacity duration-500 w-full max-w-lg mx-auto flex flex-col items-center justify-center pt-10 relative",
          isZoomed ? "opacity-0 pointer-events-none" : "opacity-100"
        )}
      >
        {/* 첫 지구본: 자랑하기/홈 버튼 */}
        {isFirstGlobe ? (
          <div className="w-full max-w-lg flex flex-col gap-3">
            {/* 내 지구본 자랑하기 버튼 */}
            <ShareButton isFirstGlobe={true} />

            {/* 홈으로 이동 버튼 */}
            <button
              type="button"
              className="w-full flex items-center justify-center px-12 py-[17px] rounded-2xl transition-all hover:opacity-80 cursor-pointer"
              style={{
                background: "rgb(13, 12, 20)",
              }}
              aria-label="홈으로 이동"
              onClick={() => {
                sendGAEvent("event", "globeresult_home_click", {
                  flow: "onboarding",
                  screen: "globeresult",
                  click_code: "onboarding.globeresult.cta.home",
                });

                goToMyGlobe(router);
              }}
            >
              <p className="font-bold text-base text-white leading-[1.3]">홈으로 이동</p>
            </button>
          </div>
        ) : (
          <>
            {/* 설명 문구 - 지구본 뷰일 때만 표시 (내 지구본일 때만) */}
            {viewMode === "globe" && isMyGlobe && (
              <div className="mb-10 text-center min-h-7">
                <p
                  key={descriptionIndex}
                  className="text-sm font-medium text-text-secondary animate-[slideInFromTop_0.5s_ease-out]"
                >
                  {DESCRIPTIONS[descriptionIndex]}
                </p>
              </div>
            )}

            {/* 버튼 래퍼 */}
            {isMyGlobe ? (
              // 내 지구본: 공유 버튼, 토글, 플러스 버튼 (중앙 정렬)
              <div className="flex items-center justify-center gap-11">
                {/* 공유 버튼 */}
                <ShareButton screen={viewMode === "globe" ? "globe_main" : "list_main"} />

                {/* 리스트 뷰/글로브 뷰 토글 */}
                {renderViewToggle()}

                {/* 기록/도시 추가 버튼 */}
                <button
                  type="button"
                  className="flex items-center justify-center p-2.5 rounded-[500px] size-14 transition-all hover:opacity-80 cursor-pointer"
                  style={{
                    background:
                      "radial-gradient(95.88% 89.71% at 17.16% 14.06%, #00D9FF 0%, #60E7FF 56.15%, #C6F6FF 100%)",
                  }}
                  aria-label="새 항목 추가"
                  onClick={() => {
                    sendGAEvent("event", "home_record_add", {
                      flow: "home",
                      screen: viewMode === "globe" ? "globe_main" : "list_main",
                      click_code: "home.bottom.action.add",
                      entry: "bottom_navigation",
                    });
                    router.push("/record");
                  }}
                >
                  <PlusIcon className="w-8 h-8 text-(--color-surface-primary)" />
                </button>
              </div>
            ) : (
              // 타인의 지구본: 북마크 버튼 (왼쪽), 토글 (오른쪽) - 양쪽 정렬
              <div className="w-full max-w-82 flex items-center justify-between">
                {/* 북마크 버튼 */}
                <button
                  type="button"
                  className="flex items-center justify-center rounded-[500px] size-15 transition-all hover:opacity-80 cursor-pointer"
                  style={{
                    background:
                      "radial-gradient(95.88% 89.71% at 17.16% 14.06%, #ffffff2e 0%, var(--color-gray-0--8) 56.15%, #ffffff09 100%)",
                  }}
                  // 토글 버튼은 레이블을 고정하고 상태는 aria-pressed로만 알린다 (GLB-305)
                  aria-label="저장"
                  aria-pressed={isBookmarked}
                  onClick={handleBookmarkClick}
                >
                  {isBookmarked ? <BookmarkFilledIcon className="w-8 h-8" /> : <BookmarkIcon className="w-8 h-8" />}
                </button>

                {/* 리스트 뷰/글로브 뷰 토글 */}
                {renderViewToggle()}
              </div>
            )}
          </>
        )}
      </div>
    </>
  );
};
