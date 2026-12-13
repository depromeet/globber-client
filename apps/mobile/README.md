# @globber/mobile

웹(Next.js)을 WebView로 보여 주는 Expo 앱입니다. 화면·API·로그인은 모두 웹이 처리하고, 앱은 WebView와 네이티브 동작(뒤로 가기, 외부 링크, 로딩·오류 화면)만 맡습니다.

## 준비물

| 대상               | 필요한 것                              |
| ------------------ | -------------------------------------- |
| iOS 시뮬레이터     | Xcode, CocoaPods                       |
| Android 에뮬레이터 | Android Studio(SDK·에뮬레이터), JDK 17 |

## 실행

루트에서 실행합니다.

```bash
# iOS: 개발 빌드를 만들어 시뮬레이터에 설치하고 실행합니다 (expo run:ios)
export LANG=en_US.UTF-8   # pod install이 UTF-8 로캘을 요구합니다. 없으면 Unicode Normalization 오류로 멈춥니다
pnpm ios

# Android: 개발 빌드를 만들어 에뮬레이터에 설치하고 실행합니다 (expo run:android)
pnpm android

# 이미 개발 빌드가 설치되어 있으면 번들러만 켜도 됩니다
pnpm dev:mobile
```

- `ios/`, `android/` 폴더는 실행할 때 자동으로 만들어지며 저장소에 올리지 않습니다(`.gitignore`).
- `package.json`의 `ios`·`android` 스크립트는 `expo run:*`으로 고정되어 있습니다. 예전처럼 `expo start --ios`로 두면 네이티브 폴더를 만들 때 Expo가 스크립트를 `expo run:*`으로 바꿔 매번 변경 사항이 생깁니다.
- Release 빌드로 확인하려면 `pnpm --filter @globber/mobile exec expo run:ios --configuration Release` 또는 `... expo run:android --variant release`를 씁니다. Release 빌드에서는 아래 WebView 디버깅이 꺼집니다.

## 환경별 웹 주소

앱이 여는 웹 주소는 `EXPO_PUBLIC_WEB_URL`로 정합니다. 값이 없으면 운영(`https://globber.world`)입니다.

| 환경                        | 값                          | 비고                                                                       |
| --------------------------- | --------------------------- | -------------------------------------------------------------------------- |
| 운영                        | (설정하지 않음)             | 기본값                                                                     |
| 개발 서버                   | `https://dev.globber.world` | 로그인까지 확인할 때 권장                                                  |
| 로컬 웹, iOS 시뮬레이터     | `http://localhost:3000`     | 먼저 `pnpm dev:web` 실행                                                   |
| 로컬 웹, Android 에뮬레이터 | `http://10.0.2.2:3000`      | 에뮬레이터에서 본 PC 주소                                                  |
| 로컬 웹, 실기기             | 터널 주소                   | [모바일 기기에서 로컬 개발 서버 확인하기](../../docs/mobile-dev-tunnel.md) |

```bash
# 한 번만 바꿔 실행
EXPO_PUBLIC_WEB_URL=https://dev.globber.world pnpm ios

# 계속 쓰려면 apps/mobile/.env.local에 적습니다 (저장소에 올라가지 않음)
echo "EXPO_PUBLIC_WEB_URL=https://dev.globber.world" > apps/mobile/.env.local
```

- `EXPO_PUBLIC_*` 값은 번들을 만들 때 코드에 들어갑니다. 값을 바꾼 뒤에는 번들러를 다시 켜고, 바뀌지 않으면 `pnpm --filter @globber/mobile exec expo start --clear`로 캐시를 지웁니다.
- 로컬 웹 주소로는 카카오 로그인을 끝까지 확인하기 어렵습니다. 로그인이 끝나면 백엔드가 환경에 정해진 웹 주소(개발 서버는 `dev.globber.world`)로 돌려보내는데, 앱은 `localhost`와 다른 도메인을 외부 브라우저로 넘깁니다(`src/webview/navigationPolicy.ts`). 로그인 흐름은 개발 서버 주소로 확인하세요.

## WebView 디버깅

개발 빌드(`__DEV__`)에서만 WebView 안의 웹을 데스크톱 브라우저 개발자 도구로 볼 수 있습니다.

- **iOS 시뮬레이터:** Safari → 설정 → 고급 → "웹 개발자용 기능 보기"를 켠 뒤, Safari 메뉴 "개발" → 시뮬레이터 이름 → 열린 페이지를 고릅니다.
- **Android 에뮬레이터:** Chrome에서 `chrome://inspect/#devices`를 열고 해당 WebView의 "inspect"를 누릅니다.

## 웹과의 약속

- 앱은 User-Agent 끝에 `GlobberApp/<앱 버전>`을 붙입니다. 웹에서 앱 안인지 구분할 때 씁니다.
- 서비스 도메인과 카카오 로그인 도메인만 WebView 안에서 이동하고, 그 밖의 링크와 커스텀 스킴(`kakaotalk://`, `tel:` 등)은 시스템에 넘깁니다(`src/webview/navigationPolicy.ts`).
- 웹이 점검 모드로 `503`을 응답하면 점검 화면을 그대로 보여 주고, 그 밖의 5xx와 네트워크 오류는 앱의 오류 화면(다시 시도)을 띄웁니다.

## 검사

```bash
pnpm --filter @globber/mobile typecheck
pnpm --filter @globber/mobile lint
pnpm --filter @globber/mobile test
pnpm --filter @globber/mobile bundle:check   # iOS 번들이 만들어지는지만 확인
```
