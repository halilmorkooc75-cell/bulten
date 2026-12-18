import { describe, expect, it } from "vitest";
import {
  personalize,
  renderConfirmSubscription,
  renderInstantAlert,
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
    expect(email.html).toContain("<strong>Kaynak:</strong>");
    expect(email.html).toContain(">example.com<!-- --> <!-- -->→</a>");
    expect(email.text).toContain("Ne oldu?");
    expect(email.text).toContain("İkinci paragraf.");
    expect(email.text).toContain("Haftanın özeti");

    const personal = personalize(
      email,
      "https://ornek.com/abonelik/cik?token=abc&x=1",
      "https://ornek.com/abonelik/tercihler?token=abc",
    );
    expect(personal.html).toContain('href="https://ornek.com/abonelik/tercihler?token=abc"');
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

  it("anlık haber e-postası konuları ve bağlantıları içerir", async () => {
    const story = (n: number) => ({
      title: `Claude haberi ${n}`,
      whatHappened: "Bir şey oldu.",
      whyItMatters: "Önemli.",
      url: `https://ornek.com/haber/claude-${n}`,
      sourceUrl: "https://example.com/a",
      sourceName: "TechCrunch AI",
    });
    const email = await renderInstantAlert({
      siteUrl: "https://ornek.com",
      stories: [story(1), story(2)],
      topics: ["chatgpt", "claude"],
      preferencesUrl: "https://ornek.com/abonelik/tercihler?token=t",
      unsubscribeUrl: "https://ornek.com/abonelik/cik?token=t",
    });
    expect(email.subject).toBe("Claude haberi 1 (+1 haber) · Bülten");
    expect(email.text).toContain("2 yeni haber");
    expect(email.text).toContain("konular: chatgpt, claude");
    expect(email.text).toContain("Kaynak: TechCrunch AI (example.com)");
    expect(email.html).toContain('href="https://ornek.com/abonelik/tercihler?token=t"');
    expect(email.html).toContain('href="https://ornek.com/abonelik/cik?token=t"');
  });
});
