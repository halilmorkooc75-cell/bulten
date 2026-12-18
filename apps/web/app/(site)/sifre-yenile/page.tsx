import type { Metadata } from "next";
import Link from "next/link";
import { ResetPasswordForm } from "@/components/site/auth-forms";

export const metadata: Metadata = { title: "Yeni şifre", robots: { index: false } };

export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token } = await searchParams;
  return (
    <div className="mx-auto max-w-sm space-y-6">
      <h1 className="text-2xl font-semibold">Yeni şifre belirleyin</h1>
      {token ? (
        <ResetPasswordForm token={token} />
      ) : (
        <p className="text-sm text-gray-600">
          Bağlantı eksik.{" "}
          <Link href="/sifremi-unuttum" className="underline">
            Yeni bir bağlantı isteyin
          </Link>
          .
        </p>
      )}
    </div>
  );
}
