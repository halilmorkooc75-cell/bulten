"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import {
  addStoriesToIssue,
  createDraftIssue,
  moveStoryInIssue,
  removeStoryFromIssue,
  scheduleIssue,
  unscheduleIssue,
  updateIssueDetails,
} from "@/lib/admin/issues";
import { createManualStory, saveStoryCard, setStoryStatus } from "@/lib/admin/stories";
import { requireAdmin } from "@/lib/auth/session";
import { getDb } from "@/lib/db";
import { resolveStoryReports } from "@/lib/reports";
import { requestIssueIntro, requestTestSend } from "@/lib/queue";

export interface FormState {
  error?: string;
  saved?: boolean;
}

const uuid = z.uuid();

// ---- Hikâyeler -------------------------------------------------------------

const statusSchema = z.enum(["approved", "rejected", "summarized"]);

/** Gelen kutusundaki toplu ve tekil onay/ret düğmeleri. */
export async function changeStoryStatus(formData: FormData): Promise<void> {
  await requireAdmin();
  const status = statusSchema.parse(formData.get("status"));
  const ids = z.array(uuid).parse(formData.getAll("storyId"));
  await setStoryStatus(getDb(), ids, status);
  revalidatePath("/admin", "layout");
}

/** Satırdaki tekil düğme: formdaki işaretli kutulardan bağımsız çalışır. */
export async function setOneStoryStatus(
  storyId: string,
  status: "approved" | "rejected",
): Promise<void> {
  await requireAdmin();
  await setStoryStatus(getDb(), [uuid.parse(storyId)], statusSchema.parse(status));
  revalidatePath("/admin", "layout");
}

/** Şikayetler sayfası: haberi yayından kaldır ya da şikayeti yersiz bul. */
export async function resolveReportsAction(
  storyId: string,
  decision: "removed" | "dismissed",
): Promise<void> {
  await requireAdmin();
  await resolveStoryReports(
    getDb(),
    uuid.parse(storyId),
    z.enum(["removed", "dismissed"]).parse(decision),
  );
  revalidatePath("/admin", "layout");
  revalidatePath("/", "layout");
}

const cardSchema = z.object({
  title: z.string().trim().min(5, "Başlık en az 5 karakter olmalı.").max(140),
  whatHappened: z.string().trim().min(10, '"Ne oldu?" alanı çok kısa.').max(600),
  whyItMatters: z.string().trim().min(10, '"Neden önemli?" alanı çok kısa.').max(600),
  categories: z.array(z.string()).max(3, "En çok 3 kategori seçin."),
});

function readCard(formData: FormData) {
  return cardSchema.safeParse({
    title: formData.get("title"),
    whatHappened: formData.get("whatHappened"),
    whyItMatters: formData.get("whyItMatters"),
    categories: formData.getAll("category").map(String),
  });
}

export async function saveStory(
  storyId: string,
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  await requireAdmin();
  const parsed = readCard(formData);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message };
  await saveStoryCard(getDb(), uuid.parse(storyId), parsed.data);
  revalidatePath("/admin", "layout");
  return { saved: true };
}

const manualSchema = cardSchema.extend({
  url: z.url({ protocol: /^https?$/, message: "Geçerli bir http(s) bağlantısı girin." }),
});

export async function addManualStory(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireAdmin();
  const card = readCard(formData);
  if (!card.success) return { error: card.error.issues[0]?.message };
  const parsed = manualSchema.safeParse({ ...card.data, url: formData.get("url") });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message };
  const storyId = await createManualStory(getDb(), parsed.data);
  revalidatePath("/admin", "layout");
  redirect(`/admin/hikaye/${storyId}?eklendi=1`);
}

// ---- Bültenler -------------------------------------------------------------

export async function newIssue(): Promise<void> {
  await requireAdmin();
  const id = await createDraftIssue(getDb());
  revalidatePath("/admin/bultenler");
  redirect(`/admin/bultenler/${id}`);
}

const issueSchema = z.object({
  title: z.string().trim().min(3, "Başlık çok kısa.").max(140),
  intro: z.string().trim().max(2000, "Giriş yazısı en çok 2000 karakter olabilir."),
  // <input type="datetime-local"> değeri tarayıcının yerel saatidir; formda saat dilimi farkı gelir.
  scheduledFor: z.string().trim(),
  tzOffsetMinutes: z.coerce.number().int().min(-840).max(840),
});

export async function saveIssue(
  issueId: string,
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  await requireAdmin();
  const parsed = issueSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message };
  const { title, intro, scheduledFor, tzOffsetMinutes } = parsed.data;

  let scheduled: Date | null = null;
  if (scheduledFor) {
    const asUtc = Date.parse(`${scheduledFor}:00Z`);
    if (Number.isNaN(asUtc)) return { error: "Gönderim zamanı okunamadı." };
    scheduled = new Date(asUtc + tzOffsetMinutes * 60_000);
  }

  try {
    await updateIssueDetails(getDb(), uuid.parse(issueId), {
      title,
      intro: intro || null,
      scheduledFor: scheduled,
    });
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Kaydedilemedi." };
  }
  revalidatePath(`/admin/bultenler/${issueId}`);
  // Form, bültenin son güncellenme zamanıyla anahtarlandığı için kayıttan sonra yeniden çizilir;
  // "kaydedildi" bilgisini sayfa adresiyle taşı.
  redirect(`/admin/bultenler/${issueId}?kaydedildi=1`);
}

export async function addToIssue(issueId: string, formData: FormData): Promise<void> {
  await requireAdmin();
  const ids = z.array(uuid).parse(formData.getAll("storyId"));
  await addStoriesToIssue(getDb(), uuid.parse(issueId), ids);
  revalidatePath(`/admin/bultenler/${issueId}`);
}

export async function removeFromIssue(issueId: string, storyId: string): Promise<void> {
  await requireAdmin();
  await removeStoryFromIssue(getDb(), uuid.parse(issueId), uuid.parse(storyId));
  revalidatePath(`/admin/bultenler/${issueId}`);
}

export async function moveInIssue(
  issueId: string,
  storyId: string,
  direction: "up" | "down",
): Promise<void> {
  await requireAdmin();
  await moveStoryInIssue(getDb(), uuid.parse(issueId), uuid.parse(storyId), direction);
  revalidatePath(`/admin/bultenler/${issueId}`);
}

export async function draftIntro(issueId: string): Promise<void> {
  await requireAdmin();
  await requestIssueIntro(uuid.parse(issueId));
  redirect(`/admin/bultenler/${issueId}?taslak=1`);
}

// ---- Gönderim -------------------------------------------------------------

/** "Zamanla" kayıtlı gönderim zamanını, "Şimdi gönder" şu anı kullanır. */
export async function scheduleSend(issueId: string, formData: FormData): Promise<void> {
  await requireAdmin();
  const id = uuid.parse(issueId);
  const now = formData.get("mode") === "simdi";
  const fail = (code: string) => redirect(`/admin/bultenler/${id}?hata=${code}`);

  if (now && formData.get("confirm") !== "on") fail("onay");
  const issue = await getDb().query.issues.findFirst({ where: (t, { eq }) => eq(t.id, id) });
  const when = now ? new Date() : issue?.scheduledFor;
  if (!when) fail("zaman");
  if (!now && when!.getTime() < Date.now()) fail("gecmis");

  try {
    await scheduleIssue(getDb(), id, when!);
  } catch (error) {
    console.error("[admin] zamanlama başarısız", error);
    fail("zamanlanamadi");
  }
  revalidatePath("/admin/bultenler", "layout");
  redirect(`/admin/bultenler/${id}?zamanlandi=1`);
}

export async function cancelSchedule(issueId: string): Promise<void> {
  await requireAdmin();
  const id = uuid.parse(issueId);
  const ok = await unscheduleIssue(getDb(), id);
  revalidatePath("/admin/bultenler", "layout");
  redirect(`/admin/bultenler/${id}${ok ? "" : "?hata=basladi"}`);
}

export async function sendTest(issueId: string): Promise<void> {
  const admin = await requireAdmin();
  const id = uuid.parse(issueId);
  await requestTestSend(id, admin.email);
  redirect(`/admin/bultenler/${id}?test=1`);
}
