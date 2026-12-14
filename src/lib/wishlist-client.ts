"use client";

import { useCallback, useEffect, useState } from "react";
import { authClient } from "@/lib/auth-client";

const EMPTY_IDS = new Set<string>();
let cachedIds: Set<string> | null = null;
let inflightFetch: Promise<Set<string>> | null = null;

async function fetchAllWishlistIds(): Promise<Set<string>> {
  const ids = new Set<string>();
  let page = 1;
  let total = Infinity;

  while (ids.size < total && page <= 10) {
    const res = await fetch(`/api/wishlist?page=${page}&limit=50`, { cache: "no-store" });
    if (!res.ok) break;
    const data = await res.json().catch(() => null);
    const items: Array<{ productId?: string }> = Array.isArray(data?.items) ? data.items : [];
    for (const item of items) {
      if (item.productId) ids.add(item.productId);
    }
    total = typeof data?.total === "number" ? data.total : items.length;
    if (items.length < 50) break;
    page += 1;
  }

  return ids;
}

export function clearWishlistCache() {
  cachedIds = null;
  inflightFetch = null;
}

export function useWishlistIds() {
  const { data: session, isPending } = authClient.useSession();
  const [ids, setIds] = useState<Set<string>>(() => cachedIds ?? new Set());

  const refresh = useCallback(async (force = false) => {
    if (!session?.user) {
      cachedIds = new Set();
      setIds(new Set());
      return;
    }
    if (!force && cachedIds) {
      setIds(new Set(cachedIds));
      return;
    }
    if (!inflightFetch || force) {
      inflightFetch = fetchAllWishlistIds().finally(() => {
        inflightFetch = null;
      });
    }
    const next = await inflightFetch;
    cachedIds = next;
    setIds(new Set(next));
  }, [session?.user]);

  useEffect(() => {
    if (isPending) return;
    if (!session?.user) {
      cachedIds = EMPTY_IDS;
      return;
    }
    void refresh(false);

    const handleUpdated = () => {
      if (cachedIds) setIds(new Set(cachedIds));
    };
    window.addEventListener("wishlist-updated", handleUpdated);
    return () => window.removeEventListener("wishlist-updated", handleUpdated);
  }, [isPending, session?.user, refresh]);

  const setProductWishlisted = useCallback((productId: string, wishlisted: boolean) => {
    const next = new Set(cachedIds ?? []);
    if (wishlisted) next.add(productId);
    else next.delete(productId);
    cachedIds = next;
    setIds(new Set(next));
    try {
      window.dispatchEvent(new CustomEvent("wishlist-updated", { detail: { productId, wishlisted } }));
    } catch {}
  }, []);

  return { ids: session?.user ? ids : EMPTY_IDS, setProductWishlisted, refresh };
}
