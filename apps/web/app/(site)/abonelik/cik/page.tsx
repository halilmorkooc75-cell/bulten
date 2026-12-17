import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { getDb } from "@/lib/db";
import { findByUnsubscribeToken } from "@/lib/subscribers";
import { unsubscribeAction } from "../../actions";

export const metadata: Metadata = { title: "Abonelikten çık", robots: { index: false } };

/** E-postadaki adresi kısmen gizler: ah***@ornek.com */
function maskEmail(email: string): string {
  const [user = "", domain = ""] = email.split("@");
  return `${user.slice(0, 2)}***@${domain}`;
}

export default async function UnsubscribePage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string; durum?: string }>;
}) {
  await connection();
  const { token, durum } = await searchParams;

  if (durum === "tamam") {
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-semibold">Abonelikten çıktınız</h1>
        <p className="text-gray-700">
          Size bir daha e-posta gönderilmeyecek. Fikrinizi değiştirirseniz her zaman yeniden abone
          olabilirsiniz.
        </p>
        <Link href="/" className="inline-block text-blue-700 hover:underline">
          Ana sayfa →
        </Link>
      </div>
    );
  }

  const subscriber = token ? await findByUnsubscribeToken(getDb(), token) : undefined;
  if (!subscriber) {
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-semibold">Bağlantı geçersiz</h1>
        <p className="text-gray-700">
          Bu çıkış bağlantısı tanınmadı. E-postanın altındaki bağlantıyı yeniden deneyin.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Abonelikten çık</h1>
      {subscriber.status === "unsubscribed" ? (
        <p className="text-gray-700">{maskEmail(subscriber.email)} zaten abone değil.</p>
      ) : (
        <>
          <p className="text-gray-700">
            {maskEmail(subscriber.email)} adresine bülten ve haber e-postalarını durdurmak
            üzeresiniz.
          </p>
          <form action={unsubscribeAction}>
            <input type="hidden" name="token" value={token} />
            <button className="rounded-md border border-red-200 px-4 py-2 text-sm font-semibold text-red-700 hover:bg-red-50">
              Abonelikten çık
            </button>
          </form>
        </>
      )}
    </div>
  );
}
