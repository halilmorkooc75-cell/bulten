import { drizzle, type PostgresJsDatabase } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

export type Database = PostgresJsDatabase<typeof schema>;
export type Transaction = Parameters<Parameters<Database["transaction"]>[0]>[0];
/** Hem bağlantı hem transaction kabul eden yardımcılar için. */
export type DbExecutor = Database | Transaction;

export interface DatabaseConnection {
  db: Database;
  /** Bağlantı havuzunu kapatır; betikler ve testler sonunda çağırmalı. */
  close: () => Promise<void>;
}

/**
 * libpq'ya özgü, postgres.js'in tanımadığı adres parametreleri. Tanınmayan
 * parametreler sunucuya bağlantı ayarı olarak gider ve bağlantıyı bozar
 * (ör. Neon'un verdiği adreste `channel_binding=require` bulunur).
 */
const LIBPQ_ONLY_PARAMS = ["channel_binding", "gssencmode", "sslcompression"];

export function normalizeDatabaseUrl(url: string): string {
  try {
    const parsed = new URL(url);
    const before = parsed.searchParams.size;
    for (const name of LIBPQ_ONLY_PARAMS) parsed.searchParams.delete(name);
    return parsed.searchParams.size === before ? url : parsed.toString();
  } catch {
    return url;
  }
}

export function createDatabase(url: string, options: { max?: number } = {}): DatabaseConnection {
  const client = postgres(normalizeDatabaseUrl(url), {
    max: options.max ?? 10,
    onnotice: () => {},
  });
  return {
    db: drizzle(client, { schema }),
    close: () => client.end({ timeout: 5 }),
  };
}
