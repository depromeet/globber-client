// 이 파일은 클라이언트에서 Sentry 초기화를 설정한다.
// 여기에 추가한 설정은 사용자가 브라우저에서 페이지를 불러올 때마다 적용된다.
// https://docs.sentry.io/platforms/javascript/guides/nextjs/

import * as Sentry from "@sentry/nextjs";

import { env } from "@/config/env";
import {
  SENTRY_DSN,
  SENTRY_ENABLE_LOGS,
  SENTRY_REPLAYS_ON_ERROR_SAMPLE_RATE,
  SENTRY_REPLAYS_SESSION_SAMPLE_RATE,
  SENTRY_TRACES_SAMPLE_RATE,
} from "@/constants/sentry";
import { scrubSensitiveData } from "@/utils/sentryScrub";

Sentry.init({
  // 개발 배포는 NEXT_PUBLIC_SENTRY_DSN으로 개발용 프로젝트에 보낸다 (기본값은 운영 DSN)
  dsn: SENTRY_DSN,

  // 로컬 개발(next dev) 에러가 운영 알림(Discord)으로 전송되지 않도록 production 빌드에서만 활성화
  enabled: env.IS_PRODUCTION,

  // 개발 서버 이벤트가 운영(production)과 섞이지 않도록 배포 환경 이름을 지정한다 (next.config.ts의 NEXT_PUBLIC_DEPLOYMENT_ENV)
  environment: process.env.NEXT_PUBLIC_DEPLOYMENT_ENV,

  // 인스타그램 안드로이드 인앱 브라우저가 주입한 스크립트의 오류 (우리 코드와 무관)
  ignoreErrors: ["Java object is gone"],

  // 추가 기능을 위한 선택적 integrations
  integrations: [Sentry.replayIntegration()],

  // 무료 쿼터를 지키기 위해 트레이스는 일부만, 로그는 보내지 않음 (GLB-249)
  tracesSampleRate: SENTRY_TRACES_SAMPLE_RATE,
  enableLogs: SENTRY_ENABLE_LOGS,

  // 일반 세션 리플레이는 수집하지 않고, 오류가 난 세션의 리플레이만 남긴다 (GLB-249)
  replaysSessionSampleRate: SENTRY_REPLAYS_SESSION_SAMPLE_RATE,
  replaysOnErrorSampleRate: SENTRY_REPLAYS_ON_ERROR_SAMPLE_RATE,

  // 사용자 PII(개인 식별 정보) 전송을 활성화한다
  // https://docs.sentry.io/platforms/javascript/guides/nextjs/configuration/options/#sendDefaultPii
  sendDefaultPii: true,

  // PII 전송은 켜 두되, 인증 쿠키·토큰·일회용 로그인 code는 보내기 전에 지움 (GLB-182)
  beforeSend: scrubSensitiveData,
  beforeSendTransaction: scrubSensitiveData,
});

export const onRouterTransitionStart = Sentry.captureRouterTransitionStart;
