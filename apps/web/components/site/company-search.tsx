"use client";

import { useRef, useState } from "react";
import type { AskAnswer } from "@/lib/site/ask-company-core";
import { QUESTION_MAX, QUESTION_MIN } from "@/lib/site/ask-company-core";

type State =
  | { kind: "idle" }
  | { kind: "loading"; question: string }
  | { kind: "answer"; question: string; answer: AskAnswer }
  | { kind: "error"; message: string };

/** **kalın** işaretlerini <strong>'a çevirir; başka biçimlendirme yorumlanmaz. */
function Inline({ text }: { text: string }) {
  const pieces = text.split(/\*\*(.+?)\*\*/g);
  return <>{pieces.map((piece, i) => (i % 2 === 1 ? <strong key={i}>{piece}</strong> : piece))}</>;
}

/** Modelin düz metin / basit madde listesi yanıtını paragraflara ve listelere böler. */
function AnswerText({ text }: { text: string }) {
  const blocks: React.ReactNode[] = [];
  let bullets: string[] = [];
  const flush = () => {
    if (bullets.length === 0) return;
    blocks.push(
      <ul key={blocks.length} className="list-disc space-y-1 pl-5">
        {bullets.map((item, i) => (
          <li key={i}>
            <Inline text={item} />
          </li>
        ))}
      </ul>,
    );
    bullets = [];
  };
  for (const raw of text.split("\n")) {
    const line = raw.trim();
    const bullet = /^([*\-•]|\d+\.)\s+(.*)$/.exec(line);
    if (bullet) {
      bullets.push(bullet[2]!);
      continue;
    }
    flush();
    if (!line) continue;
    const heading = /^#+\s+(.*)$/.exec(line);
    blocks.push(
      <p key={blocks.length} className={heading ? "font-semibold" : undefined}>
        <Inline text={heading ? heading[1]! : line} />
      </p>,
    );
  }
  flush();
  return <div className="space-y-2 text-gray-800">{blocks}</div>;
}

/**
 * Şirket sayfasındaki arama kutusu. "Haberlerde ara" sitedeki haberleri
 * (sayfa yeniden yüklenerek) listeler; "Yapay zekâya sor" soruyu internet
 * haberleriyle (Hacker News, Vikipedi) yapay zekâya gönderir ve yanıtı kaynaklarıyla gösterir.
 */
export function CompanySearch({
  slug,
  companyName,
  initialQuery,
  children,
}: {
  slug: string;
  companyName: string;
  initialQuery: string;
  /** Sunucuda hazırlanan haber sonuçları. */
  children?: React.ReactNode;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [state, setState] = useState<State>({ kind: "idle" });

  async function ask() {
    const question = inputRef.current?.value.trim() ?? "";
    if (question.length < QUESTION_MIN) {
      setState({
        kind: "error",
        message: `Lütfen en az ${QUESTION_MIN} karakterlik bir soru yazın.`,
      });
      inputRef.current?.focus();
      return;
    }
    setState({ kind: "loading", question });
    try {
      const response = await fetch(`/api/sirket-sor/${slug}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ soru: question }),
      });
      const data = (await response.json().catch(() => ({}))) as {
        answer?: AskAnswer;
        message?: string;
      };
      if (!response.ok || !data.answer) {
        setState({ kind: "error", message: data.message ?? "Yanıt alınamadı; yeniden deneyin." });
        return;
      }
      setState({ kind: "answer", question, answer: data.answer });
    } catch {
      setState({ kind: "error", message: "Bağlantı kurulamadı; yeniden deneyin." });
    }
  }

  return (
    <div
      id="arama"
      className="scroll-mt-6 space-y-4 rounded-lg bg-gray-50 p-4 ring-1 ring-gray-200"
    >
      <form action={`/sirketler/${slug}#arama`} role="search" className="space-y-2">
        <label htmlFor="sirket-ara" className="block font-semibold text-black">
          {companyName} hakkında ara ya da sor
        </label>
        <div className="flex flex-col gap-2 sm:flex-row">
          <input
            ref={inputRef}
            id="sirket-ara"
            type="search"
            name="ara"
            defaultValue={initialQuery}
            maxLength={QUESTION_MAX}
            placeholder={`ör. ${companyName} davası, yeni çip, ortaklık`}
            className="min-w-0 flex-1 rounded-md border border-gray-300 bg-white px-3 py-2"
          />
          <div className="flex gap-2">
            <button className="flex-1 rounded-md bg-gray-900 px-4 py-2 text-sm font-medium text-white sm:flex-none">
              Haberlerde ara
            </button>
            <button
              type="button"
              onClick={ask}
              disabled={state.kind === "loading"}
              className="flex-1 rounded-md bg-teal-700 px-4 py-2 text-sm font-medium text-white disabled:opacity-60 sm:flex-none dark:bg-teal-300 dark:text-black"
            >
              {state.kind === "loading" ? "Aranıyor…" : "Yapay zekâya sor"}
            </button>
          </div>
        </div>
        <p className="text-xs text-gray-500">
          &quot;Haberlerde ara&quot; sitemizdeki haberleri listeler. Aradığınız sitede yoksa
          &quot;Yapay zekâya sor&quot; soruyu internetteki son 12 ayın haberlerinde araştırıp
          kaynaklarıyla yanıtlar. Sorunuza kişisel bilgi yazmayın.
        </p>
      </form>

      {state.kind === "loading" && (
        <p className="text-sm text-gray-600" role="status">
          &quot;{state.question}&quot; internette araştırılıyor; bu 10–20 saniye sürebilir…
        </p>
      )}
      {state.kind === "error" && (
        <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-800" role="alert">
          {state.message}
        </p>
      )}
      {state.kind === "answer" && (
        <section
          aria-label="Yapay zekâ yanıtı"
          className="space-y-3 rounded-lg border border-teal-300 bg-teal-50 p-4"
        >
          <h3 className="text-sm font-semibold uppercase tracking-wide text-teal-900">
            Yapay zekâ yanıtı
            <span className="block font-normal normal-case tracking-normal">
              &quot;{state.question}&quot;
            </span>
          </h3>
          {state.answer.grounded === false && (
            <p className="rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-900">
              Bu soru için internette güncel haber bulunamadı; yanıt yapay zekânın kendi bilgisine
              dayanıyor ve en son gelişmeleri içermeyebilir.
            </p>
          )}
          <AnswerText text={state.answer.text} />
          {state.answer.sources.length > 0 && (
            <div className="text-sm">
              <h4 className="font-semibold text-gray-700">Kaynak haberler</h4>
              <ol className="mt-1 list-decimal space-y-0.5 pl-5">
                {state.answer.sources.map((source) => (
                  <li key={source.url}>
                    <a
                      href={source.url}
                      target="_blank"
                      rel="noopener noreferrer nofollow"
                      className="text-blue-700 hover:underline"
                    >
                      {source.title}
                    </a>
                    <span className="text-gray-500">
                      {" "}
                      · {source.domain}
                      {source.date &&
                        ` · ${new Date(`${source.date}T00:00:00Z`).toLocaleDateString("tr-TR", { timeZone: "UTC" })}`}
                    </span>
                  </li>
                ))}
              </ol>
            </div>
          )}
          <p className="text-xs text-teal-900">
            Bu yanıtı yapay zekâ (Google Gemini) otomatik üretti; editörlerimiz denetlemedi ve hata
            içerebilir. Önemli bilgileri kaynaklardan doğrulayın. Yatırım tavsiyesi değildir.
          </p>
        </section>
      )}

      {children}
    </div>
  );
}
