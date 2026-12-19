import { render } from "@react-email/render";
import { createElement, type ReactElement } from "react";
import { brand } from "./brand";
import {
  ConfirmSubscriptionEmail,
  type ConfirmSubscriptionEmailProps,
} from "./emails/confirm-subscription";
import {
  DigestEmail,
  type DigestEmailProps,
  type DigestModelLaunch,
  type DigestStockMove,
} from "./emails/digest";
import { InstantAlertEmail, type InstantAlertEmailProps } from "./emails/instant-alert";
import { WeeklyIssueEmail, type WeeklyIssueEmailProps } from "./emails/weekly-issue";

export { brand };
export type { IssueEmailStory, WeeklyIssueEmailProps } from "./emails/weekly-issue";
export type { ConfirmSubscriptionEmailProps } from "./emails/confirm-subscription";
export type { InstantAlertEmailProps } from "./emails/instant-alert";
export type { DigestEmailProps, DigestModelLaunch, DigestStockMove };
export { WeeklyIssueEmail, ConfirmSubscriptionEmail, InstantAlertEmail, DigestEmail };

export interface RenderedEmail {
  subject: string;
  html: string;
  text: string;
}

/**
 * Bülten bir kez, çıkış bağlantısının yerinde bu yer tutucuyla çizilir;
 * gönderimde her abone için gerçek bağlantıyla değiştirilir.
 */
export const UNSUBSCRIBE_PLACEHOLDER = "https://bulten.invalid/__abonelikten_cik__";
/** Aynı şekilde abonenin "tercihleri değiştir" bağlantısı. */
export const PREFERENCES_PLACEHOLDER = "https://bulten.invalid/__tercihler__";

async function renderBoth(element: ReactElement): Promise<{ html: string; text: string }> {
  const [html, text] = await Promise.all([
    render(element),
    render(element, {
      plainText: true,
      // Başlıkları büyük harfe çevirme: "i" → "I" Türkçede yanlış ("İ" olmalı).
      htmlToTextOptions: {
        selectors: ["h1", "h2", "h3"].map((selector) => ({
          selector,
          options: { uppercase: false },
        })),
      },
    }),
  ]);
  return { html, text };
}

export async function renderWeeklyIssue(
  props: Omit<WeeklyIssueEmailProps, "unsubscribeUrl" | "preferencesUrl">,
): Promise<RenderedEmail> {
  const body = await renderBoth(
    createElement(WeeklyIssueEmail, {
      ...props,
      unsubscribeUrl: UNSUBSCRIBE_PLACEHOLDER,
      preferencesUrl: PREFERENCES_PLACEHOLDER,
    }),
  );
  return { subject: `${props.issue.title} · ${brand.name}`, ...body };
}

/** Yer tutucuları abonenin kendi çıkış ve tercih bağlantılarıyla değiştirir. */
export function personalize(
  email: RenderedEmail,
  unsubscribeUrl: string,
  preferencesUrl: string = unsubscribeUrl,
): RenderedEmail {
  const fill = (body: string, escape: (url: string) => string) =>
    body
      .replaceAll(UNSUBSCRIBE_PLACEHOLDER, escape(unsubscribeUrl))
      .replaceAll(PREFERENCES_PLACEHOLDER, escape(preferencesUrl));
  return {
    subject: email.subject,
    html: fill(email.html, (url) => url.replaceAll("&", "&amp;")),
    text: fill(email.text, (url) => url),
  };
}

export async function renderConfirmSubscription(
  props: ConfirmSubscriptionEmailProps,
): Promise<RenderedEmail> {
  const body = await renderBoth(createElement(ConfirmSubscriptionEmail, props));
  return { subject: `${brand.name} aboneliğinizi onaylayın`, ...body };
}

/** Anlık haber e-postası; her abone için ayrı çizilir (haberler aboneye göre değişir). */
export async function renderInstantAlert(props: InstantAlertEmailProps): Promise<RenderedEmail> {
  const body = await renderBoth(createElement(InstantAlertEmail, props));
  const first = props.stories[0]?.title ?? "Yeni haberler";
  const more = props.stories.length > 1 ? ` (+${props.stories.length - 1} haber)` : "";
  return { subject: `${first}${more} · ${brand.name}`, ...body };
}

/**
 * Günlük özet / haftalık AI raporu. Bir kez, çıkış ve tercih bağlantılarının
 * yerinde yer tutucularla çizilir; gönderimde `personalize` ile doldurulur.
 */
export async function renderDigest(
  props: Omit<DigestEmailProps, "unsubscribeUrl" | "preferencesUrl">,
): Promise<RenderedEmail> {
  const body = await renderBoth(
    createElement(DigestEmail, {
      ...props,
      unsubscribeUrl: UNSUBSCRIBE_PLACEHOLDER,
      preferencesUrl: PREFERENCES_PLACEHOLDER,
    }),
  );
  return { subject: `${props.title} · ${brand.name}`, ...body };
}
