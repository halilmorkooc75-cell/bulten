import { getDb } from "@/lib/db";
import { getPodcastAudio } from "@/lib/site/podcast";

export const dynamic = "force-dynamic";

/**
 * Sesli bülten MP3'ü. Tarayıcılar ve podcast uygulamaları ileri/geri sarmak
 * için dosyanın parçalarını ister (Range); iPhone bunu zorunlu tutar.
 */
export async function GET(request: Request, { params }: { params: Promise<{ file: string }> }) {
  const { file } = await params;
  const match = /^(\d{4}-\d{2}-\d{2})\.mp3$/.exec(file);
  if (!match) return new Response("Bulunamadı", { status: 404 });
  const episode = await getPodcastAudio(getDb(), match[1]!);
  if (!episode) return new Response("Bulunamadı", { status: 404 });

  const { audio, mimeType } = episode;
  const total = audio.length;
  const headers: Record<string, string> = {
    "Content-Type": mimeType,
    "Accept-Ranges": "bytes",
    // Bir günün bölümü değişmez: tarayıcıda ve Vercel'in önbelleğinde uzun süre tutulur.
    "Cache-Control": "public, max-age=86400, s-maxage=2592000, immutable",
    "Content-Disposition": `inline; filename="bulten-${match[1]}.mp3"`,
  };

  const range = /^bytes=(\d*)-(\d*)$/.exec(request.headers.get("range") ?? "");
  if (range && (range[1] || range[2])) {
    let start = range[1] ? Number(range[1]) : total - Number(range[2]);
    let end = range[1] && range[2] ? Number(range[2]) : total - 1;
    start = Math.max(0, start);
    end = Math.min(end, total - 1);
    if (start > end || start >= total) {
      return new Response(null, {
        status: 416,
        headers: { ...headers, "Content-Range": `bytes */${total}` },
      });
    }
    return new Response(new Uint8Array(audio.subarray(start, end + 1)), {
      status: 206,
      headers: {
        ...headers,
        "Content-Range": `bytes ${start}-${end}/${total}`,
        "Content-Length": String(end - start + 1),
      },
    });
  }
  return new Response(new Uint8Array(audio), {
    headers: { ...headers, "Content-Length": String(total) },
  });
}
