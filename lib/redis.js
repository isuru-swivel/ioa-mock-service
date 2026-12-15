import Redis from "ioredis";

const REDIS_URL = process.env.REDIS_URL || "redis://localhost:6379";

// A single Redis connection reused across hot-reloads (Next re-imports modules
// on every change; without the global cache we'd leak a connection each time).
function create() {
  const client = new Redis(REDIS_URL, {
    maxRetriesPerRequest: 3,
    retryStrategy: (times) => Math.min(times * 200, 2000),
  });
  client.on("ready", () => {
    console.log(`[redis] connected: ${REDIS_URL.replace(/:[^:@/]+@/, ":****@")}`);
  });
  client.on("error", (err) => {
    console.error(`[redis] ${err.code || err.message}`);
  });
  return { client };
}

const g = globalThis;
if (!g.__matchMockRedis) g.__matchMockRedis = create();

export const redis = g.__matchMockRedis.client;

// Resolves true once the connection is usable, false if it isn't within
// timeoutMs. Waiting matters: the client connects on first import and reconnects
// after idle drops, so a request can arrive while a connection is in progress.
export function redisReady(timeoutMs = 5000) {
  if (redis.status === "ready") return Promise.resolve(true);
  return new Promise((resolve) => {
    const finish = (ok) => {
      clearTimeout(timer);
      redis.off("ready", onReady);
      resolve(ok);
    };
    const onReady = () => finish(true);
    const timer = setTimeout(() => finish(false), timeoutMs);
    redis.on("ready", onReady);
  });
}

export const matchKey = (id) => `match:${id}`;
export const txnKey = (matchId, squadId) => `txn:${matchId}:${squadId}`;
