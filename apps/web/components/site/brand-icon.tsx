"use client";

import { usePathname } from "next/navigation";

export function BrandIcon() {
  if (usePathname() === "/") return null;
  return <img src="/logo-ikon.svg" alt="" width={32} height={32} className="h-8 w-8" />;
}
