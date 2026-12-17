"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { requestMemberLogin, type LoginState } from "@/app/(site)/actions";

function Submit({ label }: { label: string }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="rounded-md bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-500 disabled:opacity-50"
    >
      {pending ? "Gönderiliyor..." : label}
    </button>
  );
}

/** E-postayla giriş: adrese tek kullanımlık giriş bağlantısı gönderir. */
export function LoginForm({ idPrefix, label = "Giriş yap" }: { idPrefix: string; label?: string }) {
  const [state, action] = useActionState<LoginState, FormData>(requestMemberLogin, {});

  if (state.sent) {
    return (
      <p role="status" className="rounded-md bg-green-50 p-4 text-sm text-green-900">
        E-postanıza bir giriş bağlantısı gönderdik. Bağlantıya tıklayıp giriş yaptıktan sonra hangi
        haberleri almak istediğinizi seçebilirsiniz. Birkaç dakika içinde gelmezse gereksiz
        klasörüne bakın.
      </p>
    );
  }

  return (
    <form action={action} className="space-y-2">
      <div className="flex flex-col gap-2 sm:flex-row">
        <label className="sr-only" htmlFor={`email-${idPrefix}`}>
          E-posta adresi
        </label>
        <input
          id={`email-${idPrefix}`}
          type="email"
          name="email"
          required
          autoComplete="email"
          placeholder="eposta@adresiniz.com"
          className="flex-1 rounded-md border border-gray-300 px-3 py-2 text-sm"
        />
        <Submit label={label} />
      </div>
      {/* Bot tuzağı */}
      <input
        type="text"
        name="website"
        tabIndex={-1}
        autoComplete="off"
        aria-hidden="true"
        className="hidden"
      />
      {state.error && <p className="text-sm text-red-700">{state.error}</p>}
    </form>
  );
}
