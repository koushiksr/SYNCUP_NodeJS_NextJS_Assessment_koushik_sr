/**
 * lib/db.js
 * Mongoose connection singleton with retry + graceful shutdown.
 * Works inside both the custom server and Next.js API routes because
 * the module is cached by Node's require() — only one real connection.
 */

const mongoose = require("mongoose");

const MONGODB_URI = process.env.MONGODB_URI || "mongodb://localhost:27017/syncup";

// ── Connection cache (survives Next.js hot-reload in dev) ──────────────────
let cached = global._mongooseCache;
if (!cached) {
  cached = global._mongooseCache = { conn: null, promise: null };
}

const MONGOOSE_OPTS = {
  bufferCommands: false,
  maxPoolSize: 10,
  serverSelectionTimeoutMS: 5000,
  socketTimeoutMS: 45_000,
};

async function connectDB() {
  if (cached.conn) return cached.conn;

  if (!cached.promise) {
    console.log("[DB] Connecting to MongoDB…");
    cached.promise = mongoose
      .connect(MONGODB_URI, MONGOOSE_OPTS)
      .then((m) => {
        console.log("[DB] Connected ✓");
        return m;
      })
      .catch((err) => {
        cached.promise = null; // allow retry
        throw err;
      });
  }

  cached.conn = await cached.promise;
  return cached.conn;
}

// ── Graceful shutdown ──────────────────────────────────────────────────────
process.on("SIGINT", async () => {
  await mongoose.connection.close();
  console.log("[DB] Connection closed (SIGINT)");
  process.exit(0);
});

module.exports = connectDB;
