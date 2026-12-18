import { permanentRedirect } from "next/navigation";

/** Eski adres: aydınlatma metni /kvkk'ya taşındı; eski bağlantılar kırılmasın. */
export default function PrivacyPage() {
  permanentRedirect("/kvkk");
}
