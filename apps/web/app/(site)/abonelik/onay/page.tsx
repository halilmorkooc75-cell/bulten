import type { Metadata } from "next";
import Link from "next/link";
import { confirmAction } from "../../actions";

export const metadata: Metadata = { title: "Aboneliği onayla", robots: { index: false } };

export default async function ConfirmPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string; durum?: string }>;
}) {
  const { token, durum } = await searchParams;

  if (durum === "tamam") {
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-semibold">Aboneliğiniz başladı 🎉</h1>
        <p className="text-gray-700">
          Seçtiğiniz haberler artık e-postanıza gelecek. Her e-postanın altında konuları değiştirme
          ve tek tıkla ayrılma bağlantısı bulunur.
        </p>
        <Link href="/" className="inline-block text-blue-700 hover:underline">
          Son haberlere göz atın →
        </Link>
      </div>
    );
  }

  if (durum === "gecersiz" || !token) {
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-semibold">Bağlantı geçersiz</h1>
        <p className="text-gray-700">
          Onay bağlantısının süresi dolmuş, daha önce kullanılmış ya da eksik kopyalanmış olabilir.
          Ana sayfadan yeniden abone olarak yeni bir bağlantı isteyebilirsiniz.
        </p>
        <Link href="/#abone" className="inline-block text-blue-700 hover:underline">
          Yeniden abone ol →
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Aboneliğinizi onaylayın</h1>
      <p className="text-gray-700">Yapay zekâ haberlerini e-postayla almak için onaylayın.</p>
      <form action={confirmAction}>
        <input type="hidden" name="token" value={token} />
        <button className="rounded-md bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-500">
          Aboneliği onayla
        </button>
      </form>
    </div>
  );
}
