/** @jsxRuntime automatic */
// Worker (tsx/esbuild) paket dışındaki tsconfig ayarını görmez; JSX dönüşümü burada sabitlenir.
import { Heading, Link, Text } from "@react-email/components";
import { brand } from "../brand";
import { EmailLayout } from "./layout";
import { StoryBlock, type IssueEmailStory } from "./weekly-issue";

export interface InstantAlertEmailProps {
  siteUrl: string;
  stories: IssueEmailStory[];
  /** Abonenin seçtiği konular; boşsa "tüm haberler". */
  topics: string[];
  preferencesUrl: string;
  unsubscribeUrl: string;
}

const muted = { color: brand.colors.muted };

export function InstantAlertEmail({
  siteUrl,
  stories,
  topics,
  preferencesUrl,
  unsubscribeUrl,
}: InstantAlertEmailProps) {
  const heading = stories.length === 1 ? "Yeni haber" : `${stories.length} yeni haber`;
  return (
    <EmailLayout
      preview={stories[0]?.title ?? heading}
      siteUrl={siteUrl}
      footer={
        <>
          Bu e-postayı {brand.name} anlık haber aboneliğiniz için aldınız
          {topics.length > 0 ? ` (konular: ${topics.join(", ")})` : ""}.{" "}
          <Link href={preferencesUrl} style={muted}>
            Konuları değiştir
          </Link>{" "}
          ·{" "}
          <Link href={unsubscribeUrl} style={muted}>
            Abonelikten çık
          </Link>
        </>
      }
    >
      <Heading
        as="h1"
        style={{ color: "#000000", fontSize: 22, fontWeight: 700, margin: "4px 0 8px" }}
      >
        {heading}
      </Heading>
      <Text style={{ ...muted, fontSize: 14, margin: 0 }}>
        {topics.length > 0
          ? "Seçtiğiniz konulara uyan yeni yayınlanan haberler."
          : "Sitede yeni yayınlanan haberler."}
      </Text>
      {stories.map((story, i) => (
        <StoryBlock key={story.url} story={story} first={i === 0} />
      ))}
    </EmailLayout>
  );
}
