import { describe, expect, it } from "vitest";
import { isAllowedPushEndpoint, subscriptionSchema } from "@/lib/push";

describe("bildirim kaydı doğrulaması", () => {
  it("yalnız bilinen push servislerinin adreslerini kabul eder", () => {
    expect(isAllowedPushEndpoint("https://fcm.googleapis.com/fcm/send/abc")).toBe(true);
    expect(isAllowedPushEndpoint("https://web.push.apple.com/QGx")).toBe(true);
    expect(isAllowedPushEndpoint("https://updates.push.services.mozilla.com/wpush/v2/x")).toBe(
      true,
    );
    expect(isAllowedPushEndpoint("https://wns2-db5p.notify.windows.com/w/?token=x")).toBe(true);
    expect(isAllowedPushEndpoint("http://fcm.googleapis.com/fcm/send/abc")).toBe(false);
    expect(isAllowedPushEndpoint("https://evil.example.com/fcm.googleapis.com")).toBe(false);
    expect(isAllowedPushEndpoint("https://fcm.googleapis.com.evil.com/x")).toBe(false);
    expect(isAllowedPushEndpoint("https://localhost:8080/x")).toBe(false);
    expect(isAllowedPushEndpoint("geçersiz")).toBe(false);
  });

  it("anahtarları denetler", () => {
    const keys = { p256dh: "B".repeat(87), auth: "a".repeat(22) };
    const endpoint = "https://fcm.googleapis.com/fcm/send/abc";
    expect(subscriptionSchema.safeParse({ endpoint, keys }).success).toBe(true);
    expect(
      subscriptionSchema.safeParse({ endpoint, keys: { ...keys, auth: "<script>" } }).success,
    ).toBe(false);
  });
});
