import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { schema, type DatabaseConnection } from "@bulten/database";
import {
  addStoriesToIssue,
  createDraftIssue,
  getIssue,
  listCandidateStories,
  moveStoryInIssue,
  removeStoryFromIssue,
  updateIssueDetails,
} from "@/lib/admin/issues";
import {
  createManualStory,
  getStoryForEdit,
  saveStoryCard,
  setStoryStatus,
} from "@/lib/admin/stories";
import { connectTestDatabase, databaseUrl } from "./helpers";

describe.skipIf(!databaseUrl)("editör paneli", () => {
  let conn: DatabaseConnection;
  const run = randomUUID().slice(0, 8);

  const card = (n: number) => ({
    url: `https://example.com/${run}/haber-${n}`,
    title: `Test haberi ${run} #${n}`,
    whatHappened: "Yeni bir model duyuruldu.",
    whyItMatters: "Türkçe performansı belirgin şekilde arttı.",
    categories: ["llm"],
  });

  beforeAll(async () => {
    conn = await connectTestDatabase();
  });

  afterAll(async () => {
    await conn?.close();
  });

  it("elle eklenen haber onaylı başlar ve editör kaynağına bağlanır", async () => {
    const id = await createManualStory(conn.db, card(1));
    const story = await getStoryForEdit(conn.db, id);
    expect(story?.status).toBe("approved");
    expect(story?.publishedAt).not.toBeNull();
    expect(story?.rawItems[0]?.source.slug).toBe("editor");
    expect(story?.summaries[0]?.editedByEditor).toBe(true);
    expect(story?.storyTags.map(({ tag }) => tag.slug)).toEqual(["llm"]);
  });

  it("reddedilen haber yayından kalkar, kart düzenlenince kategoriler değişir", async () => {
    const id = await createManualStory(conn.db, card(2));
    await setStoryStatus(conn.db, [id], "rejected");
    let story = await getStoryForEdit(conn.db, id);
    expect(story?.status).toBe("rejected");
    expect(story?.publishedAt).toBeNull();

    await setStoryStatus(conn.db, [id], "approved");
    story = await getStoryForEdit(conn.db, id);
    expect(story?.status).toBe("approved");
    expect(story?.publishedAt).toBeInstanceOf(Date);

    await saveStoryCard(conn.db, id, { ...card(2), categories: ["arastirma", "araclar"] });
    story = await getStoryForEdit(conn.db, id);
    expect(story?.storyTags.map(({ tag }) => tag.slug).sort()).toEqual(["araclar", "arastirma"]);
  });

  it("bülten oluşturucu: ekle, sırala, çıkar", async () => {
    const ids = [
      await createManualStory(conn.db, card(3)),
      await createManualStory(conn.db, card(4)),
      await createManualStory(conn.db, card(5)),
    ];
    const issueId = await createDraftIssue(conn.db);
    const second = await createDraftIssue(conn.db);
    const [a, b] = await Promise.all([getIssue(conn.db, issueId), getIssue(conn.db, second)]);
    expect(b!.number).toBe(a!.number + 1);
    expect(a!.slug).toBe(`sayi-${a!.number}`);

    await addStoriesToIssue(conn.db, issueId, ids);
    // Aynı hikâyeyi ikinci kez eklemek bir şey değiştirmez.
    await addStoriesToIssue(conn.db, issueId, [ids[0]!]);

    const candidates = await listCandidateStories(conn.db, 500);
    expect(candidates.some((s) => ids.includes(s.id))).toBe(false);

    const order = async () =>
      (await getIssue(conn.db, issueId))!.items.map((item) => [item.storyId, item.position]);
    expect(await order()).toEqual([
      [ids[0], 1],
      [ids[1], 2],
      [ids[2], 3],
    ]);

    await moveStoryInIssue(conn.db, issueId, ids[2]!, "up");
    expect(await order()).toEqual([
      [ids[0], 1],
      [ids[2], 2],
      [ids[1], 3],
    ]);

    // İlk sıradakini yukarı taşımak etkisizdir.
    await moveStoryInIssue(conn.db, issueId, ids[0]!, "up");
    await removeStoryFromIssue(conn.db, issueId, ids[0]!);
    expect(await order()).toEqual([
      [ids[2], 1],
      [ids[1], 2],
    ]);

    const scheduledFor = new Date("2026-12-21T06:00:00Z");
    await updateIssueDetails(conn.db, issueId, {
      title: "Haftanın özeti",
      intro: null,
      scheduledFor,
    });
    const issue = await getIssue(conn.db, issueId);
    expect(issue?.title).toBe("Haftanın özeti");
    expect(issue?.scheduledFor?.toISOString()).toBe(scheduledFor.toISOString());
  });

  it("gönderilmiş bülten değiştirilemez", async () => {
    const issueId = await createDraftIssue(conn.db);
    await conn.db
      .update(schema.issues)
      .set({ status: "sent" })
      .where(eq(schema.issues.id, issueId));
    await expect(
      updateIssueDetails(conn.db, issueId, { title: "Yeni", intro: null, scheduledFor: null }),
    ).rejects.toThrow(/değiştirilemez/);
    const storyId = await createManualStory(conn.db, card(6));
    await expect(addStoriesToIssue(conn.db, issueId, [storyId])).rejects.toThrow(/değiştirilemez/);
  });
});
