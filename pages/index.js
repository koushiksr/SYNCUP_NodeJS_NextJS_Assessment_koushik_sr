/**
 * pages/index.js — Home / Feed page
 *
 * - SSR: initial feed loaded from API (no flicker)
 * - CSR: Socket.IO "feed:new" events prepend new cards instantly
 * - Loading skeletons, error state, empty state
 * - "New posts" banner to scroll-to-top on realtime update
 */

import { useState, useCallback, useRef } from "react";
import Head from "next/head";
import Navbar from "../components/Navbar";
import FeedCard from "../components/FeedCard";
import ToastContainer, { toast } from "../components/Toast";
import { useSocket } from "../hooks/useSocket";

// ─────────────────────────────────────────────────────────────────────────────
// Server-side: fetch initial feed
// ─────────────────────────────────────────────────────────────────────────────
export async function getServerSideProps() {
  try {
    const base = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3000";
    const res = await fetch(`${base}/api/feed`);
    if (!res.ok) throw new Error("API error");
    const json = await res.json();
    return { props: { initialFeeds: json.data ?? [], source: json.source ?? "db" } };
  } catch (err) {
    console.error("[SSR] Failed to fetch feed:", err.message);
    return { props: { initialFeeds: [], source: "error" } };
  }
}

// ─────────────────────────────────────────────────────────────────────────────
export default function HomePage({ initialFeeds, source }) {
  const [feeds, setFeeds] = useState(initialFeeds);
  const [newIds, setNewIds] = useState(new Set()); // tracks IDs to flash green
  const [hasBanner, setHasBanner] = useState(false);
  const [fetchError, setFetchError] = useState(source === "error");
  const topRef = useRef(null);

  // ── Socket.IO ──────────────────────────────────────────────────────────────
  const handleNewFeed = useCallback((item) => {
    setFeeds((prev) => {
      // Guard: don't duplicate if somehow already present
      if (prev.some((f) => f._id === item._id)) return prev;
      return [item, ...prev];
    });
    setNewIds((prev) => new Set([...prev, item._id]));
    // Remove flash after 4 s
    setTimeout(() => {
      setNewIds((prev) => {
        const next = new Set(prev);
        next.delete(item._id);
        return next;
      });
    }, 4000);

    setHasBanner(true);
    toast(`New update: "${item.title}"`, "success");
  }, []);

  const { connected, usersCount } = useSocket({ onNewFeed: handleNewFeed });

  const scrollToTop = () => {
    topRef.current?.scrollIntoView({ behavior: "smooth" });
    setHasBanner(false);
  };

  // ── Manual refresh ──────────────────────────────────────────────────────────
  const [refreshing, setRefreshing] = useState(false);
  const refresh = async () => {
    setRefreshing(true);
    try {
      const res = await fetch("/api/feed");
      const json = await res.json();
      if (!json.success) throw new Error(json.error);
      setFeeds(json.data);
      setFetchError(false);
      toast("Feed refreshed", "success");
    } catch {
      toast("Refresh failed", "error");
    } finally {
      setRefreshing(false);
    }
  };

  // ── Render ─────────────────────────────────────────────────────────────────
  return (
    <>
      <Head>
        <title>SyncUp — Coaching Feed</title>
        <meta name="description" content="Realtime coaching updates from your team" />
      </Head>

      <div className="page">
        <Navbar connected={connected} usersCount={usersCount} />

        {/* ── New-item banner ─────────────────────────────────────────────── */}
        {hasBanner && (
          <button
            onClick={scrollToTop}
            style={{
              position: "fixed",
              top: "70px",
              left: "50%",
              transform: "translateX(-50%)",
              zIndex: 200,
              background: "var(--green)",
              color: "#000",
              border: "none",
              borderRadius: "999px",
              padding: "8px 20px",
              fontFamily: "var(--font-mono)",
              fontSize: "0.75rem",
              letterSpacing: "0.06em",
              cursor: "pointer",
              boxShadow: "0 4px 20px rgba(0,232,122,0.4)",
              animation: "card-in 0.3s ease both",
            }}
          >
            ↑ New update arrived
          </button>
        )}

        <main style={{ flex: 1, paddingBottom: "60px" }}>
          <div ref={topRef} />

          {/* ── Page header ──────────────────────────────────────────────── */}
          <div
            style={{
              borderBottom: "1px solid var(--border)",
              paddingTop: "40px",
              paddingBottom: "32px",
              marginBottom: "32px",
            }}
          >
            <div className="container">
              <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", gap: "16px", flexWrap: "wrap" }}>
                <div>
                  <h1
                    style={{
                      fontFamily: "var(--font-display)",
                      fontSize: "clamp(1.8rem, 4vw, 2.6rem)",
                      fontWeight: 800,
                      letterSpacing: "-0.02em",
                      lineHeight: 1.1,
                      marginBottom: "8px",
                    }}
                  >
                    Coaching{" "}
                    <span className="text-green">Feed</span>
                  </h1>
                  <p style={{ color: "var(--text-muted)", fontSize: "0.85rem", fontFamily: "var(--font-mono)" }}>
                    {feeds.length} update{feeds.length !== 1 ? "s" : ""} · realtime · {source === "cache" ? "⚡ cached" : "🗄 db"}
                  </p>
                </div>

                <button
                  className="btn btn--ghost"
                  onClick={refresh}
                  disabled={refreshing}
                  style={{ flexShrink: 0 }}
                >
                  {refreshing ? "↻ Refreshing…" : "↻ Refresh"}
                </button>
              </div>
            </div>
          </div>

          {/* ── Feed list ─────────────────────────────────────────────────── */}
          <div className="container">
            {fetchError && (
              <div
                style={{
                  background: "rgba(255,71,87,0.08)",
                  border: "1px solid rgba(255,71,87,0.3)",
                  borderRadius: "var(--radius-lg)",
                  padding: "24px",
                  textAlign: "center",
                  color: "var(--red)",
                  fontFamily: "var(--font-mono)",
                  fontSize: "0.85rem",
                }}
              >
                ⚠ Could not load feed. Check your server connection.
                <br />
                <button
                  className="btn btn--ghost"
                  onClick={refresh}
                  style={{ marginTop: "12px" }}
                >
                  Retry
                </button>
              </div>
            )}

            {!fetchError && feeds.length === 0 && (
              <div
                style={{
                  textAlign: "center",
                  paddingTop: "80px",
                  color: "var(--text-muted)",
                }}
              >
                <div style={{ fontSize: "2.5rem", marginBottom: "16px" }}>📭</div>
                <p style={{ fontFamily: "var(--font-mono)", fontSize: "0.85rem" }}>
                  No coaching updates yet.
                </p>
                <p style={{ fontSize: "0.8rem", marginTop: "6px" }}>
                  Head to <strong style={{ color: "var(--text-secondary)" }}>/admin</strong> to post the first one.
                </p>
              </div>
            )}

            <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
              {feeds.map((item) => (
                <FeedCard
                  key={item._id}
                  item={item}
                  isNew={newIds.has(item._id)}
                />
              ))}
            </div>
          </div>
        </main>
      </div>

      <ToastContainer />
    </>
  );
}
