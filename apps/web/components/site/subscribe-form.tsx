import Link from "next/link";
import { getCurrentMember } from "@/lib/auth/member-session";
import { subscriptionsOpen } from "@/lib/mail";
import { LoginForm } from "./login-form";

/**
 * Sayfalardaki abonelik kutusu. Abonelik yalnız giriş yapmış kişilere açık:
 * giriş yapılmadıysa e-postayla giriş formu, yapıldıysa abonelik durumu görünür.
 * Durum sunucudan okunduğu için sayfa yenilense de kaybolmaz.
 */
export async function SubscribeForm({ source = "web" }: { source?: string }) {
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
    <div className="space-y-2">
      <p className="text-sm text-gray-700">
        Haberleri e-postayla almak için e-posta adresinizle giriş yapın, sonra konularınızı seçin.
      </p>
      <LoginForm idPrefix={source} label="Giriş yap ve abone ol" />
    </div>
  );
}
