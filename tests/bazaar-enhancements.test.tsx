import { describe, it, expect, vi, beforeEach } from "vitest";
import React from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import { BookmarkInspector } from "@/components/exhibit/BookmarkInspector";
import { MissingStatesCard } from "@/components/trading/MissingStatesCard";
import { OtherBookmarksHubClient } from "@/components/trading/OtherBookmarksHubClient";
import { AdminTableClient } from "@/app/admin/AdminTableClient";
import { BookmarkWithDetails } from "@/lib/db/queries";
import { NonBookstoreBookmark, TradeProposal } from "@/db/schema";
import { OTHER_BOOKMARKS_CART_STORAGE_KEY } from "@/lib/utils/trade-cart";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => "/trading",
}));

function installMemoryLocalStorage() {
  const store = new Map<string, string>();
  const mockStorage: Storage = {
    get length() {
      return store.size;
    },
    clear: () => store.clear(),
    getItem: (key: string) => (store.has(key) ? store.get(key)! : null),
    key: (idx: number) => Array.from(store.keys())[idx] ?? null,
    removeItem: (key: string) => {
      store.delete(key);
    },
    setItem: (key: string, value: string) => {
      store.set(key, String(value));
    },
  };
  Object.defineProperty(window, "localStorage", {
    value: mockStorage,
    configurable: true,
    writable: true,
  });
}

describe("Sub-Project 1 — Bazaar & Other Bookmarks Enhancements", () => {
  beforeEach(() => {
    installMemoryLocalStorage();
    window.localStorage.clear();
  });

  const sampleBookmark: BookmarkWithDetails = {
    id: "bm-powells",
    bookstoreId: "powells",
    title: "Powell's City of Books Vintage",
    accessionNo: "BM-100",
    frontImageUrl: "/images/test-front.jpg",
    backImageUrl: null,
    yearProduced: 1995,
    material: "Cardstock",
    dimensions: '2.25" × 7.5"',
    condition: "Fine",
    acquisitionDate: null,
    acquisitionNotes: "Archival copy is mint",
    isFeatured: false,
    isBooksellerTicket: false,
    tradeQuantity: 3,
    tradeCondition: "Copy 1 has a tiny bottom-corner bend; Copy 2 is crisp.",
    tradePhotos: JSON.stringify(["/images/dup-closeup-1.jpg"]),
    displayOrder: 0,
    accentColor: "#881337",
    createdAt: "2026-01-01T00:00:00Z",
    updatedAt: "2026-01-01T00:00:00Z",
    bookstore: {
      id: "powells",
      name: "Powell's Books",
      city: "Portland",
      stateProvince: "Oregon",
      country: "United States",
      streetAddress: "1005 W Burnside St",
      locations: null,
      timelineEvents: null,
      isFlagship: true,
      flagshipId: null,
      chainName: null,
      branchLabel: null,
      yearOpened: 1971,
      yearClosed: null,
      isStillOperating: true,
      founders: "Walter Powell",
      specialties: null,
      historicalBlurb: "Independent landmark",
      notablePatronsTrivia: null,
      websiteUrl: null,
      createdAt: "2026-01-01T00:00:00Z",
      updatedAt: "2026-01-01T00:00:00Z",
      archivalMedia: [],
    },
  };

  it("hides duplicate condition & extra photos in normal BookmarkInspector, and shows them ONLY when showTradeDetails=true", () => {
    const { unmount } = render(
      <BookmarkInspector bookmark={sampleBookmark} onClose={vi.fn()} />
    );
    expect(screen.queryByTestId("bazaar-duplicate-details")).toBeNull();
    expect(screen.queryByText(/tiny bottom-corner bend/i)).toBeNull();
    unmount();

    render(
      <BookmarkInspector
        bookmark={sampleBookmark}
        onClose={vi.fn()}
        showTradeDetails={true}
      />
    );
    expect(screen.getByTestId("bazaar-duplicate-details")).toBeDefined();
    expect(screen.getByText(/tiny bottom-corner bend/i)).toBeDefined();
    expect(screen.getByText(/Extra Duplicate Photos \(1\)/i)).toBeDefined();
  });

  it("renders MissingStatesCard with zero-bookmark US states", () => {
    render(
      <MissingStatesCard
        data={{
          representedStates: ["California", "Oregon"],
          missingStates: ["Alaska", "Delaware", "Wyoming"],
          totalStates: 50,
        }}
      />
    );
    expect(screen.getByText(/States We Have Zero Bookmarks For/i)).toBeDefined();
    expect(screen.getByText("Alaska")).toBeDefined();
    expect(screen.getByText("Delaware")).toBeDefined();
    expect(screen.getByText("Wyoming")).toBeDefined();
    expect(screen.queryByText("California")).toBeNull();
  });

  it("supports multi-copy stepper directly on Other Bookmarks cards and persists cart to localStorage", () => {
    const otherItem: NonBookstoreBookmark = {
      id: "other-lib-1",
      title: "Vintage Library Reading Club",
      category: "Libraries",
      tags: JSON.stringify(["Libraries"]),
      frontImageUrl: "/images/other-1.jpg",
      backImageUrl: null,
      tradeQuantity: 3,
      tradeCondition: "Light pencil mark on verso",
      tradePhotos: null,
      dimensions: '2" × 7"',
      material: "Cardstock",
      condition: "Very Good",
      notes: null,
      displayOrder: 0,
      createdAt: "2026-01-01T00:00:00Z",
      updatedAt: "2026-01-01T00:00:00Z",
    };

    const { unmount } = render(
      <OtherBookmarksHubClient initialBookmarks={[otherItem]} isAdmin={true} />
    );

    // Curator quick edit button & duplicate condition badge appear
    expect(screen.getByLabelText(/Edit duplicate details for Vintage Library Reading Club/i)).toBeDefined();
    expect(screen.getByText(/Duplicate condition note/i)).toBeDefined();

    // Add to swap & increment quantity to 2 directly on the card
    fireEvent.click(screen.getByRole("button", { name: /\+ Add to Swap/i }));
    expect(screen.getByTestId("card-qty-other-lib-1").textContent).toContain("1 / 3");
    fireEvent.click(screen.getByRole("button", { name: /Increase Vintage Library Reading Club card quantity/i }));
    expect(screen.getByTestId("card-qty-other-lib-1").textContent).toContain("2 / 3");

    // Verify saved to localStorage
    const savedRaw = window.localStorage.getItem(OTHER_BOOKMARKS_CART_STORAGE_KEY);
    expect(savedRaw).toBeTruthy();
    expect(JSON.parse(savedRaw!)).toEqual({
      selectedIds: ["other-lib-1"],
      quantities: { "other-lib-1": 2 },
    });

    // Unmount and remount to verify cart restoration without sign-in
    unmount();
    render(<OtherBookmarksHubClient initialBookmarks={[otherItem]} />);
    expect(screen.getByTestId("card-qty-other-lib-1").textContent).toContain("2 / 3");
    expect(screen.getByText(/Saved in browser/i)).toBeDefined();
  });

  it("displays requested bookmark copy quantities clearly in Curator's Cabinet Trade Proposals", () => {
    const proposal: TradeProposal = {
      id: "trade-qty-test",
      collectorName: "Clara Collector",
      collectorEmail: "clara@example.com",
      offeredItems: "Two vintage Pacific Northwest bookstore bookmarks",
      offeredImages: null,
      requestedBookmarkIds: JSON.stringify(["bm-powells"]),
      requestedBookmarksSnapshot: JSON.stringify([
        {
          id: "bm-powells",
          title: "Powell's City of Books Vintage",
          bookstoreName: "Powell's Books",
          frontImageUrl: "/images/test-front.jpg",
          quantity: 2,
        },
      ]),
      status: "pending",
      notes: null,
      createdAt: "2026-12-01T12:00:00Z",
      updatedAt: "2026-12-01T12:00:00Z",
    };

    render(
      <AdminTableClient
        initialBookmarks={[sampleBookmark]}
        initialBookstores={[]}
        initialTradeProposals={[proposal]}
      />
    );

    // Switch to Trade Proposals tab
    fireEvent.click(screen.getByRole("button", { name: /Trade Proposals/i }));

    expect(screen.getByText(/×2 copies/i)).toBeDefined();
    expect(screen.getByText(/Requested Bookmarks \(2 copies across 1 title\)/i)).toBeDefined();
    expect(screen.getByText(/Requested quantities deducted on accept/i)).toBeDefined();
  });
});
