import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { COMPANIES, COMPANY_STATUS_LABELS, type Company } from "@bulten/config/companies";
import { CompanyBadge } from "@/components/site/company-card";
import { getDb } from "@/lib/db";
import { fiscalYearLabel, formatMoney, getLatestRevenues } from "@/lib/site/companies";

export const metadata: Metadata = {
  title: "Yapay zekâ şirketleri kataloğu",
  description:
    "Yapay zekâ alanındaki büyük şirketlerin profilleri: CEO, yönetim kadrosu, yatırımcılar, hedefler ve son 5 yıllık bilançolar.",
  alternates: { canonical: "/sirketler" },
};

const GROUPS: { title: string; description: string; filter: (c: Company) => boolean }[] = [
  {
    title: "Halka açık şirketler",
    description: "Borsada işlem gören şirketler; son 5 yıllık bilançoları sayfalarında.",
    filter: (c) => c.status === "public",
  },
  {
    title: "Halka açık olmayan şirketler",
    description: "Girişim sermayesiyle büyüyen yapay zekâ laboratuvarları ve platformlar.",
    filter: (c) => c.status !== "public",
  },
];

export default async function CompaniesPage() {
  await connection();
  const revenues = await getLatestRevenues(getDb());
  return (
    <div className="page-wide space-y-10">
      <header className="space-y-2">
        <h1 className="text-3xl font-bold tracking-tight text-black">Yapay zekâ şirketleri</h1>
        <p className="max-w-2xl text-gray-600">
          Yapay zekâ teknolojilerine yön veren büyük şirketler. Bir şirkete tıklayarak
          CEO&apos;sunu, yönetim kadrosunu, yatırımcılarını, hedeflerini ve halka açıksa son 5
          yıllık bilançosunu görebilirsiniz.
        </p>
        <p className="text-sm">
          <Link href="/hisse-panosu" className="font-semibold text-blue-700 hover:underline">
            Halka açık şirketlerin bugünkü hisse değişimleri: AI hisse panosu →
          </Link>
        </p>
      </header>
      {GROUPS.map((group) => {
        const companies = COMPANIES.filter(group.filter);
        return (
          <section key={group.title} className="space-y-4">
            <div>
              <h2 className="text-xl font-bold text-black">{group.title}</h2>
              <p className="text-sm text-gray-500">{group.description}</p>
            </div>
            <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {companies.map((company) => {
                const latest = revenues.get(company.slug);
                return (
                  <li key={company.slug}>
                    <Link
                      href={`/sirketler/${company.slug}`}
                      className="group flex h-full flex-col gap-3 rounded-xl bg-white p-4 ring-1 ring-gray-200 transition hover:ring-blue-500"
                    >
                      <div className="flex items-center gap-3">
                        <CompanyBadge company={company} />
                        <div className="min-w-0">
                          <span className="block font-bold text-black group-hover:text-blue-700">
                            {company.name}
                          </span>
                          <span className="block text-xs text-gray-500">{company.sector}</span>
                        </div>
                      </div>
                      <p className="line-clamp-3 text-sm text-gray-700">{company.summary}</p>
                      <dl className="mt-auto grid grid-cols-2 gap-2 text-xs">
                        <div>
                          <dt className="text-gray-500">CEO</dt>
                          <dd className="font-medium text-gray-900">{company.ceo}</dd>
                        </div>
                        <div>
                          <dt className="text-gray-500">
                            {latest ? `Gelir ${fiscalYearLabel(latest)}` : "Durum"}
                          </dt>
                          <dd className="font-medium text-gray-900">
                            {latest
                              ? formatMoney(latest.revenue, latest.currency)
                              : company.ticker
                                ? company.ticker
                                : COMPANY_STATUS_LABELS[company.status]}
                          </dd>
                        </div>
                      </dl>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
