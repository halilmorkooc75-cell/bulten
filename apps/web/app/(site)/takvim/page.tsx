import type { Metadata } from "next";
import { connection } from "next/server";
import { MODEL_RELEASES_CHECKED } from "@bulten/config/model-releases";
import { ModelCalendar } from "@/components/site/model-calendar";
import { getDb } from "@/lib/db";
import { getCalendarEntries } from "@/lib/site/model-releases";

export const metadata: Metadata = {
  title: "Yapay zekâ model çıkış takvimi",
  description:
    "Büyük yapay zekâ şirketlerinin yeni model çıkış tarihleri ve duyurulan ama tarihi kesinleşmemiş modeller; her kayıt kaynağıyla.",
  alternates: { canonical: "/takvim" },
};

export default async function CalendarPage() {
  await connection();
  const entries = await getCalendarEntries(getDb);
  return <ModelCalendar entries={entries} checked={MODEL_RELEASES_CHECKED} />;
}
