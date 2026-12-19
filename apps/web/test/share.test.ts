import { describe, expect, it } from "vitest";
import { shareLinks } from "@/lib/site/share";

describe("shareLinks", () => {
  it("adresi ve başlığı her ağ için kodlar", () => {
    const links = shareLinks("https://bulten.example/haber/a-b", "Çip & model: yeni?");
    expect(links.x).toBe(
      "https://x.com/intent/post?text=%C3%87ip%20%26%20model%3A%20yeni%3F&url=https%3A%2F%2Fbulten.example%2Fhaber%2Fa-b",
    );
    expect(links.whatsapp).toBe(
      "https://wa.me/?text=%C3%87ip%20%26%20model%3A%20yeni%3F%20https%3A%2F%2Fbulten.example%2Fhaber%2Fa-b",
    );
    expect(links.linkedin).toBe(
      "https://www.linkedin.com/sharing/share-offsite/?url=https%3A%2F%2Fbulten.example%2Fhaber%2Fa-b",
    );
  });
});
