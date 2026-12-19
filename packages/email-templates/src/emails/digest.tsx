/** @jsxRuntime automatic */
// Worker (tsx/esbuild) paket dışındaki tsconfig ayarını görmez; JSX dönüşümü burada sabitlenir.
import { Heading, Link, Section, Text } from "@react-email/components";
import { brand } from "../brand";
import { EmailLayout } from "./layout";
import { StoryBlock, type IssueEmailStory } from "./weekly-issue";

/** Haftalık raporda bir şirketin hisse hareketi. */
export interface DigestStockMove {
  name: string;
  ticker: string;
  /** Son kapanış fiyatı. */
  close: number;
  currency: string;
  /** Bir hafta önceki kapanışa göre yüzde değişim. */
  changePercent: number;
  /** Sitedeki şirket sayfası. */
  url: string;
}

/** Haftalık raporda haberlerden çıkarılan yeni model duyurusu. */
export interface DigestModelLaunch {
  title: string;
  url: string;
}

export interface DigestEmailProps {
  kind: "daily" | "weekly";
  siteUrl: string;
  title: string;
  /** Başlığın altındaki tarih satırı (ör. "19 Aralık 2026, Cumartesi"). */
  dateLabel: string;
  /** Haftalık raporun giriş yazısı; günlük özette yok. */
  intro?: string | null;
  stories: IssueEmailStory[];
  stocks?: DigestStockMove[];
  models?: DigestModelLaunch[];
  calendarUrl?: string;
  /** Günün sesli bülteni hazırsa dinleme sayfası. */
  podcastUrl?: string | null;
  unsubscribeUrl: string;
  preferencesUrl: string;
}

const muted = { color: brand.colors.muted };
const sectionTitle = {
  color: "#000000",
  fontSize: 18,
  fontWeight: 700,
  lineHeight: "24px",
  margin: "28px 0 8px",
};
const cell = {
  borderBottom: `1px solid ${brand.colors.border}`,
  fontSize: 14,
  padding: "6px 4px",
};

function formatPrice(value: number, currency: string): string {
  const number = value.toLocaleString("tr-TR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return currency === "USD" ? `$${number}` : `${number} ${currency}`;
}

function formatChange(value: number): string {
  const sign = value > 0 ? "+" : value < 0 ? "−" : "";
  return `${sign}%${Math.abs(value).toLocaleString("tr-TR", {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  })}`;
}

/** Günlük özet ve haftalık AI raporu e-postası. */
export function DigestEmail({
  kind,
  siteUrl,
  title,
  dateLabel,
  intro,
  stories,
  stocks = [],
  models = [],
  calendarUrl,
  podcastUrl,
  unsubscribeUrl,
  preferencesUrl,
}: DigestEmailProps) {
  const what = kind === "daily" ? "günlük özet" : "haftalık AI raporu";
  return (
    <EmailLayout
      preview={intro?.split("\n")[0]?.slice(0, 140) ?? stories[0]?.title ?? title}
      siteUrl={siteUrl}
      footer={
        <>
          Bu e-postayı {brand.name} {what} aboneliğiniz için aldınız.{" "}
          <Link href={preferencesUrl} style={muted}>
            Tercihleri değiştir
          </Link>{" "}
          ·{" "}
          <Link href={unsubscribeUrl} style={muted}>
            Abonelikten çık
          </Link>
          <br />
          Bu e-postadaki hiçbir bilgi yatırım tavsiyesi değildir.
        </>
      }
    >
      <Text style={{ ...muted, fontSize: 13, margin: 0 }}>{dateLabel}</Text>
      <Heading
        as="h1"
        style={{
          color: "#000000",
          fontSize: 26,
          fontWeight: 700,
          lineHeight: "32px",
          margin: "4px 0 12px",
        }}
      >
        {title}
      </Heading>
      {intro?.split(/\n{2,}/).map((paragraph, i) => (
        <Text key={i} style={{ color: brand.colors.text, fontSize: 16, lineHeight: "26px" }}>
          {paragraph}
        </Text>
      ))}
      {kind === "daily" && (
        <Text style={{ ...muted, fontSize: 14, margin: 0 }}>
          Son 24 saatin en önemli {stories.length} haberi.
        </Text>
      )}
      {kind === "daily" && podcastUrl && (
        <Text style={{ fontSize: 15, margin: "8px 0 0" }}>
          <Link href={podcastUrl} style={{ color: brand.colors.accent, fontWeight: 600 }}>
            🎧 Bu haberleri sesli dinleyin
          </Link>
        </Text>
      )}

      {kind === "weekly" && stocks.length > 0 && (
        <Section>
          <Heading as="h2" style={sectionTitle}>
            Hisse hareketleri (haftalık)
          </Heading>
          <table
            width="100%"
            cellPadding={0}
            cellSpacing={0}
            style={{ borderCollapse: "collapse" }}
          >
            <thead>
              <tr>
                <th align="left" style={{ ...cell, ...muted, fontWeight: 600 }}>
                  Şirket
                </th>
                <th align="right" style={{ ...cell, ...muted, fontWeight: 600 }}>
                  Kapanış
                </th>
                <th align="right" style={{ ...cell, ...muted, fontWeight: 600 }}>
                  Hafta
                </th>
              </tr>
            </thead>
            <tbody>
              {stocks.map((stock) => (
                <tr key={stock.ticker}>
                  <td style={cell}>
                    <Link href={stock.url} style={{ color: brand.colors.text, fontWeight: 600 }}>
                      {stock.name}
                    </Link>{" "}
                    <span style={muted}>{stock.ticker}</span>
                  </td>
                  <td align="right" style={cell}>
                    {formatPrice(stock.close, stock.currency)}
                  </td>
                  <td
                    align="right"
                    style={{
                      ...cell,
                      color:
                        stock.changePercent > 0
                          ? "#15803d"
                          : stock.changePercent < 0
                            ? "#b91c1c"
                            : brand.colors.text,
                      fontWeight: 700,
                    }}
                  >
                    {formatChange(stock.changePercent)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <Text style={{ ...muted, fontSize: 12, margin: "6px 0 0" }}>
            Son kapanış ile bir hafta önceki kapanış karşılaştırılmıştır.
          </Text>
        </Section>
      )}

      {kind === "weekly" && (models.length > 0 || calendarUrl) && (
        <Section>
          <Heading as="h2" style={sectionTitle}>
            Yeni modeller
          </Heading>
          {models.length === 0 ? (
            <Text style={{ color: brand.colors.text, fontSize: 15, margin: "0 0 8px" }}>
              Bu hafta haberlerde büyük bir model duyurusu yoktu.
            </Text>
          ) : (
            models.map((model) => (
              <Text
                key={model.url}
                style={{
                  color: brand.colors.text,
                  fontSize: 15,
                  lineHeight: "22px",
                  margin: "0 0 6px",
                }}
              >
                •{" "}
                <Link href={model.url} style={{ color: brand.colors.accent }}>
                  {model.title}
                </Link>
              </Text>
            ))
          )}
          {calendarUrl && (
            <Text style={{ fontSize: 14, margin: "8px 0 0" }}>
              <Link href={calendarUrl} style={{ color: brand.colors.accent, fontWeight: 600 }}>
                Model çıkış takvimi →
              </Link>
            </Text>
          )}
        </Section>
      )}

      {kind === "weekly" && stories.length > 0 && (
        <Heading as="h2" style={{ ...sectionTitle, marginBottom: 0 }}>
          Haftanın öne çıkan haberleri
        </Heading>
      )}
      {stories.map((story, i) => (
        <StoryBlock key={story.url} story={story} first={i === 0} />
      ))}
    </EmailLayout>
  );
}
