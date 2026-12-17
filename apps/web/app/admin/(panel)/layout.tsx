import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { requireAdmin } from "@/lib/auth/session";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { logout } from "../(auth)/actions";

export const metadata: Metadata = {
  title: { default: "Admin", template: "%s · Admin" },
  robots: { index: false },
};

const nav = [
  { href: "/admin", label: "Gelen kutusu" },
  { href: "/admin/bultenler", label: "Bültenler" },
  { href: "/admin/hikaye/yeni", label: "Haber ekle" },
];

export default async function PanelLayout({ children }: { children: ReactNode }) {
  const admin = await requireAdmin();
  return (
    <div className="min-h-screen bg-gray-50">
      <header className="border-b border-gray-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center gap-6 px-6 py-3">
          <Link href="/admin" className="font-semibold">
            Bülten admin
          </Link>
          <nav className="flex gap-4 text-sm">
            {nav.map((item) => (
              <Link key={item.href} href={item.href} className="text-gray-700 hover:text-gray-950">
                {item.label}
              </Link>
            ))}
          </nav>
          <form action={logout} className="ml-auto flex items-center gap-3 text-sm text-gray-600">
            <span>{admin.name ?? admin.email}</span>
            <button type="submit" className="underline hover:text-gray-900">
              Çıkış
            </button>
            <ThemeToggle />
          </form>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-6 py-8">{children}</main>
    </div>
  );
}
