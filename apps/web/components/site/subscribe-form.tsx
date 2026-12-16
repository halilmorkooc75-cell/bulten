import { subscriptionsOpen } from "@/lib/mail";
import { SubscribeFormClient } from "./subscribe-form-client";

/**
 * Bülten kayıt kutusu. E-posta servisi (Resend) henüz ayarlı değilse form
 * gösterilmez: onay e-postası gidemeyeceği için ziyaretçi boşuna beklemesin.
 */
export function SubscribeForm({ source = "web" }: { source?: string }) {
  if (!subscriptionsOpen()) {
    return (
      <p role="status" className="rounded-md bg-gray-50 p-4 text-sm text-gray-700">
        E-posta bülteni çok yakında başlıyor. O zamana kadar günün yapay zekâ haberlerini her gün bu
        sitede okuyabilirsiniz.
      </p>
    );
  }
  return <SubscribeFormClient source={source} />;
}
