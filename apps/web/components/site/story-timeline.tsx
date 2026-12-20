import Link from "next/link";
import type { ThreadStory } from "@/lib/site/threads";
import { formatDateTime } from "./format";

/**
 * Hikâye zaman çizelgesi: aynı olayın gelişmeleri, en eskiden en yeniye, dikey
 * çizgi üzerinde noktalarla. `currentId` verilirse o haber "Bu haber" diye işaretlenir.
 */
export function StoryTimeline({
  items,
  currentId,
  showSummary = false,
}: {
  items: ThreadStory[];
  currentId?: string;
  showSummary?: boolean;
}) {
  return (
    <ol className="relative ml-2 space-y-5 border-l-2 border-blue-600/30 pl-5">
      {items.map((item, index) => {
        const current = item.id === currentId;
        const latest = index === items.length - 1;
        return (
          <li key={item.id} className="relative">
            <span
              aria-hidden="true"
              className={`absolute top-1.5 -left-[1.6rem] h-3 w-3 rounded-full border-2 border-white ${
                current || latest ? "bg-blue-600" : "bg-gray-400"
              }`}
            />
            <time
              dateTime={item.publishedAt.toISOString()}
              className="block text-xs tabular-nums text-gray-500"
            >
              {formatDateTime(item.publishedAt)}
              {latest && items.length > 1 && (
                <span className="ml-2 font-semibold text-blue-700">Son gelişme</span>
              )}
            </time>
            {current ? (
              <p className="font-semibold text-gray-950">
                {item.summary.title}{" "}
                <span className="rounded bg-blue-50 px-1.5 py-0.5 text-xs font-medium text-blue-700">
                  Bu haber
                </span>
              </p>
            ) : (
              <Link
                href={`/haber/${item.slug}`}
                className={`font-semibold hover:underline ${
                  item.summary.marketMoving ? "text-red-700" : "text-gray-900"
                }`}
              >
                {item.summary.title}
              </Link>
            )}
            {showSummary && (
              <p className="mt-1 text-sm text-gray-700">{item.summary.whatHappened}</p>
            )}
          </li>
        );
      })}
    </ol>
  );
}

/** "3 gelişme · 18 Aralık – 20 Aralık" gibi kısa bilgi. */
export function threadSpan(items: { publishedAt: Date }[]): string {
  const fmt = new Intl.DateTimeFormat("tr-TR", {
    day: "numeric",
    month: "long",
    timeZone: "Europe/Istanbul",
  });
  const first = fmt.format(items[0]!.publishedAt);
  const last = fmt.format(items[items.length - 1]!.publishedAt);
  return `${items.length} gelişme · ${first === last ? first : `${first} – ${last}`}`;
}
