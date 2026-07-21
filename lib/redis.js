import Redis from "ioredis";

const REDIS_URL = process.env.REDIS_URL || "redis://localhost:6379";

// A single Redis connection reused across hot-reloads (Next re-imports modules
// on every change; without the global cache we'd leak a connection each time).
function create() {
  const client = new Redis(REDIS_URL, {
    maxRetriesPerRequest: 3,
    retryStrategy: (times) => Math.min(times * 200, 2000),
  });
  const state = { client, ready: false };
  client.on("ready", () => {
    state.ready = true;
    console.log(`[redis] connected: ${REDIS_URL.replace(/:[^:@/]+@/, ":****@")}`);
  });
  client.on("error", (err) => {
    state.ready = false;
    console.error(`[redis] ${err.code || err.message}`);
  });
  return state;
}

const g = globalThis;
if (!g.__matchMockRedis) g.__matchMockRedis = create();

export const redis = g.__matchMockRedis.client;
export const redisReady = () => g.__matchMockRedis.ready;
export const matchKey = (id) => `match:${id}`;
export const txnKey = (matchId, squadId) => `txn:${matchId}:${squadId}`;
