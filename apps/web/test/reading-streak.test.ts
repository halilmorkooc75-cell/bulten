import { describe, expect, it } from "vitest";
import {
  EMPTY_STREAK,
  currentStreak,
  earnedBadge,
  istanbulDay,
  needsReadingToday,
  nextBadge,
  parseStreak,
  recordReadingDay,
  serializeStreak,
} from "@/lib/site/reading-streak";

describe("okuma serisi", () => {
  it("günleri İstanbul saatine göre sayar", () => {
    expect(istanbulDay(new Date("2026-12-20T21:30:00Z"))).toBe("2026-12-21");
    expect(istanbulDay(new Date("2026-12-20T20:30:00Z"))).toBe("2026-12-20");
  });

  it("üst üste günlerde uzar, aynı gün değişmez, ara verince 1'e döner", () => {
    let s = recordReadingDay(EMPTY_STREAK, "2026-12-30");
    expect(s).toEqual({ last: "2026-12-30", count: 1, best: 1 });
    s = recordReadingDay(s, "2026-12-30");
    expect(s.count).toBe(1);
    s = recordReadingDay(s, "2026-12-31");
    s = recordReadingDay(s, "2027-01-01");
    expect(s).toEqual({ last: "2027-01-01", count: 3, best: 3 });
    s = recordReadingDay(s, "2027-01-03");
    expect(s).toEqual({ last: "2027-01-03", count: 1, best: 3 });
  });

  it("geçmiş bir gün gelirse diziyi bozmaz", () => {
    const s = { last: "2026-12-20", count: 4, best: 4 };
    expect(recordReadingDay(s, "2026-12-18")).toBe(s);
  });

  it("dün okunduysa seri hâlâ yaşar, daha eskiyse 0 gösterir", () => {
    const s = { last: "2026-12-19", count: 5, best: 8 };
    expect(currentStreak(s, "2026-12-19")).toBe(5);
    expect(currentStreak(s, "2026-12-20")).toBe(5);
    expect(needsReadingToday(s, "2026-12-20")).toBe(true);
    expect(currentStreak(s, "2026-12-21")).toBe(0);
    expect(currentStreak(EMPTY_STREAK, "2026-12-21")).toBe(0);
  });

  it("bozuk kayıtları boş sayar", () => {
    expect(parseStreak("{bozuk")).toEqual(EMPTY_STREAK);
    expect(parseStreak('{"last":"<x>","count":3}')).toEqual(EMPTY_STREAK);
    expect(parseStreak('{"last":"2026-12-20","count":3,"best":1}')).toEqual({
      last: "2026-12-20",
      count: 3,
      best: 3,
    });
    const s = { last: "2026-12-20", count: 2, best: 9 };
    expect(parseStreak(serializeStreak(s))).toEqual(s);
  });

  it("rozetleri gün sayısına göre verir", () => {
    expect(earnedBadge(2)).toBeNull();
    expect(earnedBadge(3)?.name).toBe("Meraklı okur");
    expect(earnedBadge(29)?.days).toBe(14);
    expect(nextBadge(8)?.days).toBe(14);
    expect(nextBadge(150)).toBeNull();
  });
});
