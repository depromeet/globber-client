"use client";

import { useEffect } from "react";

import * as Sentry from "@sentry/nextjs";

// 루트 레이아웃까지 실패했을 때만 뜨는 화면이라 globals.css·공통 컴포넌트를 쓸 수 없어 인라인 스타일로 그린다 (GLB-331)
const styles = {
  body: {
    margin: 0,
    minHeight: "100dvh",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    padding: "32px 16px",
    boxSizing: "border-box",
    background: "#001D39",
    color: "#ffffff",
    fontFamily:
      'Pretendard, -apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", "Noto Sans KR", "Malgun Gothic", sans-serif',
  },
  main: { width: "100%", maxWidth: 384, display: "flex", flexDirection: "column", alignItems: "center", gap: 12 },
  title: { margin: 0, fontSize: 22, fontWeight: 700, lineHeight: 1.4, textAlign: "center" },
  description: { margin: 0, fontSize: 15, lineHeight: 1.6, color: "rgba(255, 255, 255, 0.7)", textAlign: "center" },
  button: {
    marginTop: 16,
    width: "100%",
    padding: "16px 0",
    border: "none",
    borderRadius: 16,
    background: "#ffffff",
    color: "#001D39",
    fontSize: 16,
    fontWeight: 700,
    cursor: "pointer",
  },
} satisfies Record<string, React.CSSProperties>;

export default function GlobalError({ error }: { error: Error & { digest?: string } }) {
  useEffect(() => {
    Sentry.captureException(error);
  }, [error]);

  return (
    <html lang="ko">
      <body style={styles.body}>
        <main style={styles.main}>
          <h1 style={styles.title}>일시적인 오류가 발생했어요</h1>
          <p style={styles.description}>
            잠시 후 다시 시도해 주세요.
            <br />
            문제가 계속되면 앱을 다시 열어 주세요.
          </p>
          <button type="button" style={styles.button} onClick={() => window.location.reload()}>
            다시 시도
          </button>
        </main>
      </body>
    </html>
  );
}
