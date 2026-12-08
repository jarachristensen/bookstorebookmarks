"use client";

import React, { useState, useRef, useMemo } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BookstoreWithDetails, BookmarkWithDetails } from "@/lib/db/queries";
import { ArchivalMedia, CustomTimelineEvent, BookstoreLocation } from "@/db/schema";
import { BookmarkInspector } from "@/components/exhibit/BookmarkInspector";
import { ClippingLightbox } from "@/components/exhibit/ClippingLightbox";
import {
  BookstoreVerticalTimeline,
  TimelineEvent,
} from "@/components/bookstores/BookstoreVerticalTimeline";
import { parseClippingFilename, sortMediaByMostRecent } from "@/lib/utils/clipping-parser";
import { compressImageIfNeeded } from "@/lib/utils/image-compressor";
import {
  STORE_TYPE_OPTIONS,
  StoreType,
  normalizeStoreType,
} from "@/lib/utils/store-type";
import {
  MapPin,
  Calendar,
  ExternalLink,
  ArrowLeft,
  Newspaper,
  FileText,
  ChevronLeft,
  ChevronRight,
  BookOpen,
  Plus,
  Trash2,
  UploadCloud,
  Save,
  Loader2,
  CheckCircle2,
  Pencil,
  Eye,
  Camera,
  Globe,
  X,
  Sparkles,
  Navigation,
  ArrowRight,
  PlusCircle,
  Building2,
  Network,
  Search,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { marked } from "marked";
import { FindImagesModal, SelectedImagePayload } from "./FindImagesModal";


export interface BookstoreVisualEditorProps {
  initialData: BookstoreWithDetails;
}

export function BookstoreVisualEditor({ initialData }: BookstoreVisualEditorProps) {
  const router = useRouter();

  // Basic Info Form State
  const [name, setName] = useState(initialData.name);
  const [storeType, setStoreType] = useState<StoreType>(
    normalizeStoreType(initialData.storeType)
  );
  const [formerNames, setFormerNames] = useState(initialData.formerNames || "");
  const [predecessorId, setPredecessorId] = useState(initialData.predecessorId || "");
  const [city, setCity] = useState(initialData.city);
  const [stateProvince, setStateProvince] = useState(initialData.stateProvince || "");
  const [country, setCountry] = useState(initialData.country || "United States");
  const [streetAddress, setStreetAddress] = useState(initialData.streetAddress || "");
  const [yearOpened, setYearOpened] = useState<number | string>(initialData.yearOpened);
  const [yearClosed, setYearClosed] = useState<number | string>(initialData.yearClosed || "");
  const [isStillOperating, setIsStillOperating] = useState(initialData.isStillOperating);
  const [websiteUrl, setWebsiteUrl] = useState(initialData.websiteUrl || "");
  const [historicalBlurb, setHistoricalBlurb] = useState(initialData.historicalBlurb || "");
  const [isEditingBlurb, setIsEditingBlurb] = useState(false);

  // Multi-Location / Sister Stores State
  const [isFlagship, setIsFlagship] = useState(initialData.isFlagship ?? false);
  const [flagshipId, setFlagshipId] = useState(initialData.flagshipId || "");
  const [multiLocationMode, setMultiLocationMode] = useState<"single" | "flagship" | "branch">(
    initialData.flagshipId
      ? "branch"
      : initialData.isFlagship
        ? "flagship"
        : "single"
  );
  const [chainName, setChainName] = useState(initialData.chainName || "");
  const [branchLabel, setBranchLabel] = useState(initialData.branchLabel || "");
  const [allStores, setAllStores] = useState<BookstoreWithDetails[]>([]);

  React.useEffect(() => {
    fetch("/api/bookstores")
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data)) {
          setAllStores(data);
        }
      })
      .catch((err) => console.error("Error fetching bookstores in visual editor:", err));
  }, []);

  // Address & Relocation History Modeling (strictly physical addresses for THIS store)
  const getInitialLocations = (): BookstoreLocation[] => {
    if (initialData.locations) {
      try {
        const parsed = JSON.parse(initialData.locations);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed.map((loc, idx) =>
            idx === 0
              ? {
                  ...loc,
                  streetAddress: loc.streetAddress?.trim() || initialData.streetAddress || "",
                  city: loc.city?.trim() || initialData.city || "",
                  stateProvince: loc.stateProvince?.trim() || initialData.stateProvince || "",
                  country: loc.country?.trim() || initialData.country || "United States",
                }
              : loc
          );
        }
      } catch {}
    }
    if (initialData.streetAddress) {
      return [
        {
          id: `loc-init-1`,
          label: "Original Address",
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
        id: `loc-init-1`,
        label: "Original Address",
        streetAddress: "",
        city: initialData.city || "",
        stateProvince: initialData.stateProvince || "",
        country: initialData.country || "United States",
        yearsActive: "",
        isMovedFrom: false,
        isCurrent: true,
      },
    ];
  };

  const [locations, setLocations] = useState<BookstoreLocation[]>(getInitialLocations());

  const addLocation = () => {
    const nextIndex = locations.length + 1;
    const label =
      nextIndex === 2
        ? "2nd Address (Relocated)"
        : nextIndex === 3
        ? "3rd Address (Relocated)"
        : nextIndex === 4
        ? "4th Address (Relocated)"
        : `${nextIndex}th Address (Relocated)`;

    setLocations([
      ...locations,
      {
        id: `loc-${Date.now()}`,
        label,
        streetAddress: "",
        city: city,
        stateProvince: stateProvince,
        country: country,
        yearsActive: "",
        isMovedFrom: false,
        isCurrent: isStillOperating,
      },
    ]);
  };

  const updateLocation = (index: number, updated: Partial<BookstoreLocation>) => {
    const next = [...locations];
    next[index] = { ...next[index], ...updated };
    setLocations(next);
    // Sync primary location to top-level city/address if index 0
    if (index === 0) {
      if (updated.streetAddress !== undefined) setStreetAddress(updated.streetAddress);
      if (updated.city !== undefined) setCity(updated.city);
      if (updated.stateProvince !== undefined) setStateProvince(updated.stateProvince);
      if (updated.country !== undefined) setCountry(updated.country);
    }
  };

  const removeLocation = (index: number) => {
    if (locations.length <= 1) return;
    setLocations(locations.filter((_, i) => i !== index));
  };

  // Archival Media (Storefront Photos, Inside Photos & Clippings)
  const [mediaList, setMediaList] = useState<ArchivalMedia[]>(initialData.archivalMedia || []);
  const [activePhotoIdx, setActivePhotoIdx] = useState(0);

  // Photo Upload Modal State (Storefront, Inside, General archival photo)
  const [isPhotoModalOpen, setIsPhotoModalOpen] = useState(false);
  const [photoUploadFile, setPhotoUploadFile] = useState<File | null>(null);
  const [photoPreviewUrl, setPhotoPreviewUrl] = useState<string>("");
  const [photoTitle, setPhotoTitle] = useState<string>("");
  const [photoDate, setPhotoDate] = useState<string>(String(initialData.yearOpened || ""));
  const [photoInfo, setPhotoInfo] = useState<string>("");
  const [photoSource, setPhotoSource] = useState<string>("");
  const [photoTagType, setPhotoTagType] = useState<"storefront" | "interior" | "photo">("storefront");
  const [photoIsCarousel, setPhotoIsCarousel] = useState<boolean>(true);
  const [isUploadingPhoto, setIsUploadingPhoto] = useState(false);
  const [activeMediaTab, setActiveMediaTab] = useState<"clippings" | "photos">("clippings");
  const [isFindImagesOpen, setIsFindImagesOpen] = useState(false);
  const [autoAddToTimeline, setAutoAddToTimeline] = useState<boolean>(true);

  // Timeline Events State
  const [timelineEvents, setTimelineEvents] = useState<CustomTimelineEvent[]>(() => {
    if (initialData.timelineEvents) {
      try {
        const parsed = JSON.parse(initialData.timelineEvents);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed;
        }
      } catch {}
    }
    // Initial compilation from base bookstore data
    const initialEvents: CustomTimelineEvent[] = [
      {
        id: `ev-init-founding`,
        year: initialData.yearOpened,
        label: "Grand Opening",
        description: initialData.streetAddress
          ? `${initialData.streetAddress}, ${initialData.city}`
          : `Established in ${initialData.city}`,
        type: "opening",
      },
    ];

    // Add media with dates
    initialData.archivalMedia.forEach((m, idx) => {
      if (m.publicationDate) {
        const yearMatch = m.publicationDate.match(/\b(18\d{2}|19\d{2}|20\d{2})\b/);
        if (yearMatch) {
          initialEvents.push({
            id: `ev-init-media-${m.id || idx}`,
            year: parseInt(yearMatch[0], 10),
            label: m.sourcePublication || "Press Clipping",
            description: m.caption || "Archival Press Feature",
            mediaId: m.id,
            type: "press",
          });
        }
      }
    });

    // Add closure if applicable
    if (!initialData.isStillOperating && initialData.yearClosed) {
      initialEvents.push({
        id: `ev-init-closure`,
        year: initialData.yearClosed,
        label: "Bookstore Closed",
        description: `Closed doors after ${initialData.yearClosed - initialData.yearOpened} years`,
        type: "closure",
      });
    }

    return initialEvents.sort((a, b) => a.year - b.year);
  });

  // Timeline Event Modal (Add / Edit)
  const [eventModalOpen, setEventModalOpen] = useState(false);
  const [editingEventId, setEditingEventId] = useState<string | null>(null);
  const [eventYear, setEventYear] = useState<string>("");
  const [eventLabel, setEventLabel] = useState<string>("");
  const [eventDescription, setEventDescription] = useState<string>("");
  const [eventMediaId, setEventMediaId] = useState<string>("");

  // Bulk Upload for Clippings
  const [isBulkUploading, setIsBulkUploading] = useState(false);
  const [bulkStatus, setBulkStatus] = useState<string>("");
  const bulkInputRef = useRef<HTMLInputElement>(null);

  // Saving State
  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [saveError, setSaveError] = useState<string>("");

  // Deletion State
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const handleDeleteBookstore = async () => {
    setIsDeleting(true);
    setDeleteError(null);
    try {
      const res = await fetch(`/api/bookstores/${initialData.id}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "Failed to delete bookstore.");
      }
      router.push("/admin");
      router.refresh();
    } catch (err: any) {
      console.error("Error deleting bookstore:", err);
      setDeleteError(err.message || "An error occurred while deleting.");
      setIsDeleting(false);
    }
  };

  // Modals for Bookmark flip & Lightbox
  const [selectedBookmark, setSelectedBookmark] = useState<BookmarkWithDetails | null>(null);
  const [selectedLightboxMedia, setSelectedLightboxMedia] = useState<ArchivalMedia | null>(null);

  // Storefront & Interior Photos (sorted by most recent first)
  const storefrontPhotos = useMemo(
    () =>
      sortMediaByMostRecent(
        mediaList.filter(
          (m) =>
            Boolean(m.isStorefront) ||
            m.mediaType === "photo" ||
            m.mediaTag === "interior" ||
            m.mediaTag === "storefront"
        )
      ),
    [mediaList]
  );
  const currentPhoto = storefrontPhotos[activePhotoIdx] || storefrontPhotos[0] || null;

  // Split Media into Newspaper Clippings & Photos
  const newspaperClippings = useMemo(
    () =>
      mediaList.filter(
        (m) =>
          m.mediaType === "newspaper" ||
          (!m.isStorefront && m.mediaType !== "photo" && m.mediaTag !== "interior" && m.mediaTag !== "storefront")
      ),
    [mediaList]
  );

  const photosList = useMemo(
    () =>
      mediaList.filter(
        (m) =>
          m.mediaType === "photo" ||
          Boolean(m.isStorefront) ||
          m.mediaTag === "interior" ||
          m.mediaTag === "storefront"
      ),
    [mediaList]
  );

  // Helper to update current storefront image metadata
  const updateCurrentStorefrontMeta = (field: "publicationDate" | "caption", value: string) => {
    if (!currentPhoto) return;
    setMediaList((prev) =>
      prev.map((m) => (m.id === currentPhoto.id ? { ...m, [field]: value } : m))
    );
  };

  // Helper to remove a storefront photo from the carousel
  const removeStorefrontPhoto = (id: string) => {
    setMediaList((prev) =>
      prev.map((m) => (m.id === id ? { ...m, isStorefront: false, mediaType: "newspaper", mediaTag: null } : m))
    );
    if (activePhotoIdx > 0) setActivePhotoIdx(activePhotoIdx - 1);
  };

  // Handle Photo File Selection
  const handlePhotoFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPhotoUploadFile(file);

    // Parse year if found in filename
    const yearMatch = file.name.match(/\b(18\d{2}|19\d{2}|20\d{2})\b/);
    if (yearMatch && !photoDate) {
      setPhotoDate(yearMatch[0]);
    }

    const compressed = await compressImageIfNeeded(file);
    const reader = new FileReader();
    reader.onload = () => {
      setPhotoPreviewUrl(reader.result as string);
    };
    reader.readAsDataURL(compressed);
  };

  // Upload & Attach Photo (with manual Title, Date, Info, Source)
  const handleUploadPhoto = async () => {
    if (!photoUploadFile && !photoPreviewUrl) return;
    setIsUploadingPhoto(true);

    try {
      let finalUrl = photoPreviewUrl;

      if (photoUploadFile) {
        const formData = new FormData();
        const compressed = await compressImageIfNeeded(photoUploadFile);
        formData.append("file", compressed, photoUploadFile.name);

        const res = await fetch("/api/upload", {
          method: "POST",
          body: formData,
        });

        if (res.ok) {
          const data = await res.json();
          finalUrl = data.url;
        }
      }

      const defaultTitle =
        photoTagType === "interior"
          ? "Inside / Interior Photograph"
          : photoTagType === "storefront"
          ? "Storefront & Exterior View"
          : "Archival Photograph";

      const newMedia: ArchivalMedia = {
        id: `media-photo-${Date.now()}`,
        bookstoreId: initialData.id,
        mediaType: "photo",
        imageUrl: finalUrl,
        caption: photoTitle.trim() || defaultTitle,
        sourcePublication: photoSource.trim() || null,
        publicationDate: photoDate.trim() || null,
        transcriptionText: photoInfo.trim() || null,
        isStorefront: photoIsCarousel,
        mediaTag: photoIsCarousel ? photoTagType : null,
        displayOrder: mediaList.length,
        createdAt: new Date().toISOString(),
      };

      setMediaList((prev) => [newMedia, ...prev]);
      setActivePhotoIdx(0);
      setIsPhotoModalOpen(false);
      setPhotoUploadFile(null);
      setPhotoPreviewUrl("");
      setPhotoTitle("");
      setPhotoDate(String(yearOpened || ""));
      setPhotoInfo("");
      setPhotoSource("");
      setPhotoTagType("storefront");
      setPhotoIsCarousel(true);
      setActiveMediaTab("photos");
    } catch (err) {
      console.error("Failed to upload photo:", err);
      alert("Failed to upload photo. Please try again.");
    } finally {
      setIsUploadingPhoto(false);
    }
  };

  const handleAddImagesFromSearch = (selected: SelectedImagePayload[]) => {
    const newMediaItems: ArchivalMedia[] = selected.map((item, idx) => ({
      id: `media-search-${Date.now()}-${idx}`,
      bookstoreId: initialData.id,
      mediaType: "photo",
      imageUrl: item.url,
      caption: item.title,
      sourcePublication: item.source || null,
      publicationDate: item.year || String(yearOpened || ""),
      transcriptionText: item.description || null,
      isStorefront: item.mediaTag === "storefront" || item.mediaTag === "interior",
      mediaTag: item.mediaTag,
      displayOrder: mediaList.length + idx,
      createdAt: new Date().toISOString(),
    }));

    setMediaList((prev) => [...newMediaItems, ...prev]);
    setActivePhotoIdx(0);
    setActiveMediaTab("photos");
  };


  // Bulk Media Drag and Drop
  const handleBulkMediaUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    setIsBulkUploading(true);
    setBulkStatus(`Processing and uploading ${files.length} items...`);

    const uploadedItems: ArchivalMedia[] = [];

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      try {
        const parsed = parseClippingFilename(file.name);
        const compressed = await compressImageIfNeeded(file);

        // Upload to server
        const formData = new FormData();
        formData.append("file", compressed, file.name);

        const res = await fetch("/api/upload", {
          method: "POST",
          body: formData,
        });

        let imageUrl = "";
        if (res.ok) {
          const uploadRes = await res.json();
          imageUrl = uploadRes.url;
        } else {
          imageUrl = await new Promise((resolve) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result as string);
            reader.readAsDataURL(compressed);
          });
        }

        // Auto-detect if name contains "storefront" or "inside" or "interior"
        const isPhotoName = /storefront|exterior|interior|inside|facade|shopfront|photo/i.test(file.name);

        const newMediaItem: ArchivalMedia = {
          id: `media-bulk-${Date.now()}-${i}`,
          bookstoreId: initialData.id,
          mediaType: isPhotoName ? "photo" : parsed.sourcePublication ? "newspaper" : "photo",
          imageUrl: imageUrl,
          caption: parsed.caption || file.name,
          sourcePublication: parsed.sourcePublication || null,
          publicationDate: parsed.publicationDate || null,
          transcriptionText: null,
          isStorefront: isPhotoName,
          mediaTag: /interior|inside/i.test(file.name) ? "interior" : isPhotoName ? "storefront" : null,
          displayOrder: mediaList.length + i,
          createdAt: new Date().toISOString(),
        };
        uploadedItems.push(newMediaItem);
      } catch (err) {
        console.error(`Failed to process ${file.name}:`, err);
      }
    }

    setMediaList((prev) => [...prev, ...uploadedItems]);
    setIsBulkUploading(false);
    setBulkStatus(`Successfully added ${uploadedItems.length} archival items!`);
    setTimeout(() => setBulkStatus(""), 4000);
    if (bulkInputRef.current) bulkInputRef.current.value = "";
  };

  const isItemInTimeline = (media: ArchivalMedia): boolean => {
    return timelineEvents.some(
      (ev) =>
        (media.id && ev.mediaId === media.id) ||
        (media.id && ev.id === `ev-${media.id}`) ||
        (media.id && ev.id.startsWith(`ev-${media.id}-`)) ||
        (media.imageUrl && ev.mediaUrl === media.imageUrl)
    );
  };

  const handleToggleTimelineForMedia = (media: ArchivalMedia, willAdd: boolean) => {
    if (willAdd) {
      const matchYear = (text?: string | null): number => {
        if (!text) return 1950;
        const normalized = text.replace(/[_/\\.-]/g, " ");
        const m = normalized.match(/\b(18\d{2}|19\d{2}|20\d{2})\b/);
        return m ? parseInt(m[1], 10) : 1950;
      };

      const year =
        matchYear(media.publicationDate) !== 1950
          ? matchYear(media.publicationDate)
          : matchYear(media.caption);

      const label = (
        media.caption ||
        media.sourcePublication ||
        "Archival Press Clipping"
      ).toUpperCase();

      const pubName = media.sourcePublication || "press archives";
      const dateText = media.publicationDate || String(year);
      const description = `Historical press documentation published in ${pubName} (${dateText}).`;

      const milestoneId = `ev-${media.id}`;
      const newEvent: CustomTimelineEvent = {
        id: milestoneId,
        year,
        label,
        description,
        type: "press",
        mediaId: media.id,
        mediaUrl: media.imageUrl,
        mediaCaption: label,
      };

      setTimelineEvents((prev) => {
        const filtered = prev.filter(
          (ev) =>
            ev.mediaId !== media.id &&
            ev.id !== milestoneId &&
            !ev.id.startsWith(`ev-${media.id}-`) &&
            (!media.imageUrl || ev.mediaUrl !== media.imageUrl)
        );
        return [...filtered, newEvent].sort((a, b) => a.year - b.year);
      });
    } else {
      setTimelineEvents((prev) =>
        prev.filter(
          (ev) =>
            !(
              (media.id && ev.mediaId === media.id) ||
              (media.id && ev.id === `ev-${media.id}`) ||
              (media.id && ev.id.startsWith(`ev-${media.id}-`)) ||
              (media.imageUrl && ev.mediaUrl === media.imageUrl)
            )
        )
      );
    }
  };

  // Timeline Event Management
  const openAddEventModal = () => {
    setEditingEventId(null);
    setEventYear(String(yearOpened || "1950"));
    setEventLabel("");
    setEventDescription("");
    setEventMediaId("");
    setEventModalOpen(true);
  };

  const openEditEventModal = (ev: TimelineEvent) => {
    setEditingEventId(ev.id);
    setEventYear(String(ev.year));
    setEventLabel(ev.label);
    setEventDescription(ev.description);
    setEventMediaId(ev.mediaId || (ev.media ? ev.media.id : ""));
    setEventModalOpen(true);
  };

  const handleSaveEvent = () => {
    if (!eventYear || !eventDescription.trim()) return;

    const parsedYear = parseInt(eventYear, 10) || 1950;
    const selectedMedia = mediaList.find((m) => m.id === eventMediaId) || null;

    if (editingEventId) {
      // Update existing
      setTimelineEvents((prev) =>
        prev
          .map((ev) =>
            ev.id === editingEventId
              ? {
                  ...ev,
                  year: parsedYear,
                  label: eventLabel.trim() || eventDescription.trim(),
                  description: eventDescription.trim(),
                  mediaId: eventMediaId || undefined,
                  mediaUrl: selectedMedia?.imageUrl,
                  mediaCaption: selectedMedia?.caption,
                }
              : ev
          )
          .sort((a, b) => a.year - b.year)
      );
    } else {
      // Add new
      const newEv: CustomTimelineEvent = {
        id: `ev-custom-${Date.now()}`,
        year: parsedYear,
        label: eventLabel.trim() || eventDescription.trim(),
        description: eventDescription.trim(),
        mediaId: eventMediaId || undefined,
        mediaUrl: selectedMedia?.imageUrl,
        mediaCaption: selectedMedia?.caption,
        type: "milestone",
      };

      setTimelineEvents((prev) => [...prev, newEv].sort((a, b) => a.year - b.year));
    }

    setEventModalOpen(false);
  };

  const handleDeleteEvent = (id: string) => {
    setTimelineEvents((prev) => {
      let current = prev;
      if (current.length === 0) {
        current = [
          {
            id: "ev-founding",
            year: initialData.yearOpened,
            label: "Grand Opening",
            description: initialData.streetAddress
              ? `${initialData.streetAddress}, ${initialData.city}`
              : `Established in ${initialData.city}`,
            type: "opening",
          },
        ];
        mediaList.forEach((m, idx) => {
          if (m.publicationDate) {
            const yearMatch = m.publicationDate.match(/\b(18\d{2}|19\d{2}|20\d{2})\b/);
            if (yearMatch) {
              current.push({
                id: `ev-media-${m.id || idx}`,
                year: parseInt(yearMatch[0], 10),
                label: m.sourcePublication || m.caption || "Press Clipping",
                description: m.caption || `Historical documentation from ${m.publicationDate}.`,
                type: "press",
                mediaId: m.id,
                mediaUrl: m.imageUrl,
                mediaCaption: m.caption || undefined,
              });
            }
          }
        });
      }

      return current.filter((ev) => {
        if (ev.id === id) return false;
        if (
          ev.mediaId &&
          (ev.mediaId === id ||
            `ev-${ev.mediaId}` === id ||
            `ev-media-${ev.mediaId}` === id ||
            id.startsWith(`ev-media-${ev.mediaId}`) ||
            id.startsWith(`ev-${ev.mediaId}`))
        ) {
          return false;
        }
        return true;
      });
    });
  };

  // Save All Changes to Database
  const handleSaveAll = async () => {
    setIsSaving(true);
    setSaveError("");
    setSaveSuccess(false);

    try {
      const isOnline = storeType === "online";
      const isChain = storeType === "chain";
      const primaryLoc = locations[0];
      const resolvedCity = isOnline ? "" : (primaryLoc?.city?.trim() || city.trim());
      const resolvedState = isOnline
        ? null
        : (primaryLoc?.stateProvince?.trim() || stateProvince.trim() || null);
      const resolvedCountry = isOnline
        ? (country.trim() || "United States")
        : (primaryLoc?.country?.trim() || country.trim() || "United States");
      const resolvedStreet = isOnline
        ? null
        : (primaryLoc?.streetAddress?.trim() || streetAddress.trim() || null);
      const normalizedLocations = locations.map((loc, idx) =>
        idx === 0
          ? {
              ...loc,
              streetAddress: loc.streetAddress?.trim() || resolvedStreet || "",
              city: loc.city?.trim() || resolvedCity,
              stateProvince: loc.stateProvince?.trim() || resolvedState || "",
              country: loc.country?.trim() || resolvedCountry,
            }
          : loc
      );
      const hasAnyPhysicalLocation = normalizedLocations.some(
        (l) => Boolean(l.streetAddress?.trim() || l.city?.trim())
      );
      const payload = {
        bookstore: {
          id: initialData.id,
          name: name.trim(),
          storeType,
          formerNames: formerNames.trim() || null,
          predecessorId: predecessorId || null,
          city: resolvedCity,
          stateProvince: resolvedState,
          country: resolvedCountry,
          streetAddress: resolvedStreet,
          locations: isOnline
            ? null
            : isChain && !hasAnyPhysicalLocation
              ? null
              : normalizedLocations,
          isFlagship: isFlagship,
          flagshipId: isFlagship ? null : flagshipId || null,
          chainName: chainName.trim() || null,
          branchLabel: branchLabel.trim() || null,
          yearOpened: Number(yearOpened) || 1900,
          yearClosed: isStillOperating ? null : Number(yearClosed) || null,
          isStillOperating: isStillOperating,
          websiteUrl: websiteUrl.trim() || null,
          historicalBlurb: historicalBlurb.trim(),
          timelineEvents: timelineEvents,
        },
        archivalMedia: mediaList,
      };

      const res = await fetch(`/api/bookstores/${initialData.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const errorData = await res.json();
        throw new Error(errorData.error || "Failed to save dossier");
      }

      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 4000);
      router.refresh();
    } catch (err: any) {
      setSaveError(err.message || "Failed to save bookstore");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-8 max-w-7xl mx-auto pb-24">
      {/* 1. Top Action & Navigation Bar */}
      <div className="sticky top-2 z-30 flex items-center justify-between p-3.5 bg-white/95 backdrop-blur-md border border-[#E8E2D5] rounded-2xl shadow-md">
        <div className="flex items-center gap-3">
          <Link
            href="/admin"
            className="inline-flex items-center gap-1.5 text-xs font-serif text-stone-600 hover:text-stone-900 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Curator's Cabinet</span>
          </Link>
          <span className="text-stone-300">|</span>
          <Link
            href={`/bookstores/${initialData.id}`}
            target="_blank"
            className="inline-flex items-center gap-1 text-xs font-serif text-[#F43F7A] hover:underline font-semibold"
          >
            <span>View Public Page</span>
            <ExternalLink className="w-3 h-3" />
          </Link>
        </div>

        <div className="flex items-center gap-3">
          {saveSuccess && (
            <span className="inline-flex items-center gap-1.5 text-xs font-serif font-bold text-[#10B981] bg-[#10B981]/10 px-3 py-1.5 rounded-xl border border-[#10B981]/30 animate-fade-in">
              <CheckCircle2 className="w-4 h-4 text-[#10B981]" />
              <span>Dossier Saved!</span>
            </span>
          )}

          {saveError && (
            <span className="text-xs font-serif text-rose-700 bg-rose-50 px-2.5 py-1 rounded-lg border border-rose-200">
              {saveError}
            </span>
          )}

          <Button
            onClick={handleSaveAll}
            disabled={isSaving}
            className="bg-[#F43F7A] hover:bg-[#F43F7A]/90 text-white shadow-sm gap-1.5"
            size="sm"
          >
            {isSaving ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>Saving...</span>
              </>
            ) : (
              <>
                <Save className="w-3.5 h-3.5" />
                <span>Save All Changes</span>
              </>
            )}
          </Button>
        </div>
      </div>

      {/* 2. Editable Bookstore Masthead Header */}
      <div className="p-6 sm:p-8 rounded-2xl bg-white border border-[#E8E2D5] shadow-xs space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-6">
          {/* Bookstore Name & Status */}
          <div className="flex-1 space-y-3">
            <div>
              <label className="block text-[11px] font-mono uppercase tracking-wider text-stone-500 mb-1">
                Bookstore Name
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Bookstore Name"
                className="font-serif text-2xl sm:text-3xl font-bold text-stone-900 w-full px-3 py-1.5 bg-[#FAF8F5] border border-[#E8E2D5] rounded-xl focus:outline-none focus:border-[#2563EB]"
              />
            </div>

            {/* Operating Status Toggle */}
            <div className="flex items-center gap-3 pt-1">
              <span className="text-xs font-mono uppercase tracking-wider text-stone-500">Status:</span>
              <div className="inline-flex rounded-xl bg-[#FAF8F5] p-1 border border-[#E8E2D5]">
                <button
                  type="button"
                  onClick={() => setIsStillOperating(true)}
                  className={`px-3 py-1 rounded-lg text-xs font-mono font-bold transition-all cursor-pointer ${
                    isStillOperating
                      ? "bg-[#10B981] text-white shadow-xs"
                      : "text-stone-500 hover:text-stone-900"
                  }`}
                >
                  STILL OPERATING
                </button>
                <button
                  type="button"
                  onClick={() => setIsStillOperating(false)}
                  className={`px-3 py-1 rounded-lg text-xs font-mono font-bold transition-all cursor-pointer ${
                    !isStillOperating
                      ? "bg-[#F43F7A] text-white shadow-xs"
                      : "text-stone-500 hover:text-stone-900"
                  }`}
                >
                  CLOSED
                </button>
              </div>

              {!isStillOperating && (
                <div className="flex items-center gap-1.5 ml-2">
                  <span className="text-xs font-mono text-stone-500">Closed Year:</span>
                  <input
                    type="number"
                    value={yearClosed}
                    onChange={(e) => setYearClosed(e.target.value)}
                    placeholder="e.g. 2007"
                    className="w-24 px-2.5 py-1 text-xs font-mono bg-[#FAF8F5] border border-[#E8E2D5] rounded-lg text-stone-900 focus:outline-none focus:border-[#2563EB]"
                  />
                </div>
              )}
            </div>

            {/* Store Type Selector */}
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <span className="text-xs font-mono uppercase tracking-wider text-stone-500">Store Type:</span>
              <div className="inline-flex flex-wrap rounded-xl bg-[#FAF8F5] p-1 border border-[#E8E2D5] gap-1">
                {STORE_TYPE_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setStoreType(opt.value)}
                    className={`px-3 py-1 rounded-lg text-xs font-mono font-bold transition-all cursor-pointer ${
                      storeType === opt.value
                        ? "bg-[#2563EB] text-white shadow-xs"
                        : "text-stone-500 hover:text-stone-900"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Core Metadata Fields */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 shrink-0 lg:max-w-md">
            <div>
              <label className="block text-[10px] font-mono uppercase tracking-wider text-stone-500 mb-1">
                Year Opened *
              </label>
              <input
                type="number"
                value={yearOpened}
                onChange={(e) => setYearOpened(e.target.value)}
                placeholder="1920"
                className="w-full px-3 py-1.5 text-xs font-mono bg-[#FAF8F5] border border-[#E8E2D5] rounded-xl text-stone-900 focus:outline-none focus:border-[#2563EB]"
              />
            </div>

            <div>
              <label className="block text-[10px] font-mono uppercase tracking-wider text-stone-500 mb-1">
                Website URL
              </label>
              <input
                type="url"
                value={websiteUrl}
                onChange={(e) => setWebsiteUrl(e.target.value)}
                placeholder="https://..."
                className="w-full px-3 py-1.5 text-xs font-mono bg-[#FAF8F5] border border-[#E8E2D5] rounded-xl text-stone-900 focus:outline-none focus:border-[#2563EB]"
              />
            </div>
          </div>
        </div>

        {/* Name Changes & Bookstore Lineage */}
        <div className="pt-4 border-t border-[#E8E2D5] grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-[10px] font-mono uppercase tracking-wider text-stone-500 mb-1">
              Formerly Known As (Previous Name / Alias)
            </label>
            <input
              type="text"
              value={formerNames}
              onChange={(e) => setFormerNames(e.target.value)}
              placeholder="e.g. Smith's Used Books (1982–1998)"
              className="w-full px-3 py-1.5 text-xs font-serif bg-[#FAF8F5] border border-[#E8E2D5] rounded-xl text-stone-900 focus:outline-none focus:border-[#2563EB]"
            />
          </div>

          <div>
            <label className="block text-[10px] font-mono uppercase tracking-wider text-stone-500 mb-1">
              Preceded By (Previous Bookstore in This Space)
            </label>
            <select
              value={predecessorId}
              onChange={(e) => setPredecessorId(e.target.value)}
              className="w-full px-3 py-1.5 text-xs font-serif bg-[#FAF8F5] border border-[#E8E2D5] rounded-xl text-stone-900 focus:outline-none focus:border-[#2563EB]"
            >
              <option value="">— None (No Previous Bookstore Linked) —</option>
              {allStores
                .filter((s) => s.id !== initialData.id)
                .map((store) => (
                  <option key={store.id} value={store.id}>
                    {store.name}
                    {store.city ? ` — ${store.city}` : ""}
                    {store.stateProvince ? `, ${store.stateProvince}` : ""} ({store.yearOpened}–{store.isStillOperating ? "Present" : store.yearClosed || "Closed"})
                  </option>
                ))}
            </select>
          </div>
        </div>
      </div>

      {/* 2.3 Multi-Location / Sister Stores */}
      {storeType !== "online" && (
      <section className="p-6 sm:p-8 rounded-2xl bg-white border border-[#E8E2D5] shadow-xs space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#E8E2D5]">
          <div className="space-y-1">
            <h2 className="font-serif text-lg font-bold text-stone-900 flex items-center gap-2">
              <Network className="w-4 h-4 text-[#2563EB]" />
              <span>Multi-Location / Sister Stores</span>
            </h2>
            <p className="text-xs font-serif text-stone-500">
              Each sister or branch storefront has its own bookstore page. Link them together into one family here.
            </p>
          </div>

          {multiLocationMode === "flagship" && (
            <Link
              href={`/admin/bookstores/new?flagshipId=${initialData.id}&chainName=${encodeURIComponent(chainName || name)}&storeType=${storeType}`}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-50 text-[#2563EB] border border-blue-200 hover:bg-blue-100 text-xs font-serif font-bold transition-all shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>+ Add Sister / Branch Store</span>
            </Link>
          )}
        </div>

        {/* 3-Mode Selector */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {(
            [
              {
                id: "single",
                title: "Single Store",
                desc: "Standalone bookstore with no separate sister or branch locations.",
              },
              {
                id: "flagship",
                title: "Flagship / Original Store",
                desc: "Primary location that other sister or branch stores link back to.",
              },
              {
                id: "branch",
                title: "Sister / Branch Store",
                desc: "A sibling or branch location linked to a parent flagship store.",
              },
            ] as const
          ).map((opt) => {
            const active = multiLocationMode === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  setMultiLocationMode(opt.id);
                  if (opt.id === "single") {
                    setIsFlagship(false);
                    setFlagshipId("");
                    setBranchLabel("");
                    setChainName("");
                  } else if (opt.id === "flagship") {
                    setIsFlagship(true);
                    setFlagshipId("");
                    if (!branchLabel) setBranchLabel("Flagship Store");
                  } else {
                    setIsFlagship(false);
                    if (branchLabel === "Flagship Store" || branchLabel === "1st Location (Flagship)") {
                      setBranchLabel("");
                    }
                  }
                }}
                className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer ${
                  active
                    ? opt.id === "branch"
                      ? "bg-amber-50/80 border-[#F59E0B] ring-1 ring-[#F59E0B]/20"
                      : "bg-blue-50/80 border-[#2563EB] ring-1 ring-[#2563EB]/20"
                    : "bg-[#FAF8F5] border-[#E8E2D5] hover:border-stone-400"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-serif font-bold text-stone-900">{opt.title}</span>
                  {active && (
                    <span
                      className={`px-1.5 py-0.5 rounded text-[9px] font-mono font-bold text-white uppercase ${
                        opt.id === "branch" ? "bg-[#F59E0B]" : "bg-[#2563EB]"
                      }`}
                    >
                      Active
                    </span>
                  )}
                </div>
                <p className="text-[11px] font-sans text-stone-500 mt-1 leading-snug">{opt.desc}</p>
              </button>
            );
          })}
        </div>

        {/* Flagship Family Name */}
        {multiLocationMode === "flagship" && (
          <div className="p-4 rounded-xl bg-blue-50/40 border border-blue-200/80 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-mono text-stone-600 mb-1">
                FAMILY / BRAND NAME (OPTIONAL)
              </label>
              <input
                type="text"
                data-1p-ignore
                autoComplete="off"
                placeholder="e.g. Pegasus Books, Green Apple Books, Borders"
                value={chainName}
                onChange={(e) => setChainName(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-[#E8E2D5] rounded-lg text-stone-900 focus:outline-none focus:ring-2 focus:ring-[#2563EB]/30 font-serif"
              />
            </div>
            <div className="flex items-center text-xs font-serif text-stone-600">
              Click &ldquo;+ Add Sister / Branch Store&rdquo; above to add a linked sister location, or link an existing bookstore to this flagship.
            </div>
          </div>
        )}

        {/* Sister / Branch Details */}
        {multiLocationMode === "branch" && (
          <div className="p-4 rounded-xl bg-amber-50/40 border border-amber-200/80 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-mono font-bold text-stone-700 mb-1">
                PARENT FLAGSHIP STORE *
              </label>
              <select
                value={flagshipId}
                onChange={(e) => {
                  const nextId = e.target.value;
                  const parentStore = allStores.find((s) => s.id === nextId);
                  setFlagshipId(nextId);
                  setIsFlagship(false);
                  if (parentStore && normalizeStoreType(parentStore.storeType) === "chain") {
                    setStoreType("chain");
                  }
                  if (parentStore && !chainName) {
                    setChainName(parentStore.chainName || parentStore.name);
                  }
                }}
                className="w-full px-3 py-2 text-sm bg-white border border-[#E8E2D5] rounded-lg text-stone-900 focus:outline-none focus:ring-2 focus:ring-[#F59E0B]/30 font-serif"
              >
                <option value="">— Select Parent Flagship Store —</option>
                {allStores
                  .filter((s) => s.id !== initialData.id)
                  .map((store) => (
                    <option key={store.id} value={store.id}>
                      {store.name}
                      {store.city ? ` — ${store.city}` : ""}
                      {store.stateProvince ? `, ${store.stateProvince}` : ""} {store.isFlagship ? "★ (Flagship)" : ""}
                    </option>
                  ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-mono text-stone-600 mb-1">
                LOCATION LABEL / SUBTITLE
              </label>
              <input
                type="text"
                data-1p-ignore
                autoComplete="off"
                placeholder="e.g. College Ave, Downtown Berkeley, State St."
                value={branchLabel}
                onChange={(e) => setBranchLabel(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-[#E8E2D5] rounded-lg text-stone-900 focus:outline-none focus:ring-2 focus:ring-[#F59E0B]/30 font-serif"
              />
            </div>

            <div>
              <label className="block text-xs font-mono text-stone-600 mb-1">
                FAMILY / BRAND NAME (OPTIONAL)
              </label>
              <input
                type="text"
                data-1p-ignore
                autoComplete="off"
                placeholder="e.g. Pegasus Books, Borders"
                value={chainName}
                onChange={(e) => setChainName(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-[#E8E2D5] rounded-lg text-stone-900 focus:outline-none focus:ring-2 focus:ring-[#F59E0B]/30 font-serif"
              />
            </div>
          </div>
        )}
      </section>
      )}

      {/* 2.5 Address & Relocation History Editor */}
      {storeType === "online" ? (
        <section className="p-5 sm:p-6 rounded-2xl bg-[#2563EB]/5 border border-[#2563EB]/20 flex items-start gap-3">
          <Globe className="w-5 h-5 text-[#2563EB] shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="text-xs font-mono font-bold text-[#2563EB] uppercase tracking-wider">
              Online-Only Bookstore — No Physical Address Required
            </p>
            <p className="text-xs font-serif text-stone-600">
              Physical addresses and Google Maps are hidden for Online-Only bookstores. Enter the store&apos;s website URL in the header above.
            </p>
          </div>
        </section>
      ) : (
      <section className="p-6 sm:p-8 rounded-2xl bg-white border border-[#E8E2D5] shadow-xs space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#E8E2D5] pb-4">
          <div className="space-y-1">
            <h2 className="font-serif text-lg font-bold text-stone-900 flex items-center gap-2">
              <MapPin className="w-4 h-4 text-[#F43F7A]" />
              <span>Address &amp; Relocation History</span>
            </h2>
            <p className="text-xs font-serif text-stone-500">
              Track physical addresses for this bookstore over time if it moved. (For separate sister or branch stores, use Multi-Location / Sister Stores above.)
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => addLocation()}
              className="gap-1.5 text-xs border-[#F43F7A]/30 text-[#F43F7A] hover:bg-[#F43F7A]/10"
            >
              <PlusCircle className="w-3.5 h-3.5" />
              <span>+ Add Relocated Address</span>
            </Button>
          </div>
        </div>

        {/* Location Cards */}
        <div className="space-y-4">
          {locations.map((loc, idx) => (
            <div
              key={loc.id || idx}
              className="p-5 rounded-xl border border-[#E8E2D5] bg-[#FAF8F5] space-y-4 relative"
            >
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E8E2D5]/80 pb-3">
                <div className="flex items-center gap-2">
                  <span className="w-6 h-6 rounded-full bg-[#F43F7A]/10 text-[#F43F7A] flex items-center justify-center font-mono text-xs font-bold">
                    {idx + 1}
                  </span>
                  <input
                    type="text"
                    value={loc.label}
                    onChange={(e) => updateLocation(idx, { label: e.target.value })}
                    placeholder="e.g. 1st Location (Flagship)"
                    className="font-serif font-bold text-sm text-stone-900 bg-white px-2.5 py-1 border border-[#E8E2D5] rounded-lg"
                  />
                  {loc.isMovedFrom && (
                    <span className="text-[10px] font-mono font-bold bg-[#F59E0B]/20 text-[#F59E0B] px-2 py-0.5 rounded-full border border-[#F59E0B]/40">
                      RELOCATED
                    </span>
                  )}
                  {loc.isCurrent && (
                    <span className="text-[10px] font-mono font-bold bg-[#10B981]/20 text-[#10B981] px-2 py-0.5 rounded-full border border-[#10B981]/40">
                      CURRENT / OPERATING
                    </span>
                  )}
                </div>

                {locations.length > 1 && (
                  <button
                    type="button"
                    onClick={() => removeLocation(idx)}
                    title="Remove this address"
                    className="p-1.5 rounded-lg text-stone-400 hover:text-rose-700 hover:bg-rose-50 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-[10px] font-mono uppercase tracking-wider text-stone-500 mb-1">
                    Street Address *
                  </label>
                  <input
                    type="text"
                    value={loc.streetAddress}
                    onChange={(e) => updateLocation(idx, { streetAddress: e.target.value })}
                    placeholder="e.g. 261 Columbus Avenue"
                    className="w-full px-3 py-1.5 text-xs font-serif bg-white border border-[#E8E2D5] rounded-lg text-stone-900 focus:outline-none focus:border-[#2563EB]"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-mono uppercase tracking-wider text-stone-500 mb-1">
                    City *
                  </label>
                  <input
                    type="text"
                    value={loc.city}
                    onChange={(e) => updateLocation(idx, { city: e.target.value })}
                    placeholder="San Francisco"
                    className="w-full px-3 py-1.5 text-xs font-serif bg-white border border-[#E8E2D5] rounded-lg text-stone-900 focus:outline-none focus:border-[#2563EB]"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-mono uppercase tracking-wider text-stone-500 mb-1">
                    State / Province
                  </label>
                  <input
                    type="text"
                    value={loc.stateProvince || ""}
                    onChange={(e) => updateLocation(idx, { stateProvince: e.target.value })}
                    placeholder="CA"
                    className="w-full px-3 py-1.5 text-xs font-serif bg-white border border-[#E8E2D5] rounded-lg text-stone-900 focus:outline-none focus:border-[#2563EB]"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-mono uppercase tracking-wider text-stone-500 mb-1">
                    Country
                  </label>
                  <input
                    type="text"
                    list="country-suggestions"
                    value={loc.country || "United States"}
                    onChange={(e) => updateLocation(idx, { country: e.target.value })}
                    placeholder="United States"
                    className="w-full px-3 py-1.5 text-xs font-serif bg-white border border-[#E8E2D5] rounded-lg text-stone-900 focus:outline-none focus:border-[#2563EB]"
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
                  <label className="block text-[10px] font-mono uppercase tracking-wider text-stone-500 mb-1">
                    Years at this Address
                  </label>
                  <input
                    type="text"
                    value={loc.yearsActive || ""}
                    onChange={(e) => updateLocation(idx, { yearsActive: e.target.value })}
                    placeholder="e.g. 1953–1970 or Present"
                    className="w-full px-3 py-1.5 text-xs font-mono bg-white border border-[#E8E2D5] rounded-lg text-stone-900 focus:outline-none focus:border-[#2563EB]"
                  />
                </div>

                <div className="sm:col-span-2 flex flex-wrap items-center gap-4 pt-4">
                  <label className="inline-flex items-center gap-2 cursor-pointer text-xs font-serif text-stone-900">
                    <input
                      type="checkbox"
                      checked={Boolean(loc.isMovedFrom)}
                      onChange={(e) => updateLocation(idx, { isMovedFrom: e.target.checked })}
                      className="rounded text-[#F43F7A] focus:ring-[#2563EB]"
                    />
                    <span>Relocated from this location (Moved)</span>
                  </label>

                  <label className="inline-flex items-center gap-2 cursor-pointer text-xs font-serif text-stone-900">
                    <input
                      type="checkbox"
                      checked={Boolean(loc.isCurrent)}
                      onChange={(e) => updateLocation(idx, { isCurrent: e.target.checked })}
                      className="rounded text-[#10B981] focus:ring-[#2563EB]"
                    />
                    <span>Currently operating at this location</span>
                  </label>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>
      )}

      {/* 3. Hero Showcase: Storefront Photo (Left) & Cataloged Bookmarks (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Column: Storefront Photo & Storefront Management */}
        <div className="lg:col-span-7 flex flex-col items-center space-y-3">
          <div className="relative w-full rounded-2xl bg-stone-900 border border-[#E8E2D5] overflow-hidden shadow-xs flex items-center justify-center p-2 sm:p-3">
            {currentPhoto ? (
              <div className="relative w-full h-[320px] sm:h-[400px] flex items-center justify-center">
                <Image
                  src={currentPhoto.imageUrl}
                  alt={currentPhoto.caption || `${name} Storefront`}
                  fill
                  unoptimized
                  className="object-contain object-center"
                />

                {/* Badge for Storefront vs Interior */}
                <div className="absolute top-2 left-2 px-2.5 py-1 rounded-full bg-black/70 backdrop-blur-xs border border-white/20 text-white font-mono text-[10px] font-bold tracking-wider uppercase">
                  {currentPhoto.mediaTag === "interior" ? "Inside / Interior" : "Storefront Photo"}
                </div>

                {/* Carousel navigation */}
                {storefrontPhotos.length > 1 && (
                  <>
                    <button
                      type="button"
                      onClick={() =>
                        setActivePhotoIdx((prev) => (prev - 1 + storefrontPhotos.length) % storefrontPhotos.length)
                      }
                      aria-label="Previous photo"
                      className="absolute left-2 top-1/2 -translate-y-1/2 p-2 rounded-full bg-black/60 hover:bg-black/80 text-white border border-white/20 transition-all cursor-pointer shadow-md"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setActivePhotoIdx((prev) => (prev + 1) % storefrontPhotos.length)
                      }
                      aria-label="Next photo"
                      className="absolute right-2 top-1/2 -translate-y-1/2 p-2 rounded-full bg-black/60 hover:bg-black/80 text-white border border-white/20 transition-all cursor-pointer shadow-md"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </>
                )}

                {/* Remove current storefront photo button */}
                <button
                  type="button"
                  onClick={() => removeStorefrontPhoto(currentPhoto.id)}
                  title="Remove from photo carousel"
                  className="absolute top-2 right-2 p-1.5 rounded-lg bg-black/70 hover:bg-rose-900 text-white border border-white/20 transition-colors cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ) : (
              <div className="w-full h-72 flex flex-col items-center justify-center text-xs font-serif text-stone-400 gap-2">
                <Camera className="w-8 h-8 text-stone-500" />
                <span>No storefront or inside photos attached yet</span>
              </div>
            )}
          </div>

          {/* Storefront Details (Year & Caption) & Add Storefront Button */}
          <div className="w-full p-4 rounded-xl bg-white border border-[#E8E2D5] shadow-xs flex flex-col sm:flex-row items-center justify-between gap-3">
            {currentPhoto ? (
              <div className="flex flex-1 items-center gap-2 w-full">
                <div className="w-28">
                  <label className="block text-[9px] font-mono text-stone-500 uppercase">Photo Year</label>
                  <input
                    type="text"
                    value={currentPhoto.publicationDate || ""}
                    onChange={(e) => updateCurrentStorefrontMeta("publicationDate", e.target.value)}
                    placeholder="e.g. 1950"
                    className="w-full px-2 py-1 text-xs font-mono bg-[#FAF8F5] border border-[#E8E2D5] rounded-lg text-stone-900"
                  />
                </div>
                <div className="flex-1">
                  <label className="block text-[9px] font-mono text-stone-500 uppercase">Caption / Note</label>
                  <input
                    type="text"
                    value={currentPhoto.caption || ""}
                    onChange={(e) => updateCurrentStorefrontMeta("caption", e.target.value)}
                    placeholder="Storefront exterior"
                    className="w-full px-2 py-1 text-xs font-serif bg-[#FAF8F5] border border-[#E8E2D5] rounded-lg text-stone-900"
                  />
                </div>
              </div>
            ) : (
              <span className="text-xs font-serif text-stone-500">Add a storefront or interior photo to showcase on the dossier.</span>
            )}

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setIsFindImagesOpen(true)}
                className="gap-1.5 shrink-0 border-[#2563EB]/40 text-[#2563EB] hover:bg-[#2563EB]/10 cursor-pointer shadow-2xs"
              >
                <Search className="w-3.5 h-3.5" />
                <span>Find Images</span>
              </Button>

              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setIsPhotoModalOpen(true)}
                className="gap-1.5 shrink-0 border-[#F43F7A]/30 text-[#F43F7A] hover:bg-[#F43F7A]/10 cursor-pointer shadow-2xs"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Storefront / Inside Photo</span>
              </Button>
            </div>
          </div>
        </div>

        {/* Right Column: Cataloged Bookmarks (~42%) */}
        <div className="lg:col-span-5 space-y-4">
          <div className="flex items-center justify-between border-b border-[#E8E2D5] pb-2">
            <h2 className="font-serif text-lg font-bold text-stone-900 flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-[#F43F7A]" />
              <span>Cataloged Bookmarks</span>
            </h2>
            <span className="text-xs font-mono text-stone-500">
              {initialData.bookmarks.length} {initialData.bookmarks.length === 1 ? "Specimen" : "Specimens"}
            </span>
          </div>

          {initialData.bookmarks.length === 0 ? (
            <div className="p-8 text-center rounded-xl bg-white border border-[#E8E2D5] text-xs font-serif text-stone-500">
              No bookmark specimens cataloged yet for this bookstore. Upload bookmarks via the main uploader.
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 pt-1">
              {initialData.bookmarks.map((bm) => (
                <button
                  key={bm.id}
                  type="button"
                  onClick={() => setSelectedBookmark({ ...bm, bookstore: initialData })}
                  className="group flex flex-col items-center text-center cursor-pointer p-2 rounded-xl bg-white hover:bg-[#FAF8F5] border border-[#E8E2D5] hover:border-[#F43F7A]/40 shadow-2xs hover:shadow-sm transition-all"
                >
                  <div className="relative w-full h-44 sm:h-52 mb-2 flex items-center justify-center overflow-hidden">
                    <Image
                      src={bm.frontImageUrl}
                      alt={bm.title}
                      fill
                      unoptimized
                      className="object-contain object-center group-hover:scale-105 transition-transform duration-200"
                    />
                  </div>
                  <h4 className="font-serif text-xs font-bold text-stone-900 group-hover:text-[#F43F7A] transition-colors line-clamp-1 w-full">
                    {bm.title}
                  </h4>
                  <span className="font-mono text-[11px] text-stone-500 mt-0.5">
                    {bm.dimensions}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* 4. Timeline Section (With Interactive In-Place Edit Controls) */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <h2 className="font-serif text-sm font-mono font-bold uppercase tracking-wider text-[#F43F7A]">
              Timeline
            </h2>
            <span className="text-xs font-serif text-stone-500 hidden sm:inline">
              Edit milestones directly or click "+ Add an Event"
            </span>
          </div>

          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={openAddEventModal}
            className="gap-1.5 border-[#F43F7A]/40 text-[#F43F7A] hover:bg-[#F43F7A]/10"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add an Event</span>
          </Button>
        </div>

        <BookstoreVerticalTimeline
          bookstore={{ ...initialData, archivalMedia: mediaList }}
          customEvents={timelineEvents}
          isEditable={true}
          onEditEvent={openEditEventModal}
          onDeleteEvent={handleDeleteEvent}
        />
      </section>

      {/* 5. Lower Section: Historical Narrative & Archival Press Gallery */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Column: Bookstore History Narrative */}
        <div className="lg:col-span-7 space-y-4">
          <section className="p-6 sm:p-8 rounded-2xl bg-white border border-[#E8E2D5] shadow-xs space-y-4">
            <div className="flex items-center justify-between border-b border-[#E8E2D5] pb-3">
              <h2 className="font-serif text-xl font-bold text-stone-900 flex items-center gap-2">
                <FileText className="w-5 h-5 text-[#F43F7A]" />
                <span>Bookstore History</span>
              </h2>

              <button
                type="button"
                onClick={() => setIsEditingBlurb(!isEditingBlurb)}
                className="inline-flex items-center gap-1.5 text-xs font-serif font-bold text-[#F43F7A] hover:underline cursor-pointer"
              >
                {isEditingBlurb ? (
                  <>
                    <Eye className="w-3.5 h-3.5" />
                    <span>Preview Story</span>
                  </>
                ) : (
                  <>
                    <Pencil className="w-3.5 h-3.5" />
                    <span>Edit History Text</span>
                  </>
                )}
              </button>
            </div>

            {isEditingBlurb ? (
              <div className="space-y-2">
                <textarea
                  value={historicalBlurb}
                  onChange={(e) => setHistoricalBlurb(e.target.value)}
                  rows={12}
                  placeholder="Write the historical narrative and cultural background of the bookstore (Markdown supported)..."
                  className="w-full p-4 text-sm font-serif bg-[#FAF8F5] border border-[#E8E2D5] rounded-xl text-stone-900 focus:outline-none focus:border-[#2563EB] leading-relaxed"
                />
                <p className="text-[11px] font-mono text-stone-500">
                  Supports Markdown headings (`###`), bold (`**bold**`), italics, and blockquotes.
                </p>
              </div>
            ) : (
              <div
                className="font-serif text-sm sm:text-base text-stone-700 leading-relaxed prose prose-stone max-w-none"
                dangerouslySetInnerHTML={{
                  __html: marked.parse(historicalBlurb || "*No historical narrative provided yet. Click 'Edit History Text' to add one.*") as string,
                }}
              />
            )}
          </section>
        </div>

        {/* Right Column: Archival Media Section (Separate Newspaper Clippings & Photos Tabs) */}
        <div className="lg:col-span-5 space-y-4">
          <section className="p-6 rounded-2xl bg-white border border-[#E8E2D5] shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#E8E2D5] pb-3">
              {/* Tab Selector */}
              <div className="flex items-center gap-1.5 p-0.5 rounded-lg bg-[#FAF8F5] border border-[#E8E2D5] text-xs font-serif">
                <button
                  type="button"
                  onClick={() => setActiveMediaTab("clippings")}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md transition-all cursor-pointer ${
                    activeMediaTab === "clippings"
                      ? "bg-white font-bold text-[#F43F7A] shadow-xs"
                      : "text-stone-500 hover:text-stone-900"
                  }`}
                >
                  <Newspaper className="w-3.5 h-3.5" />
                  <span>Clippings ({newspaperClippings.length})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveMediaTab("photos")}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md transition-all cursor-pointer ${
                    activeMediaTab === "photos"
                      ? "bg-white font-bold text-[#F43F7A] shadow-xs"
                      : "text-stone-500 hover:text-stone-900"
                  }`}
                >
                  <Camera className="w-3.5 h-3.5" />
                  <span>Photos ({photosList.length})</span>
                </button>
              </div>

              {/* Upload Buttons based on active tab */}
              {activeMediaTab === "clippings" ? (
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    ref={bulkInputRef}
                    type="file"
                    multiple
                    accept="image/*"
                    onChange={handleBulkMediaUpload}
                    className="hidden"
                    id="bulk-clipping-upload"
                  />
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => bulkInputRef.current?.click()}
                    disabled={isBulkUploading}
                    className="gap-1 text-xs border-[#F43F7A]/30 text-[#F43F7A] hover:bg-[#F43F7A]/10"
                  >
                    {isBulkUploading ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <UploadCloud className="w-3.5 h-3.5" />
                    )}
                    <span>Scan Clippings</span>
                  </Button>
                </div>
              ) : (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setIsPhotoModalOpen(true);
                    setPhotoTagType("storefront");
                    setPhotoIsCarousel(true);
                  }}
                  className="gap-1 text-xs border-[#F43F7A]/30 text-[#F43F7A] hover:bg-[#F43F7A]/10"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Photo</span>
                </Button>
              )}
            </div>

            {bulkStatus && (
              <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-serif text-emerald-800 flex items-center gap-2">
                <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                <span>{bulkStatus}</span>
              </div>
            )}

            {/* Tab 1: Newspaper Clippings (Automated Scanner & Parser) */}
            {activeMediaTab === "clippings" && (
              <div>
                {newspaperClippings.length === 0 ? (
                  <div className="p-6 text-center rounded-xl bg-[#FAF8F5] border border-dashed border-[#E8E2D5] text-xs font-serif text-stone-500">
                    No newspaper clippings attached yet. Click "Scan Clippings" to upload historical articles.
                  </div>
                ) : (
                  <div className="space-y-3 max-h-[520px] overflow-y-auto pr-1">
                    {newspaperClippings.map((media) => (
                      <div
                        key={media.id}
                        className="p-3 rounded-xl border border-[#E8E2D5] bg-[#FAF8F5] space-y-2.5"
                      >
                        <div className="flex items-start gap-3">
                          <div className="relative w-16 h-16 rounded bg-white overflow-hidden shrink-0 border border-[#E8E2D5]">
                            <Image
                              src={media.imageUrl}
                              alt={media.caption}
                              fill
                              unoptimized
                              className="object-cover"
                            />
                          </div>

                          <div className="flex-1 space-y-1.5 min-w-0">
                            <input
                              type="text"
                              value={media.caption}
                              onChange={(e) => {
                                const val = e.target.value;
                                setMediaList((prev) =>
                                  prev.map((m) => (m.id === media.id ? { ...m, caption: val } : m))
                                );
                              }}
                              placeholder="Article Headline / Caption"
                              className="w-full px-2 py-1 text-xs font-serif font-bold text-stone-900 bg-white border border-[#E8E2D5] rounded-lg"
                            />

                            <div className="grid grid-cols-2 gap-1.5">
                              <input
                                type="text"
                                value={media.sourcePublication || ""}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  setMediaList((prev) =>
                                    prev.map((m) => (m.id === media.id ? { ...m, sourcePublication: val } : m))
                                  );
                                }}
                                placeholder="Newspaper / Publication"
                                className="px-2 py-0.5 text-[11px] font-serif bg-white border border-[#E8E2D5] rounded-lg"
                              />
                              <input
                                type="text"
                                value={media.publicationDate || ""}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  setMediaList((prev) =>
                                    prev.map((m) => (m.id === media.id ? { ...m, publicationDate: val } : m))
                                  );
                                }}
                                placeholder="Date (e.g. Oct 14, 1968)"
                                className="px-2 py-0.5 text-[11px] font-mono bg-white border border-[#E8E2D5] rounded-lg"
                              />
                            </div>

                            <textarea
                              rows={2}
                              value={media.transcriptionText || ""}
                              onChange={(e) => {
                                const val = e.target.value;
                                setMediaList((prev) =>
                                  prev.map((m) => (m.id === media.id ? { ...m, transcriptionText: val } : m))
                                );
                              }}
                              placeholder="Article transcription or excerpt notes..."
                              className="w-full px-2 py-1 text-[11px] font-serif bg-white border border-[#E8E2D5] rounded-lg"
                            />
                          </div>

                          <button
                            type="button"
                            onClick={() => setMediaList((prev) => prev.filter((m) => m.id !== media.id))}
                            title="Delete this clipping"
                            className="p-1 rounded-md text-stone-400 hover:text-rose-700 hover:bg-rose-50 transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        {/* Individual Timeline Controls Toolbar */}
                        <div className="flex items-center justify-between pt-2 border-t border-[#E8E2D5]/70 text-xs">
                          <div className="flex items-center gap-2">
                            <label className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-[11px] font-serif transition-colors cursor-pointer border bg-white border-[#E8E2D5] hover:border-[#F43F7A]">
                              <input
                                type="checkbox"
                                aria-label={`Add clipping ${media.caption} to Timeline`}
                                checked={isItemInTimeline(media)}
                                onChange={(e) => handleToggleTimelineForMedia(media, e.target.checked)}
                                className="w-3.5 h-3.5 rounded border-[#E8E2D5] text-[#F43F7A] focus:ring-[#F43F7A]"
                              />
                              <Sparkles className="w-3 h-3 text-[#F43F7A]" />
                              <span className={isItemInTimeline(media) ? "font-bold text-stone-900" : "text-stone-600"}>
                                {isItemInTimeline(media) ? "In Timeline" : "Add to Timeline"}
                              </span>
                            </label>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Tab 2: Archival & Storefront Photos (Manual Metadata Entry) */}
            {activeMediaTab === "photos" && (
              <div>
                {photosList.length === 0 ? (
                  <div className="p-6 text-center rounded-xl bg-[#FAF8F5] border border-dashed border-[#E8E2D5] text-xs font-serif text-stone-500">
                    No archival photos cataloged yet. Click "Add Photo" to manually add storefront, interior, or historical photos.
                  </div>
                ) : (
                  <div className="space-y-3 max-h-[520px] overflow-y-auto pr-1">
                    {photosList.map((media) => {
                      const isCarouselPhoto = Boolean(
                        media.isStorefront || media.mediaTag === "interior" || media.mediaTag === "storefront"
                      );

                      return (
                        <div
                          key={media.id}
                          className="p-3 rounded-xl border border-[#E8E2D5] bg-[#FAF8F5] space-y-2.5"
                        >
                          <div className="flex items-start gap-3">
                            <div className="relative w-16 h-16 rounded bg-white overflow-hidden shrink-0 border border-[#E8E2D5]">
                              <Image
                                src={media.imageUrl}
                                alt={media.caption}
                                fill
                                unoptimized
                                className="object-cover"
                              />
                            </div>

                            <div className="flex-1 space-y-1.5 min-w-0">
                              <input
                                type="text"
                                value={media.caption}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  setMediaList((prev) =>
                                    prev.map((m) => (m.id === media.id ? { ...m, caption: val } : m))
                                  );
                                }}
                                placeholder="Photo Title"
                                className="w-full px-2 py-1 text-xs font-serif font-bold text-stone-900 bg-white border border-[#E8E2D5] rounded-lg"
                              />

                              <div className="grid grid-cols-2 gap-1.5">
                                <input
                                  type="text"
                                  value={media.publicationDate || ""}
                                  onChange={(e) => {
                                    const val = e.target.value;
                                    setMediaList((prev) =>
                                      prev.map((m) => (m.id === media.id ? { ...m, publicationDate: val } : m))
                                    );
                                  }}
                                  placeholder="Date / Year (e.g. 1954)"
                                  className="px-2 py-0.5 text-[11px] font-mono bg-white border border-[#E8E2D5] rounded-lg"
                                />
                                <input
                                  type="text"
                                  value={media.sourcePublication || ""}
                                  onChange={(e) => {
                                    const val = e.target.value;
                                    setMediaList((prev) =>
                                      prev.map((m) => (m.id === media.id ? { ...m, sourcePublication: val } : m))
                                    );
                                  }}
                                  placeholder="Source / Photo Credit"
                                  className="px-2 py-0.5 text-[11px] font-serif bg-white border border-[#E8E2D5] rounded-lg"
                                />
                              </div>

                              <input
                                type="text"
                                value={media.transcriptionText || ""}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  setMediaList((prev) =>
                                    prev.map((m) => (m.id === media.id ? { ...m, transcriptionText: val } : m))
                                  );
                                }}
                                placeholder="Information & context notes..."
                                className="w-full px-2 py-0.5 text-[11px] font-serif bg-white border border-[#E8E2D5] rounded-lg"
                              />
                            </div>

                            <button
                              type="button"
                              onClick={() => setMediaList((prev) => prev.filter((m) => m.id !== media.id))}
                              title="Delete this photo"
                              className="p-1 rounded-md text-stone-400 hover:text-rose-700 hover:bg-rose-50 transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>

                          {/* Top Carousel Placement Controls */}
                          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-[#E8E2D5] text-[11px] font-serif">
                            <div className="flex items-center gap-3">
                              <label className="inline-flex items-center gap-1.5 cursor-pointer font-medium text-stone-900">
                                <input
                                  type="checkbox"
                                  checked={isCarouselPhoto}
                                  onChange={(e) => {
                                    const checked = e.target.checked;
                                    setMediaList((prev) =>
                                      prev.map((m) =>
                                        m.id === media.id
                                          ? {
                                              ...m,
                                              isStorefront: checked,
                                              mediaType: "photo",
                                              mediaTag: checked ? (m.mediaTag || "storefront") : null,
                                            }
                                          : m
                                      )
                                    );
                                  }}
                                  className="rounded text-[#F43F7A] focus:ring-[#2563EB]"
                                />
                                <span>Show in Top Photo Carousel</span>
                              </label>

                              {/* Timeline Checkbox for Photo */}
                              <label className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-[11px] font-serif transition-colors cursor-pointer border bg-white border-[#E8E2D5] hover:border-[#F43F7A]">
                                <input
                                  type="checkbox"
                                  aria-label={`Add photo ${media.caption} to Timeline`}
                                  checked={isItemInTimeline(media)}
                                  onChange={(e) => handleToggleTimelineForMedia(media, e.target.checked)}
                                  className="w-3 h-3 rounded border-[#E8E2D5] text-[#F43F7A] focus:ring-[#F43F7A]"
                                />
                                <Sparkles className="w-3 h-3 text-[#F43F7A]" />
                                <span className={isItemInTimeline(media) ? "font-bold text-stone-900" : "text-stone-600"}>
                                  {isItemInTimeline(media) ? "In Timeline" : "Add to Timeline"}
                                </span>
                              </label>
                            </div>

                            {isCarouselPhoto && (
                              <select
                                value={media.mediaTag || (media.isStorefront ? "storefront" : "interior")}
                                onChange={(e) => {
                                  const tag = e.target.value;
                                  setMediaList((prev) =>
                                    prev.map((m) =>
                                      m.id === media.id
                                        ? {
                                            ...m,
                                            isStorefront: true,
                                            mediaType: "photo",
                                            mediaTag: tag,
                                          }
                                        : m
                                    )
                                  );
                                }}
                                className="text-[10px] font-mono px-2 py-0.5 bg-white border border-[#E8E2D5] rounded text-stone-900"
                              >
                                <option value="storefront">Storefront / Exterior</option>
                                <option value="interior">Inside / Interior</option>
                              </select>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </section>
        </div>
      </div>

      {/* 6. Danger Zone / Bookstore Deletion */}
      <div className="p-6 rounded-2xl bg-white border border-rose-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <h3 className="font-serif text-base font-bold text-stone-900 flex items-center gap-2">
            <Trash2 className="w-4 h-4 text-rose-600" />
            <span>Delete Bookstore Dossier</span>
          </h3>
          <p className="text-xs font-serif text-stone-500">
            Permanently remove <strong>{name || initialData.name}</strong>, its address timeline, and linked media from the archive database.
          </p>
        </div>
        <Button
          type="button"
          onClick={() => setIsDeleteModalOpen(true)}
          className="bg-rose-50 hover:bg-rose-100 text-rose-700 hover:text-rose-800 border border-rose-200 font-serif text-xs gap-1.5 shrink-0 cursor-pointer"
        >
          <Trash2 className="w-3.5 h-3.5" />
          <span>Delete Bookstore</span>
        </Button>
      </div>

      {/* --- MODAL: Add Archival / Storefront / Inside Photo (Manual Metadata Entry) --- */}
      {isPhotoModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs">
          <div className="relative w-full max-w-lg bg-white border border-[#E8E2D5] rounded-2xl shadow-2xl p-6 space-y-5 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-[#E8E2D5] pb-3">
              <h3 className="font-serif text-lg font-bold text-stone-900 flex items-center gap-2">
                <Camera className="w-5 h-5 text-[#F43F7A]" />
                <span>Add Photograph</span>
              </h3>
              <button
                type="button"
                onClick={() => setIsPhotoModalOpen(false)}
                className="p-1 rounded-full text-stone-400 hover:text-stone-900 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4">
              {photoPreviewUrl ? (
                <div className="relative w-full h-48 rounded-xl bg-stone-900 overflow-hidden border border-[#E8E2D5] flex items-center justify-center">
                  <Image
                    src={photoPreviewUrl}
                    alt="Preview"
                    fill
                    unoptimized
                    className="object-contain"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setPhotoPreviewUrl("");
                      setPhotoUploadFile(null);
                    }}
                    className="absolute top-2 right-2 p-1 rounded bg-black/70 text-white hover:bg-rose-800 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ) : (
                <label className="border-2 border-dashed border-[#E8E2D5] hover:border-[#2563EB] rounded-xl p-8 flex flex-col items-center justify-center text-center cursor-pointer bg-[#FAF8F5] hover:bg-[#FAF8F5]/80 transition-all">
                  <UploadCloud className="w-8 h-8 text-[#F43F7A] mb-2" />
                  <span className="font-serif text-sm font-bold text-stone-900">Choose Photo Image</span>
                  <span className="text-xs text-stone-500 font-mono mt-1">PNG, JPG, or WebP</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handlePhotoFileSelect}
                    className="hidden"
                  />
                </label>
              )}

              {/* Title / Caption */}
              <div>
                <label className="block text-xs font-mono text-stone-500 uppercase mb-1">
                  Title / Caption *
                </label>
                <input
                  type="text"
                  value={photoTitle}
                  onChange={(e) => setPhotoTitle(e.target.value)}
                  placeholder="e.g. Storefront on 47th Street or Main Reading Room"
                  className="w-full px-3 py-1.5 text-xs font-serif bg-[#FAF8F5] border border-[#E8E2D5] rounded-lg text-stone-900 focus:outline-none focus:border-[#2563EB]"
                />
              </div>

              {/* Date & Source Row */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-mono text-stone-500 uppercase mb-1">
                    Date / Year
                  </label>
                  <input
                    type="text"
                    value={photoDate}
                    onChange={(e) => setPhotoDate(e.target.value)}
                    placeholder="e.g. 1954 or c. 1960"
                    className="w-full px-3 py-1.5 text-xs font-mono bg-[#FAF8F5] border border-[#E8E2D5] rounded-lg text-stone-900 focus:outline-none focus:border-[#2563EB]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-mono text-stone-500 uppercase mb-1">
                    Source / Credit
                  </label>
                  <input
                    type="text"
                    value={photoSource}
                    onChange={(e) => setPhotoSource(e.target.value)}
                    placeholder="e.g. NYPL Archival Collection"
                    className="w-full px-3 py-1.5 text-xs font-serif bg-[#FAF8F5] border border-[#E8E2D5] rounded-lg text-stone-900 focus:outline-none focus:border-[#2563EB]"
                  />
                </div>
              </div>

              {/* Information / Notes */}
              <div>
                <label className="block text-xs font-mono text-stone-500 uppercase mb-1">
                  Information / Description Notes
                </label>
                <textarea
                  rows={2}
                  value={photoInfo}
                  onChange={(e) => setPhotoInfo(e.target.value)}
                  placeholder="Additional context or notes about this photograph..."
                  className="w-full px-3 py-1.5 text-xs font-serif bg-[#FAF8F5] border border-[#E8E2D5] rounded-lg text-stone-900 focus:outline-none focus:border-[#2563EB]"
                />
              </div>

              {/* Placement Options */}
              <div className="p-3 rounded-xl bg-[#FAF8F5] border border-[#E8E2D5] space-y-2">
                <label className="flex items-center gap-2 cursor-pointer font-serif text-xs font-medium text-stone-900">
                  <input
                    type="checkbox"
                    checked={photoIsCarousel}
                    onChange={(e) => setPhotoIsCarousel(e.target.checked)}
                    className="rounded text-[#F43F7A] focus:ring-[#2563EB]"
                  />
                  <span>Show in Top Hero Carousel</span>
                </label>

                {photoIsCarousel && (
                  <div>
                    <label className="block text-[10px] font-mono text-stone-500 uppercase mb-1">
                      Carousel Placement Tag
                    </label>
                    <select
                      value={photoTagType}
                      onChange={(e) => setPhotoTagType(e.target.value as any)}
                      className="w-full px-3 py-1.5 text-xs font-serif bg-white border border-[#E8E2D5] rounded-lg text-stone-900"
                    >
                      <option value="storefront">Storefront / Exterior View</option>
                      <option value="interior">Inside / Interior View</option>
                      <option value="photo">General Archival Photograph</option>
                    </select>
                  </div>
                )}
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-3 border-t border-[#E8E2D5]">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setIsPhotoModalOpen(false)}
                className="border-[#E8E2D5]"
              >
                Cancel
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={handleUploadPhoto}
                disabled={isUploadingPhoto || (!photoUploadFile && !photoPreviewUrl)}
                className="bg-[#F43F7A] text-white hover:bg-[#F43F7A]/90"
              >
                {isUploadingPhoto ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Uploading...</span>
                  </>
                ) : (
                  <span>Save Photograph</span>
                )}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* --- MODAL: Add / Edit Timeline Event --- */}
      {eventModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs">
          <div className="relative w-full max-w-lg bg-white border border-[#E8E2D5] rounded-2xl shadow-2xl p-6 space-y-5">
            <div className="flex items-center justify-between border-b border-[#E8E2D5] pb-3">
              <h3 className="font-serif text-lg font-bold text-stone-900 flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-[#F43F7A]" />
                <span>{editingEventId ? "Edit Timeline Event" : "Add Timeline Event"}</span>
              </h3>
              <button
                type="button"
                onClick={() => setEventModalOpen(false)}
                className="p-1 rounded-full text-stone-400 hover:text-stone-900 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4">
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-mono text-stone-500 uppercase mb-1">
                    Event Year *
                  </label>
                  <input
                    type="number"
                    value={eventYear}
                    onChange={(e) => setEventYear(e.target.value)}
                    placeholder="1955"
                    required
                    className="w-full px-3 py-1.5 text-xs font-mono bg-[#FAF8F5] border border-[#E8E2D5] rounded-lg text-stone-900 focus:outline-none focus:border-[#2563EB]"
                  />
                </div>

                <div className="col-span-2">
                  <label className="block text-xs font-mono text-stone-500 uppercase mb-1">
                    Event Title / Headline
                  </label>
                  <input
                    type="text"
                    value={eventLabel}
                    onChange={(e) => setEventLabel(e.target.value)}
                    placeholder="e.g. Relocated to 41 W 47th St"
                    className="w-full px-3 py-1.5 text-xs font-serif bg-[#FAF8F5] border border-[#E8E2D5] rounded-lg text-stone-900 focus:outline-none focus:border-[#2563EB]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-mono text-stone-500 uppercase mb-1">
                  Event Description *
                </label>
                <textarea
                  value={eventDescription}
                  onChange={(e) => setEventDescription(e.target.value)}
                  rows={3}
                  placeholder="Describe the milestone or relocation event..."
                  className="w-full px-3 py-2 text-xs font-serif bg-[#FAF8F5] border border-[#E8E2D5] rounded-lg text-stone-900 focus:outline-none focus:border-[#2563EB]"
                />
              </div>

              <div>
                <label className="block text-xs font-mono text-stone-500 uppercase mb-1">
                  Link to Photo / Press Clipping (Optional)
                </label>
                <select
                  value={eventMediaId}
                  onChange={(e) => setEventMediaId(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-serif bg-white border border-[#E8E2D5] rounded-lg text-stone-900 focus:outline-none"
                >
                  <option value="">-- No Linked Image --</option>
                  {mediaList.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.publicationDate ? `[${m.publicationDate}] ` : ""}
                      {m.caption || m.sourcePublication || m.imageUrl}
                    </option>
                  ))}
                </select>
                <p className="text-[11px] font-serif text-stone-500 mt-1">
                  When visitors click this milestone on the timeline, a high-resolution popup of this image will open.
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-3 border-t border-[#E8E2D5]">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setEventModalOpen(false)}
                className="border-[#E8E2D5]"
              >
                Cancel
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={handleSaveEvent}
                className="bg-[#F43F7A] text-white hover:bg-[#F43F7A]/90"
              >
                {editingEventId ? "Update Event" : "Add to Timeline"}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Lightbox Modal */}
      {selectedLightboxMedia && (
        <ClippingLightbox
          media={selectedLightboxMedia}
          onClose={() => setSelectedLightboxMedia(null)}
        />
      )}

      {/* Bookmark Inspector Modal */}
      {selectedBookmark && (
        <div
          className="fixed inset-0 z-50 overflow-y-auto bg-stone-950/80 backdrop-blur-md p-2 sm:p-6 lg:p-8 flex items-start sm:items-center justify-center min-h-screen cursor-pointer"
          onClick={() => setSelectedBookmark(null)}
        >
          <div className="w-full max-w-5xl my-auto py-4">
            <BookmarkInspector
              bookmark={selectedBookmark}
              onClose={() => setSelectedBookmark(null)}
            />
          </div>
        </div>
      )}

      {/* --- MODAL: Confirm Delete Bookstore --- */}
      {isDeleteModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs">
          <div className="relative w-full max-w-md bg-white border border-[#E8E2D5] rounded-2xl shadow-2xl p-6 space-y-5 animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-center gap-3 text-rose-600 border-b border-rose-100 pb-3">
              <div className="w-10 h-10 rounded-full bg-rose-100 flex items-center justify-center shrink-0">
                <Trash2 className="w-5 h-5 text-rose-600" />
              </div>
              <div>
                <h3 className="font-serif text-lg font-bold text-stone-900">Delete Bookstore</h3>
                <p className="text-xs font-serif text-stone-500">This action cannot be undone.</p>
              </div>
            </div>

            <div className="space-y-3 text-xs font-serif text-stone-600 leading-relaxed">
              <p>
                Are you sure you want to permanently delete{" "}
                <strong className="text-stone-900">{name || initialData.name}</strong> from the archive?
              </p>
              <p className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-[11px]">
                ⚠️ Any bookmarks attached to this bookstore will remain in the catalog, but their linked bookstore profile, address timeline, and archival press clippings will be removed.
              </p>
              {deleteError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 font-mono text-[11px]">
                  {deleteError}
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-3 pt-3 border-t border-[#E8E2D5]">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isDeleting}
                onClick={() => {
                  setIsDeleteModalOpen(false);
                  setDeleteError(null);
                }}
                className="border-[#E8E2D5] cursor-pointer"
              >
                Cancel
              </Button>
              <Button
                type="button"
                size="sm"
                disabled={isDeleting}
                onClick={handleDeleteBookstore}
                className="bg-rose-600 hover:bg-rose-700 text-white gap-1.5 cursor-pointer"
              >
                {isDeleting ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Deleting...</span>
                  </>
                ) : (
                  <>
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Yes, Delete Bookstore</span>
                  </>
                )}
              </Button>
            </div>
          </div>
        </div>
      )}


      {/* Find Images Web Search Modal */}
      <FindImagesModal
        isOpen={isFindImagesOpen}
        onClose={() => setIsFindImagesOpen(false)}
        initialQuery={`${name} ${streetAddress ? streetAddress + " " : ""}${city} bookstore`.trim()}
        bookstoreName={name}
        onAddImages={handleAddImagesFromSearch}
      />
    </div>
  );
}

