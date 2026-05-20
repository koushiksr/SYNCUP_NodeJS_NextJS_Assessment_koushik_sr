// components/FeedCard.jsx

const CATEGORY_LABELS = {
  motivation: "Motivation",
  drill: "Drill",
  nutrition: "Nutrition",
  recovery: "Recovery",
  strategy: "Strategy",
  mindset: "Mindset",
};

function timeAgo(dateStr) {
  const diff = Date.now() - new Date(dateStr).getTime();
  const s = Math.floor(diff / 1000);
  if (s < 60) return `${s}s ago`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  return new Date(dateStr).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}

export default function FeedCard({ item, isNew = false }) {
  const cardClass = [
    "feed-card",
    isNew ? "feed-card--new" : "",
    item.pinned ? "feed-card--pinned" : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <article className={cardClass}>
      <div className="feed-card__header">
        <h3 className="feed-card__title">{item.title}</h3>
        {item.pinned && <span className="pin-icon" title="Pinned">📌</span>}
      </div>

      <p className="feed-card__content">{item.content}</p>

      <div className="feed-card__meta">
        <span className={`badge badge--${item.category}`}>
          {CATEGORY_LABELS[item.category] ?? item.category}
        </span>

        <span className="feed-card__author">— {item.author}</span>

        <span className="feed-card__time" title={new Date(item.createdAt).toLocaleString()}>
          {timeAgo(item.createdAt)}
        </span>

        {isNew && (
          <span
            style={{
              marginLeft: "auto",
              fontSize: "0.65rem",
              fontFamily: "var(--font-mono)",
              color: "var(--green)",
              letterSpacing: "0.08em",
              textTransform: "uppercase",
            }}
          >
            ✦ New
          </span>
        )}
      </div>

      {item.tags?.length > 0 && (
        <div style={{ display: "flex", gap: "6px", flexWrap: "wrap", marginTop: "12px" }}>
          {item.tags.map((tag) => (
            <span
              key={tag}
              style={{
                fontFamily: "var(--font-mono)",
                fontSize: "0.65rem",
                color: "var(--text-muted)",
                background: "var(--bg)",
                border: "1px solid var(--border)",
                borderRadius: "4px",
                padding: "2px 7px",
              }}
            >
              #{tag}
            </span>
          ))}
        </div>
      )}
    </article>
  );
}
