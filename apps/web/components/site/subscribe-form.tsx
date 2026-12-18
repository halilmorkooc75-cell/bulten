import Link from "next/link";
import { getCurrentMember } from "@/lib/auth/member-session";
import { subscriptionsOpen } from "@/lib/mail";

/**
 * Sayfalardaki abonelik kutusu. Abonelik yalnız giriş yapmış kişilere açık:
 * giriş yapılmadıysa kayıt/giriş düğmeleri, giriş yapılıp abone olunmadıysa yönlendirme görünür.
 * Abone olanlara hiçbir şey göstermez (durum başlıktaki rozette).
 */
export async function SubscribeForm(_props: { source?: string }) {
  const member = await getCurrentMember();

  // Abone olan kişi için durum artık sayfa başlığında, "Hesabım" düğmesinin yanında
  // küçük bir "Abonesiniz" rozeti olarak duruyor; sayfalarda yer kaplamasın.
  if (member?.status === "active") return null;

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

/** Başlıklı abonelik kutusu; abone olan kişiye hiç görünmez. */
export async function SubscribeSection({ title, source }: { title: string; source?: string }) {
  const member = await getCurrentMember();
  if (member?.status === "active") return null;
  return (
    <section className="rounded-xl bg-gray-50 p-6 ring-1 ring-gray-200">
      <h2 className="font-semibold">{title}</h2>
      <div className="mt-3">
        <SubscribeForm source={source} />
      </div>
    </section>
  );
}
