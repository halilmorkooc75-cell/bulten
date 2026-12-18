import type { Metadata } from "next";
import { ForgotPasswordForm } from "@/components/site/auth-forms";

export const metadata: Metadata = { title: "Şifremi unuttum", robots: { index: false } };

export default function ForgotPasswordPage() {
  return (
    <div className="mx-auto max-w-sm space-y-6">
      <div className="space-y-2">
        <h1 className="text-2xl font-semibold">Şifremi unuttum</h1>
        <p className="text-sm text-gray-700">
          Kayıtlı e-posta adresinizi girin, size yeni şifre belirlemeniz için bir bağlantı
          gönderelim.
        </p>
      </div>
      <ForgotPasswordForm />
    </div>
  );
}
