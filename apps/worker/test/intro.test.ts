import { randomInt, randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type Anthropic from "@anthropic-ai/sdk";
import { createDatabase, schema, type DatabaseConnection } from "@bulten/database";
import { runMigrations } from "@bulten/database/migrate";
import {
  buildIntroPrompt,
  ClaudeIntroWriter,
  type IntroInput,
  type IntroWriter,
} from "../src/ai/intro";
import { SummaryRejectedError } from "../src/ai/types";
import { writeIssueIntro } from "../src/pipeline/intro";

class FakeIntroWriter implements IntroWriter {
  calls: IntroInput[] = [];
  async write(input: IntroInput) {
    this.calls.push(input);
    return {
      text: "Bu hafta açık modeller öne çıktı.",
      model: "claude-sonnet-5-5",
      usage: { inputTokens: 2000, outputTokens: 300 },
    };
  }
}

function fakeClient(response: unknown) {
  const calls: unknown[] = [];
  const client = {
    beta: {
      messages: {
        create: async (params: unknown) => {
          calls.push(params);
          return response;
        },
      },
    },
  } as unknown as Anthropic;
  return { client, calls };
}

describe("ClaudeIntroWriter", () => {
  const input: IntroInput = {
    issueTitle: "Bülten #7",
    stories: [{ title: "Model X", whatHappened: "Çıktı.", whyItMatters: "Hızlı." }],
  };

  it("Sonnet'i sunucu tarafı yedekle çağırır ve metni döndürür", async () => {
    const { client, calls } = fakeClient({
      model: "claude-sonnet-5-5",
      stop_reason: "end_turn",
      content: [{ type: "text", text: "  Giriş metni.  " }],
      usage: { input_tokens: 100, output_tokens: 20 },
    });
    const result = await new ClaudeIntroWriter(client, "claude-sonnet-5-5").write(input);
    expect(result).toEqual({
      text: "Giriş metni.",
      model: "claude-sonnet-5-5",
      usage: { inputTokens: 100, outputTokens: 20 },
    });
    expect(calls[0]).toMatchObject({
      model: "claude-sonnet-5-5",
      fallbacks: "default",
      betas: ["server-side-fallback-2026-07-01"],
    });
    expect(buildIntroPrompt(input)).toContain("<baslik>Model X</baslik>");
  });

  it("ret durumunu hata olarak bildirir", async () => {
    const { client } = fakeClient({
      model: "claude-sonnet-5-5",
      stop_reason: "refusal",
      content: [],
      usage: { input_tokens: 100, output_tokens: 0 },
    });
    await expect(new ClaudeIntroWriter(client, "claude-sonnet-5-5").write(input)).rejects.toThrow(
      SummaryRejectedError,
    );
  });
});

const url = process.env.DATABASE_URL;

describe.skipIf(!url)("writeIssueIntro", () => {
  let conn: DatabaseConnection;

  beforeAll(async () => {
    conn = createDatabase(url!, { max: 2 });
    await runMigrations(conn.db);
  });

  afterAll(async () => {
    await conn?.close();
  });

  /** Test bültenleri negatif numara alır; gerçek sayı numaralandırmasını etkilemez. */
  async function makeIssue(withStory: boolean, intro: string | null = null) {
    const number = -randomInt(1, 2 ** 31 - 1);
    const [issue] = await conn.db
      .insert(schema.issues)
      .values({ number, slug: `test-${randomUUID()}`, title: "Test bülteni", intro })
      .returning({ id: schema.issues.id });
    if (withStory) {
      const [story] = await conn.db
        .insert(schema.stories)
        .values({
          slug: `test-${randomUUID()}`,
          primaryUrl: "https://example.com",
          status: "approved",
        })
        .returning({ id: schema.stories.id });
      await conn.db.insert(schema.storySummaries).values({
        storyId: story!.id,
        lang: "tr",
        title: "Açık model çıktı",
        whatHappened: "Bir laboratuvar açık ağırlıklı model yayımladı.",
        whyItMatters: "Yerelde çalıştırılabiliyor.",
      });
      await conn.db
        .insert(schema.issueItems)
        .values({ issueId: issue!.id, storyId: story!.id, position: 1 });
    }
    return issue!.id;
  }

  const introOf = async (id: string) =>
    (await conn.db.query.issues.findFirst({ where: eq(schema.issues.id, id) }))?.intro;

  it("boş girişi yazar ve maliyeti kaydeder", async () => {
    const writer = new FakeIntroWriter();
    const id = await makeIssue(true);
    const outcome = await writeIssueIntro(conn.db, writer, id, { dailyBudgetUsd: 1000 });
    expect(outcome.status).toBe("written");
    expect(writer.calls[0]?.stories[0]?.title).toBe("Açık model çıktı");
    expect(await introOf(id)).toBe("Bu hafta açık modeller öne çıktı.");
  });

  it("editörün yazdığı girişe dokunmaz", async () => {
    const writer = new FakeIntroWriter();
    const id = await makeIssue(true, "Editörün metni");
    expect(await writeIssueIntro(conn.db, writer, id, { dailyBudgetUsd: 1000 })).toEqual({
      status: "skipped",
      reason: "has_intro",
    });
    expect(writer.calls).toHaveLength(0);
    expect(await introOf(id)).toBe("Editörün metni");
  });

  it("haber yoksa ya da bütçe dolduysa yazmaz", async () => {
    const writer = new FakeIntroWriter();
    const empty = await makeIssue(false);
    expect(await writeIssueIntro(conn.db, writer, empty, { dailyBudgetUsd: 1000 })).toMatchObject({
      reason: "no_stories",
    });
    const full = await makeIssue(true);
    expect(await writeIssueIntro(conn.db, writer, full, { dailyBudgetUsd: 0 })).toMatchObject({
      reason: "budget_exceeded",
    });
    expect(writer.calls).toHaveLength(0);
  });
});
