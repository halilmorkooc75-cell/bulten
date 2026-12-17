import { getDb } from "@/lib/db";
import { subscriptionsOpen } from "@/lib/mail";
import { listPublicCategories } from "@/lib/site/stories";
import { SubscribeFormClient } from "./subscribe-form-client";

/**
 * Bülten kayıt kutusu. E-posta servisi (Resend) henüz ayarlı değilse form
 * gösterilmez: onay e-postası gidemeyeceği için ziyaretçi boşuna beklemesin.
 */
export async function SubscribeForm({ source = "web" }: { source?: string }) {
  if (!subscriptionsOpen()) {
    return (
      <p role="status" className="rounded-md bg-gray-50 p-4 text-sm text-gray-700">
        E-posta bülteni çok yakında başlıyor. O zamana kadar günün yapay zekâ haberlerini her gün bu
        sitede okuyabilirsiniz.
      </p>
    );
  }
  const categories = (await listPublicCategories(getDb())).map(({ slug, name }) => ({
    slug,
    name,
  }));
  return <SubscribeFormClient source={source} categories={categories} />;
}
