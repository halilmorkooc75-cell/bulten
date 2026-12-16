"use client";

import type { ReactNode } from "react";
import { useFormStatus } from "react-dom";

const variants = {
  primary: "bg-gray-900 text-white hover:bg-gray-700",
  secondary: "border border-gray-300 bg-white text-gray-800 hover:bg-gray-50",
  danger: "border border-red-200 bg-white text-red-700 hover:bg-red-50",
  success: "border border-green-200 bg-white text-green-800 hover:bg-green-50",
};

export function SubmitButton({
  children,
  variant = "primary",
  name,
  value,
  formAction,
}: {
  children: ReactNode;
  variant?: keyof typeof variants;
  name?: string;
  value?: string;
  formAction?: (formData: FormData) => void | Promise<void>;
}) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      name={name}
      value={value}
      formAction={formAction}
      disabled={pending}
      className={`rounded-md px-3 py-1.5 text-sm font-medium disabled:opacity-50 ${variants[variant]}`}
    >
      {children}
    </button>
  );
}
