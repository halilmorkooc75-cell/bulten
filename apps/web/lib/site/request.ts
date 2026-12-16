import "server-only";
import { headers } from "next/headers";
import { parseEnv } from "@bulten/config/env";

/** Rıza kaydı için istemci IP'si; vekil sunucunun eklediği ilk adres. */
export async function clientIp(): Promise<string | null> {
  const h = await headers();
  const forwarded = h.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || h.get("x-real-ip") || null;
}

export function siteUrl(path: string, params?: Record<string, string>): string {
  const { SITE_URL } = parseEnv(["SITE_URL"]);
  const url = new URL(path, SITE_URL);
  for (const [key, value] of Object.entries(params ?? {})) url.searchParams.set(key, value);
  return url.toString();
}
