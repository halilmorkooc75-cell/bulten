import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { TopicPicker } from "@/components/site/topic-picker";
import { getDb } from "@/lib/db";
import { listPublicCategories } from "@/lib/site/stories";
import { findByUnsubscribeToken } from "@/lib/subscribers";
import { preferencesAction } from "../../actions";

export const metadata: Metadata = { title: "E-posta tercihleri", robots: { index: false } };

function maskEmail(email: string): string {
  const [user = "", domain = ""] = email.split("@");
  return `${user.slice(0, 2)}***@${domain}`;
}

/** E-postadaki "Konuları değiştir" bağlantısının açtığı sayfa. */
export default async function PreferencesPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string; durum?: string }>;
}) {
  await connection();
  const { token, durum } = await searchParams;
  const db = getDb();
  const subscriber = token ? await findByUnsubscribeToken(db, token) : undefined;

  if (!subscriber || subscriber.status === "bounced" || subscriber.status === "complained") {
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-semibold">Bağlantı geçersiz</h1>
        <p className="text-gray-700">
          Bu bağlantı tanınmadı. E-postanın altındaki bağlantıyı yeniden deneyin.
        </p>
      </div>
    );
  }

  if (subscriber.status === "unsubscribed") {
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-semibold">Abone değilsiniz</h1>
        <p className="text-gray-700">
          {maskEmail(subscriber.email)} adresinin aboneliği sona ermiş. Yeniden abone olmak için ana
          sayfadaki formu kullanabilirsiniz.
        </p>
        <Link href="/giris" className="inline-block text-blue-700 hover:underline">
          Yeniden abone ol →
        </Link>
      </div>
    );
  }

  const categories = (await listPublicCategories(db)).map(({ slug, name }) => ({ slug, name }));
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">E-posta tercihleri</h1>
      <p className="text-gray-700">
        {maskEmail(subscriber.email)} adresine ne gönderelim? Anlık haberlerde yalnız seçtiğiniz
        konulara uyan haberler gelir.
      </p>
      {durum === "kaydedildi" && (
        <p role="status" className="rounded-md bg-green-50 p-3 text-sm text-green-900">
          Tercihleriniz kaydedildi.
        </p>
      )}
      <form action={preferencesAction} className="space-y-4">
        <input type="hidden" name="token" value={token} />
        <TopicPicker
          idPrefix="tercih"
          categories={categories}
          initial={{
            frequency: subscriber.frequency,
            keywords: subscriber.keywords,
            categories: subscriber.categories,
            dailyDigest: subscriber.dailyDigest,
            weeklyReport: subscriber.weeklyReport,
          }}
        />
        <button className="rounded-md bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-500">
          Kaydet
        </button>
      </form>
      <p className="text-sm text-gray-600">
        Hiç e-posta almak istemiyorsanız{" "}
        <Link href={`/abonelik/cik?token=${encodeURIComponent(token!)}`} className="underline">
          abonelikten çıkabilirsiniz
        </Link>
        .
      </p>
    </div>
  );
}
