import type { Metadata } from "next";
import { SubmitButton } from "@/components/admin/submit-button";
import { verifyLogin } from "../../actions";

export const metadata: Metadata = { title: "Girişi onayla", robots: { index: false } };

export default async function VerifyLoginPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token } = await searchParams;
  return (
    <main className="mx-auto max-w-sm px-6 py-24">
      <h1 className="text-2xl font-semibold">Girişi onayla</h1>
      {token ? (
        <form action={verifyLogin} className="mt-8">
          <input type="hidden" name="token" value={token} />
          <SubmitButton>Admin paneline giriş yap</SubmitButton>
        </form>
      ) : (
        <p className="mt-4 text-sm text-gray-600">Bağlantı eksik. E-postadaki bağlantıyı açın.</p>
      )}
    </main>
  );
}
