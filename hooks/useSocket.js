/**
 * hooks/useSocket.js
 * Custom React hook that manages the Socket.IO client lifecycle.
 *
 * Features:
 *  - Singleton connection (no duplicate sockets across re-renders / StrictMode)
 *  - Auto-reconnect with exponential back-off (built into socket.io-client)
 *  - Event deduplication via a processed-ID set
 *  - Exposes connection status for UI feedback
 */

import { useEffect, useRef, useState, useCallback } from "react";
import { io } from "socket.io-client";

// ── Module-level singleton so hot-reload doesn't spawn extra sockets ───────
let _socket = null;
const _processedIds = new Set(); // deduplicate broadcast events by feed _id

function getSocket() {
  if (_socket) return _socket;

  _socket = io({
    // Same origin — the custom server handles both HTTP and WS
    path: "/socket.io",
    transports: ["websocket", "polling"],
    // Reconnection config
    reconnection: true,
    reconnectionAttempts: Infinity,
    reconnectionDelay: 1000,
    reconnectionDelayMax: 8000,
    randomizationFactor: 0.5,
  });

  return _socket;
}

/**
 * useSocket(handlers)
 * @param {{ onNewFeed?: (item) => void, onUsersCount?: (n) => void }} handlers
 * @returns {{ connected: boolean, usersCount: number, socket: Socket }}
 */
export function useSocket({ onNewFeed, onUsersCount } = {}) {
  const [connected, setConnected] = useState(false);
  const [usersCount, setUsersCount] = useState(0);
  const handlersRef = useRef({ onNewFeed, onUsersCount });

  // Keep handler refs current without re-running the effect
  useEffect(() => {
    handlersRef.current = { onNewFeed, onUsersCount };
  });

  useEffect(() => {
    const socket = getSocket();

    // ── Connection events ────────────────────────────────────────────────────
    const onConnect = () => {
      setConnected(true);
      console.log("[Socket] Connected:", socket.id);
    };

    const onDisconnect = (reason) => {
      setConnected(false);
      console.log("[Socket] Disconnected:", reason);
    };

    const onReconnect = (attempt) => {
      console.log("[Socket] Reconnected after", attempt, "attempt(s)");
    };

    // ── Feed: new item ────────────────────────────────────────────────────────
    const onFeedNew = (item) => {
      // Deduplication guard — prevents double-firing in React StrictMode or
      // if the server somehow emits twice with the same ID.
      if (_processedIds.has(item._id)) {
        console.warn("[Socket] Duplicate feed event ignored:", item._id);
        return;
      }
      _processedIds.add(item._id);
      // Trim the set so it doesn't grow unboundedly in long sessions
      if (_processedIds.size > 500) {
        const oldest = [..._processedIds][0];
        _processedIds.delete(oldest);
      }

      handlersRef.current.onNewFeed?.(item);
    };

    // ── Users count ───────────────────────────────────────────────────────────
    const onUsersCountEvt = ({ count }) => {
      setUsersCount(count);
      handlersRef.current.onUsersCount?.(count);
    };

    // ── Register listeners ────────────────────────────────────────────────────
    socket.on("connect", onConnect);
    socket.on("disconnect", onDisconnect);
    socket.on("reconnect", onReconnect);
    socket.on("feed:new", onFeedNew);
    socket.on("users:count", onUsersCountEvt);

    // Sync initial connection state (socket may already be connected)
    setConnected(socket.connected);

    return () => {
      socket.off("connect", onConnect);
      socket.off("disconnect", onDisconnect);
      socket.off("reconnect", onReconnect);
      socket.off("feed:new", onFeedNew);
      socket.off("users:count", onUsersCountEvt);
      // Note: we do NOT call socket.disconnect() here.
      // The singleton persists across page navigation in the SPA.
    };
  }, []); // empty deps — singleton is stable

  const pingServer = useCallback(() => {
    const socket = getSocket();
    const t0 = Date.now();
    socket.once("pong:check", () => {
      console.log("[Socket] RTT:", Date.now() - t0, "ms");
    });
    socket.emit("ping:check");
  }, []);

  return { connected, usersCount, socket: _socket, pingServer };
}
