// components/Toast.jsx
import { useEffect, useState } from "react";

let _addToast = null;

export function toast(message, type = "success") {
  _addToast?.({ message, type, id: Date.now() + Math.random() });
}

export default function ToastContainer() {
  const [toasts, setToasts] = useState([]);

  useEffect(() => {
    _addToast = (t) => {
      setToasts((prev) => [...prev, t]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((x) => x.id !== t.id));
      }, 3500);
    };
    return () => { _addToast = null; };
  }, []);

  if (!toasts.length) return null;

  const icons = { success: "✓", error: "✕", info: "ℹ" };

  return (
    <div className="toast-container">
      {toasts.map((t) => (
        <div key={t.id} className={`toast toast--${t.type}`}>
          <span style={{ color: t.type === "error" ? "var(--red)" : "var(--green)", fontWeight: 700 }}>
            {icons[t.type] ?? "•"}
          </span>
          {t.message}
        </div>
      ))}
    </div>
  );
}
