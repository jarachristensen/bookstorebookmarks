import React from "react";
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import {
  normalizeStoreType,
  formatBookstoreLocation,
  shouldShowStoreMap,
} from "@/lib/utils/store-type";
import { ExhibitGalleryClient } from "@/components/exhibit/ExhibitGalleryClient";
import { BookstoresDirectoryClient } from "@/components/bookstores/BookstoresDirectoryClient";
import { BookstoreDetailView } from "@/components/bookstores/BookstoreDetailView";
import { BookmarkWithDetails, BookstoreWithDetails, getBookstoreById, getMissingUSStates } from "@/lib/db/queries";
import { saveBookmarkAndBookstore, saveBookstoreDossier, deleteBookstore } from "@/lib/db/mutations";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
  usePathname: () => "/",
  useSearchParams: () => new URLSearchParams(),
}));

vi.mock("framer-motion", () => ({
  AnimatePresence: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  motion: new Proxy(
    {},
    {
      get: (_target, prop: string) =>
        ({ children, ...rest }: any) => {
          const Tag = prop as any;
          const {
            initial,
            animate,
            exit,
            transition,
            layout,
            whileHover,
            whileTap,
            ...domProps
          } = rest;
          return <Tag {...domProps}>{children}</Tag>;
        },
    }
  ),
}));

afterEach(() => {
  cleanup();
});

function makeStore(overrides: Partial<BookstoreWithDetails>): BookstoreWithDetails {
  const now = new Date().toISOString();
  return {
    id: "indie-1",
    name: "Green Apple Books",
    storeType: "independent",
    city: "San Francisco",
    stateProvince: "CA",
    country: "United States",
    streetAddress: "506 Clement St",
    locations: null,
    timelineEvents: null,
    isFlagship: false,
    flagshipId: null,
    chainName: null,
    branchLabel: null,
    yearOpened: 1967,
    yearClosed: null,
    isStillOperating: true,
    founders: "Richard Savoy",
    specialties: "[]",
    historicalBlurb: "Beloved neighborhood independent bookstore.",
    notablePatronsTrivia: "[]",
    websiteUrl: "https://greenapplebooks.com",
    createdAt: now,
    updatedAt: now,
    bookmarks: [],
    archivalMedia: [],
    flagshipStore: null,
    branches: [],
    ...overrides,
  };
}

function makeBookmark(
  id: string,
  title: string,
  store: BookstoreWithDetails
): BookmarkWithDetails {
  const now = new Date().toISOString();
  return {
    id,
    bookstoreId: store.id,
    title,
    accessionNo: `BM-${id}`,
    frontImageUrl: "/images/placeholder-bookmark.png",
    backImageUrl: null,
    yearProduced: 1995,
    material: "Cardstock",
    dimensions: '2" × 6"',
    condition: "Fine",
    acquisitionDate: null,
    acquisitionNotes: null,
    isFeatured: false,
    isBooksellerTicket: false,
    tradeQuantity: 0,
    tradeCondition: null,
    tradePhotos: null,
    displayOrder: 0,
    accentColor: "#881337",
    createdAt: now,
    updatedAt: now,
    bookstore: {
      ...store,
      archivalMedia: store.archivalMedia || [],
    },
  };
}

describe("Store Type Utilities", () => {
  it("normalizes store types safely with independent as fallback", () => {
    expect(normalizeStoreType("independent")).toBe("independent");
    expect(normalizeStoreType("chain")).toBe("chain");
    expect(normalizeStoreType("online")).toBe("online");
    expect(normalizeStoreType(null)).toBe("independent");
    expect(normalizeStoreType(undefined)).toBe("independent");
    expect(normalizeStoreType("unknown")).toBe("independent");
  });

  it("formats locations cleanly for independent, chain, and online stores", () => {
    expect(
      formatBookstoreLocation({
        storeType: "online",
        city: "",
        country: "United States",
      })
    ).toBe("Online Only");

    expect(
      formatBookstoreLocation({
        storeType: "chain",
        city: "",
        stateProvince: null,
        country: "United States",
      })
    ).toBe("National / Brand-Wide");

    expect(
      formatBookstoreLocation({
        storeType: "chain",
        city: "",
        stateProvince: null,
        country: "United Kingdom",
      })
    ).toBe("National Chain (United Kingdom)");

    expect(
      formatBookstoreLocation({
        storeType: "chain",
        city: "New York",
        stateProvince: "NY",
        country: "United States",
      })
    ).toBe("New York, NY, United States");

    expect(
      formatBookstoreLocation({
        storeType: "independent",
        city: "San Francisco",
        stateProvince: "CA",
        country: "United States",
      })
    ).toBe("San Francisco, CA, United States");
  });

  it("hides Google Map for online stores and addressless brand-wide chains", () => {
    expect(shouldShowStoreMap({ storeType: "online", city: "", streetAddress: null })).toBe(false);
    expect(shouldShowStoreMap({ storeType: "chain", city: "", streetAddress: null, locations: null })).toBe(false);
    expect(shouldShowStoreMap({ storeType: "chain", city: "Chicago", streetAddress: null })).toBe(true);
    expect(shouldShowStoreMap({ storeType: "independent", city: "Portland", streetAddress: "1005 W Burnside St" })).toBe(true);
  });
});

describe("ExhibitGalleryClient Store Type Filtering & Search Override", () => {
  const indieStore = makeStore({ id: "indie-1", name: "Green Apple Books", storeType: "independent" });
  const chainStore = makeStore({
    id: "chain-1",
    name: "Barnes & Noble",
    storeType: "chain",
    city: "",
    stateProvince: null,
    streetAddress: null,
  });
  const onlineStore = makeStore({
    id: "online-1",
    name: "Bookshop.org",
    storeType: "online",
    city: "",
    stateProvince: null,
    streetAddress: null,
    websiteUrl: "https://bookshop.org",
  });

  const bookmarks: BookmarkWithDetails[] = [
    makeBookmark("bm-indie", "Green Apple Classic", indieStore),
    makeBookmark("bm-chain", "Barnes & Noble Holiday", chainStore),
    makeBookmark("bm-online", "Bookshop.org Launch", onlineStore),
  ];

  const filterOptions = {
    cities: ["San Francisco"],
    states: ["CA"],
    countries: ["United States"],
    eras: [{ label: "All Eras", value: "all" }],
    specialties: [],
  };

  it("shows only Independent bookmarks by default, switches pills, and searches across ALL store types automatically", () => {
    render(<ExhibitGalleryClient initialBookmarks={bookmarks} filterOptions={filterOptions} />);

    // Default: Independent only
    expect(screen.getByAltText("Green Apple Classic")).toBeTruthy();
    expect(screen.queryByAltText("Barnes & Noble Holiday")).toBeNull();
    expect(screen.queryByAltText("Bookshop.org Launch")).toBeNull();

    // Switch to National Chains pill
    fireEvent.click(screen.getByRole("tab", { name: /National Chains/i }));
    expect(screen.queryByAltText("Green Apple Classic")).toBeNull();
    expect(screen.getByAltText("Barnes & Noble Holiday")).toBeTruthy();

    // Switch to Online-Only pill
    fireEvent.click(screen.getByRole("tab", { name: /Online-Only/i }));
    expect(screen.getByAltText("Bookshop.org Launch")).toBeTruthy();
    expect(screen.queryByAltText("Barnes & Noble Holiday")).toBeNull();

    // Switch back to Independent, then search for Barnes & Noble -> MUST find it across all types!
    fireEvent.click(screen.getByRole("tab", { name: /Independent/i }));
    expect(screen.queryByAltText("Barnes & Noble Holiday")).toBeNull();

    const searchInput = screen.getByPlaceholderText(/search bookmarks|search/i);
    fireEvent.change(searchInput, { target: { value: "Barnes" } });
    expect(screen.getByAltText("Barnes & Noble Holiday")).toBeTruthy();
    expect(screen.getByText(/Searching all store types/i)).toBeTruthy();

    // Search for Online-Only store while Independent was selected -> MUST find it too!
    fireEvent.change(searchInput, { target: { value: "Bookshop.org" } });
    expect(screen.getByAltText("Bookshop.org Launch")).toBeTruthy();

    // Clear search -> returns to Independent default view
    fireEvent.change(searchInput, { target: { value: "" } });
    expect(screen.getByAltText("Green Apple Classic")).toBeTruthy();
    expect(screen.queryByAltText("Bookshop.org Launch")).toBeNull();
  });
});

describe("BookstoresDirectoryClient Store Type Filtering & Search Override", () => {
  const stores: BookstoreWithDetails[] = [
    makeStore({ id: "indie-dir", name: "City Lights Books", storeType: "independent", city: "San Francisco" }),
    makeStore({ id: "chain-dir", name: "B. Dalton Bookseller", storeType: "chain", city: "", stateProvince: null, streetAddress: null }),
    makeStore({ id: "online-dir", name: "ThriftBooks", storeType: "online", city: "", stateProvince: null, streetAddress: null }),
  ];

  it("defaults to Independent and automatically searches across ALL store types when searching", () => {
    render(<BookstoresDirectoryClient bookstores={stores} />);

    // Default: Independent only
    expect(screen.getByText("City Lights Books")).toBeTruthy();
    expect(screen.queryByText("B. Dalton Bookseller")).toBeNull();
    expect(screen.queryByText("ThriftBooks")).toBeNull();

    // Search finds National Chain & Online-Only without switching pill
    const searchInput = screen.getByPlaceholderText(/Search bookstores/i);
    fireEvent.change(searchInput, { target: { value: "Dalton" } });
    expect(screen.getByText("B. Dalton Bookseller")).toBeTruthy();
    expect(screen.getByText("National / Brand-Wide")).toBeTruthy();
    expect(screen.getByText(/Searching all store types/i)).toBeTruthy();

    fireEvent.change(searchInput, { target: { value: "ThriftBooks" } });
    expect(screen.getByText("ThriftBooks")).toBeTruthy();
    expect(screen.getByText("Online Only")).toBeTruthy();

    // Clear search -> returns to Independent
    fireEvent.change(searchInput, { target: { value: "" } });
    expect(screen.getByText("City Lights Books")).toBeTruthy();
    expect(screen.queryByText("ThriftBooks")).toBeNull();

    // Click All pill -> shows all 3
    fireEvent.click(screen.getByRole("tab", { name: /^All/i }));
    expect(screen.getByText("City Lights Books")).toBeTruthy();
    expect(screen.getByText("B. Dalton Bookseller")).toBeTruthy();
    expect(screen.getByText("ThriftBooks")).toBeTruthy();
  });
});

describe("BookstoreDetailView Online & Chain Presentation", () => {
  it("hides Google Map and shows Online Bookstore badge for online-only stores", () => {
    const onlineStore = makeStore({
      id: "online-detail-1",
      name: "Bookshop.org",
      storeType: "online",
      city: "",
      stateProvince: null,
      streetAddress: null,
    });

    render(<BookstoreDetailView bookstore={onlineStore} />);
    expect(screen.getByText("ONLINE BOOKSTORE")).toBeTruthy();
    expect(screen.getByText("Online Only")).toBeTruthy();
    expect(screen.queryByTitle(/Google Maps/i)).toBeNull();
  });

  it("hides Google Map and shows National Chain badge for addressless brand-wide chain stores", () => {
    const chainStore = makeStore({
      id: "chain-detail-1",
      name: "Waldenbooks",
      storeType: "chain",
      city: "",
      stateProvince: null,
      streetAddress: null,
      isStillOperating: false,
      yearClosed: 2011,
    });

    render(<BookstoreDetailView bookstore={chainStore} />);
    expect(screen.getByText("NATIONAL CHAIN")).toBeTruthy();
    expect(screen.getByText("National / Brand-Wide")).toBeTruthy();
    expect(screen.queryByTitle(/Google Maps/i)).toBeNull();
  });
});

describe("Database Persistence & Missing US States Exclusion", () => {
  const createdStoreIds: string[] = [];

  afterEach(async () => {
    for (const id of createdStoreIds.splice(0)) {
      await deleteBookstore(id);
    }
  });

  it("persists online and brand-wide chain bookstores with empty city and excludes them from Missing US States", async () => {
    const uniqueSuffix = Date.now();
    const onlineId = `test-online-store-${uniqueSuffix}`;
    const chainId = `test-chain-store-${uniqueSuffix}`;
    createdStoreIds.push(onlineId, chainId);

    // Pick a state currently missing from DB so we can verify online/brand-wide chain doesn't mark it collected
    const beforeMissing = await getMissingUSStates();
    const sampleMissingState = beforeMissing.missingStates[0]?.name || "Wyoming";

    await saveBookstoreDossier({
      bookstore: {
        id: onlineId,
        name: "Test Online Bookshop",
        storeType: "online",
        city: "",
        stateProvince: sampleMissingState,
        country: "United States",
        yearOpened: 2020,
        isStillOperating: true,
        historicalBlurb: "Online-only bookseller.",
        websiteUrl: "https://example.com",
      },
    });

    await saveBookmarkAndBookstore({
      bookmark: {
        title: "Test Brand-Wide Chain Bookmark",
        frontImageUrl: "/images/placeholder-bookmark.png",
        material: "Cardstock",
        dimensions: '2" × 6"',
        condition: "Fine",
      },
      bookstore: {
        id: chainId,
        name: "Test National Chain",
        storeType: "chain",
        city: "",
        stateProvince: sampleMissingState,
        country: "United States",
        yearOpened: 1966,
        yearClosed: 2010,
        isStillOperating: false,
        historicalBlurb: "Nationwide mall bookstore chain.",
      },
    });

    const savedOnline = await getBookstoreById(onlineId);
    expect(savedOnline?.storeType).toBe("online");
    expect(savedOnline?.city).toBe("");
    expect(savedOnline?.stateProvince).toBeNull();

    const savedChain = await getBookstoreById(chainId);
    expect(savedChain?.storeType).toBe("chain");
    expect(savedChain?.city).toBe("");

    const afterMissing = await getMissingUSStates();
    expect(afterMissing.missingCount).toBe(beforeMissing.missingCount);
  });

  it("automatically propagates National Chain storeType to synced branches, newly linked branches, and existing branches", async () => {
    const uniqueSuffix = Date.now();
    const flagshipId = `test-chain-flagship-${uniqueSuffix}`;
    const existingBranchId = `test-existing-branch-${uniqueSuffix}`;
    const followupBranchId = `test-followup-branch-${uniqueSuffix}`;
    const syncedLocBranchId = `test-synced-loc-branch-${uniqueSuffix}`;
    createdStoreIds.push(flagshipId, existingBranchId, followupBranchId, syncedLocBranchId);

    // 1. Start with an Independent flagship and an existing Independent branch linked to it
    await saveBookstoreDossier({
      bookstore: {
        id: flagshipId,
        name: "Test Borders Flagship",
        storeType: "independent",
        isFlagship: true,
        city: "Ann Arbor",
        stateProvince: "MI",
        country: "United States",
        yearOpened: 1971,
        yearClosed: 2011,
        isStillOperating: false,
        historicalBlurb: "Original flagship.",
      },
    });

    await saveBookstoreDossier({
      bookstore: {
        id: existingBranchId,
        name: "Test Borders (Existing Branch)",
        storeType: "independent",
        isFlagship: false,
        flagshipId,
        branchLabel: "Existing Branch",
        city: "Detroit",
        stateProvince: "MI",
        country: "United States",
        yearOpened: 1985,
        yearClosed: 2011,
        isStillOperating: false,
        historicalBlurb: "Existing branch before flagship was marked as National Chain.",
      },
    });

    // 2. Mark the flagship as National Chain AND add a secondary branch location in `locations`
    await saveBookstoreDossier({
      bookstore: {
        id: flagshipId,
        name: "Test Borders Flagship",
        storeType: "chain",
        isFlagship: true,
        city: "Ann Arbor",
        stateProvince: "MI",
        country: "United States",
        yearOpened: 1971,
        yearClosed: 2011,
        isStillOperating: false,
        historicalBlurb: "Original flagship, now marked National Chain.",
        locations: [
          {
            id: "loc-1",
            label: "1st Location (Flagship)",
            streetAddress: "209 S State St",
            city: "Ann Arbor",
            stateProvince: "MI",
            country: "United States",
            isCurrent: false,
          },
          {
            id: syncedLocBranchId,
            label: "2nd Location Branch",
            streetAddress: "300 Main St",
            city: "Chicago",
            stateProvince: "IL",
            country: "United States",
            isMovedFrom: false,
            isCurrent: false,
          },
        ],
      },
    });

    // Existing branch MUST now be "chain", while relocated address in `locations` MUST NOT spawn a duplicate store
    const updatedExistingBranch = await getBookstoreById(existingBranchId);
    expect(updatedExistingBranch?.storeType).toBe("chain");

    const rogueLocStore = await getBookstoreById(syncedLocBranchId);
    expect(rogueLocStore).toBeNull();

    // 3. Create a brand-new follow-up branch linked to the National Chain flagship without specifying storeType
    await saveBookstoreDossier({
      bookstore: {
        id: followupBranchId,
        name: "Test Borders (Follow-up Branch)",
        isFlagship: false,
        flagshipId,
        branchLabel: "Follow-up Branch",
        city: "Seattle",
        stateProvince: "WA",
        country: "United States",
        yearOpened: 1995,
        yearClosed: 2011,
        isStillOperating: false,
        historicalBlurb: "Follow-up branch.",
      },
    });

    const savedFollowup = await getBookstoreById(followupBranchId);
    expect(savedFollowup?.storeType).toBe("chain");
  });
});
