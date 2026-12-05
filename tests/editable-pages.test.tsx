import React from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { EditablePartnersPage } from "@/components/pages/EditablePartnersPage";
import { EditableAboutPage } from "@/components/pages/EditableAboutPage";
import { EditableContactPage } from "@/components/pages/EditableContactPage";
import { FormattedText } from "@/components/ui/FormattedText";

let mockSearchParams = "edit=true";

// Mock next/navigation
vi.mock("next/navigation", () => ({
  usePathname: () => "/partners",
  useSearchParams: () => new URLSearchParams(mockSearchParams),
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
    refresh: vi.fn(),
  }),
}));

describe("FormattedText Component", () => {
  it("renders markdown italics, bold, and links properly", () => {
    const { container } = render(
      <FormattedText text="There is really only one *reliable* source: **used books**." />
    );

    const em = container.querySelector("em");
    const strong = container.querySelector("strong");
    expect(em?.textContent).toBe("reliable");
    expect(strong?.textContent).toBe("used books");
  });
});

describe("Editable Pages in Curator Edit Mode", () => {
  beforeEach(() => {
    mockSearchParams = "edit=true";
    try {
      window.localStorage.clear();
    } catch {}
  });

  it("renders editable inputs and donor directory manager on Partners page when edit=true", () => {
    render(
      <EditablePartnersPage
        initialContent={{
          letter_p1: "Custom appreciation letter with *italics*",
        }}
      />
    );

    const textarea = screen.getByDisplayValue("Custom appreciation letter with *italics*");
    expect(textarea).toBeDefined();
    expect(screen.getByText(/Curator Mode/i)).toBeDefined();
    expect(screen.getByText(/Save Changes/i)).toBeDefined();
    expect(screen.getByText(/\+ Add Bookstore/i)).toBeDefined();
    expect(screen.getByText(/\+ Add Individual/i)).toBeDefined();
    expect(screen.getByText(/\+ Add Library/i)).toBeDefined();
  });

  it("renders editable inputs and editable FAQ manager on About page when edit=true", () => {
    render(
      <EditableAboutPage
        initialContent={{
          hero_subtitle: "Custom About Subtitle",
        }}
      />
    );

    const input = screen.getByDisplayValue("Custom About Subtitle");
    expect(input).toBeDefined();
    expect(screen.getByText(/Save Changes/i)).toBeDefined();

    // FAQ question input is editable right on the page
    const firstFaqInput = screen.getByDisplayValue(
      "Who is behind the bookstore bookmark archive?"
    );
    expect(firstFaqInput).toBeDefined();
    fireEvent.change(firstFaqInput, {
      target: { value: "Who curates this archive?" },
    });
    expect(screen.getByDisplayValue("Who curates this archive?")).toBeDefined();

    // Can add a new FAQ item and delete an FAQ item
    fireEvent.click(screen.getByRole("button", { name: /Add Another Question/i }));
    expect(screen.getByDisplayValue("New question?")).toBeDefined();

    fireEvent.click(screen.getByRole("button", { name: /Delete FAQ 6/i }));
    expect(screen.queryByDisplayValue("New question?")).toBeNull();
  });

  it("renders About page in Flowing Risograph Zine read mode with interactive numbered FAQs", () => {
    mockSearchParams = "";
    const { container } = render(<EditableAboutPage />);

    expect(container.querySelector(".riso-paper-flecks")).toBeTruthy();
    expect(screen.getByText("The Ephemera of Reading")).toBeDefined();
    expect(screen.getByText("Our Archival Mission")).toBeDefined();
    expect(screen.getByText(/Follow @bookstorebookmarks/i)).toBeDefined();
    expect(screen.getByText(/Browse Bookmark Bazaar/i)).toBeDefined();

    // First FAQ item is open by default with numbered stamp
    expect(screen.getByText("01")).toBeDefined();
    expect(screen.getByText(/My name is Jara/i)).toBeDefined();

    // Clicking second FAQ opens it and closes the first
    fireEvent.click(screen.getByRole("button", { name: /What kind of bookmarks do you want/i }));
    expect(screen.getByText(/Any bookstore bookmark\./i)).toBeDefined();
    expect(screen.queryByText(/My name is Jara/i)).toBeNull();
  });

  it("renders editable inputs on Contact page when edit=true", () => {
    render(
      <EditableContactPage
        initialContent={{
          hero_subtitle: "Custom Contact Subtitle",
        }}
      />
    );

    const input = screen.getByDisplayValue("Custom Contact Subtitle");
    expect(input).toBeDefined();
    expect(screen.getByText(/Save Changes/i)).toBeDefined();
  });
});
