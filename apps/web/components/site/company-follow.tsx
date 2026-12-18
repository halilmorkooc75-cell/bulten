import Link from "next/link";
import type { Company } from "@bulten/config/companies";
import { followCompanyAction } from "@/app/(site)/actions";
import type { Member } from "@/lib/members";

const NOTICES: Record<string, { text: string; ok: boolean }> = {
  eklendi: {
    text: "Takip ediyorsunuz. Bu şirketle ilgili yeni haberler e-postanıza anında gelecek.",
    ok: true,
  },
  birakildi: { text: "Takibi bıraktınız.", ok: true },
  "onay-gerekli": {
    text: "Takip etmek için e-posta almayı onaylayan kutucuğu işaretleyin.",
    ok: false,
  },
};

/**
 * Şirket sayfasındaki "Takip et" düğmesi. Takip edilen şirketin haberleri
 * üyeye anlık e-postayla gider; liste Hesabım sayfasında yönetilir.
 */
export function CompanyFollow({
  company,
  member,
  notice,
}: {
  company: Company;
  member: Member | null;
  notice?: string;
}) {
  const message = notice ? NOTICES[notice] : undefined;
  const following = !!member?.companies.includes(company.slug);
  const needsConsent = !!member && member.status !== "active";
  const back = `/sirketler/${company.slug}`;

  return (
    <div className="space-y-2">
      {!member ? (
        <Link
          href={`/giris?sonra=${encodeURIComponent(back)}`}
          className="inline-flex items-center gap-1.5 rounded-md bg-blue-600 px-3 py-1.5 text-sm font-semibold text-white hover:bg-blue-500"
        >
          <span aria-hidden>＋</span> Takip et
        </Link>
      ) : (
        <form action={followCompanyAction} className="space-y-2">
          <input type="hidden" name="slug" value={company.slug} />
          <input type="hidden" name="follow" value={following ? "0" : "1"} />
          <input type="hidden" name="sonra" value={back} />
          {following ? (
            <div className="flex items-center gap-3">
              <span className="inline-flex items-center gap-1.5 rounded-md bg-green-50 px-3 py-1.5 text-sm font-semibold text-green-900 ring-1 ring-green-200">
                ✓ Takip ediliyor
              </span>
              <button type="submit" className="text-sm text-gray-600 underline hover:text-gray-900">
                Takibi bırak
              </button>
            </div>
          ) : (
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-md bg-blue-600 px-3 py-1.5 text-sm font-semibold text-white hover:bg-blue-500"
            >
              <span aria-hidden>＋</span> Takip et
            </button>
          )}
          {needsConsent && !following && (
            <label className="flex max-w-sm items-start gap-2 text-xs text-gray-600">
              <input type="checkbox" name="consent" required className="mt-0.5" />
              <span>
                {company.name} haberlerini e-postayla almak istiyorum.{" "}
                <Link href="/gizlilik" className="underline">
                  Aydınlatma metnini
                </Link>{" "}
                okudum.
              </span>
            </label>
          )}
        </form>
      )}
      {message && (
        <p role="status" className={`text-sm ${message.ok ? "text-green-800" : "text-red-700"}`}>
          {message.text}{" "}
          {message.ok && (
            <Link href="/hesabim" className="underline">
              Takip listem
            </Link>
          )}
        </p>
      )}
    </div>
  );
}
