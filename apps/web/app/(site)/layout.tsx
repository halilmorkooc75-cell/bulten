import { InstallBanner, PwaSetup } from "@/components/site/app-install";
import { LogoHero } from "@/components/site/logo-hero";
import { SiteSpeaker } from "@/components/site/selection-speaker";
import { LanguageToggle } from "@/components/site/language-toggle";
import Link from "next/link";
import type { ReactNode } from "react";
import { brand } from "@bulten/email-templates";
import { COMPANY_SUGGESTIONS } from "@bulten/config/companies";
import { COMPANY_LOGOS } from "@/components/site/company-card";
import { PageViewTracker } from "@/components/site/page-view-tracker";
import { SiteSearch } from "@/components/site/site-search";
import { StreakBadge } from "@/components/site/reading-streak";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { getCurrentMember } from "@/lib/auth/member-session";

export default async function SiteLayout({ children }: { children: ReactNode }) {
  const member = await getCurrentMember();
  return (
    <div className="flex min-h-screen flex-col">
      <style>{`
:root {
 --color-white:#F6FAF9;--color-black:#122E34;
 --color-gray-50:#E6F3EF;--color-gray-100:#DFEFEB;--color-gray-200:#C3DDD7;--color-gray-300:#AECBC5;--color-gray-400:#759994;--color-gray-500:#52736F;--color-gray-600:#365D59;--color-gray-700:#254B49;--color-gray-800:#193E40;--color-gray-900:#122E34;--color-gray-950:#0D272B;
 --color-blue-50:#DAF2ED;--color-blue-100:#C8EAE3;--color-blue-200:#A5DAD0;--color-blue-500:#005C59;--color-blue-600:#006C68;--color-blue-700:#005E5A;--color-blue-800:#004D49;--color-blue-900:#123F3F;
}
:root.dark {
 --color-white:#102426;--color-black:#E2F5F1;
 --color-gray-50:#163235;--color-gray-100:#1D3D3F;--color-gray-200:#2D5152;--color-gray-300:#426B69;--color-gray-400:#76A5A0;--color-gray-500:#99BDB8;--color-gray-600:#B6D5CF;--color-gray-700:#C7E5DF;--color-gray-800:#D2EEE9;--color-gray-900:#E2F5F1;--color-gray-950:#F2FFFC;
 --color-blue-50:#143D39;--color-blue-100:#1C4645;--color-blue-200:#25625F;--color-blue-500:#88E9D9;--color-blue-600:#61DCC8;--color-blue-700:#7AE5D4;--color-blue-800:#9CEDDF;--color-blue-900:#C1F5EB;
}
.site-main h1,header nav a:hover{color:var(--color-blue-600)}
header nav a:hover{text-decoration:underline;text-underline-offset:5px}
::selection{background:#9CE9DB;color:#122E34}
`}</style>
      <LogoHero />
      <PageViewTracker />
      <PwaSetup />
      <SiteSpeaker />
      <div aria-hidden="true" className="site-watermark" />
      <header className="border-b border-gray-200">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-x-6 gap-y-3 px-6 py-4">
          <Link href="/" className="flex items-center gap-2 text-xl font-bold tracking-tight">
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
          <nav className="flex flex-wrap gap-3 text-sm text-gray-700">
            <Link href="/" className="hover:text-gray-950">
              Haberler
            </Link>
            <Link href="/bugun" className="hover:text-gray-950">
              5 dakikada bugün
            </Link>
            <Link href="/hikayeler" className="hover:text-gray-950">
              Hikâyeler
            </Link>
            {member && (
              <Link href="/senin-icin" className="hover:text-gray-950">
                Senin için
              </Link>
            )}
            <Link href="/en-cok-okunanlar" className="hover:text-gray-950">
              En çok okunanlar
            </Link>
            <Link href="/bultenler" className="hover:text-gray-950">
              Bülten arşivi
            </Link>
            <Link href="/sesli-bulten" className="hover:text-gray-950">
              Sesli bülten
            </Link>
            <Link href="/sirketler" className="hover:text-gray-950">
              AI şirketleri
            </Link>
            <Link href="/hisse-panosu" className="hover:text-gray-950">
              Hisse panosu
            </Link>
            <Link href="/yatirimlar" className="hover:text-gray-950">
              Yatırımlar
            </Link>
            <Link href="/ai-endeksi" className="hover:text-gray-950">
              AI endeksi
            </Link>
            <Link href="/ai-tarihi" className="hover:text-gray-950">
              AI tarihi
            </Link>
            <Link href="/takvim" className="hover:text-gray-950">
              Takvim
            </Link>
            <Link href="/modeller" className="hover:text-gray-950">
              Modeller
            </Link>
            <Link href="/sozluk" className="hover:text-gray-950">
              Sözlük
            </Link>
            <Link href="/hakkinda" className="hover:text-gray-950">
              Hakkında
            </Link>
          </nav>
          <div className="ml-auto flex flex-wrap items-center gap-2">
            <SiteSearch companies={COMPANY_SUGGESTIONS} logos={[...COMPANY_LOGOS]} />
            <StreakBadge />
            {member?.status === "active" && (
              <Link
                href="/hesabim"
                title={`Abonesiniz: ${
                  [
                    member.frequency === "instant" ? "seçtiğiniz anlık haberler" : null,
                    member.dailyDigest ? "günlük özet" : null,
                    member.weeklyReport ? "haftalık AI raporu" : null,
                  ]
                    .filter(Boolean)
                    .join(", ") || "takip ettiğiniz şirketlerin haberleri"
                } ${member.email} adresine geliyor. Tercihleri değiştirmek için tıklayın.`}
                className="rounded-md bg-green-50 px-3 py-1.5 text-sm font-semibold text-green-900 ring-1 ring-green-200 hover:ring-green-800"
              >
                Abonesiniz
              </Link>
            )}
            <Link
              href={member ? "/hesabim" : "/giris"}
              className="whitespace-nowrap rounded-md bg-blue-600 px-3 py-1.5 text-sm font-semibold text-white hover:bg-blue-500"
            >
              {member ? "Hesabım" : "Giriş yap"}
            </Link>
            <ThemeToggle />
            <LanguageToggle />
          </div>
        </div>
      </header>
      <div className="border-b border-blue-100 bg-blue-50 text-blue-900">
        <p className="mx-auto flex max-w-5xl flex-wrap items-center gap-x-4 gap-y-1 px-6 py-2 text-xs sm:text-sm">
          <span className="flex items-center gap-1.5">
            <span
              aria-hidden="true"
              className="inline-block h-2 w-2 animate-pulse rounded-full bg-green-500"
            />
            Haberler kaynaklardan anlık olarak, 10 dakikada bir otomatik çekilir.
          </span>
          <span className="flex items-center gap-1.5">
            <span aria-hidden="true">✦</span>
            Bu site tamamıyla yapay zekâ tarafından yapılmıştır.
          </span>
          <Link href="/hakkinda" className="font-semibold underline underline-offset-2">
            Ayrıntılar
          </Link>
        </p>
      </div>
      <main className="site-main mx-auto w-full max-w-5xl flex-1 px-6 py-10">
        <InstallBanner />
        {children}
      </main>
      <footer className="border-t border-gray-200">
        <div className="mx-auto flex max-w-5xl flex-wrap gap-x-6 gap-y-2 px-6 py-6 text-sm text-gray-500">
          <span>
            © {new Date().getFullYear()} {brand.name}
          </span>
          <Link href="/hakkinda" className="hover:underline">
            Hakkında
          </Link>
          <Link href="/uygulama" className="hover:underline">
            Telefona kur
          </Link>
          <Link href="/kvkk" className="hover:underline">
            KVKK aydınlatma metni
          </Link>
          <a href="/rss.xml" className="hover:underline">
            RSS
          </a>
          <a href="/sesli-bulten/rss.xml" className="hover:underline">
            Podcast
          </a>
          <p className="w-full text-xs text-gray-500">
            Bu sitede yer alan hiçbir bilgi yatırım tavsiyesi değildir. Haberler 10 dakikada bir
            otomatik çekilir. Bu site tamamıyla yapay zekâ tarafından yapılmıştır.{" "}
            <Link href="/hakkinda#yasal-uyari" className="underline">
              Yasal uyarı
            </Link>
          </p>
        </div>
      </footer>
    </div>
  );
}
