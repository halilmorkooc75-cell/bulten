import { sql } from "drizzle-orm";
import type { Database } from "@bulten/database";

/** Göstergede kaç günlük geçmiş gösterilir. */
export const SENTIMENT_DAYS = 14;

/** Bir günün (Türkiye saati) şirket haberleri havası. */
export type SentimentDay = {
  /** "2026-12-20" */
  day: string;
  /** Haber başına puanların ortalaması, -2 … +2. */
  average: number;
  positive: number;
  neutral: number;
  negative: number;
};

/** Takma adları büyük/küçük harfe duyarsız, tam kelime Postgres kalıbına çevirir. */
export function companyNamePattern(aliases: string[]): string {
  const escaped = aliases.map((a) => a.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  return `\\m(${escaped.join("|")})\\M`;
}

/**
 * Son günlerde şirketi anan yayındaki haberlerin, yapay zekânın o şirket için
 * verdiği duygu puanlarından günlük özet. Bir haberde şirket birden çok adla
 * geçiyorsa (ör. Google ve DeepMind) o haberin puanlarının ortalaması alınır.
 */
export async function getCompanySentiment(
  db: Database,
  aliases: string[],
  days = SENTIMENT_DAYS,
): Promise<SentimentDay[]> {
  if (aliases.length === 0) return [];
  const pattern = companyNamePattern(aliases);
  const rows = await db.execute<{
    day: string;
    average: string;
    positive: string;
    neutral: string;
    negative: string;
  }>(sql`
    with per_story as (
      select
        (s.published_at at time zone 'Europe/Istanbul')::date as day,
        avg((e.value->>'score')::numeric) as score
      from stories s
      join story_summaries ss on ss.story_id = s.id and ss.lang = 'tr'
      cross join lateral jsonb_array_elements(ss.company_sentiments) as e(value)
      where s.status in ('approved', 'published')
        and s.published_at is not null
        and s.published_at >= ((now() at time zone 'Europe/Istanbul')::date - ${days - 1}::int)
          at time zone 'Europe/Istanbul'
        and jsonb_typeof(ss.company_sentiments) = 'array'
        and jsonb_typeof(e.value->'score') = 'number'
        and (e.value->>'name') ~* ${pattern}
      group by s.id, day
    )
    select
      to_char(day, 'YYYY-MM-DD') as day,
      avg(score) as average,
      count(*) filter (where score > 0) as positive,
      count(*) filter (where score = 0) as neutral,
      count(*) filter (where score < 0) as negative
    from per_story
    group by day
    order by day
  `);
  return [...rows].map((row) => ({
    day: row.day,
    average: Number(row.average),
    positive: Number(row.positive),
    neutral: Number(row.neutral),
    negative: Number(row.negative),
  }));
}

/** -2 … +2 ortalamayı okunur bir etikete çevirir. */
export function sentimentLabel(average: number): string {
  if (average <= -1) return "Olumsuz";
  if (average < -0.25) return "Biraz olumsuz";
  if (average <= 0.25) return "Nötr";
  if (average < 1) return "Biraz olumlu";
  return "Olumlu";
}
