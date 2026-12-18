import Link from "next/link";
import type { ReactNode } from "react";
import { brand } from "@bulten/email-templates";
import { PageViewTracker } from "@/components/site/page-view-tracker";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { getCurrentMember } from "@/lib/auth/member-session";

export default async function SiteLayout({ children }: { children: ReactNode }) {
  const member = await getCurrentMember();
  return (
    <div className="flex min-h-screen flex-col">
      <PageViewTracker />
      <div aria-hidden="true" className="site-watermark" />
      <header className="border-b border-gray-200">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-x-6 gap-y-3 px-6 py-4">
          <Link href="/" className="flex items-center gap-2 text-xl font-bold tracking-tight">
            <img src="/logo-ikon.svg" alt="" width={32} height={32} className="h-8 w-8" />
            <img
              src="/logo-yazi.svg"
              alt={brand.name}
              width={102}
              height={26}
              className="h-[26px] w-auto dark:hidden"
            />
            <img
              src="/logo-yazi-beyaz.svg"
              alt={brand.name}
              width={102}
              height={26}
              className="hidden h-[26px] w-auto dark:block"
            />
          </Link>
          <nav className="flex gap-4 text-sm text-gray-700">
            <Link href="/" className="hover:text-gray-950">
              Haberler
            </Link>
            <Link href="/bultenler" className="hover:text-gray-950">
              Bülten arşivi
            </Link>
            <Link href="/sirketler" className="hover:text-gray-950">
              AI şirketleri
            </Link>
            <Link href="/ai-tarihi" className="hover:text-gray-950">
              AI tarihi
            </Link>
          </nav>
          <div className="ml-auto flex items-center gap-2">
            <form action="/ara" role="search">
              <label htmlFor="site-search" className="sr-only">
                Haberlerde ara
              </label>
              <input
                id="site-search"
                type="search"
                name="q"
                placeholder="Haberlerde ara"
                className="w-40 rounded-md border border-gray-300 bg-white px-3 py-1.5 text-sm sm:w-56"
              />
            </form>
            {member?.status === "active" && (
              <Link
                href="/hesabim"
                title={`Abonesiniz: ${
                  member.frequency === "instant" ? "seçtiğiniz anlık haberler" : "haftalık bülten"
                } ${member.email} adresine geliyor. Tercihleri değiştirmek için tıklayın.`}
                className="rounded-md bg-green-50 px-3 py-1.5 text-sm font-semibold text-green-900 ring-1 ring-green-200 hover:ring-green-800"
              >
                Abonesiniz
              </Link>
            )}
            <Link
              href={member ? "/hesabim" : "/giris"}
              className="rounded-md bg-blue-600 px-3 py-1.5 text-sm font-semibold text-white hover:bg-blue-500"
            >
              {member ? "Hesabım" : "Giriş yap"}
            </Link>
            <ThemeToggle />
          </div>
        </div>
      </header>
      <main className="site-main mx-auto w-full max-w-5xl flex-1 px-6 py-10">{children}</main>
      <footer className="border-t border-gray-200">
        <div className="mx-auto flex max-w-5xl flex-wrap gap-x-6 gap-y-2 px-6 py-6 text-sm text-gray-500">
          <span>
            © {new Date().getFullYear()} {brand.name}
          </span>
          <Link href="/kvkk" className="hover:underline">
            KVKK aydınlatma metni
          </Link>
          <a href="/rss.xml" className="hover:underline">
            RSS
          </a>
        </div>
      </footer>
    </div>
  );
}
