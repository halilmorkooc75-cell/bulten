import { parseEnv } from "@bulten/config/env";

export const env = parseEnv(["NODE_ENV", "DATABASE_URL", "REDIS_URL"]);
