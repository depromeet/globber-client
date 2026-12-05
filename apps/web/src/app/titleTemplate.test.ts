import type { Metadata } from "next";

import { readdirSync, statSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, it } from "vitest";

import { TITLE_TEMPLATE } from "@/constants/site";

const APP_DIR = dirname(fileURLToPath(import.meta.url));

const listLayouts = (dir: string): string[] =>
  readdirSync(dir).flatMap(name => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return listLayouts(path);
    return name === "layout.tsx" ? [path] : [];
  });

const hasChildRoute = (dir: string) =>
  readdirSync(dir).some(name => {
    const path = join(dir, name);
    return statSync(path).isDirectory() && readdirSync(path).some(file => file === "page.tsx" || file === "layout.tsx");
  });

// Next.js는 문자열 제목을 받은 레이아웃 아래로 루트의 title.template을 넘기지 않음
// 하위 경로가 있는 레이아웃은 템플릿을 다시 지정해야 하위 화면도 "화면명 | Globber"가 됨 (GLB-359)
const parentLayouts = listLayouts(APP_DIR)
  .filter(path => dirname(path) !== APP_DIR && hasChildRoute(dirname(path)))
  .map(path => relative(APP_DIR, path));

it("하위 경로가 있는 레이아웃이 있다", () => {
  expect(parentLayouts).toEqual(expect.arrayContaining(["record/layout.tsx", "record/edit/layout.tsx"]));
});

it.each(parentLayouts)("%s는 하위 화면에 제목 템플릿을 넘긴다 (GLB-359)", async path => {
  const { metadata } = (await import(`./${path.replace(/\.tsx$/, "")}`)) as { metadata: Metadata };

  expect(metadata.title).toEqual(expect.objectContaining({ template: TITLE_TEMPLATE }));
});
