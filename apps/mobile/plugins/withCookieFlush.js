const { withMainActivity } = require("expo/config-plugins");

const ON_PAUSE = `
  // 로그아웃처럼 페이지 로드 없이 바뀐 쿠키는 디스크에 늦게 저장됨
  // 저장 전에 앱이 종료되면 지운 쿠키가 되살아나므로 화면에서 내려갈 때 바로 저장함 (GLB-413)
  override fun onPause() {
    super.onPause()
    android.webkit.CookieManager.getInstance().flush()
  }
`;

/** MainActivity.kt 클래스 끝에 onPause를 넣음. 넣을 수 없는 형태면 조용히 빠지지 않도록 빌드를 멈춤 */
const addCookieFlush = contents => {
  if (contents.includes("CookieManager.getInstance().flush()")) return contents;
  const end = contents.lastIndexOf("}");
  if (end === -1 || !contents.includes("class MainActivity") || contents.includes("fun onPause(")) {
    throw new Error("withCookieFlush: MainActivity에 onPause를 추가할 수 없습니다.");
  }
  return contents.slice(0, end) + ON_PAUSE + contents.slice(end);
};

module.exports = config =>
  withMainActivity(config, mod => {
    mod.modResults.contents = addCookieFlush(mod.modResults.contents);
    return mod;
  });
module.exports.addCookieFlush = addCookieFlush;
