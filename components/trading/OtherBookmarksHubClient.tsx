"use client";

import React, { useState, useMemo, useEffect, useRef } from "react";
import Image from "next/image";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import { NonBookstoreBookmark } from "@/db/schema";
import { parseDimensions } from "@/lib/utils/dimensions";
import { parseTradePhotos } from "@/lib/utils/trade-photos";
import {
  OTHER_BOOKMARKS_CART_STORAGE_KEY,
  loadTradeCart,
  saveTradeCart,
  clearTradeCart,
} from "@/lib/utils/trade-cart";
import { Header } from "@/components/ui/Header";
import { FormattedText } from "@/components/ui/FormattedText";
import {
  ArrowLeftRight,
  Search,
  Check,
  Plus,
  Trash2,
  Send,
  X,
  Layers,
  Eye,
  Mail,
  CheckCircle2,
  ChevronDown,
  Loader2,
  Tag,
  Sparkles,
  ZoomIn,
  Edit3,
  FileWarning,
  Camera,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { BookmarkZoomLightbox } from "@/components/exhibit/BookmarkZoomLightbox";
import { TradeImageUploader } from "./TradeImageUploader";
import { EditTradeDetailsModal } from "./EditTradeDetailsModal";


export interface OtherBookmarksHubClientProps {
  initialBookmarks: NonBookstoreBookmark[];
  initialContent?: Record<string, string>;
  isAdmin?: boolean;
}

export function OtherBookmarksHubClient({
  initialBookmarks,
  initialContent = {},
  isAdmin = false,
}: OtherBookmarksHubClientProps) {
  const [bookmarks, setBookmarks] = useState<NonBookstoreBookmark[]>(initialBookmarks);
  const [editingTradeItem, setEditingTradeItem] = useState<NonBookstoreBookmark | null>(null);
  const [zoomedTradePhoto, setZoomedTradePhoto] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("all");

  // Selected for swap tray (persisted in localStorage without sign-in)
  const [selectedBookmarkIds, setSelectedBookmarkIds] = useState<string[]>([]);
  const cartHydratedRef = useRef(false);
  const [isTrayOpen, setIsTrayOpen] = useState(false);
  const [isProposalModalOpen, setIsProposalModalOpen] = useState(false);

  // Card Flip States: id -> boolean (true = showing back)
  const [flippedCards, setFlippedCards] = useState<Record<string, boolean>>({});

  // Inspector Modal state
  const [inspectingBookmark, setInspectingBookmark] = useState<NonBookstoreBookmark | null>(null);
  const [inspectSide, setInspectSide] = useState<"front" | "back">("front");
  const [isZoomLightboxOpen, setIsZoomLightboxOpen] = useState(false);

  // Proposal Submission State
  const [collectorName, setCollectorName] = useState("");
  const [collectorEmail, setCollectorEmail] = useState("");
  const [offeredItems, setOfferedItems] = useState("");
  const [offeredImages, setOfferedImages] = useState<string[]>([]);
  const [isSubmittingProposal, setIsSubmittingProposal] = useState(false);

  const [proposalSuccess, setProposalSuccess] = useState(false);
  const [submitError, setSubmitError] = useState("");

  // Helper to extract tags safely
  const getBookmarkTags = (bm: NonBookstoreBookmark): string[] => {
    if (bm.tags) {
      try {
        const parsed = JSON.parse(bm.tags);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed.filter((t) => typeof t === "string" && t.trim().length > 0);
        }
      } catch {}
    }
    return [bm.category || "General Ephemera"];
  };

  // Tags extraction across all bookmarks
  const allTags = useMemo(() => {
    const set = new Set<string>();
    bookmarks.forEach((b) => {
      getBookmarkTags(b).forEach((t) => set.add(t));
    });
    return Array.from(set).sort();
  }, [bookmarks]);

  // Filtered bookmarks
  const filteredBookmarks = useMemo(() => {
    return bookmarks.filter((bm) => {
      const tags = getBookmarkTags(bm);
      const matchesCategory =
        selectedCategory === "all" ||
        tags.some((t) => t.toLowerCase() === selectedCategory.toLowerCase());

      const matchesSearch =
        !searchQuery.trim() ||
        bm.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        tags.some((t) => t.toLowerCase().includes(searchQuery.toLowerCase())) ||
        (bm.notes && bm.notes.toLowerCase().includes(searchQuery.toLowerCase()));

      return matchesCategory && matchesSearch;
    });
  }, [bookmarks, selectedCategory, searchQuery]);

  // Selected bookmarks list & quantities
  const [selectedQuantities, setSelectedQuantities] = useState<Record<string, number>>({});
  const selectedBookmarks = useMemo(() => {
    return bookmarks.filter((bm) => selectedBookmarkIds.includes(bm.id));
  }, [bookmarks, selectedBookmarkIds]);

  // Restore saved Other Bookmarks cart on mount & reconcile against live stock
  useEffect(() => {
    const restored = loadTradeCart(OTHER_BOOKMARKS_CART_STORAGE_KEY, bookmarks);
    if (restored.selectedIds.length > 0) {
      setSelectedBookmarkIds(restored.selectedIds);
      setSelectedQuantities(restored.quantities);
    }
    cartHydratedRef.current = true;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Persist cart changes to localStorage
  useEffect(() => {
    if (!cartHydratedRef.current) return;
    saveTradeCart(OTHER_BOOKMARKS_CART_STORAGE_KEY, {
      selectedIds: selectedBookmarkIds,
      quantities: selectedQuantities,
    });
  }, [selectedBookmarkIds, selectedQuantities]);

  const clearSelection = () => {
    setSelectedBookmarkIds([]);
    setSelectedQuantities({});
    clearTradeCart(OTHER_BOOKMARKS_CART_STORAGE_KEY);
  };

  const toggleSelectBookmark = (id: string) => {
    setSelectedBookmarkIds((prev) => {
      if (prev.includes(id)) {
        setSelectedQuantities((q) => {
          const next = { ...q };
          delete next[id];
          return next;
        });
        return prev.filter((item) => item !== id);
      } else {
        setSelectedQuantities((q) => ({ ...q, [id]: 1 }));
        return [...prev, id];
      }
    });
  };

  const updateQuantity = (id: string, delta: number, maxQty: number) => {
    setSelectedQuantities((prev) => {
      const current = prev[id] || 1;
      const nextVal = Math.min(Math.max(1, current + delta), maxQty);
      return { ...prev, [id]: nextVal };
    });
  };

  const renderCardTradeAction = (bm: NonBookstoreBookmark) => {
    const isSelected = selectedBookmarkIds.includes(bm.id);
    const maxQty = Math.max(1, bm.tradeQuantity || 1);
    const currentQty = selectedQuantities[bm.id] || 1;

    if (!isSelected) {
      return (
        <button
          type="button"
          onClick={() => toggleSelectBookmark(bm.id)}
          className="w-full py-1.5 px-3 rounded-lg text-xs font-serif font-semibold transition-all flex items-center justify-center gap-1.5 cursor-pointer bg-stone-100 hover:bg-stone-200 text-stone-800"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>+ Add to Swap</span>
        </button>
      );
    }

    if (maxQty <= 1) {
      return (
        <button
          type="button"
          onClick={() => toggleSelectBookmark(bm.id)}
          className="w-full py-1.5 px-3 rounded-lg text-xs font-serif font-semibold transition-all flex items-center justify-center gap-1.5 cursor-pointer bg-[#2563EB] text-white shadow-xs"
        >
          <Check className="w-3.5 h-3.5" />
          <span>Selected</span>
        </button>
      );
    }

    return (
      <div className="w-full flex items-center justify-between gap-1 bg-[#2563EB] text-white rounded-lg p-1 shadow-xs">
        <button
          type="button"
          aria-label={`Decrease ${bm.title} card quantity`}
          onClick={() => {
            if (currentQty <= 1) {
              toggleSelectBookmark(bm.id);
            } else {
              updateQuantity(bm.id, -1, maxQty);
            }
          }}
          title={currentQty <= 1 ? "Remove from trade tray" : "Decrease quantity"}
          className="w-7 h-6 flex items-center justify-center rounded bg-white/15 hover:bg-white/25 text-white font-bold text-xs cursor-pointer transition-colors"
        >
          −
        </button>
        <span
          className="font-mono text-xs font-bold px-2 select-none"
          data-testid={`card-qty-${bm.id}`}
        >
          {currentQty} / {maxQty}
        </span>
        <button
          type="button"
          aria-label={`Increase ${bm.title} card quantity`}
          onClick={() => updateQuantity(bm.id, 1, maxQty)}
          disabled={currentQty >= maxQty}
          className="w-7 h-6 flex items-center justify-center rounded bg-white/15 hover:bg-white/25 disabled:opacity-30 text-white font-bold text-xs cursor-pointer transition-colors"
        >
          +
        </button>
      </div>
    );
  };

  const totalTradeItemsCount = useMemo(() => {
    return selectedBookmarks.reduce((sum, b) => sum + (selectedQuantities[b.id] || 1), 0);
  }, [selectedBookmarks, selectedQuantities]);

  const toggleFlip = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setFlippedCards((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleOpenProposal = () => {
    setSubmitError("");
    setProposalSuccess(false);
    setIsProposalModalOpen(true);
  };

  const handleSendProposal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!collectorName.trim() || !collectorEmail.trim() || !offeredItems.trim()) {
      setSubmitError("Please fill out your name, email, and what items you are offering.");
      return;
    }
    if (selectedBookmarks.length === 0) {
      setSubmitError("Please select at least one bookmark for your trade proposal.");
      return;
    }

    setIsSubmittingProposal(true);
    setSubmitError("");

    try {
      const payload = {
        collectorName: collectorName.trim(),
        collectorEmail: collectorEmail.trim(),
        offeredItems: offeredItems.trim(),
        offeredImages,
        requestedBookmarkIds: selectedBookmarks.map((b) => b.id),

        requestedBookmarksSnapshot: selectedBookmarks.map((b) => ({
          id: b.id,
          title: b.title,
          category: b.category,
          frontImageUrl: b.frontImageUrl,
          backImageUrl: b.backImageUrl,
          tradeQuantity: b.tradeQuantity,
          quantity: selectedQuantities[b.id] || 1,
          type: "non-bookstore",
        })),
        notes: `Proposal from /otherbookmarks direct link`,
      };

      const res = await fetch("/api/trades", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to submit trade proposal.");
      }

      clearTradeCart(OTHER_BOOKMARKS_CART_STORAGE_KEY);
      setProposalSuccess(true);
    } catch (err: any) {
      setSubmitError(err.message || "An unexpected error occurred. Please try again.");
    } finally {
      setIsSubmittingProposal(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-[#18181B] font-sans selection:bg-[#F43F7A]/20 pb-32">
      {/* Direct link unlisted banner */}
      <div className="bg-amber-100/80 border-b border-amber-200 text-amber-950 px-4 py-1.5 text-xs text-center font-serif flex items-center justify-center gap-2">
        <Sparkles className="w-3.5 h-3.5 text-amber-700" />
        <span>
          <strong>Direct Access Link:</strong> Ephemera & Non-Bookstore Bookmark Exchange.
        </span>
      </div>

      <Header />

      {/* Hero Header */}
      <header className="relative pt-12 pb-10 px-4 sm:px-6 lg:px-8 border-b border-[#E8E2D5] bg-[#FAF8F5]">
        <div className="max-w-5xl mx-auto text-center space-y-4">
          <h1 className="text-3xl sm:text-5xl font-serif font-black tracking-tight text-stone-900">
            Other Bookmarks & Ephemera Bazaar
          </h1>

          <p className="max-w-2xl mx-auto text-sm sm:text-base text-stone-600 font-serif leading-relaxed">
            An invite only trade page for all other bookmarks in the collection. Will trade for bookstore and other book related bookmarks.
          </p>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 space-y-8">
        {/* Filter & Search Bar */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-4 rounded-2xl border border-[#E8E2D5] bg-white shadow-2xs">
          {/* Tag Filter Pills */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => setSelectedCategory("all")}
              className={`px-3 py-1.5 rounded-lg text-xs font-serif transition-all cursor-pointer ${
                selectedCategory === "all"
                  ? "bg-[#18181B] text-white font-bold shadow-xs"
                  : "bg-stone-100 text-stone-600 hover:bg-stone-200"
              }`}
            >
              All Tags ({bookmarks.length})
            </button>
            {allTags.map((tag) => {
              const count = bookmarks.filter((b) =>
                getBookmarkTags(b).some((t) => t.toLowerCase() === tag.toLowerCase())
              ).length;
              return (
                <button
                  key={tag}
                  onClick={() => setSelectedCategory(tag)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-serif transition-all cursor-pointer flex items-center gap-1 ${
                    selectedCategory === tag
                      ? "bg-[#2563EB] text-white font-bold shadow-xs"
                      : "bg-stone-100 text-stone-600 hover:bg-stone-200"
                  }`}
                >
                  <Tag className="w-3 h-3" />
                  <span>{tag}</span>
                  <span className="opacity-75">({count})</span>
                </button>
              );
            })}
          </div>

          {/* Search Box */}
          <div className="relative w-full md:w-72">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-stone-400" />
            <input
              type="text"
              placeholder="Search bookmarks or tags..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 text-xs bg-stone-50 border border-[#E8E2D5] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#2563EB] focus:bg-white text-stone-800 placeholder-stone-400"
            />
          </div>
        </div>

        {/* Bookmarks Grid */}
        {filteredBookmarks.length === 0 ? (
          <div className="text-center py-20 bg-white border border-[#E8E2D5] rounded-3xl p-8 space-y-4 shadow-2xs">
            <Layers className="w-10 h-10 text-stone-300 mx-auto" />
            <h3 className="font-serif text-lg font-bold text-stone-700">No bookmarks found</h3>
            <p className="font-serif text-xs text-stone-500 max-w-md mx-auto">
              No bookmarks matched your tag or search query. Try choosing another tag or clearing your search.
            </p>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setSelectedCategory("all");
                setSearchQuery("");
              }}
            >
              Reset Filters
            </Button>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4 sm:gap-6">
            {filteredBookmarks.map((bm) => {
              const isSelected = selectedBookmarkIds.includes(bm.id);
              const isFlipped = Boolean(flippedCards[bm.id]);
              const currentImageUrl = isFlipped && bm.backImageUrl ? bm.backImageUrl : bm.frontImageUrl;
              const hasBack = Boolean(bm.backImageUrl);
              const tagsList = getBookmarkTags(bm);

              return (
                <div
                  key={bm.id}
                  className={`group relative flex flex-col bg-white border rounded-2xl overflow-hidden transition-all duration-200 ${
                    isSelected
                      ? "border-[#2563EB] ring-2 ring-[#2563EB]/20 shadow-md"
                      : "border-[#E8E2D5] hover:border-stone-400 hover:shadow-xs"
                  }`}
                >
                  {/* Top Badge Strip */}
                  <div className="p-2.5 bg-[#FAF8F5]/80 border-b border-[#E8E2D5] flex items-center justify-between gap-1 text-[10px] font-serif">
                    <div className="flex flex-wrap items-center gap-1 overflow-hidden">
                      {tagsList.slice(0, 2).map((tag) => (
                        <span
                          key={tag}
                          className="inline-flex items-center gap-1 font-semibold text-stone-700 bg-white px-2 py-0.5 rounded border border-[#E8E2D5] truncate max-w-[110px]"
                        >
                          <Tag className="w-2.5 h-2.5 text-[#2563EB]" />
                          <span className="truncate">{tag}</span>
                        </span>
                      ))}
                      {tagsList.length > 2 && (
                        <span className="text-stone-400 text-[9px] font-mono">
                          +{tagsList.length - 2}
                        </span>
                      )}
                    </div>

                    <span className="text-stone-500 font-medium whitespace-nowrap shrink-0">
                      {bm.tradeQuantity} avail
                    </span>
                  </div>

                  {/* Bookmark Image Preview Area */}
                  <div
                    onClick={() => {
                      setInspectingBookmark(bm);
                      setInspectSide(isFlipped && bm.backImageUrl ? "back" : "front");
                    }}
                    className="relative p-3 bg-stone-50/50 flex items-center justify-center min-h-[220px] max-h-[260px] overflow-hidden cursor-pointer"
                  >
                    <div className="relative w-full h-[220px] flex items-center justify-center">
                      <Image
                        src={currentImageUrl}
                        alt={bm.title}
                        width={200}
                        height={300}
                        unoptimized
                        className="max-h-[200px] w-auto object-contain drop-shadow-sm transition-transform group-hover:scale-105"
                      />
                    </div>

                    {/* Quick Flip Button */}
                    {hasBack && (
                      <button
                        type="button"
                        onClick={(e) => toggleFlip(bm.id, e)}
                        className="absolute bottom-2 right-2 px-2 py-1 rounded bg-white/90 hover:bg-white text-[10px] font-serif text-stone-700 border border-[#E8E2D5] shadow-xs flex items-center gap-1 transition-all z-10"
                        title="Flip between front and back"
                      >
                        <ArrowLeftRight className="w-2.5 h-2.5" />
                        <span>{isFlipped ? "Front" : "Back"}</span>
                      </button>
                    )}

                    {/* Zoom Inspect Button */}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setInspectingBookmark(bm);
                        setInspectSide(isFlipped && bm.backImageUrl ? "back" : "front");
                      }}
                      className="absolute top-2 right-2 p-1.5 rounded-full bg-white/90 hover:bg-white text-stone-600 border border-[#E8E2D5] shadow-xs opacity-0 group-hover:opacity-100 transition-opacity z-10"
                      title="Inspect full resolution"
                    >
                      <Eye className="w-3.5 h-3.5" />
                    </button>

                    {/* Curator Quick Edit Button */}
                    {isAdmin && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setEditingTradeItem(bm);
                        }}
                        aria-label={`Edit duplicate details for ${bm.title}`}
                        title="Edit duplicate condition & extra photos"
                        className="absolute top-2 left-2 px-2 py-1 rounded-full bg-white/95 hover:bg-amber-50 text-stone-700 hover:text-amber-900 border border-[#E8E2D5] hover:border-amber-300 shadow-xs text-[10px] font-serif font-semibold inline-flex items-center gap-1 z-10 cursor-pointer"
                      >
                        <Edit3 className="w-2.5 h-2.5 text-amber-600" />
                        <span>Edit Duplicate</span>
                      </button>
                    )}
                  </div>

                  {/* Card Info & Select Button */}
                  <div className="p-3 flex-1 flex flex-col justify-between space-y-3 bg-white">
                    <div>
                      <h4
                        onClick={() => {
                          setInspectingBookmark(bm);
                          setInspectSide("front");
                        }}
                        className="font-serif font-bold text-xs text-stone-900 line-clamp-2 leading-snug cursor-pointer hover:text-[#2563EB] transition-colors"
                      >
                        {bm.title}
                      </h4>
                      {bm.notes && (
                        <p className="text-[10px] font-serif text-stone-500 italic mt-1 line-clamp-2 flex items-start gap-1">
                          <Sparkles className="w-2.5 h-2.5 text-amber-500 shrink-0 mt-0.5" />
                          <span>{bm.notes}</span>
                        </p>
                      )}
                      {(() => {
                        const extraPhotos = parseTradePhotos(bm.tradePhotos);
                        const hasCond = Boolean(bm.tradeCondition?.trim());
                        if (!hasCond && extraPhotos.length === 0) return null;
                        return (
                          <button
                            type="button"
                            onClick={() => {
                              setInspectingBookmark(bm);
                              setInspectSide("front");
                            }}
                            className="mt-1.5 inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-serif font-semibold bg-amber-50 text-amber-900 border border-amber-200 hover:bg-amber-100 cursor-pointer"
                          >
                            <FileWarning className="w-2.5 h-2.5 text-amber-600 shrink-0" />
                            <span>{hasCond ? "Duplicate condition note" : "Extra duplicate photos"}</span>
                            {extraPhotos.length > 0 && (
                              <span className="inline-flex items-center gap-0.5 font-mono text-[9px] text-amber-700">
                                <Camera className="w-2.5 h-2.5" />
                                {extraPhotos.length}
                              </span>
                            )}
                          </button>
                        );
                      })()}
                    </div>

                    {renderCardTradeAction(bm)}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>

      {/* Floating Selection Drawer / Swap Strip */}
      <AnimatePresence>
        {selectedBookmarkIds.length > 0 && (
          <motion.div
            initial={{ y: 100, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 100, opacity: 0 }}
            className="fixed bottom-6 left-1/2 -translate-x-1/2 z-40 w-[95%] max-w-2xl"
          >
            <div className="bg-[#18181B] text-white p-4 rounded-2xl shadow-2xl border border-stone-700 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#2563EB] text-white flex items-center justify-center font-serif font-bold">
                  {totalTradeItemsCount}
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h4 className="font-serif font-bold text-sm leading-tight">
                      {totalTradeItemsCount === 1
                        ? "1 Item Selected"
                        : `${totalTradeItemsCount} Items Selected`}
                    </h4>
                    <span className="text-[10px] font-mono text-emerald-300/90 bg-emerald-950/60 border border-emerald-700/50 px-2 py-0.5 rounded-full">
                      Saved in browser
                    </span>
                  </div>
                  <p className="text-[11px] text-stone-400 font-serif">
                    Ready to propose an exchange
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={clearSelection}
                  className="px-3 py-2 rounded-xl text-xs font-serif text-stone-400 hover:text-white hover:bg-stone-800 transition-colors cursor-pointer"
                >
                  Clear
                </button>
                <button
                  onClick={handleOpenProposal}
                  className="px-6 py-3.5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm sm:text-base font-serif font-bold shadow-lg hover:shadow-xl hover:scale-[1.02] active:scale-[0.98] flex items-center gap-2.5 transition-all cursor-pointer"
                >
                  <Send className="w-4 h-4 sm:w-5 sm:h-5" />
                  <span>Propose Trade ({totalTradeItemsCount})</span>
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Trade Proposal Modal */}
      <AnimatePresence>
        {isProposalModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs overflow-y-auto">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="relative w-full max-w-xl bg-[#FAF8F5] border border-[#E8E2D5] rounded-3xl shadow-2xl overflow-hidden my-8"
            >
              {proposalSuccess ? (
                <div className="p-8 text-center space-y-6">
                  <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto">
                    <CheckCircle2 className="w-8 h-8" />
                  </div>
                  <div className="space-y-2">
                    <h3 className="font-serif font-black text-2xl text-stone-900">
                      Trade Proposal Received!
                    </h3>
                    <p className="font-serif text-sm text-stone-600 max-w-md mx-auto leading-relaxed">
                      Thank you, <strong>{collectorName}</strong>! Your proposal to exchange {selectedBookmarks.length} ephemera bookmarks has been securely recorded in the curator inbox.
                    </p>
                    <p className="font-serif text-xs text-stone-500">
                      The curator will follow up directly at <strong>{collectorEmail}</strong> to review your offer and confirm swap details.
                    </p>
                  </div>
                  <Button
                    onClick={() => {
                      setIsProposalModalOpen(false);
                      clearSelection();
                      setProposalSuccess(false);
                      setCollectorName("");
                      setCollectorEmail("");
                      setOfferedItems("");
                      setOfferedImages([]);
                    }}

                    className="bg-[#18181B] text-white px-6"
                  >
                    Done & Return to Bazaar
                  </Button>
                </div>
              ) : (
                <form onSubmit={handleSendProposal} className="p-6 sm:p-8 space-y-6">
                  {/* Modal Header */}
                  <div className="flex items-start justify-between gap-4 border-b border-[#E8E2D5] pb-4">
                    <div>
                      <span className="text-[10px] font-serif uppercase tracking-wider text-[#2563EB] font-bold">
                        Ephemera Exchange Proposal
                      </span>
                      <h3 className="font-serif font-black text-2xl text-stone-900">
                        Propose Bookmark Trade
                      </h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => setIsProposalModalOpen(false)}
                      className="p-1.5 rounded-full text-stone-400 hover:text-stone-700 hover:bg-stone-200 transition-colors"
                    >
                      <X className="w-5 h-5" />
                    </button>
                  </div>

                  {/* Selected Bookmarks Preview Strip */}
                  <div className="space-y-2">
                    <label className="block font-serif text-xs font-bold text-stone-700">
                      Requested Bookmarks ({totalTradeItemsCount} total copies across {selectedBookmarks.length} items)
                    </label>
                    <div className="max-h-36 overflow-y-auto space-y-2 p-2 rounded-xl bg-white border border-[#E8E2D5]">
                      {selectedBookmarks.map((bm) => {
                        const qty = selectedQuantities[bm.id] || 1;
                        const maxQty = Math.max(1, bm.tradeQuantity || 1);
                        return (
                          <div
                            key={bm.id}
                            className="flex items-center justify-between gap-2 p-1.5 rounded-lg bg-stone-50 text-xs font-serif"
                          >
                            <div className="flex items-center gap-2 truncate">
                              <Image
                                src={bm.frontImageUrl}
                                alt={bm.title}
                                width={24}
                                height={36}
                                unoptimized
                                className="h-8 w-auto object-contain rounded"
                              />
                              <span className="font-semibold text-stone-900 truncate">
                                {bm.title}
                              </span>
                              <span className="text-[10px] text-stone-500 font-mono">
                                [{bm.category}]
                              </span>
                            </div>

                            <div className="flex items-center gap-2 shrink-0">
                              {/* Quantity Controls */}
                              <div className="inline-flex items-center gap-1 bg-white border border-[#E8E2D5] rounded-md px-1.5 py-0.5">
                                <button
                                  type="button"
                                  aria-label={`Decrease ${bm.title} quantity`}
                                  onClick={() => updateQuantity(bm.id, -1, maxQty)}
                                  disabled={qty <= 1}
                                  className="w-4 h-4 flex items-center justify-center text-stone-500 hover:text-stone-900 disabled:opacity-30 cursor-pointer font-bold"
                                >
                                  −
                                </button>
                                <span className="text-xs font-mono font-bold text-stone-900 px-1" data-testid={`qty-${bm.id}`}>
                                  {qty}
                                </span>
                                <button
                                  type="button"
                                  aria-label={`Increase ${bm.title} quantity`}
                                  onClick={() => updateQuantity(bm.id, 1, maxQty)}
                                  disabled={qty >= maxQty}
                                  className="w-4 h-4 flex items-center justify-center text-stone-500 hover:text-stone-900 disabled:opacity-30 cursor-pointer font-bold"
                                >
                                  +
                                </button>
                              </div>

                              <button
                                type="button"
                                onClick={() => toggleSelectBookmark(bm.id)}
                                className="text-stone-400 hover:text-red-500 p-1"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Form Inputs */}
                  <div className="space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block font-serif text-xs font-bold text-stone-700 mb-1">
                          Your Name *
                        </label>
                        <input
                          type="text"
                          required
                          value={collectorName}
                          onChange={(e) => setCollectorName(e.target.value)}
                          placeholder="e.g. Eleanor Vance"
                          className="w-full px-3 py-2 rounded-xl bg-white border border-[#E8E2D5] text-xs font-serif focus:outline-none focus:ring-1 focus:ring-[#2563EB]"
                        />
                      </div>
                      <div>
                        <label className="block font-serif text-xs font-bold text-stone-700 mb-1">
                          Your Email Address *
                        </label>
                        <input
                          type="email"
                          required
                          value={collectorEmail}
                          onChange={(e) => setCollectorEmail(e.target.value)}
                          placeholder="curator@example.com"
                          className="w-full px-3 py-2 rounded-xl bg-white border border-[#E8E2D5] text-xs font-serif focus:outline-none focus:ring-1 focus:ring-[#2563EB]"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block font-serif text-xs font-bold text-stone-700 mb-1">
                        What bookmarks / paper ephemera are you offering in trade? *
                      </label>
                      <textarea
                        required
                        rows={4}
                        value={offeredItems}
                        onChange={(e) => setOfferedItems(e.target.value)}
                        placeholder="Please describe the bookmarks, library slips, vintage publisher cards, or ephemera items you would like to offer..."
                        className="w-full px-3 py-2 rounded-xl bg-white border border-[#E8E2D5] text-xs font-serif focus:outline-none focus:ring-1 focus:ring-[#2563EB]"
                      />
                    </div>

                    <TradeImageUploader
                      images={offeredImages}
                      onChange={setOfferedImages}
                      disabled={isSubmittingProposal}
                    />
                  </div>


                  {submitError && (
                    <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-serif">
                      {submitError}
                    </div>
                  )}

                  {/* Modal Footer Actions */}
                  <div className="flex items-center justify-end gap-3 pt-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setIsProposalModalOpen(false)}
                      disabled={isSubmittingProposal}
                    >
                      Cancel
                    </Button>
                    <Button
                      type="submit"
                      size="sm"
                      disabled={isSubmittingProposal}
                      className="bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-bold"
                    >
                      {isSubmittingProposal ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin mr-1.5" />
                          <span>Submitting...</span>
                        </>
                      ) : (
                        <>
                          <Send className="w-3.5 h-3.5 mr-1.5" />
                          <span>Send Trade Proposal</span>
                        </>
                      )}
                    </Button>
                  </div>
                </form>
              )}
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Full-Screen Inspector Modal */}
      <AnimatePresence>
        {inspectingBookmark && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm"
            onClick={() => setInspectingBookmark(null)}
          >
            <div
              className="relative max-w-3xl w-full bg-[#FAF8F5] border border-[#E8E2D5] rounded-3xl p-6 shadow-2xl flex flex-col items-center space-y-4"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                onClick={() => setInspectingBookmark(null)}
                className="absolute top-4 right-4 p-2 rounded-full bg-white border border-[#E8E2D5] text-stone-600 hover:text-black"
              >
                <X className="w-5 h-5" />
              </button>

              <div className="text-center space-y-2">
                <div className="flex flex-wrap items-center justify-center gap-1.5">
                  {getBookmarkTags(inspectingBookmark).map((t) => (
                    <span
                      key={t}
                      className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-serif font-bold bg-[#2563EB]/10 text-[#2563EB] border border-[#2563EB]/20"
                    >
                      <Tag className="w-3 h-3" />
                      <span>{t}</span>
                    </span>
                  ))}
                </div>
                <h3 className="font-serif font-black text-xl text-stone-900">
                  {inspectingBookmark.title}
                </h3>
              </div>

              {/* Image Container */}
              <div
                onClick={() => setIsZoomLightboxOpen(true)}
                className="relative w-full max-h-[60vh] flex items-center justify-center p-4 bg-stone-100/50 rounded-2xl cursor-zoom-in group select-none"
              >
                <Image
                  src={
                    inspectSide === "back" && inspectingBookmark.backImageUrl
                      ? inspectingBookmark.backImageUrl
                      : inspectingBookmark.frontImageUrl
                  }
                  alt={inspectingBookmark.title}
                  width={500}
                  height={700}
                  unoptimized
                  className="max-h-[50vh] w-auto object-contain drop-shadow-md group-hover:scale-[1.02] transition-transform"
                />
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setIsZoomLightboxOpen(true);
                  }}
                  aria-label="Zoom Specimen Fullscreen"
                  className="absolute top-3 right-3 p-1.5 sm:p-2 rounded-full bg-black/65 hover:bg-black/90 backdrop-blur-xs text-white shadow-sm z-10 transition-transform hover:scale-105 cursor-pointer flex items-center gap-1 text-xs font-serif"
                  title="Inspect in Fullscreen Zoom"
                >
                  <ZoomIn className="w-3.5 h-3.5" />
                  <span className="text-[10px] font-mono pr-0.5">Zoom</span>
                </button>
              </div>

              {/* Controls: Toggle Sides & Zoom Specimen */}
              <div className="flex flex-wrap items-center justify-center gap-2">
                {inspectingBookmark.backImageUrl && (
                  <div className="inline-flex rounded-lg border border-[#E8E2D5] p-1 bg-white">
                    <button
                      type="button"
                      onClick={() => setInspectSide("front")}
                      className={`px-3 py-1 rounded text-xs font-serif cursor-pointer transition-colors ${
                        inspectSide === "front"
                          ? "bg-[#18181B] text-white font-bold"
                          : "text-stone-600 hover:text-stone-900"
                      }`}
                    >
                      Front View
                    </button>
                    <button
                      type="button"
                      onClick={() => setInspectSide("back")}
                      className={`px-3 py-1 rounded text-xs font-serif cursor-pointer transition-colors ${
                        inspectSide === "back"
                          ? "bg-[#18181B] text-white font-bold"
                          : "text-stone-600 hover:text-stone-900"
                      }`}
                    >
                      Back View
                    </button>
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => setIsZoomLightboxOpen(true)}
                  className="px-3 py-1.5 rounded-lg border border-[#E8E2D5] bg-white hover:bg-blue-50 text-[#2563EB] text-xs font-serif font-semibold flex items-center gap-1.5 transition-colors cursor-pointer shadow-2xs"
                >
                  <ZoomIn className="w-3.5 h-3.5" />
                  <span>Zoom Specimen</span>
                </button>
              </div>

              {/* Curator Notes & Provenance Callout */}
              {inspectingBookmark.notes && (
                <div className="w-full max-w-xl bg-amber-50/90 border border-amber-200/90 rounded-2xl p-4 text-left shadow-2xs space-y-1.5">
                  <div className="flex items-center gap-1.5 text-amber-900 font-serif font-bold text-xs">
                    <Sparkles className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                    <span>Curator Notes &amp; Provenance</span>
                  </div>
                  <p className="font-serif text-xs text-stone-800 leading-relaxed whitespace-pre-wrap">
                    {inspectingBookmark.notes}
                  </p>
                </div>
              )}

              {/* Duplicate Copy Condition(s) & Extra Photos */}
              {(() => {
                const extraPhotos = parseTradePhotos(inspectingBookmark.tradePhotos);
                const cond = inspectingBookmark.tradeCondition?.trim() || "";
                if (!cond && extraPhotos.length === 0) return null;
                return (
                  <div
                    data-testid="other-bazaar-duplicate-details"
                    className="w-full max-w-xl bg-amber-50/90 border border-amber-200 rounded-2xl p-4 text-left shadow-2xs space-y-2.5"
                  >
                    <div className="flex items-center gap-1.5 text-amber-900 font-mono font-bold text-[11px] uppercase tracking-wider">
                      <FileWarning className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                      <span>Duplicate Copy Condition(s)</span>
                    </div>
                    {cond && (
                      <p className="font-serif text-xs text-stone-800 leading-relaxed whitespace-pre-wrap">
                        {cond}
                      </p>
                    )}
                    {extraPhotos.length > 0 && (
                      <div className="space-y-1.5 pt-1">
                        <span className="block font-mono text-[10px] text-amber-800 uppercase">
                          Extra Duplicate Photos ({extraPhotos.length}) — click to zoom
                        </span>
                        <div className="flex flex-wrap gap-2">
                          {extraPhotos.map((url, idx) => (
                            <button
                              key={`${url}-${idx}`}
                              type="button"
                              onClick={() => setZoomedTradePhoto(url)}
                              className="relative w-16 h-20 rounded-lg overflow-hidden bg-white border border-amber-200 hover:border-[#2563EB] shadow-2xs cursor-pointer"
                            >
                              <Image
                                src={url}
                                alt={`${inspectingBookmark.title} duplicate detail ${idx + 1}`}
                                fill
                                unoptimized
                                className="object-contain p-0.5"
                              />
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* Modal Swap Action (supports multi-copy quantity selection) */}
              <div className="pt-2 w-full max-w-xs">
                {renderCardTradeAction(inspectingBookmark)}
              </div>
            </div>
          </div>
        )}
      </AnimatePresence>

      {/* Fullscreen Pan & Zoom Lightbox for Other Bookmarks */}
      {inspectingBookmark && (
        <BookmarkZoomLightbox
          isOpen={isZoomLightboxOpen || Boolean(zoomedTradePhoto)}
          onClose={() => {
            setIsZoomLightboxOpen(false);
            setZoomedTradePhoto(null);
          }}
          imageUrl={
            zoomedTradePhoto ||
            (inspectSide === "back" && inspectingBookmark.backImageUrl
              ? inspectingBookmark.backImageUrl
              : inspectingBookmark.frontImageUrl)
          }
          alt={zoomedTradePhoto ? `${inspectingBookmark.title} — Duplicate Photo` : inspectingBookmark.title}
          title={zoomedTradePhoto ? `${inspectingBookmark.title} (Duplicate Photo)` : inspectingBookmark.title}
          subtitle={getBookmarkTags(inspectingBookmark).join(" · ")}
          notes={zoomedTradePhoto ? inspectingBookmark.tradeCondition || undefined : inspectingBookmark.notes}
          flipSide={
            zoomedTradePhoto
              ? undefined
              : {
                  current: inspectSide === "back" ? "back" : "front",
                  onToggle: () =>
                    setInspectSide((prev) => (prev === "front" ? "back" : "front")),
                  hasBack: !!inspectingBookmark.backImageUrl,
                }
          }
        />
      )}

      {/* Curator Quick Edit Modal for Duplicate Details */}
      <EditTradeDetailsModal
        isOpen={Boolean(editingTradeItem)}
        onClose={() => setEditingTradeItem(null)}
        item={editingTradeItem}
        endpointType="other-bookmarks"
        onSuccess={(updated) => {
          setBookmarks((prev) =>
            prev.map((bm) =>
              bm.id === updated.id
                ? {
                    ...bm,
                    tradeCondition: updated.tradeCondition,
                    tradePhotos: updated.tradePhotos,
                  }
                : bm
            )
          );
          setInspectingBookmark((prev) =>
            prev && prev.id === updated.id
              ? {
                  ...prev,
                  tradeCondition: updated.tradeCondition,
                  tradePhotos: updated.tradePhotos,
                }
              : prev
          );
        }}
      />
    </div>
  );
}
