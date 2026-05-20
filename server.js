/**
 * server.js — SyncUp Custom Server
 * ─────────────────────────────────
 * Boots Express, wraps Next.js, attaches Socket.IO, starts listening.
 *
 * Why a custom server instead of Next.js API routes?
 *  → Socket.IO requires a persistent HTTP server handle.
 *    Next.js API routes are stateless serverless functions that don't
 *    share an httpServer instance across requests.
 */

require("dotenv").config();

const http = require("http");
const express = require("express");
const next = require("next");
const { Server: SocketServer } = require("socket.io");
const cors = require("cors");
const morgan = require("morgan");

const { setIO } = require("./lib/socket");
const feedRouter = require("./routes/feed");

const PORT = parseInt(process.env.PORT || "3000", 10);
const isDev = process.env.NODE_ENV !== "production";
const CORS_ORIGINS = (process.env.SOCKET_CORS_ORIGINS || `http://localhost:${PORT}`)
  .split(",")
  .map((s) => s.trim());

// ── Next.js app ───────────────────────────────────────────────────────────
const nextApp = next({ dev: isDev });
const nextHandler = nextApp.getRequestHandler();

// ── Track connected client count for logging ──────────────────────────────
let connectedClients = 0;

// ─────────────────────────────────────────────────────────────────────────────
async function main() {
  await nextApp.prepare();

  // ── Express ───────────────────────────────────────────────────────────────
  const app = express();

  app.use(
    cors({
      origin: isDev ? "*" : CORS_ORIGINS,
      methods: ["GET", "POST", "OPTIONS"],
    })
  );
  app.use(express.json({ limit: "1mb" }));
  app.use(express.urlencoded({ extended: true }));
  app.use(morgan(isDev ? "dev" : "combined"));

  // ── API routes ────────────────────────────────────────────────────────────
  app.use("/api/feed", feedRouter);

  // ── Next.js catch-all ────────────────────────────────────────────────────
  app.all("*", (req, res) => nextHandler(req, res));

  // ── HTTP + Socket.IO ──────────────────────────────────────────────────────
  const httpServer = http.createServer(app);

  const io = new SocketServer(httpServer, {
    cors: {
      origin: isDev ? "*" : CORS_ORIGINS,
      methods: ["GET", "POST"],
    },
    // Reconnection is handled client-side; server just accepts connections.
    pingTimeout: 60_000,
    pingInterval: 25_000,
    // transports: prefer websocket, fall back to polling (handles load balancers)
    transports: ["websocket", "polling"],
  });

  // Register io globally so routes/socket.js can call broadcast()
  setIO(io);

  // ── Socket.IO event handlers ──────────────────────────────────────────────
  io.on("connection", (socket) => {
    connectedClients++;
    console.log(`[Socket] Client connected: ${socket.id}  (total: ${connectedClients})`);

    // ── Send current online count to everyone ───────────────────────────────
    io.emit("users:count", { count: connectedClients });

    // ── Ping/pong for connection health check from client ───────────────────
    socket.on("ping:check", () => {
      socket.emit("pong:check", { ts: Date.now() });
    });

    // ── Client joins a category room (for targeted broadcasts) ─────────────
    socket.on("feed:join-category", (category) => {
      socket.join(`category:${category}`);
    });

    socket.on("disconnect", (reason) => {
      connectedClients = Math.max(0, connectedClients - 1);
      console.log(`[Socket] Client disconnected: ${socket.id} (${reason})  (total: ${connectedClients})`);
      io.emit("users:count", { count: connectedClients });
    });

    socket.on("error", (err) => {
      console.error(`[Socket] Error on ${socket.id}:`, err.message);
    });
  });

  // ── Start ─────────────────────────────────────────────────────────────────
  httpServer.listen(PORT, () => {
    console.log(`
╔═══════════════════════════════════════════╗
║          SYNCUP  —  Server Ready           ║
╠═══════════════════════════════════════════╣
║  App:       http://localhost:${PORT}           ║
║  Admin:     http://localhost:${PORT}/admin     ║
║  Status:    http://localhost:${PORT}/api/feed/status ║
║  Mode:      ${isDev ? "development          " : "production           "}     ║
╚═══════════════════════════════════════════╝
    `);
  });

  // ── Graceful shutdown ─────────────────────────────────────────────────────
  const shutdown = (signal) => {
    console.log(`\n[Server] ${signal} received — shutting down…`);
    io.close();
    httpServer.close(() => {
      console.log("[Server] HTTP server closed");
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 5000); // force-exit safety net
  };

  process.on("SIGTERM", () => shutdown("SIGTERM"));
  process.on("SIGINT", () => shutdown("SIGINT"));
}

main().catch((err) => {
  console.error("[Server] Fatal startup error:", err);
  process.exit(1);
});
