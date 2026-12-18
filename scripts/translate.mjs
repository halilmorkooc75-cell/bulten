import postgres from "postgres";
import { homedir } from "node:os";

const url = new URL(process.env.DATABASE_URL);
url.searchParams.delete("channel_binding");
url.searchParams.delete("gssencmode");
const sql = postgres(url.href, { max: 1, prepare: false, idle_timeout: 15 });
delete process.env.DATABASE_URL;
const fields = ["title", "what_happened", "why_it_matters", "ai_brief", "ai_opinion"];
let engine;
async function translate(text) {
  if (!text) return text;
  if (!engine) {
    const { pipeline, env } = await import("@huggingface/transformers");
    env.cacheDir = homedir() + "/.cache/bulten-translation";
    engine = await pipeline("translation", "Xenova/opus-mt-tr-en", { dtype: "q8", device: "cpu" });
  }
  const parts = [];
  for (const word of text.split(/\s+/)) {
    if (!parts.length || parts.at(-1).length + word.length > 340) parts.push(word);
    else parts[parts.length - 1] += " " + word;
  }
  const out = [];
  for (const part of parts) {
    const [result] = await engine(part, { max_new_tokens: 256 });
    if (!result.translation_text?.trim()) throw new Error("Empty translation");
    out.push(result.translation_text.trim());
  }
  return out.join(" ");
}

try {
  const rows = await sql`select t.*,t.updated_at::text as revision from story_summaries t
    join stories s on s.id=t.story_id
    left join story_summaries e on e.story_id=t.story_id and e.lang='en'
    where t.lang='tr' and s.status in ('approved','published') and s.published_at is not null
    and (e.id is null or (e.model='opus-tr-en-v1' and not e.edited_by_editor and e.updated_at<t.updated_at))
    order by s.published_at desc limit 100`;
  console.log("Pending in batch:", rows.length);
  let done = 0;
  for (const row of rows) {
    const values = {};
    for (const field of fields) values[field] = await translate(row[field]);
    const result = await sql`insert into story_summaries
      (story_id,lang,title,what_happened,why_it_matters,ai_brief,ai_opinion,market_moving,model,updated_at)
      select story_id,'en',${values.title},${values.what_happened},${values.why_it_matters},
      ${values.ai_brief},${values.ai_opinion},market_moving,'opus-tr-en-v1',updated_at
      from story_summaries where id=${row.id} and updated_at=${row.revision}::timestamptz
      on conflict(story_id,lang) do update set title=excluded.title,what_happened=excluded.what_happened,
      why_it_matters=excluded.why_it_matters,ai_brief=excluded.ai_brief,ai_opinion=excluded.ai_opinion,
      market_moving=excluded.market_moving,updated_at=excluded.updated_at
      where story_summaries.model='opus-tr-en-v1' and not story_summaries.edited_by_editor
      and story_summaries.updated_at<excluded.updated_at`;
    done += result.count;
  }
  console.log("Translated:", done);
} finally {
  await sql.end();
}
