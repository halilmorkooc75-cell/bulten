import type { Metadata } from "next";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Admin girişi", robots: { index: false } };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ hata?: string }>;
}) {
  const { hata } = await searchParams;
  return (
    <main className="mx-auto max-w-sm px-6 py-24">
      <h1 className="text-2xl font-semibold">Admin girişi</h1>
      <p className="mt-2 text-sm text-gray-600">
        Kayıtlı editör adresinize tek kullanımlık bir giriş bağlantısı gönderilir.
      </p>
      {hata === "gecersiz" && (
        <p className="mt-4 rounded-md bg-red-50 p-3 text-sm text-red-800">
          Bağlantının süresi dolmuş ya da daha önce kullanılmış. Yeni bir bağlantı isteyin.
        </p>
      )}
      <div className="mt-8">
        <LoginForm />
      </div>
    </main>
  );
}
