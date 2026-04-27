import type { ReactNode } from "react";
import "./globals.css";
import { Nav } from "./components/Nav";

export const metadata = {
  title: "東京23区ワクチンナビ",
  description:
    "東京23区のワクチン助成情報を、条件検索・区別マップ・ワクチン別比較表の3モードでまとめて確認できるツール",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="ja">
      <body>
        <Nav />
        {children}
      </body>
    </html>
  );
}
