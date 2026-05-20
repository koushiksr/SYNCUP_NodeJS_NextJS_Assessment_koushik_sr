# SyncUp — Realtime Coaching Feed

> Node.js + Next.js · MongoDB · Redis · Socket.IO

A production-ready realtime coaching feed application built for the SyncUp technical assessment.

---

## Architecture

```
┌──────────────────────────────────────────────────────────────┐
│                        server.js                             │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────────┐   │
│  │   Express    │  │  Next.js     │  │   Socket.IO      │   │
│  │  API Routes  │  │  (pages)     │  │   (WS server)    │   │
│  └──────┬───────┘  └──────────────┘  └────────┬─────────┘   │
│         │                                      │             │
│  ┌──────▼───────┐  ┌──────────────┐            │             │
│  │ routes/      │  │  lib/        │            │             │
│  │ feed.js      │  │  socket.js   │◄───────────┘             │
│  └──────┬───────┘  └──────────────┘                          │
│         │                                                    │
│  ┌──────▼───────┐  ┌──────────────┐                         │
│  │  lib/db.js   │  │ lib/redis.js │                         │
│  │ (Mongoose)   │  │  (ioredis)   │                         │
│  └──────┬───────┘  └──────┬───────┘                         │
└─────────│─────────────────│───────────────────────────────── ┘
          │                 │
    ┌─────▼─────┐   ┌───────▼───────┐
    │  MongoDB  │   │     Redis     │
    └───────────┘   └───────────────┘

Frontend (Next.js):
  pages/index.js  ── hooks/useSocket.js ── socket.io-client
  pages/admin.js  ──────────────────────── fetch() POST /api/feed
```

### Request Flow

**GET /api/feed**
```
Client → Express → Redis? ──hit──→ return cached JSON
                        └─miss──→ MongoDB → cache(30s) → return JSON
```

**POST /api/feed**
```
Admin → Express → validate → MongoDB.create()
                           → Redis.invalidate("feed:all")
                           → io.emit("feed:new", item)   ← all WS clients update instantly
                           → 201 response
```

---

## Features

| Feature | Implementation |
|---|---|
| REST API | Express router (`GET /api/feed`, `POST /api/feed`) |
| Database | MongoDB via Mongoose with connection pooling & indexes |
| Redis Cache | ioredis singleton · `GET` cache with 30 s TTL · invalidated on writes |
| Realtime | Socket.IO · server broadcasts `feed:new` after every POST |
| Frontend | Next.js · SSR initial load · CSR socket updates (no refresh) |
| Reconnect | `socket.io-client` built-in exponential backoff + UI status indicator |
| Deduplication | Module-level `Set` of processed IDs prevents double-render |
| Error handling | Loading skeletons · toast notifications · Redis/DB graceful fallback |

---

## Project Structure

```
syncup/
├── server.js            # Custom Express + Socket.IO + Next.js server
├── routes/
│   └── feed.js          # GET /api/feed, POST /api/feed, GET /api/feed/status
├── lib/
│   ├── db.js            # Mongoose connection singleton
│   ├── redis.js         # ioredis client + getCache/setCache/invalidateCache
│   └── socket.js        # io instance holder + broadcast() helper
├── models/
│   └── Feed.js          # Mongoose schema (title, content, category, author, tags, pinned)
├── hooks/
│   └── useSocket.js     # React hook — manages socket lifecycle, deduplication
├── components/
│   ├── Navbar.jsx       # Sticky navbar with live/offline indicator + online count
│   ├── FeedCard.jsx     # Feed item card with flash-on-new animation
│   └── Toast.jsx        # Global toast notification system
├── pages/
│   ├── _app.js
│   ├── index.js         # Home: SSR feed + realtime updates via socket
│   └── admin.js         # Admin: post form + live preview + recent posts
├── styles/
│   └── globals.css      # Design system (dark industrial + electric green)
├── .env.example
└── README.md
```

---

## Setup

### Prerequisites
- Node.js ≥ 18
- MongoDB (local or Atlas)
- Redis (local, Docker, or Upstash)

### 1. Install

```bash
git clone <repo>
cd syncup
npm install
```

### 2. Configure environment

```bash
cp .env.example .env
# Edit .env with your MongoDB URI and Redis URL
```

### 3. Run MongoDB & Redis (Docker quick-start)

```bash
# MongoDB
docker run -d --name mongo -p 27017:27017 mongo:7

# Redis
docker run -d --name redis -p 6379:6379 redis:7-alpine
```

### Docker Compose (recommended)

Create and start both services together using the provided `docker-compose.yml`:

```bash
docker compose up -d
# Stop services: docker compose down
```

### 4. Start the dev server

```bash
npm run dev
# → http://localhost:3000       (feed)
# → http://localhost:3000/admin (admin)
# → http://localhost:3000/api/feed/status (health check)
```

---

## API Reference

### `GET /api/feed`

Returns all feed items sorted by pinned then newest first.

```json
{
  "success": true,
  "source": "cache",        // "cache" | "db"
  "count": 12,
  "data": [
    {
      "_id": "...",
      "title": "Focus on recovery today",
      "content": "...",
      "category": "recovery",
      "author": "Coach Mike",
      "tags": ["week3", "rest"],
      "pinned": false,
      "createdAt": "2025-06-01T08:00:00.000Z",
      "updatedAt": "..."
    }
  ]
}
```

### `POST /api/feed`

Creates a new feed item and broadcasts it to all connected clients.

**Request body:**

```json
{
  "title": "Great session today",
  "content": "Everyone pushed hard. Rest up tonight.",
  "category": "motivation",
  "author": "Coach",
  "tags": ["week4", "intensity"],
  "pinned": false
}
```

**Response `201`:**

```json
{
  "success": true,
  "data": { ...feed item }
}
```

**Categories:** `motivation` | `drill` | `nutrition` | `recovery` | `strategy` | `mindset`

### `GET /api/feed/status`

Health check endpoint.

```json
{
  "success": true,
  "db": "ok",
  "feedCount": 7,
  "redis": "ok",
  "uptime": "134.2s"
}
```

---

## Socket.IO Events

| Event | Direction | Payload | Description |
|---|---|---|---|
| `connect` | server→client | — | Connection established |
| `disconnect` | server→client | reason | Connection lost |
| `feed:new` | server→client | Feed object | New feed item posted |
| `users:count` | server→client | `{ count: number }` | Live viewer count |
| `ping:check` | client→server | — | Latency check |
| `pong:check` | server→client | `{ ts: number }` | Ping response |
| `feed:join-category` | client→server | `"motivation"` | Join category room |

---

## Design Decisions

### Why a custom `server.js` instead of Next.js API Routes?

Socket.IO requires a **persistent `http.Server` instance** shared across all connections. Next.js API routes run as isolated serverless functions (even locally, each request is independent). A custom Express server lets us attach Socket.IO once and share the same `io` instance throughout the app lifetime.

### Why `global._mongooseCache` and `global._redisClient`?

Next.js hot-reload in development destroys and re-creates modules. Without module-level caching on `global`, every hot-reload would open a new MongoDB connection, quickly exhausting the pool. The global cache persists across module reloads.

### Redis cache invalidation strategy

We use **write-through invalidation**: after every successful `POST`, the cache key is deleted. The next `GET` hits MongoDB and re-populates the cache. This keeps data fresh while dramatically reducing DB reads under high read traffic. TTL (30 s by default) is a safety net in case the delete fails.

### Socket.IO deduplication

A module-level `Set<string>` (`_processedIds`) tracks broadcast event IDs. If the same `_id` appears twice (e.g. React StrictMode double-invoke, network anomaly), the second event is silently discarded. The set is capped at 500 entries to prevent memory growth.

### Reconnection handling

`socket.io-client` handles reconnection automatically with exponential back-off (`1s → 8s`). The Navbar shows a real-time `live` / `offline` badge so users always know the connection state. On reconnect, the `users:count` event re-syncs the viewer count.

---

## Scalability Notes

- **Horizontal scaling:** Replace the in-process Socket.IO with `@socket.io/redis-adapter` so multiple Node instances share pub/sub over Redis.
- **Rate limiting:** Add `express-rate-limit` to `POST /api/feed` to prevent abuse.
- **Pagination:** Add `?page=` and `?limit=` query params to `GET /api/feed` and use MongoDB cursor-based pagination.
- **Auth:** Add JWT middleware on `POST /api/feed` so only coaches can publish.
- **CDN:** Move static assets to a CDN and deploy Next.js to Vercel (separate Socket.IO service to Railway or Render).
