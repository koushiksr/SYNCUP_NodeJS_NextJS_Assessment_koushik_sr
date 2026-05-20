/**
 * pages/admin.js — Admin / Post Feed page
 *
 * Features:
 *  - Form to create coaching feed items (title, content, category, author, tags, pin)
 *  - Optimistic feedback (spinner while submitting, toast on result)
 *  - Quick-preview of the card as it will appear on the feed
 *  - Recent posts sidebar (last 5 from API)
 *  - Socket.IO connection status in navbar
 */

import { useState, useEffect } from "react";
import Head from "next/head";
import Navbar from "../components/Navbar";
import FeedCard from "../components/FeedCard";
import ToastContainer, { toast } from "../components/Toast";
import { useSocket } from "../hooks/useSocket";

const CATEGORIES = ["motivation", "drill", "nutrition", "recovery", "strategy", "mindset"];

const EMPTY_FORM = {
  title: "",
  content: "",
  category: "motivation",
  author: "",
  tags: "",
  pinned: false,
};

export default function AdminPage() {
  const [form, setForm] = useState(EMPTY_FORM);
  const [submitting, setSubmitting] = useState(false);
  const [errors, setErrors] = useState({});
  const [recentPosts, setRecentPosts] = useState([]);
  const [loadingRecent, setLoadingRecent] = useState(true);

  const { connected, usersCount } = useSocket();

  // ── Fetch recent posts for sidebar ────────────────────────────────────────
  useEffect(() => {
    fetch("/api/feed")
      .then((r) => r.json())
      .then((json) => {
        if (json.success) setRecentPosts(json.data.slice(0, 5));
      })
      .catch(() => {})
      .finally(() => setLoadingRecent(false));
  }, []);

  // ── Form helpers ──────────────────────────────────────────────────────────
  const set = (field) => (e) => {
    const value = e.target.type === "checkbox" ? e.target.checked : e.target.value;
    setForm((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) setErrors((prev) => ({ ...prev, [field]: null }));
  };

  const validate = () => {
    const errs = {};
    if (!form.title.trim()) errs.title = "Title is required";
    else if (form.title.length > 120) errs.title = "Max 120 characters";
    if (!form.content.trim()) errs.content = "Content is required";
    else if (form.content.length > 2000) errs.content = "Max 2000 characters";
    return errs;
  };

  // ── Submit ─────────────────────────────────────────────────────────────────
  const handleSubmit = async () => {
    const errs = validate();
    if (Object.keys(errs).length) {
      setErrors(errs);
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        ...form,
        author: form.author.trim() || "Coach",
        tags: form.tags
          .split(",")
          .map((t) => t.trim())
          .filter(Boolean),
      };

      const res = await fetch("/api/feed", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const json = await res.json();

      if (!res.ok || !json.success) {
        throw new Error(json.error || "Unknown error");
      }

      toast(`"${json.data.title}" published!`, "success");
      setForm(EMPTY_FORM);
      setErrors({});
      // Update recent posts
      setRecentPosts((prev) => [json.data, ...prev].slice(0, 5));
    } catch (err) {
      toast(err.message || "Failed to publish", "error");
    } finally {
      setSubmitting(false);
    }
  };

  // ── Preview data ───────────────────────────────────────────────────────────
  const preview = {
    _id: "preview",
    title: form.title || "Your title will appear here…",
    content: form.content || "Your coaching update content will appear here…",
    category: form.category,
    author: form.author || "Coach",
    tags: form.tags ? form.tags.split(",").map((t) => t.trim()).filter(Boolean) : [],
    pinned: form.pinned,
    createdAt: new Date().toISOString(),
  };

  // ─────────────────────────────────────────────────────────────────────────
  return (
    <>
      <Head>
        <title>Admin — SyncUp</title>
      </Head>

      <div className="page">
        <Navbar connected={connected} usersCount={usersCount} />

        <main style={{ flex: 1, paddingTop: "40px", paddingBottom: "60px" }}>
          <div className="container--wide">

            {/* ── Page header ──────────────────────────────────────────── */}
            <div style={{ marginBottom: "36px" }}>
              <h1
                style={{
                  fontFamily: "var(--font-display)",
                  fontSize: "clamp(1.6rem, 3.5vw, 2.2rem)",
                  fontWeight: 800,
                  letterSpacing: "-0.02em",
                  marginBottom: "6px",
                }}
              >
                Post an <span className="text-green">Update</span>
              </h1>
              <p style={{ color: "var(--text-muted)", fontSize: "0.82rem", fontFamily: "var(--font-mono)" }}>
                Updates broadcast to all connected clients instantly via WebSocket.
              </p>
            </div>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "1fr 340px",
                gap: "28px",
                alignItems: "start",
              }}
            >
              {/* ── Left: Form ─────────────────────────────────────────── */}
              <div
                style={{
                  background: "var(--bg-card)",
                  border: "1px solid var(--border)",
                  borderRadius: "var(--radius-lg)",
                  padding: "28px",
                  display: "flex",
                  flexDirection: "column",
                  gap: "20px",
                }}
              >
                {/* Title */}
                <div className="form-group">
                  <label className="form-label">Title *</label>
                  <input
                    className="form-input"
                    placeholder="e.g. Focus on your recovery today"
                    value={form.title}
                    onChange={set("title")}
                    maxLength={120}
                  />
                  {errors.title && (
                    <span style={{ color: "var(--red)", fontSize: "0.75rem" }}>{errors.title}</span>
                  )}
                  <span style={{ color: "var(--text-muted)", fontSize: "0.68rem", fontFamily: "var(--font-mono)" }}>
                    {form.title.length} / 120
                  </span>
                </div>

                {/* Content */}
                <div className="form-group">
                  <label className="form-label">Content *</label>
                  <textarea
                    className="form-textarea"
                    placeholder="Write your coaching message here…"
                    value={form.content}
                    onChange={set("content")}
                    maxLength={2000}
                  />
                  {errors.content && (
                    <span style={{ color: "var(--red)", fontSize: "0.75rem" }}>{errors.content}</span>
                  )}
                  <span style={{ color: "var(--text-muted)", fontSize: "0.68rem", fontFamily: "var(--font-mono)" }}>
                    {form.content.length} / 2000
                  </span>
                </div>

                {/* Category + Author row */}
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px" }}>
                  <div className="form-group">
                    <label className="form-label">Category</label>
                    <select className="form-select" value={form.category} onChange={set("category")}>
                      {CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {c.charAt(0).toUpperCase() + c.slice(1)}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="form-group">
                    <label className="form-label">Author</label>
                    <input
                      className="form-input"
                      placeholder="Coach"
                      value={form.author}
                      onChange={set("author")}
                      maxLength={60}
                    />
                  </div>
                </div>

                {/* Tags */}
                <div className="form-group">
                  <label className="form-label">Tags <span style={{ color: "var(--text-muted)" }}>(comma-separated)</span></label>
                  <input
                    className="form-input"
                    placeholder="e.g. week3, sprint, mental"
                    value={form.tags}
                    onChange={set("tags")}
                  />
                </div>

                {/* Pinned */}
                <label
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "10px",
                    cursor: "pointer",
                    userSelect: "none",
                  }}
                >
                  <input
                    type="checkbox"
                    checked={form.pinned}
                    onChange={set("pinned")}
                    style={{ accentColor: "var(--green)", width: "16px", height: "16px" }}
                  />
                  <span style={{ fontFamily: "var(--font-mono)", fontSize: "0.78rem", color: "var(--text-secondary)" }}>
                    📌 Pin this update (appears at the top of the feed)
                  </span>
                </label>

                <hr className="divider" />

                {/* Submit */}
                <button
                  className="btn btn--primary"
                  onClick={handleSubmit}
                  disabled={submitting}
                  style={{ width: "100%", padding: "13px" }}
                >
                  {submitting ? (
                    <>
                      <span style={{ animation: "spin 0.8s linear infinite", display: "inline-block" }}>◌</span>
                      Publishing…
                    </>
                  ) : (
                    "⚡ Publish Update"
                  )}
                </button>

                <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
              </div>

              {/* ── Right: Preview + Recent ────────────────────────────── */}
              <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>

                {/* Preview */}
                <section>
                  <p
                    style={{
                      fontFamily: "var(--font-mono)",
                      fontSize: "0.7rem",
                      color: "var(--text-muted)",
                      letterSpacing: "0.08em",
                      textTransform: "uppercase",
                      marginBottom: "10px",
                    }}
                  >
                    Live Preview
                  </p>
                  <FeedCard item={preview} />
                </section>

                {/* Recent posts */}
                <section>
                  <p
                    style={{
                      fontFamily: "var(--font-mono)",
                      fontSize: "0.7rem",
                      color: "var(--text-muted)",
                      letterSpacing: "0.08em",
                      textTransform: "uppercase",
                      marginBottom: "10px",
                    }}
                  >
                    Recent Posts
                  </p>

                  {loadingRecent && (
                    <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                      {[1, 2, 3].map((i) => (
                        <div key={i} className="skeleton" style={{ height: "60px" }} />
                      ))}
                    </div>
                  )}

                  {!loadingRecent && recentPosts.length === 0 && (
                    <p style={{ color: "var(--text-muted)", fontSize: "0.8rem", fontFamily: "var(--font-mono)" }}>
                      No posts yet.
                    </p>
                  )}

                  <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                    {recentPosts.map((item) => (
                      <div
                        key={item._id}
                        style={{
                          background: "var(--bg-card)",
                          border: "1px solid var(--border)",
                          borderRadius: "var(--radius)",
                          padding: "12px 14px",
                        }}
                      >
                        <div style={{ fontFamily: "var(--font-display)", fontSize: "0.82rem", fontWeight: 600, marginBottom: "4px" }}>
                          {item.title}
                        </div>
                        <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
                          <span className={`badge badge--${item.category}`} style={{ fontSize: "0.6rem", padding: "2px 7px" }}>
                            {item.category}
                          </span>
                          <span style={{ fontFamily: "var(--font-mono)", fontSize: "0.65rem", color: "var(--text-muted)" }}>
                            {new Date(item.createdAt).toLocaleDateString("en-IN")}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              </div>
            </div>
          </div>
        </main>
      </div>

      <ToastContainer />
    </>
  );
}
