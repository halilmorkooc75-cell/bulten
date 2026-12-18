"use client";

import Link from "next/link";
import { useActionState, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import {
  forgotPasswordAction,
  loginAction,
  resetPasswordAction,
  signupAction,
  type FormState,
} from "@/app/(site)/actions";
import { PASSWORD_MIN_LENGTH } from "@/lib/password-rules";

const inputClass = "w-full rounded-md border border-gray-300 px-3 py-2 text-sm";

function Submit({ children }: { children: ReactNode }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="w-full rounded-md bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-500 disabled:opacity-50"
    >
      {pending ? "Lütfen bekleyin..." : children}
    </button>
  );
}

function Field({
  id,
  label,
  ...props
}: { id: string; label: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <div className="space-y-1">
      <label htmlFor={id} className="block text-sm font-medium text-gray-800">
        {label}
      </label>
      <input id={id} className={inputClass} required {...props} />
    </div>
  );
}

function Error({ state }: { state: FormState }) {
  return state.error ? (
    <p role="alert" className="text-sm text-red-700">
      {state.error}
    </p>
  ) : null;
}

/** Botların doldurduğu gizli alan. */
function BotTrap() {
  return (
    <input
      type="text"
      name="website"
      tabIndex={-1}
      autoComplete="off"
      aria-hidden="true"
      className="hidden"
    />
  );
}

export function LoginForm({ returnTo }: { returnTo?: string }) {
  const [state, action] = useActionState<FormState, FormData>(loginAction, {});
  return (
    <form action={action} className="space-y-4">
      {returnTo && <input type="hidden" name="sonra" value={returnTo} />}
      <Field
        id="giris-email"
        label="E-posta"
        type="email"
        name="email"
        autoComplete="email"
        defaultValue={state.email}
      />
      <Field
        id="giris-sifre"
        label="Şifre"
        type="password"
        name="password"
        autoComplete="current-password"
      />
      <Error state={state} />
      <Submit>Giriş yap</Submit>
      <p className="flex justify-between text-sm">
        <Link href="/kayit" className="text-blue-700 hover:underline">
          Hesabınız yok mu? Kayıt olun
        </Link>
        <Link href="/sifremi-unuttum" className="text-gray-600 hover:underline">
          Şifremi unuttum
        </Link>
      </p>
    </form>
  );
}

function NewPasswordFields({ idPrefix }: { idPrefix: string }) {
  return (
    <>
      <Field
        id={`${idPrefix}-sifre`}
        label={`Şifre (en az ${PASSWORD_MIN_LENGTH} karakter)`}
        type="password"
        name="password"
        minLength={PASSWORD_MIN_LENGTH}
        autoComplete="new-password"
      />
      <Field
        id={`${idPrefix}-sifre2`}
        label="Şifre (tekrar)"
        type="password"
        name="password2"
        minLength={PASSWORD_MIN_LENGTH}
        autoComplete="new-password"
      />
    </>
  );
}

export function SignupForm() {
  const [state, action] = useActionState<FormState, FormData>(signupAction, {});
  if (state.sent) {
    return (
      <p role="status" className="rounded-md bg-green-50 p-4 text-sm text-green-900">
        Neredeyse bitti! E-postanıza bir doğrulama bağlantısı gönderdik. Bağlantıya tıklayınca
        hesabınız açılır. Birkaç dakika içinde gelmezse gereksiz klasörüne bakın.
      </p>
    );
  }
  return (
    <form action={action} className="space-y-4">
      <Field
        id="kayit-email"
        label="E-posta"
        type="email"
        name="email"
        autoComplete="email"
        defaultValue={state.email}
      />
      <NewPasswordFields idPrefix="kayit" />
      <label className="flex items-start gap-2 text-sm text-gray-700">
        <input type="checkbox" name="aydinlatma" required className="mt-1" />
        <span>
          <Link href="/kvkk" target="_blank" className="text-blue-700 underline">
            KVKK aydınlatma metnini
          </Link>{" "}
          okudum. Kişisel verilerimin üyelik hizmeti için bu metinde anlatıldığı şekilde
          işleneceğini biliyorum.
        </span>
      </label>
      <BotTrap />
      <Error state={state} />
      <Submit>Kayıt ol</Submit>
      <p className="text-sm">
        <Link href="/giris" className="text-blue-700 hover:underline">
          Zaten hesabınız var mı? Giriş yapın
        </Link>
      </p>
    </form>
  );
}

export function ForgotPasswordForm() {
  const [state, action] = useActionState<FormState, FormData>(forgotPasswordAction, {});
  if (state.sent) {
    return (
      <p role="status" className="rounded-md bg-green-50 p-4 text-sm text-green-900">
        E-postanıza şifre belirleme bağlantısı gönderdik (kod değil, tıklanacak bir bağlantı).
        Birkaç dakika içinde gelmezse gereksiz klasörüne bakın.
      </p>
    );
  }
  return (
    <form action={action} className="space-y-4">
      <Field id="unuttum-email" label="E-posta" type="email" name="email" autoComplete="email" />
      <BotTrap />
      <Error state={state} />
      <Submit>Yenileme bağlantısı gönder</Submit>
    </form>
  );
}

export function ResetPasswordForm({ token }: { token: string }) {
  const [state, action] = useActionState<FormState, FormData>(resetPasswordAction, {});
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="token" value={token} />
      <NewPasswordFields idPrefix="yenile" />
      <Error state={state} />
      <Submit>Şifreyi kaydet ve giriş yap</Submit>
    </form>
  );
}
