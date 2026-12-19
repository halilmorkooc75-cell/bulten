/** Haber paylaşım bağlantıları: X, WhatsApp ve LinkedIn'in herkese açık paylaşım adresleri. */
export type ShareTarget = "x" | "whatsapp" | "linkedin";

export function shareLinks(url: string, title: string): Record<ShareTarget, string> {
  const u = encodeURIComponent(url);
  return {
    x: `https://x.com/intent/post?text=${encodeURIComponent(title)}&url=${u}`,
    whatsapp: `https://wa.me/?text=${encodeURIComponent(`${title} ${url}`)}`,
    linkedin: `https://www.linkedin.com/sharing/share-offsite/?url=${u}`,
  };
}
