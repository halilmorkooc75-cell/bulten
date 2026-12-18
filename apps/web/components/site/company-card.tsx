import Link from "next/link";
import { COMPANY_STATUS_LABELS, type Company } from "@bulten/config/companies";

/** Logo yerine şirket renginde baş harf rozeti (dış görsel yüklenmez). */
export function CompanyBadge({ company, size = "md" }: { company: Company; size?: "md" | "lg" }) {
  const initials = company.name
    .replace(/\(.*\)/, "")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0])
    .join("");
  return (
    <span
      aria-hidden="true"
      className={`inline-flex shrink-0 items-center justify-center rounded-lg font-bold text-white ${
        size === "lg" ? "h-14 w-14 text-xl" : "h-10 w-10 text-base"
      }`}
      style={{ backgroundColor: company.color }}
    >
      {initials}
    </span>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[6.5rem_1fr] gap-2 py-1.5">
      <dt className="text-gray-500">{label}</dt>
      <dd className="text-gray-900">{children}</dd>
    </div>
  );
}

/**
 * Wikipedia'daki bilgi kutusu gibi şirket özeti. Haber sayfasının sağında
 * ve şirket sayfasında kullanılır; `linkToProfile` kartı profile bağlar.
 */
export function CompanyInfobox({
  company,
  linkToProfile = false,
}: {
  company: Company;
  linkToProfile?: boolean;
}) {
  return (
    <section
      aria-label={`${company.name} şirket kartı`}
      className="overflow-hidden rounded-xl bg-white ring-1 ring-gray-200"
    >
      <div className="h-1.5" style={{ backgroundColor: company.color }} />
      <div className="space-y-3 p-4">
        <div className="flex items-center gap-3">
          <CompanyBadge company={company} />
          <div className="min-w-0">
            <h2 className="font-bold leading-tight text-black">
              {linkToProfile ? (
                <Link href={`/sirketler/${company.slug}`} className="hover:text-blue-700">
                  {company.name}
                </Link>
              ) : (
                company.name
              )}
            </h2>
            <p className="text-xs text-gray-500">{company.sector}</p>
          </div>
        </div>
        <p className="text-sm text-gray-700">{company.summary}</p>
        <dl className="divide-y divide-gray-100 text-sm">
          <Row label="CEO">{company.ceo}</Row>
          <Row label="Kurucular">{company.founders.join(", ")}</Row>
          <Row label="Kuruluş">{company.founded}</Row>
          <Row label="Merkez">{company.headquarters}</Row>
          <Row label="Durum">
            {COMPANY_STATUS_LABELS[company.status]}
            {company.ticker && (
              <span className="text-gray-500">
                {" "}
                · {company.ticker} ({company.exchange})
              </span>
            )}
          </Row>
          <Row label="Web sitesi">
            <a
              href={company.website}
              target="_blank"
              rel="noopener"
              className="break-all text-blue-700 hover:underline"
            >
              {company.website.replace(/^https?:\/\/(www\.)?/, "")}
            </a>
          </Row>
        </dl>
        {linkToProfile && (
          <Link
            href={`/sirketler/${company.slug}`}
            className="block rounded-md bg-gray-100 px-3 py-2 text-center text-sm font-semibold text-gray-900 hover:bg-gray-200"
          >
            Yönetim, yatırımcılar ve bilanço →
          </Link>
        )}
      </div>
    </section>
  );
}
