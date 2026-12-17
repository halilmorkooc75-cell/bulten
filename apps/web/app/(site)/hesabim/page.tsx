import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { TopicPicker } from "@/components/site/topic-picker";
import { getCurrentMember } from "@/lib/auth/member-session";
import { getDb } from "@/lib/db";
import { listPublicCategories } from "@/lib/site/stories";
import { cancelMembershipAction, memberLogout, saveMembershipAction } from "../actions";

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
  ayrildi: { text: "Abonelikten çıktınız. Artık e-posta göndermeyeceğiz.", ok: true },
  "onay-gerekli": {
    text: "Devam etmek için aydınlatma metnini okuduğunuzu onaylayın.",
    ok: false,
  },
};

/** Giriş yapmış ziyaretçinin abonelik sayfası. */
export default async function AccountPage({
  searchParams,
}: {
  searchParams: Promise<{ durum?: string }>;
}) {
  const member = await getCurrentMember();
  if (!member) redirect("/giris");
  const message = messages[(await searchParams).durum ?? ""];
  const active = member.status === "active";
  const categories = (await listPublicCategories(getDb())).map(({ slug, name }) => ({
    slug,
    name,
  }));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-semibold">Hesabım</h1>
        <form action={memberLogout} className="ml-auto text-sm text-gray-600">
          <span className="mr-3">{member.email}</span>
          <button type="submit" className="underline hover:text-gray-900">
            Çıkış yap
          </button>
        </form>
      </div>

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
            ? "Ne alacağınızı aşağıdan değiştirebilirsiniz. Anlık haberlerde yalnız seçtiğiniz konulara uyan haberler gelir."
            : "Haftalık bülteni ya da seçtiğiniz konulardaki anlık haberleri e-postanıza gönderelim."}
        </p>
        <form action={saveMembershipAction} className="space-y-4">
          <TopicPicker
            idPrefix="hesap"
            categories={categories}
            initial={
              active
                ? {
                    frequency: member.frequency,
                    keywords: member.keywords,
                    categories: member.categories,
                  }
                : { frequency: "instant", keywords: [], categories: [] }
            }
          />
          {!active && (
            <label className="flex items-start gap-2 text-xs text-gray-600">
              <input type="checkbox" name="consent" required className="mt-0.5" />
              <span>
                Seçtiğim haberleri e-postayla almak istiyorum.{" "}
                <Link href="/gizlilik" className="underline">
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

      {active && (
        <form action={cancelMembershipAction} className="text-sm text-gray-600">
          Hiç e-posta almak istemiyorsanız{" "}
          <button type="submit" className="underline hover:text-gray-900">
            abonelikten çıkın
          </button>
          .
        </form>
      )}
    </div>
  );
}
