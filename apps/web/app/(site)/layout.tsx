import Link from "next/link";
import type { ReactNode } from "react";
import { brand } from "@bulten/email-templates";

export default function SiteLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b border-gray-200">
        <div className="mx-auto flex max-w-3xl flex-wrap items-center gap-x-6 gap-y-3 px-6 py-4">
          <Link href="/" className="text-xl font-bold tracking-tight">
            {brand.name}
          </Link>
          <nav className="flex gap-4 text-sm text-gray-700">
            <Link href="/" className="hover:text-gray-950">
              Haberler
            </Link>
            <Link href="/bultenler" className="hover:text-gray-950">
              Bülten arşivi
            </Link>
          </nav>
          <form action="/ara" className="ml-auto" role="search">
            <label htmlFor="site-search" className="sr-only">
              Haberlerde ara
            </label>
            <input
              id="site-search"
              type="search"
              name="q"
              placeholder="Haberlerde ara"
              className="w-40 rounded-md border border-gray-300 px-3 py-1.5 text-sm sm:w-56"
            />
          </form>
        </div>
      </header>
      <main className="mx-auto w-full max-w-3xl flex-1 px-6 py-10">{children}</main>
      <footer className="border-t border-gray-200">
        <div className="mx-auto flex max-w-3xl flex-wrap gap-x-6 gap-y-2 px-6 py-6 text-sm text-gray-500">
          <span>
            © {new Date().getFullYear()} {brand.name}
          </span>
          <Link href="/gizlilik" className="hover:underline">
            Gizlilik ve KVKK
          </Link>
          <a href="/rss.xml" className="hover:underline">
            RSS
          </a>
        </div>
      </footer>
    </div>
  );
}
