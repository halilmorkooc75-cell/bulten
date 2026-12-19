import type { Metadata } from "next";
import Link from "next/link";
import { InstallSection, PushToggle } from "@/components/site/app-install";

export const metadata: Metadata = {
  title: "Telefona kur",
  description:
    "Bülten'i telefonunuza uygulama gibi kurun, piyasayı çok etkileyebilecek haberlerde bildirim alın.",
  alternates: { canonical: "/uygulama" },
};

export default function AppPage() {
  return (
    <div className="max-w-2xl space-y-8">
      <header className="flex items-center gap-4">
        <img src="/icon-192.png" alt="" width={64} height={64} className="h-16 w-16 rounded-2xl" />
        <div>
          <h1 className="text-2xl font-semibold">Bülten&apos;i telefona kur</h1>
          <p className="text-gray-600">
            Mağazadan indirmeden, ücretsiz. Ana ekranda &quot;B.&quot; simgesiyle uygulama gibi
            açılır.
          </p>
        </div>
      </header>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">1. Ana ekrana ekleyin</h2>
        <InstallSection />
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">2. Çok önemli haberlerde bildirim alın</h2>
        <p className="text-gray-700">
          Yapay zekâ bir haberi piyasayı çok etkileyebilecek kadar önemli bulduğunda (sitede kırmızı
          başlık ve &quot;Çok önemli&quot; etiketiyle görünenler) telefonunuza bildirim gelir. Bu
          seyrek olur; sıradan haberler için bildirim gönderilmez. İsteğe bağlıdır, üyelik gerekmez
          ve istediğiniz an kapatabilirsiniz.
        </p>
        <PushToggle />
        <p className="text-sm text-gray-500">
          Bildirim için adınız veya e-postanız istenmez; yalnızca tarayıcınızın verdiği bildirim
          adresi saklanır. Ayrıntılar{" "}
          <Link href="/kvkk#bildirimler" className="underline">
            KVKK aydınlatma metninde
          </Link>
          .
        </p>
      </section>
    </div>
  );
}
