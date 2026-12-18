import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/site/auth-forms";
import { getCurrentMember } from "@/lib/auth/member-session";

export const metadata: Metadata = { title: "Giriş yap", robots: { index: false } };

export default async function MemberLoginPage() {
  if (await getCurrentMember()) redirect("/hesabim");
  return (
    <div className="mx-auto max-w-sm space-y-6">
      <div className="space-y-2">
        <h1 className="text-2xl font-semibold">Giriş yap</h1>
        <p className="text-sm text-gray-700">
          Giriş yaptıktan sonra anlık haberleri ya da haftalık bülteni e-postanızda almayı
          seçebilirsiniz.
        </p>
      </div>
      <LoginForm />
    </div>
  );
}
