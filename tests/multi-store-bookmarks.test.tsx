import React from "react";
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup, waitFor } from "@testing-library/react";
import {
  parseAdditionalBookstoreIds,
  serializeAdditionalBookstoreIds,
  bookmarkBelongsToStore,
} from "@/lib/utils/additional-bookstores";
import {
  getBookmarksWithBookstores,
  getBookstoreById,
  getAllBookstores,
  getBookmarkBySlug,
  getMissingUSStates,
  BookmarkWithDetails,
} from "@/lib/db/queries";
import {
  saveBookstoreDossier,
  saveBookmarkAndBookstore,
  deleteBookmark,
  deleteBookstore,
} from "@/lib/db/mutations";
import { ExhibitGalleryClient } from "@/components/exhibit/ExhibitGalleryClient";
import { BookmarkInspector } from "@/components/exhibit/BookmarkInspector";
import { BookmarkForm } from "@/components/admin/BookmarkForm";
import { Bookstore } from "@/db/schema";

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
  vi.restoreAllMocks();
});

function makeBookstore(overrides: Partial<Bookstore>): Bookstore {
  const now = new Date().toISOString();
  return {
    id: "store-a",
    name: "Borders Books & Music",
    storeType: "chain",
    formerNames: null,
    predecessorId: null,
    city: "Ann Arbor",
    stateProvince: "MI",
    country: "United States",
    streetAddress: "303 S State St",
    locations: null,
    timelineEvents: null,
    isFlagship: true,
    flagshipId: null,
    chainName: "Borders",
    branchLabel: "Flagship",
    yearOpened: 1971,
    yearClosed: 2011,
    isStillOperating: false,
    founders: "Tom & Louis Borders",
    specialties: "[]",
    historicalBlurb: "Original Ann Arbor flagship.",
    notablePatronsTrivia: "[]",
    websiteUrl: null,
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

describe("additional-bookstores utility helpers", () => {
  it("parses JSON strings, arrays, deduplicates, and excludes primary store ID", () => {
    expect(parseAdditionalBookstoreIds('["store-b","store-c","store-a","store-b"]', "store-a")).toEqual([
      "store-b",
      "store-c",
    ]);
    expect(parseAdditionalBookstoreIds(["store-b", "  store-c  ", "store-a", ""], "store-a")).toEqual([
      "store-b",
      "store-c",
    ]);
    expect(parseAdditionalBookstoreIds(null, "store-a")).toEqual([]);
    expect(parseAdditionalBookstoreIds("not-json", "store-a")).toEqual([]);
  });

  it("serializes arrays cleanly or returns null when empty", () => {
    expect(serializeAdditionalBookstoreIds(["store-b", "store-a", "store-b"], "store-a")).toBe(
      '["store-b"]'
    );
    expect(serializeAdditionalBookstoreIds(["store-a"], "store-a")).toBeNull();
    expect(serializeAdditionalBookstoreIds([], "store-a")).toBeNull();
  });

  it("checks bookmarkBelongsToStore across both primary and additional bookstore IDs", () => {
    const bm = {
      bookstoreId: "store-a",
      additionalBookstoreIds: '["store-b","store-c"]',
    };
    expect(bookmarkBelongsToStore(bm, "store-a")).toBe(true);
    expect(bookmarkBelongsToStore(bm, "store-b")).toBe(true);
    expect(bookmarkBelongsToStore(bm, "store-c")).toBe(true);
    expect(bookmarkBelongsToStore(bm, "store-d")).toBe(false);
  });
});

describe("Multi-Store Bookmark Database Queries & Mutations", () => {
  it("stores one bookmark linked to 3 stores, shows once in archive, shows on all 3 store pages, counts states, and survives deleting primary store", async () => {
    const suffix = `ms-${Date.now()}`;
    const storeAId = `borders-ann-arbor-${suffix}`;
    const storeBId = `borders-chicago-${suffix}`;
    const storeCId = `borders-wyoming-${suffix}`;

    let createdBookmarkId: string | null = null;

    try {
      await saveBookstoreDossier({
        bookstore: {
          id: storeAId,
          name: "Borders Ann Arbor Test",
          storeType: "chain",
          city: "Ann Arbor",
          stateProvince: "MI",
          country: "United States",
          yearOpened: 1971,
          isStillOperating: false,
          yearClosed: 2011,
          isFlagship: true,
          historicalBlurb: "Flagship test store",
        },
      });

      await saveBookstoreDossier({
        bookstore: {
          id: storeBId,
          name: "Borders Chicago Test",
          storeType: "chain",
          city: "Chicago",
          stateProvince: "IL",
          country: "United States",
          yearOpened: 1995,
          isStillOperating: false,
          yearClosed: 2011,
          flagshipId: storeAId,
          historicalBlurb: "Chicago branch test store",
        },
      });

      await saveBookstoreDossier({
        bookstore: {
          id: storeCId,
          name: "Borders Cheyenne Test",
          storeType: "chain",
          city: "Cheyenne",
          stateProvince: "WY",
          country: "United States",
          yearOpened: 1998,
          isStillOperating: false,
          yearClosed: 2011,
          flagshipId: storeAId,
          historicalBlurb: "Wyoming branch test store",
        },
      });

      createdBookmarkId = await saveBookmarkAndBookstore({
        bookmark: {
          bookstoreId: storeAId,
          additionalBookstoreIds: [storeBId, storeCId, storeAId], // primary should be deduped out
          title: `Borders Multi-Location Holiday Bookmark ${suffix}`,
          frontImageUrl: "/images/placeholder-bookmark.png",
          material: "Cardstock",
          dimensions: '2" × 6"',
          condition: "Fine",
        },
        bookstore: {
          id: storeAId,
          name: "Borders Ann Arbor Test",
          storeType: "chain",
          city: "Ann Arbor",
          stateProvince: "MI",
          country: "United States",
          yearOpened: 1971,
          isStillOperating: false,
          yearClosed: 2011,
          historicalBlurb: "Flagship test store",
        },
      });

      // 1. Appears ONCE on the main archive query, with both additional bookstores populated
      const allArchive = await getBookmarksWithBookstores();
      const matchingArchive = allArchive.filter((b) => b.id === createdBookmarkId);
      expect(matchingArchive.length).toBe(1);
      expect(matchingArchive[0].bookstoreId).toBe(storeAId);
      expect((matchingArchive[0].additionalBookstores || []).map((s) => s.id).sort()).toEqual(
        [storeBId, storeCId].sort()
      );

      // 2. Filtering archive by additional store's city or state returns the bookmark ONCE
      const chicagoFiltered = await getBookmarksWithBookstores({ city: "Chicago" });
      expect(chicagoFiltered.filter((b) => b.id === createdBookmarkId).length).toBe(1);

      const wyomingFiltered = await getBookmarksWithBookstores({ state: "WY" });
      expect(wyomingFiltered.filter((b) => b.id === createdBookmarkId).length).toBe(1);

      const searchFiltered = await getBookmarksWithBookstores({ search: "Cheyenne" });
      expect(searchFiltered.filter((b) => b.id === createdBookmarkId).length).toBe(1);

      // 3. Appears on EVERY linked bookstore's detail page, with peer stores resolved
      const [detailA, detailB, detailC] = await Promise.all([
        getBookstoreById(storeAId),
        getBookstoreById(storeBId),
        getBookstoreById(storeCId),
      ]);
      expect(detailA?.bookmarks.some((b) => b.id === createdBookmarkId)).toBe(true);
      expect(detailB?.bookmarks.some((b) => b.id === createdBookmarkId)).toBe(true);
      expect(detailC?.bookmarks.some((b) => b.id === createdBookmarkId)).toBe(true);

      // On Store B's page, peer additionalBookstores should include A and C (not B itself)
      const bmOnB = detailB?.bookmarks.find((b) => b.id === createdBookmarkId);
      expect((bmOnB?.additionalBookstores || []).map((s) => s.id).sort()).toEqual(
        [storeAId, storeCId].sort()
      );

      // 4. getAllBookstores includes the bookmark under all 3 stores
      const allStores = await getAllBookstores();
      for (const sid of [storeAId, storeBId, storeCId]) {
        const st = allStores.find((s) => s.id === sid);
        expect(st?.bookmarks.some((b) => b.id === createdBookmarkId)).toBe(true);
      }

      // 5. getMissingUSStates recognizes Wyoming via additionalBookstoreIds
      const missingBeforeDelete = await getMissingUSStates();
      expect(missingBeforeDelete.representedStates).toContain("Wyoming");
      expect(missingBeforeDelete.missingStates).not.toContain("Wyoming");

      // 6. Deleting the PRIMARY store promotes Store B to primary and preserves the bookmark!
      await deleteBookstore(storeAId);
      const afterPrimaryDelete = await getBookmarkBySlug(createdBookmarkId);
      expect(afterPrimaryDelete).toBeTruthy();
      expect(afterPrimaryDelete?.bookstoreId).toBe(storeBId);
      expect(
        parseAdditionalBookstoreIds(afterPrimaryDelete?.additionalBookstoreIds, storeBId)
      ).toEqual([storeCId]);

      // 7. Deleting an additional store (Store C) cleanly removes it from additionalBookstoreIds
      await deleteBookstore(storeCId);
      const afterExtraDelete = await getBookmarkBySlug(createdBookmarkId);
      expect(afterExtraDelete).toBeTruthy();
      expect(afterExtraDelete?.bookstoreId).toBe(storeBId);
      expect(
        parseAdditionalBookstoreIds(afterExtraDelete?.additionalBookstoreIds, storeBId)
      ).toEqual([]);
    } finally {
      if (createdBookmarkId) {
        await deleteBookmark(createdBookmarkId).catch(() => {});
      }
      await deleteBookstore(storeAId).catch(() => {});
      await deleteBookstore(storeBId).catch(() => {});
      await deleteBookstore(storeCId).catch(() => {});
    }
  });
});

describe("Multi-Store Bookmark UI Components", () => {
  it("ExhibitGalleryClient finds a multi-store bookmark by an additionally linked store's city/name and displays it once", () => {
    const storeA = makeBookstore({
      id: "borders-aa",
      name: "Borders Ann Arbor",
      city: "Ann Arbor",
      stateProvince: "MI",
    });
    const storeB = makeBookstore({
      id: "borders-msp",
      name: "Borders Minneapolis",
      city: "Minneapolis",
      stateProvince: "MN",
      isFlagship: false,
      flagshipId: "borders-aa",
    });
    const now = new Date().toISOString();
    const bm: BookmarkWithDetails = {
      id: "bm-borders-multi",
      bookstoreId: storeA.id,
      additionalBookstoreIds: JSON.stringify([storeB.id]),
      title: "Borders Multi-Store Bookmark",
      accessionNo: "BM-BRD-1",
      frontImageUrl: "/images/placeholder-bookmark.png",
      backImageUrl: null,
      yearProduced: 1999,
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
      bookstore: { ...storeA, archivalMedia: [] },
      additionalBookstores: [storeB],
    };

    render(
      <ExhibitGalleryClient
        initialBookmarks={[bm]}
        filterOptions={{
          cities: ["Ann Arbor", "Minneapolis"],
          states: ["MI", "MN"],
          countries: ["United States"],
          eras: [{ label: "All Eras", value: "all" }],
          specialties: [],
        }}
      />
    );

    const searchInput = screen.getByPlaceholderText(/search bookmarks|search/i);
    fireEvent.change(searchInput, { target: { value: "Minneapolis" } });

    const matches = screen.getAllByAltText("Borders Multi-Store Bookmark");
    expect(matches.length).toBe(1);
  });

  it("BookmarkInspector renders clickable Risograph pills for additionally linked stores", () => {
    const storeA = makeBookstore({
      id: "borders-aa",
      name: "Borders Ann Arbor",
      city: "Ann Arbor",
      stateProvince: "MI",
    });
    const storeB = makeBookstore({
      id: "borders-chi",
      name: "Borders Chicago",
      city: "Chicago",
      stateProvince: "IL",
    });
    const storeC = makeBookstore({
      id: "borders-msp",
      name: "Borders Minneapolis",
      city: "Minneapolis",
      stateProvince: "MN",
    });
    const now = new Date().toISOString();
    const bm: BookmarkWithDetails = {
      id: "bm-borders-multi",
      bookstoreId: storeA.id,
      additionalBookstoreIds: JSON.stringify([storeB.id, storeC.id]),
      title: "Borders Multi-Store Bookmark",
      accessionNo: "BM-BRD-2",
      frontImageUrl: "/images/placeholder-bookmark.png",
      backImageUrl: null,
      yearProduced: 1999,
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
      bookstore: { ...storeA, archivalMedia: [] },
      additionalBookstores: [storeB, storeC],
    };

    render(<BookmarkInspector bookmark={bm} onClose={() => {}} />);

    expect(screen.getByTestId("inspector-additional-stores")).toBeTruthy();
    const chiLink = screen.getByRole("link", { name: /Borders Chicago/i });
    const mspLink = screen.getByRole("link", { name: /Borders Minneapolis/i });
    expect(chiLink.getAttribute("href")).toBe("/bookstores/borders-chi");
    expect(mspLink.getAttribute("href")).toBe("/bookstores/borders-msp");
  });

  it("BookmarkForm lets curators link and remove multiple additional bookstores and submits additionalBookstoreIds", async () => {
    const storeA = makeBookstore({
      id: "borders-aa",
      name: "Borders Ann Arbor",
      city: "Ann Arbor",
      stateProvince: "MI",
      isFlagship: true,
    });
    const storeB = makeBookstore({
      id: "borders-chi",
      name: "Borders Chicago",
      city: "Chicago",
      stateProvince: "IL",
      isFlagship: false,
      flagshipId: "borders-aa",
    });
    const storeC = makeBookstore({
      id: "city-lights",
      name: "City Lights Booksellers",
      storeType: "independent",
      city: "San Francisco",
      stateProvince: "CA",
      isFlagship: false,
      flagshipId: null,
    });

    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ success: true, slug: "test-bm" }),
    });
    vi.stubGlobal("fetch", fetchMock);

    render(
      <BookmarkForm
        existingBookstores={[storeA, storeB, storeC]}
        initialData={{
          bookmark: {
            id: "bm-existing",
            bookstoreId: storeA.id,
            additionalBookstoreIds: [],
            title: "Borders Classic Bookmark",
            accessionNo: "BM-100",
            frontImageUrl: "/images/placeholder-bookmark.png",
            backImageUrl: "",
            yearProduced: 1995,
            material: "Cardstock",
            dimensions: '2" × 6"',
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
            id: storeA.id,
            name: storeA.name,
            storeType: "chain",
            formerNames: "",
            predecessorId: "",
            city: storeA.city,
            stateProvince: storeA.stateProvince || "",
            country: storeA.country,
            streetAddress: storeA.streetAddress || "",
            yearOpened: storeA.yearOpened,
            yearClosed: storeA.yearClosed || "",
            isStillOperating: false,
            founders: "",
            specialties: "",
            historicalBlurb: "Test",
            notablePatronsTrivia: "",
            websiteUrl: "",
          },
          archivalMedia: [],
        }}
        isEditing={true}
      />
    );

    // Open picker
    fireEvent.click(screen.getByRole("button", { name: /\+ Link Additional Store/i }));

    // Sister Store badge appears for Borders Chicago
    expect(screen.getByText(/Sister Store/i)).toBeTruthy();

    // Link Borders Chicago and City Lights
    fireEvent.click(screen.getByRole("button", { name: /Borders Chicago/i }));
    fireEvent.click(screen.getByRole("button", { name: /City Lights Booksellers/i }));

    const chips = screen.getByTestId("linked-additional-stores-list");
    expect(chips.textContent).toContain("Borders Chicago");
    expect(chips.textContent).toContain("City Lights Booksellers");

    // Remove City Lights
    fireEvent.click(screen.getByRole("button", { name: /Remove linked bookstore City Lights Booksellers/i }));
    expect(screen.getByTestId("linked-additional-stores-list").textContent).not.toContain(
      "City Lights Booksellers"
    );

    // Submit form and verify payload includes additionalBookstoreIds: ["borders-chi"]
    fireEvent.click(screen.getAllByRole("button", { name: /Update Archive Record/i })[0]);

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(1);
    });

    const [, init] = fetchMock.mock.calls[0];
    const submittedPayload = JSON.parse(init.body);
    expect(submittedPayload.bookmark.bookstoreId).toBe("borders-aa");
    expect(submittedPayload.bookmark.additionalBookstoreIds).toEqual(["borders-chi"]);
  });
});
