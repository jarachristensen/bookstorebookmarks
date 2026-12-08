import React from "react";
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { ExhibitGalleryClient } from "@/components/exhibit/ExhibitGalleryClient";
import { BookstoresDirectoryClient } from "@/components/bookstores/BookstoresDirectoryClient";
import { BookstoreDetailView } from "@/components/bookstores/BookstoreDetailView";
import {
  BookmarkWithDetails,
  BookstoreWithDetails,
  getBookstoreById,
} from "@/lib/db/queries";
import { saveBookstoreDossier, deleteBookstore } from "@/lib/db/mutations";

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
    id: "owl-books",
    name: "The Owl Bookshop",
    storeType: "independent",
    formerNames: "Smith's Used Books (1982–1998)",
    predecessorId: null,
    city: "Portland",
    stateProvince: "OR",
    country: "United States",
    streetAddress: "123 Burnside St",
    locations: null,
    timelineEvents: null,
    isFlagship: false,
    flagshipId: null,
    chainName: null,
    branchLabel: null,
    yearOpened: 1982,
    yearClosed: null,
    isStillOperating: true,
    founders: "Jane Smith",
    specialties: "[]",
    historicalBlurb: "Neighborhood bookshop.",
    notablePatronsTrivia: "[]",
    websiteUrl: null,
    createdAt: now,
    updatedAt: now,
    bookmarks: [],
    archivalMedia: [],
    flagshipStore: null,
    branches: [],
    predecessorStore: null,
    successorStores: [],
    ...overrides,
  };
}

describe("Formerly Known As Search & Display", () => {
  it("finds bookmarks on the Home Page when searching by a bookstore's former name", () => {
    const store = makeStore({});
    const now = new Date().toISOString();
    const bm: BookmarkWithDetails = {
      id: "bm-owl",
      bookstoreId: store.id,
      title: "Owl Classic Bookmark",
      accessionNo: "BM-OWL-1",
      frontImageUrl: "/images/placeholder-bookmark.png",
      backImageUrl: null,
      yearProduced: 1990,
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
      bookstore: { ...store, archivalMedia: [] },
    };

    render(
      <ExhibitGalleryClient
        initialBookmarks={[bm]}
        filterOptions={{
          cities: ["Portland"],
          states: ["OR"],
          countries: ["United States"],
          eras: [{ label: "All Eras", value: "all" }],
          specialties: [],
        }}
      />
    );

    const searchInput = screen.getByPlaceholderText(/search bookmarks|search/i);
    fireEvent.change(searchInput, { target: { value: "Smith's Used Books" } });
    expect(screen.getByAltText("Owl Classic Bookmark")).toBeTruthy();
  });

  it("finds bookstores in the Directory by former name and shows Formerly subtitle on cards", () => {
    const store = makeStore({});
    render(<BookstoresDirectoryClient bookstores={[store]} />);

    expect(screen.getByText(/Formerly: Smith's Used Books/i)).toBeTruthy();

    const searchInput = screen.getByPlaceholderText(/Search bookstores/i);
    fireEvent.change(searchInput, { target: { value: "Smith's Used" } });
    expect(screen.getByText("The Owl Bookshop")).toBeTruthy();
  });

  it("does not match unrelated bookmarks when query only appears in acquisitionNotes or historicalBlurb", () => {
    const now = new Date().toISOString();
    const bookmanStore = makeStore({
      id: "the-bookman",
      name: "The Bookman",
      formerNames: null,
      city: "Orange",
      stateProvince: "CA",
      historicalBlurb: "Beloved used bookstore in Orange, California.",
    });
    const unrelatedStore = makeStore({
      id: "red-rock-books",
      name: "Red Rock Books",
      formerNames: null,
      city: "Ridgecrest",
      stateProvince: "CA",
      historicalBlurb: "Mentioned alongside The Bookman in a 1998 California bookshop guide.",
    });

    const bookmanBm: BookmarkWithDetails = {
      id: "bm-bookman",
      bookstoreId: bookmanStore.id,
      title: "The Bookman Classic",
      accessionNo: "BM-BK-1",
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
      bookstore: { ...bookmanStore, archivalMedia: [] },
    };

    const unrelatedBm: BookmarkWithDetails = {
      ...bookmanBm,
      id: "bm-red-rock",
      bookstoreId: unrelatedStore.id,
      title: "Red Rock Books Bookmark",
      accessionNo: "BM-RR-1",
      acquisitionNotes: "Donated by The Bookman in Orange, CA",
      bookstore: { ...unrelatedStore, archivalMedia: [] },
    };

    render(
      <ExhibitGalleryClient
        initialBookmarks={[bookmanBm, unrelatedBm]}
        filterOptions={{
          cities: ["Orange", "Ridgecrest"],
          states: ["CA"],
          countries: ["United States"],
          eras: [{ label: "All Eras", value: "all" }],
          specialties: [],
        }}
      />
    );

    const searchInput = screen.getByPlaceholderText(/search bookmarks|search/i);
    fireEvent.change(searchInput, { target: { value: "The Bookman" } });

    expect(screen.getByAltText("The Bookman Classic")).toBeTruthy();
    expect(screen.queryByAltText("Red Rock Books Bookmark")).toBeNull();
  });
});

describe("BookstoreDetailView Lineage & Former Names", () => {
  it("renders Formerly Known As subtitle and Preceded By / Succeeded By lineage links", () => {
    const oldStore = makeStore({
      id: "old-corner-books",
      name: "Old Corner Books",
      formerNames: null,
      yearOpened: 1974,
      yearClosed: 2024,
      isStillOperating: false,
    });

    const newStore = makeStore({
      id: "new-leaf-books",
      name: "New Leaf Bookshop",
      formerNames: "Leaf & Page (2024)",
      predecessorId: oldStore.id,
      yearOpened: 2024,
      isStillOperating: true,
      predecessorStore: oldStore,
    });

    const oldStoreWithSuccessor = makeStore({
      ...oldStore,
      successorStores: [newStore],
    });

    // Render new store -> shows Formerly Known As + Preceded By link
    render(<BookstoreDetailView bookstore={newStore} />);
    expect(screen.getByText(/Formerly known as/i)).toBeTruthy();
    expect(screen.getByText("Leaf & Page (2024)")).toBeTruthy();
    expect(screen.getByTestId("bookstore-lineage-banner")).toBeTruthy();
    const predLink = screen.getByRole("link", { name: /Formerly the site of Old Corner Books/i });
    expect(predLink.getAttribute("href")).toBe("/bookstores/old-corner-books");

    cleanup();

    // Render old store -> shows automatic Succeeded By link
    render(<BookstoreDetailView bookstore={oldStoreWithSuccessor} />);
    expect(screen.getByTestId("bookstore-lineage-banner")).toBeTruthy();
    const succLink = screen.getByRole("link", { name: /Succeeded by New Leaf Bookshop/i });
    expect(succLink.getAttribute("href")).toBe("/bookstores/new-leaf-books");
  });
});

describe("Database Persistence for Former Names & Predecessor/Successor Lineage", () => {
  const createdIds: string[] = [];

  afterEach(async () => {
    for (const id of createdIds.splice(0)) {
      await deleteBookstore(id);
    }
  });

  it("persists formerNames & predecessorId, blocks self-linking, and auto-resolves successorStores", async () => {
    const suffix = Date.now();
    const oldId = `test-lineage-old-${suffix}`;
    const newId = `test-lineage-new-${suffix}`;
    createdIds.push(oldId, newId);

    // Attempt self-link on old store -> should sanitize predecessorId to null
    await saveBookstoreDossier({
      bookstore: {
        id: oldId,
        name: "Test Old Bookshop",
        formerNames: "Original Corner Books (1970–1980)",
        predecessorId: oldId,
        city: "Austin",
        stateProvince: "TX",
        country: "United States",
        yearOpened: 1970,
        yearClosed: 2025,
        isStillOperating: false,
        historicalBlurb: "Classic neighborhood shop.",
      },
    });

    await saveBookstoreDossier({
      bookstore: {
        id: newId,
        name: "Test Successor Bookshop",
        predecessorId: oldId,
        city: "Austin",
        stateProvince: "TX",
        country: "United States",
        yearOpened: 2025,
        isStillOperating: true,
        historicalBlurb: "New owners opened in the beloved historic space.",
      },
    });

    const fetchedOld = await getBookstoreById(oldId);
    expect(fetchedOld?.formerNames).toBe("Original Corner Books (1970–1980)");
    expect(fetchedOld?.predecessorId).toBeNull();
    expect(fetchedOld?.successorStores?.map((s) => s.id)).toContain(newId);

    const fetchedNew = await getBookstoreById(newId);
    expect(fetchedNew?.predecessorId).toBe(oldId);
    expect(fetchedNew?.predecessorStore?.id).toBe(oldId);
    expect(fetchedNew?.predecessorStore?.name).toBe("Test Old Bookshop");
  });
});
