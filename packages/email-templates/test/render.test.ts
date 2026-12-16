import { describe, expect, it } from "vitest";
import {
  personalize,
  renderConfirmSubscription,
  renderWeeklyIssue,
  UNSUBSCRIBE_PLACEHOLDER,
} from "../src";

describe("e-posta şablonları", () => {
  it("bülteni çizer ve çıkış bağlantısını aboneye göre doldurur", async () => {
    const email = await renderWeeklyIssue({
      siteUrl: "https://ornek.com",
      issue: {
        number: 3,
        title: "Haftanın özeti",
        intro: "Birinci paragraf.\n\nİkinci paragraf.",
        url: "https://ornek.com/bultenler/sayi-3",
      },
      stories: [
        {
          title: "Açık model <yayında>",
          whatHappened: "Bir model çıktı.",
          whyItMatters: "Yerelde çalışıyor.",
          url: "https://ornek.com/haber/acik-model",
          sourceUrl: "https://www.example.com/blog/post",
        },
      ],
    });
    expect(email.subject).toBe("Haftanın özeti · Bülten");
    expect(email.html).toContain("Açık model &lt;yayında&gt;");
    expect(email.html).toContain("Kaynak: <!-- -->example.com");
    expect(email.text).toContain("Ne oldu?");
    expect(email.text).toContain("İkinci paragraf.");
    expect(email.text).toContain("Haftanın özeti");

    const personal = personalize(email, "https://ornek.com/abonelik/cik?token=abc&x=1");
    expect(personal.html).not.toContain(UNSUBSCRIBE_PLACEHOLDER);
    expect(personal.html).toContain("https://ornek.com/abonelik/cik?token=abc&amp;x=1");
    expect(personal.text).toContain("https://ornek.com/abonelik/cik?token=abc&x=1");
  });

  it("onay e-postası bağlantıyı içerir", async () => {
    const email = await renderConfirmSubscription({
      siteUrl: "https://ornek.com",
      confirmUrl: "https://ornek.com/abonelik/onay?token=t1",
    });
    expect(email.html).toContain('href="https://ornek.com/abonelik/onay?token=t1"');
    expect(email.text).toContain("https://ornek.com/abonelik/onay?token=t1");
  });
});
