"use client";

import React, { useState, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { BookstoreWithDetails } from "@/lib/db/queries";
import { BookstoreLocation, CustomTimelineEvent } from "@/db/schema";
import { MediaManager, MediaItem } from "@/components/admin/MediaManager";
import { BookstoreVerticalTimeline } from "@/components/bookstores/BookstoreVerticalTimeline";
import {
  STORE_TYPE_OPTIONS,
  StoreType,
  normalizeStoreType,
} from "@/lib/utils/store-type";
import { Button } from "@/components/ui/Button";
import {
  Building2,
  Save,
  ArrowLeft,
  Plus,
  Trash2,
  MapPin,
  Calendar,
  Navigation,
  ArrowRight,
  ExternalLink,
  Sparkles,
  FileText,
  Eye,
  Edit3,
  Network,
  Globe,
} from "lucide-react";
import { marked } from "marked";

export interface BookstoreDetailEditorProps {
  initialData?: BookstoreWithDetails;
  isEditing?: boolean;
}

export function BookstoreDetailEditor({
  initialData,
  isEditing = false,
}: BookstoreDetailEditorProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const paramFlagshipId = searchParams?.get("flagshipId") || "";
  const paramChainName = searchParams?.get("chainName") || "";
  const paramStoreType = searchParams?.get("storeType") || "";

  const [allStores, setAllStores] = useState<BookstoreWithDetails[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [blurbTab, setBlurbTab] = useState<"edit" | "preview">("edit");

  useEffect(() => {
    fetch("/api/bookstores")
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data)) {
          setAllStores(data);
          // If creating a branch linked to a National Chain flagship, automatically inherit National Chain
          const linkedFlagshipId = initialData?.flagshipId || paramFlagshipId;
          if (!isEditing && linkedFlagshipId) {
            const parent = data.find((s: BookstoreWithDetails) => s.id === linkedFlagshipId);
            if (parent && normalizeStoreType(parent.storeType) === "chain") {
              setFormData((prev) => ({ ...prev, storeType: "chain" }));
            }
          }
        }
      })
      .catch((err) => console.error("Error fetching bookstores list:", err));
  }, [initialData?.flagshipId, isEditing, paramFlagshipId]);

  // Parse locations or initialize with default
  const getInitialLocations = (): BookstoreLocation[] => {
    if (initialData?.locations) {
      try {
        const parsed = JSON.parse(initialData.locations);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed.map((loc, idx) => {
            if (
              idx === 0 &&
              (!loc.label ||
                loc.label === "1st Location" ||
                loc.label === "1st Location (Original)")
            ) {
              return { ...loc, label: "1st Location (Flagship)" };
            }
            return loc;
          });
        }
      } catch {}
    }
    if (initialData?.streetAddress) {
      return [
        {
          id: `loc-${Date.now()}`,
          label: "1st Location (Flagship)",
          streetAddress: initialData.streetAddress,
          city: initialData.city,
          stateProvince: initialData.stateProvince || "",
          country: initialData.country || "United States",
          yearsActive: `${initialData.yearOpened}–${initialData.isStillOperating ? "Present" : initialData.yearClosed || ""}`,
          isMovedFrom: false,
          isCurrent: initialData.isStillOperating,
        },
      ];
    }
    return [
      {
        id: `loc-${Date.now()}`,
        label: "1st Location (Flagship)",
        streetAddress: "",
        city: initialData?.city || "",
        stateProvince: initialData?.stateProvince || "",
        country: initialData?.country || "United States",
        yearsActive: "",
        isMovedFrom: false,
        isCurrent: true,
      },
    ];
  };

  const [locations, setLocations] = useState<BookstoreLocation[]>(getInitialLocations());

  // Form state
  const [formData, setFormData] = useState({
    id: initialData?.id || "",
    name: initialData?.name || "",
    storeType: normalizeStoreType(initialData?.storeType || paramStoreType) as StoreType,
    formerNames: initialData?.formerNames || "",
    predecessorId: initialData?.predecessorId || "",
    city: initialData?.city || "",
    stateProvince: initialData?.stateProvince || "",
    country: initialData?.country || "United States",
    streetAddress: initialData?.streetAddress || "",
    isFlagship: initialData?.isFlagship ?? false,
    flagshipId: initialData?.flagshipId || paramFlagshipId || "",
    chainName: initialData?.chainName || paramChainName || "",
    branchLabel:
      initialData?.branchLabel ||
      (paramFlagshipId ? "Branch Location" : initialData?.isFlagship ? "Flagship Location" : ""),
    yearOpened: initialData?.yearOpened?.toString() || "",
    yearClosed: initialData?.yearClosed?.toString() || "",
    isStillOperating: initialData?.isStillOperating || false,
    founders: initialData?.founders || "",
    specialties: initialData?.specialties
      ? JSON.parse(initialData.specialties).join(", ")
      : "",
    historicalBlurb: initialData?.historicalBlurb || "",
    notablePatronsTrivia: initialData?.notablePatronsTrivia
      ? JSON.parse(initialData.notablePatronsTrivia).join("\n")
      : "",
    websiteUrl: initialData?.websiteUrl || "",
  });

  const [archivalMedia, setArchivalMedia] = useState<MediaItem[]>(
    initialData?.archivalMedia?.map((m) => ({
      id: m.id,
      mediaType: m.mediaType,
      imageUrl: m.imageUrl,
      caption: m.caption,
      sourcePublication: m.sourcePublication || undefined,
      publicationDate: m.publicationDate || undefined,
      transcriptionText: m.transcriptionText || undefined,
      isStorefront: m.isStorefront || false,
      mediaTag: m.mediaTag || undefined,
    })) || []
  );

  const [timelineEvents, setTimelineEvents] = useState<CustomTimelineEvent[]>(() => {
    if (initialData?.timelineEvents) {
      try {
        const parsed = JSON.parse(initialData.timelineEvents);
        if (Array.isArray(parsed)) return parsed;
      } catch {}
    }
    const initialEvents: CustomTimelineEvent[] = [];
    const openYear = parseInt(formData.yearOpened, 10);
    if (!isNaN(openYear) && openYear > 1800) {
      initialEvents.push({
        id: "ev-init-founding",
        year: openYear,
        label: "Grand Opening",
        description: formData.streetAddress
          ? `${formData.streetAddress}, ${formData.city}`
          : `Established in ${formData.city}`,
        type: "opening",
      });
    }
    return initialEvents;
  });

  const [isBranchSelected, setIsBranchSelected] = useState<boolean>(Boolean(initialData?.flagshipId));

  // Multi-location operations
  const addLocation = () => {
    const nextIndex = locations.length + 1;
    const label =
      nextIndex === 2
        ? "2nd Location (Relocated)"
        : nextIndex === 3
        ? "3rd Location (Relocated)"
        : nextIndex === 4
        ? "4th Location (Relocated)"
        : `${nextIndex}th Location (Relocated)`;

    setLocations([
      ...locations,
      {
        id: `loc-${Date.now()}`,
        label,
        streetAddress: "",
        city: formData.city,
        stateProvince: formData.stateProvince,
        country: formData.country,
        yearsActive: "",
        isMovedFrom: false,
        isCurrent: true,
      },
    ]);
  };

  const updateLocation = (index: number, updated: Partial<BookstoreLocation>) => {
    const next = [...locations];
    next[index] = { ...next[index], ...updated };
    setLocations(next);
  };

  const removeLocation = (index: number) => {
    setLocations(locations.filter((_, i) => i !== index));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const isOnline = formData.storeType === "online";
      const isChain = formData.storeType === "chain";
      const primaryLoc = locations[0];
      const hasAnyPhysicalLocation = locations.some(
        (l) => Boolean(l.streetAddress?.trim() || l.city?.trim())
      );

      const payload = {
        bookstore: {
          id: formData.id || undefined,
          name: formData.name,
          storeType: formData.storeType,
          formerNames: formData.formerNames.trim() || null,
          predecessorId: formData.predecessorId || null,
          city: isOnline ? "" : (primaryLoc?.city?.trim() || formData.city.trim()),
          stateProvince: isOnline
            ? null
            : (primaryLoc?.stateProvince?.trim() || formData.stateProvince.trim() || null),
          country: isOnline
            ? (formData.country.trim() || "United States")
            : (primaryLoc?.country?.trim() || formData.country.trim() || "United States"),
          streetAddress: isOnline
            ? null
            : (primaryLoc?.streetAddress?.trim() || formData.streetAddress.trim() || null),
          locations: isOnline
            ? null
            : isChain && !hasAnyPhysicalLocation
              ? null
              : locations,
          isFlagship: formData.isFlagship,
          flagshipId: formData.isFlagship ? null : formData.flagshipId || null,
          chainName: formData.chainName.trim() || null,
          branchLabel: formData.branchLabel.trim() || null,
          yearOpened: parseInt(formData.yearOpened, 10) || 1900,
          yearClosed: formData.yearClosed ? parseInt(formData.yearClosed, 10) : null,
          isStillOperating: formData.isStillOperating,
          founders: formData.founders || null,
          specialties: formData.specialties
            .split(",")
            .map((s: string) => s.trim())
            .filter(Boolean),
          historicalBlurb: formData.historicalBlurb,
          notablePatronsTrivia: formData.notablePatronsTrivia
            .split("\n")
            .map((t: string) => t.trim())
            .filter(Boolean),
          websiteUrl: formData.websiteUrl || null,
          timelineEvents: timelineEvents,
        },
        archivalMedia: archivalMedia.map((m, idx) => ({
          ...m,
          displayOrder: idx,
        })),
      };

      const url = isEditing && initialData?.id
        ? `/api/bookstores/${initialData.id}`
        : `/api/bookstores`;

      const method = isEditing && initialData?.id ? "PUT" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to save bookstore dossier");
      }

      router.push("/admin");
      router.refresh();
    } catch (err: any) {
      console.error("Save bookstore error:", err);
      setError(err.message || "An error occurred while saving the bookstore dossier.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-8 max-w-5xl mx-auto pb-16"
      data-1p-ignore
      data-lpignore="true"
      data-bwignore="true"
      data-form-type="other"
      autoComplete="off"
    >
      {/* Header Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#E8E2D5]">
        <Link
          href="/admin"
          className="inline-flex items-center gap-1.5 text-xs font-serif text-stone-500 hover:text-[#2563EB] transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Curator Dashboard</span>
        </Link>

        <div className="flex items-center gap-3">
          <Button
            type="submit"
            variant="oxblood"
            size="md"
            disabled={loading}
            className="font-serif flex items-center gap-2 bg-[#F43F7A] hover:bg-[#E11D48] text-white"
          >
            <Save className="w-4 h-4 text-amber-200" />
            <span>
              {loading
                ? "Saving Dossier..."
                : isEditing
                ? "Update Bookstore Dossier"
                : "Save Bookstore Dossier"}
            </span>
          </Button>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-serif">
          {error}
        </div>
      )}

      {/* 1. Bookstore Identity & Core Information */}
      <section className="p-6 sm:p-8 rounded-2xl bg-white border border-[#E8E2D5] shadow-xs space-y-6">
        <div className="flex items-center gap-2 pb-3 border-b border-[#E8E2D5] text-sm font-mono font-bold text-[#F43F7A] uppercase tracking-wider">
          <Building2 className="w-4 h-4" />
          <span>1. Bookstore Identity &amp; Overview</span>
        </div>

        {/* Store Type Selector */}
        <div className="space-y-2">
          <label className="block text-xs font-mono text-stone-600 uppercase tracking-wider">
            STORE TYPE *
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {STORE_TYPE_OPTIONS.map((opt) => {
              const active = formData.storeType === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setFormData({ ...formData, storeType: opt.value })}
                  className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                    active
                      ? "bg-[#2563EB]/10 border-[#2563EB] ring-1 ring-[#2563EB]/30"
                      : "bg-[#FAF8F5] border-[#E8E2D5] hover:border-stone-400"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-serif font-bold text-stone-900">
                      {opt.label}
                    </span>
                    {active && (
                      <span className="px-1.5 py-0.5 rounded text-[9px] font-mono font-bold bg-[#2563EB] text-white uppercase">
                        Active
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] font-sans text-stone-500 mt-1 leading-snug">
                    {opt.description}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <div className="sm:col-span-2">
            <label className="block text-xs font-mono text-stone-600 mb-1">
              BOOKSTORE NAME *
            </label>
            <input
              type="text"
              required
              data-1p-ignore
              autoComplete="off"
              placeholder={
                formData.storeType === "online"
                  ? "e.g. Bookshop.org"
                  : formData.storeType === "chain"
                    ? "e.g. Barnes & Noble, B. Dalton Bookseller"
                    : "e.g. Gotham Book Mart"
              }
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              className="w-full px-3 py-2 text-sm bg-[#FAF8F5] border border-[#E8E2D5] rounded-lg text-stone-900 focus:outline-none focus:ring-2 focus:ring-[#2563EB]/30 font-serif"
            />
          </div>

          {formData.storeType === "online" ? (
            <div>
              <label className="block text-xs font-mono text-[#2563EB] font-bold mb-1">
                WEBSITE URL
              </label>
              <input
                type="url"
                data-1p-ignore
                autoComplete="off"
                placeholder="https://bookshop.org"
                value={formData.websiteUrl}
                onChange={(e) => setFormData({ ...formData, websiteUrl: e.target.value })}
                className="w-full px-3 py-2 text-sm bg-[#FAF8F5] border border-[#2563EB]/40 rounded-lg text-stone-900 focus:outline-none focus:ring-2 focus:ring-[#2563EB]/30 font-mono"
              />
            </div>
          ) : (
            <div>
              <label className="block text-xs font-mono text-stone-600 mb-1">
                {formData.storeType === "chain"
                  ? "PRIMARY CITY (OPTIONAL — BLANK FOR BRAND-WIDE)"
                  : "PRIMARY CITY *"}
              </label>
              <input
                type="text"
                required={formData.storeType === "independent"}
                data-1p-ignore
                autoComplete="off"
                placeholder={
                  formData.storeType === "chain"
                    ? "Leave blank for brand-wide bookmarks"
                    : "e.g. New York"
                }
                value={formData.city}
                onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                className="w-full px-3 py-2 text-sm bg-[#FAF8F5] border border-[#E8E2D5] rounded-lg text-stone-900 focus:outline-none focus:ring-2 focus:ring-[#2563EB]/30 font-serif"
              />
            </div>
          )}

          {formData.storeType !== "online" && (
            <div>
              <label className="block text-xs font-mono text-stone-600 mb-1">
                STATE / PROVINCE
              </label>
              <input
                type="text"
                data-1p-ignore
                autoComplete="off"
                placeholder="e.g. NY or Île-de-France"
                value={formData.stateProvince}
                onChange={(e) => setFormData({ ...formData, stateProvince: e.target.value })}
                className="w-full px-3 py-2 text-sm bg-[#FAF8F5] border border-[#E8E2D5] rounded-lg text-stone-900 focus:outline-none focus:ring-2 focus:ring-[#2563EB]/30 font-serif"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-mono text-stone-600 mb-1">
              {formData.storeType === "independent" ? "COUNTRY *" : "COUNTRY (OPTIONAL)"}
            </label>
            <input
              type="text"
              required={formData.storeType === "independent"}
              data-1p-ignore
              autoComplete="off"
              list="country-suggestions"
              placeholder="e.g. United States, United Kingdom, France"
              value={formData.country}
              onChange={(e) => setFormData({ ...formData, country: e.target.value })}
              className="w-full px-3 py-2 text-sm bg-[#FAF8F5] border border-[#E8E2D5] rounded-lg text-stone-900 focus:outline-none focus:ring-2 focus:ring-[#2563EB]/30 font-serif"
            />
            <datalist id="country-suggestions">
              <option value="United States" />
              <option value="United Kingdom" />
              <option value="France" />
              <option value="Canada" />
              <option value="Germany" />
              <option value="Japan" />
              <option value="Italy" />
              <option value="Spain" />
              <option value="Australia" />
              <option value="Ireland" />
              <option value="Scotland" />
              <option value="Netherlands" />
              <option value="Belgium" />
              <option value="Switzerland" />
              <option value="Austria" />
              <option value="Argentina" />
              <option value="Mexico" />
              <option value="Brazil" />
              <option value="Portugal" />
              <option value="Greece" />
              <option value="Sweden" />
              <option value="Norway" />
              <option value="Denmark" />
              <option value="India" />
              <option value="New Zealand" />
            </datalist>
          </div>

          <div>
            <label className="block text-xs font-mono text-stone-600 mb-1">
              YEAR OPENED (ESTABLISHED) *
            </label>
            <input
              type="number"
              required
              data-1p-ignore
              autoComplete="off"
              placeholder="e.g. 1920"
              value={formData.yearOpened}
              onChange={(e) => setFormData({ ...formData, yearOpened: e.target.value })}
              className="w-full px-3 py-2 text-sm bg-[#FAF8F5] border border-[#E8E2D5] rounded-lg text-stone-900 focus:outline-none focus:ring-2 focus:ring-[#2563EB]/30 font-mono"
            />
          </div>

          <div>
            <label className="block text-xs font-mono text-stone-600 mb-1">
              YEAR CLOSED (LEAVE BLANK IF OPERATING)
            </label>
            <input
              type="number"
              data-1p-ignore
              autoComplete="off"
              placeholder="e.g. 2007"
              value={formData.yearClosed}
              disabled={formData.isStillOperating}
              onChange={(e) => setFormData({ ...formData, yearClosed: e.target.value })}
              className="w-full px-3 py-2 text-sm bg-[#FAF8F5] border border-[#E8E2D5] rounded-lg text-stone-900 focus:outline-none focus:ring-2 focus:ring-[#2563EB]/30 font-mono disabled:opacity-50"
            />
          </div>

          <div className="flex items-center gap-2 pt-6">
            <input
              type="checkbox"
              id="isStillOperatingStore"
              data-1p-ignore
              checked={formData.isStillOperating}
              onChange={(e) =>
                setFormData({
                  ...formData,
                  isStillOperating: e.target.checked,
                  yearClosed: e.target.checked ? "" : formData.yearClosed,
                })
              }
              className="w-4 h-4 rounded text-[#10B981] border-[#E8E2D5] focus:ring-[#10B981]/30 cursor-pointer"
            />
            <label
              htmlFor="isStillOperatingStore"
              className="text-xs font-serif font-semibold text-stone-900 cursor-pointer"
            >
              Bookstore is Still Operating Today
            </label>
          </div>
        </div>

        {/* Name Changes & Bookstore Lineage */}
        <div className="pt-4 border-t border-[#E8E2D5] grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-mono text-stone-600 mb-1">
              FORMERLY KNOWN AS (SAME-OWNER RENAME / ALIAS)
            </label>
            <input
              type="text"
              data-1p-ignore
              autoComplete="off"
              placeholder="e.g. Smith's Used Books (1982–1998)"
              value={formData.formerNames}
              onChange={(e) => setFormData({ ...formData, formerNames: e.target.value })}
              className="w-full px-3 py-2 text-sm bg-[#FAF8F5] border border-[#E8E2D5] rounded-lg text-stone-900 focus:outline-none focus:ring-2 focus:ring-[#2563EB]/30 font-serif"
            />
            <p className="text-[11px] font-sans text-stone-500 mt-1">
              Searchable on the Home Page &amp; Directory so older bookmarks under a previous name still lead here.
            </p>
          </div>

          <div>
            <label className="block text-xs font-mono text-stone-600 mb-1">
              PRECEDED BY (SOLD &amp; RENAMED LINEAGE — OPTIONAL)
            </label>
            <select
              value={formData.predecessorId}
              onChange={(e) => setFormData({ ...formData, predecessorId: e.target.value })}
              className="w-full px-3 py-2 text-sm bg-[#FAF8F5] border border-[#E8E2D5] rounded-lg text-stone-900 focus:outline-none focus:ring-2 focus:ring-[#2563EB]/30 font-serif"
            >
              <option value="">— None (No Previous Bookstore Linked) —</option>
              {allStores
                .filter((s) => s.id !== formData.id)
                .map((store) => (
                  <option key={store.id} value={store.id}>
                    {store.name}
                    {store.city ? ` — ${store.city}` : ""}
                    {store.stateProvince ? `, ${store.stateProvince}` : ""} ({store.yearOpened}–{store.isStillOperating ? "Present" : store.yearClosed || "Closed"})
                  </option>
                ))}
            </select>
            <p className="text-[11px] font-sans text-stone-500 mt-1">
              Automatically links both pages with &ldquo;Preceded by&rdquo; and &ldquo;Succeeded by&rdquo; banners.
            </p>
          </div>
        </div>
      </section>

      {/* 1.5 Chain & Flagship Network Configuration */}
      {formData.storeType !== "online" && (
      <section className="p-6 sm:p-8 rounded-2xl bg-white border border-[#E8E2D5] shadow-xs space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-[#E8E2D5]">
          <div className="flex items-center gap-2 text-sm font-mono font-bold text-[#2563EB] uppercase tracking-wider">
            <Network className="w-4 h-4" />
            <span>Chain Bookstore &amp; Flagship Network</span>
          </div>
          {isEditing && formData.isFlagship && formData.id && (
            <Link
              href={`/admin/bookstores/new?flagshipId=${formData.id}&chainName=${encodeURIComponent(formData.chainName || formData.name)}&storeType=${formData.storeType}`}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-50 text-[#2563EB] border border-blue-200 hover:bg-blue-100 text-xs font-serif font-bold transition-all"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>+ Add Branch Store to this Flagship</span>
            </Link>
          )}
        </div>

        <p className="text-xs font-serif text-stone-500 italic">
          Configure whether this bookstore is a primary flagship store or an individual branch of a multi-store chain (e.g. Books West, Borders). Each branch is entered as its own bookstore with its own address and diecut storefront cutout, tied back to the flagship parent.
        </p>

        {/* Flagship vs Branch Checkboxes */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label
            className={`flex items-start gap-3 p-4 rounded-xl border transition-all cursor-pointer ${
              formData.isFlagship && !formData.flagshipId
                ? "bg-blue-50/80 border-[#2563EB] ring-1 ring-[#2563EB]/20"
                : "bg-[#FAF8F5] border-[#E8E2D5] hover:border-blue-300"
            }`}
          >
            <input
              type="checkbox"
              checked={Boolean(formData.isFlagship && !formData.flagshipId)}
              onChange={(e) => {
                const checked = e.target.checked;
                setIsBranchSelected(false);
                setFormData({
                  ...formData,
                  isFlagship: checked,
                  flagshipId: "",
                  branchLabel: checked ? "1st Location (Flagship)" : "",
                });
              }}
              className="mt-0.5 h-4 w-4 rounded border-stone-300 text-[#2563EB] focus:ring-[#2563EB]"
            />
            <div className="space-y-0.5">
              <span className="text-xs font-serif font-bold text-stone-900 block">
                ★ Flagship Bookstore (Founding / Primary Store)
              </span>
              <p className="text-[11px] font-sans text-stone-600">
                Mark as the flagship store. The 1st location serves as this bookstore&apos;s primary founding storefront. Other branches will link back to this store.
              </p>
            </div>
          </label>

          <label
            className={`flex items-start gap-3 p-4 rounded-xl border transition-all cursor-pointer ${
              Boolean(formData.flagshipId) || isBranchSelected
                ? "bg-amber-50/80 border-[#F59E0B] ring-1 ring-[#F59E0B]/20"
                : "bg-[#FAF8F5] border-[#E8E2D5] hover:border-amber-300"
            }`}
          >
            <input
              type="checkbox"
              checked={Boolean(formData.flagshipId) || isBranchSelected}
              onChange={(e) => {
                const checked = e.target.checked;
                setIsBranchSelected(checked);
                if (checked) {
                  setFormData({
                    ...formData,
                    isFlagship: false,
                    branchLabel:
                      formData.branchLabel && formData.branchLabel !== "1st Location (Flagship)"
                        ? formData.branchLabel
                        : "Branch Location",
                  });
                } else {
                  setFormData({
                    ...formData,
                    flagshipId: "",
                    branchLabel: "",
                  });
                }
              }}
              className="mt-0.5 h-4 w-4 rounded border-stone-300 text-[#F59E0B] focus:ring-[#F59E0B]"
            />
            <div className="space-y-0.5">
              <span className="text-xs font-serif font-bold text-stone-900 block">
                Branch of a Flagship Bookstore
              </span>
              <p className="text-[11px] font-sans text-stone-600">
                Mark as an affiliated branch location. Select its parent flagship from the dropdown below to organize it under that store.
              </p>
            </div>
          </label>
        </div>

        {/* Branch Configuration Details (Visible when Branch is selected) */}
        {(Boolean(formData.flagshipId) || isBranchSelected) && (
          <div className="p-4 sm:p-5 rounded-xl bg-amber-50/40 border border-amber-200/80 space-y-4 animate-in fade-in duration-200">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-mono font-bold text-stone-700 mb-1">
                  PARENT FLAGSHIP BOOKSTORE *
                </label>
                <select
                  value={formData.flagshipId}
                  onChange={(e) => {
                    const selId = e.target.value;
                    const parentStore = allStores.find((s) => s.id === selId);
                    const inheritsChain =
                      parentStore && normalizeStoreType(parentStore.storeType) === "chain";
                    setFormData({
                      ...formData,
                      flagshipId: selId,
                      isFlagship: false,
                      storeType: inheritsChain ? "chain" : formData.storeType,
                      chainName: formData.chainName || parentStore?.chainName || parentStore?.name || "",
                      branchLabel:
                        formData.branchLabel && formData.branchLabel !== "1st Location (Flagship)"
                          ? formData.branchLabel
                          : "Branch Location",
                    });
                  }}
                  className="w-full px-3 py-2 text-sm bg-white border border-[#E8E2D5] rounded-lg text-stone-900 focus:outline-none focus:ring-2 focus:ring-[#F59E0B]/30 font-serif"
                >
                  <option value="">— Select a Flagship Bookstore —</option>
                  {allStores
                    .filter((s) => s.id !== formData.id)
                    .map((store) => (
                      <option key={store.id} value={store.id}>
                        {store.name} — {store.city}
                        {store.stateProvince ? `, ${store.stateProvince}` : ""} {store.isFlagship ? "★ (Flagship)" : ""}
                      </option>
                    ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-mono text-stone-600 mb-1">
                  BRANCH DESCRIPTOR / SUBTITLE
                </label>
                <input
                  type="text"
                  data-1p-ignore
                  autoComplete="off"
                  placeholder="e.g. Atascadero Branch, Lompoc Branch"
                  value={formData.branchLabel}
                  onChange={(e) => setFormData({ ...formData, branchLabel: e.target.value })}
                  className="w-full px-3 py-2 text-sm bg-white border border-[#E8E2D5] rounded-lg text-stone-900 focus:outline-none focus:ring-2 focus:ring-[#F59E0B]/30 font-serif"
                />
              </div>

              <div>
                <label className="block text-xs font-mono text-stone-600 mb-1">
                  CHAIN / BRAND NAME (OPTIONAL)
                </label>
                <input
                  type="text"
                  data-1p-ignore
                  autoComplete="off"
                  placeholder="e.g. Books West, Borders"
                  value={formData.chainName}
                  onChange={(e) => setFormData({ ...formData, chainName: e.target.value })}
                  className="w-full px-3 py-2 text-sm bg-white border border-[#E8E2D5] rounded-lg text-stone-900 focus:outline-none focus:ring-2 focus:ring-[#F59E0B]/30 font-serif"
                />
              </div>
            </div>
          </div>
        )}
      </section>
      )}

      {/* 2. Multi-Location & Relocation History Manager */}
      {formData.storeType === "online" ? (
        <section className="p-5 sm:p-6 rounded-2xl bg-[#2563EB]/5 border border-[#2563EB]/20 flex items-start gap-3">
          <Globe className="w-5 h-5 text-[#2563EB] shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="text-xs font-mono font-bold text-[#2563EB] uppercase tracking-wider">
              Online-Only Bookstore — No Physical Address Required
            </p>
            <p className="text-xs font-serif text-stone-600">
              Physical street addresses, relocation history, and Google Maps are automatically hidden on the public page for Online-Only bookstores.
            </p>
          </div>
        </section>
      ) : (
      <section className="p-6 sm:p-8 rounded-2xl bg-white border border-[#E8E2D5] shadow-xs space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#E8E2D5]">
          <div>
            <h2 className="font-serif text-sm font-mono font-bold text-[#F43F7A] uppercase tracking-wider flex items-center gap-2">
              <Navigation className="w-4 h-4" />
              <span>2. Multi-Location &amp; Relocation History</span>
            </h2>
            <p className="text-xs font-serif text-stone-500 italic pt-0.5">
              Record physical address relocations across time (1st Location, 2nd Location, etc.). Individual branches should be created as their own bookstore entry and linked to this flagship store.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => addLocation()}
              className="text-xs font-serif flex items-center gap-1 bg-white border-[#E8E2D5]"
            >
              <Plus className="w-3.5 h-3.5 text-[#F43F7A]" />
              <span>Add Relocation</span>
            </Button>
          </div>
        </div>

        {/* Location Cards */}
        <div className="space-y-4">
          {locations.map((loc, index) => (
            <div
              key={loc.id || `loc-${index}`}
              className="p-5 rounded-xl border border-[#E8E2D5] bg-[#FAF8F5]/60 space-y-4 shadow-2xs"
            >
              <div className="flex items-center justify-between border-b border-[#E8E2D5] pb-2">
                <div className="flex items-center gap-2.5">
                  <span className="text-xs font-mono font-bold text-[#F43F7A]">
                    #{index + 1}
                  </span>

                  {index === 0 && !formData.flagshipId && (
                    <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-[#2563EB] text-white">
                      Flagship Store
                    </span>
                  )}

                  {/* Location Label Sequence Dropdown */}
                  <select
                    value={loc.label}
                    onChange={(e) => updateLocation(index, { label: e.target.value })}
                    className="text-xs font-serif font-bold bg-white border border-[#E8E2D5] rounded px-2.5 py-1 text-stone-900 focus:outline-none"
                  >
                    <option value="1st Location (Flagship)">1st Location (Flagship)</option>
                    {(loc.label === "1st Location" || loc.label === "1st Location (Original)") && (
                      <option value={loc.label}>1st Location (Flagship)</option>
                    )}
                    <option value="2nd Location">2nd Location</option>
                    <option value="3rd Location">3rd Location</option>
                    <option value="4th Location">4th Location</option>
                    <option value="New Location / Branch">New Location / Branch</option>
                    <option value="Current Location">Current Location</option>
                  </select>

                  {/* Moved Checkbox */}
                  <label className="inline-flex items-center gap-1.5 text-xs font-serif text-stone-600 cursor-pointer pl-2">
                    <input
                      type="checkbox"
                      checked={loc.isMovedFrom || false}
                      onChange={(e) => updateLocation(index, { isMovedFrom: e.target.checked })}
                      className="w-3.5 h-3.5 rounded text-rose-700 border-[#E8E2D5] focus:ring-rose-700/30 cursor-pointer"
                    />
                    <span className={loc.isMovedFrom ? "font-bold text-rose-700" : ""}>
                      Relocated / Moved from this address
                    </span>
                  </label>
                </div>

                {locations.length > 1 && (
                  <button
                    type="button"
                    onClick={() => removeLocation(index)}
                    className="text-stone-400 hover:text-rose-700 transition-colors p-1 cursor-pointer"
                    title="Remove Location"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-mono text-stone-600 mb-1">
                    {formData.storeType === "chain"
                      ? "STREET ADDRESS (OPTIONAL)"
                      : "STREET ADDRESS *"}
                  </label>
                  <input
                    type="text"
                    required={formData.storeType === "independent"}
                    data-1p-ignore
                    autoComplete="off"
                    placeholder={
                      formData.storeType === "chain"
                        ? "Optional — leave blank for brand-wide bookmarks"
                        : "e.g. 123 Fake Street or 41 West 47th Street"
                    }
                    value={loc.streetAddress}
                    onChange={(e) => updateLocation(index, { streetAddress: e.target.value })}
                    className="w-full px-3 py-1.5 text-xs bg-white border border-[#E8E2D5] rounded-lg text-stone-900 focus:outline-none font-serif"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-mono text-stone-600 mb-1">
                    YEARS ACTIVE AT THIS ADDRESS
                  </label>
                  <input
                    type="text"
                    data-1p-ignore
                    autoComplete="off"
                    placeholder="e.g. 1950–1955"
                    value={loc.yearsActive || ""}
                    onChange={(e) => updateLocation(index, { yearsActive: e.target.value })}
                    className="w-full px-3 py-1.5 text-xs bg-white border border-[#E8E2D5] rounded-lg text-stone-900 focus:outline-none font-mono"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-mono text-stone-600 mb-1">
                    CITY
                  </label>
                  <input
                    type="text"
                    data-1p-ignore
                    autoComplete="off"
                    placeholder="e.g. New York"
                    value={loc.city || formData.city}
                    onChange={(e) => updateLocation(index, { city: e.target.value })}
                    className="w-full px-3 py-1.5 text-xs bg-white border border-[#E8E2D5] rounded-lg text-stone-900 focus:outline-none font-serif"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-mono text-stone-600 mb-1">
                    STATE / PROVINCE
                  </label>
                  <input
                    type="text"
                    data-1p-ignore
                    autoComplete="off"
                    placeholder="e.g. NY"
                    value={loc.stateProvince || formData.stateProvince}
                    onChange={(e) => updateLocation(index, { stateProvince: e.target.value })}
                    className="w-full px-3 py-1.5 text-xs bg-white border border-[#E8E2D5] rounded-lg text-stone-900 focus:outline-none font-serif"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-mono text-stone-600 mb-1">
                    COUNTRY
                  </label>
                  <input
                    type="text"
                    data-1p-ignore
                    autoComplete="off"
                    placeholder="e.g. United States"
                    value={loc.country || formData.country}
                    onChange={(e) => updateLocation(index, { country: e.target.value })}
                    className="w-full px-3 py-1.5 text-xs bg-white border border-[#E8E2D5] rounded-lg text-stone-900 focus:outline-none font-serif"
                  />
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>
      )}

      {/* 3. Archival Photos, Storefront Hero & Press Clippings */}
      <section className="p-6 sm:p-8 rounded-2xl bg-white border border-[#E8E2D5] shadow-xs space-y-6">
        <div className="flex items-center gap-2 pb-3 border-b border-[#E8E2D5] text-sm font-mono font-bold text-[#F43F7A] uppercase tracking-wider">
          <Sparkles className="w-4 h-4 text-[#F59E0B]" />
          <span>3. Storefront Imagery &amp; Archival Press Media</span>
        </div>

        <MediaManager
          mediaList={archivalMedia}
          onChange={setArchivalMedia}
          timelineEvents={timelineEvents}
          onTimelineEventsChange={setTimelineEvents}
          bookstoreName={formData.name}
        />

        {/* Timeline Preview & Milestones */}
        {timelineEvents.length > 0 && (
          <div className="pt-6 border-t border-[#E8E2D5] space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="font-serif text-xs font-bold text-stone-900 uppercase tracking-wider flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-[#F43F7A]" />
                <span>Timeline Milestones ({timelineEvents.length})</span>
              </h4>
              <span className="text-[11px] font-serif text-stone-500">
                Check &ldquo;Add to Timeline&rdquo; on any clipping or photo above to add it to this timeline.
              </span>
            </div>
            <div className="p-4 rounded-xl bg-[#FAF8F5] border border-[#E8E2D5]">
              <BookstoreVerticalTimeline
                bookstore={{ ...formData, archivalMedia } as any}
                customEvents={timelineEvents}
                isEditable={true}
                onDeleteEvent={(eventId) =>
                  setTimelineEvents((prev) => prev.filter((ev) => ev.id !== eventId))
                }
              />
            </div>
          </div>
        )}
      </section>

      {/* 4. Historical Dossier Blurb & Curatorial Lore */}
      <section className="p-6 sm:p-8 rounded-2xl bg-white border border-[#E8E2D5] shadow-xs space-y-6">
        <div className="flex items-center justify-between pb-3 border-b border-[#E8E2D5]">
          <div className="flex items-center gap-2 text-sm font-mono font-bold text-[#F43F7A] uppercase tracking-wider">
            <FileText className="w-4 h-4" />
            <span>4. Historical Narrative &amp; Cultural Lore</span>
          </div>

          <div className="inline-flex rounded-lg border border-[#E8E2D5] p-0.5 bg-[#FAF8F5] text-xs font-serif">
            <button
              type="button"
              onClick={() => setBlurbTab("edit")}
              className={`px-3 py-1 rounded-md flex items-center gap-1.5 transition-all cursor-pointer ${
                blurbTab === "edit"
                  ? "bg-white text-stone-900 font-semibold shadow-xs border border-[#E8E2D5]"
                  : "text-stone-500 hover:text-stone-900"
              }`}
            >
              <Edit3 className="w-3.5 h-3.5 text-[#2563EB]" />
              <span>Edit Markdown</span>
            </button>
            <button
              type="button"
              onClick={() => setBlurbTab("preview")}
              className={`px-3 py-1 rounded-md flex items-center gap-1.5 transition-all cursor-pointer ${
                blurbTab === "preview"
                  ? "bg-white text-stone-900 font-semibold shadow-xs border border-[#E8E2D5]"
                  : "text-stone-500 hover:text-stone-900"
              }`}
            >
              <Eye className="w-3.5 h-3.5 text-[#F59E0B]" />
              <span>Live Preview</span>
            </button>
          </div>
        </div>

        {blurbTab === "edit" ? (
          <div>
            <textarea
              rows={8}
              required
              data-1p-ignore
              autoComplete="off"
              value={formData.historicalBlurb}
              onChange={(e) => setFormData({ ...formData, historicalBlurb: e.target.value })}
              className="w-full px-4 py-3 text-sm bg-[#FAF8F5] border border-[#E8E2D5] rounded-xl text-stone-900 font-mono focus:outline-none focus:ring-2 focus:ring-[#2563EB]/30 leading-relaxed"
            />
          </div>
        ) : (
          <div
            className="p-6 rounded-xl bg-[#FAF8F5] border border-[#E8E2D5] font-serif text-sm text-stone-900 leading-relaxed prose prose-stone max-w-none"
            dangerouslySetInnerHTML={{
              __html: marked.parse(formData.historicalBlurb || "") as string,
            }}
          />
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
          <div>
            <label className="block text-xs font-mono text-stone-600 mb-1">
              FOUNDERS &amp; PROPRIETORS
            </label>
            <input
              type="text"
              data-1p-ignore
              autoComplete="off"
              placeholder="e.g. Frances Steloff"
              value={formData.founders}
              onChange={(e) => setFormData({ ...formData, founders: e.target.value })}
              className="w-full px-3 py-2 text-sm bg-[#FAF8F5] border border-[#E8E2D5] rounded-lg text-stone-900 focus:outline-none focus:ring-2 focus:ring-[#2563EB]/30 font-serif"
            />
          </div>

          <div>
            <label className="block text-xs font-mono text-stone-600 mb-1">
              OFFICIAL WEBSITE OR ARCHIVE LINK
            </label>
            <input
              type="url"
              data-1p-ignore
              autoComplete="off"
              placeholder="https://..."
              value={formData.websiteUrl}
              onChange={(e) => setFormData({ ...formData, websiteUrl: e.target.value })}
              className="w-full px-3 py-2 text-sm bg-[#FAF8F5] border border-[#E8E2D5] rounded-lg text-stone-900 focus:outline-none focus:ring-2 focus:ring-[#2563EB]/30 font-serif"
            />
          </div>

          <div>
            <label className="block text-xs font-mono text-stone-600 mb-1">
              SPECIALTIES (COMMA SEPARATED)
            </label>
            <input
              type="text"
              data-1p-ignore
              autoComplete="off"
              placeholder="e.g. Modernist Poetry, Radical Literature, Small Press"
              value={formData.specialties}
              onChange={(e) => setFormData({ ...formData, specialties: e.target.value })}
              className="w-full px-3 py-2 text-sm bg-[#FAF8F5] border border-[#E8E2D5] rounded-lg text-stone-900 focus:outline-none focus:ring-2 focus:ring-[#2563EB]/30 font-serif"
            />
          </div>

          <div>
            <label className="block text-xs font-mono text-stone-600 mb-1">
              NOTABLE PATRONS &amp; TRIVIA (ONE PER LINE)
            </label>
            <textarea
              rows={2}
              placeholder="e.g. James Joyce Society meetings\nAnarchist gatherings"
              value={formData.notablePatronsTrivia}
              onChange={(e) =>
                setFormData({ ...formData, notablePatronsTrivia: e.target.value })
              }
              className="w-full px-3 py-2 text-sm bg-[#FAF8F5] border border-[#E8E2D5] rounded-lg text-stone-900 focus:outline-none focus:ring-2 focus:ring-[#2563EB]/30 font-serif"
            />
          </div>
        </div>
      </section>
    </form>
  );
}
