/**
 * routes/feed.js
 * Express router — GET /api/feed  +  POST /api/feed
 *
 * GET  → tries Redis cache first, falls back to MongoDB, re-populates cache
 * POST → validates, writes to MongoDB, invalidates cache, broadcasts via Socket.IO
 */

const express = require("express");
const router = express.Router();

const connectDB = require("../lib/db");
const { getCache, setCache, invalidateCache, isRedisAlive } = require("../lib/redis");
const { broadcast } = require("../lib/socket");
const Feed = require("../models/Feed");

const CACHE_KEY = "feed:all";
const CACHE_TTL = parseInt(process.env.REDIS_CACHE_TTL || "30", 10);

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/feed
// Returns all feed items, newest-first (pinned items float to top).
// Cache flow: Redis hit → return cached ← Redis miss → query DB → store cache
// ─────────────────────────────────────────────────────────────────────────────
router.get("/", async (req, res) => {
  try {
    // 1. Try cache
    const cached = await getCache(CACHE_KEY);
    if (cached) {
      return res.json({
        success: true,
        source: "cache",
        count: cached.length,
        data: cached,
      });
    }

    // 2. Cache miss — query DB
    await connectDB();
    const feeds = await Feed.find()
      .sort({ pinned: -1, createdAt: -1 })
      .lean(); // lean() returns plain JS objects (~2x faster)

    // 3. Populate cache for next request
    await setCache(CACHE_KEY, feeds, CACHE_TTL);

    return res.json({
      success: true,
      source: "db",
      count: feeds.length,
      data: feeds,
    });
  } catch (err) {
    console.error("[GET /api/feed]", err);
    return res.status(500).json({ success: false, error: "Failed to fetch feed" });
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/feed
// Creates a new feed item.
// Flow: validate → save to DB → invalidate cache → broadcast via Socket.IO
// ─────────────────────────────────────────────────────────────────────────────
router.post("/", async (req, res) => {
  const { title, content, category, author, tags, pinned } = req.body;

  // ── Validation ────────────────────────────────────────────────────────────
  if (!title?.trim() || !content?.trim()) {
    return res.status(400).json({
      success: false,
      error: "title and content are required",
    });
  }

  try {
    await connectDB();

    // ── Persist ───────────────────────────────────────────────────────────────
    const feed = await Feed.create({
      title: title.trim(),
      content: content.trim(),
      category: category || "motivation",
      author: author?.trim() || "Coach",
      tags: Array.isArray(tags) ? tags.map((t) => t.trim()).filter(Boolean) : [],
      pinned: Boolean(pinned),
    });

    // ── Invalidate stale cache ────────────────────────────────────────────────
    await invalidateCache(CACHE_KEY);

    // ── Realtime broadcast ────────────────────────────────────────────────────
    // All connected clients receive the new item immediately.
    // We broadcast the plain object (not the Mongoose doc) to avoid circular refs.
    const feedObj = feed.toJSON();
    broadcast("feed:new", feedObj);

    return res.status(201).json({ success: true, data: feedObj });
  } catch (err) {
    if (err.name === "ValidationError") {
      const messages = Object.values(err.errors).map((e) => e.message);
      return res.status(400).json({ success: false, error: messages.join("; ") });
    }
    console.error("[POST /api/feed]", err);
    return res.status(500).json({ success: false, error: "Failed to create feed item" });
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/feed/status  — health / debug endpoint
// ─────────────────────────────────────────────────────────────────────────────
router.get("/status", async (_req, res) => {
  let dbStatus = "unknown";
  let count = 0;
  try {
    await connectDB();
    count = await Feed.countDocuments();
    dbStatus = "ok";
  } catch {
    dbStatus = "error";
  }

  res.json({
    success: true,
    db: dbStatus,
    feedCount: count,
    redis: isRedisAlive() ? "ok" : "unavailable",
    uptime: process.uptime().toFixed(1) + "s",
  });
});

module.exports = router;
