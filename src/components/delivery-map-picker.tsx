"use client";

import dynamic from "next/dynamic";
import { Loader2 } from "lucide-react";
import type { DeliveryMapProps } from "@/lib/geo";

const DeliveryMap = dynamic(() => import("@/components/delivery-map"), {
  ssr: false,
  loading: () => (
    <div
      className="flex h-[320px] w-full items-center justify-center rounded-xl"
      style={{ border: "1px solid #E5E7EB", background: "#FAFBFC" }}
    >
      <Loader2 className="h-6 w-6 animate-spin" style={{ color: "#2D5A3D" }} />
    </div>
  ),
});

export function DeliveryMapPicker(props: DeliveryMapProps) {
  return <DeliveryMap {...props} />;
}
