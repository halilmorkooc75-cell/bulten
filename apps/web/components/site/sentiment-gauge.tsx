import { formatLongDate } from "@/components/site/format";
import { sentimentLabel, SENTIMENT_DAYS, type SentimentDay } from "@/lib/site/sentiment";

const RED = "#dc2626";
const GRAY = "#9ca3af";
const GREEN = "#16a34a";

/** Ortalamaya göre renk: olumsuz kırmızı, nötr gri, olumlu yeşil. */
function toneColor(average: number): string {
  if (average < -0.25) return RED;
  if (average > 0.25) return GREEN;
  return GRAY;
}

/** Yarım daire üstünde, merkezden r uzaklıkta, açısı (180° sol, 0° sağ) verilen nokta. */
function point(angleDeg: number, r: number) {
  const a = (angleDeg * Math.PI) / 180;
  return { x: 100 + r * Math.cos(a), y: 100 - r * Math.sin(a) };
}

function arc(fromDeg: number, toDeg: number, r: number) {
  const from = point(fromDeg, r);
  const to = point(toDeg, r);
  return `M ${from.x.toFixed(2)} ${from.y.toFixed(2)} A ${r} ${r} 0 0 1 ${to.x.toFixed(2)} ${to.y.toFixed(2)}`;
}

/** -2 … +2 değeri gösteren ibreli yarım daire. */
function Dial({ value }: { value: number }) {
  const clamped = Math.min(Math.max(value, -2), 2);
  const angle = 180 - ((clamped + 2) / 4) * 180;
  const tip = point(angle, 62);
  // Bölgeler: olumsuz (-2 … -0.25), nötr (-0.25 … +0.25), olumlu (+0.25 … +2).
  const neutralLeft = 180 - (1.75 / 4) * 180;
  const neutralRight = 180 - (2.25 / 4) * 180;
  return (
    <svg viewBox="0 0 200 112" className="w-full max-w-[16rem]" aria-hidden="true">
      <path d={arc(180, neutralLeft, 80)} stroke={RED} strokeWidth="18" fill="none" />
      <path d={arc(neutralLeft, neutralRight, 80)} stroke={GRAY} strokeWidth="18" fill="none" />
      <path d={arc(neutralRight, 0, 80)} stroke={GREEN} strokeWidth="18" fill="none" />
      <line
        x1="100"
        y1="100"
        x2={tip.x.toFixed(2)}
        y2={tip.y.toFixed(2)}
        strokeWidth="5"
        strokeLinecap="round"
        className="stroke-black"
      />
      <circle cx="100" cy="100" r="8" className="fill-black" />
    </svg>
  );
}

function countsText(day: SentimentDay) {
  const total = day.positive + day.neutral + day.negative;
  return `${total} haber: ${day.positive} olumlu, ${day.neutral} nötr, ${day.negative} olumsuz`;
}

/** "2026-12-20" gününü Türkiye takvimiyle uzun tarihe çevirir. */
function dayDate(day: string) {
  return new Date(`${day}T12:00:00+03:00`);
}

/**
 * Şirket sayfasındaki "Haber havası" göstergesi: en son haber gününün ibresi
 * ve son iki haftanın günlük şeridi.
 */
export function SentimentGauge({
  companyName,
  days,
  today,
}: {
  companyName: string;
  days: SentimentDay[];
  /** Türkiye saatine göre bugünün anahtarı ("2026-12-20"). */
  today: string;
}) {
  const latest = days.at(-1);
  if (!latest) {
    return (
      <p className="text-gray-600">
        Son {SENTIMENT_DAYS} günde {companyName} hakkında puanlanmış haber yok. Yeni haberler
        geldikçe gösterge kendiliğinden dolacak.
      </p>
    );
  }

  const byDay = new Map(days.map((d) => [d.day, d]));
  const strip: { key: string; data: SentimentDay | undefined }[] = [];
  const end = dayDate(today);
  for (let i = SENTIMENT_DAYS - 1; i >= 0; i--) {
    const key = new Date(end.getTime() - i * 86_400_000).toISOString().slice(0, 10);
    strip.push({ key, data: byDay.get(key) });
  }
  const label = sentimentLabel(latest.average);
  const when = latest.day === today ? "Bugün" : formatLongDate(dayDate(latest.day));

  return (
    <div className="space-y-4 rounded-lg bg-gray-50 p-4 ring-1 ring-gray-200">
      <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-center">
        <Dial value={latest.average} />
        <div className="space-y-1 text-center sm:text-left">
          <p className="text-sm text-gray-600">{when}</p>
          <p className="text-2xl font-bold" style={{ color: toneColor(latest.average) }}>
            {label}
          </p>
          <p className="text-sm text-gray-700">
            Puan {latest.average > 0 ? "+" : ""}
            {latest.average.toFixed(1)} (−2 çok olumsuz, +2 çok olumlu)
          </p>
          <p className="text-sm text-gray-600">{countsText(latest)}</p>
        </div>
      </div>

      <div className="space-y-1">
        <p className="text-xs font-semibold text-gray-600">Son {SENTIMENT_DAYS} gün</p>
        <ol className="flex h-10 items-stretch gap-1">
          {strip.map(({ key, data }) => {
            const title = data
              ? `${formatLongDate(dayDate(key))}: ${sentimentLabel(data.average)} (${countsText(data)})`
              : `${formatLongDate(dayDate(key))}: haber yok`;
            return (
              <li
                key={key}
                title={title}
                aria-label={title}
                className={`flex-1 rounded ${data ? "" : "bg-gray-200"}`}
                style={
                  data
                    ? {
                        backgroundColor: toneColor(data.average),
                        opacity: 0.45 + Math.min(Math.abs(data.average), 2) * 0.275,
                      }
                    : undefined
                }
              />
            );
          })}
        </ol>
        <div className="flex justify-between text-xs text-gray-500">
          <span>{formatLongDate(dayDate(strip[0]!.key))}</span>
          <span>Bugün</span>
        </div>
      </div>

      <p className="text-xs text-gray-500">
        Her haberi yapay zekâ {companyName} açısından olumlu, nötr ya da olumsuz diye puanlar;
        gösterge o günün ortalamasıdır. Otomatik bir tahmindir, hata yapabilir. Yatırım tavsiyesi
        değildir.
      </p>
    </div>
  );
}
