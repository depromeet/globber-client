---
paths:
  - "apps/web/src/**/*.tsx"
  - "apps/web/src/**/*.css"
---

# 모바일 웹 함정

실사용 환경은 iOS Safari와 Android Chrome이다. 아래 항목은 실제로 버그가 났다가 고친 패턴이다(커밋 이력 근거). 같은 종류의 UI를 만들거나 고칠 때 먼저 확인한다. 새 패턴을 고치면 이 문서에 추가한다.

## 입력 · 줌

- iOS는 font-size 16px 미만 input에 포커스하면 화면을 자동 확대한다. 루트 `layout.tsx`는 접근성 때문에 확대를 허용(`maximumScale: 5`)하고, 페이지에서 `viewport`로 확대를 막지 않는다. 입력칸(input·textarea)은 글자 16px 이상(`text-base`)으로 둔다. (#211, GLB-326)
- 확대를 막아야 하는 영역(지구본, 자르기 모달)은 viewport를 바꾸지 않고 그 영역 컨테이너에만 `touchstart`(두 손가락)·`wheel`(ctrlKey) 리스너를 `{ passive: false }`로 걸거나 `touch-none`을 준다. `document` 전체에 걸지 않는다. (GLB-326)
- 위 영역이 화면 전체를 덮거나 다른 UI와 겹치면 `touchstart` 리스너만으로는 부족하다. 둘째 손가락이 영역 밖(헤더 등)에 닿으면 리스너가 실행되지 않으므로 컨테이너에 `touch-action: none`도 함께 건다. 캔버스에만 건 `touch-action`은 형제 요소인 라벨에 적용되지 않는다. (GLB-420)
- 입력 화면의 헤더는 키보드가 올라와도 밀리지 않게 `sticky top-0`. (#211)
- 하단 고정 UI(이모지 피커, 저장 버튼)는 키보드와 겹친다. Android는 `window.visualViewport`의 `resize`로 키보드 높이를 계산해 띄우고, iOS 홈 인디케이터는 `paddingBottom: env(safe-area-inset-bottom)`. (이모지 피커 키보드 겹침 수정)
- 루트 viewport는 `viewportFit: "cover"`라 iOS가 safe-area 값을 준다. 화면 하단에 붙는 `fixed`/`sticky`/`absolute bottom-*` 요소는 기존 간격에 `var(--safe-area-bottom)`(globals.css)을 더한다: `pb-[calc(20px+var(--safe-area-bottom))]`, `bottom-[calc(72px+var(--safe-area-bottom))]`. Android·데스크톱은 0이라 그대로 보인다. (GLB-357)

## 이미지 길게 누르기 · 드래그

- 길게 누르면 브라우저 "이미지 저장" 메뉴가 뜬다. 드래그 가능한 이미지 영역에는 `.dnd-no-image-menu` 클래스(globals.css: `-webkit-touch-callout: none`, `user-select: none`, `img { pointer-events: none }`)와 `onContextMenu={e => e.preventDefault()}`를 함께 건다. (#212, #216)
- `next/image`에는 `draggable={false}`. (#195)

## 드래그 앤 드롭 (dnd-kit)

- 센서는 `PointerSensor` 하나로 통일한다. `TouchSensor`/`MouseSensor` 분기는 Android에서 동작하지 않았다. 현재 기준값 `delay: 500, tolerance: 15`. (#207)
- 가로 스크롤 컨테이너 안의 드래그 아이템은 `touchAction: "none"`이 되면 스크롤이 막힌다. 드래그 중이 아닐 때는 `onTouchMove`에서 직접 `scrollLeft`를 갱신한다. (#202, #204, cc249fd)

## HEIC 이미지

- iPhone 사진은 HEIC다. S3 업로드 전에 `heic2any`로 JPEG 변환한다(`lib/processFile.ts`). import는 동적으로: `const { default: heic2any } = await import("heic2any")`. (#206)
- 변환이 실패하면 원본 HEIC를 올리지 말고 실패로 처리해 사용자에게 알린다. (2cea0f0)
- 미리보기 Object URL은 교체·언마운트 시 `URL.revokeObjectURL`.

## 스크롤

- 스크롤바는 전역으로 숨긴다. 가로 스크롤 영역은 PC에서도 스크롤바가 보이지 않게 확인한다.

## 확인 방법

변경 후 `mobile-qa` Skill 절차로 512px 폭, iOS/Android 에뮬레이션에서 확인한다.
