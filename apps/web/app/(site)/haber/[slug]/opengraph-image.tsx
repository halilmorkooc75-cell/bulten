import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { formatDateTime } from "@/components/site/format";
import { getDb } from "@/lib/db";
import { getPublicStory } from "@/lib/site/stories";

// X, WhatsApp, LinkedIn ve Facebook'un önerdiği 1200×630 paylaşım görseli.
export const alt = "Bülten haberi";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const teal = "#006C68";

/** Başlık uzadıkça yazı küçülür; çok uzun başlık kelime sınırında kısaltılır. */
function fitTitle(title: string): { text: string; fontSize: number } {
  const max = 150;
  const text = title.length > max ? `${title.slice(0, max).replace(/\s+\S*$/, "")}…` : title;
  const fontSize = text.length > 110 ? 50 : text.length > 70 ? 58 : 68;
  return { text, fontSize };
}

async function assets() {
  const root = process.cwd();
  const [regular, bold, logo] = await Promise.all([
    readFile(join(root, "assets/fonts/DejaVuSans.ttf")),
    readFile(join(root, "assets/fonts/DejaVuSans-Bold.ttf")),
    readFile(join(root, "public/logo-yazi.svg")),
  ]);
  return { regular, bold, logo: `data:image/svg+xml;base64,${logo.toString("base64")}` };
}

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const [{ regular, bold, logo }, story] = await Promise.all([
    assets(),
    getPublicStory(getDb(), (await params).slug),
  ]);
  const summary = story?.summaries[0];
  const { text, fontSize } = fitTitle(summary?.title ?? "Yapay zekâ dünyasından haberler");
  const categories = (story?.storyTags ?? [])
    .filter(({ tag }) => tag.isCategory)
    .slice(0, 3)
    .map(({ tag }) => tag.name);

  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        background: "#ffffff",
        fontFamily: "DejaVu",
      }}
    >
      <div style={{ width: 24, height: "100%", background: teal }} />
      <div
        style={{
          flex: 1,
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "56px 72px 52px 64px",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          {/* Logo oranı 3575×929. */}
          <img src={logo} width={231} height={60} alt="" />
          {summary?.marketMoving && (
            <div
              style={{
                display: "flex",
                background: "#dc2626",
                color: "#ffffff",
                fontSize: 26,
                fontWeight: 700,
                padding: "8px 20px",
                borderRadius: 999,
              }}
            >
              Çok önemli
            </div>
          )}
        </div>
        <div
          style={{
            display: "flex",
            fontSize,
            fontWeight: 700,
            lineHeight: 1.2,
            color: summary?.marketMoving ? "#b91c1c" : "#111827",
            letterSpacing: -1,
          }}
        >
          {text}
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 16, fontSize: 26 }}>
          {categories.map((name) => (
            <div
              key={name}
              style={{
                display: "flex",
                background: "#e6f2f1",
                color: teal,
                padding: "6px 18px",
                borderRadius: 999,
              }}
            >
              {name}
            </div>
          ))}
          {story?.publishedAt && (
            <div style={{ display: "flex", color: "#6b7280" }}>
              {formatDateTime(story.publishedAt)}
            </div>
          )}
        </div>
      </div>
    </div>,
    {
      ...size,
      fonts: [
        { name: "DejaVu", data: regular, weight: 400, style: "normal" },
        { name: "DejaVu", data: bold, weight: 700, style: "normal" },
      ],
    },
  );
}
