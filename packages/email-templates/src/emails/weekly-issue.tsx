/** @jsxRuntime automatic */
// Worker (tsx/esbuild) paket dışındaki tsconfig ayarını görmez; JSX dönüşümü burada sabitlenir.
import { Heading, Link, Section, Text } from "@react-email/components";
import { brand } from "../brand";
import { EmailLayout } from "./layout";

export interface IssueEmailStory {
  title: string;
  whatHappened: string;
  whyItMatters: string;
  /** Sitedeki haber sayfası. */
  url: string;
  /** Özgün kaynağın adresi. */
  sourceUrl: string;
  /** Kaynağın adı (ör. "TechCrunch AI"); yoksa alan adı gösterilir. */
  sourceName?: string;
}

export interface WeeklyIssueEmailProps {
  siteUrl: string;
  issue: { number: number; title: string; intro: string | null; url: string };
  stories: IssueEmailStory[];
  unsubscribeUrl: string;
  /** Haftalık/anlık seçimi ve konu filtresi sayfası. */
  preferencesUrl: string;
}

const muted = { color: brand.colors.muted };

function host(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

/** Tek haber kartı: başlık, "Ne oldu?", "Neden önemli?" ve kaynak. */
export function StoryBlock({ story, first }: { story: IssueEmailStory; first: boolean }) {
  return (
    <Section
      style={{
        borderTop: `1px solid ${brand.colors.border}`,
        marginTop: first ? 24 : 0,
        paddingTop: 8,
      }}
    >
      <Heading
        as="h2"
        style={{ fontSize: 18, fontWeight: 700, lineHeight: "24px", margin: "16px 0 8px" }}
      >
        <Link href={story.url} style={{ color: "#000000", textDecoration: "none" }}>
          {story.title}
        </Link>
      </Heading>
      <Text
        style={{
          color: brand.colors.text,
          fontSize: 15,
          lineHeight: "24px",
          margin: "0 0 8px",
        }}
      >
        <strong>Ne oldu?</strong> {story.whatHappened}
      </Text>
      <Text
        style={{
          color: brand.colors.text,
          fontSize: 15,
          lineHeight: "24px",
          margin: "0 0 8px",
        }}
      >
        <strong>Neden önemli?</strong> {story.whyItMatters}
      </Text>
      <Text
        style={{
          backgroundColor: "#eff6ff",
          borderRadius: 6,
          color: brand.colors.text,
          fontSize: 14,
          lineHeight: "20px",
          margin: "0 0 16px",
          padding: "6px 10px",
        }}
      >
        <strong>Kaynak:</strong>{" "}
        <Link
          href={story.sourceUrl}
          style={{ color: brand.colors.accent, fontWeight: 600, textDecoration: "underline" }}
        >
          {story.sourceName && story.sourceName !== host(story.sourceUrl)
            ? `${story.sourceName} (${host(story.sourceUrl)})`
            : host(story.sourceUrl)}{" "}
          →
        </Link>
      </Text>
    </Section>
  );
}

export function WeeklyIssueEmail({
  siteUrl,
  issue,
  stories,
  unsubscribeUrl,
  preferencesUrl,
}: WeeklyIssueEmailProps) {
  const preview = issue.intro?.split("\n")[0]?.slice(0, 140) ?? stories[0]?.title ?? issue.title;
  return (
    <EmailLayout
      preview={preview}
      siteUrl={siteUrl}
      footer={
        <>
          Bu e-postayı {brand.name} haftalık bültenine abone olduğunuz için aldınız.{" "}
          <Link href={issue.url} style={muted}>
            Tarayıcıda görüntüle
          </Link>{" "}
          ·{" "}
          <Link href={preferencesUrl} style={muted}>
            Tercihleri değiştir
          </Link>{" "}
          ·{" "}
          <Link href={unsubscribeUrl} style={muted}>
            Abonelikten çık
          </Link>
        </>
      }
    >
      <Text style={{ ...muted, fontSize: 13, margin: 0 }}>Sayı {issue.number}</Text>
      <Heading
        as="h1"
        style={{
          color: "#000000",
          fontSize: 26,
          fontWeight: 700,
          lineHeight: "32px",
          margin: "4px 0 16px",
        }}
      >
        {issue.title}
      </Heading>
      {issue.intro?.split(/\n{2,}/).map((paragraph, i) => (
        <Text key={i} style={{ color: brand.colors.text, fontSize: 16, lineHeight: "26px" }}>
          {paragraph}
        </Text>
      ))}
      {stories.map((story, i) => (
        <StoryBlock key={story.url} story={story} first={i === 0} />
      ))}
    </EmailLayout>
  );
}
