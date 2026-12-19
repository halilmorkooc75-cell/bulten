import { splitGlossary } from "@/lib/site/glossary";

/**
 * Metindeki sözlük terimlerinin altını noktalı çizer; üstüne gelince (telefonda
 * dokununca) kısa açıklama ve sözlük bağlantısı çıkar. JavaScript gerektirmez:
 * açılır not CSS'teki :hover / :focus-within ile görünür.
 *
 * Açılır not her zaman iki dilde yazılır ve translate="no" taşır; sitedeki
 * TR/EN düğmesi html lang'ı değiştirdiğinde doğru dil CSS ile gösterilir.
 */
export function GlossaryText({ text, lang = "tr" }: { text: string; lang?: "tr" | "en" }) {
  const pieces = splitGlossary(text, lang);
  return (
    <>
      {pieces.map((piece, i) =>
        typeof piece === "string" ? (
          piece
        ) : (
          <span key={i} className="glossary-term" tabIndex={0}>
            {piece.text}
            <span role="tooltip" translate="no" className="glossary-tip">
              <strong className="copy-tr">{piece.entry.term.tr}: </strong>
              <strong className="copy-en">{piece.entry.term.en}: </strong>
              <span className="copy-tr">{piece.entry.short.tr} </span>
              <span className="copy-en">{piece.entry.short.en} </span>
              <a href={`/sozluk#${piece.entry.slug}`} className="glossary-link">
                <span className="copy-tr">Sözlükte aç →</span>
                <span className="copy-en">Open in glossary →</span>
              </a>
            </span>
          </span>
        ),
      )}
    </>
  );
}
