import type { ReactNode } from "react";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "나의 프로필",
};

export default function Layout({ children }: { children: ReactNode }) {
  return children;
}
