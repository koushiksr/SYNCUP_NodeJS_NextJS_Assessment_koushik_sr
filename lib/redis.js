/**
 * lib/redis.js
 * ioredis singleton with:
 *  - Graceful "no Redis" fallback (won't crash the app)
 *  - getCache / setCache / invalidateCache helpers
 *  - TTL from env (REDIS_CACHE_TTL, default 30 s)
 */

const Redis = require("ioredis");

const REDIS_URL = process.env.REDIS_URL || "redis://localhost:6379";
const CACHE_TTL = parseInt(process.env.REDIS_CACHE_TTL || "30", 10); // seconds

// ── Singleton ──────────────────────────────────────────────────────────────
let client = global._redisClient || null;

function getClient() {
  if (client) return client;

  client = new Redis(REDIS_URL, {
    lazyConnect: true,
    enableReadyCheck: true,
    maxRetriesPerRequest: 2,
    retryStrategy: (times) => {
      if (times > 5) {
        console.warn("[Redis] Max retries reached — operating without cache");
        return null; // stop retrying
      }
      return Math.min(times * 200, 2000);
    },
  });

  client.on("connect", () => console.log("[Redis] Connected ✓"));
  client.on("error", (err) => console.warn("[Redis] Error:", err.message));

  // Connect eagerly so we know the status upfront
  client.connect().catch(() => {}); // error already logged above

  global._redisClient = client;
  return client;
}

// ── Cache helpers ──────────────────────────────────────────────────────────

/**
 * getCache(key) → parsed value | null
 * Returns null on miss, parse error, or Redis unavailability.
 */
async function getCache(key) {
  try {
    const r = getClient();
    if (r.status !== "ready") return null;

    const raw = await r.get(key);
    if (!raw) return null;

    return JSON.parse(raw);
  } catch (err) {
    console.warn("[Redis] getCache error:", err.message);
    return null;
  }
}

/**
 * setCache(key, value, ttl?) → void
 * Silently skips if Redis is unavailable.
 */
async function setCache(key, value, ttl = CACHE_TTL) {
  try {
    const r = getClient();
    if (r.status !== "ready") return;

    await r.set(key, JSON.stringify(value), "EX", ttl);
  } catch (err) {
    console.warn("[Redis] setCache error:", err.message);
  }
}

/**
 * invalidateCache(key) → void
 * Deletes the key — call after a write so the next GET fetches fresh data.
 */
async function invalidateCache(key) {
  try {
    const r = getClient();
    if (r.status !== "ready") return;

    await r.del(key);
    console.log(`[Redis] Invalidated key: ${key}`);
  } catch (err) {
    console.warn("[Redis] invalidateCache error:", err.message);
  }
}

/**
 * isRedisAlive() → boolean
 */
function isRedisAlive() {
  const r = getClient();
  return r.status === "ready";
}

module.exports = { getClient, getCache, setCache, invalidateCache, isRedisAlive };
