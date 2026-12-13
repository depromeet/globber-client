import { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, BackHandler, Linking, Platform, StyleSheet, View } from "react-native";
import { WebView, type WebViewNavigation } from "react-native-webview";
import type {
  ShouldStartLoadRequest,
  WebViewErrorEvent,
  WebViewNavigationEvent,
} from "react-native-webview/lib/WebViewTypes";

import Constants from "expo-constants";

import { env } from "../config/env";
import { theme } from "../theme";
import { ErrorView } from "./ErrorView";
import { type IntentUrl, parseIntentUrl } from "./intentUrl";
import { isLoginFlowUrl, isPostLoginPageUrl, shouldLoadInWebView } from "./navigationPolicy";

type AppWebViewProps = {
  /** 첫 화면 로드가 끝나면(성공/실패 모두) 호출됩니다. 스플래시를 숨기는 데 사용합니다. */
  onReady: () => void;
};

// 웹에서 앱 안에서 열렸는지 구분할 수 있도록 User-Agent에 앱 식별자를 붙입니다.
const APP_USER_AGENT_NAME = `GlobberApp/${Constants.expoConfig?.version ?? "0"}`;

// 웹 middleware가 점검 모드에서 점검 페이지를 이 상태 코드로 응답합니다.
const MAINTENANCE_STATUS_CODE = 503;

export const AppWebView = ({ onReady }: AppWebViewProps) => {
  const [hasError, setHasError] = useState(false);
  // iOS는 기록만 지우는 API가 없어 WebView를 새로 띄워 기록을 비움 (key가 바뀌면 다시 마운트됨)
  const [webViewKey, setWebViewKey] = useState(0);
  const [sourceUri, setSourceUri] = useState<string>(env.WEB_URL);
  const webViewRef = useRef<WebView>(null);
  const canGoBackRef = useRef(false);
  /** 카카오 로그인 화면·OAuth 경로를 지나왔는지 (로그인 후 첫 화면에서 기록을 비울지 판단) */
  const hasPassedLoginFlowRef = useRef(false);
  /**
   * Android에서 기록을 지운 화면 주소
   * 지운 뒤에도 같은 주소의 이전 이벤트(Next.js의 replaceState 등)가 canGoBack: true로 올 수 있어, 다른 주소로 이동하기 전까지는 뒤로 갈 기록이 없다고 봄
   */
  const clearedHistoryUrlRef = useRef<string | null>(null);

  // Android 하드웨어 뒤로가기: 웹 히스토리가 있으면 웹에서 뒤로, 없으면 앱 종료
  useEffect(() => {
    if (Platform.OS !== "android") return;

    const subscription = BackHandler.addEventListener("hardwareBackPress", () => {
      if (canGoBackRef.current) {
        webViewRef.current?.goBack();
        return true;
      }
      return false;
    });

    return () => subscription.remove();
  }, []);

  const handleNavigationStateChange = useCallback((state: WebViewNavigation) => {
    if (clearedHistoryUrlRef.current !== null && state.url !== clearedHistoryUrlRef.current) {
      clearedHistoryUrlRef.current = null;
    }
    canGoBackRef.current = clearedHistoryUrlRef.current === null && state.canGoBack;
    if (isLoginFlowUrl(state.url, env.WEB_URL)) hasPassedLoginFlowRef.current = true;
  }, []);

  /**
   * 로그인을 마치고 서비스 화면에 들어오면 로그인 과정의 기록(/login, 카카오 화면)을 지움
   * 남겨 두면 뒤로 가기가 카카오 화면과 로그인 화면으로 돌아가 앱을 바로 끌 수 없음
   */
  const handleLoadEnd = useCallback(
    ({ nativeEvent }: WebViewNavigationEvent | WebViewErrorEvent) => {
      onReady();
      if (!hasPassedLoginFlowRef.current || !isPostLoginPageUrl(nativeEvent.url, env.WEB_URL)) return;

      hasPassedLoginFlowRef.current = false;
      canGoBackRef.current = false;
      if (Platform.OS === "android") {
        clearedHistoryUrlRef.current = nativeEvent.url;
        webViewRef.current?.clearHistory?.();
        return;
      }
      setSourceUri(nativeEvent.url);
      setWebViewKey(key => key + 1);
    },
    [onReady]
  );

  /**
   * Android `intent:` URL 처리 (카카오톡으로 로그인 등)
   * 앱 스킴 URL로 실행 → 실패 시 대체 URL → 그것도 없으면 Play 스토어
   */
  const openIntent = useCallback(async ({ appUrl, fallbackUrl, packageName }: IntentUrl) => {
    if (appUrl) {
      try {
        await Linking.openURL(appUrl);
        return;
      } catch {
        // 앱이 설치되어 있지 않음 → 대체 경로로 진행
      }
    }

    if (fallbackUrl) {
      if (shouldLoadInWebView(fallbackUrl, env.WEB_URL)) {
        // 허용 도메인이면 WebView 안에서 이동 (이동 시 onShouldStartLoadWithRequest 정책을 다시 거침)
        webViewRef.current?.injectJavaScript(`window.location.href = ${JSON.stringify(fallbackUrl)}; true;`);
      } else {
        Linking.openURL(fallbackUrl).catch(() => undefined);
      }
      return;
    }

    if (packageName) {
      Linking.openURL(`market://details?id=${encodeURIComponent(packageName)}`).catch(() => undefined);
    }
  }, []);

  const handleShouldStartLoad = useCallback(
    (request: ShouldStartLoadRequest) => {
      // iframe 등 하위 프레임 요청은 제한하지 않습니다. (iOS만 isTopFrame 제공)
      if (request.isTopFrame === false) return true;

      if (isLoginFlowUrl(request.url, env.WEB_URL)) hasPassedLoginFlowRef.current = true;

      const intent = parseIntentUrl(request.url);
      if (intent) {
        openIntent(intent).catch(() => undefined);
        return false;
      }

      if (shouldLoadInWebView(request.url, env.WEB_URL)) return true;

      // 외부 링크/커스텀 스킴(kakaotalk://, tel: 등)은 시스템에 위임
      Linking.openURL(request.url).catch(() => undefined);
      return false;
    },
    [openIntent]
  );

  const handleRetry = useCallback(() => {
    setHasError(false);
    webViewRef.current?.reload();
  }, []);

  return (
    <View style={styles.container}>
      <WebView
        key={webViewKey}
        ref={webViewRef}
        source={{ uri: sourceUri }}
        style={styles.webView}
        // 웹 로그인(쿠키)이 WebView 안에서 유지되도록 쿠키/스토리지 허용
        sharedCookiesEnabled
        thirdPartyCookiesEnabled
        domStorageEnabled
        javaScriptEnabled
        applicationNameForUserAgent={APP_USER_AGENT_NAME}
        originWhitelist={["*"]}
        setSupportMultipleWindows={false}
        allowsBackForwardNavigationGestures
        allowsInlineMediaPlayback
        bounces={false}
        overScrollMode="never"
        onNavigationStateChange={handleNavigationStateChange}
        onShouldStartLoadWithRequest={handleShouldStartLoad}
        onLoadEnd={handleLoadEnd}
        onLoadStart={() => setHasError(false)}
        onError={() => setHasError(true)}
        onHttpError={event => {
          const { statusCode } = event.nativeEvent;
          // 503은 웹 점검 모드 응답(점검 안내 페이지)이므로 에러 화면으로 덮지 않습니다.
          if (statusCode >= 500 && statusCode !== MAINTENANCE_STATUS_CODE) setHasError(true);
        }}
        startInLoadingState
        renderLoading={() => (
          <View style={styles.loading}>
            <ActivityIndicator color={theme.textPrimary} />
          </View>
        )}
      />
      {hasError ? <ErrorView onRetry={handleRetry} /> : null}
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.background },
  webView: { flex: 1, backgroundColor: theme.background },
  loading: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: theme.background,
    alignItems: "center",
    justifyContent: "center",
  },
});
