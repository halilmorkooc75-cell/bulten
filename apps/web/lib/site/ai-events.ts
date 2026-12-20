/**
 * Yapay zekâ konferansları ve önemli sektör etkinlikleri (/takvim → Etkinlikler).
 *
 * Kural: her kayıt etkinliğin RESMÎ sitesinde yazan tarihle girilir; söylenti ya da
 * "geçen yıl şu tarihteydi" tahmini girmez. Tarihleri resmî sayfa açıklamadan
 * eklemeyin. Son kontrol: 2026-12-20.
 */
export type AiEventKind = "research" | "industry";

export interface AiEvent {
  /** İlk gün, YYYY-MM-DD. */
  start: string;
  /** Son gün (dahil), YYYY-MM-DD. Tek günlükse start ile aynı. */
  end: string;
  name: string;
  /** Şehir, ülke — Türkçe. */
  place: string;
  placeEn: string;
  /** research = akademik konferans, industry = şirket/sektör etkinliği. */
  kind: AiEventKind;
  /** Resmî site. */
  url: string;
  /** Düzenleyen şirket sitedeki şirket adıyla (şirket filtresi için). */
  company?: string;
  /** Şirket sayfası slug'ı, varsa. */
  slug?: string;
}

export const AI_EVENTS: readonly AiEvent[] = [
  {
    start: "2026-04-23",
    end: "2026-04-27",
    name: "ICLR 2026",
    place: "Rio de Janeiro, Brezilya",
    placeEn: "Rio de Janeiro, Brazil",
    kind: "research",
    url: "https://iclr.cc/Conferences/2026",
  },
  {
    start: "2026-06-03",
    end: "2026-06-07",
    name: "CVPR 2026",
    place: "Denver, ABD",
    placeEn: "Denver, USA",
    kind: "research",
    url: "https://cvpr.thecvf.com/Conferences/2026",
  },
  {
    start: "2026-07-06",
    end: "2026-07-11",
    name: "ICML 2026",
    place: "Seul, Güney Kore",
    placeEn: "Seoul, South Korea",
    kind: "research",
    url: "https://icml.cc/Conferences/2026",
  },
  {
    start: "2026-08-15",
    end: "2026-08-21",
    name: "IJCAI 2026",
    place: "Bremen, Almanya",
    placeEn: "Bremen, Germany",
    kind: "research",
    url: "https://www.ijcai.org/",
  },
  {
    start: "2026-09-08",
    end: "2026-09-12",
    name: "ECCV 2026",
    place: "Malmö, İsveç",
    placeEn: "Malmö, Sweden",
    kind: "research",
    url: "https://eccv.ecva.net/",
  },
  {
    start: "2026-12-06",
    end: "2026-12-12",
    name: "NeurIPS 2026",
    place: "Sidney, Avustralya",
    placeEn: "Sydney, Australia",
    kind: "research",
    url: "https://neurips.cc/Conferences/2026",
  },
  {
    start: "2027-01-06",
    end: "2027-01-09",
    name: "CES 2027",
    place: "Las Vegas, ABD",
    placeEn: "Las Vegas, USA",
    kind: "industry",
    url: "https://www.ces.tech/",
  },
  {
    start: "2027-02-16",
    end: "2027-02-23",
    name: "AAAI-27",
    place: "Montréal, Kanada",
    placeEn: "Montréal, Canada",
    kind: "research",
    url: "https://aaai.org/conference/aaai/",
  },
  {
    start: "2027-02-17",
    end: "2027-02-19",
    name: "AI Engineer Europe 2027",
    place: "Londra, Birleşik Krallık",
    placeEn: "London, UK",
    kind: "industry",
    url: "https://ai.engineer/",
  },
  {
    start: "2027-03-01",
    end: "2027-03-04",
    name: "MWC Barcelona 2027",
    place: "Barselona, İspanya",
    placeEn: "Barcelona, Spain",
    kind: "industry",
    url: "https://www.mwcbarcelona.com/",
  },
  {
    start: "2027-03-15",
    end: "2027-03-18",
    name: "NVIDIA GTC 2027",
    place: "San Jose, ABD",
    placeEn: "San Jose, USA",
    kind: "industry",
    url: "https://www.nvidia.com/gtc/",
    company: "NVIDIA",
    slug: "nvidia",
  },
  {
    start: "2027-04-26",
    end: "2027-04-30",
    name: "ICLR 2027",
    place: "Kaliforniya, ABD",
    placeEn: "California, USA",
    kind: "research",
    url: "https://iclr.cc/",
  },
  {
    start: "2027-05-24",
    end: "2027-05-28",
    name: "ICRA 2027",
    place: "Seul, Güney Kore",
    placeEn: "Seoul, South Korea",
    kind: "research",
    url: "https://2027.ieee-icra.org/",
  },
  {
    start: "2027-05-26",
    end: "2027-05-27",
    name: "SuperAI London 2027",
    place: "Londra, Birleşik Krallık",
    placeEn: "London, UK",
    kind: "industry",
    url: "https://www.superai.com/",
  },
  {
    start: "2027-06-01",
    end: "2027-06-04",
    name: "COMPUTEX 2027",
    place: "Taipei, Tayvan",
    placeEn: "Taipei, Taiwan",
    kind: "industry",
    url: "https://www.computextaipei.com.tw/",
  },
  {
    start: "2027-06-16",
    end: "2027-06-19",
    name: "VivaTech 2027",
    place: "Paris, Fransa",
    placeEn: "Paris, France",
    kind: "industry",
    url: "https://www.vivatechnology.com/",
  },
  {
    start: "2027-06-20",
    end: "2027-06-24",
    name: "CVPR 2027",
    place: "Seattle, ABD",
    placeEn: "Seattle, USA",
    kind: "research",
    url: "https://cvpr.thecvf.com/",
  },
  {
    start: "2027-06-29",
    end: "2027-07-01",
    name: "AI Engineer World's Fair 2027",
    place: "San Francisco, ABD",
    placeEn: "San Francisco, USA",
    kind: "industry",
    url: "https://ai.engineer/",
  },
  {
    start: "2027-07-31",
    end: "2027-08-06",
    name: "ICML 2027",
    place: "Rio de Janeiro, Brezilya",
    placeEn: "Rio de Janeiro, Brazil",
    kind: "research",
    url: "https://icml.cc/",
  },
  {
    start: "2027-08-07",
    end: "2027-08-13",
    name: "IJCAI-27",
    place: "Kyoto, Japonya",
    placeEn: "Kyoto, Japan",
    kind: "research",
    url: "https://www.ijcai.org/",
  },
  {
    start: "2027-08-17",
    end: "2027-08-22",
    name: "ACL 2027",
    place: "Kyoto, Japonya",
    placeEn: "Kyoto, Japan",
    kind: "research",
    url: "https://2027.aclweb.org/",
  },
  {
    start: "2027-09-08",
    end: "2027-09-09",
    name: "SuperAI Singapore 2027",
    place: "Singapur",
    placeEn: "Singapore",
    kind: "industry",
    url: "https://www.superai.com/",
  },
  {
    start: "2027-10-03",
    end: "2027-10-07",
    name: "ICCV 2027",
    place: "Hong Kong",
    placeEn: "Hong Kong",
    kind: "research",
    url: "https://iccv.thecvf.com/",
  },
  {
    start: "2027-11-08",
    end: "2027-11-11",
    name: "Web Summit 2027",
    place: "Lizbon, Portekiz",
    placeEn: "Lisbon, Portugal",
    kind: "industry",
    url: "https://websummit.com/",
  },
  {
    start: "2027-11-29",
    end: "2027-12-03",
    name: "AWS re:Invent 2027",
    place: "Las Vegas, ABD",
    placeEn: "Las Vegas, USA",
    kind: "industry",
    url: "https://reinvent.awsevents.com/",
    company: "Amazon",
    slug: "amazon",
  },
  {
    start: "2027-12-06",
    end: "2027-12-09",
    name: "GITEX Global 2027",
    place: "Dubai, BAE",
    placeEn: "Dubai, UAE",
    kind: "industry",
    url: "https://www.gitex.com/",
  },
];

/** O gün süren etkinlikler. */
export function eventsOn(day: string, list: readonly AiEvent[] = AI_EVENTS): AiEvent[] {
  return list.filter((e) => e.start <= day && day <= e.end);
}

/** O aya dokunan etkinlikler (YYYY-MM). */
export function eventsInMonth(month: string, list: readonly AiEvent[] = AI_EVENTS): AiEvent[] {
  return list.filter((e) => e.start.slice(0, 7) <= month && month <= e.end.slice(0, 7));
}

/** Bugün süren ya da ileride başlayacak etkinlikler, en yakından başlayarak. */
export function upcomingEvents(today: string, list: readonly AiEvent[] = AI_EVENTS): AiEvent[] {
  return list.filter((e) => e.end >= today).sort((a, b) => a.start.localeCompare(b.start));
}

/** "6–9 Ocak 2027" / "Jan 6–9, 2027" gibi kısa tarih aralığı. */
export function formatEventRange(e: AiEvent, en = false): string {
  const locale = en ? "en-US" : "tr-TR";
  const d = (s: string, o: Intl.DateTimeFormatOptions) =>
    new Date(s + "T00:00:00Z").toLocaleDateString(locale, { timeZone: "UTC", ...o });
  const year = e.end.slice(0, 4);
  if (e.start === e.end) return d(e.start, { day: "numeric", month: "long", year: "numeric" });
  const sameMonth = e.start.slice(0, 7) === e.end.slice(0, 7);
  const sameYear = e.start.slice(0, 4) === year;
  if (en) {
    const from = d(e.start, { month: "short", day: "numeric" });
    const to = sameMonth
      ? d(e.end, { day: "numeric" })
      : d(e.end, { month: "short", day: "numeric" });
    return sameYear ? `${from}–${to}, ${year}` : `${from}, ${e.start.slice(0, 4)} – ${to}, ${year}`;
  }
  const from = sameMonth
    ? d(e.start, { day: "numeric" })
    : d(e.start, { day: "numeric", month: "long" });
  const to = d(e.end, { day: "numeric", month: "long" });
  return sameYear ? `${from}–${to} ${year}` : `${from} ${e.start.slice(0, 4)} – ${to} ${year}`;
}
