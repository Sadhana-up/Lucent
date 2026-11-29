import { NextRequest } from "next/server";
import { auth } from "@/lib/auth";
import { rateLimit, getClientIp } from "@/lib/rate-limit";

export const runtime = "nodejs";

const BACKEND_URL = process.env.CHAT_BACKEND_URL ?? "http://localhost:8000";
const INTERNAL_API_KEY = process.env.INTERNAL_API_KEY ?? "";

export async function POST(req: NextRequest) {
  // 1. Rate limit per client IP
  const ip = getClientIp(req);
  const { allowed, remaining, retryAfterMs } = rateLimit(`chat:${ip}`);
  if (!allowed) {
    return new Response(
      JSON.stringify({ error: "Rate limit exceeded. Try again later." }),
      {
        status: 429,
        headers: {
          "Content-Type": "application/json",
          "Retry-After": String(Math.ceil(retryAfterMs / 1000)),
          "X-RateLimit-Limit": "15",
          "X-RateLimit-Remaining": "0",
        },
      },
    );
  }

  // 2. Validate session - must be authenticated
  let session;
  try {
    session = await auth.api.getSession({ headers: req.headers });
  } catch {
    return new Response(JSON.stringify({ error: "Invalid session" }), {
      status: 401,
      headers: { "Content-Type": "application/json" },
    });
  }

  if (!session?.user) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), {
      status: 401,
      headers: { "Content-Type": "application/json" },
    });
  }

  let body: { session_id?: string | null; message?: string; images?: { mime_type: string; data: string }[] };
  try {
    body = await req.json();
  } catch {
    return new Response(JSON.stringify({ error: "Invalid JSON body" }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  console.log("[route.ts] Received request:", {
    session_id: body.session_id,
    message: body.message?.slice(0, 80),
    imageCount: body.images?.length ?? 0,
  });

  if (!body.message || typeof body.message !== "string") {
    return new Response(JSON.stringify({ error: "message is required" }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  console.log("[route.ts] Forwarding to backend:", `${BACKEND_URL}/chat/stream`);
  let backendRes: Response;
  try {
    backendRes = await fetch(`${BACKEND_URL}/chat/stream`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(INTERNAL_API_KEY ? { "X-API-Key": INTERNAL_API_KEY } : {}),
      },
      body: JSON.stringify({
        session_id: body.session_id ?? null,
        user_id: session.user.id,
        message: body.message,
        images: body.images ?? null,
      }),
    });
    console.log("[route.ts] Backend response status:", backendRes.status);
  } catch (err) {
    console.error("[route.ts] Failed to reach backend:", err);
    return new Response(
      JSON.stringify({ error: `Could not reach chat backend: ${String(err)}` }),
      { status: 502, headers: { "Content-Type": "application/json" } }
    );
  }

  if (!backendRes.ok) {
    const detail = await backendRes.text().catch(() => "");
    console.error("[route.ts] Backend returned error:", backendRes.status, detail);
    return new Response(
      JSON.stringify({ error: detail || `Backend returned ${backendRes.status}` }),
      { status: backendRes.status, headers: { "Content-Type": "application/json" } }
    );
  }

  if (!backendRes.body) {
    return new Response(JSON.stringify({ error: "Backend returned an empty response" }), {
      status: 502,
      headers: { "Content-Type": "application/json" },
    });
  }

  console.log("[route.ts] Streaming backend response to client");

  // Straight passthrough: FastAPI already emits well-formed
  // "data: {...}\n\n" SSE frames, so there's nothing to re-encode here —
  // we just relay the ReadableStream as-is.
  return new Response(backendRes.body, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-RateLimit-Limit": "15",
      "X-RateLimit-Remaining": String(remaining),
    },
  });
}
