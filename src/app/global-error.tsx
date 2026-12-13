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
      <body
        style={{
          margin: 0,
          background: "#FAF6F0",
          color: "#1A1D21",
          fontFamily: "Plus Jakarta Sans, system-ui, sans-serif",
        }}
      >
        <main
          role="alert"
          style={{
            minHeight: "100vh",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: 24,
          }}
        >
          <div
            style={{
              maxWidth: 440,
              width: "100%",
              textAlign: "center",
              background: "#FFFFFF",
              border: "1px solid #EAE2D9",
              borderRadius: 20,
              padding: 36,
            }}
          >
            <h1 style={{ fontSize: 22, fontWeight: 700, margin: "0 0 8px", color: "#1A1D21" }}>
              Lucent hit an unexpected error
            </h1>
            <p style={{ fontSize: 14, lineHeight: 1.6, color: "#4A4E54", margin: "0 0 24px" }}>
              Please reload the page. If the problem continues, return to the home page in a moment.
            </p>
            <button
              type="button"
              onClick={reset}
              style={{
                background: "#2D5A3D",
                color: "#FFFFFF",
                border: 0,
                borderRadius: 12,
                minHeight: 44,
                padding: "10px 22px",
                fontWeight: 600,
                fontSize: 14,
                cursor: "pointer",
              }}
            >
              Reload Page
            </button>
          </div>
        </main>
      </body>
    </html>
  );
}
