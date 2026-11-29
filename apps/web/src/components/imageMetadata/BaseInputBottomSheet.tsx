"use client";

import { useEffect, useRef } from "react";

import { X } from "lucide-react";

import {
  BottomSheet,
  BottomSheetCloseButton,
  BottomSheetContent,
  BottomSheetHeader,
  BottomSheetTitle,
} from "@/components/common/BottomSheet";
import { Button } from "@/components/common/Button";

type BaseInputBottomSheetProps = {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  children: React.ReactNode;
  isValid: boolean;
};

export const BaseInputBottomSheet = ({
  isOpen,
  onClose,
  onConfirm,
  title,
  children,
  isValid,
}: BaseInputBottomSheetProps) => {
  /** 이 바텀시트가 직접 쌓은 history 항목이 아직 남아 있는지 */
  const historyPushedRef = useRef(false);
  /** 버튼으로 닫으며 부른 history.back이 아직 끝나지 않았는지 (이때 오는 popstate는 닫기로 보지 않는다) */
  const pendingBackRef = useRef(false);
  const isOpenRef = useRef(isOpen);
  const onCloseRef = useRef(onClose);

  // popstate 처리에서 최신 값을 쓰도록 ref에 담는다
  useEffect(() => {
    isOpenRef.current = isOpen;
    onCloseRef.current = onClose;
  });

  useEffect(() => {
    const pushEntry = () => {
      window.history.pushState({ bottomSheetOpen: true }, "");
      historyPushedRef.current = true;
    };

    const handlePopState = () => {
      // 버튼으로 닫으며 되돌린 항목: 그 사이 다시 열렸다면 이제 항목을 쌓는다
      if (pendingBackRef.current) {
        pendingBackRef.current = false;
        if (isOpenRef.current && !historyPushedRef.current) pushEntry();
        return;
      }
      // 뒤로가기·스와이프로 바텀시트 닫기
      if (isOpenRef.current && historyPushedRef.current) {
        historyPushedRef.current = false;
        onCloseRef.current();
      }
    };

    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  useEffect(() => {
    if (isOpen) {
      // 바텀시트가 열릴 때 히스토리 엔트리 추가 (되돌리는 중이면 되돌린 뒤 popstate에서 쌓는다)
      if (!historyPushedRef.current && !pendingBackRef.current) {
        window.history.pushState({ bottomSheetOpen: true }, "");
        historyPushedRef.current = true;
      }
      return;
    }

    // 확인·X 버튼으로 닫힌 경우: 직접 쌓은 항목이 남아 있으면 history.back으로 걷어 낸다 (GLB-188)
    // replaceState는 항목을 지우지 않아 같은 주소의 항목이 쌓이고, 뒤로가기를 그만큼 더 눌러야 했다
    if (historyPushedRef.current) {
      historyPushedRef.current = false;
      if (window.history.state?.bottomSheetOpen) {
        pendingBackRef.current = true;
        window.history.back();
      }
    }
  }, [isOpen]);

  return (
    <BottomSheet open={isOpen} onOpenChange={open => !open && onClose()}>
      <BottomSheetContent className="max-w-128 h-[90dvh] !px-4 flex flex-col overflow-hidden">
        <BottomSheetHeader className="w-full h-11 relative !px-0 shrink-0">
          <BottomSheetTitle className="text-lg font-bold text-white text-center absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
            {title}
          </BottomSheetTitle>

          <BottomSheetCloseButton
            onClick={onClose}
            aria-label="닫기"
            className="!absolute !right-0 !left-auto top-1/2 -translate-y-1/2 flex items-center justify-center"
          >
            <X size={24} />
          </BottomSheetCloseButton>
        </BottomSheetHeader>

        {/* 입력 영역 */}
        <div className="flex-1 min-h-0 py-3 overflow-hidden">{children}</div>

        {/* 확인 버튼 */}
        <div className="pb-8 pt-4 shrink-0">
          <Button
            variant={isValid ? "primary" : "disabled"}
            size="lg"
            onClick={onConfirm}
            disabled={!isValid}
            className="w-full"
          >
            확인
          </Button>
        </div>
      </BottomSheetContent>
    </BottomSheet>
  );
};
