import { sql } from "drizzle-orm";
import { getDb } from "@/lib/db";

export const dynamic = "force-dynamic";

/** Barındırma servisinin sağlık kontrolü: web ve veritabanı ayakta mı? */
export async function GET() {
  try {
    await getDb().execute(sql`select 1`);
    return Response.json({ status: "ok", database: "ok" });
  } catch (error) {
    console.error("[health] veritabanı kontrolü başarısız", error);
    return Response.json({ status: "error", database: "unreachable" }, { status: 503 });
  }
}
