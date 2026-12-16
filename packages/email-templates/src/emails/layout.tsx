/** @jsxRuntime automatic */
// Worker (tsx/esbuild) paket dışındaki tsconfig ayarını görmez; JSX dönüşümü burada sabitlenir.
import {
  Body,
  Container,
  Head,
  Hr,
  Html,
  Link,
  Preview,
  Section,
  Text,
} from "@react-email/components";
import type { ReactNode } from "react";
import { brand } from "../brand";

const font =
  '"Google Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif';

export function EmailLayout({
  preview,
  siteUrl,
  footer,
  children,
}: {
  preview: string;
  siteUrl: string;
  footer?: ReactNode;
  children: ReactNode;
}) {
  return (
    <Html lang="tr">
      <Head />
      <Preview>{preview}</Preview>
      <Body style={{ backgroundColor: brand.colors.panel, fontFamily: font, margin: 0 }}>
        <Container
          style={{
            backgroundColor: brand.colors.background,
            maxWidth: 600,
            margin: "24px auto",
            padding: "32px 28px",
            border: `1px solid ${brand.colors.border}`,
            borderRadius: 8,
          }}
        >
          <Link
            href={siteUrl}
            style={{
              color: brand.colors.text,
              fontSize: 22,
              fontWeight: 700,
              textDecoration: "none",
            }}
          >
            {brand.name}
          </Link>
          <Section style={{ marginTop: 16 }}>{children}</Section>
          <Hr style={{ borderColor: brand.colors.border, margin: "32px 0 16px" }} />
          <Text style={{ color: brand.colors.muted, fontSize: 12, lineHeight: "18px", margin: 0 }}>
            {footer}
          </Text>
        </Container>
      </Body>
    </Html>
  );
}
