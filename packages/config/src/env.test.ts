import { describe, expect, it } from "vitest";
import { parseEnv } from "./env";

describe("parseEnv", () => {
  it("returns only the requested keys", () => {
    const env = parseEnv(["DATABASE_URL"], {
      DATABASE_URL: "postgres://u:p@localhost:5432/db",
      REDIS_URL: "redis://localhost:6379",
    });
    expect(env).toEqual({ DATABASE_URL: "postgres://u:p@localhost:5432/db" });
  });

  it("applies defaults", () => {
    const env = parseEnv(["NODE_ENV", "SITE_URL"], {});
    expect(env).toEqual({ NODE_ENV: "development", SITE_URL: "http://localhost:3000" });
  });

  it("rejects a wrong protocol with a readable message", () => {
    expect(() => parseEnv(["REDIS_URL"], { REDIS_URL: "http://localhost:6379" })).toThrow(
      /REDIS_URL/,
    );
  });

  it("rejects a missing required value", () => {
    expect(() => parseEnv(["DATABASE_URL"], {})).toThrow(/DATABASE_URL/);
  });

  it("treats empty values as unset", () => {
    const env = parseEnv(["RESEND_API_KEY", "EMAIL_REPLY_TO", "SITE_URL"], {
      RESEND_API_KEY: "",
      EMAIL_REPLY_TO: "  ",
      SITE_URL: "",
    });
    expect(env).toEqual({ SITE_URL: "http://localhost:3000" });
  });

  it("accepts a whole copied .env line as the value", () => {
    const env = parseEnv(["REDIS_URL", "DATABASE_URL"], {
      REDIS_URL: ' REDIS_URL="rediss://default:pw@host.upstash.io:6379"\n',
      DATABASE_URL: "'postgresql://u:p@host/db?sslmode=require'",
    });
    expect(env).toEqual({
      REDIS_URL: "rediss://default:pw@host.upstash.io:6379",
      DATABASE_URL: "postgresql://u:p@host/db?sslmode=require",
    });
  });
});
