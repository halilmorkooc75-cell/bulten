import Link from "next/link";
import { getCurrentMember } from "@/lib/auth/member-session";
import { subscriptionsOpen } from "@/lib/mail";

/**
 * Sayfalardaki abonelik kutusu. Abonelik yalnız giriş yapmış kişilere açık:
 * giriş yapılmadıysa kayıt/giriş düğmeleri, yapıldıysa abonelik durumu görünür.
 * Durum sunucudan okunduğu için sayfa yenilense de kaybolmaz.
 */
export async function SubscribeForm(_props: { source?: string }) {
  const member = await getCurrentMember();

  if (member?.status === "active") {
    return (
      <p role="status" className="rounded-md bg-green-50 p-4 text-sm text-green-900">
        Abonesiniz:{" "}
        {member.frequency === "instant" ? "seçtiğiniz anlık haberler" : "haftalık bülten"}{" "}
        {member.email} adresine geliyor.{" "}
        <Link href="/hesabim" className="font-semibold underline">
          Tercihleri değiştir
        </Link>
      </p>
    );
  }

  if (member) {
    return (
      <p className="rounded-md bg-gray-50 p-4 text-sm text-gray-700 ring-1 ring-gray-200">
        {member.email} ile giriş yaptınız ama henüz abone değilsiniz.{" "}
        <Link href="/hesabim" className="font-semibold text-blue-700 underline">
          Konuları seçip abone olun
        </Link>
      </p>
    );
  }

  if (!subscriptionsOpen()) {
    return (
      <p role="status" className="rounded-md bg-gray-50 p-4 text-sm text-gray-700">
        E-posta bülteni çok yakında başlıyor. O zamana kadar günün yapay zekâ haberlerini her gün bu
        sitede okuyabilirsiniz.
      </p>
    );
  }

  return (
    <div className="space-y-3">
      <p className="text-sm text-gray-700">
        Haberleri e-postayla almak için ücretsiz hesap açın, sonra konularınızı seçin.
      </p>
      <div className="flex flex-wrap gap-2">
        <Link
          href="/kayit"
          className="rounded-md bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-500"
        >
          Kayıt ol
        </Link>
        <Link
          href="/giris"
          className="rounded-md px-4 py-2 text-sm font-semibold text-blue-700 ring-1 ring-blue-200 hover:bg-blue-50"
        >
          Giriş yap
        </Link>
      </div>
    </div>
  );
}
