import { describe, it, expect } from "vitest";
import React from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import { BookmarkInspector } from "@/components/exhibit/BookmarkInspector";
import { BookmarkWithDetails } from "@/lib/db/queries";

const mockBookmark: BookmarkWithDetails = {
  id: "gotham-wise-men-fish-here",
  bookstoreId: "gotham-book-mart",
  title: "Gotham Book Mart “Wise Men Fish Here” Letterpress Bookmark",
  accessionNo: "BM-1934-NY-01",
  frontImageUrl: "/seed-images/gotham-front.svg",
  backImageUrl: "/seed-images/gotham-back.svg",
  yearProduced: 1934,
  material: "Letterpress Cardstock",
  dimensions: "2.25\" × 7.75\"",
  condition: "Very Good",
  acquisitionDate: "1988-05-12",
  acquisitionNotes: "Acquired in NYC",
  isFeatured: true,
  displayOrder: 1,
  accentColor: "#881337",
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
  bookstore: {
    id: "gotham-book-mart",
    name: "Gotham Book Mart",
    city: "New York",
    stateProvince: "NY",
    country: "United States",
    streetAddress: "41 W 47th St",
    yearOpened: 1920,
    yearClosed: 2007,
    isStillOperating: false,
    founders: "Frances Steloff",
    specialties: "[]",
    historicalBlurb: "Story",
    notablePatronsTrivia: "[]",
    websiteUrl: null,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    archivalMedia: [],
  },
};

describe("BookmarkInspector Component", () => {
  it("should render 3D flip inspection canvas and physical specs", () => {
    render(
      <BookmarkInspector
        bookmark={mockBookmark}
        onClose={() => {}}
        onOpenDossier={() => {}}
      />
    );

    expect(screen.getByText(/Letterpress Cardstock/i)).toBeDefined();
    expect(screen.getByText(/2.25" × 7.75"/i)).toBeDefined();
    expect(screen.getByRole("button", { name: /flip to verso/i })).toBeDefined();

    const flipBtn = screen.getByRole("button", { name: /flip to verso/i });
    fireEvent.click(flipBtn);
    expect(screen.getByRole("button", { name: /flip to recto/i })).toBeDefined();
  });

  it("should render horizontal layout when bookmark is landscape", () => {
    const landscapeBookmark: BookmarkWithDetails = {
      ...mockBookmark,
      id: "landscape-bm-1",
      dimensions: '7.5" × 2.25"',
    };

    render(
      <BookmarkInspector
        bookmark={landscapeBookmark}
        onClose={() => {}}
      />
    );

    expect(screen.getByText(/7.5" × 2.25"/i)).toBeDefined();
    expect(screen.getByRole("button", { name: /flip to verso/i })).toBeDefined();
    const bookstoreLink = screen.getByRole("link", { name: /view bookstore page & history/i });
    expect(bookstoreLink.getAttribute("href")).toBe("/bookstores/gotham-book-mart");
  });

  it("should open fullscreen zoom lightbox when Zoom Specimen is clicked", () => {
    render(
      <BookmarkInspector
        bookmark={mockBookmark}
        onClose={() => {}}
      />
    );

    const zoomBtns = screen.getAllByRole("button", { name: /zoom specimen/i });
    fireEvent.click(zoomBtns[0]);

    expect(screen.getByRole("button", { name: /close fullscreen zoom/i })).toBeDefined();
    expect(screen.getByRole("button", { name: /zoom in/i })).toBeDefined();
  });

  it("displays the title once without repeating bookmark.title in italics, and stops propagation inside while closing on backdrop click", () => {
    const onClose = () => {
      closedCount += 1;
    };
    let closedCount = 0;

    render(
      <div data-testid="outer-backdrop" onClick={onClose}>
        <div className="w-full max-w-5xl">
          <BookmarkInspector bookmark={mockBookmark} onClose={onClose} />
        </div>
      </div>
    );

    // Bookstore name shown once; duplicate italic bookmark title omitted
    expect(screen.getByText("Gotham Book Mart")).toBeDefined();
    expect(
      screen.queryByText("Gotham Book Mart “Wise Men Fish Here” Letterpress Bookmark")
    ).toBeNull();

    // Clicking inside inspector does NOT close
    fireEvent.click(screen.getByTestId("bookmark-inspector"));
    expect(closedCount).toBe(0);

    // Clicking backdrop outside inspector DOES close
    fireEvent.click(screen.getByTestId("outer-backdrop"));
    expect(closedCount).toBe(1);
  });
});
