"use client";

import React, { useState, useEffect, useRef } from "react";
import Image from "next/image";
import {
  X,
  Upload,
  Loader2,
  AlertCircle,
  Trash2,
  Camera,
  FileWarning,
  Save,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { compressImageIfNeeded } from "@/lib/utils/image-compressor";
import { parseTradePhotos } from "@/lib/utils/trade-photos";

export interface EditTradeDetailsModalProps {
  isOpen: boolean;
  onClose: () => void;
  item: {
    id: string;
    title: string;
    tradeCondition?: string | null;
    tradePhotos?: string | null;
  } | null;
  endpointType: "bookmarks" | "other-bookmarks";
  onSuccess: (updated: {
    id: string;
    tradeCondition: string | null;
    tradePhotos: string | null;
  }) => void;
}

export function EditTradeDetailsModal({
  isOpen,
  onClose,
  item,
  endpointType,
  onSuccess,
}: EditTradeDetailsModalProps) {
  const [tradeCondition, setTradeCondition] = useState("");
  const [photos, setPhotos] = useState<string[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (item && isOpen) {
      setTradeCondition(item.tradeCondition || "");
      setPhotos(parseTradePhotos(item.tradePhotos));
      setError("");
    }
  }, [item, isOpen]);

  if (!isOpen || !item) return null;

  const handleUploadFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setIsUploading(true);
    setError("");

    try {
      const uploadedUrls: string[] = [];
      for (const file of Array.from(files)) {
        const optimized = await compressImageIfNeeded(file);
        const formData = new FormData();
        formData.append("file", optimized);

        const res = await fetch("/api/upload", {
          method: "POST",
          body: formData,
        });
        const data = await res.json().catch(() => ({ error: "Upload failed" }));
        if (!res.ok) {
          throw new Error(data.error || "Failed to upload photo");
        }
        const url = data.url || data.path;
        if (url) uploadedUrls.push(url);
      }

      if (uploadedUrls.length > 0) {
        setPhotos((prev) => [...prev, ...uploadedUrls]);
      }
    } catch (err: any) {
      setError(err.message || "Failed to upload duplicate photo.");
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleRemovePhoto = (index: number) => {
    setPhotos((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    setError("");

    try {
      const trimmedCondition = tradeCondition.trim() || null;
      const endpoint =
        endpointType === "bookmarks"
          ? `/api/bookmarks/${item.id}`
          : `/api/other-bookmarks/${item.id}`;

      const res = await fetch(endpoint, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tradeCondition: trimmedCondition,
          tradePhotos: photos,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || "Failed to save duplicate details");
      }

      onSuccess({
        id: item.id,
        tradeCondition: trimmedCondition,
        tradePhotos: photos.length > 0 ? JSON.stringify(photos) : null,
      });
      onClose();
    } catch (err: any) {
      setError(err.message || "Failed to save duplicate details.");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-900/60 backdrop-blur-xs overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl bg-[#FAF8F5] border border-[#E8E2D5] rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4 bg-white border-b border-[#E8E2D5] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="p-2 rounded-xl bg-amber-100 text-amber-800 border border-amber-200 shrink-0">
              <FileWarning className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 className="font-serif font-bold text-base text-stone-900 truncate">
                Bazaar Duplicate Details
              </h3>
              <p className="font-serif text-xs text-stone-500 truncate">
                {item.title} · Only visible in the Bazaar
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSaving}
            className="p-1.5 rounded-full text-stone-400 hover:text-stone-700 hover:bg-stone-100 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-6 space-y-5 overflow-y-auto">
          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-serif flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
              <span>{error}</span>
            </div>
          )}

          {/* Duplicate Condition(s) */}
          <div className="space-y-1.5">
            <label
              htmlFor="trade-condition-input"
              className="block font-serif text-xs font-bold text-stone-800"
            >
              Duplicate Condition(s)
            </label>
            <p className="text-[11px] font-serif text-stone-500">
              Note any creases, corner wear, stamps, or differences specific to the duplicate trade copy/copies. Shown only in the Bazaar.
            </p>
            <textarea
              id="trade-condition-input"
              rows={4}
              value={tradeCondition}
              onChange={(e) => setTradeCondition(e.target.value)}
              placeholder="e.g. Copy 1 has a light crease near the bottom corner; Copy 2 has minor edge rubbing on the back."
              className="w-full px-3.5 py-2.5 text-sm font-serif bg-white border border-[#E8E2D5] rounded-xl text-stone-900 focus:outline-hidden focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB]"
            />
          </div>

          {/* Extra Duplicate Photos */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <div>
                <label className="block font-serif text-xs font-bold text-stone-800">
                  Extra Duplicate Photos ({photos.length})
                </label>
                <p className="text-[11px] font-serif text-stone-500">
                  Optional close-ups showing wear or individual duplicate copies (Bazaar only).
                </p>
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                multiple
                className="hidden"
                onChange={(e) => handleUploadFiles(e.target.files)}
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isUploading}
                onClick={() => fileInputRef.current?.click()}
                className="text-xs font-serif bg-white border-[#E8E2D5] text-stone-800 hover:text-[#2563EB] flex items-center gap-1.5 cursor-pointer shrink-0"
              >
                {isUploading ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-[#2563EB]" />
                    <span>Uploading...</span>
                  </>
                ) : (
                  <>
                    <Upload className="w-3.5 h-3.5 text-[#2563EB]" />
                    <span>Add Photos</span>
                  </>
                )}
              </Button>
            </div>

            {photos.length === 0 ? (
              <div
                onClick={() => !isUploading && fileInputRef.current?.click()}
                className="p-6 rounded-xl border-2 border-dashed border-[#E8E2D5] bg-white/60 text-center cursor-pointer hover:border-[#2563EB]/50 transition-colors"
              >
                <Camera className="w-5 h-5 text-stone-400 mx-auto mb-1.5" />
                <p className="text-xs font-serif text-stone-500">
                  No extra duplicate photos yet. Click to upload close-ups.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-3 sm:grid-cols-4 gap-3">
                {photos.map((url, idx) => (
                  <div
                    key={`${url}-${idx}`}
                    className="relative group aspect-[3/4] rounded-xl overflow-hidden bg-white border border-[#E8E2D5] shadow-2xs"
                  >
                    <Image
                      src={url}
                      alt={`Duplicate detail photo ${idx + 1}`}
                      fill
                      unoptimized
                      className="object-contain p-1"
                    />
                    <button
                      type="button"
                      onClick={() => handleRemovePhoto(idx)}
                      aria-label={`Remove duplicate photo ${idx + 1}`}
                      className="absolute top-1.5 right-1.5 p-1 rounded-full bg-stone-900/80 text-white hover:bg-rose-600 transition-colors cursor-pointer"
                      title="Remove photo"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Footer Actions */}
          <div className="pt-3 border-t border-[#E8E2D5] flex items-center justify-end gap-2.5">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onClose}
              disabled={isSaving}
              className="text-xs font-serif border-[#E8E2D5] text-stone-600 cursor-pointer"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              size="sm"
              disabled={isSaving || isUploading}
              className="text-xs font-serif bg-[#2563EB] hover:bg-[#1D4ED8] text-white flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              {isSaving ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Saving...</span>
                </>
              ) : (
                <>
                  <Save className="w-3.5 h-3.5" />
                  <span>Save Bazaar Details</span>
                </>
              )}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
