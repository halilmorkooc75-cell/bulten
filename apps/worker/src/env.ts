import { parseEnv } from "@bulten/config/env";

export const env = parseEnv([
  "NODE_ENV",
  "DATABASE_URL",
  "REDIS_URL",
  "ANTHROPIC_API_KEY",
  "GEMINI_API_KEY",
  "GEMINI_MODEL",
  "GEMINI_INTRO_MODEL",
  "SUMMARY_MODEL",
  "INTRO_MODEL",
  "LLM_DAILY_BUDGET_USD",
  "AUTO_PUBLISH",
  "FETCH_INTERVAL_MINUTES",
  "SITE_URL",
  "RESEND_API_KEY",
  "EMAIL_FROM",
  "EMAIL_REPLY_TO",
]);
