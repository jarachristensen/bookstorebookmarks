import { describe, it, expect, vi } from "vitest";
import React from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import { BookstoreNewsClient } from "@/components/news/BookstoreNewsClient";
import { BookstoreNewsEntry } from "@/db/schema";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => "/news",
}));

describe("BookstoreNewsClient Component", () => {
  const sampleEntries: BookstoreNewsEntry[] = [
    {
      id: "news-birth-1",
      entryType: "birth",
      bookstoreName: "Paperbark Bookshop",
      city: "Seattle",
      stateProvince: "Washington",
      country: "United States",
      year: 2026,
      eventDate: "April 2026",
      yearsOperating: null,
      headline: "New Indie Poetry & Literary Fiction Shop",
      summary: "Opened its doors in Ballard with letterpress bookmarks.",
      sourceName: "Shelf Awareness",
      sourceUrl: "https://example.com/paperbark",
      imageUrl: null,
      bookstoreId: null,
      isHidden: false,
      createdAt: "2026-04-10T00:00:00Z",
      updatedAt: "2026-04-10T00:00:00Z",
    },
    {
      id: "news-obit-1",
      entryType: "obituary",
      bookstoreName: "Lantern Used Books",
      city: "Denver",
      stateProvince: "Colorado",
      country: "United States",
      year: 2026,
      eventDate: "October 2026",
      yearsOperating: "1985–2026 · 41 years",
      headline: null,
      summary: "Closed following the founder's retirement.",
      sourceName: null,
      sourceUrl: null,
      imageUrl: null,
      bookstoreId: "lantern-books",
      isHidden: false,
      createdAt: "2026-10-05T00:00:00Z",
      updatedAt: "2026-10-05T00:00:00Z",
    },
    {
      id: "news-birth-2025",
      entryType: "birth",
      bookstoreName: "Marigold Books",
      city: "Madison",
      stateProvince: "Wisconsin",
      country: "United States",
      year: 2025,
      eventDate: "May 2025",
      yearsOperating: null,
      headline: null,
      summary: "Opened in 2025.",
      sourceName: null,
      sourceUrl: null,
      imageUrl: null,
      bookstoreId: null,
      isHidden: false,
      createdAt: "2025-05-01T00:00:00Z",
      updatedAt: "2025-05-01T00:00:00Z",
    },
  ];

  it("defaults to current year and shows Births and Obituaries in side-by-side columns", () => {
    render(
      <BookstoreNewsClient
        initialEntries={sampleEntries}
        archiveBookstores={[]}
        isAdmin={false}
        currentYear={2026}
      />
    );

    expect(screen.getByTestId("births-column")).toBeDefined();
    expect(screen.getByTestId("obituaries-column")).toBeDefined();
    expect(screen.getByText("Paperbark Bookshop")).toBeDefined();
    expect(screen.getByText("Lantern Used Books")).toBeDefined();
    expect(screen.getByText("1985–2026 · 41 years")).toBeDefined();
    // 2025 entry hidden until switched
    expect(screen.queryByText("Marigold Books")).toBeNull();
    // Curator controls hidden when not admin
    expect(screen.queryByRole("button", { name: /Add News Entry/i })).toBeNull();
  });

  it("switches years, filters columns, and shows curator controls when isAdmin=true", () => {
    render(
      <BookstoreNewsClient
        initialEntries={sampleEntries}
        archiveBookstores={[]}
        isAdmin={true}
        currentYear={2026}
      />
    );

    expect(screen.getByRole("button", { name: /Add News Entry/i })).toBeDefined();

    // Switch to All Years
    fireEvent.click(screen.getByRole("button", { name: "All Years" }));
    expect(screen.getByText("Marigold Books")).toBeDefined();

    // Filter to Obituaries only
    fireEvent.click(screen.getByRole("button", { name: "Obituaries" }));
    expect(screen.queryByTestId("births-column")).toBeNull();
    expect(screen.getByTestId("obituaries-column")).toBeDefined();

    // Search filters entries
    fireEvent.change(screen.getByPlaceholderText(/Search shops, cities, states/i), {
      target: { value: "Nonexistent" },
    });
    expect(screen.queryByText("Lantern Used Books")).toBeNull();
  });
});
