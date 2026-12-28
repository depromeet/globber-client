import assert from "node:assert/strict";
import { describe, it } from "node:test";

import withCookieFlush from "./withCookieFlush.js";

const { addCookieFlush } = withCookieFlush;
const MAIN_ACTIVITY = "class MainActivity : ReactActivity() {\n  fun a() {\n  }\n}\n";

describe("addCookieFlush", () => {
  it("클래스 안에 쿠키를 저장하는 onPause를 한 번만 넣는다", () => {
    const once = addCookieFlush(MAIN_ACTIVITY);
    assert.match(
      once,
      /override fun onPause\(\) \{\s+super\.onPause\(\)\s+android\.webkit\.CookieManager\.getInstance\(\)\.flush\(\)\s+\}\n\}\n$/
    );
    assert.equal(addCookieFlush(once), once);
  });

  it("넣을 수 없는 형태면 오류를 낸다", () => {
    assert.throws(() => addCookieFlush("class Other {}"));
    assert.throws(() => addCookieFlush("class MainActivity { override fun onPause() {} }"));
  });
});
