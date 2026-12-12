import { NextRequest } from "next/server";
import { auth } from "@/lib/auth";
import { rateLimitDb } from "@/lib/rate-limit-db";
import { ChatImageError, validateChatImages } from "@/lib/ai-images";

export const runtime = "nodejs";

const BACKEND_URL = process.env.CHAT_BACKEND_URL ?? "http://localhost:8000";
const INTERNAL_API_KEY = process.env.INTERNAL_API_KEY ?? "";

function jsonError(message: string, status: number, headers?: HeadersInit): Response {
  return new Response(JSON.stringify({ error: message }), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

export async function POST(req: NextRequest) {
  let session;
  try {
    session = await auth.api.getSession({ headers: req.headers });
  } catch {
    return jsonError("Invalid session", 401);
  }
  if (!session?.user) return jsonError("Unauthorized", 401);

  const limited = await rateLimitDb(`chat:${session.user.id}`, {
    windowMs: 60_000,
    max: 15,
  });
  if (!limited.allowed) {
    return jsonError("Rate limit exceeded. Try again later.", 429, {
      "Retry-After": String(Math.max(1, Math.ceil(limited.retryAfterMs / 1000))),
      "X-RateLimit-Limit": String(limited.limit),
      "X-RateLimit-Remaining": "0",
    });
  }

  let body: {
    session_id?: string | null;
    message?: string;
    images?: { mime_type?: unknown; data?: unknown }[];
  };
  try {
    body = await req.json();
  } catch {
    return jsonError("Invalid JSON body", 400);
  }

  if (!body.message || typeof body.message !== "string") {
    return jsonError("message is required", 400);
  }
  if (body.message.length > 8000) {
    return jsonError("Message is too long (8000 characters maximum).", 400);
  }

  let images: { mime_type: string; data: string }[];
  try {
    images = validateChatImages(body.images);
  } catch (error) {
    if (error instanceof ChatImageError) return jsonError(error.message, 400);
    return jsonError("Invalid image attachment", 400);
  }

  if (!INTERNAL_API_KEY && process.env.NODE_ENV === "production") {
    console.error("CHAT_BACKEND unavailable: INTERNAL_API_KEY is not configured");
    return jsonError("The assistant is temporarily unavailable.", 503);
  }

  let backendRes: Response;
  try {
    backendRes = await fetch(`${BACKEND_URL}/chat/stream`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(INTERNAL_API_KEY ? { "X-API-Key": INTERNAL_API_KEY } : {}),
      },
      body: JSON.stringify({
        session_id: typeof body.session_id === "string" ? body.session_id : null,
        user_id: session.user.id,
        message: body.message,
        images: images.length ? images : null,
      }),
    });
  } catch (error) {
    console.error("[chat] backend unreachable", error);
    return jsonError("The assistant is temporarily unavailable.", 502);
  }

  if (!backendRes.ok) {
    const detail = await backendRes.text().catch(() => "");
    console.error("[chat] backend error", { status: backendRes.status, detail: detail.slice(0, 500) });
    return jsonError("The assistant is temporarily unavailable.", 502);
  }

  if (!backendRes.body) {
    return jsonError("The assistant returned an empty response.", 502);
  }

  return new Response(backendRes.body, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-RateLimit-Limit": String(limited.limit),
      "X-RateLimit-Remaining": String(limited.remaining),
    },
  });
}
