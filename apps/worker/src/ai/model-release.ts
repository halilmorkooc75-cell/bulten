import { isIsoDay } from "@bulten/config/model-releases";
import { MODEL_RELEASE_COMPANIES } from "./prompt";
import type { DetectedModelRelease } from "./types";

export interface RawModelRelease {
  company: string;
  model: string;
  status: "released" | "announced";
  date?: string | null;
  expected?: string | null;
}

/** Modelin bildirdiği çıkışı doğrular; bilinmeyen şirket ya da boş adda null. */
export function cleanModelRelease(
  raw: RawModelRelease | null | undefined,
): DetectedModelRelease | null {
  if (!raw) return null;
  const model = raw.model.trim().slice(0, 120);
  if (!model || !MODEL_RELEASE_COMPANIES.includes(raw.company)) return null;
  const date = raw.date?.trim();
  return {
    company: raw.company,
    model,
    status: raw.status,
    date: date && isIsoDay(date) ? date : null,
    expected: raw.expected?.trim().slice(0, 120) || null,
  };
}
