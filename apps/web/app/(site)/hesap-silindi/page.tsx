import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Hesabınız silindi", robots: { index: false } };

/** "Hesabımı sil" sonrası bilgi sayfası. */
export default function AccountDeletedPage() {
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Hesabınız silindi</h1>
      <p className="text-gray-700">
        E-posta adresiniz, şifreniz, abonelik tercihleriniz ve takip ettiğiniz şirketler kalıcı
        olarak silindi. Size bir daha e-posta gönderilmeyecek. Dilerseniz istediğiniz zaman yeniden
        hesap açabilirsiniz.
      </p>
      <div className="flex flex-wrap gap-4 text-sm">
        <Link href="/" className="text-blue-700 hover:underline">
          Ana sayfa →
        </Link>
        <Link href="/kvkk" className="text-blue-700 hover:underline">
          Aydınlatma metni
        </Link>
      </div>
    </div>
  );
}
