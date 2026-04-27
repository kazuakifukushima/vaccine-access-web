"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const ITEMS = [
  { href: "/", label: "条件で探す" },
  { href: "/by-ward", label: "区から探す" },
  { href: "/by-vaccine", label: "ワクチンから探す" },
];

export function Nav() {
  const pathname = usePathname();
  return (
    <nav className="nav" aria-label="主要ナビゲーション">
      <div className="nav-inner">
        <Link href="/" className="nav-brand">
          東京23区ワクチンナビ
        </Link>
        <ul className="nav-links">
          {ITEMS.map((it) => {
            const active =
              it.href === "/" ? pathname === "/" : pathname?.startsWith(it.href);
            return (
              <li key={it.href}>
                <Link
                  href={it.href}
                  className={active ? "nav-link nav-link-active" : "nav-link"}
                  aria-current={active ? "page" : undefined}
                >
                  {it.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    </nav>
  );
}
