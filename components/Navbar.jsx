// components/Navbar.jsx
import Link from "next/link";
import { useRouter } from "next/router";

export default function Navbar({ connected, usersCount }) {
  const { pathname } = useRouter();

  return (
    <nav className="navbar">
      <div className="container--wide navbar__inner">
        <Link href="/" className="navbar__logo">
          SYNC<span>UP</span>
        </Link>

        <div className="navbar__links">
          <Link
            href="/"
            className={`navbar__link ${pathname === "/" ? "navbar__link--active" : ""}`}
          >
            Feed
          </Link>
          <Link
            href="/admin"
            className={`navbar__link ${pathname === "/admin" ? "navbar__link--active" : ""}`}
          >
            Admin
          </Link>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
          {usersCount > 0 && (
            <span
              className="mono text-muted"
              style={{ fontSize: "0.72rem" }}
              title="Connected viewers"
            >
              👥 {usersCount}
            </span>
          )}
          <span className={`status-pill ${connected ? "status-pill--live" : "status-pill--offline"}`}>
            <span className="status-pill__dot" />
            {connected ? "live" : "offline"}
          </span>
        </div>
      </div>
    </nav>
  );
}
