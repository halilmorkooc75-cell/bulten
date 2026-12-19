import type { NextConfig } from "next";

// Yerelde tek bir kök .env dosyası kullanılır; zaten tanımlı değişkenler ezilmez.
try {
  process.loadEnvFile("../../.env");
} catch {
  // Dosya yoksa (CI, üretim) ortam değişkenleri doğrudan gelir.
}

const nextConfig: NextConfig = {
  // Paylaşılan paketler TypeScript kaynağı olarak gelir; Next onları derler.
  transpilePackages: ["@bulten/config", "@bulten/database", "@bulten/email-templates"],
  // postgres.js sunucu tarafında Node modülü olarak kalsın.
  serverExternalPackages: ["postgres"],
  // Bilanço PDF'lerinde Türkçe karakterler için gömülen yazı tipleri.
  outputFileTracingIncludes: {
    "/sirketler/[slug]/rapor/[accession]": ["./assets/fonts/*.ttf"],
    // Haber paylaşım görseli: Türkçe harfler için yazı tipi + logo.
    "/haber/**": ["./assets/fonts/*.ttf", "./public/logo-yazi.svg"],
  },
};

export default nextConfig;
