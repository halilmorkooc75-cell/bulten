import { describe, expect, it } from "vitest";
import {
  AI_EVENTS,
  eventsInMonth,
  eventsOn,
  formatEventRange,
  upcomingEvents,
} from "@/lib/site/ai-events";

describe("AI etkinlik takvimi", () => {
  it("her kayıt geçerli tarih aralığı, https resmî site ve tekil ad taşır", () => {
    for (const e of AI_EVENTS) {
      expect(e.start).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(e.end).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(Number.isNaN(Date.parse(e.start))).toBe(false);
      expect(Number.isNaN(Date.parse(e.end))).toBe(false);
      expect(e.end >= e.start).toBe(true);
      expect(e.url.startsWith("https://")).toBe(true);
    }
    const names = AI_EVENTS.map((e) => e.name);
    expect(new Set(names).size).toBe(names.length);
    const starts = AI_EVENTS.map((e) => e.start);
    expect([...starts].sort()).toEqual(starts);
  });

  it("gün ve ay filtreleri çok günlü etkinliği her gününde gösterir", () => {
    expect(eventsOn("2027-01-08").map((e) => e.name)).toContain("CES 2027");
    expect(eventsOn("2027-01-10").map((e) => e.name)).not.toContain("CES 2027");
    expect(eventsInMonth("2027-08").map((e) => e.name)).toContain("ICML 2027");
  });

  it("yaklaşanlar süren etkinliği de içerir ve sıralıdır", () => {
    const list = upcomingEvents("2027-01-07");
    expect(list[0]!.name).toBe("CES 2027");
    expect(list.some((e) => e.name === "NeurIPS 2026")).toBe(false);
  });

  it("tarih aralığını Türkçe ve İngilizce yazar", () => {
    const ces = AI_EVENTS.find((e) => e.name === "CES 2027")!;
    expect(formatEventRange(ces)).toBe("6–9 Ocak 2027");
    expect(formatEventRange(ces, true)).toBe("Jan 6–9, 2027");
    const icml = AI_EVENTS.find((e) => e.name === "ICML 2027")!;
    expect(formatEventRange(icml)).toBe("31 Temmuz–6 Ağustos 2027");
  });
});
