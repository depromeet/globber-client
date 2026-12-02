import type { ReactNode } from "react";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "오류 안내",
};

export default function Layout({ children }: { children: ReactNode }) {
  return children;
}
