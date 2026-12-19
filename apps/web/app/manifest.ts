import type { MetadataRoute } from "next";
import { brand } from "@bulten/email-templates";

/**
 * Siteyi telefona ve bilgisayara uygulama gibi kurulabilir yapar (PWA).
 * Ana ekranda "B." ikonu görünür, site tarayıcı çubuğu olmadan açılır.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: `${brand.name}: yapay zekâ haberleri`,
    short_name: brand.name,
    description: brand.tagline,
    lang: "tr",
    dir: "ltr",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#F6FAF9",
    theme_color: "#006C68",
    categories: ["news", "business", "finance"],
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      {
        src: "/icon-maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
    shortcuts: [
      { name: "Haberler", url: "/", icons: [{ src: "/icon-192.png", sizes: "192x192" }] },
      { name: "Takvim", url: "/takvim", icons: [{ src: "/icon-192.png", sizes: "192x192" }] },
      {
        name: "AI şirketleri",
        url: "/sirketler",
        icons: [{ src: "/icon-192.png", sizes: "192x192" }],
      },
    ],
  };
}
