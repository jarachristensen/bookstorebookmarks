"use client";

import React, { useState, useEffect } from "react";
import Image from "next/image";
import Link from "next/link";
import { BookmarkWithDetails, BookstoreWithDetails } from "@/lib/db/queries";
import { TradeProposal, NonBookstoreBookmark, ContactMessage } from "@/db/schema";
import { Badge } from "@/components/ui/Badge";
import {
  Search,
  Edit,
  Trash2,
  ExternalLink,
  Sparkles,
  MapPin,
  Bookmark as BookmarkIcon,
  Building2,
  Plus,
  Navigation,
  Newspaper,
  Calendar,
  Save,
  CheckCircle,
  X,
  Loader2,
  ArrowLeftRight,
  Mail,
  Check,
  Clock,
  Inbox,
  AlertCircle,
  Tag,
  Upload,
  Layers,
  Sliders,
  Camera,
  ZoomIn,
  RefreshCw,
  Printer,
  MessageSquare,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { OtherBookmarksBulkUploaderModal } from "@/components/admin/OtherBookmarksBulkUploaderModal";
import { TagManagerModal } from "@/components/admin/TagManagerModal";
import { formatBookstoreLocation, normalizeStoreType } from "@/lib/utils/store-type";
import { EditOtherBookmarkModal } from "@/components/admin/EditOtherBookmarkModal";
import { ImageDropzone } from "@/components/admin/ImageDropzone";
import { BookmarkZoomLightbox } from "@/components/exhibit/BookmarkZoomLightbox";
import { UploadStorefrontModal } from "@/components/admin/UploadStorefrontModal";



export interface AdminTableClientProps {
  initialBookmarks: BookmarkWithDetails[];
  initialBookstores: BookstoreWithDetails[];
  initialTradeProposals?: TradeProposal[];
  initialOtherBookmarks?: NonBookstoreBookmark[];
  initialOtherBookmarkTags?: string[];
  initialContactMessages?: ContactMessage[];
}

export function AdminTableClient({
  initialBookmarks = [],
  initialBookstores = [],
  initialTradeProposals = [],
  initialOtherBookmarks = [],
  initialOtherBookmarkTags = [],
  initialContactMessages = [],
}: AdminTableClientProps) {
  const [activeTab, setActiveTab] = useState<
    "bookmarks" | "bookstores" | "other" | "trades" | "messages"
  >("bookmarks");
  const [bookmarks, setBookmarks] = useState(() =>
    [...initialBookmarks].sort((a, b) => {
      const timeA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
      const timeB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
      return timeB - timeA;
    })
  );

  useEffect(() => {
    setBookmarks(
      [...initialBookmarks].sort((a, b) => {
        const timeA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
        const timeB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
        return timeB - timeA;
      })
    );
  }, [initialBookmarks]);
  const [bookstores, setBookstores] = useState(initialBookstores);
  const [otherBookmarks, setOtherBookmarks] = useState<NonBookstoreBookmark[]>(
    initialOtherBookmarks
  );
  const [otherBookmarkTags, setOtherBookmarkTags] = useState<string[]>(
    initialOtherBookmarkTags && initialOtherBookmarkTags.length > 0
      ? initialOtherBookmarkTags
      : ["Libraries", "Publishers", "Authors", "Art & Illustration", "Vintage Advertising"]
  );
  const [tradeProposals, setTradeProposals] = useState<TradeProposal[]>(
    initialTradeProposals
  );
  const [contactMessages, setContactMessages] = useState<ContactMessage[]>(
    initialContactMessages
  );
  const unreadMessagesCount = contactMessages.filter((m) => !m.isRead).length;

  const handleToggleMessageRead = async (msg: ContactMessage) => {
    try {
      const res = await fetch(`/api/contact/${msg.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isRead: !msg.isRead }),
      });
      if (res.ok) {
        setContactMessages((prev) =>
          prev.map((m) => (m.id === msg.id ? { ...m, isRead: !msg.isRead } : m))
        );
      }
    } catch (err) {
      console.error("Failed to update message status:", err);
    }
  };

  const handleDeleteMessage = async (id: string) => {
    if (!confirm("Delete this contact message permanently?")) return;
    try {
      const res = await fetch(`/api/contact/${id}`, { method: "DELETE" });
      if (res.ok) {
        setContactMessages((prev) => prev.filter((m) => m.id !== id));
      }
    } catch (err) {
      console.error("Failed to delete contact message:", err);
    }
  };
  const [search, setSearch] = useState("");
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [updatingTradeId, setUpdatingTradeId] = useState<string | null>(null);
  const [tradeSuccessMsg, setTradeSuccessMsg] = useState("");
  const [tradeErrorMsg, setTradeErrorMsg] = useState("");
  const [selectedTradeZoomImage, setSelectedTradeZoomImage] = useState<string | null>(null);
  const [selectedTradeCollector, setSelectedTradeCollector] = useState<string>("");

  const [isBulkEditing, setIsBulkEditing] = useState(false);
  const [bulkEdits, setBulkEdits] = useState<
    Record<string, { title: string; dimensions: string }>
  >({});
  const [isSavingBulk, setIsSavingBulk] = useState(false);
  const [bulkSuccessMsg, setBulkSuccessMsg] = useState("");
  const [bulkErrorMsg, setBulkErrorMsg] = useState("");

  // Bulk Edit States for Other Bookmarks
  const [isOtherBulkEditing, setIsOtherBulkEditing] = useState(false);
  const [otherBulkEdits, setOtherBulkEdits] = useState<
    Record<string, { title: string; category: string; tags: string[]; tradeQuantity: number }>
  >({});
  const [isSavingOtherBulk, setIsSavingOtherBulk] = useState(false);
  const [otherBulkSuccessMsg, setOtherBulkSuccessMsg] = useState("");
  const [otherBulkErrorMsg, setOtherBulkErrorMsg] = useState("");


  // Other Bookmarks Modal States
  const [isBulkImageUploaderOpen, setIsBulkImageUploaderOpen] = useState(false);
  const [isTagManagerOpen, setIsTagManagerOpen] = useState(false);
  const [editingOtherBookmark, setEditingOtherBookmark] =
    useState<NonBookstoreBookmark | null>(null);
  const [isAddingOther, setIsAddingOther] = useState(false);
  const [newOtherTitle, setNewOtherTitle] = useState("");
  const [newOtherCategory, setNewOtherCategory] = useState("Libraries");
  const [newOtherTags, setNewOtherTags] = useState<string[]>(["Libraries"]);
  const [newOtherFrontImage, setNewOtherFrontImage] = useState("");
  const [newOtherBackImage, setNewOtherBackImage] = useState("");
  const [newOtherQuantity, setNewOtherQuantity] = useState(1);
  const [isSubmittingOther, setIsSubmittingOther] = useState(false);

  const router = useRouter();

  const pendingTradesCount = tradeProposals.filter(
    (t) => t.status === "pending"
  ).length;

  // Storefronts Sync & Upload State
  const [isSyncingStorefronts, setIsSyncingStorefronts] = useState(false);
  const [isUploadStorefrontModalOpen, setIsUploadStorefrontModalOpen] = useState(false);
  const [storefrontSyncMsg, setStorefrontSyncMsg] = useState("");
  const [storefrontSyncError, setStorefrontSyncError] = useState("");

  const handleSyncStorefronts = async () => {
    setIsSyncingStorefronts(true);
    setStorefrontSyncMsg("");
    setStorefrontSyncError("");
    try {
      const res = await fetch("/api/storefronts/sync", { method: "POST" });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Failed to scan storefronts");
      }

      const createdCount = data.newBookstoresCreated?.length || 0;
      const linkedCount = data.mediaLinkedToExistingStores?.length || 0;
      const total = data.totalFiles || 0;

      let msg = `Scanned ${total} storefront files.`;
      if (createdCount > 0 || linkedCount > 0) {
        msg += ` ${createdCount} new bookstore(s) registered, ${linkedCount} photo(s) linked to existing stores.`;
      } else {
        msg += ` All ${total} storefronts are up-to-date and synced.`;
      }

      setStorefrontSyncMsg(msg);

      // Re-fetch bookstores so table immediately updates
      const bsRes = await fetch("/api/bookstores");
      if (bsRes.ok) {
        const bsData = await bsRes.json();
        if (Array.isArray(bsData)) {
          setBookstores(bsData);
        }
      }
      router.refresh();
    } catch (err: any) {
      setStorefrontSyncError(err.message || "Failed to scan storefront images.");
    } finally {
      setIsSyncingStorefronts(false);
    }
  };

  const handleAcceptTrade = async (proposal: TradeProposal) => {
    let qtyMap = new Map<string, number>();
    try {
      const items = JSON.parse(proposal.requestedBookmarksSnapshot || "[]");
      if (Array.isArray(items)) {
        items.forEach((item: any) => {
          if (item.id) qtyMap.set(item.id, Number(item.quantity) || 1);
        });
      }
    } catch {}

    const totalCopies = Array.from(qtyMap.values()).reduce((sum, q) => sum + q, 0) || 1;

    if (
      !confirm(
        `Accept this trade from ${proposal.collectorName}? This will automatically deduct the requested copies (${totalCopies} total) from duplicate inventory.`
      )
    ) {
      return;
    }

    setUpdatingTradeId(proposal.id);
    setTradeSuccessMsg("");
    setTradeErrorMsg("");

    try {
      const res = await fetch(`/api/trades/${proposal.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "accepted" }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to accept trade proposal.");
      }

      // Parse requested bookmark IDs to update local state immediately
      let reqIds: string[] = [];
      try {
        reqIds = JSON.parse(proposal.requestedBookmarkIds);
      } catch {}

      // Decrement inventory in local bookmarks state
      setBookmarks((prev) =>
        prev.map((bm) => {
          if (reqIds.includes(bm.id)) {
            const deductQty = qtyMap.get(bm.id) || 1;
            return {
              ...bm,
              tradeQuantity: Math.max(0, (bm.tradeQuantity || 0) - deductQty),
            };
          }
          return bm;
        })
      );

      // Decrement inventory in local otherBookmarks state as well
      setOtherBookmarks((prev) =>
        prev.map((obm) => {
          if (reqIds.includes(obm.id)) {
            const deductQty = qtyMap.get(obm.id) || 1;
            return {
              ...obm,
              tradeQuantity: Math.max(0, (obm.tradeQuantity || 0) - deductQty),
            };
          }
          return obm;
        })
      );

      // Update local tradeProposals state
      setTradeProposals((prev) =>
        prev.map((t) =>
          t.id === proposal.id ? { ...t, status: "accepted" } : t
        )
      );

      setTradeSuccessMsg(
        `Trade accepted! ${totalCopies} duplicate ${
          totalCopies === 1 ? "copy was" : "copies were"
        } deducted for ${reqIds.length} requested bookmark${
          reqIds.length === 1 ? "" : "s"
        }.`
      );
      router.refresh();

      setTimeout(() => setTradeSuccessMsg(""), 6000);
    } catch (err: any) {
      console.error("Accept trade error:", err);
      setTradeErrorMsg(err.message || "Failed to accept trade.");
    } finally {
      setUpdatingTradeId(null);
    }
  };

  const handleDeclineTrade = async (proposal: TradeProposal) => {
    if (
      !confirm(`Decline trade proposal from ${proposal.collectorName}?`)
    ) {
      return;
    }

    setUpdatingTradeId(proposal.id);
    try {
      const res = await fetch(`/api/trades/${proposal.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "declined" }),
      });

      if (!res.ok) throw new Error("Failed to decline proposal.");

      setTradeProposals((prev) =>
        prev.map((t) =>
          t.id === proposal.id ? { ...t, status: "declined" } : t
        )
      );
      router.refresh();
    } catch (err: any) {
      alert(err.message || "Error declining proposal");
    } finally {
      setUpdatingTradeId(null);
    }
  };

  const handleDeleteTrade = async (id: string) => {
    if (!confirm("Are you sure you want to delete this trade proposal?")) return;

    setUpdatingTradeId(id);
    try {
      const res = await fetch(`/api/trades/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Failed to delete proposal.");

      setTradeProposals((prev) => prev.filter((t) => t.id !== id));
      router.refresh();
    } catch (err: any) {
      alert(err.message || "Error deleting proposal");
    } finally {
      setUpdatingTradeId(null);
    }
  };

  const handleStartBulkEdit = () => {
    const initialValues: Record<string, { title: string; dimensions: string }> =
      {};
    bookmarks.forEach((b) => {
      initialValues[b.id] = {
        title: b.title,
        dimensions: b.dimensions,
      };
    });
    setBulkEdits(initialValues);
    setIsBulkEditing(true);
    setBulkSuccessMsg("");
    setBulkErrorMsg("");
  };

  const handleCancelBulkEdit = () => {
    setIsBulkEditing(false);
    setBulkEdits({});
    setBulkErrorMsg("");
  };

  const handleBulkTitleChange = (id: string, newTitle: string) => {
    setBulkEdits((prev) => ({
      ...prev,
      [id]: {
        title: newTitle,
        dimensions:
          prev[id]?.dimensions ??
          bookmarks.find((b) => b.id === id)?.dimensions ??
          "",
      },
    }));
  };

  const handleBulkDimensionsChange = (id: string, newDims: string) => {
    setBulkEdits((prev) => ({
      ...prev,
      [id]: {
        title:
          prev[id]?.title ??
          bookmarks.find((b) => b.id === id)?.title ??
          "",
        dimensions: newDims,
      },
    }));
  };

  const modifiedItems = Object.entries(bulkEdits).filter(([id, values]) => {
    const original = bookmarks.find((b) => b.id === id);
    if (!original) return false;
    return (
      values.title !== original.title || values.dimensions !== original.dimensions
    );
  });
  const modifiedCount = modifiedItems.length;

  const handleSaveBulkEdits = async () => {
    if (modifiedCount === 0) {
      setIsBulkEditing(false);
      return;
    }

    setIsSavingBulk(true);
    setBulkErrorMsg("");
    setBulkSuccessMsg("");

    try {
      const updates = modifiedItems.map(([id, values]) => ({
        id,
        title: values.title,
        dimensions: values.dimensions,
      }));

      const res = await fetch("/api/bookmarks/bulk", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ updates }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to update bookmarks in bulk");
      }

      setBookmarks((prev) =>
        prev.map((b) => {
          if (bulkEdits[b.id]) {
            return {
              ...b,
              title: bulkEdits[b.id].title,
              dimensions: bulkEdits[b.id].dimensions,
            };
          }
          return b;
        })
      );

      setIsBulkEditing(false);
      setBulkEdits({});
      setBulkSuccessMsg(
        `Successfully updated ${updates.length} bookmark${
          updates.length === 1 ? "" : "s"
        }.`
      );
      router.refresh();

      setTimeout(() => {
        setBulkSuccessMsg("");
      }, 5000);
    } catch (err: any) {
      console.error("Bulk save error:", err);
      setBulkErrorMsg(err.message || "Failed to save bulk changes.");
    } finally {
      setIsSavingBulk(false);
    }
  };

  // Other Bookmarks Bulk Editing Actions
  const handleStartOtherBulkEdit = () => {
    const initial: Record<
      string,
      { title: string; category: string; tags: string[]; tradeQuantity: number }
    > = {};
    otherBookmarks.forEach((obm) => {
      let parsedTags: string[] = [];
      if (obm.tags) {
        try {
          const p = JSON.parse(obm.tags);
          if (Array.isArray(p) && p.length > 0) parsedTags = p;
        } catch {}
      }
      if (parsedTags.length === 0) parsedTags = [obm.category || "General Ephemera"];
      initial[obm.id] = {
        title: obm.title,
        category: obm.category || parsedTags[0] || "General Ephemera",
        tags: parsedTags,
        tradeQuantity: obm.tradeQuantity ?? 1,
      };
    });
    setOtherBulkEdits(initial);
    setIsOtherBulkEditing(true);
    setOtherBulkErrorMsg("");
    setOtherBulkSuccessMsg("");
  };

  const handleCancelOtherBulkEdit = () => {
    setIsOtherBulkEditing(false);
    setOtherBulkEdits({});
    setOtherBulkErrorMsg("");
  };

  const handleOtherBulkTitleChange = (id: string, newTitle: string) => {
    setOtherBulkEdits((prev) => ({
      ...prev,
      [id]: {
        ...(prev[id] || {
          title: "",
          category: "General Ephemera",
          tags: ["General Ephemera"],
          tradeQuantity: 1,
        }),
        title: newTitle,
      },
    }));
  };

  const handleOtherBulkQuantityChange = (id: string, newQty: number) => {
    setOtherBulkEdits((prev) => ({
      ...prev,
      [id]: {
        ...(prev[id] || {
          title: "",
          category: "General Ephemera",
          tags: ["General Ephemera"],
          tradeQuantity: 1,
        }),
        tradeQuantity: Math.max(0, newQty),
      },
    }));
  };

  const handleOtherBulkTagToggle = (id: string, tag: string) => {
    setOtherBulkEdits((prev) => {
      const current = prev[id] || {
        title: "",
        category: "General Ephemera",
        tags: ["General Ephemera"],
        tradeQuantity: 1,
      };
      const existingTags = current.tags || [];
      const updatedTags = existingTags.includes(tag)
        ? existingTags.filter((t) => t !== tag)
        : [...existingTags, tag];
      const finalTags = updatedTags.length > 0 ? updatedTags : [tag];
      return {
        ...prev,
        [id]: {
          ...current,
          tags: finalTags,
          category: finalTags[0] || "General Ephemera",
        },
      };
    });
  };

  const modifiedOtherItems = Object.entries(otherBulkEdits).filter(([id, values]) => {
    const original = otherBookmarks.find((b) => b.id === id);
    if (!original) return false;
    let originalTags: string[] = [];
    if (original.tags) {
      try {
        const p = JSON.parse(original.tags);
        if (Array.isArray(p)) originalTags = p;
      } catch {}
    }
    if (originalTags.length === 0) originalTags = [original.category || "General Ephemera"];
    const tagsChanged =
      JSON.stringify([...values.tags].sort()) !== JSON.stringify([...originalTags].sort());
    return (
      values.title !== original.title ||
      values.tradeQuantity !== (original.tradeQuantity ?? 1) ||
      tagsChanged
    );
  });
  const modifiedOtherCount = modifiedOtherItems.length;

  const handleSaveOtherBulkEdits = async () => {
    if (modifiedOtherCount === 0) {
      setIsOtherBulkEditing(false);
      return;
    }

    setIsSavingOtherBulk(true);
    setOtherBulkErrorMsg("");
    setOtherBulkSuccessMsg("");

    try {
      const updates = modifiedOtherItems.map(([id, values]) => ({
        id,
        title: values.title,
        tags: values.tags,
        category: values.category,
        tradeQuantity: values.tradeQuantity,
      }));

      const res = await fetch("/api/other-bookmarks/bulk", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ updates }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to update other bookmarks in bulk");
      }

      setOtherBookmarks((prev) =>
        prev.map((b) => {
          if (otherBulkEdits[b.id]) {
            const ed = otherBulkEdits[b.id];
            return {
              ...b,
              title: ed.title,
              category: ed.category,
              tags: JSON.stringify(ed.tags),
              tradeQuantity: ed.tradeQuantity,
            };
          }
          return b;
        })
      );

      setIsOtherBulkEditing(false);
      setOtherBulkEdits({});
      setOtherBulkSuccessMsg(
        `Successfully updated ${updates.length} bookmark${
          updates.length === 1 ? "" : "s"
        }.`
      );
      router.refresh();

      setTimeout(() => {
        setOtherBulkSuccessMsg("");
      }, 5000);
    } catch (err: any) {
      console.error("Bulk save error:", err);
      setOtherBulkErrorMsg(err.message || "Failed to save bulk changes.");
    } finally {
      setIsSavingOtherBulk(false);
    }
  };

  // Other Bookmarks Actions

  const handleCreateOtherBookmark = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newOtherTitle.trim() || !newOtherFrontImage.trim()) {
      alert("Title and Front Image URL are required.");
      return;
    }

    setIsSubmittingOther(true);
    try {
      const selectedTags = newOtherTags.length > 0 ? newOtherTags : ["General Ephemera"];
      const primaryCategory = selectedTags[0] || "General Ephemera";

      const res = await fetch("/api/other-bookmarks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: newOtherTitle.trim(),
          category: primaryCategory,
          tags: selectedTags,
          frontImageUrl: newOtherFrontImage.trim(),
          backImageUrl: newOtherBackImage.trim() || null,
          tradeQuantity: Number(newOtherQuantity) || 1,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to create bookmark");

      const newItem: NonBookstoreBookmark = {
        id: data.id,
        title: newOtherTitle.trim(),
        category: primaryCategory,
        tags: JSON.stringify(selectedTags),
        frontImageUrl: newOtherFrontImage.trim(),
        backImageUrl: newOtherBackImage.trim() || null,
        tradeQuantity: Number(newOtherQuantity) || 1,
        tradeCondition: null,
        tradePhotos: null,
        dimensions: '2" × 7"',
        material: "Printed Cardstock",
        condition: "Collectible",
        notes: null,
        displayOrder: otherBookmarks.length,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      setOtherBookmarks((prev) => [newItem, ...prev]);
      setIsAddingOther(false);
      setNewOtherTitle("");
      setNewOtherFrontImage("");
      setNewOtherBackImage("");
      setNewOtherQuantity(1);
      setNewOtherTags(["Libraries"]);
      router.refresh();
    } catch (err: any) {
      alert(err.message || "Error creating bookmark");
    } finally {
      setIsSubmittingOther(false);
    }
  };

  const handleDeleteOtherBookmark = async (id: string, title: string) => {
    if (!confirm(`Delete other bookmark "${title}"? This cannot be undone.`)) {
      return;
    }

    setDeletingId(id);
    try {
      const res = await fetch(`/api/other-bookmarks/${id}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Delete failed");
      setOtherBookmarks((prev) => prev.filter((b) => b.id !== id));
      router.refresh();
    } catch {
      alert("Failed to delete bookmark.");
    } finally {
      setDeletingId(null);
    }
  };

  const handleUpdateOtherQuantity = async (id: string, newQty: number) => {
    const clamped = Math.max(0, newQty);
    setOtherBookmarks((prev) =>
      prev.map((b) => (b.id === id ? { ...b, tradeQuantity: clamped } : b))
    );

    try {
      await fetch(`/api/other-bookmarks/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tradeQuantity: clamped }),
      });
      router.refresh();
    } catch (err) {
      console.error("Failed to update trade quantity:", err);
    }
  };

  const filteredBookmarks = bookmarks.filter((b) => {
    const q = search.toLowerCase();
    const currentTitle =
      isBulkEditing && bulkEdits[b.id] ? bulkEdits[b.id].title : b.title;
    return (
      (currentTitle && currentTitle.toLowerCase().includes(q)) ||
      (b.bookstore?.name && b.bookstore.name.toLowerCase().includes(q)) ||
      (b.bookstore?.city && b.bookstore.city.toLowerCase().includes(q))
    );
  });

  const filteredBookstores = bookstores.filter((s) => {
    // The flagship and 1st location are the same place; filter out redundant 1st location branch records
    if (s.flagshipId) {
      if (s.branchLabel && /1st\s*location|first\s*location|original\s*location|flagship/i.test(s.branchLabel)) {
        return false;
      }
      if (/1st\s*location|first\s*location|original\s*location/i.test(s.name)) {
        return false;
      }
      if (s.id.includes("1st-location")) {
        return false;
      }
    }
    const q = search.toLowerCase();
    return (
      (s.name && s.name.toLowerCase().includes(q)) ||
      (s.city && s.city.toLowerCase().includes(q)) ||
      (s.historicalBlurb && s.historicalBlurb.toLowerCase().includes(q))
    );
  });

  const filteredOtherBookmarks = otherBookmarks.filter((b) => {
    const q = search.toLowerCase();
    return (
      (b.title && b.title.toLowerCase().includes(q)) ||
      (b.category && b.category.toLowerCase().includes(q))
    );
  });

  const filteredTrades = tradeProposals.filter((t) => {
    const q = search.toLowerCase();
    return (
      (t.collectorName && t.collectorName.toLowerCase().includes(q)) ||
      (t.collectorEmail && t.collectorEmail.toLowerCase().includes(q)) ||
      (t.offeredItems && t.offeredItems.toLowerCase().includes(q)) ||
      (t.status && t.status.toLowerCase().includes(q))
    );
  });

  const handleDeleteBookmark = async (id: string, title: string) => {
    if (
      !confirm(
        `Are you sure you want to delete bookmark "${title}"? This cannot be undone.`
      )
    ) {
      return;
    }

    setDeletingId(id);
    try {
      const res = await fetch(`/api/bookmarks/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Delete failed");
      setBookmarks((prev) => prev.filter((b) => b.id !== id));
      router.refresh();
    } catch {
      alert("Failed to delete bookmark.");
    } finally {
      setDeletingId(null);
    }
  };

  const handleDeleteBookstore = async (id: string, name: string) => {
    if (
      !confirm(
        `Are you sure you want to delete bookstore "${name}"? This will also remove its associated bookmarks and media.`
      )
    ) {
      return;
    }

    setDeletingId(id);
    try {
      const res = await fetch(`/api/bookstores/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Delete failed");
      setBookstores((prev) => prev.filter((s) => s.id !== id));
      setBookmarks((prev) => prev.filter((b) => b.bookstoreId !== id));
      router.refresh();
    } catch {
      alert("Failed to delete bookstore.");
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="bg-white border border-[#E8E2D5] rounded-2xl shadow-xs overflow-hidden space-y-4">
      {/* Top Segmented Tabs & Action Strip */}
      <div className="p-4 border-b border-[#E8E2D5] bg-[#FAF8F5]/80 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        {/* Tab switchers */}
        <div className="inline-flex rounded-lg border border-[#E8E2D5] p-0.5 bg-[#FAF8F5] text-xs font-serif overflow-x-auto max-w-full">
          <button
            type="button"
            onClick={() => setActiveTab("bookmarks")}
            className={`px-3.5 py-1.5 rounded-md flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap ${
              activeTab === "bookmarks"
                ? "bg-white text-[#F43F7A] font-bold shadow-xs border border-[#E8E2D5]"
                : "text-stone-500 hover:text-stone-900"
            }`}
          >
            <BookmarkIcon className="w-3.5 h-3.5 text-[#F43F7A]" />
            <span>Bookstore Bookmarks ({bookmarks.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("other")}
            className={`px-3.5 py-1.5 rounded-md flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap ${
              activeTab === "other"
                ? "bg-white text-purple-600 font-bold shadow-xs border border-[#E8E2D5]"
                : "text-stone-500 hover:text-stone-900"
            }`}
          >
            <Sparkles className="w-3.5 h-3.5 text-purple-600" />
            <span>Other Bookmarks ({otherBookmarks.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("bookstores")}
            className={`px-3.5 py-1.5 rounded-md flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap ${
              activeTab === "bookstores"
                ? "bg-white text-[#2563EB] font-bold shadow-xs border border-[#E8E2D5]"
                : "text-stone-500 hover:text-stone-900"
            }`}
          >
            <Building2 className="w-3.5 h-3.5 text-[#2563EB]" />
            <span>Bookstores &amp; Dossiers ({bookstores.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("trades")}
            className={`px-3.5 py-1.5 rounded-md flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap ${
              activeTab === "trades"
                ? "bg-white text-stone-900 font-bold shadow-xs border border-[#E8E2D5]"
                : "text-stone-500 hover:text-stone-900"
            }`}
          >
            <ArrowLeftRight className="w-3.5 h-3.5 text-[#F59E0B]" />
            <span>Trade Proposals ({tradeProposals.length})</span>
            {pendingTradesCount > 0 && (
              <span className="px-1.5 py-0.2 rounded-full text-[9px] font-mono font-bold bg-amber-500 text-white animate-pulse">
                {pendingTradesCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("messages")}
            className={`px-3.5 py-1.5 rounded-md flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap ${
              activeTab === "messages"
                ? "bg-white text-stone-900 font-bold shadow-xs border border-[#E8E2D5]"
                : "text-stone-500 hover:text-stone-900"
            }`}
          >
            <MessageSquare className="w-3.5 h-3.5 text-[#F43F7A]" />
            <span>Messages ({contactMessages.length})</span>
            {unreadMessagesCount > 0 && (
              <span className="px-1.5 py-0.2 rounded-full text-[9px] font-mono font-bold bg-[#F43F7A] text-white">
                {unreadMessagesCount}
              </span>
            )}
          </button>
        </div>

        {/* Right side controls */}
        <div className="flex items-center gap-2.5 w-full sm:w-auto">
          {activeTab === "other" && (
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setIsTagManagerOpen(true)}
                className="text-xs font-serif flex items-center gap-1.5 bg-white border-stone-300 text-stone-700 hover:bg-stone-50 shadow-2xs cursor-pointer"
              >
                <Tag className="w-3.5 h-3.5 text-purple-600" />
                <span>Manage Tags ({otherBookmarkTags.length})</span>
              </Button>

              {!isOtherBulkEditing ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleStartOtherBulkEdit}
                  className="text-xs font-serif flex items-center gap-1.5 bg-white border-[#E8E2D5] text-stone-800 hover:text-purple-600 shrink-0 cursor-pointer shadow-2xs"
                >
                  <Edit className="w-3.5 h-3.5 text-purple-600" />
                  <span>Bulk Edit</span>
                </Button>
              ) : (
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleCancelOtherBulkEdit}
                    className="text-xs font-serif flex items-center gap-1.5 bg-white border-stone-300 text-stone-700 hover:bg-stone-100 cursor-pointer shadow-2xs"
                  >
                    <X className="w-3.5 h-3.5" />
                    <span>Cancel</span>
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    onClick={handleSaveOtherBulkEdits}
                    disabled={isSavingOtherBulk}
                    className="text-xs font-serif flex items-center gap-1.5 bg-purple-600 hover:bg-purple-700 text-white shadow-xs cursor-pointer"
                  >
                    {isSavingOtherBulk ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Save className="w-3.5 h-3.5" />
                    )}
                    <span>
                      Save {modifiedOtherCount > 0 ? `(${modifiedOtherCount})` : "Edits"}
                    </span>
                  </Button>
                </div>
              )}


              <Button
                type="button"
                size="sm"
                onClick={() => setIsAddingOther(true)}
                className="text-xs font-serif flex items-center gap-1.5 bg-purple-600 hover:bg-purple-700 text-white shadow-xs cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>+ Add Single</span>
              </Button>
            </div>
          )}

          {activeTab === "bookmarks" && (
            !isBulkEditing ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleStartBulkEdit}
                className="text-xs font-serif flex items-center gap-1.5 bg-white border-[#E8E2D5] text-stone-800 hover:text-[#F43F7A] shrink-0 cursor-pointer shadow-2xs"
              >
                <Edit className="w-3.5 h-3.5 text-[#F43F7A]" />
                <span>Bulk Edit</span>
              </Button>
            ) : (
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="oxblood"
                  size="sm"
                  onClick={handleSaveBulkEdits}
                  disabled={isSavingBulk || modifiedCount === 0}
                  className="text-xs font-serif flex items-center gap-1.5 bg-[#F43F7A] hover:bg-[#E11D48] text-white shrink-0 cursor-pointer shadow-xs disabled:opacity-50"
                >
                  {isSavingBulk ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-amber-200" />
                  ) : (
                    <Save className="w-3.5 h-3.5 text-amber-200" />
                  )}
                  <span>
                    {isSavingBulk
                      ? "Saving..."
                      : modifiedCount > 0
                      ? `Save (${modifiedCount})`
                      : "Save Changes"}
                  </span>
                </Button>

                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleCancelBulkEdit}
                  disabled={isSavingBulk}
                  className="text-xs font-serif flex items-center gap-1 bg-white border-stone-300 text-stone-600 hover:text-stone-900 shrink-0 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>Cancel</span>
                </Button>
              </div>
            )
          )}

          {activeTab === "bookstores" && (
            <div className="flex items-center gap-1.5 shrink-0">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setIsUploadStorefrontModalOpen(true)}
                className="text-xs font-serif flex items-center gap-1.5 bg-white border-[#E8E2D5] text-stone-800 hover:text-[#2563EB] shrink-0 cursor-pointer shadow-2xs"
                title="Upload a cutout storefront image and link to an existing or new bookstore"
              >
                <Upload className="w-3.5 h-3.5 text-[#2563EB]" />
                <span>Upload Storefront</span>
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleSyncStorefronts}
                disabled={isSyncingStorefronts}
                className="text-xs font-serif flex items-center gap-1.5 bg-white border-[#E8E2D5] text-stone-800 hover:text-[#2563EB] shrink-0 cursor-pointer shadow-2xs"
                title="Scan public/images/storefronts on disk for newly added photos and bookstores"
              >
                {isSyncingStorefronts ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-[#2563EB]" />
                ) : (
                  <RefreshCw className="w-3.5 h-3.5 text-[#2563EB]" />
                )}
                <span>{isSyncingStorefronts ? "Scanning..." : "Scan Storefronts"}</span>
              </Button>
            </div>
          )}

          <div className="relative w-full sm:max-w-xs">
            <Search className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder={
                activeTab === "bookmarks"
                  ? "Filter bookmarks..."
                  : activeTab === "other"
                  ? "Filter other bookmarks..."
                  : activeTab === "bookstores"
                  ? "Filter bookstores & cities..."
                  : "Filter proposals & collectors..."
              }
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9.5 pr-4 py-1.5 text-xs bg-white border border-[#E8E2D5] rounded-lg text-stone-900 focus:outline-none focus:ring-2 focus:ring-[#2563EB]/30 font-serif"
            />
          </div>
        </div>
      </div>

      {/* Storefront Sync Notifications Banner */}
      {storefrontSyncMsg && (
        <div className="px-4 py-2.5 bg-blue-50 border-b border-blue-200 text-blue-900 text-xs font-serif flex items-center justify-between shadow-2xs">
          <div className="flex items-center gap-2">
            <CheckCircle className="w-4 h-4 text-[#2563EB] shrink-0" />
            <span className="font-medium">{storefrontSyncMsg}</span>
          </div>
          <button
            type="button"
            onClick={() => setStorefrontSyncMsg("")}
            className="text-blue-500 hover:text-blue-800 p-0.5 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {storefrontSyncError && (
        <div className="px-4 py-2.5 bg-rose-50 border-b border-rose-200 text-rose-900 text-xs font-serif flex items-center justify-between shadow-2xs">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            <span className="font-medium">{storefrontSyncError}</span>
          </div>
          <button
            type="button"
            onClick={() => setStorefrontSyncError("")}
            className="text-rose-500 hover:text-rose-800 p-0.5 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Trade Actions Notifications Banner */}
      {tradeSuccessMsg && (
        <div className="px-4 py-2.5 bg-emerald-50 border-b border-emerald-200 text-emerald-900 text-xs font-serif flex items-center gap-2 shadow-2xs">
          <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />
          <span className="font-medium">{tradeSuccessMsg}</span>
        </div>
      )}

      {tradeErrorMsg && (
        <div className="px-4 py-2.5 bg-rose-50 border-b border-rose-200 text-rose-900 text-xs font-serif flex items-center gap-2 shadow-2xs">
          <X className="w-4 h-4 text-rose-600 shrink-0" />
          <span className="font-medium">{tradeErrorMsg}</span>
        </div>
      )}

      {/* Bulk Edit Notifications Banner */}
      {isBulkEditing && (
        <div className="px-4 py-2.5 bg-amber-50/90 border-b border-amber-200 text-amber-900 text-xs font-serif flex items-center justify-between shadow-2xs">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse shrink-0" />
            <span className="font-bold text-amber-950">Bulk Edit Mode:</span>
            <span>
              Edit bookmark names and measurements directly below, then click{" "}
              <strong>"Save Changes"</strong>.
            </span>
          </div>
          {modifiedCount > 0 && (
            <span className="font-mono font-bold text-[11px] bg-amber-200 text-amber-950 px-2 py-0.5 rounded border border-amber-300 shrink-0">
              {modifiedCount} modified
            </span>
          )}
        </div>
      )}

      {bulkSuccessMsg && (
        <div className="px-4 py-2.5 bg-emerald-50 border-b border-emerald-200 text-emerald-900 text-xs font-serif flex items-center gap-2">
          <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />
          <span className="font-medium">{bulkSuccessMsg}</span>
        </div>
      )}

      {bulkErrorMsg && (
        <div className="px-4 py-2.5 bg-rose-50 border-b border-rose-200 text-rose-900 text-xs font-serif flex items-center gap-2">
          <X className="w-4 h-4 text-rose-600 shrink-0" />
          <span className="font-medium">{bulkErrorMsg}</span>
        </div>
      )}

      {/* 1. BOOKMARKS TABLE */}
      {activeTab === "bookmarks" && (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#FAF8F5] border-b border-[#E8E2D5] font-mono uppercase text-stone-500 text-[11px]">
              <tr>
                <th className="py-3 px-4">Scan</th>
                <th className="py-3 px-4 min-w-[240px]">Bookmark Title</th>
                <th className="py-3 px-4">Historic Bookstore</th>
                <th className="py-3 px-4">Location</th>
                <th className="py-3 px-4">Trade Extras</th>
                <th className="py-3 px-4 min-w-[160px]">Physical Specs</th>
                <th className="py-3 px-4">Clippings</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E8E2D5]">
              {filteredBookmarks.length === 0 ? (
                <tr>
                  <td
                    colSpan={8}
                    className="py-8 text-center text-stone-500 font-serif italic"
                  >
                    No bookmarks match your search query.
                  </td>
                </tr>
              ) : (
                filteredBookmarks.map((b) => {
                  const isModified =
                    bulkEdits[b.id] &&
                    (bulkEdits[b.id].title !== b.title ||
                      bulkEdits[b.id].dimensions !== b.dimensions);

                  return (
                    <tr
                      key={b.id}
                      className={`transition-colors ${
                        isModified ? "bg-amber-50/50" : "hover:bg-[#FAF8F5]/60"
                      }`}
                    >
                      <td className="py-3 px-4">
                        <div className="relative w-9 h-20 rounded bg-[#FAF8F5] overflow-hidden border border-[#E8E2D5] shadow-2xs">
                          <Image
                            src={b.frontImageUrl}
                            alt={b.title}
                            fill
                            unoptimized
                            className="object-cover object-top"
                          />
                        </div>
                      </td>
                      <td className="py-3 px-4 font-medium text-stone-900">
                        {isBulkEditing ? (
                          <div className="space-y-1">
                            <input
                              type="text"
                              value={bulkEdits[b.id]?.title ?? b.title}
                              onChange={(e) =>
                                handleBulkTitleChange(b.id, e.target.value)
                              }
                              className="w-full px-2.5 py-1.5 text-xs font-serif font-bold text-stone-900 bg-white border border-[#2563EB]/40 focus:border-[#2563EB] focus:ring-1 focus:ring-[#2563EB] rounded-md outline-none shadow-2xs"
                              placeholder="Bookmark title..."
                            />
                            <span className="font-mono text-[10px] text-stone-400 block">
                              Accession: {b.accessionNo}
                            </span>
                          </div>
                        ) : (
                          <div className="space-y-0.5">
                            <div className="flex items-center gap-1.5">
                              <span className="font-serif font-bold">
                                {b.title}
                              </span>
                              {b.isFeatured && (
                                <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[9px] font-mono font-bold bg-[#F59E0B]/20 text-[#F59E0B] border border-[#F59E0B]/30">
                                  KEY
                                </span>
                              )}
                              {b.isBooksellerTicket && (
                                <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[9px] font-mono font-bold bg-[#2563EB]/15 text-[#2563EB] border border-[#2563EB]/30">
                                  TICKET
                                </span>
                              )}
                            </div>
                            <span className="font-mono text-[10px] text-stone-400 block">
                              Accession: {b.accessionNo}
                            </span>
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        {b.bookstore ? (
                          <Link
                            href={`/admin/bookstores/${b.bookstore.id}`}
                            className="text-[#2563EB] hover:underline font-serif font-medium"
                          >
                            {b.bookstore.name}
                          </Link>
                        ) : (
                          <span className="text-stone-400 italic">None</span>
                        )}
                      </td>
                      <td className="py-3 px-4 font-serif text-stone-600">
                        {b.bookstore ? (
                          <span>{formatBookstoreLocation(b.bookstore)}</span>
                        ) : (
                          "—"
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`font-mono font-bold text-xs px-2 py-0.5 rounded-full border ${
                            b.tradeQuantity > 0
                              ? "bg-amber-50 text-amber-800 border-amber-300"
                              : "bg-stone-50 text-stone-400 border-stone-200"
                          }`}
                        >
                          {b.tradeQuantity} in bazaar
                        </span>
                      </td>
                      <td className="py-3 px-4 font-serif text-stone-600">
                        {isBulkEditing ? (
                          <div className="space-y-1">
                            <input
                              type="text"
                              value={bulkEdits[b.id]?.dimensions ?? b.dimensions}
                              onChange={(e) =>
                                handleBulkDimensionsChange(b.id, e.target.value)
                              }
                              className="w-full px-2 py-1 text-xs font-mono text-stone-800 bg-white border border-[#2563EB]/40 focus:border-[#2563EB] focus:ring-1 focus:ring-[#2563EB] rounded-md outline-none shadow-2xs"
                              placeholder='e.g. 2.25" × 7.5"'
                            />
                            <span className="text-[10px] text-stone-400 block truncate">
                              {b.material}
                            </span>
                          </div>
                        ) : (
                          <div className="space-y-0.5">
                            <span className="font-mono text-[11px] block text-stone-700">
                              {b.dimensions}
                            </span>
                            <span className="text-[11px] text-stone-400 block truncate max-w-[140px]">
                              {b.material}
                            </span>
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <span className="font-mono text-[11px] text-stone-500">
                          {b.bookstore?.archivalMedia?.length || 0}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <Link
                            href={`/bookmarks/${b.id}`}
                            target="_blank"
                            className="p-1.5 rounded-md text-stone-400 hover:text-stone-700 hover:bg-stone-100"
                            title="View Public Exhibit"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                          </Link>
                          <Link
                            href={`/admin/edit/${b.id}`}
                            className="p-1.5 rounded-md text-stone-600 hover:text-[#F43F7A] hover:bg-[#F43F7A]/10"
                            title="Edit Bookmark Dossier"
                          >
                            <Edit className="w-3.5 h-3.5" />
                          </Link>
                          <button
                            onClick={() => handleDeleteBookmark(b.id, b.title)}
                            disabled={deletingId === b.id}
                            className="p-1.5 rounded-md text-stone-400 hover:text-rose-600 hover:bg-rose-50 disabled:opacity-50"
                            title="Delete Bookmark"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* 2. OTHER BOOKMARKS TAB */}
      {activeTab === "other" && (
        <div className="p-4 space-y-4">
          {/* Success / Error Banners for Other Bookmarks Bulk Edit */}
          {otherBulkSuccessMsg && (
            <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs font-serif text-emerald-900 flex items-center gap-2">
              <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{otherBulkSuccessMsg}</span>
            </div>
          )}
          {otherBulkErrorMsg && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs font-serif text-rose-900 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
              <span>{otherBulkErrorMsg}</span>
            </div>
          )}

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3 bg-purple-50/60 border border-purple-200 rounded-xl text-xs font-serif text-purple-950">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-purple-600 shrink-0" />
              <span>
                These bookmarks power your unlisted{" "}
                <Link
                  href="/otherbookmarks"
                  target="_blank"
                  className="font-bold underline text-purple-700 hover:text-purple-900"
                >
                  /otherbookmarks
                </Link>{" "}
                trading page. They are kept completely separate from the main bookstore archive.
              </span>
            </div>
            <Link
              href="/otherbookmarks"
              target="_blank"
              className="inline-flex items-center gap-1 font-bold text-purple-700 hover:underline shrink-0"
            >
              <span>Preview Live Page</span>
              <ExternalLink className="w-3 h-3" />
            </Link>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#FAF8F5] border-b border-[#E8E2D5] font-mono uppercase text-stone-500 text-[11px]">
                <tr>
                  <th className="py-3 px-4">Preview</th>
                  <th className="py-3 px-4 min-w-[240px]">Bookmark Title</th>
                  <th className="py-3 px-4">Tags</th>
                  <th className="py-3 px-4">Available Trade Copies</th>
                  <th className="py-3 px-4">Back Preview</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8E2D5]">
                {filteredOtherBookmarks.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="py-12 text-center text-stone-500 font-serif space-y-3"
                    >
                      <Layers className="w-8 h-8 text-stone-300 mx-auto" />
                      <p className="font-bold text-stone-700">
                        No Other Bookmarks Added Yet
                      </p>
                      <p className="text-xs text-stone-500 max-w-sm mx-auto">
                        Use the "+ Add Single" button above to add bookmarks to your bazaar.
                      </p>
                    </td>
                  </tr>
                ) : (
                  filteredOtherBookmarks.map((obm) => {
                    let itemTags: string[] = [];
                    if (obm.tags) {
                      try {
                        const parsed = JSON.parse(obm.tags);
                        if (Array.isArray(parsed) && parsed.length > 0) itemTags = parsed;
                      } catch {}
                    }
                    if (itemTags.length === 0) itemTags = [obm.category || "General Ephemera"];

                    const isModified =
                      otherBulkEdits[obm.id] &&
                      (otherBulkEdits[obm.id].title !== obm.title ||
                        otherBulkEdits[obm.id].tradeQuantity !== (obm.tradeQuantity ?? 1) ||
                        JSON.stringify([...otherBulkEdits[obm.id].tags].sort()) !==
                          JSON.stringify([...itemTags].sort()));

                    return (
                      <tr
                        key={obm.id}
                        className={`transition-colors ${
                          isModified ? "bg-purple-50/50" : "hover:bg-[#FAF8F5]/60"
                        }`}
                      >
                        <td className="py-3 px-4">
                          <div className="relative w-9 h-20 rounded bg-[#FAF8F5] overflow-hidden border border-[#E8E2D5] shadow-2xs">
                            <Image
                              src={obm.frontImageUrl}
                              alt={obm.title}
                              fill
                              unoptimized
                              className="object-cover object-top"
                            />
                          </div>
                        </td>
                        <td className="py-3 px-4 font-medium text-stone-900">
                          {isOtherBulkEditing ? (
                            <div className="space-y-1">
                              <input
                                type="text"
                                value={otherBulkEdits[obm.id]?.title ?? obm.title}
                                onChange={(e) =>
                                  handleOtherBulkTitleChange(obm.id, e.target.value)
                                }
                                className="w-full px-2.5 py-1.5 text-xs font-serif font-bold text-stone-900 bg-white border border-purple-400 focus:border-purple-600 focus:ring-1 focus:ring-purple-600 rounded-md outline-none shadow-2xs"
                                placeholder="Bookmark title..."
                              />
                              <span className="font-mono text-[10px] text-stone-400 block">
                                ID: {obm.id}
                              </span>
                            </div>
                          ) : (
                            <div className="space-y-0.5">
                              <div className="font-serif font-bold text-sm">
                                {obm.title}
                              </div>
                              <span className="font-mono text-[10px] text-stone-400 block">
                                ID: {obm.id}
                              </span>
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-4">
                          {isOtherBulkEditing ? (
                            <div className="space-y-1 max-w-[280px]">
                              <div className="flex flex-wrap items-center gap-1">
                                {otherBookmarkTags.map((tag) => {
                                  const currentTags =
                                    otherBulkEdits[obm.id]?.tags ?? itemTags;
                                  const isSelected = currentTags.includes(tag);
                                  return (
                                    <button
                                      key={tag}
                                      type="button"
                                      onClick={() =>
                                        handleOtherBulkTagToggle(obm.id, tag)
                                      }
                                      className={`px-1.5 py-0.5 rounded text-[10px] font-serif transition-colors cursor-pointer ${
                                        isSelected
                                          ? "bg-purple-600 text-white font-bold"
                                          : "bg-stone-100 text-stone-600 hover:bg-stone-200"
                                      }`}
                                    >
                                      {tag} {isSelected && "✓"}
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          ) : (
                            <div className="flex flex-wrap items-center gap-1 max-w-[240px]">
                              {itemTags.map((t) => (
                                <span
                                  key={t}
                                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-serif font-bold bg-purple-100 text-purple-800 border border-purple-200"
                                >
                                  <Tag className="w-2.5 h-2.5 text-purple-600" />
                                  <span>{t}</span>
                                </span>
                              ))}
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-4">
                          {isOtherBulkEditing ? (
                            <div className="w-24">
                              <input
                                type="number"
                                min="0"
                                value={
                                  otherBulkEdits[obm.id]?.tradeQuantity ??
                                  obm.tradeQuantity ??
                                  1
                                }
                                onChange={(e) =>
                                  handleOtherBulkQuantityChange(
                                    obm.id,
                                    parseInt(e.target.value) || 0
                                  )
                                }
                                className="w-full px-2 py-1 text-xs font-mono font-bold text-stone-900 bg-white border border-purple-400 focus:border-purple-600 focus:ring-1 focus:ring-purple-600 rounded-md outline-none shadow-2xs"
                              />
                            </div>
                          ) : (
                            <div className="inline-flex items-center gap-1.5 border border-[#E8E2D5] rounded-lg p-1 bg-white">
                              <button
                                type="button"
                                onClick={() =>
                                  handleUpdateOtherQuantity(
                                    obm.id,
                                    (obm.tradeQuantity || 1) - 1
                                  )
                                }
                                className="w-6 h-6 rounded bg-stone-100 hover:bg-stone-200 text-stone-700 font-bold flex items-center justify-center cursor-pointer text-xs"
                              >
                                -
                              </button>
                              <span className="font-mono font-bold text-xs px-2 min-w-[24px] text-center">
                                {obm.tradeQuantity}
                              </span>
                              <button
                                type="button"
                                onClick={() =>
                                  handleUpdateOtherQuantity(
                                    obm.id,
                                    (obm.tradeQuantity || 0) + 1
                                  )
                                }
                                className="w-6 h-6 rounded bg-stone-100 hover:bg-stone-200 text-stone-700 font-bold flex items-center justify-center cursor-pointer text-xs"
                              >
                                +
                              </button>
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-4 font-serif text-stone-600">
                          {obm.backImageUrl ? (
                            <div className="relative w-8 h-16 rounded bg-stone-100 overflow-hidden border border-stone-200">
                              <Image
                                src={obm.backImageUrl}
                                alt="Back Preview"
                                fill
                                unoptimized
                                className="object-cover object-top"
                              />
                            </div>
                          ) : (
                            <span className="text-stone-400 italic">No back</span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-right">
                          {isOtherBulkEditing ? (
                            <span className="text-[10px] font-mono text-purple-600 font-bold uppercase">
                              Editing
                            </span>
                          ) : (
                            <div className="flex items-center justify-end gap-1">
                              <button
                                type="button"
                                onClick={() => setEditingOtherBookmark(obm)}
                                className="p-1.5 rounded-md text-stone-500 hover:text-purple-600 hover:bg-purple-50 transition-colors cursor-pointer"
                                title="Edit Bookmark Details"
                              >
                                <Edit className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  handleDeleteOtherBookmark(obm.id, obm.title)
                                }
                                disabled={deletingId === obm.id}
                                className="p-1.5 rounded-md text-stone-400 hover:text-rose-600 hover:bg-rose-50 disabled:opacity-50 cursor-pointer"
                                title="Delete Bookmark"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 3. BOOKSTORES TABLE */}
      {activeTab === "bookstores" && (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#FAF8F5] border-b border-[#E8E2D5] font-mono uppercase text-stone-500 text-[11px]">
              <tr>
                <th className="py-3 px-4 min-w-[220px]">Bookstore Name</th>
                <th className="py-3 px-4">Location</th>
                <th className="py-3 px-4">Status &amp; Era</th>
                <th className="py-3 px-4">Branches</th>
                <th className="py-3 px-4">Bookmarks</th>
                <th className="py-3 px-4">Clippings</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E8E2D5]">
              {filteredBookstores.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="py-8 text-center text-stone-500 font-serif italic"
                  >
                    No bookstores match your search query.
                  </td>
                </tr>
              ) : (
                filteredBookstores.map((s) => (
                  <tr
                    key={s.id}
                    className="hover:bg-[#FAF8F5]/60 transition-colors"
                  >
                    <td className="py-3 px-4">
                      <div className="space-y-0.5">
                        <div className="flex items-center flex-wrap gap-1.5">
                          <Link
                            href={`/admin/bookstores/${s.id}`}
                            className="font-serif font-bold text-stone-900 hover:text-[#2563EB]"
                          >
                            {s.name}
                          </Link>
                          {normalizeStoreType(s.storeType) === "chain" && (
                            <span className="px-1.5 py-0.5 rounded text-[9px] font-mono font-bold bg-amber-100 text-amber-800 border border-amber-300 uppercase">
                              National Chain
                            </span>
                          )}
                          {normalizeStoreType(s.storeType) === "online" && (
                            <span className="px-1.5 py-0.5 rounded text-[9px] font-mono font-bold bg-[#2563EB]/10 text-[#2563EB] border border-[#2563EB]/30 uppercase">
                              Online-Only
                            </span>
                          )}
                          {s.isFlagship && (
                            <span className="px-1.5 py-0.5 rounded text-[9px] font-mono font-bold bg-[#2563EB]/15 text-[#2563EB] border border-[#2563EB]/30">
                              1ST LOCATION (FLAGSHIP)
                            </span>
                          )}
                        </div>
                        <span className="font-mono text-[10px] text-stone-400 block">
                          Slug: {s.id}
                        </span>
                      </div>
                    </td>
                    <td className="py-3 px-4 font-serif text-stone-600">
                      <span>{formatBookstoreLocation(s)}</span>
                    </td>
                    <td className="py-3 px-4">
                      {s.isStillOperating ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
                          Active (est. {s.yearOpened})
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono bg-stone-100 text-stone-600 border border-stone-200">
                          {s.yearOpened}–{s.yearClosed || "Closed"}
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 font-serif text-stone-600">
                      {s.branches && s.branches.length > 0 ? (
                        <span className="font-mono font-bold text-[11px] text-[#2563EB] bg-[#2563EB]/10 px-2 py-0.5 rounded">
                          {s.branches.length} branches
                        </span>
                      ) : (
                        <span className="text-stone-400 text-[11px]">Single store</span>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      <span className="font-mono text-[11px] font-bold text-stone-800">
                        {s.bookmarks?.length || 0}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <span className="font-mono text-[11px] text-stone-500">
                        {s.archivalMedia?.length || 0}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <Link
                          href={`/bookstores/${s.id}`}
                          target="_blank"
                          className="p-1.5 rounded-md text-stone-400 hover:text-stone-700 hover:bg-stone-100"
                          title="View Public Dossier"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                        </Link>
                        <Link
                          href={`/admin/bookstores/${s.id}`}
                          className="p-1.5 rounded-md text-stone-600 hover:text-[#2563EB] hover:bg-[#2563EB]/10"
                          title="Edit Bookstore Dossier &amp; Locations"
                        >
                          <Edit className="w-3.5 h-3.5" />
                        </Link>
                        <button
                          onClick={() => handleDeleteBookstore(s.id, s.name)}
                          disabled={deletingId === s.id}
                          className="p-1.5 rounded-md text-stone-400 hover:text-rose-600 hover:bg-rose-50 disabled:opacity-50"
                          title="Delete Bookstore"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* 4. TRADE PROPOSALS TAB */}
      {activeTab === "trades" && (
        <div className="p-4 space-y-4">
          {filteredTrades.length === 0 ? (
            <div className="py-12 text-center text-stone-500 font-serif space-y-2">
              <Inbox className="w-8 h-8 text-stone-300 mx-auto" />
              <p className="font-bold text-stone-700">No Trade Proposals Found</p>
              <p className="text-xs text-stone-500">
                When visitors submit trade proposals on the Bookmark Bazaar or Other Bookmarks exchange, they will appear here.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {filteredTrades.map((proposal) => {
                const isUpdating = updatingTradeId === proposal.id;
                let snapshot: Array<{
                  id: string;
                  title: string;
                  bookstoreName?: string;
                  category?: string;
                  accessionNo?: string;
                  frontImageUrl?: string;
                  quantity?: number;
                  type?: string;
                }> = [];

                try {
                  snapshot = JSON.parse(proposal.requestedBookmarksSnapshot);
                } catch {}

                const totalRequestedCopies = snapshot.reduce(
                  (sum, item) => sum + Math.max(1, Number(item.quantity) || 1),
                  0
                );

                return (
                  <div
                    key={proposal.id}
                    className={`p-5 rounded-2xl border transition-all ${
                      proposal.status === "pending"
                        ? "bg-white border-amber-300 shadow-sm"
                        : proposal.status === "accepted"
                        ? "bg-white border-emerald-200"
                        : "bg-stone-50/70 border-stone-200 opacity-80"
                    }`}
                  >
                    {/* Header */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#E8E2D5] pb-3.5">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <h3 className="font-serif font-bold text-base text-stone-900">
                            {proposal.collectorName}
                          </h3>
                          {proposal.status === "pending" ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-amber-100 text-amber-900 border border-amber-300">
                              <Clock className="w-3 h-3 text-amber-600 animate-pulse" />
                              <span>Pending Review</span>
                            </span>
                          ) : proposal.status === "accepted" ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-emerald-100 text-emerald-900 border border-emerald-300">
                              <Check className="w-3 h-3 text-emerald-600" />
                              <span>Trade Accepted &amp; Deducted</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono bg-stone-100 text-stone-600 border border-stone-200">
                              <span>Declined</span>
                            </span>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-3 text-xs font-serif text-stone-500">
                          <a
                            href={`mailto:${proposal.collectorEmail}?subject=${encodeURIComponent(
                              `Regarding your Bookmark Trade Proposal (${proposal.collectorName})`
                            )}`}
                            className="inline-flex items-center gap-1 text-[#2563EB] hover:underline font-mono text-[11px]"
                          >
                            <Mail className="w-3 h-3" />
                            <span>{proposal.collectorEmail}</span>
                          </a>
                          <span>•</span>
                          <span className="font-mono text-[11px]" suppressHydrationWarning>
                            Submitted:{" "}
                            {new Date(proposal.createdAt).toLocaleDateString(
                              "en-US",
                              {
                                month: "short",
                                day: "numeric",
                                year: "numeric",
                                hour: "2-digit",
                                minute: "2-digit",
                              }
                            )}
                          </span>
                        </div>
                      </div>

                      {/* Actions */}
                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <Link
                          href={`/admin/trades/${proposal.id}/packing-slip`}
                          target="_blank"
                          className="px-3 py-1.5 rounded-lg border border-[#E8E2D5] bg-white text-stone-700 hover:text-stone-950 hover:border-stone-400 text-xs font-serif inline-flex items-center gap-1.5 transition-colors shadow-2xs"
                          title="Open print-ready packing slip with checkboxes"
                        >
                          <Printer className="w-3.5 h-3.5 text-[#F43F7A]" />
                          <span>Packing Slip</span>
                        </Link>

                        <a
                          href={`mailto:${proposal.collectorEmail}?subject=${encodeURIComponent(
                            `Regarding your Bookmark Trade Proposal (${proposal.collectorName})`
                          )}`}
                          className="px-3 py-1.5 rounded-lg border border-[#E8E2D5] bg-white text-stone-700 hover:text-[#2563EB] hover:border-[#2563EB] text-xs font-serif inline-flex items-center gap-1.5 transition-colors shadow-2xs"
                        >
                          <Mail className="w-3.5 h-3.5" />
                          <span>Reply via Email</span>
                        </a>

                        {proposal.status === "pending" && (
                          <>
                            <Button
                              type="button"
                              size="sm"
                              disabled={isUpdating}
                              onClick={() => handleAcceptTrade(proposal)}
                              className="bg-emerald-600 hover:bg-emerald-700 text-white font-serif text-xs flex items-center gap-1.5 shadow-xs cursor-pointer disabled:opacity-50"
                            >
                              {isUpdating ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin text-white" />
                              ) : (
                                <Check className="w-3.5 h-3.5" />
                              )}
                              <span>Accept Trade &amp; Deduct</span>
                            </Button>

                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              disabled={isUpdating}
                              onClick={() => handleDeclineTrade(proposal)}
                              className="border-stone-300 text-stone-600 hover:text-rose-600 text-xs font-serif cursor-pointer"
                            >
                              Decline
                            </Button>
                          </>
                        )}

                        <button
                          type="button"
                          onClick={() => handleDeleteTrade(proposal.id)}
                          disabled={isUpdating}
                          className="p-2 rounded-lg text-stone-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                          title="Delete Proposal"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* Grid with Requested Bookmarks & Offered Items */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-4">
                      {/* Requested Bookmarks */}
                      <div className="p-3.5 rounded-xl bg-[#FAF8F5] border border-[#E8E2D5] space-y-2.5">
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                          <span className="text-[10px] font-mono text-stone-500 uppercase tracking-wider font-bold">
                            Requested Bookmarks ({totalRequestedCopies}{" "}
                            {totalRequestedCopies === 1 ? "copy" : "copies"}
                            {totalRequestedCopies !== snapshot.length
                              ? ` across ${snapshot.length} ${snapshot.length === 1 ? "title" : "titles"}`
                              : ""}
                            )
                          </span>
                          <span className="text-[10px] text-stone-400 font-sans">
                            (Requested quantities deducted on accept)
                          </span>
                        </div>

                        <div className="space-y-2">
                          {snapshot.map((item) => {
                            const liveBm = bookmarks.find((b) => b.id === item.id);
                            const liveOther = otherBookmarks.find((b) => b.id === item.id);
                            const currentQty =
                              liveBm?.tradeQuantity ??
                              liveOther?.tradeQuantity ??
                              0;
                            const requestedQty = Math.max(1, Number(item.quantity) || 1);
                            const exceedsStock = proposal.status === "pending" && requestedQty > currentQty;

                            return (
                              <div
                                key={item.id}
                                className={`flex items-center gap-3 p-2 bg-white rounded-lg border shadow-2xs ${
                                  requestedQty > 1
                                    ? "border-amber-300 ring-1 ring-amber-200/70"
                                    : "border-[#E8E2D5]"
                                }`}
                              >
                                {item.frontImageUrl && (
                                  <div className="relative w-7 h-14 bg-stone-100 rounded overflow-hidden shrink-0 border border-stone-200">
                                    <Image
                                      src={item.frontImageUrl}
                                      alt={item.title}
                                      fill
                                      unoptimized
                                      className="object-cover object-top"
                                    />
                                  </div>
                                )}
                                <div className="flex-1 min-w-0">
                                  <div className="flex items-center justify-between gap-2">
                                    <div className="font-serif font-bold text-xs text-stone-900 truncate">
                                      {item.title}
                                    </div>
                                    <span
                                      className={`shrink-0 inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-mono font-bold border ${
                                        requestedQty > 1
                                          ? "bg-amber-100 text-amber-900 border-amber-300"
                                          : "bg-stone-100 text-stone-700 border-stone-200"
                                      }`}
                                    >
                                      ×{requestedQty} {requestedQty === 1 ? "copy" : "copies"}
                                    </span>
                                  </div>
                                  <div className="text-[11px] font-serif text-[#2563EB] truncate">
                                    {item.bookstoreName || item.category || "Ephemera"}
                                  </div>
                                  <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                                    <span className="font-mono text-[10px] text-stone-600 font-semibold">
                                      Live Stock: {currentQty}{" "}
                                      {currentQty === 1 ? "copy" : "copies"}
                                    </span>
                                    {exceedsStock && (
                                      <span className="font-mono text-[10px] font-bold text-rose-600">
                                        · Exceeds live stock!
                                      </span>
                                    )}
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>

                      {/* Offered Ephemera Description */}
                      <div className="p-3.5 rounded-xl bg-[#FAF8F5] border border-[#E8E2D5] space-y-2 flex flex-col justify-between">
                        <div className="space-y-3">
                          <div>
                            <span className="text-[10px] font-mono text-stone-500 uppercase tracking-wider font-bold block mb-1">
                              Bookmarks &amp; Ephemera Offered in Exchange
                            </span>
                            <div className="p-3 bg-white rounded-lg border border-[#E8E2D5] text-xs font-serif text-stone-800 whitespace-pre-wrap leading-relaxed min-h-[90px]">
                              {proposal.offeredItems}
                            </div>
                          </div>

                          {/* Uploaded Photos from Collector */}
                          {(() => {
                            let offeredPhotos: string[] = [];
                            if (proposal.offeredImages) {
                              try {
                                const parsed = JSON.parse(proposal.offeredImages);
                                if (Array.isArray(parsed)) offeredPhotos = parsed;
                              } catch {}
                            }
                            if (offeredPhotos.length === 0) return null;

                            return (
                              <div className="p-3 bg-white rounded-xl border border-[#E8E2D5] space-y-2.5 shadow-2xs">
                                <div className="flex items-center justify-between">
                                  <span className="text-[11px] font-mono text-stone-700 uppercase tracking-wider font-bold flex items-center gap-1.5">
                                    <Camera className="w-3.5 h-3.5 text-[#2563EB]" />
                                    <span>Photos Attached by Collector ({offeredPhotos.length})</span>
                                  </span>
                                  <span className="text-[10px] font-mono text-[#2563EB] font-bold">
                                    Click any photo to zoom &amp; inspect
                                  </span>
                                </div>
                                <div className="flex flex-wrap items-center gap-3 pt-1">
                                  {offeredPhotos.map((imgUrl, pIdx) => (
                                    <div
                                      key={`${imgUrl}-${pIdx}`}
                                      onClick={() => {
                                        setSelectedTradeZoomImage(imgUrl);
                                        setSelectedTradeCollector(proposal.collectorName);
                                      }}
                                      style={{ width: "88px", height: "120px" }}
                                      className="group relative w-[88px] h-[120px] rounded-xl overflow-hidden border-2 border-[#E8E2D5] bg-stone-100 shadow-xs hover:border-[#2563EB] hover:shadow-md hover:scale-105 transition-all cursor-pointer shrink-0"
                                      title="Click to zoom specimen photo"
                                    >
                                      {/* eslint-disable-next-line @next/next/no-img-element */}
                                      <img
                                        src={imgUrl}
                                        alt={`Offered photo ${pIdx + 1} by ${proposal.collectorName}`}
                                        className="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-200"
                                        loading="lazy"
                                      />
                                      <div className="absolute inset-0 bg-black/0 group-hover:bg-black/30 flex items-center justify-center transition-colors">
                                        <div className="p-1 rounded-full bg-white/90 text-stone-900 opacity-0 group-hover:opacity-100 shadow-md transition-opacity">
                                          <ZoomIn className="w-4 h-4 text-[#2563EB]" />
                                        </div>
                                      </div>
                                      <div className="absolute bottom-1 right-1 px-1.5 py-0.5 rounded text-[8px] font-mono font-bold bg-black/75 text-white backdrop-blur-2xs">
                                        #{pIdx + 1}
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            );
                          })()}
                        </div>

                        <div className="text-[11px] font-serif text-stone-500 italic pt-1">
                          Contact the collector directly via their email to finalize mailing logistics and physical exchange.
                        </div>
                      </div>

                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 5: CONTACT MESSAGES INBOX */}
      {activeTab === "messages" && (
        <div className="p-4 sm:p-6 space-y-4">
          {contactMessages.length === 0 ? (
            <div className="py-16 text-center space-y-2 text-stone-400">
              <MessageSquare className="w-10 h-10 mx-auto opacity-30" />
              <p className="font-serif text-sm text-stone-600 font-semibold">
                No contact messages yet
              </p>
              <p className="font-serif text-xs text-stone-500">
                Messages submitted through the website Contact page appear here and ping your Discord webhook.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {contactMessages
                .filter((m) => {
                  if (!search.trim()) return true;
                  const q = search.toLowerCase();
                  return (
                    m.name.toLowerCase().includes(q) ||
                    m.email.toLowerCase().includes(q) ||
                    m.topic.toLowerCase().includes(q) ||
                    m.message.toLowerCase().includes(q)
                  );
                })
                .map((msg) => (
                  <div
                    key={msg.id}
                    className={`p-5 rounded-2xl border transition-all space-y-3 ${
                      msg.isRead
                        ? "bg-stone-50/70 border-stone-200"
                        : "bg-white border-rose-200 shadow-xs"
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#E8E2D5] pb-3">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="font-serif font-bold text-sm text-stone-900">
                            {msg.name}
                          </h3>
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold bg-stone-100 text-stone-700 border border-stone-200">
                            {msg.topic}
                          </span>
                          {!msg.isRead && (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-rose-100 text-rose-800 border border-rose-200">
                              Unread
                            </span>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-2.5 text-xs font-mono text-stone-500">
                          <a
                            href={`mailto:${msg.email}?subject=${encodeURIComponent(
                              `Re: ${msg.topic} — The Bookstore Bookmark Archive`
                            )}`}
                            className="inline-flex items-center gap-1 text-[#2563EB] hover:underline text-[11px]"
                          >
                            <Mail className="w-3 h-3" />
                            <span>{msg.email}</span>
                          </a>
                          <span>•</span>
                          <span className="text-[11px]" suppressHydrationWarning>
                            {new Date(msg.createdAt).toLocaleString("en-US", {
                              month: "short",
                              day: "numeric",
                              year: "numeric",
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <a
                          href={`mailto:${msg.email}?subject=${encodeURIComponent(
                            `Re: ${msg.topic} — The Bookstore Bookmark Archive`
                          )}`}
                          className="px-3 py-1.5 rounded-lg border border-[#E8E2D5] bg-white text-stone-700 hover:text-[#2563EB] hover:border-[#2563EB] text-xs font-serif inline-flex items-center gap-1.5 shadow-2xs"
                        >
                          <Mail className="w-3.5 h-3.5" />
                          <span>Reply</span>
                        </a>
                        <button
                          type="button"
                          onClick={() => handleToggleMessageRead(msg)}
                          className="px-2.5 py-1.5 rounded-lg border border-[#E8E2D5] bg-white text-stone-600 hover:text-stone-900 text-xs font-serif cursor-pointer"
                        >
                          {msg.isRead ? "Mark Unread" : "Mark Read"}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteMessage(msg.id)}
                          className="p-2 rounded-lg text-stone-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                          title="Delete message"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <p className="font-serif text-xs sm:text-sm text-stone-800 whitespace-pre-wrap leading-relaxed">
                      {msg.message}
                    </p>
                  </div>
                ))}
            </div>
          )}
        </div>
      )}

      {/* MODAL: ADD SINGLE OTHER BOOKMARK */}
      {isAddingOther && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="relative w-full max-w-2xl max-h-[90vh] overflow-y-auto bg-white border border-[#E8E2D5] rounded-2xl shadow-2xl p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-[#E8E2D5] pb-3">
              <h3 className="font-serif font-bold text-base text-stone-900 flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-purple-600" />
                <span>Add Other Bookmark</span>
              </h3>
              <button
                onClick={() => setIsAddingOther(false)}
                className="text-stone-400 hover:text-stone-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateOtherBookmark} className="space-y-4">
              <div>
                <label className="block text-xs font-serif font-bold text-stone-700 mb-1">
                  Bookmark Title *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Vintage Library Dewey Decimal Slip"
                  value={newOtherTitle}
                  onChange={(e) => setNewOtherTitle(e.target.value)}
                  className="w-full px-3 py-1.5 text-xs border border-[#E8E2D5] rounded-lg focus:outline-none focus:ring-1 focus:ring-purple-500 font-serif"
                />
              </div>

              <div>
                <label className="block text-xs font-serif font-bold text-stone-700 mb-1.5">
                  Select Tags (Multi-select)
                </label>
                <div className="flex flex-wrap items-center gap-1.5 mb-2">
                  {otherBookmarkTags.map((tag) => {
                    const isSelected = newOtherTags.includes(tag);
                    return (
                      <button
                        key={tag}
                        type="button"
                        onClick={() =>
                          setNewOtherTags((prev) =>
                            prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
                          )
                        }
                        className={`px-2.5 py-1 rounded-lg text-xs font-serif transition-colors cursor-pointer ${
                          isSelected
                            ? "bg-[#2563EB] text-white font-bold shadow-xs"
                            : "bg-stone-100 text-stone-600 hover:bg-stone-200"
                        }`}
                      >
                        {tag} {isSelected && "✓"}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block text-xs font-serif font-bold text-stone-700 mb-1">
                  Available Copies
                </label>
                <input
                  type="number"
                  min="0"
                  value={newOtherQuantity}
                  onChange={(e) => setNewOtherQuantity(parseInt(e.target.value) || 0)}
                  className="w-full px-3 py-1.5 text-xs border border-[#E8E2D5] rounded-lg focus:outline-none focus:ring-1 focus:ring-purple-500 font-mono"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                <ImageDropzone
                  label="Front Bookmark Scan *"
                  value={newOtherFrontImage}
                  onChange={(url) => setNewOtherFrontImage(url)}
                  aspectRatio="bookmark"
                  required
                />
                <ImageDropzone
                  label="Back / Verso Scan (Optional)"
                  value={newOtherBackImage}
                  onChange={(url) => setNewOtherBackImage(url)}
                  aspectRatio="bookmark"
                />
              </div>


              <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#E8E2D5]">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setIsAddingOther(false)}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  size="sm"
                  disabled={isSubmittingOther}
                  className="bg-purple-600 hover:bg-purple-700 text-white"
                >
                  {isSubmittingOther ? "Saving..." : "Save Bookmark"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: BULK IMAGE UPLOADER & TAG STUDIO */}
      <OtherBookmarksBulkUploaderModal
        isOpen={isBulkImageUploaderOpen}
        onClose={() => setIsBulkImageUploaderOpen(false)}
        availableTags={otherBookmarkTags}
        onTagsUpdated={(newTags) => setOtherBookmarkTags(newTags)}
        onSuccess={async () => {
          const res = await fetch("/api/other-bookmarks");
          if (res.ok) {
            const data = await res.json();
            setOtherBookmarks(data);
          }
          const tagsRes = await fetch("/api/other-bookmarks/tags");
          if (tagsRes.ok) {
            const tagsData = await tagsRes.json();
            if (tagsData.tags) setOtherBookmarkTags(tagsData.tags);
          }
          router.refresh();
        }}
      />

      {/* MODAL: MANAGE TAGS */}
      <TagManagerModal
        isOpen={isTagManagerOpen}
        onClose={() => setIsTagManagerOpen(false)}
        tags={otherBookmarkTags}
        onTagsUpdated={(newTags) => setOtherBookmarkTags(newTags)}
      />

      {/* MODAL: EDIT OTHER BOOKMARK */}
      <EditOtherBookmarkModal
        isOpen={!!editingOtherBookmark}
        onClose={() => setEditingOtherBookmark(null)}
        bookmark={editingOtherBookmark}
        availableTags={otherBookmarkTags}
        onTagsUpdated={(newTags) => setOtherBookmarkTags(newTags)}
        onSuccess={(updated) => {
          setOtherBookmarks((prev) =>
            prev.map((b) => (b.id === updated.id ? updated : b))
          );
          router.refresh();
        }}
      />

      {/* MODAL: UPLOAD STOREFRONT IMAGE */}
      <UploadStorefrontModal
        isOpen={isUploadStorefrontModalOpen}
        onClose={() => setIsUploadStorefrontModalOpen(false)}
        bookstores={bookstores}
        onSuccess={async (result) => {
          setStorefrontSyncMsg(
            result.isNew
              ? `Created new bookstore "${result.bookstoreName}" with uploaded storefront!`
              : `Uploaded and attached storefront to "${result.bookstoreName}"!`
          );
          try {
            const res = await fetch("/api/bookstores");
            if (res.ok) {
              const data = await res.json();
              setBookstores(data);
            }
          } catch (e) {
            console.error("Failed to refresh bookstores after storefront upload:", e);
          }
          router.refresh();
        }}
      />

      {/* Lightbox for Zooming Collector Uploaded Trade Photos */}
      <BookmarkZoomLightbox
        isOpen={!!selectedTradeZoomImage}
        onClose={() => {
          setSelectedTradeZoomImage(null);
          setSelectedTradeCollector("");
        }}
        imageUrl={selectedTradeZoomImage || ""}
        alt="Collector offered trade specimen"
        title="Collector Offered Specimen"
        subtitle={
          selectedTradeCollector
            ? `Submitted by ${selectedTradeCollector}`
            : undefined
        }
      />
    </div>
  );
}

