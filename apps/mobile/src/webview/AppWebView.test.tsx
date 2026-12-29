import { WebView } from "react-native-webview";
import { act, create, type ReactTestRenderer } from "react-test-renderer";

import { afterEach, beforeEach, expect, it, vi } from "vitest";

vi.mock("react-native", () => ({
  ActivityIndicator: "activity-indicator",
  BackHandler: { addEventListener: vi.fn(() => ({ remove: vi.fn() })) },
  Linking: { openURL: vi.fn() },
  Platform: { OS: "ios" },
  Pressable: "pressable",
  StyleSheet: { create: (styles: object) => styles },
  Text: "text",
  View: "view",
}));
vi.mock("react-native-webview", () => ({ WebView: "webview" }));
vi.mock("expo-constants", () => ({ default: { expoConfig: { version: "test" } } }));

import { theme } from "../theme";
import { AppWebView } from "./AppWebView";

let renderer: ReactTestRenderer | undefined;
const reload = vi.fn();
const errorText = "페이지를 불러오지 못했어요";

beforeEach(() => vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true));

afterEach(async () => {
  if (renderer) await act(() => renderer?.unmount());
  renderer = undefined;
  reload.mockReset();
  vi.unstubAllGlobals();
});

const renderWebView = async (onReady = vi.fn()) => {
  await act(() => {
    renderer = create(<AppWebView onReady={onReady} />, {
      createNodeMock: element => (element.type === "webview" ? { reload } : null),
    });
  });
  const webview = () => renderer!.root.findByType(WebView);
  const webviewWrapper = () => renderer!.root.find(node => node.props["aria-hidden"] !== undefined);
  const retryButton = () => renderer!.root.find(node => node.props.accessibilityRole === "button");
  return { onReady, webview, webviewWrapper, retryButton };
};

const networkError = () => ({
  nativeEvent: { description: "Network request failed", code: -1009 },
  preventDefault: vi.fn(),
});

it("네트워크 오류가 발생하면 오류 안내와 다시 시도 버튼을 표시한다", async () => {
  const { webview, webviewWrapper, retryButton } = await renderWebView();
  const event = networkError();
  await act(() => webview().props.onError(event));

  expect(JSON.stringify(renderer?.toJSON())).toContain(errorText);
  expect(retryButton().props.accessibilityRole).toBe("button");
  expect(JSON.stringify(renderer?.toJSON())).toContain("다시 시도");
  expect(webviewWrapper().props["aria-hidden"]).toBe(true);
  expect(event.preventDefault).toHaveBeenCalledOnce();
});

it("다시 시도 버튼을 누르면 오류 안내를 닫고 WebView를 한 번 다시 불러온다", async () => {
  const { webview, webviewWrapper, retryButton } = await renderWebView();
  await act(() => webview().props.onError(networkError()));

  await act(() => retryButton().props.onPress());

  expect(reload).toHaveBeenCalledTimes(1);
  expect(JSON.stringify(renderer?.toJSON())).not.toContain(errorText);
  expect(webviewWrapper().props["aria-hidden"]).toBe(false);
});

it("다시 시도 후 503 점검 응답이면 앱 오류 안내를 표시하지 않는다", async () => {
  const { webview, webviewWrapper, retryButton } = await renderWebView();
  await act(() => webview().props.onError(networkError()));
  await act(() => retryButton().props.onPress());

  await act(() => webview().props.onHttpError({ nativeEvent: { statusCode: 503 } }));

  expect(reload).toHaveBeenCalledTimes(1);
  expect(JSON.stringify(renderer?.toJSON())).not.toContain(errorText);
  expect(webviewWrapper().props["aria-hidden"]).toBe(false);
});

it.each([500, 502, 504])("HTTP %i 응답은 오류 안내와 다시 시도 버튼을 표시한다", async statusCode => {
  const { webview, retryButton } = await renderWebView();

  await act(() => webview().props.onHttpError({ nativeEvent: { statusCode } }));

  expect(JSON.stringify(renderer?.toJSON())).toContain(errorText);
  expect(JSON.stringify(renderer?.toJSON())).toContain("다시 시도");
  expect(retryButton().props.accessibilityRole).toBe("button");
});

it("503과 4xx 응답은 오류 화면을 표시하지 않고 새 로드 시작은 기존 오류를 닫는다", async () => {
  const { webview } = await renderWebView();

  await act(() => webview().props.onHttpError({ nativeEvent: { statusCode: 503 } }));
  await act(() => webview().props.onHttpError({ nativeEvent: { statusCode: 404 } }));
  expect(JSON.stringify(renderer?.toJSON())).not.toContain(errorText);

  await act(() => webview().props.onHttpError({ nativeEvent: { statusCode: 502 } }));
  expect(JSON.stringify(renderer?.toJSON())).toContain(errorText);
  await act(() => webview().props.onLoadStart());
  expect(JSON.stringify(renderer?.toJSON())).not.toContain(errorText);
});

it("로드 종료를 onReady로 전달하고 재시도 후 재실패도 오류 안내로 표시한다", async () => {
  const onReady = vi.fn();
  const { webview, retryButton } = await renderWebView(onReady);
  await act(() => webview().props.onError(networkError()));
  await act(() => retryButton().props.onPress());
  await act(() => webview().props.onError(networkError()));
  await act(() => webview().props.onLoadEnd());

  expect(reload).toHaveBeenCalledTimes(1);
  expect(JSON.stringify(renderer?.toJSON())).toContain(errorText);
  expect(onReady).toHaveBeenCalledTimes(1);
});

it("카카오 화면에서만 WebView 배경을 밝게 바꾸고 서비스 화면으로 돌아오면 되돌린다", async () => {
  const { webview } = await renderWebView();
  const background = () => Object.assign({}, ...webview().props.style.filter(Boolean)).backgroundColor;
  const moveTo = (url: string) => act(() => webview().props.onNavigationStateChange({ url, canGoBack: true }));

  expect(background()).toBe(theme.background);
  await moveTo("https://accounts.kakao.com/login/?continue=x");
  expect(background()).toBe(theme.kakaoBackground);
  await moveTo("https://globber.world/globe/abc");
  expect(background()).toBe(theme.background);
});
