"use client";

import { useActionState } from "react";
import { SubmitButton } from "@/components/admin/submit-button";
import { requestLogin, type LoginState } from "../actions";

export function LoginForm() {
  const [state, formAction] = useActionState<LoginState, FormData>(requestLogin, {});

  if (state.sent) {
    return (
      <p className="rounded-md bg-green-50 p-4 text-sm text-green-900">
        Bu adres kayıtlıysa giriş bağlantısı gönderildi. Bağlantı 15 dakika geçerli.
      </p>
    );
  }

  return (
    <form action={formAction} className="space-y-4">
      <label className="block">
        <span className="text-sm font-medium">E-posta</span>
        <input
          type="email"
          name="email"
          required
          autoComplete="email"
          className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2"
        />
      </label>
      {state.error && <p className="text-sm text-red-700">{state.error}</p>}
      <SubmitButton>Giriş bağlantısı gönder</SubmitButton>
    </form>
  );
}
