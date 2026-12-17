/** Şifre kuralları; tarayıcıda da kullanıldığı için Node modülü içermez. */
export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 200;

/** Şifre kurallarına uymuyorsa kullanıcıya gösterilecek mesaj, uyuyorsa null. */
export function passwordProblem(password: string): string | null {
  if (password.length < PASSWORD_MIN_LENGTH) {
    return `Şifre en az ${PASSWORD_MIN_LENGTH} karakter olmalı.`;
  }
  if (password.length > PASSWORD_MAX_LENGTH) return "Şifre çok uzun.";
  return null;
}
