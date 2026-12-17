import { createPrivateKey, sign as cryptoSign } from "crypto";
import { betterAuth } from "better-auth";
import { createAuthMiddleware } from "better-auth/api";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { emailOTP, admin } from "better-auth/plugins";
import { nextCookies } from "better-auth/next-js";
import { expo } from "@better-auth/expo";
import { prisma as db } from "@/lib/prisma";
import { sendEmail } from "@/lib/email";

// ── Environment ─────────────────────────────────────────────
function getEnv(name: string, required = true): string | undefined {
  const value = process.env[name]?.trim();
  if (value) return value;
  if (required)
    throw new Error(`Missing required environment variable: ${name}`);
  return undefined;
}

// `next build` evaluates route modules before runtime secrets exist. Only in
// that explicit build phase do we fall back to non-secret placeholders; a real
// server start still fails fast if configuration is missing.
const isBuildPhase = process.env.LUCENT_BUILD === "1";
const baseURL = (getEnv("BETTER_AUTH_URL", !isBuildPhase) ?? "http://localhost:3000");
const appURL = getEnv("NEXT_PUBLIC_APP_URL", false) ?? baseURL;
const secret = (getEnv("BETTER_AUTH_SECRET", !isBuildPhase) ??
  "build-phase-placeholder-not-a-real-secret-000000");
const appName = getEnv("APP_NAME", false) ?? "SkincareApp";

const googleClientId = getEnv("GOOGLE_CLIENT_ID", false);
const googleClientSecret = getEnv("GOOGLE_CLIENT_SECRET", false);
const hasGoogle = Boolean(googleClientId && googleClientSecret);

// ── Sign in with Apple ─────────────────────────────────────
// Web uses a Service ID; native iOS uses the app bundle identifier.
const appleClientId = getEnv("APPLE_CLIENT_ID", false);
const appleBundleId = getEnv("APPLE_APP_BUNDLE_IDENTIFIER", false);
const appleTeamId = getEnv("APPLE_TEAM_ID", false);
const appleKeyId = getEnv("APPLE_KEY_ID", false);
const applePrivateKey = getEnv("APPLE_PRIVATE_KEY", false)?.replace(/\\n/g, "\n");
const appleStaticSecret = getEnv("APPLE_CLIENT_SECRET", false);

function createAppleClientSecret(): string | null {
  if (appleStaticSecret) return appleStaticSecret;
  if (!appleClientId || !appleTeamId || !appleKeyId || !applePrivateKey) return null;
  try {
    const now = Math.floor(Date.now() / 1000);
    const header = Buffer.from(
      JSON.stringify({ alg: "ES256", kid: appleKeyId }),
    ).toString("base64url");
    const payload = Buffer.from(
      JSON.stringify({
        iss: appleTeamId,
        iat: now,
        exp: now + 180 * 24 * 60 * 60,
        aud: "https://appleid.apple.com",
        sub: appleClientId,
      }),
    ).toString("base64url");
    const signingInput = `${header}.${payload}`;
    const key = createPrivateKey(applePrivateKey);
    const signature = cryptoSign("sha256", Buffer.from(signingInput), {
      key,
      dsaEncoding: "ieee-p1363",
    }).toString("base64url");
    return `${signingInput}.${signature}`;
  } catch (error) {
    console.error("[Auth] Failed to build Apple client secret", error);
    return null;
  }
}

const appleClientSecret = createAppleClientSecret();
const hasApple = Boolean(appleClientId && appleClientSecret);
const appleAudiences = [appleClientId, appleBundleId].filter(
  (value): value is string => Boolean(value),
);

export const auth = betterAuth({
  appName,
  baseURL,
  secret,

  database: prismaAdapter(db, {
    provider: "postgresql",
  }),

  // ── Email / Password ───────────────────────────────────────
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
    maxPasswordLength: 128,
    requireEmailVerification: false, // No email verification required

    // Forgot password — sends a reset link via email
    sendResetPassword: async ({ user, url }) => {
      await sendEmail({
        to: user.email,
        subject: "Reset your password",
        html: `
          <div style="font-family:system-ui,sans-serif;max-width:480px;margin:0 auto;padding:32px">
            <h2 style="color:#1e293b">Reset your password</h2>
            <p style="color:#64748b">Click the button below to set a new password for your account.</p>
            <a href="${url}"
               style="display:inline-block;padding:12px 24px;background:#6366f1;color:#fff;
                      border-radius:8px;text-decoration:none;font-weight:600;margin:16px 0">
              Reset Password
            </a>
            <p style="color:#94a3b8;font-size:12px">
              This link expires in 1 hour. If you didn't request this, ignore this email.
            </p>
          </div>
        `,
      }).catch((error: unknown) => {
        console.error("[Email Delivery Error] reset_password", error);
      });
    },
    revokeSessionsOnPasswordReset: true,
  },

  // ── Social Providers ───────────────────────────────────────
  socialProviders: {
    ...(hasGoogle
      ? {
          google: {
            clientId: googleClientId as string,
            clientSecret: googleClientSecret as string,
            prompt: "select_account",
            requireEmailVerification: true,
          },
        }
      : {}),
    ...(hasApple
      ? {
          apple: {
            clientId: appleAudiences,
            audience: appleAudiences,
            clientSecret: appleClientSecret as string,
            ...(appleBundleId ? { appBundleIdentifier: appleBundleId } : {}),
            requireEmailVerification: true,
          },
        }
      : {}),
  },

  // ── Session ────────────────────────────────────────────────
  session: {
    storeSessionInDatabase: true,
    expiresIn: 60 * 60 * 24 * 7, // 7 days
    updateAge: 60 * 60 * 24, // Refresh every 24h
    freshAge: 60 * 15, // 15 min for destructive actions
  },

  // ── Rate Limiting ──────────────────────────────────────────
  rateLimit: {
    enabled: true,
    window: 60,
    max: 20,
    storage: "database",  // persistent across restarts, no Redis needed
    customRules: {
      // Session reads are per-IP (all tabs/profiles on one machine share an IP),
      // so the global 20/min bucket locks normal users out.
      "/get-session": { window: 60, max: 120 },
      "/sign-in/email": { window: 60, max: 5 },
      "/sign-up/email": { window: 60, max: 3 },
      "/request-password-reset": { window: 60, max: 3 },
      "/email-otp/send-verification-otp": { window: 60, max: 3 },
      "/email-otp/verify-email": { window: 10, max: 5 },
      "/email-otp/request-password-reset": { window: 60, max: 3 },
      "/change-password": { window: 60, max: 5 },
    },
  },

  // ── Trusted Origins ────────────────────────────────────────
  trustedOrigins: Array.from(
    new Set([
      ...(process.env.NODE_ENV === "production" ? [] : ["http://localhost:3000"]),
      appURL,
      // Mobile app deep link (app.json "scheme": "lucent")
      "lucent://",
      "lucent://*",
      // Expo Go / dev client origins only in development
      ...(process.env.NODE_ENV === "production"
        ? []
        : ["exp://", "exp://**"]),
      ...(hasApple ? ["https://appleid.apple.com"] : []),
      ...(getEnv("TRUSTED_ORIGINS", false)
        ?.split(",")
        .map((o) => o.trim())
        .filter(Boolean) ?? []),
    ]),
  ),

  // ── Account Linking ────────────────────────────────────────
  // Never link an OAuth identity into an account whose email has not been
  // verified: otherwise someone can pre-register a victim's email/password and
  // retain password access after the victim uses Google/Apple.
  account: {
    accountLinking: {
      enabled: true,
      trustedProviders: ["google", "apple"],
      requireLocalEmailVerified: true,
      disableImplicitLinking: false,
    },
  },

  // ── User Config ────────────────────────────────────────────
  user: {
    // Lucent uses DELETE /api/account instead. Better Auth's built-in handler
    // hard-deletes the user row, which is blocked by retained order history.
    // The custom endpoint still uses auth.api.verifyPassword and the fresh
    // session rule for identity confirmation.
    deleteUser: {
      enabled: false,
    },
    additionalFields: {
      role: {
        type: "string",
        required: false,
        defaultValue: "user",
      },
      skinType: {
        type: "string", // oily, dry, combination, sensitive, normal
        required: false,
      },
      phone: {
        type: "string",
        required: false,
      },
      onboardingCompleted: {
        type: "boolean",
        required: false,
        defaultValue: false,
      },
      onboardingSkipped: {
        type: "boolean",
        required: false,
        defaultValue: false,
      },
    },
  },

  // ── Advanced ───────────────────────────────────────────────
  advanced: {
    useSecureCookies: process.env.NODE_ENV === "production",
    ipAddress: {
      disableIpTracking: false,
      // nginx overwrites X-Real-IP with the socket peer; trusting the
      // client-supplied X-Forwarded-For would let callers spoof rate-limit keys.
      ipAddressHeaders: ["x-real-ip"],
      ipv6Subnet: 64,  // group IPv6 addresses by /64 subnet
    },
    backgroundTasks: {
      handler: (promise) => {
        void promise.catch((e: unknown) =>
          console.error("[Better Auth] Background task failed:", e),
        );
      },
    },
  },

  // ── Database Hooks ─────────────────────────────────────────
  databaseHooks: {
    user: {
      create: {
        before: async (user: { id: string; [key: string]: unknown }) => {
          // Security: all new users start as "customer"; roles change only via admin APIs.
          return { data: { ...user, role: "customer" } };
        },
      },
    },
  },

  // ── Audit hooks ────────────────────────────────────────────
  // Every impersonation start is audited regardless of caller (web route,
  // mobile SDK, or direct Better Auth endpoint).
  hooks: {
    after: createAuthMiddleware(async (ctx) => {
      if (!ctx.path?.endsWith("/admin/impersonate-user")) return;
      const session = (
        ctx.context as {
          session?: { user?: { id?: string; role?: string; name?: string; email?: string } };
        }
      ).session;
      const body = ctx.body as { userId?: unknown } | undefined;
      const targetId = typeof body?.userId === "string" ? body.userId : "";
      const actorId = session?.user?.id;
      if (!actorId || !targetId || actorId === targetId) return;
      try {
        const target = await db.user.findUnique({
          where: { id: targetId },
          select: { name: true, email: true, role: true },
        });
        await db.auditLog.create({
          data: {
            actorId,
            action: "impersonate_start",
            target: `user:${targetId}`,
            metadata: {
              targetName: target?.name ?? null,
              targetEmail: target?.email ?? null,
              targetRole: target?.role ?? null,
              source: "auth-endpoint",
            },
          },
        });
      } catch (error) {
        console.error("[Auth] Failed to write impersonation audit log:", error);
      }
    }),
  },

  // ── Plugins ────────────────────────────────────────────────
  plugins: [
    // ── Email OTP (sign-in + password reset via OTP) ─────────
    emailOTP({
      async sendVerificationOTP({ email, otp, type }) {
        const subject =
          type === "sign-in"
            ? "Your sign-in code"
            : type === "forget-password"
              ? "Your password reset code"
              : "Your verification code";

        const heading =
          type === "sign-in"
            ? "Sign in to your account"
            : type === "forget-password"
              ? "Reset your password"
              : "Verify your email";

        await sendEmail({
          to: email,
          subject: `${subject} — ${appName}`,
          html: `
            <div style="font-family:system-ui,sans-serif;max-width:480px;margin:0 auto;padding:32px">
              <h2 style="color:#1e293b">${heading}</h2>
              <p style="color:#64748b">Use the code below to ${type === "sign-in" ? "sign in" : type === "forget-password" ? "reset your password" : "verify your email"}. It expires in 5 minutes.</p>
              <div style="font-size:36px;font-weight:700;letter-spacing:8px;
                          color:#6366f1;padding:16px 0;text-align:center">
                ${otp}
              </div>
              <p style="color:#94a3b8;font-size:12px">
                If you didn't request this code, ignore this email.
              </p>
            </div>
          `,
        }).catch((error: unknown) => {
          console.error("[Email Delivery Error] otp", error);
        });
      },
      otpLength: 6,
      expiresIn: 300, // 5 minutes
      allowedAttempts: 5,
      rateLimit: {
        window: 60,
        max: 3,
      },
    }),

    // ── Admin / RBAC ─────────────────────────────────────────
    admin({
      defaultRole: "customer",
      adminRoles: ["admin"],
      bannedUserMessage:
        "Your account has been suspended. Contact support if you believe this is an error.",
    }),

    // ── Expo (mobile deep links + SecureStore cookies) ───────
    expo(),

    // ── Next.js cookies (must be last) ───────────────────────
    nextCookies(),
  ],
});

export type Auth = typeof auth;
export type Session = typeof auth.$Infer.Session;
