import React from "react";
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { BookstoreDetailView } from "@/components/bookstores/BookstoreDetailView";
import { BookstoreWithDetails } from "@/lib/db/queries";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
  usePathname: () => "/bookstores/pegasus",
  useSearchParams: () => new URLSearchParams(),
}));

afterEach(() => {
  cleanup();
});

function makeStore(overrides: Partial<BookstoreWithDetails> = {}): BookstoreWithDetails {
  const now = new Date().toISOString();
  return {
    id: "pegasus-solano",
    name: "Pegasus Books",
    storeType: "independent",
    formerNames: "Pellucidar Books (1969–1983)",
    predecessorId: null,
    city: "Berkeley",
    stateProvince: "CA",
    country: "United States",
    streetAddress: "1855 Solano Ave",
    locations: null,
    timelineEvents: null,
    isFlagship: false,
    flagshipId: null,
    chainName: null,
    branchLabel: null,
    yearOpened: 1969,
    yearClosed: null,
    isStillOperating: true,
    founders: "Matt Wyse",
    specialties: '["New & Used"]',
    historicalBlurb: "Founded in 1969 by Matt Wyse.",
    notablePatronsTrivia: "[]",
    websiteUrl: "https://pegasusbookstore.com",
    createdAt: now,
    updatedAt: now,
    bookmarks: [
      {
        id: "bm-vert",
        bookstoreId: "pegasus-solano",
        title: "Pellucidar Classic",
        accessionNo: "BM-1",
        frontImageUrl: "/images/placeholder-bookmark.png",
        backImageUrl: null,
        yearProduced: 1974,
        material: "Cardstock",
        dimensions: '2.25" × 7.5"',
        condition: "Fine",
        acquisitionDate: null,
        acquisitionNotes: null,
        isFeatured: false,
        isBooksellerTicket: false,
        tradeQuantity: 0,
        tradeCondition: null,
        tradePhotos: null,
        displayOrder: 0,
        accentColor: "#1276C8",
        createdAt: now,
        updatedAt: now,
      },
      {
        id: "bm-horiz",
        bookstoreId: "pegasus-solano",
        title: "Pegasus Horizontal Bookmark",
        accessionNo: "BM-2",
        frontImageUrl: "/images/placeholder-bookmark.png",
        backImageUrl: null,
        yearProduced: 1986,
        material: "Cardstock",
        dimensions: '7.5" × 2.25"',
        condition: "Fine",
        acquisitionDate: null,
        acquisitionNotes: null,
        isFeatured: false,
        isBooksellerTicket: false,
        tradeQuantity: 0,
        tradeCondition: null,
        tradePhotos: null,
        displayOrder: 1,
        accentColor: "#F22C85",
        createdAt: now,
        updatedAt: now,
      },
    ],
    archivalMedia: [
      {
        id: "clip-1",
        bookstoreId: "pegasus-solano",
        mediaType: "newspaper",
        imageUrl: "/images/placeholder-bookmark.png",
        caption: "Pellucidar Takes Flight",
        sourcePublication: "East Bay Express",
        publicationDate: "1983",
        transcriptionText: null,
        isStorefront: false,
        mediaTag: null,
        displayOrder: 0,
        createdAt: now,
      },
    ],
    flagshipStore: null,
    branches: [],
    predecessorStore: null,
    successorStores: [],
    ...overrides,
  };
}

describe("BookstoreDetailView Risograph Redesign", () => {
  it("renders OPEN stamp, clean Story / Timeline / Map tabs for a single-location store, and full-width horizontal bookmarks", () => {
    const store = makeStore();
    render(<BookstoreDetailView bookstore={store} />);

    // Circular OPEN stamp & masthead
    expect(screen.getByText("OPEN")).toBeTruthy();
    expect(screen.getByText("Pegasus Books")).toBeTruthy();
    expect(screen.getByText(/Formerly known as/i)).toBeTruthy();
    expect(screen.getByText("Pellucidar Books (1969–1983)")).toBeTruthy();

    // No "Click any bookmark" clutter text
    expect(screen.queryByText(/Click any bookmark/i)).toBeNull();

    // Exact tab order & labels for single-location store: Timeline first (active by default), Story, Photos & Press, Map
    const allTabs = screen.getAllByRole("tab");
    expect(allTabs.map((t) => t.textContent)).toEqual([
      "Timeline",
      "Story",
      "Photos & Press",
      "Map",
    ]);
    expect(allTabs[0].getAttribute("aria-selected")).toBe("true");
    expect(screen.queryByRole("tab", { name: "Map & Locations" })).toBeNull();

    // Switching to Story tab shows the historical blurb
    fireEvent.click(screen.getByRole("tab", { name: "Story" }));
    expect(screen.getByText(/Founded in 1969 by Matt Wyse/i)).toBeTruthy();

    // Horizontal bookmark button spans full ribbon width (max-w-2xl)
    const horizImg = screen.getByAltText("Pegasus Horizontal Bookmark");
    const horizBtn = horizImg.closest("button");
    expect(horizBtn?.className).toContain("max-w-2xl");

    // Switching to Photos & Press tab shows the newspaper clipping
    fireEvent.click(screen.getByRole("tab", { name: "Photos & Press" }));
    expect(screen.getByText("Pellucidar Takes Flight")).toBeTruthy();

    // Switching to Map tab renders Google Map
    fireEvent.click(screen.getByRole("tab", { name: "Map" }));
    expect(screen.getByTitle(/Google Maps/i)).toBeTruthy();
  });

  it("renders CLOSED stamp and 'Map & Locations' tab when a bookstore has sister branches or multiple addresses", () => {
    const branch = makeStore({
      id: "pegasus-oakland",
      name: "Pegasus Books (Oakland)",
      bookmarks: [],
      archivalMedia: [],
    });

    const store = makeStore({
      isStillOperating: false,
      yearClosed: 2011,
      isFlagship: true,
      branches: [branch],
    });

    render(<BookstoreDetailView bookstore={store} />);

    expect(screen.getByText("CLOSED")).toBeTruthy();
    expect(screen.getByText("★ Flagship")).toBeTruthy();
    expect(screen.getByRole("tab", { name: "Map & Locations" })).toBeTruthy();

    // Clicking Map & Locations shows sister store card
    fireEvent.click(screen.getByRole("tab", { name: "Map & Locations" }));
    expect(screen.getByText("Pegasus Books (Oakland)")).toBeTruthy();
  });

  it("strips legacy 'Bookstore Heritage & Cultural Story' boilerplate heading and placeholder text", () => {
    const stubStore = makeStore({
      historicalBlurb:
        "### Bookstore Heritage & Cultural Story\n\nWrite your historical research blurb here...",
    });

    const { unmount } = render(<BookstoreDetailView bookstore={stubStore} />);
    fireEvent.click(screen.getByRole("tab", { name: "Story" }));
    expect(screen.queryByText(/Bookstore Heritage & Cultural Story/i)).toBeNull();
    expect(screen.queryByText(/Write your historical research blurb here/i)).toBeNull();
    unmount();

    const realStoreWithLegacyHeader = makeStore({
      historicalBlurb:
        "### Bookstore Heritage & Cultural Story\n\nBeloved Los Angeles music and bookshop on Franklin Ave.",
    });
    render(<BookstoreDetailView bookstore={realStoreWithLegacyHeader} />);
    fireEvent.click(screen.getByRole("tab", { name: "Story" }));
    expect(screen.queryByText(/Bookstore Heritage & Cultural Story/i)).toBeNull();
    expect(
      screen.getByText(/Beloved Los Angeles music and bookshop on Franklin Ave/i)
    ).toBeTruthy();
  });

  it("renders multi-paragraph bookstore history as separate styled paragraphs and preserves line breaks", () => {
    const store = makeStore({
      historicalBlurb:
        "First paragraph about the store.\n\nSecond paragraph with a break.\nNext line inside second paragraph.",
    });

    const { container } = render(<BookstoreDetailView bookstore={store} />);
    fireEvent.click(screen.getByRole("tab", { name: "Story" }));
    const proseEl = container.querySelector(".archival-prose");
    expect(proseEl).toBeTruthy();

    const paragraphs = proseEl?.querySelectorAll("p") || [];
    expect(paragraphs.length).toBe(2);
    expect(paragraphs[0].textContent).toBe("First paragraph about the store.");
    expect(paragraphs[1].querySelector("br")).toBeTruthy();
  });
});
