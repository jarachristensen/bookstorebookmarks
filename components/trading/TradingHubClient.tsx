"use client";

import React, { useState, useMemo, useEffect, useRef } from "react";
import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { BookmarkWithDetails } from "@/lib/db/queries";
import { NonBookstoreBookmark } from "@/db/schema";
import { parseDimensions } from "@/lib/utils/dimensions";
import { parseTradePhotos } from "@/lib/utils/trade-photos";
import {
  BAZAAR_CART_STORAGE_KEY,
  OTHER_BOOKMARKS_CART_STORAGE_KEY,
  loadTradeCart,
  saveTradeCart,
  clearTradeCart,
} from "@/lib/utils/trade-cart";
import { MissingUSStatesResult } from "@/lib/utils/us-states";
import { BookmarkInspector } from "@/components/exhibit/BookmarkInspector";
import { BookmarkZoomLightbox } from "@/components/exhibit/BookmarkZoomLightbox";
import { Header } from "@/components/ui/Header";
import { Footer } from "@/components/ui/Footer";
import { CuratorPageToolbar } from "@/components/admin/CuratorPageToolbar";
import { VisualTextarea } from "@/components/ui/VisualTextarea";
import { FormattedText } from "@/components/ui/FormattedText";
import {
  ArrowLeftRight,
  Plus,
  Trash2,
  Send,
  X,
  Layers,
  CheckCircle2,
  Edit3,
  Loader2,
  FileWarning,
  Camera,
  Tag,
  Sparkles,
  ZoomIn,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { TradeImageUploader } from "./TradeImageUploader";
import { TraderLeaderboard } from "./TraderLeaderboard";
import { MissingStatesCard } from "./MissingStatesCard";
import { EditTradeDetailsModal } from "./EditTradeDetailsModal";
import { TraderLeaderboardEntry } from "@/lib/utils/trader-leaderboard";

export interface TradingHubClientProps {
  initialBookmarks: BookmarkWithDetails[];
  initialOtherBookmarks?: NonBookstoreBookmark[];
  initialContent?: Record<string, string>;
  initialLeaderboard?: TraderLeaderboardEntry[];
  missingStatesData?: MissingUSStatesResult;
  isAdmin?: boolean;
}

export interface FAQItem {
  question: string;
  answer: string;
}

type BazaarTab = "bookstore" | "other" | "how" | "states" | "traders";

type UnifiedCartItem =
  | {
      kind: "bookstore";
      id: string;
      title: string;
      subtitle: string;
      badgeCode: string;
      frontImageUrl: string;
      tradeQuantity: number;
      bookmark: BookmarkWithDetails;
    }
  | {
      kind: "non-bookstore";
      id: string;
      title: string;
      subtitle: string;
      badgeCode: string;
      frontImageUrl: string;
      tradeQuantity: number;
      otherBookmark: NonBookstoreBookmark;
    };

const DEFAULT_FAQS: FAQItem[] = [
  {
    question: "What kind of bookmarks can I offer in trade?",
    answer:
      "We trade duplicate bookstore bookmarks for other authentic indie bookstore bookmarks, antiquarian bookseller slips, or historic reading ephemera we don't already have in the archive.",
  },
  {
    question: "What condition are these duplicate bookmarks in?",
    answer:
      "Every duplicate specimen is in collectible, authentic condition (Very Good to Mint) and stored in an archival polyester sleeve.",
  },
  {
    question: "How do we complete the swap?",
    answer:
      "Once you submit your trade proposal with the items you're offering, the curator will follow up by email to confirm the swap and exchange mailing addresses.",
  },
];

const DEFAULT_CONTENT: Record<string, string> = {
  hero_subtitle:
    "A dedicated exchange for fellow bookmark collectors, ephemera archivists, and indie bookstore lovers to swap duplicate bookmarks.",
  intro_title: "The Collector's Duplicate Exchange",
  intro_p1:
    "Welcome to the Bookmark Bazaar! Over decades of browsing antiquarian bookshops, library sales, and paper ephemera fairs, I have gathered multiple copies of several cherished bookstore bookmarks.",
  intro_p2:
    "This page is dedicated to fellow collectors, archivist enthusiasts, and independent bookstore lovers who would like to swap duplicates.",
  how_it_works_title: "How Trades Work",
  step1_text:
    "Browse Available Duplicates: Every specimen below is an authentic bookmark with verified duplicate copies in the archive.",
  step2_text:
    "Select Bookmarks for Trade: Click '+ Add' on any bookmarks you would like to acquire — mix bookstore bookmarks and other ephemera in one tray.",
  step3_text:
    "Submit Your Offer: Open the floating swap drawer below to submit a proposal describing the bookmarks or historic ephemera you would like to offer in exchange!",
  faq_title: "Trading & Exchange FAQ",
  faqs_json: JSON.stringify(DEFAULT_FAQS),
};

function getOtherBookmarkTags(bm: NonBookstoreBookmark): string[] {
  if (bm.tags) {
    try {
      const parsed = JSON.parse(bm.tags);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed.filter((t): t is string => typeof t === "string" && t.trim().length > 0);
      }
    } catch {}
  }
  return [bm.category || "General Ephemera"];
}

function resolveInitialTab(tabParam: string | null | undefined, hasMissingStates: boolean): BazaarTab {
  if (!tabParam) return "bookstore";
  const normalized = tabParam.toLowerCase().trim();
  if (normalized === "other" || normalized === "ephemera") return "other";
  if (normalized === "how" || normalized === "faq") return "how";
  if (normalized === "states" && hasMissingStates) return "states";
  if (normalized === "traders" || normalized === "leaderboard") return "traders";
  return "bookstore";
}

export function TradingHubClient({
  initialBookmarks,
  initialOtherBookmarks = [],
  initialContent = {},
  initialLeaderboard = [],
  missingStatesData,
  isAdmin = false,
}: TradingHubClientProps) {
  const searchParams = useSearchParams();
  const isEditing = searchParams?.get("edit") === "true";
  const tabParam = searchParams?.get("tab");

  const [activeTab, setActiveTab] = useState<BazaarTab>(() =>
    resolveInitialTab(tabParam, Boolean(missingStatesData))
  );

  // Sync tab if ?tab= changes via client-side navigation
  useEffect(() => {
    if (tabParam) {
      setActiveTab(resolveInitialTab(tabParam, Boolean(missingStatesData)));
    }
  }, [tabParam, missingStatesData]);

  // Local copies of bookmarks so curator quick-edits update live
  const [bookmarks, setBookmarks] = useState<BookmarkWithDetails[]>(initialBookmarks);
  const [otherBookmarks, setOtherBookmarks] = useState<NonBookstoreBookmark[]>(initialOtherBookmarks);

  const [editingBookstoreTradeItem, setEditingBookstoreTradeItem] =
    useState<BookmarkWithDetails | null>(null);
  const [editingOtherTradeItem, setEditingOtherTradeItem] =
    useState<NonBookstoreBookmark | null>(null);

  // Tag filter inside the Other Bookmarks tab
  const [selectedOtherTag, setSelectedOtherTag] = useState("all");

  // Runtime natural aspect-ratio detection for horizontal vs vertical bookmarks
  const [detectedLandscapeIds, setDetectedLandscapeIds] = useState<Set<string>>(() => new Set());
  const [detectedPortraitIds, setDetectedPortraitIds] = useState<Set<string>>(() => new Set());

  const handleBookmarkImageLoad = (
    bmId: string,
    e: React.SyntheticEvent<HTMLImageElement>
  ) => {
    const img = e.currentTarget;
    if (!img.naturalWidth || !img.naturalHeight) return;
    const ratio = img.naturalWidth / img.naturalHeight;
    if (ratio >= 1.15) {
      setDetectedLandscapeIds((prev) => {
        if (prev.has(bmId)) return prev;
        const next = new Set(prev);
        next.add(bmId);
        return next;
      });
      setDetectedPortraitIds((prev) => {
        if (!prev.has(bmId)) return prev;
        const next = new Set(prev);
        next.delete(bmId);
        return next;
      });
    } else if (ratio < 1.05) {
      setDetectedPortraitIds((prev) => {
        if (prev.has(bmId)) return prev;
        const next = new Set(prev);
        next.add(bmId);
        return next;
      });
      setDetectedLandscapeIds((prev) => {
        if (!prev.has(bmId)) return prev;
        const next = new Set(prev);
        next.delete(bmId);
        return next;
      });
    }
  };

  const isItemHorizontal = (id: string, dimensions?: string | null): boolean => {
    if (detectedLandscapeIds.has(id)) return true;
    if (detectedPortraitIds.has(id)) return false;
    return parseDimensions(dimensions || "").isLandscape;
  };

  // Editable Page Content State
  const [content, setContent] = useState<Record<string, string>>({
    ...DEFAULT_CONTENT,
    ...initialContent,
  });

  const [savedSnapshot, setSavedSnapshot] = useState<Record<string, string>>({
    ...DEFAULT_CONTENT,
    ...initialContent,
  });

  // Restore draft from localStorage on initial load if available
  useEffect(() => {
    try {
      const localDraft = localStorage.getItem("draft_page_trading");
      if (localDraft) {
        const parsed = JSON.parse(localDraft);
        if (parsed && typeof parsed === "object") {
          setContent((prev) => ({ ...prev, ...parsed }));
        }
      }
    } catch {}
  }, []);

  const hasUnsavedChanges =
    JSON.stringify(content) !== JSON.stringify(savedSnapshot);

  const handleUpdateContent = (key: string, value: string) => {
    setContent((prev) => {
      const next = { ...prev, [key]: value };
      try {
        localStorage.setItem("draft_page_trading", JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  // Structured FAQs Helper
  const currentFaqs: FAQItem[] = useMemo(() => {
    if (content.faqs_json) {
      try {
        const parsed = JSON.parse(content.faqs_json);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      } catch {}
    }
    return DEFAULT_FAQS;
  }, [content.faqs_json]);

  const handleFaqChange = (index: number, field: "question" | "answer", value: string) => {
    const updated = [...currentFaqs];
    updated[index] = { ...updated[index], [field]: value };
    handleUpdateContent("faqs_json", JSON.stringify(updated));
  };

  const handleAddFaq = () => {
    const updated = [
      ...currentFaqs,
      { question: "New Question?", answer: "Write the answer here..." },
    ];
    handleUpdateContent("faqs_json", JSON.stringify(updated));
  };

  const handleRemoveFaq = (index: number) => {
    const updated = currentFaqs.filter((_, i) => i !== index);
    handleUpdateContent("faqs_json", JSON.stringify(updated));
  };

  const handleSave = async (): Promise<boolean | void> => {
    const res = await fetch("/api/pages/trading", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sections: content }),
    });

    if (res.status === 401) {
      return false;
    }

    if (!res.ok) {
      throw new Error(`Failed to save: ${res.statusText}`);
    }

    const data = await res.json();
    if (data.success && data.content) {
      setSavedSnapshot({ ...DEFAULT_CONTENT, ...data.content });
      setContent({ ...DEFAULT_CONTENT, ...data.content });
      try {
        localStorage.removeItem("draft_page_trading");
      } catch {}
    }
  };

  // Unified Inventory Lookup (Bookstore + Other Bookmarks)
  const unifiedInventoryMap = useMemo(() => {
    const map = new Map<string, UnifiedCartItem>();
    for (const bm of bookmarks) {
      map.set(bm.id, {
        kind: "bookstore",
        id: bm.id,
        title: bm.title,
        subtitle: bm.bookstore?.name || "Bookstore",
        badgeCode: bm.accessionNo,
        frontImageUrl: bm.frontImageUrl,
        tradeQuantity: Math.max(1, bm.tradeQuantity || 1),
        bookmark: bm,
      });
    }
    for (const ob of otherBookmarks) {
      map.set(ob.id, {
        kind: "non-bookstore",
        id: ob.id,
        title: ob.title,
        subtitle: ob.category || "Other Ephemera",
        badgeCode: ob.category || "Other",
        frontImageUrl: ob.frontImageUrl,
        tradeQuantity: Math.max(1, ob.tradeQuantity || 1),
        otherBookmark: ob,
      });
    }
    return map;
  }, [bookmarks, otherBookmarks]);

  // Unified Trade Proposal Basket State (persisted in localStorage without sign-in)
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [selectedQuantities, setSelectedQuantities] = useState<Record<string, number>>({});
  const cartHydratedRef = useRef(false);

  const selectedItems: UnifiedCartItem[] = useMemo(() => {
    return selectedIds
      .map((id) => unifiedInventoryMap.get(id))
      .filter((item): item is UnifiedCartItem => Boolean(item));
  }, [selectedIds, unifiedInventoryMap]);

  // Restore saved trade cart from localStorage on mount (merging any legacy /otherbookmarks cart)
  useEffect(() => {
    const allInventory = [...bookmarks, ...otherBookmarks];
    const primary = loadTradeCart(BAZAAR_CART_STORAGE_KEY, allInventory);
    const legacyOther = loadTradeCart(OTHER_BOOKMARKS_CART_STORAGE_KEY, allInventory);

    const mergedIds: string[] = [];
    const mergedQuantities: Record<string, number> = {};

    for (const id of [...primary.selectedIds, ...legacyOther.selectedIds]) {
      if (!mergedIds.includes(id)) {
        mergedIds.push(id);
        mergedQuantities[id] = primary.quantities[id] ?? legacyOther.quantities[id] ?? 1;
      }
    }

    if (mergedIds.length > 0) {
      setSelectedIds(mergedIds);
      setSelectedQuantities(mergedQuantities);
    }
    cartHydratedRef.current = true;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Save unified cart changes to localStorage
  useEffect(() => {
    if (!cartHydratedRef.current) return;
    saveTradeCart(BAZAAR_CART_STORAGE_KEY, {
      selectedIds,
      quantities: selectedQuantities,
    });
  }, [selectedIds, selectedQuantities]);

  const toggleItemSelection = (id: string) => {
    setSelectedIds((prev) => {
      if (prev.includes(id)) {
        setSelectedQuantities((q) => {
          const next = { ...q };
          delete next[id];
          return next;
        });
        return prev.filter((itemId) => itemId !== id);
      } else {
        setSelectedQuantities((q) => ({ ...q, [id]: 1 }));
        return [...prev, id];
      }
    });
  };

  const removeSelectedItem = (id: string) => {
    setSelectedIds((prev) => prev.filter((itemId) => itemId !== id));
    setSelectedQuantities((q) => {
      const next = { ...q };
      delete next[id];
      return next;
    });
  };

  const clearSelection = () => {
    setSelectedIds([]);
    setSelectedQuantities({});
    clearTradeCart(BAZAAR_CART_STORAGE_KEY);
    clearTradeCart(OTHER_BOOKMARKS_CART_STORAGE_KEY);
  };

  const updateQuantity = (id: string, delta: number, maxQty: number) => {
    setSelectedQuantities((prev) => {
      const current = prev[id] || 1;
      const nextVal = Math.min(Math.max(1, current + delta), maxQty);
      return { ...prev, [id]: nextVal };
    });
  };

  const totalTradeItemsCount = useMemo(() => {
    return selectedItems.reduce((sum, item) => sum + (selectedQuantities[item.id] || 1), 0);
  }, [selectedItems, selectedQuantities]);

  // Trade Proposal Modal State
  const [isProposalModalOpen, setIsProposalModalOpen] = useState(false);
  const [proposalSubmitted, setProposalSubmitted] = useState(false);
  const [isSubmittingProposal, setIsSubmittingProposal] = useState(false);
  const [proposalError, setProposalError] = useState("");
  const [collectorName, setCollectorName] = useState("");
  const [collectorEmail, setCollectorEmail] = useState("");
  const [offeredItemsText, setOfferedItemsText] = useState("");
  const [offeredImages, setOfferedImages] = useState<string[]>([]);

  // Inspector Modals
  const [inspectingBookmark, setInspectingBookmark] = useState<BookmarkWithDetails | null>(null);
  const [inspectingOtherBookmark, setInspectingOtherBookmark] =
    useState<NonBookstoreBookmark | null>(null);
  const [otherInspectSide, setOtherInspectSide] = useState<"front" | "back">("front");
  const [isOtherZoomOpen, setIsOtherZoomOpen] = useState(false);
  const [zoomedOtherTradePhoto, setZoomedOtherTradePhoto] = useState<string | null>(null);

  // Lock body scroll when modal or inspector is open
  useEffect(() => {
    if (inspectingBookmark || inspectingOtherBookmark || isProposalModalOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [inspectingBookmark, inspectingOtherBookmark, isProposalModalOpen]);

  // Split Bookstore Bookmarks into vertical & horizontal walls
  const { portraitBookstoreBookmarks, landscapeBookstoreBookmarks } = useMemo(() => {
    const portrait: BookmarkWithDetails[] = [];
    const landscape: BookmarkWithDetails[] = [];
    for (const bm of bookmarks) {
      if (isItemHorizontal(bm.id, bm.dimensions)) {
        landscape.push(bm);
      } else {
        portrait.push(bm);
      }
    }
    return {
      portraitBookstoreBookmarks: portrait,
      landscapeBookstoreBookmarks: landscape,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bookmarks, detectedLandscapeIds, detectedPortraitIds]);

  // Tags & filtered list for Other Bookmarks tab
  const allOtherTags = useMemo(() => {
    const set = new Set<string>();
    otherBookmarks.forEach((b) => {
      getOtherBookmarkTags(b).forEach((t) => set.add(t));
    });
    return Array.from(set).sort();
  }, [otherBookmarks]);

  const filteredOtherBookmarks = useMemo(() => {
    if (selectedOtherTag === "all") return otherBookmarks;
    return otherBookmarks.filter((bm) =>
      getOtherBookmarkTags(bm).some(
        (t) => t.toLowerCase() === selectedOtherTag.toLowerCase()
      )
    );
  }, [otherBookmarks, selectedOtherTag]);

  const { portraitOtherBookmarks, landscapeOtherBookmarks } = useMemo(() => {
    const portrait: NonBookstoreBookmark[] = [];
    const landscape: NonBookstoreBookmark[] = [];
    for (const bm of filteredOtherBookmarks) {
      if (isItemHorizontal(bm.id, bm.dimensions)) {
        landscape.push(bm);
      } else {
        portrait.push(bm);
      }
    }
    return {
      portraitOtherBookmarks: portrait,
      landscapeOtherBookmarks: landscape,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filteredOtherBookmarks, detectedLandscapeIds, detectedPortraitIds]);

  // Submit unified Trade Proposal directly to the backend database
  const handleSendProposal = async (e: React.FormEvent) => {
    e.preventDefault();
    setProposalError("");
    setIsSubmittingProposal(true);

    try {
      const snapshot = selectedItems.map((item) => {
        const qty = selectedQuantities[item.id] || 1;
        if (item.kind === "bookstore") {
          return {
            id: item.id,
            title: item.title,
            accessionNo: item.bookmark.accessionNo,
            bookstoreName: item.bookmark.bookstore?.name || "Bookstore",
            frontImageUrl: item.frontImageUrl,
            quantity: qty,
          };
        }
        return {
          id: item.id,
          title: item.title,
          category: item.otherBookmark.category,
          bookstoreName: item.otherBookmark.category || "Other Ephemera",
          frontImageUrl: item.frontImageUrl,
          backImageUrl: item.otherBookmark.backImageUrl,
          tradeQuantity: item.otherBookmark.tradeQuantity,
          quantity: qty,
          type: "non-bookstore",
        };
      });

      const res = await fetch("/api/trades", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          collectorName,
          collectorEmail,
          offeredItems: offeredItemsText,
          offeredImages,
          requestedBookmarkIds: selectedItems.map((item) => item.id),
          requestedBookmarksSnapshot: snapshot,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to submit trade proposal.");
      }

      clearTradeCart(BAZAAR_CART_STORAGE_KEY);
      clearTradeCart(OTHER_BOOKMARKS_CART_STORAGE_KEY);
      setProposalSubmitted(true);
    } catch (err: any) {
      console.error("Trade proposal submission error:", err);
      setProposalError(
        err.message || "An error occurred while submitting your proposal. Please try again."
      );
    } finally {
      setIsSubmittingProposal(false);
    }
  };

  // Risograph "+ Add" / "− N +" Pill Action for any bookmark
  const renderTradeActionPill = (id: string, title: string, maxQtyRaw?: number | null) => {
    const isSelected = selectedIds.includes(id);
    const currentQty = selectedQuantities[id] || 1;
    const maxQty = Math.max(1, maxQtyRaw || 1);

    if (!isSelected) {
      return (
        <button
          type="button"
          onClick={() => toggleItemSelection(id)}
          className="riso-mottle riso-pill inline-flex items-center justify-center gap-1 px-4 py-1.5 text-xs font-mono font-bold uppercase tracking-wider cursor-pointer transition-all hover:scale-[1.03] active:scale-95"
          style={{
            backgroundColor: "#FCE0ED",
            color: "#B81961",
          }}
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Add</span>
        </button>
      );
    }

    return (
      <div
        className="riso-mottle riso-pill inline-flex items-center justify-center text-white px-1.5 py-0.5 shadow-xs"
        style={{ backgroundColor: "#1276C8" }}
      >
        <button
          type="button"
          aria-label={`Decrease ${title} quantity`}
          onClick={(e) => {
            e.stopPropagation();
            if (currentQty <= 1) {
              removeSelectedItem(id);
            } else {
              updateQuantity(id, -1, maxQty);
            }
          }}
          className="w-6 h-6 flex items-center justify-center rounded-full hover:bg-white/20 active:bg-white/30 text-white transition-colors cursor-pointer text-xs font-bold leading-none select-none"
          title={currentQty <= 1 ? "Remove from trade tray" : "Decrease quantity"}
        >
          −
        </button>
        <span
          className="text-xs font-mono font-bold px-2.5 text-center min-w-[22px] select-none text-white"
          data-testid={`qty-${id}`}
        >
          {currentQty}
        </span>
        <button
          type="button"
          aria-label={`Increase ${title} quantity`}
          disabled={currentQty >= maxQty}
          onClick={(e) => {
            e.stopPropagation();
            if (currentQty < maxQty) {
              updateQuantity(id, 1, maxQty);
            }
          }}
          className="w-6 h-6 flex items-center justify-center rounded-full hover:bg-white/20 active:bg-white/30 text-white transition-colors cursor-pointer text-xs font-bold leading-none select-none disabled:opacity-35 disabled:hover:bg-transparent disabled:cursor-not-allowed"
          title={currentQty >= maxQty ? "Maximum available copies selected" : "Add another copy"}
        >
          +
        </button>
      </div>
    );
  };

  const renderInspectorTradeAction = (id: string, title: string, maxQtyRaw?: number | null) => {
    const isSelected = selectedIds.includes(id);
    const currentQty = selectedQuantities[id] || 1;
    const maxQty = Math.max(1, maxQtyRaw || 1);

    if (!isSelected) {
      return (
        <button
          type="button"
          onClick={() => toggleItemSelection(id)}
          className="riso-mottle w-full flex items-center justify-center gap-2 font-serif text-xs sm:text-sm py-2.5 sm:py-3 text-white rounded-xl shadow-xs hover:shadow-md transition-all cursor-pointer font-bold active:scale-[0.99]"
          style={{ backgroundColor: "#F22C85" }}
        >
          <Plus className="w-4 h-4" />
          <span>
            + Add to Trade Tray {maxQty > 1 ? `(${maxQty} copies available)` : ""}
          </span>
        </button>
      );
    }

    return (
      <div
        className="w-full text-white rounded-xl p-2 sm:p-2.5 shadow-xs flex items-center justify-between gap-3"
        style={{ backgroundColor: "#1276C8" }}
      >
        <div className="flex items-center gap-2 pl-1.5">
          <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0" />
          <span className="font-serif text-xs sm:text-sm font-semibold">
            In Trade Tray {maxQty > 1 ? `(${currentQty} of ${maxQty})` : "(1 copy)"}
          </span>
        </div>

        <div className="inline-flex items-center gap-1.5 bg-black/15 rounded-lg p-1 border border-white/20">
          <button
            type="button"
            aria-label={`Decrease ${title} quantity in inspector`}
            onClick={() => {
              if (currentQty <= 1) {
                removeSelectedItem(id);
              } else {
                updateQuantity(id, -1, maxQty);
              }
            }}
            className="w-7 h-7 flex items-center justify-center rounded-md hover:bg-white/20 active:bg-white/30 text-white transition-colors cursor-pointer text-sm font-bold select-none"
            title={currentQty <= 1 ? "Remove from trade tray" : "Decrease quantity"}
          >
            −
          </button>
          <span
            className="text-xs sm:text-sm font-mono font-bold px-2 text-center min-w-[20px] select-none text-white"
            data-testid={`inspector-qty-${id}`}
          >
            {currentQty}
          </span>
          <button
            type="button"
            aria-label={`Increase ${title} quantity in inspector`}
            disabled={currentQty >= maxQty}
            onClick={() => {
              if (currentQty < maxQty) {
                updateQuantity(id, 1, maxQty);
              }
            }}
            className="w-7 h-7 flex items-center justify-center rounded-md hover:bg-white/20 active:bg-white/30 text-white transition-colors cursor-pointer text-sm font-bold select-none disabled:opacity-35 disabled:hover:bg-transparent disabled:cursor-not-allowed"
            title={currentQty >= maxQty ? "Maximum available copies selected" : "Add another copy"}
          >
            +
          </button>
        </div>
      </div>
    );
  };

  // Hand-Inked Circular Copy Count Stamp ("×3")
  const renderCopyStamp = (qty: number, isSelected: boolean) => (
    <div
      className="riso-mottle absolute -top-2 -left-2 z-20 w-10 h-10 sm:w-11 sm:h-11 rounded-full flex items-center justify-center -rotate-12 select-none pointer-events-none"
      style={{
        backgroundColor: isSelected ? "#1276C8" : "#F7C600",
        color: isSelected ? "#FFFFFF" : "#1C1917",
        border: `2px solid ${isSelected ? "#0E5A99" : "#D49B00"}`,
        filter: "url(#riso-edge-bazaar)",
      }}
      title={`${qty} ${qty === 1 ? "copy" : "copies"} available to trade`}
    >
      <div
        className="w-8 h-8 sm:w-9 sm:h-9 rounded-full flex items-center justify-center"
        style={{
          border: `1.25px dashed ${isSelected ? "rgba(255,255,255,0.65)" : "#8A6A00"}`,
        }}
      >
        <span className="font-mono text-xs sm:text-[13px] font-black leading-none tracking-tight">
          ×{qty}
        </span>
      </div>
    </div>
  );

  // Subtle Duplicate Condition Note Chip (only when note or extra duplicate photos exist)
  const renderDuplicateNoteChip = (
    tradeCondition: string | null | undefined,
    tradePhotos: string | null | undefined,
    onClick: () => void
  ) => {
    const extraPhotos = parseTradePhotos(tradePhotos);
    const hasCondition = Boolean(tradeCondition?.trim());
    if (!hasCondition && extraPhotos.length === 0) return null;

    return (
      <button
        type="button"
        onClick={onClick}
        className="mx-auto inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-serif font-semibold bg-amber-50/95 text-amber-900 border border-amber-300/80 hover:bg-amber-100 transition-colors cursor-pointer"
        title={tradeCondition || "View extra duplicate photos"}
      >
        <FileWarning className="w-2.5 h-2.5 text-amber-600 shrink-0" />
        <span>{hasCondition ? "Duplicate condition note" : "Extra duplicate photos"}</span>
        {extraPhotos.length > 0 && (
          <span className="inline-flex items-center gap-0.5 font-mono text-[9px] text-amber-700 pl-0.5">
            <Camera className="w-2.5 h-2.5" />
            {extraPhotos.length}
          </span>
        )}
      </button>
    );
  };

  // Floating Bookstore Bookmark Specimen (Portrait or Full-Ribbon-Width Horizontal)
  const renderBookstoreSpecimen = (
    bookmark: BookmarkWithDetails,
    orientation: "portrait" | "landscape",
    idx: number
  ) => {
    const isSelected = selectedIds.includes(bookmark.id);
    const qty = Math.max(1, bookmark.tradeQuantity || 1);
    const isLandscape = orientation === "landscape";

    return (
      <div
        key={bookmark.id}
        className={`group relative flex flex-col items-center ${
          isLandscape ? "w-full max-w-2xl" : "w-44 sm:w-52 md:w-56"
        }`}
      >
        {/* Visual Floating Bookmark Area */}
        <div
          className={`relative w-full flex items-center justify-center ${
            isLandscape ? "h-40 sm:h-52 md:h-56" : "h-72 sm:h-84 md:h-[340px]"
          }`}
        >
          {renderCopyStamp(qty, isSelected)}

          {isAdmin && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setEditingBookstoreTradeItem(bookmark);
              }}
              aria-label={`Edit duplicate details for ${bookmark.title}`}
              title="Edit Bazaar-only duplicate condition & photos"
              className="absolute -top-1 -right-1 z-20 inline-flex items-center gap-1 px-2 py-1 rounded-full text-[10px] font-serif font-semibold bg-white/95 hover:bg-amber-50 text-stone-700 hover:text-amber-900 border border-[#E8E2D5] hover:border-amber-300 shadow-xs transition-colors cursor-pointer"
            >
              <Edit3 className="w-3 h-3 text-amber-600" />
              <span className="hidden sm:inline">Edit Duplicate</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setInspectingBookmark(bookmark)}
            className={`relative w-full h-full cursor-pointer bg-transparent border-0 p-1 focus:outline-none riso-bookmark-float transition-transform duration-200 ${
              !isLandscape
                ? idx % 2 === 0
                  ? "-rotate-[0.8deg] hover:rotate-0"
                  : "rotate-[0.8deg] hover:rotate-0"
                : ""
            }`}
            title={`Inspect ${bookmark.title}`}
          >
            <Image
              src={bookmark.frontImageUrl}
              alt={bookmark.title}
              fill
              unoptimized
              priority={idx < 4}
              onLoad={(e) => handleBookmarkImageLoad(bookmark.id, e)}
              className="object-contain object-center"
              sizes={
                isLandscape
                  ? "(max-width: 768px) 92vw, 672px"
                  : "(max-width: 640px) 176px, 224px"
              }
            />
          </button>
        </div>

        {/* Minimal Floating Footer Underneath */}
        <div className="mt-3 flex flex-col items-center text-center space-y-1.5 w-full px-1">
          <button
            type="button"
            onClick={() => setInspectingBookmark(bookmark)}
            className="font-serif text-sm font-bold text-stone-900 leading-snug line-clamp-2 hover:text-[#F22C85] cursor-pointer transition-colors bg-transparent border-0 p-0"
          >
            {bookmark.title}
          </button>

          {bookmark.bookstore && (
            <Link
              href={`/bookstores/${bookmark.bookstore.id}`}
              className="text-xs font-serif text-[#1276C8] hover:text-[#F22C85] hover:underline font-semibold truncate max-w-full"
            >
              {bookmark.bookstore.name}
            </Link>
          )}

          {renderDuplicateNoteChip(bookmark.tradeCondition, bookmark.tradePhotos, () =>
            setInspectingBookmark(bookmark)
          )}

          <div className="pt-1">
            {renderTradeActionPill(bookmark.id, bookmark.title, bookmark.tradeQuantity)}
          </div>
        </div>
      </div>
    );
  };

  // Floating Other / Non-Bookstore Bookmark Specimen (Portrait or Full-Ribbon-Width Horizontal)
  const renderOtherSpecimen = (
    bm: NonBookstoreBookmark,
    orientation: "portrait" | "landscape",
    idx: number
  ) => {
    const isSelected = selectedIds.includes(bm.id);
    const qty = Math.max(1, bm.tradeQuantity || 1);
    const isLandscape = orientation === "landscape";
    const tags = getOtherBookmarkTags(bm);

    const openOtherInspector = () => {
      setInspectingOtherBookmark(bm);
      setOtherInspectSide("front");
    };

    return (
      <div
        key={bm.id}
        className={`group relative flex flex-col items-center ${
          isLandscape ? "w-full max-w-2xl" : "w-44 sm:w-52 md:w-56"
        }`}
      >
        <div
          className={`relative w-full flex items-center justify-center ${
            isLandscape ? "h-40 sm:h-52 md:h-56" : "h-72 sm:h-84 md:h-[340px]"
          }`}
        >
          {renderCopyStamp(qty, isSelected)}

          {isAdmin && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setEditingOtherTradeItem(bm);
              }}
              aria-label={`Edit duplicate details for ${bm.title}`}
              title="Edit duplicate condition & photos"
              className="absolute -top-1 -right-1 z-20 inline-flex items-center gap-1 px-2 py-1 rounded-full text-[10px] font-serif font-semibold bg-white/95 hover:bg-amber-50 text-stone-700 hover:text-amber-900 border border-[#E8E2D5] hover:border-amber-300 shadow-xs transition-colors cursor-pointer"
            >
              <Edit3 className="w-3 h-3 text-amber-600" />
              <span className="hidden sm:inline">Edit Duplicate</span>
            </button>
          )}

          <button
            type="button"
            onClick={openOtherInspector}
            className={`relative w-full h-full cursor-pointer bg-transparent border-0 p-1 focus:outline-none riso-bookmark-float transition-transform duration-200 ${
              !isLandscape
                ? idx % 2 === 0
                  ? "-rotate-[0.8deg] hover:rotate-0"
                  : "rotate-[0.8deg] hover:rotate-0"
                : ""
            }`}
            title={`Inspect ${bm.title}`}
          >
            <Image
              src={bm.frontImageUrl}
              alt={bm.title}
              fill
              unoptimized
              onLoad={(e) => handleBookmarkImageLoad(bm.id, e)}
              className="object-contain object-center"
              sizes={
                isLandscape
                  ? "(max-width: 768px) 92vw, 672px"
                  : "(max-width: 640px) 176px, 224px"
              }
            />
          </button>
        </div>

        {/* Minimal Floating Footer Underneath */}
        <div className="mt-3 flex flex-col items-center text-center space-y-1.5 w-full px-1">
          <button
            type="button"
            onClick={openOtherInspector}
            className="font-serif text-sm font-bold text-stone-900 leading-snug line-clamp-2 hover:text-[#845EC2] cursor-pointer transition-colors bg-transparent border-0 p-0"
          >
            {bm.title}
          </button>

          {tags.length > 0 && (
            <div className="flex flex-wrap items-center justify-center gap-1">
              {tags.slice(0, 2).map((tag) => (
                <span
                  key={tag}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold bg-[#EDE7F9] text-[#5B3899]"
                >
                  <Tag className="w-2.5 h-2.5" />
                  <span>{tag}</span>
                </span>
              ))}
              {tags.length > 2 && (
                <span className="text-[10px] font-mono text-stone-500">
                  +{tags.length - 2}
                </span>
              )}
            </div>
          )}

          {renderDuplicateNoteChip(bm.tradeCondition, bm.tradePhotos, openOtherInspector)}

          <div className="pt-1">
            {renderTradeActionPill(bm.id, bm.title, bm.tradeQuantity)}
          </div>
        </div>
      </div>
    );
  };

  // Colorful Mottled Risograph Tabs
  const tabs: Array<{
    id: BazaarTab;
    label: string;
    onBg: string;
    onText: string;
    offBg: string;
    offText: string;
    rotate: string;
  }> = [
    {
      id: "bookstore",
      label: "Bookstore Bookmarks",
      onBg: "#F22C85",
      onText: "#FFFFFF",
      offBg: "#FCE0ED",
      offText: "#B81961",
      rotate: "-rotate-1",
    },
    {
      id: "other",
      label: "Other Bookmarks",
      onBg: "#845EC2",
      onText: "#FFFFFF",
      offBg: "#EDE7F9",
      offText: "#5B3899",
      rotate: "rotate-[0.8deg]",
    },
    {
      id: "how",
      label: "How It Works & FAQ",
      onBg: "#1276C8",
      onText: "#FFFFFF",
      offBg: "#DCEEFB",
      offText: "#0E5A99",
      rotate: "-rotate-[0.6deg]",
    },
    ...(missingStatesData
      ? [
          {
            id: "states" as const,
            label: "Missing States",
            onBg: "#F7C600",
            onText: "#1C1917",
            offBg: "#FDF2C4",
            offText: "#8A6A00",
            rotate: "rotate-1",
          },
        ]
      : []),
    {
      id: "traders",
      label: "Top Traders",
      onBg: "#16B81A",
      onText: "#FFFFFF",
      offBg: "#D8F6D9",
      offText: "#0E7A11",
      rotate: "-rotate-[0.8deg]",
    },
  ];

  const effectiveTab = tabs.some((t) => t.id === activeTab) ? activeTab : "bookstore";

  return (
    <div className="min-h-screen flex flex-col riso-paper-flecks text-[#18181B]">
      {/* Hidden SVG Wobble Filters for Authentic Hand-Inked Risograph Edges */}
      <svg width="0" height="0" className="absolute pointer-events-none" aria-hidden="true">
        <defs>
          <filter id="riso-edge-bazaar" x="-6%" y="-6%" width="112%" height="112%">
            <feTurbulence
              type="turbulence"
              baseFrequency="0.04"
              numOctaves="2"
              result="n"
              seed="7"
            />
            <feDisplacementMap
              in="SourceGraphic"
              in2="n"
              scale="2"
              xChannelSelector="R"
              yChannelSelector="G"
            />
          </filter>
        </defs>
      </svg>

      <Header />

      {/* Full-Width Borderless Paper Canvas matching /bookstores & /bookstores/[id] */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 pt-6 sm:pt-8 pb-36 space-y-7">
        {/* 1. Bazaar Banner Artwork & Cerulean Subtitle */}
        <section className="w-full flex flex-col items-center space-y-3">
          <h1 className="sr-only">Bookmark Bazaar — Collector&apos;s Duplicate Exchange</h1>
          <div className="relative w-full max-w-3xl aspect-[3750/1103] select-none mx-auto">
            <Image
              src="/images/bookmark-bazaar-header.png"
              alt="Bookmark Bazaar"
              fill
              unoptimized
              priority
              className="object-contain object-center w-full h-full"
            />
          </div>

          {isEditing ? (
            <div className="w-full max-w-2xl space-y-2">
              <VisualTextarea
                label="Edit Hero Subtitle:"
                value={content.hero_subtitle || ""}
                onChange={(val) => handleUpdateContent("hero_subtitle", val)}
                rows={2}
                placeholder="Enter subtitle describing the duplicate exchange..."
              />
              {effectiveTab !== "how" && (
                <p className="text-center text-xs font-mono text-[#1276C8]">
                  Tip: Open the{" "}
                  <button
                    type="button"
                    onClick={() => setActiveTab("how")}
                    className="underline font-bold cursor-pointer hover:text-[#F22C85]"
                  >
                    How It Works &amp; FAQ
                  </button>{" "}
                  tab to edit the welcome copy, steps, and FAQs.
                </p>
              )}
            </div>
          ) : (
            <p className="font-sans italic text-sm sm:text-base text-[#1276C8] max-w-2xl text-center mx-auto leading-relaxed">
              {content.hero_subtitle}
            </p>
          )}
        </section>

        {/* 2. Signature Looping Blue Ribbon & Pink Tassel Divider */}
        <div className="flex items-center justify-center py-0.5 select-none" aria-hidden="true">
          <svg
            viewBox="0 0 760 56"
            className="w-full max-w-2xl h-11 sm:h-12 overflow-visible"
            style={{ filter: "url(#riso-edge-bazaar)" }}
          >
            <path
              d="M 10 30 Q 170 28, 310 28 C 365 28, 395 6, 368 6 C 340 6, 336 44, 388 38 C 445 31, 560 28, 690 29"
              fill="none"
              stroke="#2A8CE0"
              strokeWidth="3.2"
              strokeLinecap="round"
            />
            <path
              d="M 12 31.5 Q 172 29.5, 312 29.5 C 367 29.5, 397 7.5, 370 7.5 C 342 7.5, 338 45.5, 390 39.5 C 447 32.5, 562 29.5, 692 30.5"
              fill="none"
              stroke="#1276C8"
              strokeWidth="1.3"
              strokeLinecap="round"
              opacity="0.5"
            />
            <rect
              x="688"
              y="24"
              width="9"
              height="11"
              rx="2"
              fill="#16B81A"
              transform="rotate(-6 692 29)"
            />
            <path
              d="M 697 26 C 712 18, 728 20, 742 24 M 697 29 C 714 27, 730 29, 746 31 M 697 32 C 712 35, 728 38, 740 39 M 697 27 C 710 23, 724 25, 738 28"
              stroke="#F22C85"
              strokeWidth="3.2"
              strokeLinecap="round"
              fill="none"
            />
          </svg>
        </div>

        {/* 3. Colorful Mottled Risograph Tabs */}
        <div
          role="tablist"
          aria-label="Bookmark Bazaar sections"
          className="flex flex-wrap items-center justify-center gap-3"
        >
          {tabs.map((tab) => {
            const isActive = effectiveTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setActiveTab(tab.id)}
                className={`riso-mottle riso-pill px-5 py-2 text-xs font-mono font-bold uppercase tracking-wider cursor-pointer transition-all ${tab.rotate}`}
                style={{
                  backgroundColor: isActive ? tab.onBg : tab.offBg,
                  color: isActive ? tab.onText : tab.offText,
                  transform: isActive ? "scale(1.05)" : undefined,
                  boxShadow: isActive ? "3px 3px 0px rgba(28, 25, 23, 0.16)" : "none",
                }}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* 4. Active Tab Content Stage */}
        <section className="pt-2">
          {/* TAB 1: BOOKSTORE BOOKMARKS (Pure Direct Browsing — No Search Bar, Floating on Paper) */}
          {effectiveTab === "bookstore" && (
            <div className="space-y-12">
              {bookmarks.length === 0 ? (
                <div className="py-16 text-center space-y-3 max-w-md mx-auto">
                  <Layers className="w-10 h-10 text-[#F22C85]/50 mx-auto" />
                  <h3 className="font-serif text-lg font-bold text-stone-800">
                    No duplicate bookstore bookmarks right now
                  </h3>
                  <p className="font-serif text-sm text-stone-600 italic">
                    Check back soon — new duplicate specimens are added as the archive grows!
                  </p>
                </div>
              ) : (
                <>
                  {/* Vertical / Portrait Bookstore Bookmarks */}
                  {portraitBookstoreBookmarks.length > 0 && (
                    <div className="flex flex-wrap items-end justify-center gap-x-8 gap-y-12 sm:gap-x-12 sm:gap-y-14">
                      {portraitBookstoreBookmarks.map((bm, idx) =>
                        renderBookstoreSpecimen(bm, "portrait", idx)
                      )}
                    </div>
                  )}

                  {/* Horizontal / Landscape Bookstore Bookmarks (Full Ribbon Width) */}
                  {landscapeBookstoreBookmarks.length > 0 && (
                    <div className="flex flex-col items-center gap-12 pt-2">
                      {landscapeBookstoreBookmarks.map((bm, idx) =>
                        renderBookstoreSpecimen(bm, "landscape", idx)
                      )}
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          {/* TAB 2: OTHER BOOKMARKS & EPHEMERA (Separate Collection + Lightweight Tag Pills) */}
          {effectiveTab === "other" && (
            <div className="space-y-10">
              {/* Tag Filter Pills */}
              {allOtherTags.length > 0 && (
                <div
                  aria-label="Filter other bookmarks by tag"
                  className="flex flex-wrap items-center justify-center gap-2"
                >
                  <button
                    type="button"
                    onClick={() => setSelectedOtherTag("all")}
                    className={`riso-mottle riso-pill px-3.5 py-1.5 text-[11px] font-mono font-bold uppercase tracking-wider cursor-pointer transition-all ${
                      selectedOtherTag === "all" ? "scale-105" : "hover:scale-[1.03]"
                    }`}
                    style={{
                      backgroundColor: selectedOtherTag === "all" ? "#845EC2" : "#EDE7F9",
                      color: selectedOtherTag === "all" ? "#FFFFFF" : "#5B3899",
                    }}
                  >
                    All ({otherBookmarks.length})
                  </button>
                  {allOtherTags.map((tag) => {
                    const count = otherBookmarks.filter((b) =>
                      getOtherBookmarkTags(b).some(
                        (t) => t.toLowerCase() === tag.toLowerCase()
                      )
                    ).length;
                    const isTagActive =
                      selectedOtherTag.toLowerCase() === tag.toLowerCase();
                    return (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => setSelectedOtherTag(tag)}
                        className={`riso-mottle riso-pill px-3.5 py-1.5 text-[11px] font-mono font-bold uppercase tracking-wider cursor-pointer transition-all inline-flex items-center gap-1 ${
                          isTagActive ? "scale-105" : "hover:scale-[1.03]"
                        }`}
                        style={{
                          backgroundColor: isTagActive ? "#845EC2" : "#FAF4E8",
                          color: isTagActive ? "#FFFFFF" : "#5B3899",
                          border: isTagActive ? "none" : "1px solid #DFD5C3",
                        }}
                      >
                        <Tag className="w-3 h-3" />
                        <span>{tag}</span>
                        <span className="opacity-75">({count})</span>
                      </button>
                    );
                  })}
                </div>
              )}

              {filteredOtherBookmarks.length === 0 ? (
                <div className="py-16 text-center space-y-3 max-w-md mx-auto">
                  <Layers className="w-10 h-10 text-[#845EC2]/50 mx-auto" />
                  <h3 className="font-serif text-lg font-bold text-stone-800">
                    {otherBookmarks.length === 0
                      ? "No other bookmarks available right now"
                      : "No bookmarks match that tag"}
                  </h3>
                  {selectedOtherTag !== "all" && (
                    <button
                      type="button"
                      onClick={() => setSelectedOtherTag("all")}
                      className="riso-mottle riso-pill px-4 py-1.5 text-xs font-mono font-bold uppercase bg-[#845EC2] text-white cursor-pointer"
                    >
                      Show All Tags
                    </button>
                  )}
                </div>
              ) : (
                <div className="space-y-12">
                  {portraitOtherBookmarks.length > 0 && (
                    <div className="flex flex-wrap items-end justify-center gap-x-8 gap-y-12 sm:gap-x-12 sm:gap-y-14">
                      {portraitOtherBookmarks.map((bm, idx) =>
                        renderOtherSpecimen(bm, "portrait", idx)
                      )}
                    </div>
                  )}

                  {landscapeOtherBookmarks.length > 0 && (
                    <div className="flex flex-col items-center gap-12 pt-2">
                      {landscapeOtherBookmarks.map((bm, idx) =>
                        renderOtherSpecimen(bm, "landscape", idx)
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* TAB 3: HOW IT WORKS & FAQ (Preserves ?edit=true inline editing!) */}
          {effectiveTab === "how" && (
            <div className="max-w-4xl mx-auto space-y-10">
              {/* Welcome & 3 Steps */}
              <div className="riso-card-organic bg-white/85 border border-[#E8E2D5] p-6 sm:p-8 shadow-xs space-y-6">
                {isEditing ? (
                  <div className="space-y-4">
                    <div className="space-y-1">
                      <label className="block text-xs font-mono text-stone-600 uppercase font-semibold">
                        Section Headline
                      </label>
                      <input
                        type="text"
                        value={content.intro_title || ""}
                        onChange={(e) => handleUpdateContent("intro_title", e.target.value)}
                        className="w-full text-lg sm:text-xl font-serif font-bold text-stone-900 bg-[#FAF8F5] border border-[#E8E2D5] rounded-xl px-4 py-2"
                      />
                    </div>

                    <VisualTextarea
                      label="Welcome Message (Paragraph 1)"
                      rows={3}
                      value={content.intro_p1 || ""}
                      onChange={(val) => handleUpdateContent("intro_p1", val)}
                      placeholder="Welcome to the Bookmark Bazaar! Over decades of browsing..."
                    />

                    <VisualTextarea
                      label="Welcome Message (Paragraph 2)"
                      rows={2}
                      value={content.intro_p2 || ""}
                      onChange={(val) => handleUpdateContent("intro_p2", val)}
                      placeholder="This page is dedicated to fellow collectors..."
                    />

                    <div className="pt-2 border-t border-dashed border-[#DFD5C3] space-y-3">
                      <label className="block text-xs font-mono text-stone-600 uppercase font-semibold">
                        How Trades Work (3 Easy Steps)
                      </label>
                      <div className="space-y-2">
                        <input
                          type="text"
                          value={content.step1_text || ""}
                          onChange={(e) => handleUpdateContent("step1_text", e.target.value)}
                          placeholder="Step 1 description..."
                          className="w-full text-xs font-serif text-stone-800 bg-[#FAF8F5] border border-[#E8E2D5] rounded-xl px-3 py-2"
                        />
                        <input
                          type="text"
                          value={content.step2_text || ""}
                          onChange={(e) => handleUpdateContent("step2_text", e.target.value)}
                          placeholder="Step 2 description..."
                          className="w-full text-xs font-serif text-stone-800 bg-[#FAF8F5] border border-[#E8E2D5] rounded-xl px-3 py-2"
                        />
                        <input
                          type="text"
                          value={content.step3_text || ""}
                          onChange={(e) => handleUpdateContent("step3_text", e.target.value)}
                          placeholder="Step 3 description..."
                          className="w-full text-xs font-serif text-stone-800 bg-[#FAF8F5] border border-[#E8E2D5] rounded-xl px-3 py-2"
                        />
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-5 font-serif text-stone-700 leading-relaxed text-sm sm:text-base">
                    <h2 className="font-serif text-2xl sm:text-3xl font-bold text-stone-900 leading-tight">
                      {content.intro_title}
                    </h2>

                    {content.intro_p1 && <FormattedText text={content.intro_p1} />}
                    {content.intro_p2 && <FormattedText text={content.intro_p2} />}

                    <div className="pt-4 border-t border-dashed border-[#DFD5C3] space-y-4">
                      <h3 className="font-serif text-lg font-bold text-stone-900">
                        {content.how_it_works_title || "How Trades Work"}
                      </h3>
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs sm:text-sm text-stone-700">
                        {content.step1_text && (
                          <div className="p-4 rounded-2xl bg-[#FAF8F5]/90 border border-[#E8E2D5] space-y-2">
                            <span
                              className="riso-mottle w-7 h-7 rounded-full text-white inline-flex items-center justify-center text-xs font-mono font-black -rotate-6"
                              style={{ backgroundColor: "#F22C85" }}
                            >
                              1
                            </span>
                            <p className="leading-relaxed">{content.step1_text}</p>
                          </div>
                        )}
                        {content.step2_text && (
                          <div className="p-4 rounded-2xl bg-[#FAF8F5]/90 border border-[#E8E2D5] space-y-2">
                            <span
                              className="riso-mottle w-7 h-7 rounded-full text-white inline-flex items-center justify-center text-xs font-mono font-black rotate-3"
                              style={{ backgroundColor: "#1276C8" }}
                            >
                              2
                            </span>
                            <p className="leading-relaxed">{content.step2_text}</p>
                          </div>
                        )}
                        {content.step3_text && (
                          <div className="p-4 rounded-2xl bg-[#FAF8F5]/90 border border-[#E8E2D5] space-y-2">
                            <span
                              className="riso-mottle w-7 h-7 rounded-full text-white inline-flex items-center justify-center text-xs font-mono font-black -rotate-3"
                              style={{ backgroundColor: "#16B81A" }}
                            >
                              3
                            </span>
                            <p className="leading-relaxed">{content.step3_text}</p>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* FAQ Section */}
              <div className="space-y-4">
                <h3 className="font-serif text-xl sm:text-2xl font-bold text-stone-900 text-center">
                  {content.faq_title || "Trading & Exchange FAQ"}
                </h3>

                {isEditing ? (
                  <div className="p-5 rounded-2xl bg-white/80 border-2 border-dashed border-[#DFD5C3] space-y-4">
                    <label className="block text-xs font-mono text-stone-600 uppercase font-semibold">
                      Manage Questions &amp; Answers
                    </label>
                    {currentFaqs.map((faq, idx) => (
                      <div
                        key={idx}
                        className="p-4 rounded-2xl bg-[#FAF8F5] border border-[#E8E2D5] space-y-2.5"
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-[11px] font-mono font-bold text-stone-600 uppercase">
                            Question {idx + 1}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleRemoveFaq(idx)}
                            className="text-stone-400 hover:text-rose-500 p-1 transition-colors cursor-pointer"
                            title="Delete this question"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <input
                          type="text"
                          value={faq.question}
                          onChange={(e) => handleFaqChange(idx, "question", e.target.value)}
                          placeholder="Question..."
                          className="w-full px-3 py-1.5 text-xs font-serif font-bold text-stone-900 bg-white border border-[#E8E2D5] rounded-lg focus:outline-hidden focus:border-[#1276C8]"
                        />

                        <textarea
                          rows={3}
                          value={faq.answer}
                          onChange={(e) => handleFaqChange(idx, "answer", e.target.value)}
                          placeholder="Answer..."
                          className="w-full px-3 py-1.5 text-xs font-serif text-stone-700 bg-white border border-[#E8E2D5] rounded-lg focus:outline-hidden focus:border-[#1276C8] leading-relaxed"
                        />
                      </div>
                    ))}

                    <button
                      type="button"
                      onClick={handleAddFaq}
                      className="w-full py-2.5 px-3 rounded-xl border border-dashed border-stone-300 bg-white hover:bg-stone-50 text-stone-700 text-xs font-serif font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5 text-[#F22C85]" />
                      <span>Add Another Question</span>
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {currentFaqs.map((faq, idx) => (
                      <div
                        key={idx}
                        className="riso-card-organic p-5 bg-white/85 border border-[#E8E2D5] shadow-xs space-y-2"
                      >
                        <h4 className="font-serif text-sm sm:text-base font-bold text-stone-900 leading-snug">
                          {faq.question}
                        </h4>
                        <p className="font-serif text-xs sm:text-sm text-stone-600 leading-relaxed">
                          {faq.answer}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 4: MISSING STATES */}
          {effectiveTab === "states" && missingStatesData && (
            <div className="max-w-3xl mx-auto">
              <MissingStatesCard data={missingStatesData} />
            </div>
          )}

          {/* TAB 5: TOP TRADERS */}
          {effectiveTab === "traders" && (
            <div className="max-w-2xl mx-auto">
              <TraderLeaderboard entries={initialLeaderboard} />
            </div>
          )}
        </section>

        {/* 5. Shared Floating Bottom Trade Tray (Combines Bookstore + Other Bookmarks!) */}
        {selectedItems.length > 0 && (
          <div className="fixed bottom-4 inset-x-0 z-40 max-w-4xl mx-auto px-4 animate-in slide-in-from-bottom-8 duration-300">
            <div className="bg-[#18181B] text-white rounded-2xl border border-stone-700/90 shadow-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 backdrop-blur-md">
              {/* Left: Selected count & chip strip */}
              <div className="flex items-center gap-3 overflow-hidden">
                <div
                  className="riso-mottle w-10 h-10 rounded-full text-white flex items-center justify-center shrink-0 shadow-md -rotate-6"
                  style={{ backgroundColor: "#1276C8" }}
                >
                  <ArrowLeftRight className="w-5 h-5 text-[#F7C600]" />
                </div>

                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-serif font-bold text-sm text-stone-100">
                      {totalTradeItemsCount}{" "}
                      {totalTradeItemsCount === 1 ? "Bookmark" : "Bookmarks"} in Trade Tray
                    </span>
                    <span className="text-[10px] font-mono text-emerald-300/90 bg-emerald-950/60 border border-emerald-700/50 px-2 py-0.5 rounded-full">
                      Saved in browser
                    </span>
                    <button
                      type="button"
                      onClick={clearSelection}
                      className="text-[11px] font-sans text-stone-400 hover:text-rose-400 underline cursor-pointer"
                    >
                      Clear
                    </button>
                  </div>

                  {/* Selected Chips Strip */}
                  <div className="flex items-center gap-2 overflow-x-auto py-0.5 max-w-md">
                    {selectedItems.map((item) => {
                      const qty = selectedQuantities[item.id] || 1;
                      return (
                        <div
                          key={item.id}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-stone-800 border border-stone-700 text-xs font-serif text-stone-200 shrink-0"
                        >
                          {item.kind === "non-bookstore" && (
                            <span
                              className="w-2 h-2 rounded-full shrink-0"
                              style={{ backgroundColor: "#A78BFA" }}
                              title="Other Bookmark"
                            />
                          )}
                          <span className="truncate max-w-[125px] text-[11px]">{item.title}</span>

                          {qty > 1 && (
                            <span
                              className="text-[10px] font-mono font-bold text-[#F7C600] ml-0.5"
                              data-testid={`tray-qty-${item.id}`}
                            >
                              ×{qty}
                            </span>
                          )}

                          <button
                            type="button"
                            onClick={() => removeSelectedItem(item.id)}
                            className="text-stone-400 hover:text-rose-400 cursor-pointer ml-0.5"
                            title="Remove from tray"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Right: Propose Trade Action Button */}
              <div className="flex items-center gap-2 shrink-0">
                <Button
                  type="button"
                  size="lg"
                  onClick={() => setIsProposalModalOpen(true)}
                  className="riso-mottle riso-pill text-white font-serif text-sm sm:text-base font-bold gap-2.5 px-6 py-3.5 shadow-lg hover:shadow-xl hover:scale-[1.02] active:scale-[0.98] transition-all cursor-pointer"
                  style={{ backgroundColor: "#F22C85" }}
                >
                  <Send className="w-4 h-4 sm:w-5 sm:h-5" />
                  <span>Propose Trade ({totalTradeItemsCount})</span>
                </Button>
              </div>
            </div>
          </div>
        )}

        {/* 6. Unified Trade Proposal Modal */}
        {isProposalModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs animate-in fade-in duration-200">
            <div className="relative w-full max-w-lg riso-paper-flecks border border-[#DFD5C3] rounded-3xl shadow-2xl p-6 sm:p-8 space-y-5 max-h-[90vh] overflow-y-auto">
              {/* Header */}
              <div className="flex items-center justify-between border-b border-dashed border-[#DFD5C3] pb-3">
                <div className="flex items-center gap-2.5">
                  <div
                    className="riso-mottle w-9 h-9 rounded-full text-white flex items-center justify-center -rotate-6"
                    style={{ backgroundColor: "#1276C8" }}
                  >
                    <ArrowLeftRight className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="font-serif text-lg font-bold text-stone-900">
                      Propose a Bookmark Trade
                    </h3>
                    <p className="text-xs font-serif text-[#1276C8] italic">
                      Direct exchange with the archive curator
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setIsProposalModalOpen(false);
                    setProposalSubmitted(false);
                  }}
                  className="p-1 rounded-full text-stone-400 hover:text-stone-900 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {proposalSubmitted ? (
                <div className="py-8 text-center space-y-3">
                  <div
                    className="riso-mottle w-12 h-12 rounded-full text-white flex items-center justify-center mx-auto"
                    style={{ backgroundColor: "#16B81A" }}
                  >
                    <CheckCircle2 className="w-6 h-6" />
                  </div>
                  <h4 className="font-serif text-xl font-bold text-stone-900">
                    Trade Proposal Received!
                  </h4>
                  <p className="text-xs font-serif text-stone-600 max-w-sm mx-auto leading-relaxed">
                    Thank you, <strong>{collectorName}</strong>! Your trade proposal has been
                    recorded in the archive. The curator will review your offered bookmarks and
                    follow up directly via email at <strong>{collectorEmail}</strong>.
                  </p>
                  <div className="pt-4">
                    <Button
                      type="button"
                      onClick={() => {
                        setIsProposalModalOpen(false);
                        setProposalSubmitted(false);
                        clearSelection();
                        setCollectorName("");
                        setCollectorEmail("");
                        setOfferedItemsText("");
                        setOfferedImages([]);
                      }}
                      className="bg-stone-900 text-white text-xs font-serif cursor-pointer hover:bg-stone-800"
                    >
                      Back to Bookmark Bazaar
                    </Button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleSendProposal} className="space-y-4">
                  {proposalError && (
                    <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-serif">
                      {proposalError}
                    </div>
                  )}

                  {/* Selected Bookmarks List Summary */}
                  <div className="p-3.5 rounded-2xl bg-white/85 border border-[#E8E2D5] space-y-2">
                    <span className="text-[10px] font-mono text-stone-500 uppercase tracking-wider block">
                      Bookmarks You Are Requesting ({totalTradeItemsCount} total copies across{" "}
                      {selectedItems.length} {selectedItems.length === 1 ? "title" : "titles"})
                    </span>
                    <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1 text-xs font-serif text-stone-800">
                      {selectedItems.map((item) => {
                        const qty = selectedQuantities[item.id] || 1;
                        return (
                          <div
                            key={item.id}
                            className="flex items-center justify-between gap-2 border-b border-stone-200/60 pb-1.5 last:border-0 last:pb-0"
                          >
                            <div className="flex items-center gap-1.5 min-w-0">
                              <span className="font-bold truncate">
                                {item.title}{" "}
                                {qty > 1 && (
                                  <span className="text-[#1276C8] font-mono font-normal">
                                    × {qty}
                                  </span>
                                )}
                              </span>
                            </div>
                            <span
                              className={`font-mono text-[10px] shrink-0 px-1.5 py-0.5 rounded ${
                                item.kind === "non-bookstore"
                                  ? "bg-[#EDE7F9] text-[#5B3899]"
                                  : "text-stone-500"
                              }`}
                            >
                              {item.badgeCode}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Form Inputs */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-mono text-stone-600 uppercase mb-1">
                        Your Name *
                      </label>
                      <input
                        type="text"
                        required
                        disabled={isSubmittingProposal}
                        placeholder="Jane Doe"
                        value={collectorName}
                        onChange={(e) => setCollectorName(e.target.value)}
                        className="w-full px-3 py-2 text-xs font-serif bg-white border border-[#E8E2D5] rounded-xl text-stone-900 focus:outline-hidden focus:border-[#1276C8]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-mono text-stone-600 uppercase mb-1">
                        Your Email *
                      </label>
                      <input
                        type="email"
                        required
                        disabled={isSubmittingProposal}
                        placeholder="collector@example.com"
                        value={collectorEmail}
                        onChange={(e) => setCollectorEmail(e.target.value)}
                        className="w-full px-3 py-2 text-xs font-serif bg-white border border-[#E8E2D5] rounded-xl text-stone-900 focus:outline-hidden focus:border-[#1276C8]"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-mono text-stone-600 uppercase mb-1">
                      Bookmarks or Ephemera You Are Offering in Exchange *
                    </label>
                    <textarea
                      rows={4}
                      required
                      disabled={isSubmittingProposal}
                      placeholder="Describe the bookstore bookmarks, duplicates, or photos you have available for swap (e.g. City Lights 1980s bookmark, Strand 1970s flyer)..."
                      value={offeredItemsText}
                      onChange={(e) => setOfferedItemsText(e.target.value)}
                      className="w-full px-3 py-2 text-xs font-serif bg-white border border-[#E8E2D5] rounded-xl text-stone-900 focus:outline-hidden focus:border-[#1276C8] leading-relaxed"
                    />
                  </div>

                  <TradeImageUploader
                    images={offeredImages}
                    onChange={setOfferedImages}
                    disabled={isSubmittingProposal}
                  />

                  <div className="flex items-center justify-end gap-3 pt-3 border-t border-dashed border-[#DFD5C3]">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={isSubmittingProposal}
                      onClick={() => setIsProposalModalOpen(false)}
                      className="border-[#E8E2D5] cursor-pointer"
                    >
                      Cancel
                    </Button>
                    <Button
                      type="submit"
                      size="sm"
                      disabled={isSubmittingProposal}
                      className="riso-mottle riso-pill text-white font-serif gap-1.5 cursor-pointer disabled:opacity-50 px-5"
                      style={{ backgroundColor: "#F22C85" }}
                    >
                      {isSubmittingProposal ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin text-amber-200" />
                          <span>Sending Proposal...</span>
                        </>
                      ) : (
                        <>
                          <Send className="w-3.5 h-3.5" />
                          <span>Send Trade Proposal</span>
                        </>
                      )}
                    </Button>
                  </div>
                </form>
              )}
            </div>
          </div>
        )}

        {/* 7. Bookstore Bookmark Inspector Modal with 3D Flip */}
        <AnimatePresence>
          {inspectingBookmark && (
            <div
              className="fixed inset-0 z-50 overflow-y-auto bg-stone-950/80 backdrop-blur-md p-2 sm:p-6 lg:p-8 flex items-start sm:items-center justify-center min-h-screen animate-in fade-in duration-200"
              onClick={(e) => {
                if (e.target === e.currentTarget) setInspectingBookmark(null);
              }}
            >
              <motion.div
                initial={{ opacity: 0, scale: 0.95, y: 15 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95, y: 15 }}
                transition={{ duration: 0.25, ease: "easeOut" }}
                className="w-full max-w-5xl my-auto py-4"
              >
                <BookmarkInspector
                  bookmark={inspectingBookmark}
                  onClose={() => setInspectingBookmark(null)}
                  tradeAction={renderInspectorTradeAction(
                    inspectingBookmark.id,
                    inspectingBookmark.title,
                    inspectingBookmark.tradeQuantity
                  )}
                  showTradeDetails={true}
                />
              </motion.div>
            </div>
          )}
        </AnimatePresence>

        {/* 8. Other Bookmark Inspector Modal */}
        <AnimatePresence>
          {inspectingOtherBookmark && (
            <div
              className="fixed inset-0 z-50 overflow-y-auto bg-stone-950/80 backdrop-blur-md p-4 flex items-center justify-center"
              onClick={() => setInspectingOtherBookmark(null)}
            >
              <div
                className="relative max-w-3xl w-full riso-paper-flecks border border-[#DFD5C3] rounded-3xl p-6 shadow-2xl flex flex-col items-center space-y-4 max-h-[90vh] overflow-y-auto"
                onClick={(e) => e.stopPropagation()}
              >
                <button
                  type="button"
                  aria-label="Close Other Bookmark Inspector"
                  onClick={() => setInspectingOtherBookmark(null)}
                  className="absolute top-4 right-4 p-2 rounded-full bg-white border border-[#E8E2D5] text-stone-600 hover:text-black cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>

                <div className="text-center space-y-2 pt-1">
                  <div className="flex flex-wrap items-center justify-center gap-1.5">
                    {getOtherBookmarkTags(inspectingOtherBookmark).map((t) => (
                      <span
                        key={t}
                        className="riso-mottle riso-pill inline-flex items-center gap-1 px-3 py-0.5 text-xs font-mono font-bold bg-[#EDE7F9] text-[#5B3899]"
                      >
                        <Tag className="w-3 h-3" />
                        <span>{t}</span>
                      </span>
                    ))}
                  </div>
                  <h3 className="font-serif font-black text-xl text-stone-900">
                    {inspectingOtherBookmark.title}
                  </h3>
                </div>

                {/* Image Container */}
                <div
                  onClick={() => setIsOtherZoomOpen(true)}
                  className="relative w-full max-h-[55vh] flex items-center justify-center p-4 cursor-zoom-in group select-none"
                >
                  <Image
                    src={
                      otherInspectSide === "back" && inspectingOtherBookmark.backImageUrl
                        ? inspectingOtherBookmark.backImageUrl
                        : inspectingOtherBookmark.frontImageUrl
                    }
                    alt={inspectingOtherBookmark.title}
                    width={500}
                    height={700}
                    unoptimized
                    className="max-h-[48vh] w-auto object-contain riso-bookmark-float group-hover:scale-[1.02] transition-transform"
                  />
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setIsOtherZoomOpen(true);
                    }}
                    aria-label="Zoom Specimen Fullscreen"
                    className="absolute top-2 right-2 p-2 rounded-full bg-black/65 hover:bg-black/90 text-white shadow-sm z-10 cursor-pointer flex items-center gap-1 text-xs font-serif"
                    title="Inspect in Fullscreen Zoom"
                  >
                    <ZoomIn className="w-3.5 h-3.5" />
                    <span className="text-[10px] font-mono pr-0.5">Zoom</span>
                  </button>
                </div>

                {/* Front / Back Toggle + Zoom */}
                <div className="flex flex-wrap items-center justify-center gap-2">
                  {inspectingOtherBookmark.backImageUrl && (
                    <div className="inline-flex rounded-full border border-[#E8E2D5] p-1 bg-white">
                      <button
                        type="button"
                        onClick={() => setOtherInspectSide("front")}
                        className={`px-3 py-1 rounded-full text-xs font-mono font-bold cursor-pointer transition-colors ${
                          otherInspectSide === "front"
                            ? "bg-[#18181B] text-white"
                            : "text-stone-600 hover:text-stone-900"
                        }`}
                      >
                        Front View
                      </button>
                      <button
                        type="button"
                        onClick={() => setOtherInspectSide("back")}
                        className={`px-3 py-1 rounded-full text-xs font-mono font-bold cursor-pointer transition-colors ${
                          otherInspectSide === "back"
                            ? "bg-[#18181B] text-white"
                            : "text-stone-600 hover:text-stone-900"
                        }`}
                      >
                        Back View
                      </button>
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() => setIsOtherZoomOpen(true)}
                    className="px-3.5 py-1.5 rounded-full border border-[#E8E2D5] bg-white hover:bg-blue-50 text-[#1276C8] text-xs font-serif font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <ZoomIn className="w-3.5 h-3.5" />
                    <span>Zoom Specimen</span>
                  </button>
                </div>

                {/* Curator Notes */}
                {inspectingOtherBookmark.notes && (
                  <div className="w-full max-w-xl bg-amber-50/90 border border-amber-200/90 rounded-2xl p-4 text-left space-y-1.5">
                    <div className="flex items-center gap-1.5 text-amber-900 font-serif font-bold text-xs">
                      <Sparkles className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                      <span>Curator Notes &amp; Provenance</span>
                    </div>
                    <p className="font-serif text-xs text-stone-800 leading-relaxed whitespace-pre-wrap">
                      {inspectingOtherBookmark.notes}
                    </p>
                  </div>
                )}

                {/* Duplicate Copy Condition & Extra Photos */}
                {(() => {
                  const extraPhotos = parseTradePhotos(inspectingOtherBookmark.tradePhotos);
                  const cond = inspectingOtherBookmark.tradeCondition?.trim() || "";
                  if (!cond && extraPhotos.length === 0) return null;
                  return (
                    <div
                      data-testid="other-bazaar-duplicate-details"
                      className="w-full max-w-xl bg-amber-50/90 border border-amber-200 rounded-2xl p-4 text-left space-y-2.5"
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
                                onClick={() => setZoomedOtherTradePhoto(url)}
                                className="relative w-16 h-20 rounded-lg overflow-hidden bg-white border border-amber-200 hover:border-[#1276C8] cursor-pointer"
                              >
                                <Image
                                  src={url}
                                  alt={`${inspectingOtherBookmark.title} duplicate detail ${idx + 1}`}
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

                {/* Modal Swap Action */}
                <div className="pt-1 w-full max-w-sm">
                  {renderInspectorTradeAction(
                    inspectingOtherBookmark.id,
                    inspectingOtherBookmark.title,
                    inspectingOtherBookmark.tradeQuantity
                  )}
                </div>
              </div>
            </div>
          )}
        </AnimatePresence>

        {/* Fullscreen Pan & Zoom Lightbox for Other Bookmarks */}
        {inspectingOtherBookmark && (
          <BookmarkZoomLightbox
            isOpen={isOtherZoomOpen || Boolean(zoomedOtherTradePhoto)}
            onClose={() => {
              setIsOtherZoomOpen(false);
              setZoomedOtherTradePhoto(null);
            }}
            imageUrl={
              zoomedOtherTradePhoto ||
              (otherInspectSide === "back" && inspectingOtherBookmark.backImageUrl
                ? inspectingOtherBookmark.backImageUrl
                : inspectingOtherBookmark.frontImageUrl)
            }
            alt={
              zoomedOtherTradePhoto
                ? `${inspectingOtherBookmark.title} — Duplicate Photo`
                : inspectingOtherBookmark.title
            }
            title={
              zoomedOtherTradePhoto
                ? `${inspectingOtherBookmark.title} (Duplicate Photo)`
                : inspectingOtherBookmark.title
            }
            subtitle={getOtherBookmarkTags(inspectingOtherBookmark).join(" · ")}
            notes={
              zoomedOtherTradePhoto
                ? inspectingOtherBookmark.tradeCondition || undefined
                : inspectingOtherBookmark.notes
            }
            flipSide={
              zoomedOtherTradePhoto
                ? undefined
                : {
                    current: otherInspectSide === "back" ? "back" : "front",
                    onToggle: () =>
                      setOtherInspectSide((prev) => (prev === "front" ? "back" : "front")),
                    hasBack: Boolean(inspectingOtherBookmark.backImageUrl),
                  }
            }
          />
        )}

        {/* Curator Quick Edit Modal for Bookstore Duplicate Details */}
        <EditTradeDetailsModal
          isOpen={Boolean(editingBookstoreTradeItem)}
          onClose={() => setEditingBookstoreTradeItem(null)}
          item={editingBookstoreTradeItem}
          endpointType="bookmarks"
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

        {/* Curator Quick Edit Modal for Other Bookmark Duplicate Details */}
        <EditTradeDetailsModal
          isOpen={Boolean(editingOtherTradeItem)}
          onClose={() => setEditingOtherTradeItem(null)}
          item={editingOtherTradeItem}
          endpointType="other-bookmarks"
          onSuccess={(updated) => {
            setOtherBookmarks((prev) =>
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
            setInspectingOtherBookmark((prev) =>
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
      </main>

      {/* Floating Curator Toolbar in Edit Mode */}
      {isEditing && (
        <CuratorPageToolbar
          pageName="Bookmark Bazaar"
          hasUnsavedChanges={hasUnsavedChanges}
          onSave={handleSave}
        />
      )}

      <Footer />
    </div>
  );
}
