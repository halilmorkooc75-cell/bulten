import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/site/login-form";
import { getCurrentMember } from "@/lib/auth/member-session";

export const metadata: Metadata = { title: "Giriş yap", robots: { index: false } };

export default async function MemberLoginPage({
  searchParams,
}: {
  searchParams: Promise<{ hata?: string }>;
}) {
  if (await getCurrentMember()) redirect("/hesabim");
  const { hata } = await searchParams;
  return (
    <div className="mx-auto max-w-md space-y-4">
      <h1 className="text-2xl font-semibold">Giriş yap</h1>
      <p className="text-gray-700">
        Şifre yok: e-posta adresinizi yazın, size tek kullanımlık bir giriş bağlantısı gönderelim.
        Giriş yaptıktan sonra anlık haberleri ya da haftalık bülteni e-postanızda almayı
        seçebilirsiniz.
      </p>
      {hata === "gecersiz" && (
        <p className="rounded-md bg-red-50 p-3 text-sm text-red-800">
          Bağlantının süresi dolmuş ya da daha önce kullanılmış. Yeni bir bağlantı isteyin.
        </p>
      )}
      <LoginForm idPrefix="giris" />
    </div>
  );
}
