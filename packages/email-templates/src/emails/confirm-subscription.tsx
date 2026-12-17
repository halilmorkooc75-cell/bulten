/** @jsxRuntime automatic */
// Worker (tsx/esbuild) paket dışındaki tsconfig ayarını görmez; JSX dönüşümü burada sabitlenir.
import { Button, Heading, Text } from "@react-email/components";
import { brand } from "../brand";
import { EmailLayout } from "./layout";

export interface ConfirmSubscriptionEmailProps {
  siteUrl: string;
  confirmUrl: string;
}

export function ConfirmSubscriptionEmail({ siteUrl, confirmUrl }: ConfirmSubscriptionEmailProps) {
  return (
    <EmailLayout
      preview="Aboneliğinizi onaylamak için tek bir adım kaldı."
      siteUrl={siteUrl}
      footer="Bu isteği siz yapmadıysanız hiçbir şey yapmanız gerekmez; onaylamadığınız sürece size bülten gönderilmez."
    >
      <Heading as="h1" style={{ color: brand.colors.text, fontSize: 22 }}>
        Aboneliğinizi onaylayın
      </Heading>
      <Text style={{ color: brand.colors.text, fontSize: 16, lineHeight: "26px" }}>
        {brand.name} yapay zekâ haberleri e-posta aboneliğinizi başlatmak için aşağıdaki düğmeye
        tıklayın. Bağlantı 48 saat geçerlidir.
      </Text>
      <Button
        href={confirmUrl}
        style={{
          backgroundColor: brand.colors.accent,
          borderRadius: 6,
          color: "#ffffff",
          fontSize: 15,
          fontWeight: 600,
          padding: "12px 20px",
        }}
      >
        Aboneliği onayla
      </Button>
      <Text style={{ color: brand.colors.muted, fontSize: 13, lineHeight: "20px", marginTop: 24 }}>
        Düğme çalışmazsa bu adresi tarayıcınıza yapıştırın: {confirmUrl}
      </Text>
    </EmailLayout>
  );
}
