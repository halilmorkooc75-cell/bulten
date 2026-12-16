const TRACKING_PARAMS = [
  /^utm_/i,
  /^fbclid$/i,
  /^gclid$/i,
  /^mc_(cid|eid)$/i,
  /^ref(_src|_url)?$/i,
  /^source$/i,
  /^__s$/i,
];

/**
 * Aynı sayfanın farklı yazılışlarını tek biçime indirir: takip parametreleri,
 * "www.", parça (#) ve sondaki "/" atılır; arXiv'in abs/pdf/sürüm varyantları birleşir.
 */
export function canonicalizeUrl(input: string): string {
  const url = new URL(input.trim());
  url.protocol = "https:";
  url.hostname = url.hostname.toLowerCase().replace(/^www\./, "");
  url.hash = "";
  if (url.port === "443" || url.port === "80") url.port = "";

  if (url.hostname === "arxiv.org" || url.hostname === "export.arxiv.org") {
    const id = url.pathname.match(/^\/(?:abs|pdf|html)\/([^/]+?)(?:v\d+)?(?:\.pdf)?\/?$/)?.[1];
    if (id) return `https://arxiv.org/abs/${id}`;
  }

  const kept = [...url.searchParams.entries()]
    .filter(([key]) => !TRACKING_PARAMS.some((pattern) => pattern.test(key)))
    .sort(([a], [b]) => a.localeCompare(b));
  url.search = new URLSearchParams(kept).toString();

  if (url.pathname.length > 1) url.pathname = url.pathname.replace(/\/+$/, "");
  return url.toString();
}

const ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
};

/** HTML etiketlerini ve fazla boşlukları temizler, LLM'e gidecek metni sınırlar. */
export function cleanText(input: string | undefined, maxLength = 4000): string | undefined {
  if (!input) return undefined;
  const text = input
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&(#\d+|#x[\da-f]+|[a-z]+);/gi, (entity, code: string) => {
      if (code.startsWith("#x")) return String.fromCodePoint(parseInt(code.slice(2), 16));
      if (code.startsWith("#")) return String.fromCodePoint(parseInt(code.slice(1), 10));
      return ENTITIES[code.toLowerCase()] ?? entity;
    })
    .replace(/\s+/g, " ")
    .trim();
  if (!text) return undefined;
  return text.length > maxLength ? `${text.slice(0, maxLength - 1)}…` : text;
}

const TURKISH_MAP: Record<string, string> = { ç: "c", ğ: "g", ı: "i", ö: "o", ş: "s", ü: "u" };

/** URL'de kullanılacak kısa, okunur kimlik: "openai-yeni-model-duyurdu-3f2a9c". */
export function slugify(title: string, suffix: string): string {
  const base = title
    .toLocaleLowerCase("tr")
    .replace(/[çğıöşü]/g, (ch) => TURKISH_MAP[ch] ?? ch)
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60)
    .replace(/-+$/, "");
  return base ? `${base}-${suffix}` : suffix;
}
