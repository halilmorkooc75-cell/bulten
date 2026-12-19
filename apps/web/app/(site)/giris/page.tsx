import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/site/auth-forms";
import { getCurrentMember } from "@/lib/auth/member-session";

export const metadata: Metadata = { title: "Giriş yap", robots: { index: false } };

export default async function MemberLoginPage({
  searchParams,
}: {
  searchParams: Promise<{ sonra?: string }>;
}) {
  const sonra = (await searchParams).sonra;
  // Yalnız sitenin kendi sayfalarına dönülür (ör. takip edilmek istenen şirket).
  const returnTo = sonra && /^\/(?![/\\])/.test(sonra) ? sonra : undefined;
  if (await getCurrentMember()) redirect(returnTo ?? "/hesabim");
  return (
    <div className="mx-auto max-w-sm space-y-6">
      <div className="space-y-2">
        <h1 className="text-2xl font-semibold">Giriş yap</h1>
        <p className="text-sm text-gray-700">
          Giriş yaptıktan sonra anlık haberleri, günlük özeti ya da haftalık AI raporunu
          e-postanızda almayı seçebilirsiniz.
        </p>
      </div>
      {returnTo?.startsWith("/sirketler/") && (
        <p className="rounded-md bg-blue-50 p-3 text-sm text-blue-900">
          Şirketi takip etmek için giriş yapın. Hesabınız yoksa birkaç saniyede açabilirsiniz.
        </p>
      )}
      <LoginForm returnTo={returnTo} />
    </div>
  );
}
