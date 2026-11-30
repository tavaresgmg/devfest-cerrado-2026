import type { Context } from 'hono';

export type Env = { DB: D1Database; ASSETS: Fetcher; HMAC_KEY: string; STAFF_PASSWORD_HASH?: string; STAFF_LOGIN_LIMIT?: RateLimit; DEMO?: string; RAFFLE?: DurableObjectNamespace; VAPID_PUBLIC?: string; VAPID_PRIVATE?: string; PUSH_BATCH?: string; SPEAKER_LOGIN_LIMIT?: RateLimit; LOGIN_ORIGIN_LIMIT?: RateLimit; LOGIN_ACCOUNT_LIMIT?: RateLimit };
export type AppEnv = { Bindings: Env; Variables: { uid: number } };
export type Ctx = Context<AppEnv>;
