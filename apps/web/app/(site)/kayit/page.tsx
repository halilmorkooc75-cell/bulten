import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { SignupForm } from "@/components/site/auth-forms";
import { getCurrentMember } from "@/lib/auth/member-session";
import { subscriptionsOpen } from "@/lib/mail";

export const metadata: Metadata = { title: "Kayıt ol", robots: { index: false } };

export default async function SignupPage({
  searchParams,
}: {
  searchParams: Promise<{ hata?: string }>;
}) {
  if (await getCurrentMember()) redirect("/hesabim");
  const { hata } = await searchParams;
  return (
    <div className="mx-auto max-w-sm space-y-6">
      <div className="space-y-2">
        <h1 className="text-2xl font-semibold">Kayıt ol</h1>
        <p className="text-sm text-gray-700">
          E-posta adresinizi ve bir şifre girin. Adresinize gelen bağlantıya tıklayınca hesabınız
          açılır; sonra hangi haberleri e-postayla almak istediğinizi seçersiniz.
        </p>
      </div>
      {hata === "gecersiz" && (
        <p className="rounded-md bg-red-50 p-3 text-sm text-red-800">
          Doğrulama bağlantısının süresi dolmuş ya da daha önce kullanılmış. Yeniden kayıt olun.
        </p>
      )}
      {subscriptionsOpen() ? (
        <SignupForm />
      ) : (
        <p className="rounded-md bg-gray-50 p-4 text-sm text-gray-700">
          Kayıt çok yakında açılıyor.
        </p>
      )}
    </div>
  );
}
