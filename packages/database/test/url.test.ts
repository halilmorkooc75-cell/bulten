import { describe, expect, it } from "vitest";
import { normalizeDatabaseUrl } from "../src/client";

describe("normalizeDatabaseUrl", () => {
  it("drops libpq-only parameters and keeps the rest", () => {
    const url = normalizeDatabaseUrl(
      "postgresql://owner:p%40ss@ep-x-pooler.eu-central-1.aws.neon.tech/neondb?sslmode=require&channel_binding=require",
    );
    expect(url).toBe(
      "postgresql://owner:p%40ss@ep-x-pooler.eu-central-1.aws.neon.tech/neondb?sslmode=require",
    );
  });

  it("leaves other addresses untouched", () => {
    const url = "postgres://bulten:bulten@localhost:5432/bulten";
    expect(normalizeDatabaseUrl(url)).toBe(url);
  });
});
