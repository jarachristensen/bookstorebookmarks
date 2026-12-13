import { db, initDb } from "@/db";
import {
  bookmarks,
  bookstores,
  archivalMedia,
  tradeProposals,
  nonBookstoreBookmarks,
  nonBookstoreTags,
  contactMessages,
  bookstoreNews,
  Bookmark,
  Bookstore,
  ArchivalMedia,
  TradeProposal,
  NonBookstoreBookmark,
  NonBookstoreTag,
  ContactMessage,
  BookstoreNewsEntry,
} from "@/db/schema";
import { eq, asc, desc, gt, and, ne, inArray } from "drizzle-orm";
import { autoSyncStorefronts } from "@/lib/utils/storefront-sync";
import { compareBookstoresAlphabetically } from "@/lib/utils/sorting";
import { computeMissingUSStates, MissingUSStatesResult } from "@/lib/utils/us-states";
import { normalizeStoreType } from "@/lib/utils/store-type";
import {
  parseAdditionalBookstoreIds,
  bookmarkBelongsToStore,
} from "@/lib/utils/additional-bookstores";

let dbInitPromise: Promise<void> | null = null;
export async function ensureDb() {
  if (!dbInitPromise) {
    dbInitPromise = (async () => {
      await initDb();
      try {
        await autoSyncStorefronts();
      } catch (err) {
        console.warn("Storefronts auto-sync notice:", err);
      }
      try {
        // Clean up any legacy redundant 1st-location branch records pointing to a flagship
        const allStores = await db.select().from(bookstores);
        for (const store of allStores) {
          if (store.flagshipId) {
            const isRedundant =
              (store.branchLabel && /1st\s*location|first\s*location|original\s*location|flagship/i.test(store.branchLabel)) ||
              /1st\s*location|first\s*location|original\s*location/i.test(store.name) ||
              store.id.includes("1st-location");

            if (isRedundant) {
              await db.update(bookmarks).set({ bookstoreId: store.flagshipId }).where(eq(bookmarks.bookstoreId, store.id));
              await db.delete(bookstores).where(eq(bookstores.id, store.id));
            }
          }
        }
      } catch (err) {
        console.warn("Bookstore 1st-location cleanup notice:", err);
      }
    })().catch((err) => {
      console.error("Database initialization error:", err);
      dbInitPromise = null;
    });
  } else {
    try {
      await autoSyncStorefronts();
    } catch (err) {
      console.warn("Storefronts auto-sync error:", err);
    }
  }
  return dbInitPromise;
}

export interface FilterOptions {
  search?: string;
  city?: string;
  state?: string;
  country?: string;
  era?: string; // e.g. "pre-1940", "1940-1960", "post-1960"
  status?: "all" | "open" | "historic";
  specialty?: string;
}

export type BookmarkWithDetails = Bookmark & {
  bookstore: (Bookstore & { archivalMedia: ArchivalMedia[] }) | null;
  additionalBookstores?: Bookstore[];
};

export type BookstoreWithDetails = Bookstore & {
  bookmarks: (Bookmark & { additionalBookstores?: Bookstore[] })[];
  archivalMedia: ArchivalMedia[];
  flagshipStore?: (Bookstore & { archivalMedia?: ArchivalMedia[] }) | null;
  branches?: (Bookstore & { archivalMedia?: ArchivalMedia[] })[];
  predecessorStore?: Bookstore | null;
  successorStores?: Bookstore[];
};

/**
 * Fetch all bookmarks with joined bookstore details and historical media, applying optional filters.
 */
export async function getBookmarksWithBookstores(filters?: FilterOptions): Promise<BookmarkWithDetails[]> {
  await ensureDb();
  const allBookmarks = await db.select().from(bookmarks).orderBy(asc(bookmarks.displayOrder), desc(bookmarks.yearProduced));
  const allBookstores = await db.select().from(bookstores);
  const allMedia = await db.select().from(archivalMedia).orderBy(asc(archivalMedia.displayOrder));

  // Map relations in memory for fast retrieval
  const bookstoreMap = new Map<string, Bookstore & { archivalMedia: ArchivalMedia[] }>();

  for (const store of allBookstores) {
    const media = allMedia.filter((m) => m.bookstoreId === store.id);
    bookstoreMap.set(store.id, { ...store, archivalMedia: media });
  }

  let results: BookmarkWithDetails[] = allBookmarks.map((bm) => {
    const extraIds = parseAdditionalBookstoreIds(bm.additionalBookstoreIds, bm.bookstoreId);
    const additionalBookstores = extraIds
      .map((storeId) => bookstoreMap.get(storeId))
      .filter((s): s is Bookstore & { archivalMedia: ArchivalMedia[] } => Boolean(s));

    return {
      ...bm,
      bookstore: bookstoreMap.get(bm.bookstoreId) || null,
      additionalBookstores,
    };
  });

  if (!filters) return results;

  const { search, city, state, country, era, status, specialty } = filters;

  const getLinkedStores = (bm: BookmarkWithDetails): Bookstore[] => {
    const list: Bookstore[] = [];
    if (bm.bookstore) list.push(bm.bookstore);
    if (bm.additionalBookstores && bm.additionalBookstores.length > 0) {
      list.push(...bm.additionalBookstores);
    }
    return list;
  };

  if (country && country !== "all") {
    results = results.filter((bm) =>
      getLinkedStores(bm).some((s) => s.country?.toLowerCase() === country.toLowerCase())
    );
  }

  if (state && state !== "all") {
    results = results.filter((bm) =>
      getLinkedStores(bm).some((s) => s.stateProvince?.toLowerCase() === state.toLowerCase())
    );
  }

  if (city && city !== "all") {
    results = results.filter((bm) =>
      getLinkedStores(bm).some((s) => (s.city || "").toLowerCase() === city.toLowerCase())
    );
  }

  if (status && status !== "all") {
    if (status === "open") {
      results = results.filter((bm) =>
        getLinkedStores(bm).some((s) => s.isStillOperating === true)
      );
    } else if (status === "historic") {
      results = results.filter((bm) =>
        getLinkedStores(bm).some((s) => s.isStillOperating === false)
      );
    }
  }

  if (era && era !== "all") {
    results = results.filter((bm) => {
      const year = bm.yearProduced || bm.bookstore?.yearOpened || 0;
      if (era === "pre-1940") return year < 1940;
      if (era === "1940-1960") return year >= 1940 && year <= 1960;
      if (era === "post-1960") return year > 1960;
      return true;
    });
  }

  if (specialty && specialty !== "all") {
    results = results.filter((bm) =>
      getLinkedStores(bm).some((s) => {
        if (!s.specialties) return false;
        try {
          const specs: string[] = JSON.parse(s.specialties);
          return specs.some((sp) => sp.toLowerCase().includes(specialty.toLowerCase()));
        } catch {
          return false;
        }
      })
    );
  }

  if (search && search.trim() !== "") {
    const q = search.toLowerCase().trim();
    results = results.filter((bm) => {
      const titleMatch = bm.title.toLowerCase().includes(q);
      const accessionMatch = bm.accessionNo.toLowerCase().includes(q);
      const materialMatch = bm.material.toLowerCase().includes(q);
      const linkedMatch = getLinkedStores(bm).some(
        (s) =>
          s.name.toLowerCase().includes(q) ||
          Boolean(s.formerNames?.toLowerCase().includes(q)) ||
          Boolean(s.city?.toLowerCase().includes(q)) ||
          Boolean(s.stateProvince?.toLowerCase().includes(q)) ||
          Boolean(s.country?.toLowerCase().includes(q)) ||
          Boolean(s.founders?.toLowerCase().includes(q))
      );

      return titleMatch || accessionMatch || materialMatch || linkedMatch;
    });
  }

  return results;
}

/**
 * Fetch all bookmarks currently available for trade (tradeQuantity > 0).
 */
export async function getTradeBookmarks(): Promise<BookmarkWithDetails[]> {
  const allBookmarks = await getBookmarksWithBookstores();
  return allBookmarks.filter((bm) => (bm.tradeQuantity || 0) > 0);
}

/**
 * Computes which of the 50 US states have zero bookmarks in the archive,
 * counting only states represented by bookstores that have at least 1 bookmark.
 */
export async function getMissingUSStates(): Promise<MissingUSStatesResult> {
  await ensureDb();
  const allBookmarks = await db
    .select({
      bookstoreId: bookmarks.bookstoreId,
      additionalBookstoreIds: bookmarks.additionalBookstoreIds,
    })
    .from(bookmarks);
  const representedStoreIds = new Set<string>();
  for (const b of allBookmarks) {
    representedStoreIds.add(b.bookstoreId);
    for (const extraId of parseAdditionalBookstoreIds(b.additionalBookstoreIds, b.bookstoreId)) {
      representedStoreIds.add(extraId);
    }
  }

  if (representedStoreIds.size === 0) {
    return computeMissingUSStates([]);
  }

  const allStores = await db.select().from(bookstores);
  const rawStates: Array<string | null | undefined> = [];

  for (const store of allStores) {
    if (!representedStoreIds.has(store.id)) continue;
    const storeType = normalizeStoreType(store.storeType);
    // Exclude online-only stores and brand-wide national chains without a specific city
    if (storeType === "online") continue;
    if (storeType === "chain" && !(store.city || "").trim()) continue;
    const country = (store.country || "").trim().toLowerCase();
    const isUS =
      !country ||
      country === "united states" ||
      country === "united states of america" ||
      country === "usa" ||
      country === "us" ||
      country === "u.s." ||
      country === "u.s.a.";
    if (isUS && store.stateProvince) {
      rawStates.push(store.stateProvince);
    }
  }

  return computeMissingUSStates(rawStates);
}

/**
 * Fetch a single bookmark by its ID / slug.
 */
export async function getBookmarkBySlug(slug: string): Promise<BookmarkWithDetails | null> {
  await ensureDb();
  const bm = await db.query.bookmarks.findFirst({
    where: eq(bookmarks.id, slug),
  });

  if (!bm) return null;

  const store = await db.query.bookstores.findFirst({
    where: eq(bookstores.id, bm.bookstoreId),
  });

  const media = await db.query.archivalMedia.findMany({
    where: eq(archivalMedia.bookstoreId, bm.bookstoreId),
    orderBy: [asc(archivalMedia.displayOrder)],
  });

  const extraIds = parseAdditionalBookstoreIds(bm.additionalBookstoreIds, bm.bookstoreId);
  let additionalBookstores: Bookstore[] = [];
  if (extraIds.length > 0) {
    const foundExtras = await db.query.bookstores.findMany({
      where: inArray(bookstores.id, extraIds),
    });
    const extraMap = new Map(foundExtras.map((s) => [s.id, s]));
    additionalBookstores = extraIds
      .map((eid) => extraMap.get(eid))
      .filter((s): s is Bookstore => Boolean(s));
  }

  return {
    ...bm,
    bookstore: store ? { ...store, archivalMedia: media } : null,
    additionalBookstores,
  };
}

/**
 * Fetch all bookstores with their associated bookmarks and media.
 */
export async function getAllBookstores(): Promise<BookstoreWithDetails[]> {
  await ensureDb();
  let allStores = await db.select().from(bookstores).orderBy(asc(bookstores.name));

  // The flagship and 1st location are the same place; filter out duplicate 1st location branch records
  allStores = allStores.filter((s) => {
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
    return true;
  });

  allStores.sort(compareBookstoresAlphabetically);
  const allBookmarks = await db.select().from(bookmarks);
  const allMedia = await db.select().from(archivalMedia).orderBy(asc(archivalMedia.displayOrder));

  const storeMap = new Map<string, Bookstore>();
  for (const s of allStores) {
    storeMap.set(s.id, s);
  }

  return allStores.map((store) => ({
    ...store,
    bookmarks: allBookmarks.filter((bm) => bookmarkBelongsToStore(bm, store.id)),
    archivalMedia: allMedia.filter((m) => m.bookstoreId === store.id),
    flagshipStore: store.flagshipId ? storeMap.get(store.flagshipId) || null : null,
    branches: allStores.filter((s) => s.flagshipId === store.id),
    predecessorStore: store.predecessorId ? storeMap.get(store.predecessorId) || null : null,
    successorStores: allStores.filter((s) => s.predecessorId === store.id),
  }));
}

/**
 * Fetch a single bookstore by ID.
 */
export async function getBookstoreById(id: string): Promise<BookstoreWithDetails | null> {
  await ensureDb();
  const store = await db.query.bookstores.findFirst({
    where: eq(bookstores.id, id),
  });

  if (!store) return null;

  const allBms = await db.query.bookmarks.findMany({
    orderBy: [asc(bookmarks.displayOrder)],
  });
  const matchedBms = allBms.filter((bm) => bookmarkBelongsToStore(bm, id));

  // Resolve all peer stores linked to any multi-store bookmark on this page
  const peerStoreIdSet = new Set<string>();
  for (const bm of matchedBms) {
    if (bm.bookstoreId !== id) peerStoreIdSet.add(bm.bookstoreId);
    for (const extraId of parseAdditionalBookstoreIds(bm.additionalBookstoreIds, bm.bookstoreId)) {
      if (extraId !== id) peerStoreIdSet.add(extraId);
    }
  }
  const peerStoreMap = new Map<string, Bookstore>();
  if (peerStoreIdSet.size > 0) {
    const peerStores = await db.query.bookstores.findMany({
      where: inArray(bookstores.id, Array.from(peerStoreIdSet)),
    });
    for (const ps of peerStores) {
      peerStoreMap.set(ps.id, ps);
    }
  }

  const bms = matchedBms.map((bm) => {
    const otherIds: string[] = [];
    if (bm.bookstoreId !== id) otherIds.push(bm.bookstoreId);
    for (const extraId of parseAdditionalBookstoreIds(bm.additionalBookstoreIds, bm.bookstoreId)) {
      if (extraId !== id && !otherIds.includes(extraId)) otherIds.push(extraId);
    }
    const additionalBookstores = otherIds
      .map((oid) => peerStoreMap.get(oid))
      .filter((s): s is Bookstore => Boolean(s));
    return {
      ...bm,
      additionalBookstores,
    };
  });

  const media = await db.query.archivalMedia.findMany({
    where: eq(archivalMedia.bookstoreId, id),
    orderBy: [asc(archivalMedia.displayOrder)],
  });

  let flagshipStore: (Bookstore & { archivalMedia?: ArchivalMedia[] }) | null = null;
  if (store.flagshipId) {
    const fs = await db.query.bookstores.findFirst({
      where: eq(bookstores.id, store.flagshipId),
    });
    if (fs) {
      const fsMedia = await db.query.archivalMedia.findMany({
        where: eq(archivalMedia.bookstoreId, fs.id),
        orderBy: [asc(archivalMedia.displayOrder)],
      });
      flagshipStore = { ...fs, archivalMedia: fsMedia };
    }
  }

  let rawBranches: Bookstore[] = [];
  if (store.flagshipId) {
    rawBranches = await db.query.bookstores.findMany({
      where: and(eq(bookstores.flagshipId, store.flagshipId), ne(bookstores.id, store.id)),
      orderBy: [asc(bookstores.name)],
    });
  } else {
    rawBranches = await db.query.bookstores.findMany({
      where: eq(bookstores.flagshipId, id),
      orderBy: [asc(bookstores.name)],
    });
  }

  let branches: (Bookstore & { archivalMedia?: ArchivalMedia[] })[] = [];
  if (rawBranches.length > 0) {
    const branchIds = rawBranches.map((b) => b.id);
    const allBranchMedia = await db.query.archivalMedia.findMany({
      where: inArray(archivalMedia.bookstoreId, branchIds),
      orderBy: [asc(archivalMedia.displayOrder)],
    });
    const mediaByStore = new Map<string, ArchivalMedia[]>();
    for (const m of allBranchMedia) {
      const list = mediaByStore.get(m.bookstoreId) || [];
      list.push(m);
      mediaByStore.set(m.bookstoreId, list);
    }
    branches = rawBranches.map((b) => ({
      ...b,
      archivalMedia: mediaByStore.get(b.id) || [],
    }));
  }

  let predecessorStore: Bookstore | null = null;
  if (store.predecessorId && store.predecessorId !== store.id) {
    const pred = await db.query.bookstores.findFirst({
      where: eq(bookstores.id, store.predecessorId),
    });
    predecessorStore = pred || null;
  }

  const successorStores = await db.query.bookstores.findMany({
    where: and(eq(bookstores.predecessorId, id), ne(bookstores.id, id)),
    orderBy: [asc(bookstores.yearOpened), asc(bookstores.name)],
  });

  return {
    ...store,
    bookmarks: bms,
    archivalMedia: media,
    flagshipStore,
    branches: branches || [],
    predecessorStore,
    successorStores,
  };
}

/**
 * Get dynamic filter options available in the current database collection.
 */
export async function getFilterOptions(): Promise<{
  cities: string[];
  states: string[];
  countries: string[];
  eras: { label: string; value: string }[];
  specialties: string[];
}> {
  await ensureDb();
  const allStores = await db.select().from(bookstores);
  const cities = Array.from(new Set(allStores.map((s) => (s.city || "").trim()))).filter(Boolean).sort();
  const states = Array.from(new Set(allStores.map((s) => (s.stateProvince || "").trim()))).filter(Boolean).sort();
  const countries = Array.from(new Set(allStores.map((s) => (s.country || "").trim()))).filter(Boolean).sort();

  const specialtiesSet = new Set<string>();
  for (const store of allStores) {
    if (store.specialties) {
      try {
        const parsed: string[] = JSON.parse(store.specialties);
        parsed.forEach((s) => specialtiesSet.add(s));
      } catch {}
    }
  }

  return {
    cities,
    states,
    countries,
    eras: [
      { label: "All Eras", value: "all" },
      { label: "Early Century (Pre-1940)", value: "pre-1940" },
      { label: "Mid-Century & Post-War (1940–1960)", value: "1940-1960" },
      { label: "Late 20th Century (Post-1960)", value: "post-1960" },
    ],
    specialties: Array.from(specialtiesSet).sort(),
  };
}

/**
 * Fetch all trade proposals ordered by most recent first.
 */
export async function getAllTradeProposals(): Promise<TradeProposal[]> {
  await ensureDb();
  return db.select().from(tradeProposals).orderBy(desc(tradeProposals.createdAt));
}

/**
 * Fetch a single trade proposal by ID.
 */
export async function getTradeProposalById(id: string): Promise<TradeProposal | null> {
  await ensureDb();
  const proposal = await db.query.tradeProposals.findFirst({
    where: eq(tradeProposals.id, id),
  });
  return proposal || null;
}

/**
 * Fetch all non-bookstore bookmarks for the curator admin / management.
 */
export async function getAllNonBookstoreBookmarks(): Promise<NonBookstoreBookmark[]> {
  await ensureDb();
  return db
    .select()
    .from(nonBookstoreBookmarks)
    .orderBy(asc(nonBookstoreBookmarks.displayOrder), asc(nonBookstoreBookmarks.title));
}

/**
 * Fetch non-bookstore bookmarks available for trade (tradeQuantity > 0).
 */
export async function getTradeNonBookstoreBookmarks(): Promise<NonBookstoreBookmark[]> {
  await ensureDb();
  return db
    .select()
    .from(nonBookstoreBookmarks)
    .where(gt(nonBookstoreBookmarks.tradeQuantity, 0))
    .orderBy(asc(nonBookstoreBookmarks.displayOrder), asc(nonBookstoreBookmarks.title));
}

/**
 * Fetch a single non-bookstore bookmark by ID.
 */
export async function getNonBookstoreBookmarkById(id: string): Promise<NonBookstoreBookmark | null> {
  await ensureDb();
  const item = await db.query.nonBookstoreBookmarks.findFirst({
    where: eq(nonBookstoreBookmarks.id, id),
  });
  return item || null;
}

/**
 * Fetch all available tags for non-bookstore bookmarks (aggregating both custom tags table and all tags attached to items).
 */
export async function getAllNonBookstoreTags(): Promise<string[]> {
  await ensureDb();
  const tagSet = new Set<string>();

  // 1. Fetch tags from dedicated nonBookstoreTags table
  try {
    const customTags = await db.select().from(nonBookstoreTags);
    customTags.forEach((t) => tagSet.add(t.name));
  } catch {}

  // 2. Fetch tags from bookmarks
  const items = await db.select({
    tags: nonBookstoreBookmarks.tags,
    category: nonBookstoreBookmarks.category,
  }).from(nonBookstoreBookmarks);

  for (const item of items) {
    if (item.tags) {
      try {
        const parsed: string[] = JSON.parse(item.tags);
        if (Array.isArray(parsed)) {
          parsed.forEach((t) => {
            if (t && typeof t === "string") tagSet.add(t.trim());
          });
        }
      } catch {}
    }
    if (item.category && item.category !== "General Ephemera") {
      tagSet.add(item.category.trim());
    }
  }

  // Always have default base tags if empty
  if (tagSet.size === 0) {
    ["Libraries", "Publishers", "Authors", "Art & Illustration", "Vintage Advertising"].forEach((t) => tagSet.add(t));
  }

  return Array.from(tagSet).sort((a, b) => a.localeCompare(b));
}

/**
 * Fetch distinct categories from non-bookstore bookmarks.
 */
export async function getNonBookstoreCategories(): Promise<string[]> {
  return getAllNonBookstoreTags();
}

/**
 * Fetch all website contact messages ordered newest first.
 */
export async function getAllContactMessages(): Promise<ContactMessage[]> {
  await ensureDb();
  return db
    .select()
    .from(contactMessages)
    .orderBy(desc(contactMessages.createdAt));
}

/**
 * Fetch all Bookstore News entries (Births / Openings and Obituaries / Closings),
 * ordered newest year first, then most recently created.
 */
export async function getAllBookstoreNews(): Promise<BookstoreNewsEntry[]> {
  await ensureDb();
  const rows = await db
    .select()
    .from(bookstoreNews)
    .orderBy(desc(bookstoreNews.year), desc(bookstoreNews.createdAt));
  return rows.filter((row) => !row.isHidden);
}

/**
 * Fetch a single Bookstore News entry by ID.
 */
export async function getBookstoreNewsById(
  id: string
): Promise<BookstoreNewsEntry | null> {
  await ensureDb();
  const entry = await db.query.bookstoreNews.findFirst({
    where: eq(bookstoreNews.id, id),
  });
  return entry || null;
}
