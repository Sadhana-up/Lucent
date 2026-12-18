import { prisma } from "@/lib/prisma";

const EXPO_PUSH_URL = "https://exp.host/--/api/v2/push/send";

interface PushPayload {
  title: string;
  body: string;
  data?: Record<string, unknown>;
}

interface ExpoTicket {
  status?: "ok" | "error";
  message?: string;
  details?: { error?: string };
}

/**
 * Best-effort delivery to all registered Expo push tokens for a user.
 * Invalid/disabled tokens are pruned automatically; other failures are logged
 * without blocking the order flow (email + in-app inbox remain authoritative).
 */
export async function sendPushToUser(userId: string, payload: PushPayload): Promise<void> {
  const tokens = await prisma.pushToken.findMany({
    where: { userId },
    select: { token: true },
  });
  if (tokens.length === 0) return;

  const messages = tokens.map(({ token }) => ({
    to: token,
    title: payload.title,
    body: payload.body,
    data: payload.data ?? {},
    sound: "default",
    channelId: "default",
  }));

  const accessToken = process.env.EXPO_ACCESS_TOKEN?.trim();
  let res: Response;
  try {
    res = await fetch(EXPO_PUSH_URL, {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Accept-Encoding": "gzip, deflate",
        "Content-Type": "application/json",
        ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
      },
      body: JSON.stringify(messages),
      signal: AbortSignal.timeout(12_000),
    });
  } catch (error) {
    console.error("[push] Expo push request failed:", error instanceof Error ? error.name : "unknown");
    return;
  }

  if (!res.ok) {
    console.error("[push] Expo push service returned", res.status);
    return;
  }

  const json = (await res.json().catch(() => null)) as { data?: ExpoTicket[] } | null;
  const tickets = Array.isArray(json?.data) ? json.data : [];
  const invalidTokens: string[] = [];
  tickets.forEach((ticket, index) => {
    if (ticket.status === "error" && ticket.details?.error === "DeviceNotRegistered") {
      const token = tokens[index]?.token;
      if (token) invalidTokens.push(token);
    }
  });

  if (invalidTokens.length > 0) {
    await prisma.pushToken
      .deleteMany({ where: { token: { in: invalidTokens } } })
      .catch(() => undefined);
  }
}
