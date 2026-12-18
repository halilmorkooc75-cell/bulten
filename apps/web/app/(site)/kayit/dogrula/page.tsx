import type { Metadata } from "next";
import { verifySignupAction } from "../../actions";

export const metadata: Metadata = { title: "Hesabı doğrula", robots: { index: false } };

/** Doğrulama e-postasındaki bağlantının açtığı sayfa; hesap düğmeye basınca açılır. */
export default async function VerifySignupPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token } = await searchParams;
  return (
    <div className="mx-auto max-w-sm space-y-4">
      <h1 className="text-2xl font-semibold">Hesabınızı doğrulayın</h1>
      {token ? (
        <form action={verifySignupAction}>
          <input type="hidden" name="token" value={token} />
          <button className="w-full rounded-md bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-500">
            Hesabımı aç
          </button>
        </form>
      ) : (
        <p className="text-sm text-gray-600">Bağlantı eksik. E-postadaki bağlantıyı açın.</p>
      )}
    </div>
  );
}
