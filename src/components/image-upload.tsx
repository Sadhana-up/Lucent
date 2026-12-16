"use client";

import { useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Loader2, Upload, X } from "lucide-react";
import { cn } from "@/lib/utils";

interface ImageUploadProps {
  value: string[];
  onChange: (urls: string[]) => void;
  maxFiles?: number;
}

export function ImageUpload({
  value = [],
  onChange,
  maxFiles = 5,
}: ImageUploadProps) {
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleUpload = async (files: FileList | File[]) => {
    if (!files || files.length === 0) return;
    setError("");

    if (value.length + files.length > maxFiles) {
      setError(`Maximum ${maxFiles} images allowed.`);
      return;
    }

    setUploading(true);
    const formData = new FormData();
    Array.from(files).forEach((file) => {
      formData.append("file", file);
    });

    try {
      const res = await fetch("/api/upload", {
        method: "POST",
        body: formData,
        credentials: "include",
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || "Failed to upload images.");
      }

      onChange([...value, ...(Array.isArray(data.urls) ? data.urls : [])]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed.");
    } finally {
      setUploading(false);
    }
  };

  const handleRemove = (urlToRemove: string) => {
    onChange(value.filter((url) => url !== urlToRemove));
  };

  const moveImage = (fromIdx: number, toIdx: number) => {
    if (toIdx < 0 || toIdx >= value.length) return;
    const updated = [...value];
    const [moved] = updated.splice(fromIdx, 1);
    updated.splice(toIdx, 0, moved);
    onChange(updated);
  };

  const handleDragStart = (e: React.DragEvent, idx: number) => {
    setDragIdx(idx);
    e.dataTransfer.effectAllowed = "move";
  };

  const handleDragOver = (e: React.DragEvent, idx: number) => {
    e.preventDefault();
    if (dragIdx === null || dragIdx === idx) return;
    moveImage(dragIdx, idx);
    setDragIdx(idx);
  };

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-5">
        {value.map((url, idx) => (
          <div
            key={url}
            draggable
            onDragStart={(e) => handleDragStart(e, idx)}
            onDragOver={(e) => handleDragOver(e, idx)}
            onDragEnd={() => setDragIdx(null)}
            className={cn(
              "relative aspect-square overflow-hidden rounded-xl border bg-muted transition-all",
              dragIdx === idx
                ? "scale-95 border-primary opacity-60 ring-2 ring-primary/20"
                : "border-border",
            )}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={url}
              alt={`Product preview ${idx + 1}`}
              className="h-full w-full object-cover"
            />
            <button
              type="button"
              onClick={() => handleRemove(url)}
              aria-label={`Remove image ${idx + 1}`}
              className="absolute right-1.5 top-1.5 flex size-7 items-center justify-center rounded-full bg-foreground/80 text-white transition-colors hover:bg-foreground cursor-pointer"
            >
              <X className="size-3.5" aria-hidden="true" />
            </button>

            <div className="absolute inset-x-1.5 bottom-1.5 flex items-center justify-between gap-1">
              {idx === 0 ? (
                <span className="rounded-md bg-foreground/85 px-1.5 py-0.5 text-[11px] font-semibold text-white">
                  Main
                </span>
              ) : (
                <span />
              )}

              {value.length > 1 && (
                <div className="flex items-center gap-0.5 rounded-md bg-foreground/75 p-0.5 text-white">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => moveImage(idx, idx - 1)}
                    aria-label={`Move image ${idx + 1} earlier`}
                    className="flex size-6 items-center justify-center rounded hover:bg-white/20 disabled:opacity-35 cursor-pointer"
                  >
                    <ChevronLeft className="size-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === value.length - 1}
                    onClick={() => moveImage(idx, idx + 1)}
                    aria-label={`Move image ${idx + 1} later`}
                    className="flex size-6 items-center justify-center rounded hover:bg-white/20 disabled:opacity-35 cursor-pointer"
                  >
                    <ChevronRight className="size-3.5" aria-hidden="true" />
                  </button>
                </div>
              )}
            </div>
          </div>
        ))}

        {value.length < maxFiles && (
          <button
            type="button"
            disabled={uploading}
            onClick={() => fileInputRef.current?.click()}
            className="flex aspect-square flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-border-strong bg-muted/50 p-3 text-primary transition-colors hover:border-primary hover:bg-primary/5 disabled:opacity-60 cursor-pointer"
          >
            {uploading ? (
              <Loader2 className="size-6 animate-spin" aria-hidden="true" />
            ) : (
              <>
                <Upload className="size-5" aria-hidden="true" />
                <span className="text-xs font-semibold">Upload</span>
                <span className="text-[11px] text-text-muted">
                  Up to {maxFiles}
                </span>
              </>
            )}
          </button>
        )}
      </div>

      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept="image/*"
        aria-label="Upload product images"
        className="hidden"
        onChange={(e) => {
          if (e.target.files) {
            void handleUpload(e.target.files);
          }
          e.target.value = "";
        }}
      />

      {error && (
        <p
          role="alert"
          className="text-xs font-medium text-status-danger-fg"
        >
          {error}
        </p>
      )}
    </div>
  );
}
