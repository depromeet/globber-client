import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { isLoginFlowUrl, isPostLoginPageUrl, shouldLoadInWebView } from "./navigationPolicy.ts";

describe("isLoginFlowUrl", () => {
  it("카카오 도메인과 서비스의 OAuth 경로는 로그인 진행 중으로 본다", () => {
    assert.equal(isLoginFlowUrl("https://accounts.kakao.com/login?continue=x", WEB_URL), true);
    assert.equal(isLoginFlowUrl("https://kauth.kakao.com/oauth/authorize", WEB_URL), true);
    assert.equal(isLoginFlowUrl("https://globber.world/login/oauth/start", WEB_URL), true);
    assert.equal(isLoginFlowUrl("https://globber.world/login/oauth/success?state=a&code=b", WEB_URL), true);
    assert.equal(isLoginFlowUrl("https://globber.world/login/oauth2/code/kakao?code=c", WEB_URL), true);
  });

  it("로그인 화면·약관·서비스 화면·다른 도메인은 로그인 진행 중이 아니다", () => {
    assert.equal(isLoginFlowUrl("https://globber.world/login", WEB_URL), false);
    assert.equal(isLoginFlowUrl("https://globber.world/login?error=oauth_failed", WEB_URL), false);
    assert.equal(isLoginFlowUrl("https://globber.world/terms", WEB_URL), false);
    assert.equal(isLoginFlowUrl("https://globber.world/globe/abc", WEB_URL), false);
    assert.equal(isLoginFlowUrl("https://evil.example/login/oauth/start", WEB_URL), false);
    assert.equal(isLoginFlowUrl("about:blank", WEB_URL), false);
  });
});

describe("isPostLoginPageUrl", () => {
  it("/login 아래가 아닌 서비스 화면이면 로그인 후 화면으로 본다", () => {
    assert.equal(isPostLoginPageUrl("https://globber.world/globe/abc", WEB_URL), true);
    assert.equal(isPostLoginPageUrl("https://globber.world/nation-select", WEB_URL), true);
    assert.equal(isPostLoginPageUrl("https://globber.world", WEB_URL), true);
    assert.equal(isPostLoginPageUrl("https://dev.globber.world/globe/abc", "https://dev.globber.world"), true);
  });

  it("로그인 화면(실패 안내 포함)과 OAuth 경로, 다른 도메인은 제외한다", () => {
    assert.equal(isPostLoginPageUrl("https://globber.world/login", WEB_URL), false);
    assert.equal(isPostLoginPageUrl("https://globber.world/login?error=oauth_failed", WEB_URL), false);
    assert.equal(isPostLoginPageUrl("https://globber.world/login/oauth/success", WEB_URL), false);
    assert.equal(isPostLoginPageUrl("https://globber.world/loginx", WEB_URL), true);
    assert.equal(isPostLoginPageUrl("https://accounts.kakao.com/login", WEB_URL), false);
  });
});

const WEB_URL = "https://globber.world";

const expectLoad = (url: string, expected: boolean, webUrl = WEB_URL) =>
  assert.equal(shouldLoadInWebView(url, webUrl), expected, `${url} (기준: ${webUrl})`);

describe("shouldLoadInWebView", () => {
  it("서비스 도메인과 하위 도메인은 WebView 안에서 연다", () => {
    expectLoad("https://globber.world/globe/abc", true);
    expectLoad("https://www.globber.world/login", true);
    expectLoad("https://GLOBBER.WORLD:443/", true);
    expectLoad("about:blank", true);
  });

  it("카카오 로그인 도메인은 WebView 안에서 연다", () => {
    expectLoad("https://accounts.kakao.com/login?continue=x", true);
    expectLoad("https://kauth.kakao.com/oauth/authorize", true);
    expectLoad("https://k.kakaocdn.net/img.png", true);
  });

  it("userinfo(아이디:비밀번호@)로 허용 도메인을 위장해도 실제 호스트로 판단한다", () => {
    expectLoad("https://x.kakao.com:p@evil.example/", false);
    expectLoad("https://globber.world:x@evil.example/", false);
    expectLoad("https://globber.world@evil.example/", false);
  });

  it("query/fragment 안의 @ 에 속지 않는다 (React Native 내장 URL의 hostname 버그)", () => {
    expectLoad("https://evil.example/?next=a@globber.world", false);
    expectLoad("https://evil.example/#a@accounts.kakao.com", false);
  });

  it("백슬래시를 경로 구분자로 취급한다 (WHATWG 규칙)", () => {
    expectLoad("https://evil.example\\@globber.world", false);
  });

  it("유사 도메인과 외부 도메인은 외부로 넘긴다", () => {
    expectLoad("https://globber.world.evil.example/", false);
    expectLoad("https://evilglobber.world/", false);
    expectLoad("https://kakao.com.evil.example/", false);
    expectLoad("http://evil.example/", false);
  });

  it("http(s)가 아닌 스킴은 외부로 넘긴다", () => {
    expectLoad("kakaotalk://kakaolink", false);
    expectLoad("javascript:alert(1)", false);
    expectLoad("tel:01012345678", false);
    expectLoad("intent://authorize#Intent;scheme=kakaokompassauth;end", false);
  });

  it("localhost/IP 기준일 때는 정확히 일치하는 호스트만 허용한다", () => {
    expectLoad("http://10.0.2.2:3000/login", true, "http://10.0.2.2:3000");
    expectLoad("http://192.168.2.2/", false, "http://10.0.2.2:3000");
    expectLoad("http://localhost:3000/x", true, "http://localhost:3000");
    expectLoad("http://evil.localhost/", false, "http://localhost:3000");
  });
});
