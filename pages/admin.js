import { useState } from "react";
import Head from "next/head";
import Navbar from "../components/Navbar";
import ToastContainer, { toast } from "../components/Toast";

const CATEGORY_OPTIONS = [
  "motivation",
  "drill",
  "nutrition",
  "recovery",
  "strategy",
  "mindset",
];

export default function AdminPage() {
  const [form, setForm] = useState({
    title: "",
    content: "",
    category: "motivation",
    author: "Coach",
    tags: "",
    pinned: false,
  });
  const [status, setStatus] = useState(null);

  async function handleSubmit(e) {
    e.preventDefault();
    setStatus("sending");

    try {
      const payload = {
        title: form.title,
        content: form.content,
        category: form.category,
        author: form.author,
        tags: form.tags.split(",").map((t) => t.trim()).filter(Boolean),
        pinned: form.pinned,
      };

      const res = await fetch("/api/feed", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const json = await res.json();
      if (res.ok) {
        setStatus("ok");
        setForm({ title: "", content: "", category: "motivation", author: "Coach", tags: "", pinned: false });
        toast("Feed created successfully", "success");
      } else {
        setStatus(json.error || "error");
        toast(json.error || "Failed to create feed", "error");
      }
    } catch (err) {
      setStatus(err.message || "error");
      toast(err.message || "Failed to create feed", "error");
    }
  }

  return (
    <>
      <Head>
        <title>SyncUp — Admin</title>
        <meta name="description" content="Admin page for posting realtime coaching feed updates" />
      </Head>

      <div className="page">
        <Navbar connected={true} usersCount={0} />

        <main style={{ flex: 1, paddingBottom: "60px" }}>
          <div className="container">
            <div style={{ paddingTop: "40px", paddingBottom: "32px", marginBottom: "32px" }}>
              <h1 style={{ fontFamily: "var(--font-display)", fontSize: "clamp(2rem, 3vw, 2.6rem)", marginBottom: "10px" }}>
                Admin Dashboard
              </h1>
              <p style={{ color: "var(--text-muted)", fontSize: "0.95rem", fontFamily: "var(--font-mono)" }}>
                Create new coaching feed updates for the realtime feed.
              </p>
            </div>

            <div className="feed-card" style={{ maxWidth: 760 }}>
              <form onSubmit={handleSubmit} style={{ display: "grid", gap: "18px" }}>
                <div className="form-group">
                  <label className="form-label" htmlFor="title">
                    Title
                  </label>
                  <input
                    id="title"
                    className="form-input"
                    value={form.title}
                    onChange={(e) => setForm({ ...form, title: e.target.value })}
                    required
                  />
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="content">
                    Content
                  </label>
                  <textarea
                    id="content"
                    className="form-textarea"
                    value={form.content}
                    onChange={(e) => setForm({ ...form, content: e.target.value })}
                    rows={6}
                    required
                  />
                </div>

                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px" }}>
                  <div className="form-group">
                    <label className="form-label" htmlFor="category">
                      Category
                    </label>
                    <select
                      id="category"
                      className="form-input"
                      value={form.category}
                      onChange={(e) => setForm({ ...form, category: e.target.value })}
                    >
                      {CATEGORY_OPTIONS.map((option) => (
                        <option key={option} value={option}>
                          {option}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="form-group">
                    <label className="form-label" htmlFor="author">
                      Author
                    </label>
                    <input
                      id="author"
                      className="form-input"
                      value={form.author}
                      onChange={(e) => setForm({ ...form, author: e.target.value })}
                    />
                  </div>
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="tags">
                    Tags (comma-separated)
                  </label>
                  <input
                    id="tags"
                    className="form-input"
                    value={form.tags}
                    onChange={(e) => setForm({ ...form, tags: e.target.value })}
                  />
                </div>

                <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                  <label style={{ display: "flex", alignItems: "center", gap: "8px", color: "var(--text-secondary)", fontFamily: "var(--font-mono)", fontSize: "0.85rem" }}>
                    <input
                      type="checkbox"
                      checked={form.pinned}
                      onChange={(e) => setForm({ ...form, pinned: e.target.checked })}
                    />
                    Pin this item
                  </label>
                </div>

                <div style={{ display: "flex", gap: "12px", flexWrap: "wrap", alignItems: "center" }}>
                  <button type="submit" className="btn btn--primary">
                    {status === "sending" ? "Posting…" : "Post update"}
                  </button>
                  <span style={{ color: status === "ok" ? "var(--green)" : "var(--text-secondary)", fontFamily: "var(--font-mono)", fontSize: "0.9rem" }}>
                    {status === "ok"
                      ? "Posted successfully"
                      : status === "sending"
                      ? "Sending..."
                      : status && status !== "ok"
                      ? status
                      : ""}
                  </span>
                </div>
              </form>
            </div>
          </div>
        </main>
      </div>

      <ToastContainer />
    </>
  );
}
