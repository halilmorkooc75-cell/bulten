import type { Metadata } from "next";
import { verifyMemberLogin } from "../../actions";

export const metadata: Metadata = { title: "Girişi onayla", robots: { index: false } };

/** E-postadaki bağlantının açtığı sayfa; giriş düğmeye basınca tamamlanır. */
export default async function VerifyMemberLoginPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token } = await searchParams;
  return (
    <div className="mx-auto max-w-md space-y-4">
      <h1 className="text-2xl font-semibold">Girişi onayla</h1>
      {token ? (
        <form action={verifyMemberLogin}>
          <input type="hidden" name="token" value={token} />
          <button className="rounded-md bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-500">
            Giriş yap
          </button>
        </form>
      ) : (
        <p className="text-sm text-gray-600">Bağlantı eksik. E-postadaki bağlantıyı açın.</p>
      )}
    </div>
  );
}
