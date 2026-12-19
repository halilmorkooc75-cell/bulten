"use client";

import { useEffect } from "react";
import {
  INTEREST_COOKIE,
  INTEREST_MAX_AGE,
  INTEREST_OFF,
  addReading,
  parseInterests,
  serializeInterests,
} from "@/lib/site/interests";

export function readInterestCookie(): string | undefined {
  return document.cookie
    .split("; ")
    .find((part) => part.startsWith(`${INTEREST_COOKIE}=`))
    ?.slice(INTEREST_COOKIE.length + 1);
}

export function writeInterestCookie(value: string) {
  const secure = location.protocol === "https:" ? "; Secure" : "";
  document.cookie = `${INTEREST_COOKIE}=${value}; Path=/; Max-Age=${INTEREST_MAX_AGE}; SameSite=Lax${secure}`;
}

/**
 * Giriş yapmış üye bir haberi açınca haberin kategorilerini kendi
 * tarayıcısındaki sayaca ekler ("Senin için" sırası için). Sunucuya ayrıca
 * bir şey gönderilmez.
 */
export function ReadingRecorder({ categories }: { categories: string[] }) {
  const key = categories.join(",");
  useEffect(() => {
    if (!key) return;
    const raw = readInterestCookie();
    if (raw === INTEREST_OFF) return;
    const next = serializeInterests(addReading(parseInterests(raw), key.split(",")));
    if (next) writeInterestCookie(next);
  }, [key]);
  return null;
}
