import { eq, inArray } from "drizzle-orm";
import { schema, type Database } from "@bulten/database";

const { rawItems, sources } = schema;

/**
 * Her hikâyenin ana linkinin geldiği kaynağın adı (ör. "TechCrunch AI").
 * E-postadaki "Kaynak: ..." satırı için. Elle eklenen haberlerde ad yazılmaz;
 * şablon alan adını gösterir.
 */
export async function primarySourceNames(
  db: Database,
  list: { id: string; primaryUrl: string }[],
): Promise<Map<string, string>> {
  const names = new Map<string, string>();
  if (list.length === 0) return names;
  const rows = await db
    .select({
      storyId: rawItems.storyId,
      url: rawItems.url,
      name: sources.name,
      type: sources.type,
    })
    .from(rawItems)
    .innerJoin(sources, eq(rawItems.sourceId, sources.id))
    .where(
      inArray(
        rawItems.storyId,
        list.map((s) => s.id),
      ),
    );
  for (const story of list) {
    const items = rows.filter((row) => row.storyId === story.id);
    const item = items.find((row) => row.url === story.primaryUrl) ?? items[0];
    if (item && item.type !== "manual") names.set(story.id, item.name);
  }
  return names;
}
