import { render } from "@react-email/render";
import { createElement, type ReactElement } from "react";
import { brand } from "./brand";
import {
  ConfirmSubscriptionEmail,
  type ConfirmSubscriptionEmailProps,
} from "./emails/confirm-subscription";
import { WeeklyIssueEmail, type WeeklyIssueEmailProps } from "./emails/weekly-issue";

export { brand };
export type { IssueEmailStory, WeeklyIssueEmailProps } from "./emails/weekly-issue";
export type { ConfirmSubscriptionEmailProps } from "./emails/confirm-subscription";
export { WeeklyIssueEmail, ConfirmSubscriptionEmail };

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
  props: Omit<WeeklyIssueEmailProps, "unsubscribeUrl">,
): Promise<RenderedEmail> {
  const body = await renderBoth(
    createElement(WeeklyIssueEmail, { ...props, unsubscribeUrl: UNSUBSCRIBE_PLACEHOLDER }),
  );
  return { subject: `${props.issue.title} · ${brand.name}`, ...body };
}

/** Yer tutucuyu abonenin kendi çıkış bağlantısıyla değiştirir. */
export function personalize(email: RenderedEmail, unsubscribeUrl: string): RenderedEmail {
  return {
    subject: email.subject,
    html: email.html.replaceAll(UNSUBSCRIBE_PLACEHOLDER, unsubscribeUrl.replaceAll("&", "&amp;")),
    text: email.text.replaceAll(UNSUBSCRIBE_PLACEHOLDER, unsubscribeUrl),
  };
}

export async function renderConfirmSubscription(
  props: ConfirmSubscriptionEmailProps,
): Promise<RenderedEmail> {
  const body = await renderBoth(createElement(ConfirmSubscriptionEmail, props));
  return { subject: `${brand.name} aboneliğinizi onaylayın`, ...body };
}
