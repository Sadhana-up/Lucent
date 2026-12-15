"use client";

import { useEffect } from "react";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Global application error", error);
  }, [error]);

  return (
    <html lang="en">
      <body style={{ margin: 0, background: "#FAF6F0", fontFamily: "system-ui, sans-serif" }}>
        <main style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", padding: 24 }}>
          <div style={{ maxWidth: 420, textAlign: "center", background: "#fff", border: "1px solid #EAE2D9", borderRadius: 24, padding: 40 }}>
            <h1 style={{ fontSize: 24, margin: "0 0 8px", color: "#1A1D21" }}>Lucent hit an unexpected error</h1>
            <p style={{ fontSize: 14, color: "#5A5F6B", margin: "0 0 24px" }}>
              Please reload the page. If the problem continues, try again in a moment.
            </p>
            <button
              type="button"
              onClick={reset}
              style={{ background: "#2D5A3D", color: "#fff", border: 0, borderRadius: 12, padding: "12px 20px", fontWeight: 600, cursor: "pointer" }}
            >
              Reload
            </button>
          </div>
        </main>
      </body>
    </html>
  );
}
