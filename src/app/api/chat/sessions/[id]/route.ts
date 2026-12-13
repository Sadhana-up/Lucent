import { NextRequest } from "next/server";
import { auth } from "@/lib/auth";

export const runtime = "nodejs";

const BACKEND_URL = process.env.CHAT_BACKEND_URL ?? "http://localhost:8000";
const INTERNAL_API_KEY = process.env.INTERNAL_API_KEY ?? "";

async function authenticate(req: NextRequest) {
  let session;
  try {
    session = await auth.api.getSession({ headers: req.headers });
  } catch {
    return null;
  }
  return session?.user ? session : null;
}

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await authenticate(req);
  if (!session?.user) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), {
      status: 401,
      headers: { "Content-Type": "application/json" },
    });
  }

  const { id } = await params;
  const url = `${BACKEND_URL}/sessions/${encodeURIComponent(id)}?user_id=${encodeURIComponent(session.user.id)}`;

  let backendRes: Response;
  try {
    backendRes = await fetch(url, {
      method: "GET",
      headers: {
        ...(INTERNAL_API_KEY ? { "X-API-Key": INTERNAL_API_KEY } : {}),
      },
      signal: AbortSignal.timeout(15_000),
    });
  } catch (err) {
    console.error("[session route] Failed to reach backend:", err instanceof Error ? err.name : "error");
    return new Response(
      JSON.stringify({ error: "The assistant is temporarily unavailable.", code: "AI_UNAVAILABLE" }),
      { status: 502, headers: { "Content-Type": "application/json" } }
    );
  }

  if (backendRes.status === 404) {
    return new Response(JSON.stringify({ error: "Conversation not found", code: "SESSION_NOT_FOUND" }), {
      status: 404,
      headers: { "Content-Type": "application/json" },
    });
  }

  if (!backendRes.ok) {
    const detail = await backendRes.text().catch(() => "");
    console.error("[session route] Backend returned error:", backendRes.status, detail.slice(0, 500));
    return new Response(
      JSON.stringify({
        error: "Could not load this conversation. Please try again.",
        code: "AI_UNAVAILABLE",
      }),
      { status: backendRes.status === 503 ? 503 : 502, headers: { "Content-Type": "application/json" } }
    );
  }

  const data = await backendRes.json();
  return new Response(JSON.stringify(data), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await authenticate(req);
  if (!session?.user) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), {
      status: 401,
      headers: { "Content-Type": "application/json" },
    });
  }

  const { id } = await params;
  const url = `${BACKEND_URL}/sessions/${encodeURIComponent(id)}?user_id=${encodeURIComponent(session.user.id)}`;

  let backendRes: Response;
  try {
    backendRes = await fetch(url, {
      method: "DELETE",
      headers: {
        ...(INTERNAL_API_KEY ? { "X-API-Key": INTERNAL_API_KEY } : {}),
      },
      signal: AbortSignal.timeout(15_000),
    });
  } catch (err) {
    console.error("[session route] Failed to reach backend:", err instanceof Error ? err.name : "error");
    return new Response(
      JSON.stringify({ error: "The assistant is temporarily unavailable.", code: "AI_UNAVAILABLE" }),
      { status: 502, headers: { "Content-Type": "application/json" } }
    );
  }

  if (!backendRes.ok) {
    const detail = await backendRes.text().catch(() => "");
    console.error("[session route] Backend returned error:", backendRes.status, detail.slice(0, 500));
    return new Response(
      JSON.stringify({
        error: "Could not delete this conversation. Please try again.",
        code: "AI_UNAVAILABLE",
      }),
      { status: backendRes.status === 503 ? 503 : 502, headers: { "Content-Type": "application/json" } }
    );
  }

  const data = await backendRes.json();
  return new Response(JSON.stringify(data), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
}
