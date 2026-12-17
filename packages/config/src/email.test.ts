import { describe, expect, it } from "vitest";
import { emailTransport } from "./email";

describe("emailTransport", () => {
  it("prefers Gmail and keeps only the display name of EMAIL_FROM", () => {
    expect(
      emailTransport({
        GMAIL_USER: "bulten@gmail.com",
        GMAIL_APP_PASSWORD: "abcdabcdabcdabcd",
        RESEND_API_KEY: "re_x",
        EMAIL_FROM: "Yapay Zekâ Bülteni <onboarding@resend.dev>",
      }),
    ).toMatchObject({ kind: "gmail", from: "Yapay Zekâ Bülteni <bulten@gmail.com>" });
  });

  it("falls back to Resend, then to nothing", () => {
    expect(emailTransport({ RESEND_API_KEY: "re_x", EMAIL_FROM: "B <a@b.com>" })).toMatchObject({
      kind: "resend",
      from: "B <a@b.com>",
    });
    expect(emailTransport({ GMAIL_USER: "bulten@gmail.com" })).toBeNull();
  });
});
