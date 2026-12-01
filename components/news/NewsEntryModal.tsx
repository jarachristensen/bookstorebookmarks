"use client";

import React, { useState, useEffect, useRef } from "react";
import Image from "next/image";
import {
  X,
  Upload,
  Loader2,
  AlertCircle,
  Save,
  Sprout,
  Feather,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { BookstoreNewsEntry } from "@/db/schema";
import { compressImageIfNeeded } from "@/lib/utils/image-compressor";

export interface NewsEntryModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialEntry?: BookstoreNewsEntry | null;
  defaultEntryType?: "birth" | "obituary";
  defaultYear?: number;
  archiveBookstores: Array<{ id: string; name: string; city: string; stateProvince?: string | null }>;
  onSaved: (entry: BookstoreNewsEntry, isEdit: boolean) => void;
}

export function NewsEntryModal({
  isOpen,
  onClose,
  initialEntry = null,
  defaultEntryType = "birth",
  defaultYear,
  archiveBookstores,
  onSaved,
}: NewsEntryModalProps) {
  const currentYear = defaultYear || new Date().getFullYear();

  const [entryType, setEntryType] = useState<"birth" | "obituary">(defaultEntryType);
  const [bookstoreName, setBookstoreName] = useState("");
  const [city, setCity] = useState("");
  const [stateProvince, setStateProvince] = useState("");
  const [country, setCountry] = useState("United States");
  const [year, setYear] = useState<string>(String(currentYear));
  const [eventDate, setEventDate] = useState("");
  const [yearsOperating, setYearsOperating] = useState("");
  const [headline, setHeadline] = useState("");
  const [summary, setSummary] = useState("");
  const [sourceName, setSourceName] = useState("");
  const [sourceUrl, setSourceUrl] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [bookstoreId, setBookstoreId] = useState("");

  const [isUploading, setIsUploading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    setError("");
    if (initialEntry) {
      setEntryType(initialEntry.entryType === "obituary" ? "obituary" : "birth");
      setBookstoreName(initialEntry.bookstoreName || "");
      setCity(initialEntry.city || "");
      setStateProvince(initialEntry.stateProvince || "");
      setCountry(initialEntry.country || "United States");
      setYear(String(initialEntry.year || currentYear));
      setEventDate(initialEntry.eventDate || "");
      setYearsOperating(initialEntry.yearsOperating || "");
      setHeadline(initialEntry.headline || "");
      setSummary(initialEntry.summary || "");
      setSourceName(initialEntry.sourceName || "");
      setSourceUrl(initialEntry.sourceUrl || "");
      setImageUrl(initialEntry.imageUrl || "");
      setBookstoreId(initialEntry.bookstoreId || "");
    } else {
      setEntryType(defaultEntryType);
      setBookstoreName("");
      setCity("");
      setStateProvince("");
      setCountry("United States");
      setYear(String(currentYear));
      setEventDate("");
      setYearsOperating("");
      setHeadline("");
      setSummary("");
      setSourceName("");
      setSourceUrl("");
      setImageUrl("");
      setBookstoreId("");
    }
  }, [isOpen, initialEntry, defaultEntryType, currentYear]);

  if (!isOpen) return null;

  const handleLinkBookstore = (selectedId: string) => {
    setBookstoreId(selectedId);
    if (!selectedId) return;
    const match = archiveBookstores.find((b) => b.id === selectedId);
    if (match) {
      if (!bookstoreName.trim()) setBookstoreName(match.name);
      if (!city.trim()) setCity(match.city);
      if (!stateProvince.trim() && match.stateProvince) {
        setStateProvince(match.stateProvince);
      }
    }
  };

  const handlePhotoUpload = async (file: File | undefined) => {
    if (!file) return;
    setIsUploading(true);
    setError("");
    try {
      const optimized = await compressImageIfNeeded(file);
      const fd = new FormData();
      fd.append("file", optimized);
      const res = await fetch("/api/upload", { method: "POST", body: fd });
      const data = await res.json().catch(() => ({ error: "Upload failed" }));
      if (!res.ok) throw new Error(data.error || "Upload failed");
      setImageUrl(data.url || data.path || "");
    } catch (err: any) {
      setError(err.message || "Failed to upload photo.");
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (!bookstoreName.trim() || !city.trim() || !summary.trim()) {
      setError("Please fill in Bookstore Name, City, and Summary.");
      return;
    }

    setIsSaving(true);
    try {
      const payload = {
        entryType,
        bookstoreName: bookstoreName.trim(),
        city: city.trim(),
        stateProvince: stateProvince.trim() || null,
        country: country.trim() || "United States",
        year: parseInt(year, 10) || currentYear,
        eventDate: eventDate.trim() || null,
        yearsOperating: yearsOperating.trim() || null,
        headline: headline.trim() || null,
        summary: summary.trim(),
        sourceName: sourceName.trim() || null,
        sourceUrl: sourceUrl.trim() || null,
        imageUrl: imageUrl.trim() || null,
        bookstoreId: bookstoreId.trim() || null,
      };

      const isEdit = Boolean(initialEntry);
      const res = await fetch(
        isEdit ? `/api/news/${initialEntry!.id}` : "/api/news",
        {
          method: isEdit ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      );

      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.entry) {
        throw new Error(data.error || "Failed to save bookstore news entry.");
      }

      onSaved(data.entry, isEdit);
      onClose();
    } catch (err: any) {
      setError(err.message || "Failed to save entry.");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-900/65 backdrop-blur-xs overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl bg-[#FAF8F5] border border-[#E8E2D5] rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4 bg-white border-b border-[#E8E2D5] flex items-center justify-between">
          <div>
            <h2 className="font-serif font-bold text-lg text-stone-900">
              {initialEntry ? "Edit Bookstore News Entry" : "Add Bookstore News Entry"}
            </h2>
            <p className="font-serif text-xs text-stone-500">
              Record an independent bookstore opening (Birth) or closure (Obituary).
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSaving}
            className="p-1.5 rounded-full text-stone-400 hover:text-stone-800 hover:bg-stone-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4 overflow-y-auto">
          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-serif flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
              <span>{error}</span>
            </div>
          )}

          {/* Birth vs Obituary Toggle */}
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setEntryType("birth")}
              className={`p-3 rounded-xl border text-left flex items-center gap-2.5 transition-all cursor-pointer ${
                entryType === "birth"
                  ? "bg-emerald-50 border-emerald-500 ring-2 ring-emerald-500/20 text-emerald-950"
                  : "bg-white border-[#E8E2D5] text-stone-600 hover:border-stone-400"
              }`}
            >
              <div className="p-2 rounded-lg bg-emerald-100 text-emerald-700 shrink-0">
                <Sprout className="w-4 h-4" />
              </div>
              <div>
                <div className="font-serif font-bold text-xs">Birth (Opening)</div>
                <div className="font-serif text-[10px] opacity-80">New indie bookshop</div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setEntryType("obituary")}
              className={`p-3 rounded-xl border text-left flex items-center gap-2.5 transition-all cursor-pointer ${
                entryType === "obituary"
                  ? "bg-rose-50 border-[#F43F7A] ring-2 ring-[#F43F7A]/20 text-rose-950"
                  : "bg-white border-[#E8E2D5] text-stone-600 hover:border-stone-400"
              }`}
            >
              <div className="p-2 rounded-lg bg-rose-100 text-[#F43F7A] shrink-0">
                <Feather className="w-4 h-4" />
              </div>
              <div>
                <div className="font-serif font-bold text-xs">Obituary (Closing)</div>
                <div className="font-serif text-[10px] opacity-80">Bookshop farewell</div>
              </div>
            </button>
          </div>

          {/* Optional Archive Bookstore Link */}
          {archiveBookstores.length > 0 && (
            <div>
              <label className="block font-mono text-[10px] font-bold uppercase text-stone-500 mb-1">
                Link to Existing Archive Bookstore (Optional)
              </label>
              <select
                value={bookstoreId}
                onChange={(e) => handleLinkBookstore(e.target.value)}
                className="w-full px-3 py-2 text-xs font-serif bg-white border border-[#E8E2D5] rounded-xl text-stone-800 focus:outline-hidden focus:border-[#2563EB] cursor-pointer"
              >
                <option value="">— Not linked to an archive dossier —</option>
                {archiveBookstores.map((store) => (
                  <option key={store.id} value={store.id}>
                    {store.name} ({store.city}
                    {store.stateProvince ? `, ${store.stateProvince}` : ""})
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Core Identity */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="sm:col-span-2">
              <label className="block font-mono text-[10px] font-bold uppercase text-stone-500 mb-1">
                Bookstore Name *
              </label>
              <input
                type="text"
                required
                value={bookstoreName}
                onChange={(e) => setBookstoreName(e.target.value)}
                placeholder="e.g. Sunnyside Bookshop"
                className="w-full px-3 py-2 text-sm font-serif bg-white border border-[#E8E2D5] rounded-xl text-stone-900 focus:outline-hidden focus:border-[#2563EB]"
              />
            </div>

            <div>
              <label className="block font-mono text-[10px] font-bold uppercase text-stone-500 mb-1">
                City *
              </label>
              <input
                type="text"
                required
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="e.g. Portland"
                className="w-full px-3 py-2 text-xs font-serif bg-white border border-[#E8E2D5] rounded-xl text-stone-900 focus:outline-hidden focus:border-[#2563EB]"
              />
            </div>

            <div>
              <label className="block font-mono text-[10px] font-bold uppercase text-stone-500 mb-1">
                State / Province
              </label>
              <input
                type="text"
                value={stateProvince}
                onChange={(e) => setStateProvince(e.target.value)}
                placeholder="e.g. Oregon"
                className="w-full px-3 py-2 text-xs font-serif bg-white border border-[#E8E2D5] rounded-xl text-stone-900 focus:outline-hidden focus:border-[#2563EB]"
              />
            </div>

            <div>
              <label className="block font-mono text-[10px] font-bold uppercase text-stone-500 mb-1">
                Country
              </label>
              <input
                type="text"
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                placeholder="United States"
                className="w-full px-3 py-2 text-xs font-serif bg-white border border-[#E8E2D5] rounded-xl text-stone-900 focus:outline-hidden focus:border-[#2563EB]"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block font-mono text-[10px] font-bold uppercase text-stone-500 mb-1">
                  Year *
                </label>
                <input
                  type="number"
                  required
                  min={1900}
                  max={2100}
                  value={year}
                  onChange={(e) => setYear(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-mono bg-white border border-[#E8E2D5] rounded-xl text-stone-900 focus:outline-hidden focus:border-[#2563EB]"
                />
              </div>

              <div>
                <label className="block font-mono text-[10px] font-bold uppercase text-stone-500 mb-1">
                  Month / Date
                </label>
                <input
                  type="text"
                  value={eventDate}
                  onChange={(e) => setEventDate(e.target.value)}
                  placeholder="e.g. March 2026"
                  className="w-full px-3 py-2 text-xs font-serif bg-white border border-[#E8E2D5] rounded-xl text-stone-900 focus:outline-hidden focus:border-[#2563EB]"
                />
              </div>
            </div>
          </div>

          {entryType === "obituary" && (
            <div>
              <label className="block font-mono text-[10px] font-bold uppercase text-stone-500 mb-1">
                Years Operating (Optional Lifespan Badge)
              </label>
              <input
                type="text"
                value={yearsOperating}
                onChange={(e) => setYearsOperating(e.target.value)}
                placeholder="e.g. 1978–2026 · 48 years"
                className="w-full px-3 py-2 text-xs font-serif bg-white border border-[#E8E2D5] rounded-xl text-stone-900 focus:outline-hidden focus:border-[#2563EB]"
              />
            </div>
          )}

          <div>
            <label className="block font-mono text-[10px] font-bold uppercase text-stone-500 mb-1">
              Optional Headline
            </label>
            <input
              type="text"
              value={headline}
              onChange={(e) => setHeadline(e.target.value)}
              placeholder={
                entryType === "birth"
                  ? "e.g. New Indie Romance & Mystery Shop Opens on Hawthorne"
                  : "e.g. Beloved Neighborhood Used Bookshop Closes After Four Decades"
              }
              className="w-full px-3 py-2 text-xs font-serif bg-white border border-[#E8E2D5] rounded-xl text-stone-900 focus:outline-hidden focus:border-[#2563EB]"
            />
          </div>

          <div>
            <label className="block font-mono text-[10px] font-bold uppercase text-stone-500 mb-1">
              Notice / Summary *
            </label>
            <textarea
              rows={4}
              required
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="Write a brief note about the bookstore's opening or closing..."
              className="w-full px-3 py-2 text-xs font-serif bg-white border border-[#E8E2D5] rounded-xl text-stone-900 focus:outline-hidden focus:border-[#2563EB] leading-relaxed"
            />
          </div>

          {/* Source Link */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-mono text-[10px] font-bold uppercase text-stone-500 mb-1">
                Source Publication (Optional)
              </label>
              <input
                type="text"
                value={sourceName}
                onChange={(e) => setSourceName(e.target.value)}
                placeholder="e.g. Shelf Awareness, Local Paper"
                className="w-full px-3 py-2 text-xs font-serif bg-white border border-[#E8E2D5] rounded-xl text-stone-900 focus:outline-hidden focus:border-[#2563EB]"
              />
            </div>
            <div>
              <label className="block font-mono text-[10px] font-bold uppercase text-stone-500 mb-1">
                Source Article URL (Optional)
              </label>
              <input
                type="url"
                value={sourceUrl}
                onChange={(e) => setSourceUrl(e.target.value)}
                placeholder="https://..."
                className="w-full px-3 py-2 text-xs font-mono bg-white border border-[#E8E2D5] rounded-xl text-stone-900 focus:outline-hidden focus:border-[#2563EB]"
              />
            </div>
          </div>

          {/* Optional Photo */}
          <div className="p-3.5 rounded-xl bg-white border border-[#E8E2D5] space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[10px] font-bold uppercase text-stone-500">
                Optional Photo / Storefront Image
              </span>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => handlePhotoUpload(e.target.files?.[0])}
              />
              <div className="flex items-center gap-2">
                {imageUrl && (
                  <button
                    type="button"
                    onClick={() => setImageUrl("")}
                    className="text-xs font-serif text-rose-600 hover:underline inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" />
                    <span>Remove</span>
                  </button>
                )}
                <button
                  type="button"
                  disabled={isUploading}
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1 text-xs font-serif font-semibold text-[#2563EB] hover:underline cursor-pointer disabled:opacity-50"
                >
                  {isUploading ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Upload className="w-3.5 h-3.5" />
                  )}
                  <span>{isUploading ? "Uploading..." : "Upload Photo"}</span>
                </button>
              </div>
            </div>
            <div className="flex items-center gap-3">
              {imageUrl && (
                <div className="relative w-16 h-16 rounded-lg overflow-hidden bg-stone-50 border border-stone-200 shrink-0">
                  <Image src={imageUrl} alt="Preview" fill unoptimized className="object-cover" />
                </div>
              )}
              <input
                type="text"
                value={imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
                placeholder="Paste image URL or click Upload Photo..."
                className="w-full px-3 py-1.5 text-xs font-mono bg-[#FAF8F5] border border-[#E8E2D5] rounded-lg text-stone-800 focus:outline-hidden focus:border-[#2563EB]"
              />
            </div>
          </div>

          {/* Footer */}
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
                  <span>{initialEntry ? "Save Changes" : "Publish Entry"}</span>
                </>
              )}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
