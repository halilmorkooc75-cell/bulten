"use server";

import { redirect } from "next/navigation";
import { after } from "next/server";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { getCurrentMember, endMemberSession, startMemberSession } from "@/lib/auth/member-session";
import {
  sendMemberVerification,
  sendPasswordReset,
  sendReportNotice,
  subscriptionsOpen,
} from "@/lib/mail";
import {
  activateMembership,
  cancelMembership,
  completeSignup,
  deleteAccount,
  loginWithPassword,
  requestPasswordReset,
  requestSignup,
  resetPassword,
  setCompanyFollow,
} from "@/lib/members";
import { getCompany } from "@bulten/config/companies";
import { parseEnv } from "@bulten/config/env";
import { passwordProblem } from "@/lib/password-rules";
import { clientIp, siteUrl } from "@/lib/site/request";
import { parseKeywords } from "@bulten/config/topics";
import { listPublicCategories } from "@/lib/site/stories";
import {
  createStoryReport,
  hashIp,
  isReportReason,
  REPORT_NOTE_MAX,
  REPORT_REASONS,
  reportNoticeFor,
  type ReportReason,
} from "@/lib/reports";
import {
  confirmSubscription,
  normalizeEmail,
  unsubscribe,
  updatePreferences,
  type Preferences,
} from "@/lib/subscribers";

export interface FormState {
  sent?: boolean;
  error?: string;
  /** Hata sonrası form sıfırlanınca e-posta alanı yeniden dolsun. */
  email?: string;
}

const emailSchema = z.email();

function readEmail(formData: FormData): string | null {
  const parsed = emailSchema.safeParse(normalizeEmail(String(formData.get("email") ?? "")));
  return parsed.success ? parsed.data : null;
}

/** İki şifre alanını denetler; sorun varsa kullanıcıya gösterilecek mesaj. */
function readNewPassword(formData: FormData): { password: string } | { error: string } {
  const password = String(formData.get("password") ?? "");
  const problem = passwordProblem(password);
  if (problem) return { error: problem };
  if (password !== String(formData.get("password2") ?? "")) {
    return { error: "Şifreler birbirini tutmuyor." };
  }
  return { password };
}

const MAIL_ERROR = "E-posta şu an gönderilemedi. Birkaç dakika sonra tekrar deneyin.";

/** Formdaki anlık/günlük/haftalık seçimi ve konu filtresi. Bilinmeyen kategoriler atılır. */
async function readPreferences(formData: FormData): Promise<Preferences> {
  const digests = {
    dailyDigest: formData.get("daily_digest") === "on",
    weeklyReport: formData.get("weekly_report") === "on",
  };
  if (formData.get("frequency") !== "instant") {
    return { frequency: "weekly", keywords: [], categories: [], ...digests };
  }
  const known = new Set((await listPublicCategories(getDb())).map((tag) => tag.slug));
  return {
    ...digests,
    frequency: "instant",
    keywords: parseKeywords(String(formData.get("keywords") ?? "")),
    categories: formData
      .getAll("categories")
      .map(String)
      .filter((slug) => known.has(slug)),
  };
}

/** E-posta ve şifreyle giriş. */
export async function loginAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const email = readEmail(formData);
  const password = String(formData.get("password") ?? "");
  const typed = String(formData.get("email") ?? "");
  if (!email || !password) return { error: "E-posta adresinizi ve şifrenizi girin.", email: typed };

  const result = await loginWithPassword(getDb(), email, password);
  if (!result.ok) {
    return {
      error:
        result.reason === "locked"
          ? "Çok fazla hatalı deneme yapıldı. 15 dakika sonra tekrar deneyin ya da şifrenizi yenileyin."
          : "E-posta ya da şifre hatalı.",
      email,
    };
  }
  await startMemberSession(result.session.sessionToken, result.session.expiresAt);
  redirect(safeReturnPath(formData.get("sonra")) ?? "/hesabim");
}

/** Girişten sonra dönülecek sayfa: yalnız sitenin kendi yolları ("/sirketler/nvidia"). */
function safeReturnPath(value: FormDataEntryValue | null): string | null {
  const path = typeof value === "string" ? value : "";
  return /^\/(?![/\\])[\w\-/?=&.%]*$/.test(path) ? path : null;
}

/**
 * Şirket sayfasındaki "Takip et" düğmesi. Giriş yapılmamışsa girişe, sonra
 * şirkete geri döner. Aboneliği olmayan kişi ilk takipte açık rıza verir.
 */
export async function followCompanyAction(formData: FormData): Promise<void> {
  const company = getCompany(String(formData.get("slug") ?? ""));
  if (!company) redirect("/sirketler");
  const back = safeReturnPath(formData.get("sonra")) ?? `/sirketler/${company.slug}`;
  const member = await getCurrentMember();
  if (!member) redirect(`/giris?sonra=${encodeURIComponent(back)}`);

  const follow = formData.get("follow") === "1";
  const needsConsent = follow && member.status !== "active";
  if (needsConsent && formData.get("consent") !== "on") {
    redirect(`${back}${back.includes("?") ? "&" : "?"}takip=onay-gerekli`);
  }
  await setCompanyFollow(getDb(), member.id, company.slug, follow, {
    activate: needsConsent ? { ip: await clientIp() } : undefined,
  });
  redirect(`${back}${back.includes("?") ? "&" : "?"}takip=${follow ? "eklendi" : "birakildi"}`);
}

/** Kayıt: adrese doğrulama bağlantısı gider; tıklanınca hesap açılır. */
export async function signupAction(_prev: FormState, formData: FormData): Promise<FormState> {
  // Botlar için gizli alan: insanlar görmez, doldurulmuşsa sessizce başarılı say.
  if (String(formData.get("website") ?? "")) return { sent: true };
  if (!subscriptionsOpen()) {
    return { error: "Kayıt henüz açılmadı. Lütfen daha sonra tekrar deneyin." };
  }
  const email = readEmail(formData);
  if (!email) return { error: "Geçerli bir e-posta adresi girin." };
  const password = readNewPassword(formData);
  if ("error" in password) return { ...password, email };
  if (!formData.get("aydinlatma")) {
    return { error: "Devam etmek için aydınlatma metnini okuduğunuzu onaylayın.", email };
  }

  const result = await requestSignup(getDb(), email, password.password);
  if (result.action === "exists") {
    return {
      error: "Bu adresle zaten bir hesap var. Giriş yapın ya da şifrenizi yenileyin.",
      email,
    };
  }
  if (result.action === "send_verification") {
    try {
      await sendMemberVerification(email, siteUrl("/kayit/dogrula", { token: result.token }));
    } catch (error) {
      console.error("[uye-kayit] e-posta gönderilemedi", error);
      return { error: MAIL_ERROR };
    }
  }
  return { sent: true };
}

/**
 * Doğrulama bağlantısındaki token, sayfadaki düğmeye basılınca (POST) kullanılır;
 * e-posta güvenlik tarayıcılarının bağlantıyı önceden açması token'ı harcamaz.
 */
export async function verifySignupAction(formData: FormData): Promise<void> {
  const token = String(formData.get("token") ?? "");
  const session = token ? await completeSignup(getDb(), token) : null;
  if (!session) redirect("/kayit?hata=gecersiz");
  await startMemberSession(session.sessionToken, session.expiresAt);
  redirect("/hesabim?durum=hosgeldin");
}

/** Şifremi unuttum: adrese şifre belirleme bağlantısı gider (eski aboneler de şifre koyabilsin). */
export async function forgotPasswordAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  if (String(formData.get("website") ?? "")) return { sent: true };
  const email = readEmail(formData);
  if (!email) return { error: "Geçerli bir e-posta adresi girin." };
  const token = await requestPasswordReset(getDb(), email);
  if (token) {
    try {
      await sendPasswordReset(email, siteUrl("/sifre-yenile", { token }));
    } catch (error) {
      console.error("[uye-sifre] e-posta gönderilemedi", error);
      return { error: MAIL_ERROR };
    }
  }
  return { sent: true };
}

export async function resetPasswordAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const password = readNewPassword(formData);
  if ("error" in password) return password;
  const token = String(formData.get("token") ?? "");
  const session = token ? await resetPassword(getDb(), token, password.password) : null;
  if (!session) {
    return { error: "Bağlantının süresi dolmuş ya da kullanılmış. Yeni bir bağlantı isteyin." };
  }
  await startMemberSession(session.sessionToken, session.expiresAt);
  redirect("/hesabim?durum=sifre-yenilendi");
}

export async function memberLogout(): Promise<void> {
  await endMemberSession();
  redirect("/");
}

/** Giriş yapmış kişi abone olur ya da tercihlerini kaydeder. */
export async function saveMembershipAction(formData: FormData): Promise<void> {
  const member = await getCurrentMember();
  if (!member) redirect("/giris");
  if (member.status !== "active" && formData.get("consent") !== "on") {
    redirect("/hesabim?durum=onay-gerekli");
  }
  const preferences = await readPreferences(formData);
  const choseNothing =
    preferences.frequency !== "instant" && !preferences.dailyDigest && !preferences.weeklyReport;
  if (choseNothing && member.companies.length === 0) redirect("/hesabim?durum=secim-gerekli");
  await activateMembership(getDb(), member.id, preferences, await clientIp());
  redirect(`/hesabim?durum=${member.status === "active" ? "kaydedildi" : "abone-oldu"}`);
}

export async function cancelMembershipAction(): Promise<void> {
  const member = await getCurrentMember();
  if (!member) redirect("/giris");
  await cancelMembership(getDb(), member.id);
  redirect("/hesabim?durum=ayrildi");
}

/**
 * "Hesabımı sil": şifre ve onay kutusu istenir; doğruysa tüm kişisel veriler
 * silinir, çerez temizlenir ve kişi bilgi sayfasına gider.
 */
export async function deleteAccountAction(formData: FormData): Promise<void> {
  const member = await getCurrentMember();
  if (!member) redirect("/giris");
  if (formData.get("confirm") !== "on") redirect("/hesabim?sil=onay#sil");
  const password = String(formData.get("password") ?? "");
  if (!password) redirect("/hesabim?sil=hatali#sil");

  const result = await deleteAccount(getDb(), member.id, password);
  if (!result.ok) redirect(`/hesabim?sil=${result.reason === "locked" ? "kilitli" : "hatali"}#sil`);
  await endMemberSession();
  redirect("/hesap-silindi");
}

/**
 * Onay ve çıkış bağlantıları sayfadaki düğmeyle (POST) tamamlanır; e-posta
 * güvenlik tarayıcılarının bağlantıyı önceden açması işlemi tetiklemez.
 */
export async function confirmAction(formData: FormData): Promise<void> {
  const token = String(formData.get("token") ?? "");
  const confirmed = token ? await confirmSubscription(getDb(), token) : null;
  redirect(`/abonelik/onay?durum=${confirmed ? "tamam" : "gecersiz"}`);
}

export async function unsubscribeAction(formData: FormData): Promise<void> {
  const token = String(formData.get("token") ?? "");
  const done = token ? await unsubscribe(getDb(), token) : null;
  redirect(`/abonelik/cik?durum=${done ? "tamam" : "gecersiz"}`);
}

export async function preferencesAction(formData: FormData): Promise<void> {
  const token = String(formData.get("token") ?? "");
  const done = token
    ? await updatePreferences(getDb(), token, await readPreferences(formData))
    : false;
  const params = new URLSearchParams({ token, durum: done ? "kaydedildi" : "gecersiz" });
  redirect(`/abonelik/tercihler?${params.toString()}`);
}

/**
 * Haber sayfasındaki "Bu haberi şikayet et" formu. Giriş gerekmez; üye
 * girişliyse kim olduğu da kaydedilir. Şikayet admin panelinde görünür.
 */
export async function reportStoryAction(_prev: FormState, formData: FormData): Promise<FormState> {
  if (String(formData.get("website") ?? "")) return { sent: true };
  const storyId = z.uuid().safeParse(formData.get("storyId"));
  const reason = formData.get("reason");
  if (!storyId.success) return { error: "Haber bulunamadı." };
  if (!isReportReason(reason)) return { error: "Lütfen bir şikayet nedeni seçin." };
  const note = String(formData.get("note") ?? "").trim();
  if (reason === "other" && note.length < 5) {
    return { error: '"Diğer" seçtiyseniz sorunu kısaca yazın.' };
  }
  if (note.length > REPORT_NOTE_MAX) {
    return { error: `Açıklama en çok ${REPORT_NOTE_MAX} karakter olabilir.` };
  }

  try {
    const member = await getCurrentMember();
    const result = await createStoryReport(getDb(), {
      storyId: storyId.data,
      reason,
      note,
      subscriberId: member?.id ?? null,
      ipHash: hashIp(await clientIp()),
    });
    if (result === "not_found") return { error: "Bu haber artık yayında değil." };
    if (result === "limit") {
      return { error: "Kısa sürede çok fazla şikayet gönderdiniz. Biraz sonra tekrar deneyin." };
    }
    // Yöneticilere e-posta yanıttan sonra gider; ziyaretçi beklemez, hata formu bozmaz.
    after(() => notifyAdminsOfReport(storyId.data, reason, note));
    return { sent: true };
  } catch (error) {
    console.error("[sikayet] kaydedilemedi", error);
    return { error: "Şikayetiniz şu an kaydedilemedi. Birkaç dakika sonra tekrar deneyin." };
  }
}

async function notifyAdminsOfReport(storyId: string, reason: ReportReason, note: string) {
  try {
    const notice = await reportNoticeFor(getDb(), storyId, reason, note);
    if (!notice) return;
    const { GMAIL_USER } = parseEnv(["GMAIL_USER"]);
    const recipients =
      notice.recipients.length > 0 ? notice.recipients : GMAIL_USER ? [GMAIL_USER] : [];
    for (const to of recipients) {
      await sendReportNotice(
        to,
        {
          storyTitle: notice.storyTitle,
          storyUrl: siteUrl(`/haber/${notice.storySlug}`),
          reason: REPORT_REASONS[notice.reason],
          note: notice.note,
        },
        siteUrl("/admin/sikayetler"),
      );
    }
  } catch (error) {
    console.error("[sikayet] yönetici e-postası gönderilemedi", error);
  }
}
