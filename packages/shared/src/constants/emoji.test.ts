import { expect, it } from "vitest";

import { EMOJI_LIST } from "./emoji";

it("이모지 목록에 같은 이모지가 두 번 들어 있지 않다 (GLB-309)", () => {
  expect(new Set(EMOJI_LIST).size).toBe(EMOJI_LIST.length);
});
