import { db } from "@/db";
import {
  bookmarks,
  bookstores,
  archivalMedia,
  tradeProposals,
  nonBookstoreBookmarks,
  nonBookstoreTags,
  contactMessages,
  bookstoreNews,
  NonBookstoreBookmark,
  NewNonBookstoreBookmark,
  NonBookstoreTag,
  NewNonBookstoreTag,
  NewContactMessage,
  NewBookstoreNewsEntry,
  BookstoreLocation,
  CustomTimelineEvent,
} from "@/db/schema";
import { eq, and } from "drizzle-orm";
import { ensureDb } from "./queries";
import { serializeTradePhotos } from "@/lib/utils/trade-photos";
import { normalizeStoreType, StoreType } from "@/lib/utils/store-type";

export interface FullBookmarkInput {
  bookmark: {
    id?: string;
    bookstoreId?: string;
    title: string;
    accessionNo?: string;
    frontImageUrl: string;
    backImageUrl?: string | null;
    yearProduced?: number | null;
    material: string;
    dimensions: string;
    condition: string;
    acquisitionDate?: string | null;
    acquisitionNotes?: string | null;
    isFeatured?: boolean;
    isBooksellerTicket?: boolean;
    tradeQuantity?: number;
    tradeCondition?: string | null;
    tradePhotos?: string[] | string | null;
    displayOrder?: number;
    accentColor?: string | null;
  };
  bookstore: {
    id?: string;
    name: string;
    storeType?: StoreType | string | null;
    formerNames?: string | null;
    predecessorId?: string | null;
    city?: string;
    stateProvince?: string | null;
    country?: string;
    streetAddress?: string | null;
    locations?: BookstoreLocation[] | null;
    timelineEvents?: CustomTimelineEvent[] | null;
    isFlagship?: boolean | null;
    flagshipId?: string | null;
    chainName?: string | null;
    branchLabel?: string | null;
    yearOpened: number;
    yearClosed?: number | null;
    isStillOperating?: boolean;
    founders?: string | null;
    specialties?: string[];
    historicalBlurb: string;
    notablePatronsTrivia?: string[];
    websiteUrl?: string | null;
  };
  archivalMedia?: Array<{
    id?: string;
    mediaType: string;
    imageUrl: string;
    caption: string;
    sourcePublication?: string | null;
    publicationDate?: string | null;
    transcriptionText?: string | null;
    isStorefront?: boolean;
    mediaTag?: string | null;
    displayOrder?: number;
  }>;
}

export interface BookstoreDossierInput {
  bookstore: {
    id: string;
    name: string;
    storeType?: StoreType | string | null;
    formerNames?: string | null;
    predecessorId?: string | null;
    city?: string;
    stateProvince?: string | null;
    country?: string;
    streetAddress?: string | null;
    locations?: BookstoreLocation[] | null;
    timelineEvents?: CustomTimelineEvent[] | null;
    isFlagship?: boolean | null;
    flagshipId?: string | null;
    chainName?: string | null;
    branchLabel?: string | null;
    yearOpened: number;
    yearClosed?: number | null;
    isStillOperating?: boolean;
    founders?: string | null;
    specialties?: string[];
    historicalBlurb: string;
    notablePatronsTrivia?: string[];
    websiteUrl?: string | null;
  };
  archivalMedia?: Array<{
    id?: string;
    mediaType: string;
    imageUrl: string;
    caption: string;
    sourcePublication?: string | null;
    publicationDate?: string | null;
    transcriptionText?: string | null;
    isStorefront?: boolean;
    mediaTag?: string | null;
    displayOrder?: number;
  }>;
}

/**
 * Generate a clean URL-friendly slug from a title/name string.
 */
export function generateSlug(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, "")
    .replace(/[\s_-]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/**
 * Generates a guaranteed unique bookstore ID, incorporating city/state if needed
 * to allow multiple distinct bookstores with the same name.
 */
export async function generateUniqueBookstoreId(
  name: string,
  city?: string | null,
  stateProvince?: string | null
): Promise<string> {
  const cleanName = (name || "bookstore").trim();
  const baseParts = [cleanName];
  if (city && city.trim()) baseParts.push(city.trim());
  if (stateProvince && stateProvince.trim()) baseParts.push(stateProvince.trim());

  let baseSlug = generateSlug(baseParts.join("-"));
  if (!baseSlug) baseSlug = "bookstore";

  const existing = await db.query.bookstores.findFirst({
    where: eq(bookstores.id, baseSlug),
  });

  if (!existing) {
    return baseSlug;
  }

  // If already exists, append a unique timestamp suffix
  return `${baseSlug}-${Date.now().toString().slice(-4)}`;
}

export interface BookmarkBulkUpdateItem {
  id: string;
  title: string;
  dimensions: string;
  isBooksellerTicket?: boolean;
}

/**
 * Bulk update bookmark names and dimensions in a single operation.
 */
export async function bulkUpdateBookmarks(updates: BookmarkBulkUpdateItem[]): Promise<number> {
  await ensureDb();
  const now = new Date().toISOString();
  let updatedCount = 0;

  for (const item of updates) {
    if (!item.id) continue;
    const updateData: Record<string, any> = { updatedAt: now };
    if (typeof item.title === "string" && item.title.trim()) {
      updateData.title = item.title.trim();
    }
    if (typeof item.dimensions === "string" && item.dimensions.trim()) {
      updateData.dimensions = item.dimensions.trim();
    }
    if (typeof item.isBooksellerTicket === "boolean") {
      updateData.isBooksellerTicket = item.isBooksellerTicket;
    }

    if (Object.keys(updateData).length > 1) {
      await db.update(bookmarks).set(updateData).where(eq(bookmarks.id, item.id));
      updatedCount++;
    }
  }

  return updatedCount;
}

export interface NonBookstoreBookmarkBulkUpdateItem {
  id: string;
  title?: string;
  category?: string;
  tags?: string[] | string | null;
  tradeQuantity?: number;
}

/**
 * Bulk update non-bookstore bookmark names, tags, and trade quantities.
 */
export async function bulkUpdateNonBookstoreBookmarks(
  updates: NonBookstoreBookmarkBulkUpdateItem[]
): Promise<number> {
  await ensureDb();
  const now = new Date().toISOString();
  let updatedCount = 0;

  for (const item of updates) {
    if (!item.id) continue;
    const updateData: Record<string, any> = { updatedAt: now };

    if (typeof item.title === "string" && item.title.trim()) {
      updateData.title = item.title.trim();
    }
    if (typeof item.tradeQuantity === "number") {
      updateData.tradeQuantity = Math.max(0, item.tradeQuantity);
    }
    if (item.tags !== undefined) {
      updateData.tags = normalizeTags(item.tags, item.category);
      if (item.category) {
        updateData.category = item.category;
      }
    } else if (item.category) {
      updateData.category = item.category;
    }

    if (Object.keys(updateData).length > 1) {
      await db
        .update(nonBookstoreBookmarks)
        .set(updateData)
        .where(eq(nonBookstoreBookmarks.id, item.id));
      updatedCount++;
    }
  }

  return updatedCount;
}


/**
 * Synchronize secondary/branch locations as bookstore entries linked to the flagship.
 */
export async function syncBranchBookstores(
  flagshipId: string,
  bookstoreData: {
    name: string;
    storeType?: StoreType | string | null;
    city?: string | null;
    stateProvince?: string | null;
    country?: string | null;
    chainName?: string | null;
    isFlagship?: boolean | null;
    yearOpened?: number | null;
    yearClosed?: number | null;
    locations?: BookstoreLocation[] | null;
  },
  now: string
) {
  const inheritedStoreType = normalizeStoreType(bookstoreData.storeType);

  // If the flagship is marked as a National Chain, ensure all existing linked branches are also marked as National Chain
  if (inheritedStoreType === "chain") {
    await db
      .update(bookstores)
      .set({ storeType: "chain", updatedAt: now })
      .where(eq(bookstores.flagshipId, flagshipId));
  }

  if (!bookstoreData.isFlagship || !Array.isArray(bookstoreData.locations)) {
    return;
  }

  const validBranchIds = new Set<string>();

  for (const [idx, loc] of bookstoreData.locations.entries()) {
    // Location 0 is the primary / 1st location (Flagship) of this bookstore itself; NEVER a separate branch store!
    if (idx === 0) continue;

    // Any location labeled as 1st location, original, or flagship is the flagship store itself
    if (loc.label && /1st\s*location|first\s*location|flagship|original\s*location/i.test(loc.label)) {
      continue;
    }

    // Historical relocations (addresses moved from) are address history, not a secondary branch store
    if (loc.isMovedFrom) {
      continue;
    }

    const branchId =
      loc.id && !loc.id.startsWith("loc-")
        ? loc.id
        : generateSlug(`${bookstoreData.name}-${loc.label || "branch"}-${loc.city || bookstoreData.city || "store"}`);

    if (branchId === flagshipId) continue;

    validBranchIds.add(branchId);

    const branchCity =
      inheritedStoreType === "chain"
        ? (loc.city || bookstoreData.city || "").trim()
        : (loc.city || bookstoreData.city || "Unknown City").trim();

    const branchValues = {
      id: branchId,
      name: `${bookstoreData.name}${loc.label ? ` (${loc.label})` : ""}`,
      storeType: inheritedStoreType,
      city: branchCity,
      stateProvince: loc.stateProvince || bookstoreData.stateProvince || null,
      country: loc.country || bookstoreData.country || "United States",
      streetAddress: loc.streetAddress || null,
      isFlagship: false,
      flagshipId: flagshipId,
      chainName: bookstoreData.chainName || bookstoreData.name,
      branchLabel: loc.label || "Branch Location",
      yearOpened: Number(bookstoreData.yearOpened) || 1900,
      yearClosed: loc.isCurrent ? null : (bookstoreData.yearClosed ? Number(bookstoreData.yearClosed) : null),
      isStillOperating: Boolean(loc.isCurrent),
      historicalBlurb: `Branch location of ${bookstoreData.name}.`,
      createdAt: now,
      updatedAt: now,
    };

    await db.insert(bookstores).values(branchValues).onConflictDoUpdate({
      target: bookstores.id,
      set: {
        storeType: branchValues.storeType,
        city: branchValues.city,
        stateProvince: branchValues.stateProvince,
        country: branchValues.country,
        streetAddress: branchValues.streetAddress,
        branchLabel: branchValues.branchLabel,
        yearClosed: branchValues.yearClosed,
        isStillOperating: branchValues.isStillOperating,
        updatedAt: now,
      },
    });
  }

  // Clean up any obsolete/accidental duplicate 1st-location branch entries
  try {
    const existingBranches = await db.select().from(bookstores).where(eq(bookstores.flagshipId, flagshipId));
    for (const b of existingBranches) {
      const isRedundant1stLocation =
        (b.branchLabel && /1st\s*location|first\s*location|original\s*location|flagship/i.test(b.branchLabel)) ||
        /1st\s*location|first\s*location|original\s*location/i.test(b.name) ||
        b.id.includes("1st-location");

      if (isRedundant1stLocation) {
        // Reassign any bookmarks to the flagship so they are not orphaned
        await db.update(bookmarks).set({ bookstoreId: flagshipId }).where(eq(bookmarks.bookstoreId, b.id));
        await db.delete(bookstores).where(eq(bookstores.id, b.id));
      }
    }
  } catch (err) {
    console.warn("Branch cleanup notice:", err);
  }
}

/**
 * Upsert bookstore, bookmark, and associated media in a single transaction/operation.
 */
export async function saveBookmarkAndBookstore(data: FullBookmarkInput): Promise<string> {
  await ensureDb();
  const now = new Date().toISOString();

  // 1. Prepare Bookstore ID & Data (prevent accidental collisions with same-name stores)
  let bookstoreId = data.bookmark.bookstoreId || data.bookstore.id;
  if (!bookstoreId) {
    bookstoreId = await generateUniqueBookstoreId(
      data.bookstore.name,
      data.bookstore.city,
      data.bookstore.stateProvince
    );
  }

  // Check if store already exists or needs update
  const existingStore = await db.query.bookstores.findFirst({
    where: eq(bookstores.id, bookstoreId),
  });

  const resolvedFlagshipId =
    data.bookstore.flagshipId !== undefined
      ? (data.bookstore.flagshipId || null)
      : (existingStore?.flagshipId ?? null);

  let resolvedStoreType = normalizeStoreType(
    data.bookstore.storeType ?? existingStore?.storeType
  );
  // If linked to a parent flagship marked as a National Chain, automatically inherit National Chain
  if (resolvedFlagshipId && resolvedStoreType !== "chain") {
    const parentFlagship = await db.query.bookstores.findFirst({
      where: eq(bookstores.id, resolvedFlagshipId),
    });
    if (parentFlagship && normalizeStoreType(parentFlagship.storeType) === "chain") {
      resolvedStoreType = "chain";
    }
  }
  const rawCity =
    data.bookstore.city !== undefined
      ? data.bookstore.city.trim()
      : (existingStore?.city || "").trim();
  const resolvedCity =
    resolvedStoreType === "online"
      ? ""
      : resolvedStoreType === "chain"
        ? rawCity
        : rawCity || "Unknown City";

  const resolvedPredecessorId =
    data.bookstore.predecessorId !== undefined
      ? (data.bookstore.predecessorId?.trim() && data.bookstore.predecessorId.trim() !== bookstoreId
          ? data.bookstore.predecessorId.trim()
          : null)
      : (existingStore?.predecessorId ?? null);

  const bookstoreValues = {
    id: bookstoreId,
    name: data.bookstore.name || existingStore?.name || "Independent Bookstore",
    storeType: resolvedStoreType,
    formerNames:
      data.bookstore.formerNames !== undefined
        ? (data.bookstore.formerNames?.trim() || null)
        : (existingStore?.formerNames ?? null),
    predecessorId: resolvedPredecessorId,
    city: resolvedCity,
    stateProvince:
      resolvedStoreType === "online"
        ? null
        : (data.bookstore.stateProvince ?? existingStore?.stateProvince ?? null),
    country: data.bookstore.country || existingStore?.country || "United States",
    streetAddress:
      resolvedStoreType === "online"
        ? null
        : (data.bookstore.streetAddress ?? existingStore?.streetAddress ?? null),
    locations:
      resolvedStoreType === "online"
        ? null
        : data.bookstore.locations !== undefined
          ? (data.bookstore.locations ? JSON.stringify(data.bookstore.locations) : null)
          : existingStore?.locations ?? null,
    timelineEvents: data.bookstore.timelineEvents !== undefined
      ? (data.bookstore.timelineEvents ? JSON.stringify(data.bookstore.timelineEvents) : null)
      : (existingStore?.timelineEvents ?? null),
    isFlagship: data.bookstore.isFlagship !== undefined
      ? Boolean(data.bookstore.isFlagship)
      : (existingStore?.isFlagship ?? false),
    flagshipId: data.bookstore.flagshipId !== undefined
      ? (data.bookstore.flagshipId || null)
      : (existingStore?.flagshipId ?? null),
    chainName: data.bookstore.chainName !== undefined
      ? (data.bookstore.chainName || null)
      : (existingStore?.chainName ?? null),
    branchLabel: data.bookstore.branchLabel !== undefined
      ? (data.bookstore.branchLabel || null)
      : (existingStore?.branchLabel ?? null),
    yearOpened: Number(data.bookstore.yearOpened) || existingStore?.yearOpened || 1900,
    yearClosed: data.bookstore.yearClosed !== undefined
      ? (data.bookstore.yearClosed ? Number(data.bookstore.yearClosed) : null)
      : (existingStore?.yearClosed ?? null),
    isStillOperating: data.bookstore.isStillOperating !== undefined
      ? Boolean(data.bookstore.isStillOperating)
      : (existingStore?.isStillOperating ?? false),
    founders: data.bookstore.founders ?? existingStore?.founders ?? null,
    specialties: JSON.stringify(data.bookstore.specialties || (existingStore?.specialties ? JSON.parse(existingStore.specialties) : [])),
    historicalBlurb: data.bookstore.historicalBlurb || existingStore?.historicalBlurb || "",
    notablePatronsTrivia: JSON.stringify(data.bookstore.notablePatronsTrivia || (existingStore?.notablePatronsTrivia ? JSON.parse(existingStore.notablePatronsTrivia) : [])),
    websiteUrl: data.bookstore.websiteUrl ?? existingStore?.websiteUrl ?? null,
    createdAt: existingStore?.createdAt || now,
    updatedAt: now,
  };

  await db.insert(bookstores).values(bookstoreValues).onConflictDoUpdate({
    target: bookstores.id,
    set: {
      ...bookstoreValues,
      createdAt: undefined,
      updatedAt: now,
    },
  });

  // Sync secondary/branch locations and propagate National Chain status to linked branches
  if (resolvedStoreType !== "online") {
    await syncBranchBookstores(
      bookstoreId,
      { ...data.bookstore, storeType: resolvedStoreType },
      now
    );
  }

  // 2. Prepare Bookmark ID & Data
  const bookmarkId = data.bookmark.id || generateSlug(`${data.bookmark.title}-${Date.now().toString().slice(-4)}`);
  const accessionNo = data.bookmark.accessionNo || `BM-${Date.now().toString().slice(-6)}`;

  const existingBookmark = await db.query.bookmarks.findFirst({
    where: eq(bookmarks.id, bookmarkId),
  });

  const resolvedTradeCondition =
    data.bookmark.tradeCondition !== undefined
      ? (data.bookmark.tradeCondition?.trim() || null)
      : (existingBookmark?.tradeCondition ?? null);

  const resolvedTradePhotos =
    data.bookmark.tradePhotos !== undefined
      ? serializeTradePhotos(data.bookmark.tradePhotos)
      : (existingBookmark?.tradePhotos ?? null);

  const bookmarkValues = {
    id: bookmarkId,
    bookstoreId: bookstoreId,
    title: data.bookmark.title,
    accessionNo: accessionNo,
    frontImageUrl: data.bookmark.frontImageUrl,
    backImageUrl: data.bookmark.backImageUrl || null,
    yearProduced: data.bookmark.yearProduced ? Number(data.bookmark.yearProduced) : null,
    material: data.bookmark.material || "Paper Cardstock",
    dimensions: data.bookmark.dimensions || "2.25\" × 7.5\"",
    condition: data.bookmark.condition || "Good",
    acquisitionDate: data.bookmark.acquisitionDate || null,
    acquisitionNotes: data.bookmark.acquisitionNotes || null,
    isFeatured: Boolean(data.bookmark.isFeatured),
    isBooksellerTicket: Boolean(data.bookmark.isBooksellerTicket),
    tradeQuantity: data.bookmark.tradeQuantity !== undefined ? Number(data.bookmark.tradeQuantity) : 0,
    tradeCondition: resolvedTradeCondition,
    tradePhotos: resolvedTradePhotos,
    displayOrder: Number(data.bookmark.displayOrder) || 0,
    accentColor: data.bookmark.accentColor || "#881337",
    createdAt: now,
    updatedAt: now,
  };

  await db.insert(bookmarks).values(bookmarkValues).onConflictDoUpdate({
    target: bookmarks.id,
    set: {
      ...bookmarkValues,
      createdAt: undefined,
      updatedAt: now,
    },
  });

  // 3. Upsert Archival Media
  if (data.archivalMedia && data.archivalMedia.length > 0) {
    for (const [idx, item] of data.archivalMedia.entries()) {
      if (!item.imageUrl) continue;
      const mediaId = item.id || `media-${bookstoreId}-${Date.now()}-${idx}`;
      const mediaValues = {
        id: mediaId,
        bookstoreId: bookstoreId,
        mediaType: item.mediaType || "photo",
        imageUrl: item.imageUrl,
        caption: item.caption || "Archival Press Clipping",
        sourcePublication: item.sourcePublication || null,
        publicationDate: item.publicationDate || null,
        transcriptionText: item.transcriptionText || null,
        isStorefront: Boolean(item.isStorefront),
        mediaTag: item.mediaTag || null,
        displayOrder: item.displayOrder !== undefined ? item.displayOrder : idx,
        createdAt: now,
      };

      await db.insert(archivalMedia).values(mediaValues).onConflictDoUpdate({
        target: archivalMedia.id,
        set: mediaValues,
      });
    }
  }

  // 4. Auto-register current-year opening (Birth) or closure (Obituary) in Bookstore News
  await syncBookstoreToCurrentYearNews({
    id: bookstoreId,
    name: bookstoreValues.name,
    city: bookstoreValues.city,
    stateProvince: bookstoreValues.stateProvince,
    country: bookstoreValues.country,
    yearOpened: bookstoreValues.yearOpened,
    yearClosed: bookstoreValues.yearClosed,
    isStillOperating: bookstoreValues.isStillOperating,
    historicalBlurb: bookstoreValues.historicalBlurb,
  });

  return bookmarkId;
}

/**
 * Upsert bookstore dossier and its archival media directly.
 */
export async function saveBookstoreDossier(data: BookstoreDossierInput): Promise<string> {
  await ensureDb();
  const now = new Date().toISOString();
  let bookstoreId = data.bookstore.id;
  if (!bookstoreId) {
    bookstoreId = await generateUniqueBookstoreId(
      data.bookstore.name,
      data.bookstore.city,
      data.bookstore.stateProvince
    );
  }

  const existingStore = await db.query.bookstores.findFirst({
    where: eq(bookstores.id, bookstoreId),
  });

  const resolvedFlagshipId =
    data.bookstore.flagshipId !== undefined
      ? (data.bookstore.flagshipId || null)
      : (existingStore?.flagshipId ?? null);

  let resolvedStoreType = normalizeStoreType(
    data.bookstore.storeType ?? existingStore?.storeType
  );
  // If linked to a parent flagship marked as a National Chain, automatically inherit National Chain
  if (resolvedFlagshipId && resolvedStoreType !== "chain") {
    const parentFlagship = await db.query.bookstores.findFirst({
      where: eq(bookstores.id, resolvedFlagshipId),
    });
    if (parentFlagship && normalizeStoreType(parentFlagship.storeType) === "chain") {
      resolvedStoreType = "chain";
    }
  }
  const rawCity =
    data.bookstore.city !== undefined
      ? data.bookstore.city.trim()
      : (existingStore?.city || "").trim();
  const resolvedCity =
    resolvedStoreType === "online"
      ? ""
      : resolvedStoreType === "chain"
        ? rawCity
        : rawCity || "Unknown City";

  const resolvedPredecessorId =
    data.bookstore.predecessorId !== undefined
      ? (data.bookstore.predecessorId?.trim() && data.bookstore.predecessorId.trim() !== bookstoreId
          ? data.bookstore.predecessorId.trim()
          : null)
      : (existingStore?.predecessorId ?? null);

  const bookstoreValues = {
    id: bookstoreId,
    name: data.bookstore.name || existingStore?.name || "Independent Bookstore",
    storeType: resolvedStoreType,
    formerNames:
      data.bookstore.formerNames !== undefined
        ? (data.bookstore.formerNames?.trim() || null)
        : (existingStore?.formerNames ?? null),
    predecessorId: resolvedPredecessorId,
    city: resolvedCity,
    stateProvince:
      resolvedStoreType === "online"
        ? null
        : (data.bookstore.stateProvince ?? existingStore?.stateProvince ?? null),
    country: data.bookstore.country || existingStore?.country || "United States",
    streetAddress:
      resolvedStoreType === "online"
        ? null
        : (data.bookstore.streetAddress ?? existingStore?.streetAddress ?? null),
    locations:
      resolvedStoreType === "online"
        ? null
        : data.bookstore.locations !== undefined
          ? (data.bookstore.locations ? JSON.stringify(data.bookstore.locations) : null)
          : existingStore?.locations ?? null,
    timelineEvents: data.bookstore.timelineEvents !== undefined
      ? (data.bookstore.timelineEvents ? JSON.stringify(data.bookstore.timelineEvents) : null)
      : (existingStore?.timelineEvents ?? null),
    isFlagship: data.bookstore.isFlagship !== undefined
      ? Boolean(data.bookstore.isFlagship)
      : (existingStore?.isFlagship ?? false),
    flagshipId: data.bookstore.flagshipId !== undefined
      ? (data.bookstore.flagshipId || null)
      : (existingStore?.flagshipId ?? null),
    chainName: data.bookstore.chainName !== undefined
      ? (data.bookstore.chainName || null)
      : (existingStore?.chainName ?? null),
    branchLabel: data.bookstore.branchLabel !== undefined
      ? (data.bookstore.branchLabel || null)
      : (existingStore?.branchLabel ?? null),
    yearOpened: Number(data.bookstore.yearOpened) || existingStore?.yearOpened || 1900,
    yearClosed: data.bookstore.yearClosed !== undefined
      ? (data.bookstore.yearClosed ? Number(data.bookstore.yearClosed) : null)
      : (existingStore?.yearClosed ?? null),
    isStillOperating: data.bookstore.isStillOperating !== undefined
      ? Boolean(data.bookstore.isStillOperating)
      : (existingStore?.isStillOperating ?? false),
    founders: data.bookstore.founders ?? existingStore?.founders ?? null,
    specialties: JSON.stringify(data.bookstore.specialties || []),
    historicalBlurb: data.bookstore.historicalBlurb || existingStore?.historicalBlurb || "",
    notablePatronsTrivia: JSON.stringify(data.bookstore.notablePatronsTrivia || []),
    websiteUrl: data.bookstore.websiteUrl ?? existingStore?.websiteUrl ?? null,
    createdAt: existingStore?.createdAt || now,
    updatedAt: now,
  };

  await db.insert(bookstores).values(bookstoreValues).onConflictDoUpdate({
    target: bookstores.id,
    set: {
      ...bookstoreValues,
      createdAt: undefined,
      updatedAt: now,
    },
  });

  // Sync secondary/branch locations and propagate National Chain status to linked branches
  if (resolvedStoreType !== "online") {
    await syncBranchBookstores(
      bookstoreId,
      { ...data.bookstore, storeType: resolvedStoreType },
      now
    );
  }

  // Upsert archival media
  if (data.archivalMedia && data.archivalMedia.length > 0) {
    for (const [idx, item] of data.archivalMedia.entries()) {
      if (!item.imageUrl) continue;
      const mediaId = item.id || `media-${bookstoreId}-${Date.now()}-${idx}`;
      const mediaValues = {
        id: mediaId,
        bookstoreId: bookstoreId,
        mediaType: item.mediaType || "photo",
        imageUrl: item.imageUrl,
        caption: item.caption || "Archival Press Clipping",
        sourcePublication: item.sourcePublication || null,
        publicationDate: item.publicationDate || null,
        transcriptionText: item.transcriptionText || null,
        isStorefront: Boolean(item.isStorefront),
        mediaTag: item.mediaTag || null,
        displayOrder: item.displayOrder !== undefined ? item.displayOrder : idx,
        createdAt: now,
      };

      await db.insert(archivalMedia).values(mediaValues).onConflictDoUpdate({
        target: archivalMedia.id,
        set: mediaValues,
      });
    }
  }

  // Auto-register current-year opening (Birth) or closure (Obituary) in Bookstore News
  await syncBookstoreToCurrentYearNews({
    id: bookstoreId,
    name: bookstoreValues.name,
    city: bookstoreValues.city,
    stateProvince: bookstoreValues.stateProvince,
    country: bookstoreValues.country,
    yearOpened: bookstoreValues.yearOpened,
    yearClosed: bookstoreValues.yearClosed,
    isStillOperating: bookstoreValues.isStillOperating,
    historicalBlurb: bookstoreValues.historicalBlurb,
  });

  return bookstoreId;
}

/**
 * Delete a bookmark by ID.
 */
export async function deleteBookmark(bookmarkId: string): Promise<boolean> {
  await db.delete(bookmarks).where(eq(bookmarks.id, bookmarkId));
  return true;
}

/**
 * Delete a bookstore by ID (cascades to associated bookmarks and media).
 */
export async function deleteBookstore(bookstoreId: string): Promise<boolean> {
  await db.delete(bookstores).where(eq(bookstores.id, bookstoreId));
  return true;
}

/**
 * Toggle the featured flag on a bookmark.
 */
export async function toggleBookmarkFeatured(bookmarkId: string, isFeatured: boolean): Promise<boolean> {
  await db
    .update(bookmarks)
    .set({ isFeatured, updatedAt: new Date().toISOString() })
    .where(eq(bookmarks.id, bookmarkId));
  return true;
}

/**
 * Partially update Bazaar-specific duplicate copy details (condition notes, extra photos, or trade quantity)
 * on an existing bookmark without touching the rest of the archival record.
 */
export async function updateBookmarkTradeDetails(
  bookmarkId: string,
  data: {
    tradeCondition?: string | null;
    tradePhotos?: string[] | string | null;
    tradeQuantity?: number;
  }
): Promise<boolean> {
  await ensureDb();
  const existing = await db.query.bookmarks.findFirst({
    where: eq(bookmarks.id, bookmarkId),
  });
  if (!existing) return false;

  const updateData: Record<string, any> = {
    updatedAt: new Date().toISOString(),
  };

  if (data.tradeCondition !== undefined) {
    updateData.tradeCondition = data.tradeCondition?.trim() || null;
  }
  if (data.tradePhotos !== undefined) {
    updateData.tradePhotos = serializeTradePhotos(data.tradePhotos);
  }
  if (data.tradeQuantity !== undefined && Number.isFinite(Number(data.tradeQuantity))) {
    updateData.tradeQuantity = Math.max(0, Number(data.tradeQuantity));
  }

  await db.update(bookmarks).set(updateData).where(eq(bookmarks.id, bookmarkId));
  return true;
}

export interface CreateTradeProposalInput {
  collectorName: string;
  collectorEmail: string;
  offeredItems: string;
  offeredImages?: string[];
  requestedBookmarkIds: string[];

  requestedBookmarksSnapshot?: Array<{
    id: string;
    title: string;
    accessionNo?: string;
    bookstoreName?: string;
    category?: string;
    frontImageUrl?: string;
    quantity?: number;
    type?: string;
  }>;
}

/**
 * Creates a new trade proposal from a collector.
 */
export async function createTradeProposal(data: CreateTradeProposalInput): Promise<string> {
  await ensureDb();
  const now = new Date().toISOString();
  const id = `trade-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

  let snapshot = data.requestedBookmarksSnapshot;
  if (!snapshot || snapshot.length === 0) {
    const fetchedBookmarks = data.requestedBookmarkIds.length > 0
      ? await db.query.bookmarks.findMany({
          where: (b, { inArray }) => inArray(b.id, data.requestedBookmarkIds),
        })
      : [];
    const fetchedBookstores = await db.select().from(bookstores);
    const storeMap = new Map(fetchedBookstores.map((s) => [s.id, s.name]));

    const bookstoreSnapshots = fetchedBookmarks.map((b) => ({
      id: b.id,
      title: b.title,
      accessionNo: b.accessionNo,
      bookstoreName: storeMap.get(b.bookstoreId) || "Bookstore",
      frontImageUrl: b.frontImageUrl,
    }));

    const foundBmIds = new Set(fetchedBookmarks.map((b) => b.id));
    const missingIds = data.requestedBookmarkIds.filter((id) => !foundBmIds.has(id));

    let nonBmSnapshots: Array<{
      id: string;
      title: string;
      accessionNo: string;
      bookstoreName?: string;
      frontImageUrl?: string;
    }> = [];

    if (missingIds.length > 0) {
      const fetchedNonBms = await db.query.nonBookstoreBookmarks.findMany({
        where: (nb, { inArray }) => inArray(nb.id, missingIds),
      });
      nonBmSnapshots = fetchedNonBms.map((nb) => ({
        id: nb.id,
        title: nb.title,
        accessionNo: nb.id.toUpperCase(),
        bookstoreName: nb.category || "Other Ephemera",
        frontImageUrl: nb.frontImageUrl,
      }));
    }

    snapshot = [...bookstoreSnapshots, ...nonBmSnapshots];
  }

  await db.insert(tradeProposals).values({
    id,
    collectorName: data.collectorName.trim(),
    collectorEmail: data.collectorEmail.trim(),
    offeredItems: data.offeredItems.trim(),
    offeredImages:
      data.offeredImages && data.offeredImages.length > 0
        ? JSON.stringify(data.offeredImages)
        : null,
    requestedBookmarkIds: JSON.stringify(data.requestedBookmarkIds),

    requestedBookmarksSnapshot: JSON.stringify(snapshot),
    status: "pending",
    notes: null,
    createdAt: now,
    updatedAt: now,
  });

  return id;
}

/**
 * Updates a trade proposal status.
 * If transitioning to 'accepted', automatically decrements tradeQuantity by 1
 * for each requested bookmark in the archive.
 */
export async function updateTradeProposalStatus(
  id: string,
  status: "pending" | "accepted" | "declined" | "completed",
  notes?: string
): Promise<boolean> {
  await ensureDb();
  const now = new Date().toISOString();

  const proposal = await db.query.tradeProposals.findFirst({
    where: eq(tradeProposals.id, id),
  });

  if (!proposal) return false;

  // If accepting a trade that wasn't already accepted, deduct duplicate copies
  if (status === "accepted" && proposal.status !== "accepted") {
    let bookmarkIds: string[] = [];
    try {
      bookmarkIds = JSON.parse(proposal.requestedBookmarkIds);
    } catch {}

    let qtyMap = new Map<string, number>();
    try {
      const items = JSON.parse(proposal.requestedBookmarksSnapshot || "[]");
      if (Array.isArray(items)) {
        items.forEach((item: any) => {
          if (item.id) qtyMap.set(item.id, Number(item.quantity) || 1);
        });
      }
    } catch {}

    for (const bmId of bookmarkIds) {
      if (!bmId) continue;
      const deductQty = qtyMap.get(bmId) || 1;
      // 1. Try bookstore bookmarks
      const bm = await db.query.bookmarks.findFirst({
        where: eq(bookmarks.id, bmId),
      });
      if (bm) {
        const currentQty = typeof bm.tradeQuantity === "number" ? bm.tradeQuantity : 0;
        const newQty = Math.max(0, currentQty - deductQty);
        await db
          .update(bookmarks)
          .set({ tradeQuantity: newQty, updatedAt: now })
          .where(eq(bookmarks.id, bmId));
      } else {
        // 2. Try non-bookstore bookmarks
        const nonBm = await db.query.nonBookstoreBookmarks.findFirst({
          where: eq(nonBookstoreBookmarks.id, bmId),
        });
        if (nonBm) {
          const currentQty = typeof nonBm.tradeQuantity === "number" ? nonBm.tradeQuantity : 0;
          const newQty = Math.max(0, currentQty - deductQty);
          await db
            .update(nonBookstoreBookmarks)
            .set({ tradeQuantity: newQty, updatedAt: now })
            .where(eq(nonBookstoreBookmarks.id, bmId));
        }
      }
    }
  }

  const updateData: Record<string, any> = {
    status,
    updatedAt: now,
  };
  if (notes !== undefined) {
    updateData.notes = notes;
  }

  await db
    .update(tradeProposals)
    .set(updateData)
    .where(eq(tradeProposals.id, id));

  return true;
}

/**
 * Deletes a trade proposal by ID.
 */
export async function deleteTradeProposal(id: string): Promise<boolean> {
  await ensureDb();
  await db.delete(tradeProposals).where(eq(tradeProposals.id, id));
  return true;
}

/**
 * Helper to normalize tags into a JSON stringified array.
 */
function normalizeTags(tags?: string[] | string | null, fallbackCategory?: string): string {
  if (Array.isArray(tags)) {
    const cleaned = tags.map((t) => (typeof t === "string" ? t.trim() : "")).filter(Boolean);
    if (cleaned.length > 0) return JSON.stringify(cleaned);
  } else if (typeof tags === "string" && tags.trim()) {
    try {
      const parsed = JSON.parse(tags);
      if (Array.isArray(parsed)) {
        return JSON.stringify(parsed.map((t) => (typeof t === "string" ? t.trim() : "")).filter(Boolean));
      }
    } catch {}
    // Comma-separated string
    const split = tags.split(",").map((t) => t.trim()).filter(Boolean);
    if (split.length > 0) return JSON.stringify(split);
  }

  if (fallbackCategory && fallbackCategory.trim() && fallbackCategory.trim() !== "General Ephemera") {
    return JSON.stringify([fallbackCategory.trim()]);
  }
  return JSON.stringify(["General Ephemera"]);
}

/**
 * Creates a single non-bookstore bookmark.
 */
export async function createNonBookstoreBookmark(data: {
  id?: string;
  title: string;
  category?: string;
  tags?: string[] | string | null;
  frontImageUrl: string;
  backImageUrl?: string | null;
  tradeQuantity?: number;
  dimensions?: string;
  material?: string;
  condition?: string;
  notes?: string;
  displayOrder?: number;
}): Promise<string> {
  await ensureDb();
  const now = new Date().toISOString();
  const id = data.id || generateSlug(`other-${data.title}-${Date.now().toString().slice(-4)}`);

  const tagsJson = normalizeTags(data.tags, data.category);
  let primaryCategory = data.category?.trim();
  if (!primaryCategory || primaryCategory === "General Ephemera") {
    try {
      const parsedTags = JSON.parse(tagsJson);
      if (Array.isArray(parsedTags) && parsedTags.length > 0) {
        primaryCategory = parsedTags[0];
      }
    } catch {}
  }

  const entry: NewNonBookstoreBookmark = {
    id,
    title: data.title.trim(),
    category: primaryCategory || "General Ephemera",
    tags: tagsJson,
    frontImageUrl: data.frontImageUrl.trim(),
    backImageUrl: data.backImageUrl ? data.backImageUrl.trim() : null,
    tradeQuantity: typeof data.tradeQuantity === "number" ? Math.max(0, data.tradeQuantity) : 1,
    dimensions: data.dimensions || '2" × 7"',
    material: data.material || "Printed Cardstock",
    condition: data.condition || "Collectible",
    notes: data.notes || null,
    displayOrder: typeof data.displayOrder === "number" ? data.displayOrder : 0,
    createdAt: now,
    updatedAt: now,
  };

  await db.insert(nonBookstoreBookmarks).values(entry).onConflictDoUpdate({
    target: nonBookstoreBookmarks.id,
    set: {
      ...entry,
      createdAt: undefined,
      updatedAt: now,
    },
  });

  return id;
}

/**
 * Bulk creates / imports non-bookstore bookmarks from a spreadsheet or array.
 */
export async function bulkCreateNonBookstoreBookmarks(
  items: Array<{
    id?: string;
    title: string;
    category?: string;
    tags?: string[] | string | null;
    frontImageUrl: string;
    backImageUrl?: string | null;
    tradeQuantity?: number;
    dimensions?: string;
    material?: string;
    condition?: string;
    notes?: string;
  }>
): Promise<{ inserted: number; ids: string[] }> {
  await ensureDb();
  const now = new Date().toISOString();
  let count = 0;
  const ids: string[] = [];

  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    if (!item.title || !item.frontImageUrl) continue;

    const id = item.id || generateSlug(`other-${item.title}-${Date.now().toString().slice(-4)}-${i}`);
    const tagsJson = normalizeTags(item.tags, item.category);
    let primaryCategory = item.category?.trim();
    if (!primaryCategory || primaryCategory === "General Ephemera") {
      try {
        const parsedTags = JSON.parse(tagsJson);
        if (Array.isArray(parsedTags) && parsedTags.length > 0) {
          primaryCategory = parsedTags[0];
        }
      } catch {}
    }

    const entry: NewNonBookstoreBookmark = {
      id,
      title: item.title.trim(),
      category: primaryCategory || "General Ephemera",
      tags: tagsJson,
      frontImageUrl: item.frontImageUrl.trim(),
      backImageUrl: item.backImageUrl ? item.backImageUrl.trim() : null,
      tradeQuantity: typeof item.tradeQuantity === "number" ? Math.max(0, item.tradeQuantity) : 1,
      dimensions: item.dimensions || '2" × 7"',
      material: item.material || "Printed Cardstock",
      condition: item.condition || "Collectible",
      notes: item.notes || null,
      displayOrder: i,
      createdAt: now,
      updatedAt: now,
    };

    await db.insert(nonBookstoreBookmarks).values(entry).onConflictDoUpdate({
      target: nonBookstoreBookmarks.id,
      set: {
        ...entry,
        createdAt: undefined,
        updatedAt: now,
      },
    });

    ids.push(id);
    count++;
  }

  return { inserted: count, ids };
}

/**
 * Updates a non-bookstore bookmark.
 */
export async function updateNonBookstoreBookmark(
  id: string,
  data: Partial<
    Omit<NewNonBookstoreBookmark, "tags" | "tradePhotos"> & {
      tags?: string[] | string | null;
      tradePhotos?: string[] | string | null;
    }
  >
): Promise<boolean> {
  await ensureDb();
  const now = new Date().toISOString();

  const updateData: Record<string, any> = {
    ...data,
    updatedAt: now,
  };

  if (data.tags !== undefined) {
    updateData.tags = normalizeTags(data.tags, data.category);
  }

  if (data.tradeCondition !== undefined) {
    updateData.tradeCondition = data.tradeCondition?.trim() || null;
  }

  if (data.tradePhotos !== undefined) {
    updateData.tradePhotos = serializeTradePhotos(data.tradePhotos);
  }

  delete updateData.id;
  delete updateData.createdAt;

  await db
    .update(nonBookstoreBookmarks)
    .set(updateData)
    .where(eq(nonBookstoreBookmarks.id, id));

  return true;
}

/**
 * Deletes a non-bookstore bookmark.
 */
export async function deleteNonBookstoreBookmark(id: string): Promise<boolean> {
  await ensureDb();
  await db.delete(nonBookstoreBookmarks).where(eq(nonBookstoreBookmarks.id, id));
  return true;
}

/**
 * Creates a new custom tag for non-bookstore bookmarks.
 */
export async function createNonBookstoreTag(name: string, color?: string): Promise<string> {
  await ensureDb();
  const trimmedName = name.trim();
  if (!trimmedName) throw new Error("Tag name is required");

  const existing = await db.query.nonBookstoreTags.findFirst({
    where: eq(nonBookstoreTags.name, trimmedName),
  });

  if (existing) {
    if (color && color !== existing.color) {
      await db
        .update(nonBookstoreTags)
        .set({ color })
        .where(eq(nonBookstoreTags.name, trimmedName));
    }
    return existing.id;
  }

  const now = new Date().toISOString();
  const id = `tag-${generateSlug(trimmedName)}`;

  const entry: NewNonBookstoreTag = {
    id,
    name: trimmedName,
    color: color || null,
    createdAt: now,
  };

  await db.insert(nonBookstoreTags).values(entry);

  return id;
}

/**
 * Deletes a custom tag for non-bookstore bookmarks.
 */
export async function deleteNonBookstoreTag(name: string): Promise<boolean> {
  await ensureDb();
  const trimmed = name.trim();
  if (!trimmed) return false;

  await db.delete(nonBookstoreTags).where(eq(nonBookstoreTags.name, trimmed));
  return true;
}

export interface CreateContactMessageInput {
  name: string;
  email: string;
  topic?: string;
  message: string;
}

/**
 * Saves a contact form message to the archive inbox.
 */
export async function createContactMessage(
  data: CreateContactMessageInput
): Promise<string> {
  await ensureDb();
  const now = new Date().toISOString();
  const id = `msg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

  const entry: NewContactMessage = {
    id,
    name: data.name.trim(),
    email: data.email.trim(),
    topic: data.topic?.trim() || "General Inquiry",
    message: data.message.trim(),
    isRead: false,
    createdAt: now,
  };

  await db.insert(contactMessages).values(entry);
  return id;
}

export async function markContactMessageRead(
  id: string,
  isRead: boolean
): Promise<boolean> {
  await ensureDb();
  await db
    .update(contactMessages)
    .set({ isRead })
    .where(eq(contactMessages.id, id));
  return true;
}

export async function deleteContactMessage(id: string): Promise<boolean> {
  await ensureDb();
  await db.delete(contactMessages).where(eq(contactMessages.id, id));
  return true;
}

export interface BookstoreNewsInput {
  entryType: "birth" | "obituary";
  bookstoreName: string;
  city: string;
  stateProvince?: string | null;
  country?: string | null;
  year: number;
  eventDate?: string | null;
  yearsOperating?: string | null;
  headline?: string | null;
  summary: string;
  sourceName?: string | null;
  sourceUrl?: string | null;
  imageUrl?: string | null;
  bookstoreId?: string | null;
}

export async function createBookstoreNewsEntry(
  data: BookstoreNewsInput
): Promise<string> {
  await ensureDb();
  const now = new Date().toISOString();
  const id = `news-${data.entryType}-${generateSlug(data.bookstoreName).slice(0, 32)}-${Date.now().toString().slice(-5)}`;

  const entry: NewBookstoreNewsEntry = {
    id,
    entryType: data.entryType === "obituary" ? "obituary" : "birth",
    bookstoreName: data.bookstoreName.trim(),
    city: data.city.trim(),
    stateProvince: data.stateProvince?.trim() || null,
    country: data.country?.trim() || "United States",
    year: Number(data.year) || new Date().getFullYear(),
    eventDate: data.eventDate?.trim() || null,
    yearsOperating: data.yearsOperating?.trim() || null,
    headline: data.headline?.trim() || null,
    summary: data.summary.trim(),
    sourceName: data.sourceName?.trim() || null,
    sourceUrl: data.sourceUrl?.trim() || null,
    imageUrl: data.imageUrl?.trim() || null,
    bookstoreId: data.bookstoreId?.trim() || null,
    createdAt: now,
    updatedAt: now,
  };

  await db.insert(bookstoreNews).values(entry);
  return id;
}

export async function updateBookstoreNewsEntry(
  id: string,
  data: Partial<BookstoreNewsInput>
): Promise<boolean> {
  await ensureDb();
  const existing = await db.query.bookstoreNews.findFirst({
    where: eq(bookstoreNews.id, id),
  });
  if (!existing) return false;

  const updateData: Record<string, any> = {
    updatedAt: new Date().toISOString(),
  };

  if (data.entryType === "birth" || data.entryType === "obituary") {
    updateData.entryType = data.entryType;
  }
  if (typeof data.bookstoreName === "string" && data.bookstoreName.trim()) {
    updateData.bookstoreName = data.bookstoreName.trim();
  }
  if (typeof data.city === "string" && data.city.trim()) {
    updateData.city = data.city.trim();
  }
  if (data.stateProvince !== undefined) {
    updateData.stateProvince = data.stateProvince?.trim() || null;
  }
  if (data.country !== undefined) {
    updateData.country = data.country?.trim() || "United States";
  }
  if (data.year !== undefined && Number.isFinite(Number(data.year))) {
    updateData.year = Number(data.year);
  }
  if (data.eventDate !== undefined) {
    updateData.eventDate = data.eventDate?.trim() || null;
  }
  if (data.yearsOperating !== undefined) {
    updateData.yearsOperating = data.yearsOperating?.trim() || null;
  }
  if (data.headline !== undefined) {
    updateData.headline = data.headline?.trim() || null;
  }
  if (typeof data.summary === "string" && data.summary.trim()) {
    updateData.summary = data.summary.trim();
  }
  if (data.sourceName !== undefined) {
    updateData.sourceName = data.sourceName?.trim() || null;
  }
  if (data.sourceUrl !== undefined) {
    updateData.sourceUrl = data.sourceUrl?.trim() || null;
  }
  if (data.imageUrl !== undefined) {
    updateData.imageUrl = data.imageUrl?.trim() || null;
  }
  if (data.bookstoreId !== undefined) {
    updateData.bookstoreId = data.bookstoreId?.trim() || null;
  }

  await db.update(bookstoreNews).set(updateData).where(eq(bookstoreNews.id, id));
  return true;
}

export async function deleteBookstoreNewsEntry(id: string): Promise<boolean> {
  await ensureDb();
  const existing = await db.query.bookstoreNews.findFirst({
    where: eq(bookstoreNews.id, id),
  });
  if (!existing) return true;

  // For bookstore-linked entries, soft-hide so auto-sync never resurrects a deliberately deleted notice
  if (existing.bookstoreId) {
    await db
      .update(bookstoreNews)
      .set({ isHidden: true, updatedAt: new Date().toISOString() })
      .where(eq(bookstoreNews.id, id));
    return true;
  }

  await db.delete(bookstoreNews).where(eq(bookstoreNews.id, id));
  return true;
}

/**
 * Automatically creates a Bookstore News entry (Birth or Obituary) when a bookstore
 * is saved with an opening year or closing year matching the current year.
 * Never duplicates or overwrites an existing (or curator-dismissed) news entry for the same bookstore/type/year.
 */
export async function syncBookstoreToCurrentYearNews(
  store: {
    id: string;
    name: string;
    city: string;
    stateProvince?: string | null;
    country?: string | null;
    yearOpened: number;
    yearClosed?: number | null;
    isStillOperating?: boolean;
    historicalBlurb?: string | null;
  },
  currentYear: number = new Date().getFullYear()
): Promise<{ createdBirth: boolean; createdObituary: boolean }> {
  await ensureDb();

  const shouldCreateBirth = Number(store.yearOpened) === currentYear;
  const shouldCreateObituary =
    store.yearClosed !== null &&
    store.yearClosed !== undefined &&
    Number(store.yearClosed) === currentYear;

  if (!shouldCreateBirth && !shouldCreateObituary) {
    return { createdBirth: false, createdObituary: false };
  }

  // Look up optional storefront photo to attach to auto-created notice
  let storefrontImageUrl: string | null = null;
  try {
    const media = await db
      .select()
      .from(archivalMedia)
      .where(eq(archivalMedia.bookstoreId, store.id));
    const storefront = media.find(
      (m) => m.isStorefront || m.mediaTag === "storefront"
    );
    storefrontImageUrl = storefront?.imageUrl || null;
  } catch {}

  const cleanBlurb = (store.historicalBlurb || "").trim();
  const cleanCity = (store.city || "").trim();
  const locationLabel = [cleanCity, store.stateProvince]
    .filter(Boolean)
    .join(", ");
  const newsCity = cleanCity || "National / Online";

  let createdBirth = false;
  let createdObituary = false;

  if (shouldCreateBirth) {
    const existing = await db
      .select({ id: bookstoreNews.id })
      .from(bookstoreNews)
      .where(
        and(
          eq(bookstoreNews.bookstoreId, store.id),
          eq(bookstoreNews.entryType, "birth"),
          eq(bookstoreNews.year, currentYear)
        )
      );

    if (existing.length === 0) {
      await createBookstoreNewsEntry({
        entryType: "birth",
        bookstoreName: store.name,
        city: newsCity,
        stateProvince: store.stateProvince || null,
        country: store.country || "United States",
        year: currentYear,
        summary:
          cleanBlurb ||
          (locationLabel
            ? `${store.name} opened in ${locationLabel} in ${currentYear}.`
            : `${store.name} opened in ${currentYear}.`),
        imageUrl: storefrontImageUrl,
        bookstoreId: store.id,
      });
      createdBirth = true;
    }
  }

  if (shouldCreateObituary) {
    const existing = await db
      .select({ id: bookstoreNews.id })
      .from(bookstoreNews)
      .where(
        and(
          eq(bookstoreNews.bookstoreId, store.id),
          eq(bookstoreNews.entryType, "obituary"),
          eq(bookstoreNews.year, currentYear)
        )
      );

    if (existing.length === 0) {
      const opened = Number(store.yearOpened);
      let yearsOperating: string | null = null;
      if (opened > 1900 && opened < currentYear) {
        const span = currentYear - opened;
        yearsOperating = `${opened}–${currentYear} · ${span} ${span === 1 ? "year" : "years"}`;
      } else if (opened === currentYear) {
        yearsOperating = `${currentYear}`;
      }

      await createBookstoreNewsEntry({
        entryType: "obituary",
        bookstoreName: store.name,
        city: newsCity,
        stateProvince: store.stateProvince || null,
        country: store.country || "United States",
        year: currentYear,
        yearsOperating,
        summary:
          cleanBlurb ||
          (locationLabel
            ? `${store.name} in ${locationLabel} closed its doors in ${currentYear}.`
            : `${store.name} closed its doors in ${currentYear}.`),
        imageUrl: storefrontImageUrl,
        bookstoreId: store.id,
      });
      createdObituary = true;
    }
  }

  return { createdBirth, createdObituary };
}

/**
 * Scans all bookstores in the database and ensures any store whose opening year
 * or closing year matches `currentYear` is registered in `bookstore_news`
 * (idempotent — skips stores that already have a visible or hidden entry).
 */
export async function syncAllCurrentYearBookstores(
  currentYear: number = new Date().getFullYear()
): Promise<{ syncedBirths: number; syncedObituaries: number }> {
  await ensureDb();
  const allStores = await db.select().from(bookstores);

  let syncedBirths = 0;
  let syncedObituaries = 0;

  for (const store of allStores) {
    const matchesBirth = Number(store.yearOpened) === currentYear;
    const matchesObituary =
      store.yearClosed !== null &&
      store.yearClosed !== undefined &&
      Number(store.yearClosed) === currentYear;

    if (!matchesBirth && !matchesObituary) continue;

    const result = await syncBookstoreToCurrentYearNews(
      {
        id: store.id,
        name: store.name,
        city: store.city,
        stateProvince: store.stateProvince,
        country: store.country,
        yearOpened: store.yearOpened,
        yearClosed: store.yearClosed,
        isStillOperating: store.isStillOperating,
        historicalBlurb: store.historicalBlurb,
      },
      currentYear
    );

    if (result.createdBirth) syncedBirths++;
    if (result.createdObituary) syncedObituaries++;
  }

  return { syncedBirths, syncedObituaries };
}

