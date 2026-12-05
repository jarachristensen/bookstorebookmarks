import React from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { TradingHubClient } from "@/components/trading/TradingHubClient";
import { BookmarkWithDetails } from "@/lib/db/queries";
import { NonBookstoreBookmark } from "@/db/schema";

let mockSearchParamsString = "";

// Mock next/navigation
vi.mock("next/navigation", () => ({
  usePathname: () => "/trading",
  useSearchParams: () => new URLSearchParams(mockSearchParamsString),
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
    refresh: vi.fn(),
  }),
}));

const mockTradeBookmarks: BookmarkWithDetails[] = [
  {
    id: "bm-trade-1",
    bookstoreId: "store-1",
    title: "City Lights Booksellers & Publishers",
    accessionNo: "BM-1001",
    frontImageUrl: "/images/bookmarks/city-lights-front.png",
    backImageUrl: "/images/bookmarks/city-lights-back.png",
    yearProduced: 1974,
    material: "Cardstock",
    dimensions: '2.25" × 7.5"',
    condition: "Fine",
    acquisitionDate: "2023-01-01",
    acquisitionNotes: "Duplicate copy",
    isFeatured: false,
    isBooksellerTicket: false,
    tradeQuantity: 3,
    tradeCondition: null,
    tradePhotos: null,
    displayOrder: 1,
    accentColor: "#881337",
    createdAt: "2023-01-01T00:00:00Z",
    updatedAt: "2023-01-01T00:00:00Z",
    bookstore: {
      id: "store-1",
      name: "City Lights Books",
      city: "San Francisco",
      stateProvince: "CA",
      country: "United States",
      streetAddress: "261 Columbus Ave",
      locations: null,
      timelineEvents: null,
      isFlagship: true,
      flagshipId: null,
      chainName: null,
      branchLabel: null,
      yearOpened: 1953,
      yearClosed: null,
      isStillOperating: true,
      founders: "Lawrence Ferlinghetti",
      specialties: '["Poetry", "Beat Literature"]',
      historicalBlurb: "Iconic bookstore in SF",
      notablePatronsTrivia: '["Allen Ginsberg"]',
      websiteUrl: "https://citylights.com",
      createdAt: "2023-01-01T00:00:00Z",
      updatedAt: "2023-01-01T00:00:00Z",
      archivalMedia: [],
    },
  },
  {
    id: "bm-trade-2",
    bookstoreId: "store-2",
    title: "Strand Book Store '18 Miles of Books'",
    accessionNo: "BM-1002",
    frontImageUrl: "/images/bookmarks/strand-front.png",
    backImageUrl: null,
    yearProduced: 1982,
    material: "Heavy Cardstock",
    dimensions: '2.0" × 8.0"',
    condition: "Mint",
    acquisitionDate: "2023-02-01",
    acquisitionNotes: "Extra copy",
    isFeatured: true,
    isBooksellerTicket: false,
    tradeQuantity: 1,
    tradeCondition: null,
    tradePhotos: null,
    displayOrder: 2,
    accentColor: "#2563EB",
    createdAt: "2023-01-01T00:00:00Z",
    updatedAt: "2023-01-01T00:00:00Z",
    bookstore: {
      id: "store-2",
      name: "Strand Book Store",
      city: "New York",
      stateProvince: "NY",
      country: "United States",
      streetAddress: "828 Broadway",
      locations: null,
      timelineEvents: null,
      isFlagship: true,
      flagshipId: null,
      chainName: null,
      branchLabel: null,
      yearOpened: 1927,
      yearClosed: null,
      isStillOperating: true,
      founders: "Ben Bass",
      specialties: '["Rare Books", "Used Books"]',
      historicalBlurb: "Legendary Broadway bookseller",
      notablePatronsTrivia: '["Patti Smith"]',
      websiteUrl: "https://strandbooks.com",
      createdAt: "2023-01-01T00:00:00Z",
      updatedAt: "2023-01-01T00:00:00Z",
      archivalMedia: [],
    },
  },
  {
    id: "bm-trade-3",
    bookstoreId: "store-3",
    title: "Powell's City of Books Wide Bookmark",
    accessionNo: "BM-1003",
    frontImageUrl: "/images/bookmarks/powells-front.png",
    backImageUrl: null,
    yearProduced: 1990,
    material: "Glossy Cardstock",
    dimensions: '7.5" × 2.25"',
    condition: "Near Mint",
    acquisitionDate: "2023-03-01",
    acquisitionNotes: "Horizontal specimen",
    isFeatured: false,
    isBooksellerTicket: false,
    tradeQuantity: 2,
    tradeCondition: null,
    tradePhotos: null,
    displayOrder: 3,
    accentColor: "#F43F7A",
    createdAt: "2023-01-01T00:00:00Z",
    updatedAt: "2023-01-01T00:00:00Z",
    bookstore: {
      id: "store-3",
      name: "Powell's Books",
      city: "Portland",
      stateProvince: "OR",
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
      specialties: '["New & Used Books"]',
      historicalBlurb: "Famous Portland bookstore",
      notablePatronsTrivia: "[]",
      websiteUrl: "https://powells.com",
      createdAt: "2023-01-01T00:00:00Z",
      updatedAt: "2023-01-01T00:00:00Z",
      archivalMedia: [],
    },
  },
];

const mockOtherBookmarks: NonBookstoreBookmark[] = [
  {
    id: "other-1",
    title: "New York Public Library Lion Bookmark",
    category: "Libraries",
    tags: JSON.stringify(["Libraries", "New York"]),
    frontImageUrl: "/images/other/nypl.png",
    backImageUrl: "/images/other/nypl-back.png",
    tradeQuantity: 2,
    tradeCondition: null,
    tradePhotos: null,
    dimensions: '2.0" × 7.0"',
    material: "Cardstock",
    condition: "Fine",
    notes: "Picked up at the Stephen A. Schwarzman Building.",
    displayOrder: 0,
    createdAt: "2024-01-01T00:00:00Z",
    updatedAt: "2024-01-01T00:00:00Z",
  },
  {
    id: "other-2",
    title: "Penguin Classics Orange Tri-Band",
    category: "Publishers",
    tags: JSON.stringify(["Publishers"]),
    frontImageUrl: "/images/other/penguin.png",
    backImageUrl: null,
    tradeQuantity: 4,
    tradeCondition: null,
    tradePhotos: null,
    dimensions: '2.25" × 7.5"',
    material: "Cardstock",
    condition: "Mint",
    notes: null,
    displayOrder: 1,
    createdAt: "2024-01-01T00:00:00Z",
    updatedAt: "2024-01-01T00:00:00Z",
  },
];

describe("TradingHubClient Component (Risograph Bookmark Bazaar)", () => {
  beforeEach(() => {
    mockSearchParamsString = "";
    try {
      window.localStorage.clear();
    } catch {}
  });

  it("renders bookstore duplicate bookmarks with circular copy stamps and no search bar", () => {
    render(
      <TradingHubClient
        initialBookmarks={mockTradeBookmarks}
        initialOtherBookmarks={mockOtherBookmarks}
      />
    );

    // Bookstore bookmarks visible on default tab
    expect(screen.getByText("City Lights Booksellers & Publishers")).toBeDefined();
    expect(screen.getByText("Strand Book Store '18 Miles of Books'")).toBeDefined();
    expect(screen.getByText("Powell's City of Books Wide Bookmark")).toBeDefined();

    // Other bookmarks are kept strictly separate on their own tab
    expect(screen.queryByText("New York Public Library Lion Bookmark")).toBeNull();

    // No search input bar on bookstore duplicates tab
    expect(screen.queryByPlaceholderText(/Search duplicates/i)).toBeNull();

    // Circular hand-inked copy count stamps
    expect(screen.getByText("×3")).toBeDefined();
    expect(screen.getByText("×1")).toBeDefined();
    expect(screen.getByText("×2")).toBeDefined();
  });

  it("switches to Other Bookmarks tab, filters by tags, and shares one unified Trade Tray with Bookstore Bookmarks", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ success: true, id: "trade-combined-1" }),
    });
    global.fetch = fetchMock;

    render(
      <TradingHubClient
        initialBookmarks={mockTradeBookmarks}
        initialOtherBookmarks={mockOtherBookmarks}
      />
    );

    // 1. Add a Bookstore Bookmark on the default tab
    const bookstoreAddBtns = screen.getAllByRole("button", { name: /^Add$/i });
    fireEvent.click(bookstoreAddBtns[0]);
    expect(screen.getByText("1 Bookmark in Trade Tray")).toBeDefined();

    // 2. Switch to Other Bookmarks tab
    fireEvent.click(screen.getByRole("tab", { name: /Other Bookmarks/i }));

    // Unselected bookstore bookmarks are hidden from the wall, while the selected one stays in the shared tray
    expect(screen.queryByText("Strand Book Store '18 Miles of Books'")).toBeNull();
    expect(screen.getByText("New York Public Library Lion Bookmark")).toBeDefined();
    expect(screen.getByText("Penguin Classics Orange Tri-Band")).toBeDefined();

    // 3. Filter Other Bookmarks using tag pills
    fireEvent.click(screen.getByRole("button", { name: /Publishers/i }));
    expect(screen.getByText("Penguin Classics Orange Tri-Band")).toBeDefined();
    expect(screen.queryByText("New York Public Library Lion Bookmark")).toBeNull();

    // 4. Add the filtered Other Bookmark to the SAME shared Trade Tray
    fireEvent.click(screen.getByRole("button", { name: /^Add$/i }));
    expect(screen.getByText("2 Bookmarks in Trade Tray")).toBeDefined();
    expect(screen.getByRole("button", { name: /Propose Trade \(2\)/i })).toBeDefined();

    // 5. Submit one combined trade proposal containing BOTH bookstore and non-bookstore items
    fireEvent.click(screen.getByRole("button", { name: /Propose Trade \(2\)/i }));
    fireEvent.change(screen.getByPlaceholderText(/Jane Doe/i), {
      target: { value: "Sam Collector" },
    });
    fireEvent.change(screen.getByPlaceholderText(/collector@example.com/i), {
      target: { value: "sam@example.com" },
    });
    fireEvent.change(screen.getByPlaceholderText(/Describe the bookstore bookmarks/i), {
      target: { value: "Two vintage independent bookstore bookmarks" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Send Trade Proposal/i }));

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(1);
    });

    const payload = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(payload.requestedBookmarkIds).toEqual(["bm-trade-1", "other-2"]);
    expect(payload.requestedBookmarksSnapshot).toHaveLength(2);
    expect(payload.requestedBookmarksSnapshot[1].type).toBe("non-bookstore");
  });

  it("deep-links directly to Other Bookmarks tab when ?tab=other is present", () => {
    mockSearchParamsString = "tab=other";
    render(
      <TradingHubClient
        initialBookmarks={mockTradeBookmarks}
        initialOtherBookmarks={mockOtherBookmarks}
      />
    );

    expect(screen.getByText("New York Public Library Lion Bookmark")).toBeDefined();
    expect(screen.queryByText("City Lights Booksellers & Publishers")).toBeNull();
  });

  it("opens BookmarkInspector modal on bookmark click and allows 3D flipping", async () => {
    render(<TradingHubClient initialBookmarks={mockTradeBookmarks} />);

    fireEvent.click(screen.getByText("City Lights Booksellers & Publishers"));

    expect(screen.getByText("Physical Specimen Specifications")).toBeDefined();
    const flipButton = screen.getByRole("button", { name: /Flip to Verso \(Back\)/i });
    fireEvent.click(flipButton);

    expect(screen.getByRole("button", { name: /Flip to Recto \(Front\)/i })).toBeDefined();

    fireEvent.click(screen.getByLabelText(/Close Inspector/i));
    await waitFor(() => {
      expect(screen.queryByText("Physical Specimen Specifications")).toBeNull();
    });
  });

  it("allows adding to trade and adjusting quantity from within BookmarkInspector modal", async () => {
    render(<TradingHubClient initialBookmarks={mockTradeBookmarks} />);

    fireEvent.click(screen.getByText("Powell's City of Books Wide Bookmark"));

    const modalAddBtn = screen.getByRole("button", { name: /\+ add to trade tray/i });
    expect(modalAddBtn).toBeDefined();
    expect(screen.getByText(/view bookstore page & history/i)).toBeDefined();

    fireEvent.click(modalAddBtn);

    const modalQty = screen.getByTestId("inspector-qty-bm-trade-3");
    expect(modalQty.textContent).toBe("1");

    const incBtn = screen.getByRole("button", {
      name: /increase powell's city of books wide bookmark quantity in inspector/i,
    });
    fireEvent.click(incBtn);
    expect(modalQty.textContent).toBe("2");

    const decBtn = screen.getByRole("button", {
      name: /decrease powell's city of books wide bookmark quantity in inspector/i,
    });
    fireEvent.click(decBtn);
    expect(modalQty.textContent).toBe("1");

    fireEvent.click(decBtn);
    expect(screen.getByRole("button", { name: /\+ add to trade tray/i })).toBeDefined();
  });

  it("reveals How It Works & FAQ, Missing States, and Top Traders via their Risograph tabs", () => {
    render(
      <TradingHubClient
        initialBookmarks={mockTradeBookmarks}
        missingStatesData={{
          representedStates: ["California", "New York"],
          missingStates: ["Alaska", "Wyoming"],
          totalStates: 50,
        }}
        initialLeaderboard={[
          {
            collectorInitials: "J. D.",
            totalBookmarksTraded: 5,
            tradesCount: 2,
          },
        ]}
      />
    );

    // Switch to How It Works & FAQ tab
    fireEvent.click(screen.getByRole("tab", { name: /How It Works & FAQ/i }));
    expect(screen.getByText("What kind of bookmarks can I offer in trade?")).toBeDefined();
    expect(screen.getByText("What condition are these duplicate bookmarks in?")).toBeDefined();

    // Switch to Missing States tab
    fireEvent.click(screen.getByRole("tab", { name: /Missing States/i }));
    expect(screen.getByText(/States We Have Zero Bookmarks For/i)).toBeDefined();
    expect(screen.getByText("Alaska")).toBeDefined();

    // Switch to Top Traders tab
    fireEvent.click(screen.getByRole("tab", { name: /Top Traders/i }));
    expect(screen.getByText(/Collector J\. D\./i)).toBeDefined();
    expect(screen.getByText("5")).toBeDefined();
    expect(screen.getByText(/2 swaps completed/i)).toBeDefined();
  });
});
