import type { ReactNode } from "react";
import type { Metadata } from "next";

import { TITLE_TEMPLATE } from "@/constants/site";

export const metadata: Metadata = {
  // 하위 화면에도 "화면명 | Globber" 형식이 적용되도록 템플릿을 다시 지정함 (GLB-359)
  title: { default: "내 지구본", template: TITLE_TEMPLATE },
};

export default function Layout({ children }: { children: ReactNode }) {
  return children;
}
