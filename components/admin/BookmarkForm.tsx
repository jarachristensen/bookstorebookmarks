"use client";

import React, { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { ImageDropzone } from "./ImageDropzone";
import type { MediaItem } from "./MediaManager";
import { MarkdownRenderer } from "@/components/exhibit/MarkdownRenderer";
import { Button } from "@/components/ui/Button";
import { Bookstore } from "@/db/schema";
import { parseDimensions } from "@/lib/utils/dimensions";
import { compressImageIfNeeded } from "@/lib/utils/image-compressor";
import {
  STORE_TYPE_OPTIONS,
  StoreType,
  normalizeStoreType,
  formatBookstoreLocation,
} from "@/lib/utils/store-type";
import {
  Bookmark,
  Building2,
  Sparkles,
  Layers,
  Save,
  ArrowLeft,
  Eye,
  FileEdit,
  CheckCircle,
  PlusCircle,
  Link as LinkIcon,
  ArrowLeftRight,
  Loader2,
  Search,
  Upload,
  Trash2,
  Camera,
  FileWarning,
  X,
} from "lucide-react";
import Link from "next/link";
import Image from "next/image";

export interface BookmarkFormData {
  bookmark: {
    id?: string;
    bookstoreId?: string;
    additionalBookstoreIds?: string[];
    title: string;
    accessionNo?: string;
    frontImageUrl: string;
    backImageUrl: string;
    yearProduced: string | number;
    material: string;
    dimensions: string;
    condition: string;
    acquisitionDate: string;
    acquisitionNotes: string;
    isFeatured: boolean;
    isBooksellerTicket?: boolean;
    tradeQuantity?: number;
    tradeCondition?: string;
    tradePhotos?: string[];
    displayOrder: number;
    accentColor: string;
  };
  bookstore: {
    id?: string;
    name: string;
    storeType?: StoreType;
    formerNames?: string;
    predecessorId?: string;
    city: string;
    stateProvince: string;
    country: string;
    streetAddress: string;
    yearOpened: string | number;
    yearClosed: string | number;
    isStillOperating: boolean;
    founders: string;
    specialties: string; // comma-separated input
    historicalBlurb: string;
    notablePatronsTrivia: string; // newline-separated input
    websiteUrl: string;
  };
  archivalMedia: MediaItem[];
}

export interface BookmarkFormProps {
  initialData?: BookmarkFormData;
  existingBookstores?: Bookstore[];
  isEditing?: boolean;
}

export function BookmarkForm({
  initialData,
  existingBookstores = [],
  isEditing = false,
}: BookmarkFormProps) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [isUploadingFront, setIsUploadingFront] = useState(false);
  const [isUploadingBack, setIsUploadingBack] = useState(false);
  const [isUploadingTradePhotos, setIsUploadingTradePhotos] = useState(false);
  const [error, setError] = useState("");
  const [blurbTab, setBlurbTab] = useState<"edit" | "preview">("edit");
  const tradePhotoInputRef = useRef<HTMLInputElement>(null);

  // Existing stores list state & Autocomplete Dropdown State
  const [bookstoresList, setBookstoresList] = useState<Bookstore[]>(existingBookstores);
  const [isStoreDropdownOpen, setIsStoreDropdownOpen] = useState(false);
  const storeDropdownRef = useRef<HTMLDivElement>(null);
  const [isAdditionalStorePickerOpen, setIsAdditionalStorePickerOpen] = useState(false);
  const [additionalStoreQuery, setAdditionalStoreQuery] = useState("");

  const [selectedStoreMode, setSelectedStoreMode] = useState<"existing" | "new">(
    initialData?.bookstore?.id && existingBookstores.some((s) => s.id === initialData.bookstore.id)
      ? "existing"
      : "new"
  );

  const [formData, setFormData] = useState<BookmarkFormData>(
    initialData || {
      bookmark: {
        additionalBookstoreIds: [],
        title: "",
        accessionNo: "",
        frontImageUrl: "",
        backImageUrl: "",
        yearProduced: "",
        material: "Letterpress Heavy Cardstock",
        dimensions: '2.25" × 7.5"',
        condition: "Fine",
        acquisitionDate: "",
        acquisitionNotes: "",
        isFeatured: false,
        isBooksellerTicket: false,
        tradeQuantity: 0,
        tradeCondition: "",
        tradePhotos: [],
        displayOrder: 0,
        accentColor: "#881337",
      },
      bookstore: {
        id: "",
        name: "",
        storeType: "independent",
        formerNames: "",
        predecessorId: "",
        city: "",
        stateProvince: "",
        country: "United States",
        streetAddress: "",
        yearOpened: "",
        yearClosed: "",
        isStillOperating: false,
        founders: "",
        specialties: "",
        historicalBlurb: "",
        notablePatronsTrivia: "",
        websiteUrl: "",
      },
      archivalMedia: [],
    }
  );

  // Close dropdown on outside click
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (
        storeDropdownRef.current &&
        !storeDropdownRef.current.contains(event.target as Node)
      ) {
        setIsStoreDropdownOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Fetch bookstores if not provided
  useEffect(() => {
    if (bookstoresList.length === 0) {
      fetch("/api/bookstores")
        .then((res) => res.json())
        .then((data) => {
          if (Array.isArray(data)) {
            setBookstoresList(data);
          }
        })
        .catch(() => {});
    }
  }, [bookstoresList.length]);

  const handleSelectExistingStore = (storeId: string) => {
    const found = bookstoresList.find((s) => s.id === storeId);
    if (!found) return;

    let specStr = "";
    try {
      if (found.specialties) specStr = JSON.parse(found.specialties).join(", ");
    } catch {}

    let triviaStr = "";
    try {
      if (found.notablePatronsTrivia)
        triviaStr = JSON.parse(found.notablePatronsTrivia).join("\n");
    } catch {}

    setFormData((prev) => ({
      ...prev,
      bookmark: {
        ...prev.bookmark,
        bookstoreId: found.id,
        additionalBookstoreIds: (prev.bookmark.additionalBookstoreIds || []).filter(
          (id) => id !== found.id
        ),
      },
      bookstore: {
        id: found.id,
        name: found.name,
        storeType: normalizeStoreType(found.storeType),
        formerNames: found.formerNames || "",
        predecessorId: found.predecessorId || "",
        city: found.city,
        stateProvince: found.stateProvince || "",
        country: found.country,
        streetAddress: found.streetAddress || "",
        yearOpened: found.yearOpened,
        yearClosed: found.yearClosed || "",
        isStillOperating: found.isStillOperating,
        founders: found.founders || "",
        specialties: specStr,
        historicalBlurb: found.historicalBlurb,
        notablePatronsTrivia: triviaStr,
        websiteUrl: found.websiteUrl || "",
      },
    }));
  };

  const parsedDimensions = parseDimensions(formData.bookmark.dimensions);
  const currentStoreType = normalizeStoreType(formData.bookstore.storeType);
  const primaryStoreId =
    selectedStoreMode === "existing" ? formData.bookstore.id : undefined;
  const additionalBookstoreIds = formData.bookmark.additionalBookstoreIds || [];
  const linkedAdditionalStores = additionalBookstoreIds
    .map((id) => bookstoresList.find((s) => s.id === id))
    .filter((s): s is Bookstore => s !== undefined && s.id !== primaryStoreId);

  const handleAddAdditionalStore = (storeId: string) => {
    if (!storeId || storeId === primaryStoreId) return;
    setFormData((prev) => {
      const current = prev.bookmark.additionalBookstoreIds || [];
      if (current.includes(storeId)) return prev;
      return {
        ...prev,
        bookmark: {
          ...prev.bookmark,
          additionalBookstoreIds: [...current, storeId],
        },
      };
    });
    setAdditionalStoreQuery("");
  };

  const handleRemoveAdditionalStore = (storeId: string) => {
    setFormData((prev) => ({
      ...prev,
      bookmark: {
        ...prev.bookmark,
        additionalBookstoreIds: (prev.bookmark.additionalBookstoreIds || []).filter(
          (id) => id !== storeId
        ),
      },
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (isUploadingFront || isUploadingBack || isUploadingTradePhotos) {
      setError("Scans are still uploading. Please wait a moment for the upload to finish before saving.");
      return;
    }

    if (!formData.bookmark.frontImageUrl) {
      setError("Please upload at least the front bookmark scan. If you recently dropped or selected a scan, please verify it finished uploading above.");
      return;
    }

    const requiresCity = currentStoreType === "independent";
    if (
      !formData.bookmark.title?.trim() ||
      !formData.bookstore.name?.trim() ||
      (requiresCity && !formData.bookstore.city?.trim())
    ) {
      setError(
        requiresCity
          ? "Please fill in the required title, bookstore name, and city fields."
          : "Please fill in the required title and bookstore name fields."
      );
      return;
    }

    setLoading(true);

    try {
      // Parse specialties array and trivia array
      const specialtiesArray = formData.bookstore.specialties
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);

      const triviaArray = formData.bookstore.notablePatronsTrivia
        .split("\n")
        .map((t) => t.trim())
        .filter(Boolean);

      const payload = {
        bookmark: {
          ...formData.bookmark,
          bookstoreId: selectedStoreMode === "existing" ? formData.bookstore.id : undefined,
          additionalBookstoreIds: (formData.bookmark.additionalBookstoreIds || []).filter(
            (id) => id !== (selectedStoreMode === "existing" ? formData.bookstore.id : undefined)
          ),
          yearProduced: formData.bookmark.yearProduced
            ? Number(formData.bookmark.yearProduced)
            : null,
          tradeQuantity: Number(formData.bookmark.tradeQuantity) || 0,
          tradeCondition: formData.bookmark.tradeCondition?.trim() || null,
          tradePhotos: formData.bookmark.tradePhotos || [],
        },
        bookstore: {
          ...formData.bookstore,
          id: selectedStoreMode === "existing" ? formData.bookstore.id : undefined,
          storeType: currentStoreType,
          city: currentStoreType === "online" ? "" : (formData.bookstore.city || "").trim(),
          stateProvince: currentStoreType === "online" ? "" : formData.bookstore.stateProvince,
          streetAddress: currentStoreType === "online" ? "" : formData.bookstore.streetAddress,
          yearOpened: Number(formData.bookstore.yearOpened) || 1900,
          yearClosed: formData.bookstore.yearClosed
            ? Number(formData.bookstore.yearClosed)
            : null,
          specialties: specialtiesArray,
          notablePatronsTrivia: triviaArray,
        },
        archivalMedia: formData.archivalMedia,
      };

      const url = isEditing
        ? `/api/bookmarks/${formData.bookmark.id}`
        : "/api/bookmarks";
      const method = isEditing ? "PUT" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to save record");
      }

      router.push("/admin");
      router.refresh();
    } catch (err: any) {
      setError(err.message || "An error occurred while saving.");
      setLoading(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="max-w-5xl mx-auto space-y-8"
      data-1p-ignore
      data-lpignore="true"
      data-bwignore="true"
      data-form-type="other"
      autoComplete="off"
    >
      {/* Top Bar Navigation & Save */}
      <div className="flex items-center justify-between pb-4 border-b border-[#E8E2D5]">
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
            disabled={loading || isUploadingFront || isUploadingBack}
            className="font-serif flex items-center gap-2 bg-[#F43F7A] hover:bg-[#E11D48] text-white"
          >
            {isUploadingFront || isUploadingBack || loading ? (
              <Loader2 className="w-4 h-4 animate-spin text-amber-200" />
            ) : (
              <Save className="w-4 h-4 text-amber-200" />
            )}
            <span>
              {isUploadingFront || isUploadingBack
                ? "Uploading Scan..."
                : loading
                ? "Cataloging..."
                : isEditing
                ? "Update Archive Record"
                : "Save Bookmark & Dossier"}
            </span>
          </Button>
        </div>
      </div>

      {/* Error Banner */}
      {error && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-serif">
          {error}
        </div>
      )}

      {/* 1. Bookmark Physical Specimen Section */}
      <div className="p-6 rounded-2xl bg-white border border-[#E8E2D5] shadow-xs space-y-6">
        <div className="flex items-center gap-2 pb-3 border-b border-[#E8E2D5] text-sm font-mono font-bold text-[#F43F7A] uppercase tracking-wider">
          <Bookmark className="w-4 h-4" />
          <span>1. Bookmark Specimen &amp; Physical Scans</span>
        </div>

        {/* Dual-Side Image Scanners (Stacked when landscape, side-by-side when portrait) */}
        <div
          className={
            parsedDimensions.isLandscape
              ? "flex flex-col gap-6"
              : "grid grid-cols-1 md:grid-cols-2 gap-8"
          }
        >
          <ImageDropzone
            label="Bookmark Front Scan"
            value={formData.bookmark.frontImageUrl}
            onChange={(url) => {
              setFormData((prev) => ({
                ...prev,
                bookmark: { ...prev.bookmark, frontImageUrl: url },
              }));
              if (typeof window !== "undefined" && url) {
                const img = new window.Image();
                img.src = url;
                img.onload = () => {
                  if (img.naturalWidth > img.naturalHeight) {
                    setFormData((prev) => {
                      const curDim = parseDimensions(prev.bookmark.dimensions);
                      if (!curDim.isLandscape) {
                        const maxDim = Math.max(curDim.width, curDim.height);
                        const minDim = Math.min(curDim.width, curDim.height);
                        return {
                          ...prev,
                          bookmark: {
                            ...prev.bookmark,
                            dimensions: `${maxDim}" × ${minDim}"`,
                          },
                        };
                      }
                      return prev;
                    });
                  } else if (img.naturalWidth < img.naturalHeight) {
                    setFormData((prev) => {
                      const curDim = parseDimensions(prev.bookmark.dimensions);
                      if (curDim.isLandscape) {
                        const maxDim = Math.max(curDim.width, curDim.height);
                        const minDim = Math.min(curDim.width, curDim.height);
                        return {
                          ...prev,
                          bookmark: {
                            ...prev.bookmark,
                            dimensions: `${minDim}" × ${maxDim}"`,
                          },
                        };
                      }
                      return prev;
                    });
                  }
                };
              }
            }}
            onUploadingChange={setIsUploadingFront}
            aspectRatio={parsedDimensions.isLandscape ? "landscape" : "bookmark"}
            required
          />

          <ImageDropzone
            label="Bookmark Verso / Back Scan (Optional)"
            value={formData.bookmark.backImageUrl || ""}
            onChange={(url) =>
              setFormData((prev) => ({
                ...prev,
                bookmark: { ...prev.bookmark, backImageUrl: url },
              }))
            }
            onUploadingChange={setIsUploadingBack}
            aspectRatio={parsedDimensions.isLandscape ? "landscape" : "bookmark"}
          />
        </div>

        {/* Bookmark Metadata Fields */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 pt-4">
          <div className="sm:col-span-2">
            <label className="block text-xs font-mono text-stone-600 mb-1">
              BOOKMARK TITLE / MOTTO *
            </label>
            <input
              type="text"
              required
              data-1p-ignore
              autoComplete="off"
              placeholder="e.g. Gotham Book Mart 'Wise Men Fish Here' Letterpress Bookmark"
              value={formData.bookmark.title}
              onChange={(e) =>
                setFormData({
                  ...formData,
                  bookmark: { ...formData.bookmark, title: e.target.value },
                })
              }
              className="w-full px-3 py-2 text-sm bg-[#FAF8F5] border border-[#E8E2D5] rounded-lg text-stone-900 focus:outline-none focus:ring-2 focus:ring-[#2563EB]/30 font-serif"
            />
          </div>

          <div>
            <label className="block text-xs font-mono text-stone-600 mb-1">
              YEAR PRODUCED (CIRCA)
            </label>
            <input
              type="number"
              data-1p-ignore
              autoComplete="off"
              placeholder="e.g. 1934 or 1975"
              value={formData.bookmark.yearProduced}
              onChange={(e) =>
                setFormData({
                  ...formData,
                  bookmark: { ...formData.bookmark, yearProduced: e.target.value },
                })
              }
              className="w-full px-3 py-2 text-sm bg-[#FAF8F5] border border-[#E8E2D5] rounded-lg text-stone-900 focus:outline-none focus:ring-2 focus:ring-[#2563EB]/30 font-mono"
            />
          </div>

          {/* Dynamic Measurements Field with Segmented Orientation Buttons & 1-Click Swap */}
          <div className="space-y-2">
            <label className="block text-xs font-mono text-stone-600">
              SPECIMEN ORIENTATION &amp; PHYSICAL MEASUREMENTS (W × H)
            </label>

            {/* Segmented Orientation Selector */}
            <div className="grid grid-cols-2 gap-2 p-1 bg-[#FAF8F5] rounded-lg border border-[#E8E2D5]">
              <button
                type="button"
                onClick={() => {
                  const maxDim = Math.max(parsedDimensions.width, parsedDimensions.height);
                  const minDim = Math.min(parsedDimensions.width, parsedDimensions.height);
                  // Force portrait (width < height)
                  setFormData((prev) => ({
                    ...prev,
                    bookmark: {
                      ...prev.bookmark,
                      dimensions: `${minDim}" × ${maxDim}"`,
                    },
                  }));
                }}
                className={`py-1.5 px-2.5 rounded-md text-xs font-serif flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                  !parsedDimensions.isLandscape
                    ? "bg-white text-stone-900 font-bold shadow-xs border border-[#E8E2D5]"
                    : "text-stone-500 hover:text-stone-900"
                }`}
              >
                <span className="text-sm leading-none">▯</span>
                <span>Portrait (Vertical)</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  const maxDim = Math.max(parsedDimensions.width, parsedDimensions.height);
                  const minDim = Math.min(parsedDimensions.width, parsedDimensions.height);
                  // Force landscape (width > height)
                  setFormData((prev) => ({
                    ...prev,
                    bookmark: {
                      ...prev.bookmark,
                      dimensions: `${maxDim}" × ${minDim}"`,
                    },
                  }));
                }}
                className={`py-1.5 px-2.5 rounded-md text-xs font-serif flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                  parsedDimensions.isLandscape
                    ? "bg-white text-[#F43F7A] font-bold shadow-xs border border-[#E8E2D5]"
                    : "text-stone-500 hover:text-stone-900"
                }`}
              >
                <span className="text-sm leading-none">▭</span>
                <span>Landscape (Horizontal)</span>
              </button>
            </div>

            {/* Input field + Swap Button */}
            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <input
                  type="text"
                  data-1p-ignore
                  autoComplete="off"
                  placeholder={'e.g. 2.25" × 7.5" or 7.0" × 2.25"'}
                  value={formData.bookmark.dimensions}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      bookmark: { ...formData.bookmark, dimensions: e.target.value },
                    })
                  }
                  className="w-full px-3 py-2 text-sm bg-[#FAF8F5] border border-[#E8E2D5] rounded-lg text-stone-900 focus:outline-none focus:ring-2 focus:ring-[#2563EB]/30 font-mono"
                />
              </div>

              <button
                type="button"
                onClick={() => {
                  setFormData((prev) => ({
                    ...prev,
                    bookmark: {
                      ...prev.bookmark,
                      dimensions: `${parsedDimensions.height}" × ${parsedDimensions.width}"`,
                    },
                  }));
                }}
                title="Swap Width and Height"
                className="px-3 py-2 text-xs font-serif bg-white border border-[#E8E2D5] rounded-lg text-stone-600 hover:text-[#F43F7A] hover:border-[#F43F7A] transition-colors flex items-center gap-1.5 shadow-2xs cursor-pointer shrink-0"
              >
                <ArrowLeftRight className="w-3.5 h-3.5 text-[#F43F7A]" />
                <span>Swap W ⇄ H</span>
              </button>
            </div>

            <p className="text-[11px] font-mono text-stone-500">
              Width: <span className="font-bold text-stone-900">{parsedDimensions.width}"</span> × Height: <span className="font-bold text-stone-900">{parsedDimensions.height}"</span> ({parsedDimensions.isLandscape ? "Landscape Mode" : "Portrait Mode"})
            </p>
          </div>

          <div>
            <label className="block text-xs font-mono text-stone-600 mb-1">
              MATERIAL &amp; STOCK
            </label>
            <input
              type="text"
              data-1p-ignore
              autoComplete="off"
              placeholder="e.g. Letterpress Cream Cardstock, Gloss Paper, Silk"
              value={formData.bookmark.material}
              onChange={(e) =>
                setFormData({
                  ...formData,
                  bookmark: { ...formData.bookmark, material: e.target.value },
                })
              }
              className="w-full px-3 py-2 text-sm bg-[#FAF8F5] border border-[#E8E2D5] rounded-lg text-stone-900 focus:outline-none focus:ring-2 focus:ring-[#2563EB]/30 font-serif"
            />
          </div>

          <div>
            <label className="block text-xs font-mono text-stone-600 mb-1">
              CONDITION GRADE
            </label>
            <input
              type="text"
              data-1p-ignore
              autoComplete="off"
              placeholder="e.g. Fine, Very Good, Aged Patina"
              value={formData.bookmark.condition}
              onChange={(e) =>
                setFormData({
                  ...formData,
                  bookmark: { ...formData.bookmark, condition: e.target.value },
                })
              }
              className="w-full px-3 py-2 text-sm bg-[#FAF8F5] border border-[#E8E2D5] rounded-lg text-stone-900 focus:outline-none focus:ring-2 focus:ring-[#2563EB]/30 font-serif"
            />
          </div>

          <div>
            <label className="block text-xs font-mono text-stone-600 mb-1">
              DATE ACQUIRED (OPTIONAL)
            </label>
            <input
              type="date"
              data-1p-ignore
              autoComplete="off"
              value={formData.bookmark.acquisitionDate || ""}
              onChange={(e) =>
                setFormData({
                  ...formData,
                  bookmark: { ...formData.bookmark, acquisitionDate: e.target.value },
                })
              }
              className="w-full px-3 py-2 text-sm bg-[#FAF8F5] border border-[#E8E2D5] rounded-lg text-stone-900 focus:outline-none focus:ring-2 focus:ring-[#2563EB]/30 font-mono"
            />
          </div>

          <div>
            <label className="block text-xs font-mono text-stone-600 mb-1 flex items-center justify-between">
              <span>TRADE COPIES AVAILABLE</span>
              <span className="text-[10px] text-amber-600 font-sans">Bookmark Bazaar if &gt; 0</span>
            </label>
            <input
              type="number"
              min="0"
              max="999"
              data-1p-ignore
              autoComplete="off"
              placeholder="0"
              value={formData.bookmark.tradeQuantity ?? 0}
              onChange={(e) =>
                setFormData({
                  ...formData,
                  bookmark: {
                    ...formData.bookmark,
                    tradeQuantity: Math.max(0, parseInt(e.target.value, 10) || 0),
                  },
                })
              }
              className="w-full px-3 py-2 text-sm bg-[#FAF8F5] border border-[#E8E2D5] rounded-lg text-stone-900 focus:outline-none focus:ring-2 focus:ring-[#2563EB]/30 font-mono"
            />
          </div>

          <div className="flex items-center gap-2 pt-6">
            <input
              type="checkbox"
              id="isFeatured"
              data-1p-ignore
              checked={formData.bookmark.isFeatured}
              onChange={(e) =>
                setFormData({
                  ...formData,
                  bookmark: { ...formData.bookmark, isFeatured: e.target.checked },
                })
              }
              className="w-4 h-4 rounded text-[#F43F7A] border-[#E8E2D5] focus:ring-[#F43F7A]/30 cursor-pointer"
            />
            <label htmlFor="isFeatured" className="text-xs font-serif font-semibold text-stone-900 cursor-pointer">
              Highlight as Featured Key Specimen
            </label>
          </div>

          <div className="flex items-center gap-2 pt-6">
            <input
              type="checkbox"
              id="isBooksellerTicket"
              data-1p-ignore
              checked={formData.bookmark.isBooksellerTicket || false}
              onChange={(e) =>
                setFormData({
                  ...formData,
                  bookmark: { ...formData.bookmark, isBooksellerTicket: e.target.checked },
                })
              }
              className="w-4 h-4 rounded text-[#2563EB] border-[#E8E2D5] focus:ring-[#2563EB]/30 cursor-pointer"
            />
            <label htmlFor="isBooksellerTicket" className="text-xs font-serif font-semibold text-stone-900 cursor-pointer">
              Bookseller Ticket (Rare Antique Binder/Bookseller Label)
            </label>
          </div>
        </div>

        <div>
          <label className="block text-xs font-mono text-stone-600 mb-1">
            CURATOR'S PROVENANCE &amp; ACQUISITION NOTES
          </label>
          <textarea
            rows={2}
            data-1p-ignore
            autoComplete="off"
            placeholder="e.g. Found inside a 1938 edition of Ulysses acquired in Greenwich Village..."
            value={formData.bookmark.acquisitionNotes || ""}
            onChange={(e) =>
              setFormData({
                ...formData,
                bookmark: { ...formData.bookmark, acquisitionNotes: e.target.value },
              })
            }
            className="w-full px-3 py-2 text-sm bg-[#FAF8F5] border border-[#E8E2D5] rounded-lg text-stone-900 focus:outline-none focus:ring-2 focus:ring-[#2563EB]/30 font-serif"
          />
        </div>

        {/* Bookmark Bazaar Only: Duplicate Condition(s) & Extra Photos */}
        <div className="p-4 rounded-xl bg-amber-50/60 border border-amber-200/80 space-y-4">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2 text-xs font-mono font-bold text-amber-900 uppercase tracking-wider">
              <FileWarning className="w-3.5 h-3.5 text-amber-600" />
              <span>Duplicate Condition(s) &amp; Extra Photos (Bookmark Bazaar Only)</span>
            </div>
            <span className="text-[10px] font-sans text-amber-800 bg-amber-100/80 border border-amber-200 px-2 py-0.5 rounded-full">
              Hidden from main Archive &amp; Bookstore pages
            </span>
          </div>

          <div>
            <label className="block text-xs font-serif font-semibold text-stone-800 mb-1">
              Duplicate Condition(s)
            </label>
            <textarea
              rows={2}
              data-1p-ignore
              autoComplete="off"
              placeholder="e.g. Copy 1 has a tiny bend on bottom left corner; Copy 2 is crisp with slight back toning..."
              value={formData.bookmark.tradeCondition || ""}
              onChange={(e) =>
                setFormData({
                  ...formData,
                  bookmark: { ...formData.bookmark, tradeCondition: e.target.value },
                })
              }
              className="w-full px-3 py-2 text-sm bg-white border border-amber-200 rounded-lg text-stone-900 focus:outline-none focus:ring-2 focus:ring-amber-400/40 font-serif"
            />
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label className="block text-xs font-serif font-semibold text-stone-800">
                Extra Duplicate Photos ({(formData.bookmark.tradePhotos || []).length})
              </label>
              <input
                ref={tradePhotoInputRef}
                type="file"
                accept="image/*"
                multiple
                className="hidden"
                onChange={async (e) => {
                  const files = e.target.files;
                  if (!files || files.length === 0) return;
                  setIsUploadingTradePhotos(true);
                  setError("");
                  try {
                    const uploaded: string[] = [];
                    for (const file of Array.from(files)) {
                      const optimized = await compressImageIfNeeded(file);
                      const fd = new FormData();
                      fd.append("file", optimized);
                      const res = await fetch("/api/upload", { method: "POST", body: fd });
                      const data = await res.json().catch(() => ({ error: "Upload failed" }));
                      if (!res.ok) throw new Error(data.error || "Upload failed");
                      if (data.url || data.path) uploaded.push(data.url || data.path);
                    }
                    if (uploaded.length > 0) {
                      setFormData((prev) => ({
                        ...prev,
                        bookmark: {
                          ...prev.bookmark,
                          tradePhotos: [...(prev.bookmark.tradePhotos || []), ...uploaded],
                        },
                      }));
                    }
                  } catch (err: any) {
                    setError(err.message || "Failed to upload duplicate photo.");
                  } finally {
                    setIsUploadingTradePhotos(false);
                    if (tradePhotoInputRef.current) tradePhotoInputRef.current.value = "";
                  }
                }}
              />
              <button
                type="button"
                disabled={isUploadingTradePhotos}
                onClick={() => tradePhotoInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-amber-300 text-xs font-serif font-semibold text-amber-900 hover:bg-amber-50 transition-colors cursor-pointer disabled:opacity-50"
              >
                {isUploadingTradePhotos ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-amber-600" />
                    <span>Uploading...</span>
                  </>
                ) : (
                  <>
                    <Upload className="w-3.5 h-3.5 text-amber-600" />
                    <span>Add Duplicate Photos</span>
                  </>
                )}
              </button>
            </div>

            {(formData.bookmark.tradePhotos || []).length > 0 ? (
              <div className="grid grid-cols-3 sm:grid-cols-5 gap-2.5">
                {(formData.bookmark.tradePhotos || []).map((url, idx) => (
                  <div
                    key={`${url}-${idx}`}
                    className="relative aspect-[3/4] rounded-lg overflow-hidden bg-white border border-amber-200 shadow-2xs"
                  >
                    <Image
                      src={url}
                      alt={`Duplicate photo ${idx + 1}`}
                      fill
                      unoptimized
                      className="object-contain p-1"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setFormData((prev) => ({
                          ...prev,
                          bookmark: {
                            ...prev.bookmark,
                            tradePhotos: (prev.bookmark.tradePhotos || []).filter((_, i) => i !== idx),
                          },
                        }))
                      }
                      aria-label={`Remove duplicate photo ${idx + 1}`}
                      className="absolute top-1 right-1 p-1 rounded-full bg-stone-900/80 text-white hover:bg-rose-600 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <div className="flex items-center gap-2 text-[11px] font-serif text-stone-500">
                <Camera className="w-3.5 h-3.5 text-stone-400" />
                <span>Optional: upload close-up photos of wear or multiple copies for traders.</span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 2. Associated Bookstore Selection & Dossier */}
      <div className="p-6 rounded-2xl bg-white border border-[#E8E2D5] shadow-xs space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-3 border-b border-[#E8E2D5]">
          <div className="flex items-center gap-2 text-sm font-mono font-bold text-[#F43F7A] uppercase tracking-wider">
            <Building2 className="w-4 h-4" />
            <span>2. Associated Bookstore Research Dossier</span>
          </div>

          {/* Existing Store Selector vs New Store Toggle */}
          {bookstoresList.length > 0 && !isEditing && (
            <div className="inline-flex rounded-lg border border-[#E8E2D5] p-0.5 bg-[#FAF8F5] text-xs font-serif">
              <button
                type="button"
                onClick={() => {
                  setSelectedStoreMode("existing");
                  if (bookstoresList[0]) handleSelectExistingStore(bookstoresList[0].id);
                }}
                className={`px-3 py-1.5 rounded-md flex items-center gap-1.5 transition-all cursor-pointer ${
                  selectedStoreMode === "existing"
                    ? "bg-white text-stone-900 font-semibold shadow-xs border border-[#E8E2D5]"
                    : "text-stone-500 hover:text-stone-900"
                }`}
              >
                <LinkIcon className="w-3.5 h-3.5 text-[#2563EB]" />
                <span>Link to Existing Bookstore</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setSelectedStoreMode("new");
                  setFormData((prev) => ({
                    ...prev,
                    bookmark: { ...prev.bookmark, bookstoreId: undefined },
                    bookstore: {
                      name: "",
                      storeType: "independent",
                      formerNames: "",
                      predecessorId: "",
                      city: "",
                      stateProvince: "",
                      country: "United States",
                      streetAddress: "",
                      yearOpened: "",
                      yearClosed: "",
                      isStillOperating: false,
                      founders: "",
                      specialties: "",
                      historicalBlurb: "",
                      notablePatronsTrivia: "",
                      websiteUrl: "",
                    },
                  }));
                }}
                className={`px-3 py-1.5 rounded-md flex items-center gap-1.5 transition-all cursor-pointer ${
                  selectedStoreMode === "new"
                    ? "bg-white text-stone-900 font-semibold shadow-xs border border-[#E8E2D5]"
                    : "text-stone-500 hover:text-stone-900"
                }`}
              >
                <PlusCircle className="w-3.5 h-3.5 text-[#F59E0B]" />
                <span>+ Add New Bookstore</span>
              </button>
            </div>
          )}
        </div>

        {/* Existing Store Selector Dropdown (Quick picker when mode is explicitly 'existing') */}
        {selectedStoreMode === "existing" && bookstoresList.length > 0 && (
          <div className="p-4 rounded-xl bg-[#FAF8F5] border border-[#E8E2D5] space-y-2">
            <label className="block text-xs font-mono font-bold text-stone-800 mb-1 flex items-center gap-1.5">
              <LinkIcon className="w-3.5 h-3.5 text-[#2563EB]" />
              <span>SELECT EXISTING BOOKSTORE IN YOUR ARCHIVE:</span>
            </label>
            <select
              data-1p-ignore
              value={formData.bookstore.id || bookstoresList[0]?.id}
              onChange={(e) => handleSelectExistingStore(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-white border border-[#E8E2D5] rounded-lg text-stone-900 font-serif focus:outline-none focus:ring-2 focus:ring-[#2563EB]/30"
            >
              {bookstoresList.map((store) => (
                <option key={store.id} value={store.id}>
                  {store.name} — {formatBookstoreLocation(store)} ({store.yearOpened}–{store.yearClosed || "Present"})
                </option>
              ))}
            </select>
            <p className="text-xs text-stone-500 font-serif italic">
              This bookmark will be added to this bookstore's collection. You can also view and edit the bookstore research details below.
            </p>
          </div>
        )}

        {/* Multi-Store Bookmark Linking (Optional additional stores listed on the same bookmark) */}
        {bookstoresList.length > 0 && (
          <div
            data-testid="additional-bookstores-section"
            className="p-4 rounded-xl bg-[#FAF8F5] border border-[#E8E2D5] space-y-3"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <div className="text-xs font-mono font-bold text-stone-800 flex items-center gap-1.5">
                  <LinkIcon className="w-3.5 h-3.5 text-[#845EC2]" />
                  <span>ADDITIONAL LINKED BOOKSTORES (OPTIONAL)</span>
                </div>
                <p className="text-[11px] text-stone-500 font-serif mt-0.5">
                  If this bookmark lists multiple store locations, link the extra bookstores here. It will appear once on the archive wall and show up on each linked store&apos;s page.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsAdditionalStorePickerOpen((open) => !open)}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-[#845EC2]/40 text-xs font-serif font-semibold text-[#6B21A8] hover:bg-[#F3E8FF] transition-colors cursor-pointer shrink-0"
              >
                <PlusCircle className="w-3.5 h-3.5 text-[#845EC2]" />
                <span>
                  {isAdditionalStorePickerOpen
                    ? "Close Store Picker"
                    : "+ Link Additional Store"}
                </span>
              </button>
            </div>

            {/* Selected Additional Stores Chips */}
            {linkedAdditionalStores.length > 0 && (
              <div
                data-testid="linked-additional-stores-list"
                className="flex flex-wrap gap-2"
              >
                {linkedAdditionalStores.map((extra) => {
                  const loc = formatBookstoreLocation(extra);
                  return (
                    <span
                      key={extra.id}
                      className="inline-flex items-center gap-1.5 pl-3 pr-1.5 py-1 rounded-full bg-[#F3E8FF] border border-[#845EC2]/30 text-xs font-serif text-[#581C87]"
                    >
                      <span className="font-semibold">{extra.name}</span>
                      {loc && (
                        <span className="font-mono text-[10px] text-[#7E22CE]">
                          · {loc}
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => handleRemoveAdditionalStore(extra.id)}
                        aria-label={`Remove linked bookstore ${extra.name}`}
                        className="p-0.5 rounded-full hover:bg-[#845EC2]/20 text-[#6B21A8] transition-colors cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </span>
                  );
                })}
              </div>
            )}

            {/* Inline Searchable Picker for Adding Additional Bookstores */}
            {isAdditionalStorePickerOpen && (
              <div className="p-3 rounded-xl bg-white border border-[#E8E2D5] shadow-xs space-y-2.5">
                <div className="relative">
                  <input
                    type="text"
                    data-1p-ignore
                    autoComplete="off"
                    placeholder="Search bookstores by name, former name, city, or state..."
                    value={additionalStoreQuery}
                    onChange={(e) => setAdditionalStoreQuery(e.target.value)}
                    aria-label="Search additional bookstores to link"
                    className="w-full pl-8 pr-3 py-2 text-xs bg-[#FAF8F5] border border-[#E8E2D5] rounded-lg text-stone-900 focus:outline-none focus:ring-2 focus:ring-[#845EC2]/30 font-serif"
                  />
                  <Search className="w-3.5 h-3.5 text-stone-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>

                {(() => {
                  const primaryStore = primaryStoreId
                    ? bookstoresList.find((s) => s.id === primaryStoreId)
                    : undefined;
                  const familyRootId = primaryStore
                    ? primaryStore.flagshipId || primaryStore.id
                    : null;
                  const isSister = (s: Bookstore) =>
                    Boolean(
                      familyRootId &&
                        (s.id === familyRootId || s.flagshipId === familyRootId)
                    );

                  const q = additionalStoreQuery.trim().toLowerCase();
                  const candidates = bookstoresList
                    .filter((s) => {
                      if (s.id === primaryStoreId) return false;
                      if (additionalBookstoreIds.includes(s.id)) return false;
                      if (!q) return true;
                      return (
                        s.name?.toLowerCase().includes(q) ||
                        (s.formerNames && s.formerNames.toLowerCase().includes(q)) ||
                        s.city?.toLowerCase().includes(q) ||
                        (s.stateProvince &&
                          s.stateProvince.toLowerCase().includes(q)) ||
                        (s.streetAddress &&
                          s.streetAddress.toLowerCase().includes(q)) ||
                        (s.branchLabel && s.branchLabel.toLowerCase().includes(q))
                      );
                    })
                    .sort((a, b) => {
                      const aSis = isSister(a) ? 0 : 1;
                      const bSis = isSister(b) ? 0 : 1;
                      if (aSis !== bSis) return aSis - bSis;
                      return (a.name || "").localeCompare(b.name || "");
                    });

                  if (candidates.length === 0) {
                    return (
                      <p className="text-xs text-stone-500 font-serif italic text-center py-3">
                        {q
                          ? `No other bookstores match "${additionalStoreQuery}".`
                          : "All bookstores in the archive are already linked to this bookmark."}
                      </p>
                    );
                  }

                  return (
                    <div className="max-h-56 overflow-y-auto divide-y divide-[#F5F2EB] border border-[#F0EBE1] rounded-lg">
                      {candidates.slice(0, 25).map((store) => {
                        const sister = isSister(store);
                        return (
                          <button
                            key={store.id}
                            type="button"
                            onClick={() => handleAddAdditionalStore(store.id)}
                            className="w-full text-left px-3 py-2 hover:bg-[#F3E8FF]/60 transition-colors flex items-center justify-between gap-3 cursor-pointer"
                          >
                            <div className="min-w-0">
                              <div className="font-serif font-bold text-xs text-stone-900 flex items-center gap-1.5 flex-wrap">
                                <Building2 className="w-3.5 h-3.5 text-[#845EC2] shrink-0" />
                                <span className="truncate">{store.name}</span>
                                {sister && (
                                  <span className="text-[9.5px] font-mono font-bold px-1.5 py-0.2 rounded bg-amber-100 text-amber-900 uppercase">
                                    Sister Store
                                  </span>
                                )}
                              </div>
                              <div className="text-[11px] text-stone-500 font-serif truncate">
                                {formatBookstoreLocation(store)}
                                {store.streetAddress ? ` • ${store.streetAddress}` : ""}
                              </div>
                            </div>
                            <span className="text-[10px] font-mono font-bold text-[#6B21A8] shrink-0">
                              + Link
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  );
                })()}
              </div>
            )}
          </div>
        )}

        {/* Store Type Selector */}
        <div className="space-y-2">
          <label className="block text-xs font-mono text-stone-600 uppercase tracking-wider">
            BOOKSTORE TYPE
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {STORE_TYPE_OPTIONS.map((opt) => {
              const active = currentStoreType === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() =>
                    setFormData((prev) => ({
                      ...prev,
                      bookstore: { ...prev.bookstore, storeType: opt.value },
                    }))
                  }
                  className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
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
                  <p className="text-[10px] font-sans text-stone-500 mt-0.5 leading-snug">
                    {opt.description}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {/* Bookstore Name with Live Autocomplete Dropdown */}
          <div className="sm:col-span-2 relative" ref={storeDropdownRef}>
            <label className="block text-xs font-mono text-stone-600 mb-1 flex items-center justify-between">
              <span>BOOKSTORE NAME *</span>
              <span className="text-[10px] text-stone-400 font-sans">Type to search existing stores or add new</span>
            </label>
            <div className="relative">
              <input
                type="text"
                required
                data-1p-ignore
                autoComplete="off"
                placeholder="e.g. Gotham Book Mart"
                value={formData.bookstore.name}
                onFocus={() => setIsStoreDropdownOpen(true)}
                onChange={(e) => {
                  const newName = e.target.value;
                  setFormData((prev) => ({
                    ...prev,
                    bookstore: {
                      ...prev.bookstore,
                      name: newName,
                      id: selectedStoreMode === "existing" && prev.bookstore.name !== newName ? undefined : prev.bookstore.id,
                    },
                    bookmark: {
                      ...prev.bookmark,
                      bookstoreId: selectedStoreMode === "existing" && prev.bookstore.name !== newName ? undefined : prev.bookmark.bookstoreId,
                    },
                  }));
                  if (selectedStoreMode === "existing" && formData.bookstore.name !== newName) {
                    setSelectedStoreMode("new");
                  }
                  setIsStoreDropdownOpen(true);
                }}
                className="w-full px-3 py-2 text-sm bg-[#FAF8F5] border border-[#E8E2D5] rounded-lg text-stone-900 focus:outline-none focus:ring-2 focus:ring-[#2563EB]/30 font-serif pr-8"
              />
              <Search className="w-4 h-4 text-stone-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>

            {/* Live Autocomplete Suggestions Dropdown */}
            {isStoreDropdownOpen && bookstoresList.length > 0 && (
              <div className="absolute z-30 left-0 right-0 top-full mt-1 bg-white border border-[#E8E2D5] rounded-xl shadow-xl max-h-72 overflow-y-auto divide-y divide-[#F5F2EB]">
                {formData.bookstore.name.trim() && (
                  <div
                    onMouseDown={(e) => {
                      e.preventDefault();
                      setSelectedStoreMode("new");
                      setFormData((prev) => ({
                        ...prev,
                        bookmark: { ...prev.bookmark, bookstoreId: undefined },
                        bookstore: { ...prev.bookstore, id: undefined },
                      }));
                      setIsStoreDropdownOpen(false);
                    }}
                    className="p-3 bg-stone-50 hover:bg-[#FAF8F5] cursor-pointer flex items-center justify-between text-xs transition-colors border-b border-[#E8E2D5]"
                  >
                    <div className="flex items-center gap-2 text-stone-800 font-medium">
                      <PlusCircle className="w-4 h-4 text-[#F43F7A] shrink-0" />
                      <span>Create as <strong>NEW</strong> bookstore: &ldquo;{formData.bookstore.name}&rdquo;</span>
                    </div>
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-semibold shrink-0">
                      Separate Record
                    </span>
                  </div>
                )}

                {(() => {
                  const q = (formData.bookstore.name || "").trim().toLowerCase();
                  const matches = bookstoresList.filter((s) => {
                    if (!q) return true;
                    return (
                      s.name?.toLowerCase().includes(q) ||
                      (s.formerNames && s.formerNames.toLowerCase().includes(q)) ||
                      s.city?.toLowerCase().includes(q) ||
                      (s.stateProvince && s.stateProvince.toLowerCase().includes(q)) ||
                      (s.streetAddress && s.streetAddress.toLowerCase().includes(q))
                    );
                  });

                  if (matches.length === 0) {
                    return (
                      <div className="p-3 text-xs text-stone-500 font-serif italic text-center">
                        No existing bookstores match &ldquo;{formData.bookstore.name}&rdquo;. It will be saved as a new bookstore.
                      </div>
                    );
                  }

                  return (
                    <>
                      <div className="px-3 py-1.5 bg-[#FAF8F5] text-[10px] font-mono text-stone-500 uppercase tracking-wider flex items-center justify-between">
                        <span>Matching Existing Bookstores ({matches.length})</span>
                        <span className="text-[9px] text-stone-400 font-sans">Click to link &amp; autofill</span>
                      </div>
                      {matches.slice(0, 10).map((store) => (
                        <div
                          key={store.id}
                          onMouseDown={(e) => {
                            e.preventDefault();
                            handleSelectExistingStore(store.id);
                            setSelectedStoreMode("existing");
                            setIsStoreDropdownOpen(false);
                          }}
                          className={`p-3 hover:bg-blue-50/70 cursor-pointer text-xs transition-colors flex items-center justify-between gap-3 ${
                            store.id === formData.bookstore.id && selectedStoreMode === "existing"
                              ? "bg-blue-50/50"
                              : ""
                          }`}
                        >
                          <div>
                            <div className="font-serif font-bold text-stone-900 flex items-center gap-1.5">
                              <Building2 className="w-3.5 h-3.5 text-[#2563EB] shrink-0" />
                              <span>{store.name}</span>
                              {store.id === formData.bookstore.id && selectedStoreMode === "existing" && (
                                <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-blue-100 text-blue-800">
                                  Linked
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-stone-500 font-serif">
                              {formatBookstoreLocation(store)}
                              {store.streetAddress ? ` • ${store.streetAddress}` : ""}
                            </div>
                          </div>
                          <div className="text-[11px] font-mono text-stone-400 shrink-0">
                            {store.yearOpened}–{store.yearClosed || "Present"}
                          </div>
                        </div>
                      ))}
                    </>
                  );
                })()}
              </div>
            )}

            {/* Mode & Status Badge Below Bookstore Name */}
            {selectedStoreMode === "existing" && formData.bookstore.id ? (
              <div className="mt-2 p-2.5 bg-blue-50/80 border border-blue-200 rounded-lg text-xs font-serif text-blue-900 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <LinkIcon className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                  <span>
                    Linked to existing archive bookstore: <strong>{formData.bookstore.name}</strong> ({formatBookstoreLocation(formData.bookstore)})
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedStoreMode("new");
                    setFormData((prev) => ({
                      ...prev,
                      bookmark: { ...prev.bookmark, bookstoreId: undefined },
                      bookstore: { ...prev.bookstore, id: undefined },
                    }));
                  }}
                  className="text-[11px] text-blue-700 underline hover:text-blue-900 font-sans font-medium cursor-pointer whitespace-nowrap self-start sm:self-auto"
                >
                  + Unlink &amp; Create as New Store Instead
                </button>
              </div>
            ) : (
              <div className="mt-1.5 flex items-center gap-1.5 text-[11px] font-mono text-emerald-700">
                <span className="w-2 h-2 rounded-full bg-emerald-500 inline-block shrink-0" />
                <span>Creating new bookstore record (won&apos;t overwrite existing bookstores with the same name).</span>
              </div>
            )}
          </div>

          {currentStoreType !== "online" && (
            <div>
              <label className="block text-xs font-mono text-stone-600 mb-1">
                {currentStoreType === "chain" ? "CITY (OPTIONAL)" : "CITY *"}
              </label>
              <input
                type="text"
                required={currentStoreType === "independent"}
                data-1p-ignore
                autoComplete="off"
                placeholder={
                  currentStoreType === "chain"
                    ? "Leave blank for brand-wide bookmarks"
                    : "e.g. New York"
                }
                value={formData.bookstore.city}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    bookstore: { ...formData.bookstore, city: e.target.value },
                  })
                }
                className="w-full px-3 py-2 text-sm bg-[#FAF8F5] border border-[#E8E2D5] rounded-lg text-stone-900 focus:outline-none focus:ring-2 focus:ring-[#2563EB]/30 font-serif"
              />
            </div>
          )}

          {currentStoreType !== "online" && (
            <div>
              <label className="block text-xs font-mono text-stone-600 mb-1">
                STATE / PROVINCE
              </label>
              <input
                type="text"
                data-1p-ignore
                autoComplete="off"
                placeholder="e.g. NY"
                value={formData.bookstore.stateProvince || ""}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    bookstore: { ...formData.bookstore, stateProvince: e.target.value },
                  })
                }
                className="w-full px-3 py-2 text-sm bg-[#FAF8F5] border border-[#E8E2D5] rounded-lg text-stone-900 focus:outline-none focus:ring-2 focus:ring-[#2563EB]/30 font-serif"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-mono text-stone-600 mb-1">
              COUNTRY
            </label>
            <input
              type="text"
              data-1p-ignore
              autoComplete="off"
              list="country-suggestions"
              placeholder="e.g. United States, United Kingdom, France"
              value={formData.bookstore.country}
              onChange={(e) =>
                setFormData({
                  ...formData,
                  bookstore: { ...formData.bookstore, country: e.target.value },
                })
              }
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

          {currentStoreType !== "online" && (
            <div>
              <label className="block text-xs font-mono text-stone-600 mb-1">
                STREET ADDRESS
              </label>
              <input
                type="text"
                data-1p-ignore
                autoComplete="off"
                placeholder={
                  currentStoreType === "chain"
                    ? "Optional — leave blank for brand-wide bookmarks"
                    : "e.g. 41 West 47th Street"
                }
                value={formData.bookstore.streetAddress || ""}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    bookstore: { ...formData.bookstore, streetAddress: e.target.value },
                  })
                }
                className="w-full px-3 py-2 text-sm bg-[#FAF8F5] border border-[#E8E2D5] rounded-lg text-stone-900 focus:outline-none focus:ring-2 focus:ring-[#2563EB]/30 font-serif"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-mono text-stone-600 mb-1">
              YEAR OPENED
            </label>
            <input
              type="number"
              data-1p-ignore
              autoComplete="off"
              placeholder="e.g. 1920"
              value={formData.bookstore.yearOpened}
              onChange={(e) =>
                setFormData({
                  ...formData,
                  bookstore: { ...formData.bookstore, yearOpened: e.target.value },
                })
              }
              className="w-full px-3 py-2 text-sm bg-[#FAF8F5] border border-[#E8E2D5] rounded-lg text-stone-900 focus:outline-none focus:ring-2 focus:ring-[#2563EB]/30 font-mono"
            />
          </div>

          <div>
            <label className="block text-xs font-mono text-stone-600 mb-1">
              YEAR CLOSED (OR LEAVE BLANK IF OPERATING)
            </label>
            <input
              type="number"
              data-1p-ignore
              autoComplete="off"
              placeholder="e.g. 2007"
              value={formData.bookstore.yearClosed || ""}
              disabled={formData.bookstore.isStillOperating}
              onChange={(e) => {
                const val = e.target.value;
                setFormData({
                  ...formData,
                  bookstore: {
                    ...formData.bookstore,
                    yearClosed: val,
                    isStillOperating: val.trim() ? false : formData.bookstore.isStillOperating,
                  },
                });
              }}
              className="w-full px-3 py-2 text-sm bg-[#FAF8F5] border border-[#E8E2D5] rounded-lg text-stone-900 focus:outline-none focus:ring-2 focus:ring-[#2563EB]/30 font-mono disabled:opacity-50"
            />
          </div>

          <div className="flex items-center gap-2 pt-6">
            <input
              type="checkbox"
              id="isStillOperating"
              data-1p-ignore
              checked={formData.bookstore.isStillOperating}
              onChange={(e) =>
                setFormData({
                  ...formData,
                  bookstore: {
                    ...formData.bookstore,
                    isStillOperating: e.target.checked,
                    yearClosed: e.target.checked ? "" : formData.bookstore.yearClosed,
                  },
                })
              }
              className="w-4 h-4 rounded text-[#10B981] border-[#E8E2D5] focus:ring-[#10B981]/30 cursor-pointer"
            />
            <label htmlFor="isStillOperating" className="text-xs font-serif font-semibold text-stone-900 cursor-pointer">
              Bookstore is Still Operating Today
            </label>
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-mono text-stone-600 mb-1">
              FOUNDERS &amp; KEY FIGURES
            </label>
            <input
              type="text"
              data-1p-ignore
              autoComplete="off"
              placeholder="e.g. Frances Steloff"
              value={formData.bookstore.founders || ""}
              onChange={(e) =>
                setFormData({
                  ...formData,
                  bookstore: { ...formData.bookstore, founders: e.target.value },
                })
              }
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
              placeholder="e.g. Modernist Poetry, Rare Editions, Cinema"
              value={formData.bookstore.specialties}
              onChange={(e) =>
                setFormData({
                  ...formData,
                  bookstore: { ...formData.bookstore, specialties: e.target.value },
                })
              }
              className="w-full px-3 py-2 text-sm bg-[#FAF8F5] border border-[#E8E2D5] rounded-lg text-stone-900 focus:outline-none focus:ring-2 focus:ring-[#2563EB]/30 font-serif"
            />
          </div>

          <div>
            <label className="block text-xs font-mono text-stone-600 mb-1">BOOKSTORE WEBSITE URL</label>
            <input
              type="url"
              placeholder="https://example.com"
              value={formData.bookstore.websiteUrl || ""}
              onChange={(e) => setFormData((prev) => ({
                ...prev,
                bookstore: { ...prev.bookstore, websiteUrl: e.target.value },
              }))}
              className="w-full px-3 py-2 text-sm bg-[#FAF8F5] border border-[#E8E2D5] rounded-lg text-stone-900 focus:outline-none focus:ring-2 focus:ring-[#2563EB]/30 font-serif"
            />
          </div>
        </div>

        {/* Markdown Research Blurb with Live Preview */}
        <div className="space-y-2 pt-2">
          <div className="flex items-center justify-between">
            <label className="block text-xs font-mono text-stone-600">
              RESEARCH NARRATIVE BLURB &amp; HISTORICAL ESSAY (MARKDOWN)
            </label>
            <div className="inline-flex rounded-lg border border-[#E8E2D5] p-0.5 bg-[#FAF8F5] text-xs font-serif">
              <button
                type="button"
                onClick={() => setBlurbTab("edit")}
                className={`px-2.5 py-1 rounded-md flex items-center gap-1 transition-all cursor-pointer ${
                  blurbTab === "edit"
                    ? "bg-white text-stone-900 font-semibold shadow-xs border border-[#E8E2D5]"
                    : "text-stone-500 hover:text-stone-900"
                }`}
              >
                <FileEdit className="w-3 h-3 text-[#2563EB]" />
                <span>Write</span>
              </button>
              <button
                type="button"
                onClick={() => setBlurbTab("preview")}
                className={`px-2.5 py-1 rounded-md flex items-center gap-1 transition-all cursor-pointer ${
                  blurbTab === "preview"
                    ? "bg-white text-stone-900 font-semibold shadow-xs border border-[#E8E2D5]"
                    : "text-stone-500 hover:text-stone-900"
                }`}
              >
                <Eye className="w-3 h-3 text-[#F59E0B]" />
                <span>Preview</span>
              </button>
            </div>
          </div>

          {blurbTab === "edit" ? (
            <textarea
              rows={8}
              data-1p-ignore
              autoComplete="off"
              value={formData.bookstore.historicalBlurb}
              onChange={(e) =>
                setFormData({
                  ...formData,
                  bookstore: { ...formData.bookstore, historicalBlurb: e.target.value },
                })
              }
              placeholder="Write your research essay on the bookstore's origins, literary significance, and history..."
              className="w-full p-4 text-sm bg-[#FAF8F5] border border-[#E8E2D5] rounded-xl text-stone-900 focus:outline-none focus:ring-2 focus:ring-[#2563EB]/30 font-serif leading-relaxed"
            />
          ) : (
            <div className="p-6 bg-[#FAF8F5] border border-[#E8E2D5] rounded-xl min-h-[200px]">
              <MarkdownRenderer content={formData.bookstore.historicalBlurb} />
            </div>
          )}
        </div>

        {/* Trivia / Anecdotes */}
        <div>
          <label className="block text-xs font-mono text-stone-600 mb-1">
            NOTABLE PATRONS &amp; ANECDOTES / TRIVIA (ONE PER LINE)
          </label>
          <textarea
            rows={3}
            data-1p-ignore
            autoComplete="off"
            value={formData.bookstore.notablePatronsTrivia}
            onChange={(e) =>
              setFormData({
                ...formData,
                bookstore: { ...formData.bookstore, notablePatronsTrivia: e.target.value },
              })
            }
            placeholder="e.g. Patti Smith worked as a clerk here in the 1970s."
            className="w-full px-3 py-2 text-sm bg-[#FAF8F5] border border-[#E8E2D5] rounded-lg text-stone-900 focus:outline-none focus:ring-2 focus:ring-[#2563EB]/30 font-serif"
          />
        </div>
      </div>

      {/* Bottom Save Button */}
      <div className="flex items-center justify-end gap-4 py-4">
        <Link href="/admin">
          <Button type="button" variant="secondary" size="md" className="font-serif border-[#E8E2D5]">
            Cancel
          </Button>
        </Link>

        <Button
          type="submit"
          variant="oxblood"
          size="md"
          disabled={loading}
          className="font-serif flex items-center gap-2 bg-[#F43F7A] hover:bg-[#E11D48] text-white"
        >
          <CheckCircle className="w-4 h-4 text-amber-200" />
          <span>
            {loading
              ? "Cataloging..."
              : isEditing
              ? "Update Archive Record"
              : "Save Bookmark & Dossier"}
          </span>
        </Button>
      </div>
    </form>
  );
}
