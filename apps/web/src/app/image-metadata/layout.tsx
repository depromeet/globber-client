import type { ReactNode } from "react";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "기록 편집",
};

export default function Layout({ children }: { children: ReactNode }) {
  return children;
}
