import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCompany, type Company } from "@bulten/config/companies";
import { CompanyBadge } from "@/components/site/company-card";
import { StoryCard } from "@/components/site/story-card";
import { TopicPicker } from "@/components/site/topic-picker";
import { getCurrentMember } from "@/lib/auth/member-session";
import { getDb } from "@/lib/db";
import { listPublicCategories, listSavedStories, listStoriesMentioning } from "@/lib/site/stories";
import {
  cancelMembershipAction,
  deleteAccountAction,
  followCompanyAction,
  memberLogout,
  saveMembershipAction,
} from "../actions";

const deleteErrors: Record<string, string> = {
  hatali: "Şifre hatalı. Hesabınız silinmedi.",
  kilitli:
    "Çok fazla hatalı deneme yapıldı. 15 dakika sonra tekrar deneyin ya da şifrenizi yenileyin.",
  onay: "Silmek için onay kutusunu işaretleyin.",
};

export const metadata: Metadata = { title: "Hesabım", robots: { index: false } };

const messages: Record<string, { text: string; ok: boolean }> = {
  hosgeldin: {
    text: "Hesabınız açıldı. Şimdi hangi haberleri almak istediğinizi seçin.",
    ok: true,
  },
  "sifre-yenilendi": { text: "Yeni şifreniz kaydedildi.", ok: true },
  "abone-oldu": {
    text: "Aboneliğiniz başladı. Seçtiğiniz haberler e-postanıza gelecek.",
    ok: true,
  },
  kaydedildi: { text: "Tercihleriniz kaydedildi.", ok: true },
  ayrildi: {
    text: "Aboneliğiniz iptal edildi; artık size hiç e-posta göndermeyeceğiz. Fikrinizi değiştirirseniz aşağıdan yeniden abone olabilirsiniz.",
    ok: true,
  },
  "secim-gerekli": {
    text: "En az birini seçin: anlık haberler, günlük özet ya da haftalık AI raporu.",
    ok: false,
  },
  "onay-gerekli": {
    text: "Devam etmek için aydınlatma metnini okuduğunuzu onaylayın.",
    ok: false,
  },
};

/** Giriş yapmış ziyaretçinin abonelik sayfası. */
export default async function AccountPage({
  searchParams,
}: {
  searchParams: Promise<{ durum?: string; takip?: string; iptal?: string; sil?: string }>;
}) {
  const member = await getCurrentMember();
  if (!member) redirect("/giris");
  const params = await searchParams;
  const message =
    messages[params.durum ?? ""] ??
    (params.takip === "birakildi" ? { text: "Takibi bıraktınız.", ok: true } : undefined);
  const active = member.status === "active";
  const deleteError = deleteErrors[params.sil ?? ""];
  const followed = member.companies
    .map((slug) => getCompany(slug))
    .filter((company): company is Company => !!company);
  const db = getDb();
  const [allCategories, followedNews, savedNews] = await Promise.all([
    listPublicCategories(db),
    listStoriesMentioning(
      db,
      followed.flatMap((company) => company.aliases),
      8,
    ),
    // Tablo henüz oluşmadıysa sayfa düşmesin; liste boş görünür.
    listSavedStories(db, member.id).catch((error: unknown) => {
      console.error("[kaydet] kaydedilenler okunamadı", error);
      return [];
    }),
  ]);
  const categories = allCategories.map(({ slug, name }) => ({ slug, name }));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-semibold">Hesabım</h1>
        <div className="ml-auto flex flex-wrap items-center gap-3 text-sm text-gray-600">
          <span>{member.email}</span>
          {active && (
            <Link
              href="/hesabim?iptal=onay#iptal"
              className="rounded-md px-3 py-1.5 font-semibold text-red-700 ring-1 ring-red-300 hover:bg-red-50"
            >
              Aboneliği iptal et
            </Link>
          )}
          <form action={memberLogout}>
            <button
              type="submit"
              className="rounded-md px-3 py-1.5 font-semibold text-gray-700 ring-1 ring-gray-300 hover:bg-gray-50"
            >
              Çıkış yap
            </button>
          </form>
        </div>
      </div>

      <Link
        href="/senin-icin"
        className="block rounded-xl p-4 text-sm ring-1 ring-blue-200 hover:bg-blue-50"
      >
        <strong className="text-blue-800">Senin için →</strong>{" "}
        <span className="text-gray-700">
          Takip ettiğiniz şirketlere, konularınıza ve okuduklarınıza göre sıralanmış haberler.
        </span>
      </Link>

      {message && (
        <p
          role="status"
          className={`rounded-md p-3 text-sm ${message.ok ? "bg-green-50 text-green-900" : "bg-red-50 text-red-800"}`}
        >
          {message.text}
        </p>
      )}

      <section className="space-y-4 rounded-xl bg-gray-50 p-6 ring-1 ring-gray-200">
        <h2 className="font-semibold">
          {active ? "Aboneliğiniz aktif ✓" : "Haberleri e-postayla alın"}
        </h2>
        <p className="text-sm text-gray-700">
          {active
            ? "Ne alacağınızı aşağıdan değiştirebilirsiniz. Anlık haberlerde yalnız seçtiğiniz konulara uyan haberler gelir. Hiç e-posta istemiyorsanız sağ üstteki “Aboneliği iptal et” düğmesini kullanın."
            : "Seçtiğiniz konulardaki anlık haberleri, her sabah günlük özeti ya da pazartesi haftalık AI raporunu e-postanıza gönderelim."}
        </p>
        <form action={saveMembershipAction} className="space-y-4">
          <TopicPicker
            idPrefix="hesap"
            categories={categories}
            followsCompanies={followed.length > 0}
            initial={
              active
                ? {
                    frequency: member.frequency,
                    keywords: member.keywords,
                    categories: member.categories,
                    dailyDigest: member.dailyDigest,
                    weeklyReport: member.weeklyReport,
                  }
                : {
                    frequency: "weekly",
                    keywords: [],
                    categories: [],
                    dailyDigest: true,
                    weeklyReport: true,
                  }
            }
          />
          {!active && (
            <label className="flex items-start gap-2 text-xs text-gray-600">
              <input type="checkbox" name="consent" required className="mt-0.5" />
              <span>
                Seçtiğim haberleri e-postayla almak istiyorum.{" "}
                <Link href="/kvkk" className="underline">
                  Aydınlatma metnini
                </Link>{" "}
                okudum; istediğim zaman tek tıkla ayrılabilirim.
              </span>
            </label>
          )}
          <button className="rounded-md bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-500">
            {active ? "Kaydet" : "Abone ol"}
          </button>
        </form>
      </section>

      <section id="kaydedilenler" className="space-y-3 rounded-xl p-6 ring-1 ring-gray-200">
        <div className="flex flex-wrap items-baseline gap-2">
          <h2 className="font-semibold">Kaydedilenler</h2>
          {savedNews.length > 0 && (
            <span className="text-sm text-gray-500">{savedNews.length} haber</span>
          )}
        </div>
        {savedNews.length === 0 ? (
          <p className="text-sm text-gray-700">
            Henüz haber kaydetmediniz. Bir haberin altındaki &quot;Kaydet&quot; düğmesine basın;
            sonra okumak için burada toplansın.
          </p>
        ) : (
          <div className="divide-y divide-gray-100">
            {savedNews.map((story) => (
              <StoryCard key={story.id} story={story} />
            ))}
          </div>
        )}
      </section>

      <section className="space-y-4 rounded-xl p-6 ring-1 ring-gray-200">
        <div className="flex flex-wrap items-baseline gap-2">
          <h2 className="font-semibold">Takip ettiğim şirketler</h2>
          <Link href="/sirketler" className="ml-auto text-sm text-blue-700 hover:underline">
            Şirket ekle →
          </Link>
        </div>
        {followed.length === 0 ? (
          <p className="text-sm text-gray-700">
            Henüz şirket takip etmiyorsunuz.{" "}
            <Link href="/sirketler" className="text-blue-700 underline">
              AI şirketleri
            </Link>{" "}
            sayfasından bir şirkete girip &quot;Takip et&quot;e basın; o şirketin haberleri
            e-postanıza anında gelsin.
          </p>
        ) : (
          <>
            <ul className="flex flex-wrap gap-2">
              {followed.map((company) => (
                <li
                  key={company.slug}
                  className="flex items-center gap-2 rounded-lg py-1 pl-1 pr-2 ring-1 ring-gray-200"
                >
                  <CompanyBadge company={company} />
                  <Link
                    href={`/sirketler/${company.slug}`}
                    className="text-sm font-medium hover:underline"
                  >
                    {company.name}
                  </Link>
                  <form action={followCompanyAction}>
                    <input type="hidden" name="slug" value={company.slug} />
                    <input type="hidden" name="follow" value="0" />
                    <input type="hidden" name="sonra" value="/hesabim" />
                    <button
                      type="submit"
                      className="ml-1 text-gray-400 hover:text-red-700"
                      aria-label={`${company.name} takibini bırak`}
                      title="Takibi bırak"
                    >
                      ✕
                    </button>
                  </form>
                </li>
              ))}
            </ul>
            <p className="text-xs text-gray-600">
              {active
                ? "Bu şirketlerin yeni haberleri e-postanıza anında gelir (yalnız özet e-postalarını seçtiyseniz de)."
                : "Aboneliğiniz kapalı olduğu için şu an e-posta gönderilmiyor. Yukarıdan abone olun."}{" "}
              Anlık abonelikte hiç konu seçmediyseniz yalnız bu şirketlerin haberleri gelir.
            </p>
            <div className="space-y-1">
              <h3 className="text-sm font-semibold text-gray-700">Bu şirketlerin son haberleri</h3>
              {followedNews.length === 0 ? (
                <p className="text-sm text-gray-600">Henüz haber yok.</p>
              ) : (
                <div className="divide-y divide-gray-100">
                  {followedNews.map((story) => (
                    <StoryCard key={story.id} story={story} />
                  ))}
                </div>
              )}
            </div>
          </>
        )}
      </section>

      {active && (
        <section id="iptal" className="space-y-3 rounded-xl p-6 ring-1 ring-red-200">
          <h2 className="font-semibold">Aboneliği iptal et</h2>
          <p className="text-sm text-gray-700">
            İptal ederseniz anlık haber, günlük özet, haftalık rapor ve şirket takibi e-postalarının
            hepsi durur. Takip ettiğiniz şirketler ve konularınız hesabınızda kalır; istediğiniz
            zaman bu sayfadan yeniden abone olabilirsiniz.
          </p>
          <details className="group" open={params.iptal === "onay"}>
            <summary className="inline-block cursor-pointer list-none rounded-md px-4 py-2 text-sm font-semibold text-red-700 ring-1 ring-red-300 hover:bg-red-50 group-open:hidden">
              Aboneliği iptal et
            </summary>
            <form
              action={cancelMembershipAction}
              className="flex flex-wrap items-center gap-3 rounded-md bg-red-50 p-3"
            >
              <span className="text-sm text-red-900">
                Emin misiniz? Hiç e-posta almayacaksınız.
              </span>
              <button
                type="submit"
                className="rounded-md bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-500"
              >
                Evet, aboneliği iptal et
              </button>
            </form>
          </details>
        </section>
      )}

      <section id="sil" className="space-y-3 rounded-xl p-6 ring-1 ring-red-200">
        <h2 className="font-semibold">Hesabımı sil</h2>
        <p className="text-sm text-gray-700">
          Hesabınızı silerseniz e-posta adresiniz, şifreniz, abonelik ve konu tercihleriniz, takip
          ettiğiniz şirketler, kaydettiğiniz haberler ve e-posta kayıtlarınız kalıcı olarak silinir;
          size bir daha e-posta gönderilmez. Bu işlem geri alınamaz. Ayrıntılar{" "}
          <Link href="/kvkk#saklama" className="underline">
            aydınlatma metninde
          </Link>
          .
        </p>
        {deleteError && (
          <p role="alert" className="rounded-md bg-red-50 p-3 text-sm text-red-800">
            {deleteError}
          </p>
        )}
        <details className="group" open={!!params.sil}>
          <summary className="inline-block cursor-pointer list-none rounded-md px-4 py-2 text-sm font-semibold text-red-700 ring-1 ring-red-300 hover:bg-red-50 group-open:hidden">
            Hesabımı sil
          </summary>
          <form action={deleteAccountAction} className="space-y-3 rounded-md bg-red-50 p-4">
            <label className="block space-y-1 text-sm text-red-900">
              <span>Onaylamak için şifrenizi girin</span>
              <input
                type="password"
                name="password"
                required
                autoComplete="current-password"
                className="block w-full max-w-xs rounded-md border border-red-300 bg-white px-3 py-2 text-gray-900"
              />
            </label>
            <label className="flex items-start gap-2 text-sm text-red-900">
              <input type="checkbox" name="confirm" required className="mt-0.5" />
              <span>Hesabımın ve tüm verilerimin kalıcı olarak silineceğini anladım.</span>
            </label>
            <button
              type="submit"
              className="rounded-md bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-500"
            >
              Hesabımı kalıcı olarak sil
            </button>
          </form>
        </details>
      </section>
    </div>
  );
}
