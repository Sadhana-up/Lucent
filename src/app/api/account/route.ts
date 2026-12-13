import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { rateLimitDb } from "@/lib/rate-limit-db";
import {
  AccountDeletionError,
  deleteAccount,
} from "@/lib/account-deletion";
import { processOutboxBatch } from "@/lib/outbox";

const FRESH_SESSION_MS = 15 * 60 * 1000;

function clearAuthCookies(response: NextResponse): void {
  for (const name of [
    "better-auth.session_token",
    "__Secure-better-auth.session_token",
    "better-auth.session_data",
    "__Secure-better-auth.session_data",
  ]) {
    response.cookies.set({
      name,
      value: "",
      maxAge: 0,
      path: "/",
      httpOnly: true,
      sameSite: "lax",
      secure: name.startsWith("__Secure-"),
    });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const session = await auth.api.getSession({ headers: request.headers });
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const limited = await rateLimitDb(`account:delete:${session.user.id}`, {
      windowMs: 15 * 60 * 1000,
      max: 3,
    });
    if (!limited.allowed) {
      return NextResponse.json(
        { error: "Too many deletion attempts. Please wait and try again." },
        {
          status: 429,
          headers: {
            "Retry-After": String(Math.max(1, Math.ceil(limited.retryAfterMs / 1000))),
          },
        },
      );
    }

    const body = await request.json().catch(() => null);
    if (!body || body.confirm !== "DELETE") {
      return NextResponse.json(
        { error: 'Type DELETE to confirm account deletion.', code: "CONFIRM_REQUIRED" },
        { status: 400 },
      );
    }

    const confirmEmail =
      typeof body.confirmEmail === "string" ? body.confirmEmail.trim().toLowerCase() : "";
    if (!confirmEmail || confirmEmail !== session.user.email.toLowerCase()) {
      return NextResponse.json(
        { error: "The confirmation email does not match this account.", code: "EMAIL_MISMATCH" },
        { status: 400 },
      );
    }

    const credential = await prisma.account.findFirst({
      where: { userId: session.user.id, providerId: "credential" },
      select: { id: true },
    });

    if (credential) {
      const password = typeof body.password === "string" ? body.password : "";
      if (!password) {
        return NextResponse.json(
          { error: "Enter your password to delete this account.", code: "PASSWORD_REQUIRED" },
          { status: 400 },
        );
      }

      try {
        await auth.api.verifyPassword({
          body: { password },
          headers: request.headers,
        });
      } catch {
        return NextResponse.json(
          { error: "Incorrect password.", code: "INVALID_PASSWORD" },
          { status: 403 },
        );
      }
    } else {
      // OAuth-only accounts cannot prove identity with a password. Match Better
      // Auth's delete-user rule by requiring a recently authenticated session.
      const sessionAge = Date.now() - new Date(session.session.createdAt).getTime();
      if (sessionAge > FRESH_SESSION_MS) {
        return NextResponse.json(
          {
            error:
              "For security, sign in again before deleting a social-login account.",
            code: "SESSION_NOT_FRESH",
          },
          { status: 403 },
        );
      }
    }

    const result = await deleteAccount(session.user.id);
    // Attempt AI cleanup immediately, but never roll back a completed deletion
    // if the downstream service is down — report whether cleanup is still pending.
    await processOutboxBatch(5).catch((error) => {
      console.error("Outbox delivery after account deletion failed:", error);
    });
    const cleanup = await prisma.outboxEvent.findUnique({
      where: { dedupeKey: `account:${session.user.id}:ai-cleanup` },
      select: { status: true },
    });
    const aiCleanupPending = cleanup?.status !== "DONE";
    const response = NextResponse.json({
      ok: true,
      ...result,
      aiCleanupPending,
    });
    clearAuthCookies(response);
    return response;
  } catch (error) {
    if (error instanceof AccountDeletionError) {
      return NextResponse.json(
        { error: error.message, code: error.code },
        { status: error.status },
      );
    }
    console.error("Account deletion failed:", error);
    return NextResponse.json(
      { error: "Failed to delete account. Please try again or contact support." },
      { status: 500 },
    );
  }
}
